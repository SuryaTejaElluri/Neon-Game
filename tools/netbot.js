// Test rider for online races. It connects like a browser, opens a custom room (score mode) and starts
// the race as soon as one more player joins with the room code. It rides with the game's own AI steering
// and writes where it really was at every tick (epoch ms, x, z, heading) to a JSON file when it stops,
// so a browser's view of it can be compared with the truth.
//   node tools/netbot.js [port] [seconds] [log.json] [mode]
//     mode 'cross': rides straight lines across the middle (to cut through other riders' trails)
const Sim = require('../js/sim.js');
const fs = require('fs');

const PORT = Number(process.argv[2]) || 8080;
const SECONDS = Number(process.argv[3]) || 60;
const LOG = process.argv[4] || 'netbot-log.json';
const MODE = process.argv[5] || 'ai';
const now = () => performance.timeOrigin + performance.now();

const uid = 'bot' + Math.random().toString(36).slice(2, 12);
const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
const send = o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
let code = null, started = false, world = null, me = null, you = -1, round = 0;
let playAt = Infinity, lastSent = 1, tick = 0, ping = 0, acc = 0, last = performance.now(), stopAt = Infinity;
const log = [];

ws.onopen = () => {
  send({ t: 'hello', uid, name: 'NetBot', color: '#ff3b30' });
  send({ t: 'create', mode: 'score', target: 20, map: 'harbor' });
};
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  switch (m.t) {
    case 'room':
      if (!code) { code = m.room.code; console.log('ROOM CODE', code); }
      if (!started && m.room.state === 'lobby' && m.room.players.filter(p => !p.away).length >= 2) {
        started = true; send({ t: 'start' });
      }
      break;
    case 'start': send({ t: 'race', code }); break;
    case 'race-info':
      you = m.you; world = Sim.createWorld(m.half);
      m.roster.forEach((r, i) => world.bikes.push(Sim.newBike(i, r)));
      me = world.bikes[you];
      console.log('racing as #' + you, 'arena', m.half);
      break;
    case 'round':
      round = m.round; Sim.startRound(world); playAt = Date.now() + m.in; lastSent = 1;
      if (stopAt === Infinity) stopAt = Date.now() + m.in + SECONDS * 1000;
      break;
    case 'respawn':
      if (m.r !== round) break;
      Sim.respawn(world, world.bikes[m.i], m.x, m.z, m.h, m.g);
      if (m.i === you) lastSent = m.g + 1;
      break;
    case 'dead':
      if (m.r === round && world && world.bikes[m.i]) world.bikes[m.i].alive = false;
      if (m.i === you) console.log('bot died', m.by >= 0 ? 'by #' + m.by : '(crash)');
      break;
    case 'p': {                                   // the other riders' trails, so the AI steers around them
      const b = world && world.bikes[m.i];
      if (b && m.r === round && m.p && m.p.length) Sim.addPoints(world, b, m.f, m.p);
      break;
    }
    case 'pong': ping = Math.round(performance.now() - m.c); break;
    case 'matchover': console.log('match over'); stop(); break;
  }
};
ws.onclose = () => stop();

// straight-line rider for 'cross': turn around near the arena edge
function crossInput(b) {
  const lim = world.HALF - 40;
  if (Math.abs(b.x) > lim || Math.abs(b.z) > lim) return { steer: 1, accel: true, brake: false };
  return { steer: 0, accel: true, brake: false };
}

setInterval(() => {
  const t = performance.now(); acc += (t - last) / 1000; last = t;
  if (!me || Date.now() < playAt) { acc = 0; return; }
  if (Date.now() > stopAt) return stop();
  while (acc >= Sim.C.TICK) {
    acc -= Sim.C.TICK;
    Sim.advance(world, Sim.C.TICK);
    if (!me.alive) continue;
    const hit = Sim.step(world, me, MODE === 'cross' ? crossInput(me) : Sim.aiInput(world, me, null));
    if (hit) { send({ t: 'crash', r: round, x: hit.x, z: hit.z, by: hit.by }); continue; }
    log.push([now(), me.x, me.z, me.h]);
    if (++tick % 2 === 0) {
      const from = Math.max(1, lastSent - 2);
      send({ t: 'st', r: round, c: Math.round(performance.now() * 10) / 10, pg: ping, x: me.x, z: me.z, h: me.h, s: me.speed, st: me.steer,
             bo: me.boosting ? 1 : 0, ps: Sim.passing(me) ? 1 : 0, f: from, p: Sim.pointsFrom(me, from) });
      lastSent = me.n;
    }
  }
}, 4);
setInterval(() => send({ t: 'ping', c: performance.now() }), 1000);

let done = false;
function stop() {
  if (done) return; done = true;
  fs.writeFileSync(LOG, JSON.stringify({ you, log }));
  console.log('wrote', log.length, 'samples to', LOG);
  process.exit(0);
}
