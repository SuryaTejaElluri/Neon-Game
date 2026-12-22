// =====================================================================
// Daily challenges, server side: how far each signed-in player is today, and paying out the Volts.
// The challenges themselves are in js/daily.js. A reward is paid the moment its challenge is finished
// (nothing to claim, nothing to lose at midnight), and only ever once.
//   view(userId)                      -> today's state
//   add(userId, day, counts)          -> the state after adding counts, + paid: [0..2] and bonus if this paid something
//   fromPractice(userId, day, counts) -> the same for what a browser says about a practice race
//   tally(userId, onState)            -> counts one rider in an online race (server.js)
// state: { day, now (the server's clock), n: [..], done: [..], all }
// =====================================================================
'use strict';
const db = require('./db');
const D = require('../js/daily.js');

async function add(userId, day, counts) {
  const list = D.forDay(day), rows = await db.dayRows(userId, day), more = {};
  list.forEach((c, i) => { const n = Math.floor(Number(counts && counts[c.key]) || 0); if (n > 0 && !rows['done' + i]) more[c.key] = Math.min(n, 1e6); });
  if (Object.keys(more).length) Object.assign(rows, await db.dayAdd(userId, day, more));
  const paid = []; let bonus = false;
  for (let i = 0; i < list.length; i++) {
    if (rows['done' + i] || !(rows[list[i].key] >= list[i].n)) continue;
    if (await db.dayPay(userId, day, 'done' + i, list[i].volts)) paid.push(i);
    rows['done' + i] = 1;
  }
  const all = list.every((c, i) => rows['done' + i]);
  if (all && !rows.bonus) bonus = await db.dayPay(userId, day, 'bonus', D.BONUS);
  return { day, now: Date.now(), n: list.map(c => Math.min(c.n, rows[c.key] || 0)), done: list.map((c, i) => !!rows['done' + i]), all, paid, bonus };
}
const view = userId => add(userId, D.today(), {});
const guest = () => ({ day: D.today(), now: Date.now() });

// Practice is run by the browser, so these counts can't be checked. That's fine: the most anyone can get out of it
// is one day's rewards. A race that ends just after midnight still counts for the day it was ridden in.
function fromPractice(userId, day, counts) {
  const late = day === D.today() - 1 && D.DAY - D.msLeft() < 15 * 60 * 1000;
  return day === D.today() || late ? add(userId, day, counts) : view(userId);
}
const tally = (userId, onState) => D.tally((day, counts) => add(userId, day, counts).catch(e => { console.error('Could not save challenge progress:', e.message); throw e; }), onState);

module.exports = { add, view, guest, fromPractice, tally };
