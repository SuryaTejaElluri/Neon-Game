// =====================================================================
// Core Heist: two teams, each with a glowing core in its base. Ride into the other base, grab their core and carry it home.
// Its rules, shared by the race page and the server (UMD: window.NRHeist / require()). How it looks: js/heist-view.js
//
// Team 0 lives at +z, team 1 at -z (as their start lines, js/sim.js spawn). A core is
//   home    : on its stand. An enemy who rides up to it takes it
//   carried : it floats above a rider, who is a little slower. In his own base it is a point, and the core is back on its stand
//   down    : he crashed. It lies there for DOWN seconds: his team can pick it up again, its own team sends it home by touching it
// Whoever has more cores wins (first to a number, or when the clock is out). Crashed riders come back near their base.
//
//   const H = NRHeist.create(Sim)
//   H.start(w)               both cores home -> w.heist { cores: [of team 0, of team 1], score: [team 0, team 1] }
//   H.tick(w, T)             one step -> events: { e: 'take' | 'drop' | 'back' | 'score', c: whose core, i: rider (-1: nobody), x, z }
//   H.base(w, team)          { x, z } of a base
//   H.spot(w, b)             where a rider comes back
//   H.goal(w, b)             what a computer rider is after: { x, z, w } (js/sim.js aiThink)
//   H.pack(w) / H.unpack(w, m)   the state in a message
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRHeist = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RULES = {
    BACK: 38,              // a base is so far in front of the fence (m)
    TAKE: 7.5, HOME: 13,   // so close to a core to take it; so close to the middle of the base to bring one home
    LOAD: 0.93,            // how much of his speed is left to whoever carries one
    DOWN: 14,              // so long a dropped core lies there before it goes home by itself (s)
    TARGETS: [2, 3, 5],
  };
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
  function create(Sim) {
    const base = (w, t) => ({ x: 0, z: (t ? -1 : 1) * (w.HALF - RULES.BACK) });
    const home = (w, c) => { const q = base(w, c.team); c.st = 'home'; c.by = -1; c.x = q.x; c.z = q.z; c.left = 0; };
    function load(w) { for (const b of w.bikes) b.load = false; for (const c of w.heist.cores) if (c.st === 'carried' && w.bikes[c.by]) w.bikes[c.by].load = true; }
    function start(w) { w.heist = { cores: [0, 1].map(team => ({ team, st: 'home', by: -1, x: 0, z: 0, left: 0 })), score: [0, 0] }; w.heist.cores.forEach(c => home(w, c)); w.goal = goal; load(w); return w.heist; }
    // a dropped core never lies inside a ramp's lip or a gate platform, nor right at the fence
    function lay(w, c, x, z) {
      const E = w.HALF - 12; c.x = Math.max(-E, Math.min(E, x)); c.z = Math.max(-E, Math.min(E, z));
      for (const o of w.layout.boxes) if (Sim.inBlock(o, c.x, c.z, 3)) { c.x += Math.sign(-o.x || 1) * (o.hl + 8); }
    }
    function tick(w, T) {
      const h = w.heist, ev = []; if (!h) return ev;
      for (const c of h.cores) {
        if (c.st === 'carried') {
          const b = w.bikes[c.by], q = base(w, 1 - c.team);
          if (!b || !b.alive) { c.st = 'down'; c.left = RULES.DOWN; const i = c.by; c.by = -1; lay(w, c, b ? b.x : c.x, b ? b.z : c.z); ev.push({ e: 'drop', c: c.team, i, x: c.x, z: c.z }); continue; }
          c.x = b.x; c.z = b.z;
          if (Math.hypot(b.x - q.x, b.z - q.z) < RULES.HOME) { h.score[1 - c.team]++; const i = c.by; home(w, c); ev.push({ e: 'score', c: c.team, i, x: q.x, z: q.z }); }
          continue;
        }
        if (c.st === 'down' && (c.left -= T) <= 0) { home(w, c); ev.push({ e: 'back', c: c.team, i: -1, x: c.x, z: c.z }); continue; }
        let best = null, bd = RULES.TAKE;
        for (const b of w.bikes) {
          if (!b.alive || (c.st === 'home' && b.team === c.team) || Sim.jumpY(b) > 5 || h.cores.some(o => o.st === 'carried' && o.by === b.id)) continue;
          const d = Math.hypot(b.x - c.x, b.z - c.z); if (d < bd) { bd = d; best = b; }
        }
        if (!best) continue;
        if (best.team === c.team) { home(w, c); ev.push({ e: 'back', c: c.team, i: best.id, x: best.x, z: best.z }); }
        else { c.st = 'carried'; c.by = best.id; c.x = best.x; c.z = best.z; ev.push({ e: 'take', c: c.team, i: best.id, x: best.x, z: best.z }); }
      }
      if (ev.length) load(w); return ev;
    }
    // near his own base, looking at the middle, where nobody is in the way
    function spot(w, b) {
      const q = base(w, b.team), s = Math.sign(q.z); let best = null, bs = -1e9;
      for (let k = 0; k < 24; k++) {
        const x = (Math.random() - 0.5) * 240, z = q.z - s * (6 + Math.random() * 46), h = Math.PI / 2 * s + (Math.random() - 0.5) * 0.7; if (Math.abs(x) < 16 || Sim.nearRamp(w, x, z, 8)) continue;
        let near = 1e9; for (const o of w.bikes) if (o !== b && o.alive) near = Math.min(near, Math.hypot(o.x - x, o.z - z)); const v = Math.min(60, Sim.ray(w, b, x, z, h, 60)) + Math.min(30, near); if (v > bs) { bs = v; best = { x, z, h }; }
      }
      return best || { x: 60, z: q.z - s * 20, h: Math.PI / 2 * s };
    }
    // The computer riders share the work: two of three go for the core, the third one looks after their own
    function goal(w, b) {
      const h = w.heist; if (!h) return null; const mine = h.cores[b.team], theirs = h.cores[1 - b.team], my = base(w, b.team), dist = (x, z) => Math.hypot(x - b.x, z - b.z);
      if (theirs.by === b.id) return { x: my.x, z: my.z, w: 44 };
      let seat = 0; for (const o of w.bikes) { if (o === b) break; if (o.team === b.team) seat++; } const keeper = seat % 3 === 2;
      const closest = c => { let n = 0; const d = dist(c.x, c.z); for (const o of w.bikes) if (o !== b && o.alive && o.team === b.team && Math.hypot(o.x - c.x, o.z - c.z) < d) n++; return n; };
      if (mine.st === 'carried' && (keeper || closest(mine) < 2)) {                // cut the thief off on his way home
        const o = w.bikes[mine.by], q = base(w, 1 - b.team), a = Math.atan2(-(q.z - o.z), q.x - o.x), t = Math.min(1.6, dist(o.x, o.z) / 70) + 0.35; return { x: o.x + Math.cos(a) * o.speed * t, z: o.z - Math.sin(a) * o.speed * t, w: 30 };
      }
      if (mine.st === 'down' && (keeper || closest(mine) < 1)) return { x: mine.x, z: mine.z, w: 34 };
      if (keeper) { const a = w.time * 0.5 + b.id * 2.1, r = 46; return { x: my.x + Math.cos(a) * r * 1.7, z: my.z - Math.sign(my.z) * (30 + Math.sin(a) * 24), w: 14 }; }
      if (theirs.st === 'carried') { const o = w.bikes[theirs.by], s = seat % 2 ? 1 : -1; return { x: o.x + Math.sin(o.h) * 22 * s + Math.cos(o.h) * 14, z: o.z + Math.cos(o.h) * 22 * s - Math.sin(o.h) * 14, w: 12 }; }      // ride along with him
      return { x: theirs.x, z: theirs.z, w: 30 };
    }
    const r1 = v => Math.round(v * 10) / 10;
    const pack = w => ({ s: w.heist.score, c: w.heist.cores.map(c => [c.st === 'home' ? 0 : c.st === 'carried' ? 1 : 2, c.by, r1(c.x), r1(c.z), r1(c.left)]) });
    function unpack(w, m) { if (!w.heist) start(w); w.heist.score = m.s.slice(); m.c.forEach((q, k) => { const c = w.heist.cores[k]; c.st = ['home', 'carried', 'down'][q[0]]; c.by = q[1]; c.x = q[2]; c.z = q[3]; c.left = q[4]; }); load(w); }
    return { start, tick, base, spot, goal, pack, unpack, load };
  }
  return { create, RULES, angle };
});
