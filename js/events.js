// =====================================================================
// Arena events: once in every match something happens to everybody at the same time. The rules, shared by the race page (practice) and the server (online).
//   storm  a thunderstorm: circles on the floor, a moment later lightning strikes there. It knocks riders out and burns holes into trails
//   moon   hardly any gravity: everybody can jump (SPACE), again and again, high over the trails
//   dark   the lights go out: you see your own headlight, the lamps of the others and the trails. Computer riders see less as well
// Not in the dragon fight, in Survival and in Core Heist. How it looks: js/events-fx.js
//   const E = NREvents.match(kind)                  a new match (kind: only for tests, else one after the other)
//   NREvents.tick(Sim, w, E, since, dt) -> [...]    every tick while a round runs (since: for how long already, in seconds). What happened:
//        { e: 'soon', k }  it is announced     { e: 'go', k }  it begins     { e: 'end', k }  it is over
//        { e: 'mark', id, x, z }  lightning will strike here     { e: 'bolt', id, x, z, hit: [riders it reached], cut: holes in trails }
//   NREvents.off(E)                                 the round is over: whatever was going on stops (-> true: something was)
//   NREvents.hop(Sim, w, b) -> true                 a jump on the moon; NREvents.aiHop: a computer rider wants to
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NREvents = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KINDS = ['storm', 'moon', 'dark'];
  const RULES = {
    WARN: 3,                                  // so long before it begins it is announced (s)
    LAST: { storm: 16, moon: 18, dark: 15 },  // so long it lasts
    FIRST: [30, 65],                          // after so many seconds of riding in a match
    ROUND: 6, RIDERS: 3,                      // never in the first seconds of a round, nor when fewer than that are riding
    BOLT: { EVERY: [0.45, 0.85], WARN: 1.4, R: 6.5, HIT: 5.4, HOLE: 6, AT: 0.7 },      // a new circle so often; so long until it strikes; as wide as it is drawn; who is that near is out; AT: so many of them where somebody is heading
    HOP: { T: 1.7, H: 6.2, REST: 0.25 },      // a jump on the moon: how long, how high, how long he has to ride in between
  };
  const from = ([a, b]) => a + Math.random() * (b - a);
  let turn = Math.floor(Math.random() * KINDS.length);

  function match(kind) { return { k: KINDS.includes(kind) ? kind : KINDS[turn++ % KINDS.length], at: kind ? 1 : from(RULES.FIRST), ridden: 0, done: false, on: null, id: 0 }; }
  const enough = w => { const A = w.bikes.filter(b => b.alive); return A.length >= RULES.RIDERS && (A[0].team === undefined || (A.some(b => b.team) && A.some(b => !b.team))); };

  function tick(Sim, w, E, since, dt) {
    const ev = [], O = E.on;
    if (!O) {
      if (E.done) return ev; E.ridden += dt;
      if (E.ridden >= E.at && since >= RULES.ROUND && enough(w)) { E.done = true; E.on = { k: E.k, t: -RULES.WARN, live: false, next: 0.1, marks: [] }; ev.push({ e: 'soon', k: E.k }); }
      return ev;
    }
    O.t += dt;
    if (!O.live && O.t >= 0) { O.live = true; w.moon = O.k === 'moon'; w.dim = O.k === 'dark'; ev.push({ e: 'go', k: O.k }); }
    if (O.live && O.k === 'storm') storm(Sim, w, E, dt, ev);
    if (O.t >= RULES.LAST[O.k] && !O.marks.length) { ev.push({ e: 'end', k: O.k }); E.on = null; w.moon = w.dim = false; }
    return ev;
  }
  function storm(Sim, w, E, dt, ev) {
    const B = RULES.BOLT, O = E.on, lim = w.HALF - 8, cl = v => Math.max(-lim, Math.min(lim, v));
    if ((O.next -= dt) <= 0 && O.t < RULES.LAST.storm - B.WARN) {
      O.next = from(B.EVERY); const A = w.bikes.filter(b => b.alive), o = Math.random() < B.AT && A.length ? A[Math.floor(Math.random() * A.length)] : null; let x, z;
      for (let k = 0; k < 6; k++) {
        if (o) { const d = (o.speed || 40) * B.WARN * from([0.8, 1.15]), s = from([-9, 9]), fx = Math.cos(o.h), fz = -Math.sin(o.h); x = cl(o.x + fx * d - fz * s); z = cl(o.z + fz * d + fx * s); } else { x = from([-0.8, 0.8]) * w.HALF; z = from([-0.8, 0.8]) * w.HALF; }
        if (!O.marks.some(m => Math.hypot(m.x - x, m.z - z) < B.R * 1.7)) break;
      }
      const m = { id: ++E.id, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, t: B.WARN }; O.marks.push(m); ev.push({ e: 'mark', id: m.id, x: m.x, z: m.z });
    }
    for (const m of O.marks) if ((m.t -= dt) <= 0) ev.push({ e: 'bolt', id: m.id, x: m.x, z: m.z, hit: w.bikes.filter(b => struck(Sim, b, m.x, m.z)).map(b => b.id), cut: Sim.holeAt(w, m.x, m.z, null, B.HOLE) || undefined });
    O.marks = O.marks.filter(m => m.t > 0);
  }
  const struck = (Sim, b, x, z) => b.alive && !Sim.shielded(b) && Math.hypot(b.x - x, b.z - z) < RULES.BOLT.HIT;
  function off(E, w) { const was = !!(E && E.on); if (was && E.on.t < 4) { E.done = false; E.at = E.ridden + 6; } if (E) E.on = null;      // (it had hardly begun: then it comes in the next round)
    if (w) w.moon = w.dim = false; return was; }

  // his jump on the moon: slow and high. He can flip in it, like in any other jump
  function hop(Sim, w, b) {
    const H = RULES.HOP; if (!w.moon || !b.alive || b.fx.jump > 0 || (b.hopAt !== undefined && w.time - b.hopAt < H.T + H.REST && w.time >= b.hopAt)) return false;
    b.fx.jump = b.jumpDur = H.T; b.jumpH = H.H; b.jumpBase = 0; b.jumpVy = 0; b.isFall = false; b.hopAt = w.time; b.hops = (b.hops || 0) + 1; return true;
  }
  function aiHop(Sim, w, b) { return !!w.moon && !(b.fx.jump > 0) && (Math.random() < 0.006 || (Math.random() < 0.3 && Sim.ray(w, b, b.x, b.z, b.h, 30) < 15)); }

  return { KINDS, RULES, match, tick, off, hop, aiHop, struck };
});
