// =====================================================================
// Daily challenges: three a day (easy, medium, hard), the same for every player, new at midnight UTC.
// Shared by the server (counts online races and pays the Volts), the race page (counts practice) and the
// lobby (UMD: window.NRDaily / require()).
//   today()        -> day number (UTC days since 1970)      msLeft() -> ms until the next set      sync(now): use this clock
//   forDay(day)    -> [{ key, n, volts, tier, text, hint }] the three of that day
//   tally(...)     -> counts what one rider does until it is saved (used by the server and by practice)
// Every day takes the next one from each list. The lists have 13, 14 and 15 entries, so a challenge stays
// away for about two weeks and the same three only meet again after 2730 days. A key is only ever in one
// list, so a day never asks for the same thing twice. To add one, add it to a list and give its key a text.
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRDaily = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const DAY = 24 * 3600 * 1000;
  const START = 20809;                               // 22 December 2026: the first entry of every list
  const LISTS = [
    [ // easy: a round or two
      ['jump', 5], ['power', 5], ['dist', 8000], ['use-magnet', 2], ['near', 3], ['big', 2], ['use-speed', 2],
      ['power', 8], ['jump', 10], ['use-mine', 2], ['dist', 12000], ['flip', 3], ['use-jump', 2],
    ],
    [ // medium: a few rounds
      ['kill', 4], ['portal', 4], ['round', 1], ['match', 1], ['alive', 2], ['first', 1], ['use-cutter', 2],
      ['use-stealth', 2], ['kill', 7], ['portal', 7], ['round', 2], ['use-decoy', 2], ['alive', 4], ['first', 2],
    ],
    [ // hard: a good match
      ['win', 1], ['podium', 2], ['trail', 6], ['streak', 1], ['mine', 1], ['double', 1], ['podium', 1], ['weapon', 2],
      ['trail', 10], ['win', 2], ['streak', 2], ['mine', 2], ['weapon', 3], ['double', 2], ['trail', 8],
    ],
  ];
  const TIERS = ['easy', 'medium', 'hard'], VOLTS = [30, 50, 80], BONUS = 40;     // BONUS: for finishing all three
  const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  const riders = n => (n === 1 ? 'a rider' : n + ' riders');
  const TEXT = {
    jump: n => `Ride off ${n} ramps`,
    flip: n => `Land ${n} flips`,
    big: n => `Jump the giant middle ramp ${times(n)}`,
    portal: n => `Fly through a portal ${times(n)}`,
    dist: n => `Ride ${n / 1000} km`,
    near: n => `Get ${n} close calls`,
    alive: n => `Survive a full minute ${times(n)}`,
    power: n => `Pick up ${n} power-ups`,
    'use-speed': n => `Use the Speed power ${times(n)}`,
    'use-cutter': n => `Use the Trail Cutter ${times(n)}`,
    'use-stealth': n => `Use Ghost Trail ${times(n)}`,
    'use-decoy': n => `Send out ${n} Decoys`,
    'use-magnet': n => `Use the Magnet ${times(n)}`,
    'use-jump': n => `Use the Jump power ${times(n)}`,
    'use-mine': n => `Throw ${n} Sticky Mines`,
    kill: n => `Knock out ${riders(n)}`,
    trail: n => `Knock out ${riders(n)} with your trail`,
    mine: n => `Knock out ${riders(n)} with Sticky Mines`,
    weapon: n => `Knock out ${riders(n)} with weapons`,
    first: n => (n === 1 ? 'Get the first knockout of a round' : `Get the first knockout in ${n} rounds`),
    double: n => `Knock out 2 riders within 10 seconds` + (n === 1 ? '' : ', ' + times(n)),
    streak: n => `Knock out 3 in a row without crashing` + (n === 1 ? '' : ', ' + times(n)),
    round: n => (n === 1 ? 'Win a round' : `Win ${n} rounds`),
    match: n => (n === 1 ? 'Finish a match' : `Finish ${n} matches`),
    win: n => (n === 1 ? 'Win a match' : `Win ${n} matches`),
    podium: n => (n === 1 ? 'Finish a match in the top 3' : `Finish ${n} matches in the top 3`),
  };
  const HINT = {
    near: 'Skim past a trail without touching it.',
    flip: 'Press Space in the air. The big ramps are the best place.',
    portal: 'Ride up the ramp in front of one.',
    alive: 'Without crashing, in one go.',
    weapon: 'Sticky Mines count, and the rare Homing Rocket.',
    'use-magnet': 'It pulls riders towards your trail.',
    round: 'In Quick Play or Practice.', first: 'In Quick Play or Practice.',
    podium: 'With at least 4 riders.',
  };

  // the browser follows the server's clock (sync), so a wrong clock on a PC doesn't change the day
  let skew = 0;
  const now = () => Date.now() + skew;
  const today = () => Math.floor(now() / DAY);
  const msLeft = () => DAY - (now() % DAY);
  const sync = serverNow => { skew = serverNow - Date.now(); };

  const forDay = day => LISTS.map((list, i) => {
    const [key, n] = list[(((day - START) % list.length) + list.length) % list.length];
    return { key, n, volts: VOLTS[i], tier: TIERS[i], text: TEXT[key](n), hint: HINT[key] || '' };
  });
  // "3 / 5", "4.2 / 8 km"
  const amount = (c, n) => (c.key === 'dist' ? `${(Math.floor(Math.min(n, c.n) / 100) / 10).toFixed(1)} / ${c.n / 1000} km` : `${Math.min(n, c.n)} / ${c.n}`);

  // What one knockout counts as. ko: this rider's memory between knockouts ({}); how: 'rocket' | 'mine' | anything
  // else = a trail; streak: knockouts in a row, this one included; first: the first knockout of the round
  function knockout(ko, how, streak, first, ms) {
    const weapon = how === 'rocket' || how === 'mine', out = weapon ? ['kill', how, 'weapon'] : ['kill', 'trail'];
    if (first) out.push('first');
    if (streak > 0 && streak % 3 === 0) out.push('streak');
    if (ko.at !== undefined && ms - ko.at <= 10000) { out.push('double'); ko.at = undefined; } else ko.at = ms;
    return out;
  }

  // Counts what one rider does; only today's three are kept. save(day, counts) -> Promise of the new state
  // { day, n: [..], done: [..], all }, asked for once at the start. After that it is saved the moment a challenge is
  // finished, else when flush() is called (round over, match over, leaving). onState(state) after every save.
  function tally(save, onState) {
    let day, list, state, adds, wait = 0;
    const finished = () => state && Date.now() >= wait && list.some((c, i) => !state.done[i] && state.n[i] + (adds[c.key] || 0) >= c.n);
    // two saves can be answered in the wrong order: progress never goes back
    const merge = s => (state && state.day === s.day ? { ...s, n: s.n.map((v, i) => Math.max(v, state.n[i])), done: s.done.map((v, i) => v || state.done[i]) } : s);
    const newDay = () => { day = today(); list = forDay(day); state = null; adds = {}; t.flush(true); };
    const t = {
      add(key, n = 1) {
        if (day !== today()) { t.flush(); newDay(); }
        const i = list.findIndex(c => c.key === key);
        if (i < 0 || (state && state.done[i])) return;
        adds[key] = (adds[key] || 0) + n;
        if (finished()) t.flush();
      },
      flush(force) {
        const mine = adds, out = {};
        for (const k in mine) { const n = Math.floor(mine[k]); if (n > 0) { out[k] = n; mine[k] -= n; } }
        if (!force && !Object.keys(out).length) return Promise.resolve(state);
        return Promise.resolve(save(day, out)).then(s => {
          s = merge(s);
          if (s.day === day) { state = s; if (finished()) t.flush(); }
          if (onState) onState(s);
          return s;
        }, () => { for (const k in out) mine[k] += out[k]; wait = Date.now() + 10000; return state; });      // not saved: keep it for the next try
      },
    };
    newDay();
    return t;
  }
  return { DAY, LISTS, TIERS, VOLTS, BONUS, today, msLeft, sync, forDay, amount, knockout, tally };
});
