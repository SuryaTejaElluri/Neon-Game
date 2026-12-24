// =====================================================================
// The other riders in an online race: where they are NOW.
// A message from a rider is old when it arrives: it went from their PC to the server and on to us (half their ping and half
// ours). At race speed that is 4 to 10 metres. So each of them is played ahead from the newest message, with the game's own
// physics (js/sim.js step): the same turn, ramps, jumps, portals and walls. Where his way ends at a trail he waits right in
// front of it for the server's word; he never rides through one on your screen. What the next message changes is blended in
// within a few pictures, place and speed alike, so nobody hops or shakes.
//   const R = NRRemote.create(Sim, world, { clock, ping, riding })     clock(): race clock (ms), ping(): our quickest round trip (ms),
//                                                                       riding(): false before the start (everyone stands still)
//   R.got(b, m, server)   a message: c (the sender's clock), x z h s st, in m j (see Sim.driveOf), ps, pg (their ping),
//                         f p y (new trail points: solid at once). server: from the server itself (its AI riders)
//   R.born(b, server)     he starts or comes back where he stands now (after Sim.respawn / startRound)
//   R.clock(b, c, go, server, pg)   a time signal during 3-2-1: his clock reads c, he starts at go. So his way to us is known at GO
//   R.gone(b)             he crashed
//   R.frame(b, dt, now)   every picture (now: its time on the race clock) -> b.x b.z b.h (where he is), b.sx b.sz b.sh (where to draw him), his jump, and b.wall /
//                         b.wallN: the newest bit of his trail (x, z, jump height), not confirmed yet but solid for you
// Also runs in Node (tests).
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRRemote = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX = 34;                        // most points of a trail that is not confirmed yet (0.4 s at full speed)
  const AHEAD = 400, SILENT = 250;       // never play further ahead than this (ms); no news for so long: he waits
  const SOFT = 13, TURN = 16;            // how quickly a correction is blended in (place, heading)
  const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  function create(Sim, world, opt) {
    const C = Sim.C, T = C.TICK, D = Sim.DRIVE;
    world.far = true;

    // Their clock on ours: the quickest trip of the last seconds, moving 1 ms per message at most, so it never jumps
    function local(k, ms) {
      const now = opt.clock(); if (typeof ms !== 'number' || !isFinite(ms)) return now;
      k.win.push(now - ms); if (k.win.length > 90) k.win.shift();
      let lo = Infinity; for (const v of k.win) if (v < lo) lo = v;
      if (k.off === null || k.n < 20) k.off = lo; else k.off += Math.max(-1, Math.min(1, lo - k.off));
      k.n++; return ms + k.off;
    }
    const state = b => b.far || (b.far = { clk: { off: null, win: [], n: 0 }, trip: 0, t: null, news: null, first: false, go: undefined, g: null, inp: null, done: 0, stuck: false, path: new Float32Array(MAX * 3), pn: 0, jumped: false,
      ox: 0, oz: 0, oh: 0, vx: 0, vz: 0, vh: 0, p: {}, q: {} });

    // a stand-in for the bike, at the moment of the message
    function start(b, R, m) {
      const g = R.g || (R.g = { id: b.id, sham: b, px: [], pz: [], pd: [], pt: [], py: [], pj: [], n: 0, tail: 0, odo: 0 });
      g.x = g.px0 = m.x; g.z = g.pz0 = m.z; g.h = g.h0 = m.h; g.speed = m.s; g.steer = m.st; g.alive = true; g.boosting = !!m.bo; g.nx = undefined; g.bounceT = 0; g.warpT = 0; g.warps = 0; g.safe = 0; g.inAir = false; g.jumpVy = 0; g.isFall = false; g.jumpBase = g.jumpH = g.jumpDur = 0;
      const drive = m.m === undefined ? (m.bo ? D.speed : m.s > C.CRUISE + 1 ? D.gas : D.cruise) : m.m;      // (no m: an old message)
      g.fx = { speed: drive === D.speed ? 9 : 0, near: drive === D.near ? 9 : 0, jump: 0, ghost: m.ps && !m.j ? 9 : 0 };
      if (m.j) { g.fx.jump = m.j[0]; g.jumpDur = m.j[1]; g.jumpVy = m.j[2]; g.jumpBase = m.j[3]; g.jumpH = m.j[4]; g.isFall = !!m.j[5]; g.inAir = true; }
      R.inp = { steer: m.in === undefined ? m.st : m.in, accel: drive === D.gas, brake: drive === D.brake }; R.done = 0; R.stuck = false; R.jumped = false; R.pn = 0; mark(R, g, true);
    }
    // the way of his back wheel: his trail
    function mark(R, g, first) {
      const x = g.x - Math.cos(g.h) * C.TAIL, z = g.z + Math.sin(g.h) * C.TAIL, P = R.path, k = R.pn * 3;
      if (R.pn >= MAX || (!first && Math.hypot(x - P[k - 3], z - P[k - 2]) < C.PT_SPACING)) return;
      P[k] = x; P[k + 1] = z; P[k + 2] = Sim.jumpY(g); R.pn++;
    }
    // plays him ahead to `ms` after his message and says where he is then
    function at(R, ms, out) {
      const g = R.g, ticks = Math.floor(ms / 1000 / T) + 1;
      while (R.done < ticks) {
        R.done++; if (R.stuck) { g.px0 = g.x; g.pz0 = g.z; g.h0 = g.h; continue; }
        const w0 = g.warps, x = g.x, z = g.z, h = g.h;
        if (Sim.step(world, g, R.inp)) { g.x = g.px0 = x; g.z = g.pz0 = z; g.h = g.h0 = h; g.alive = true; R.stuck = true; continue; }      // a trail: he waits in front of it
        if (g.warps !== w0) { R.jumped = true; R.pn = 0; mark(R, g, true); } else mark(R, g);
      }
      const k = Math.max(0, Math.min(1, ms / 1000 / T - (R.done - 1)));
      out.x = g.px0 + (g.x - g.px0) * k; out.z = g.pz0 + (g.z - g.pz0) * k; out.h = g.h0 + angle(g.h, g.h0) * k;
      const v = R.stuck ? 0 : g.speed; out.vx = Math.cos(out.h) * v; out.vz = -Math.sin(out.h) * v; out.left = g.fx.jump > 0 ? g.fx.jump + (1 - k) * T : 0;
      return out;
    }
    // how long ago his message was true. One tick less: your own bike, too, is drawn between its last two ticks
    const age = (R, now) => Math.max(0, Math.min(AHEAD, Math.min(now - R.t, SILENT) + R.trip - T * 1000));

    return {
      MAX,
      got(b, m, server) {
        const R = state(b), t = local(R.clk, m.c);
        if (m.pg > 0) R.theirs = Math.min(400, m.pg); R.server = !!server;
        if (m.p && m.p.length) Sim.addPoints(world, b, m.f, m.p, m.y);
        R.news = m; R.newsT = t;
      },
      clock(b, c, go, server, pg) { const R = state(b); local(R.clk, c); R.go = go; R.server = !!server; if (pg > 0) R.theirs = Math.min(400, pg); },
      born(b, server) {
        const R = state(b); R.go = undefined; R.server = !!server; R.news = null; R.first = true; R.ox = R.oz = R.oh = R.vx = R.vz = R.vh = 0; b.wallN = 0;
        start(b, R, { x: b.x, z: b.z, h: b.h, s: b.speed, st: 0, in: 0, m: D.gas, ps: 1 }); R.t = null;
      },
      gone(b) { const R = b.far; if (R) { R.g = null; R.news = null; R.first = false; } b.wallN = 0; },
      frame(b, dt, now = opt.clock()) {
        const R = state(b), mine = opt.ping() || 80, want = R.server ? mine / 2 : (mine + (R.theirs || mine)) / 2;
        R.trip = R.trip ? R.trip + (want - R.trip) * (1 - Math.exp(-dt * 1.5)) : want;          // (ping readings jump: ease into them)
        if (!R.g) { if (!R.news) { start(b, R, { x: b.x, z: b.z, h: b.h, s: 0, st: 0, in: 0, m: D.cruise }); R.stuck = true; R.t = now; } else { start(b, R, R.news); R.t = R.newsT; R.news = null; } }
        // until his first message: he stands on his line, and rides from his own GO on (the time signals before it say when that is;
        // without any: from the moment we hear of him)
        if (R.first && !R.news) {
          if (R.go !== undefined) R.t = R.go + R.clk.off;
          else if (R.t === null) { if (!opt.riding()) { b.sx = b.x; b.sz = b.z; b.sh = b.h; b.wallN = 0; return; } R.t = now + (R.server ? 0 : R.theirs || mine) - T * 1000; }
        } else R.first = false;
        const p = R.p;
        // the difference runs out like a soft spring: no jump in place, none in speed. (First, so that what is added below starts from exactly here)
        { const e = Math.exp(-SOFT * dt), ax = R.vx + SOFT * R.ox, az = R.vz + SOFT * R.oz; R.vx = (R.vx - ax * SOFT * dt) * e; R.vz = (R.vz - az * SOFT * dt) * e; R.ox = (R.ox + ax * dt) * e; R.oz = (R.oz + az * dt) * e; }
        { const e = Math.exp(-TURN * dt), a = R.vh + TURN * R.oh; R.vh = (R.vh - a * TURN * dt) * e; R.oh = (R.oh + a * dt) * e; }
        if (R.news) {
          const was = R.t !== null, q = was ? at(R, age(R, now), R.q) : p; start(b, R, R.news); R.t = R.newsT; R.news = null; at(R, age(R, now), p);
          const dx = q.x - p.x, dz = q.z - p.z;                                                  // (never drawn yet: nothing to blend)
          if (dx * dx + dz * dz > 64) { R.ox = R.oz = R.oh = R.vx = R.vz = R.vh = 0; }           // a portal or a new start: no gliding across the arena
          else { R.ox += dx; R.oz += dz; R.oh += angle(q.h, p.h); R.vx += q.vx - p.vx; R.vz += q.vz - p.vz; }
        } else at(R, age(R, now), p);
        if (R.stuck) {                                       // waiting at a trail: the correction must not push him through it
          const dx = Math.cos(p.h), dz = -Math.sin(p.h), f = R.ox * dx + R.oz * dz, v = R.vx * dx + R.vz * dz;
          if (f > 0) { R.ox -= f * dx; R.oz -= f * dz; } if (v > 0) { R.vx -= v * dx; R.vz -= v * dz; }
        }
        const g = R.g; b.x = p.x; b.z = p.z; b.h = p.h; b.speed = g.speed; b.steer = R.stuck ? 0 : g.steer; b.boosting = g.fx.speed > 0;
        b.fx.jump = p.left; b.jumpDur = g.jumpDur; b.jumpVy = g.jumpVy; b.jumpBase = g.jumpBase; b.jumpH = g.jumpH; b.isFall = g.isFall;
        b.sx = p.x + R.ox; b.sz = p.z + R.oz; b.sh = p.h + R.oh;
        // the newest bit of his trail: from his last confirmed point along the way he was played, to his back wheel
        const w = b.wall || (b.wall = new Float32Array((MAX + 3) * 3)), last = b.n - 1, P = R.path, jy = Sim.jumpY(b); let n = 0;
        const far = last < 0 || R.jumped || Math.hypot(P[0] - b.px[last], P[1] - b.pz[last]) > Sim.STRUCT.GAP; b.farSide = far;      // (through a portal: only the bit on the far side)
        const add = (x, z, j) => { w[n * 3] = x; w[n * 3 + 1] = z; w[n * 3 + 2] = j; n++; };
        if (!far) add(b.px[last], b.pz[last], b.pj[last] || 0);
        for (let i = 0; i < R.pn; i++) { const f = R.pn > 1 ? i / (R.pn - 1) : 1, x = P[i * 3] + R.ox * f, z = P[i * 3 + 1] + R.oz * f; if (n && Math.hypot(x - w[n * 3 - 3], z - w[n * 3 - 2]) < 0.25) continue; add(x, z, P[i * 3 + 2]); }
        const tx = b.sx - Math.cos(b.sh) * C.TAIL, tz = b.sz + Math.sin(b.sh) * C.TAIL;
        // (played up to the next tick: points beyond his back wheel come off again)
        while (n > 1 && (w[n * 3 - 3] - tx) * Math.cos(b.sh) - (w[n * 3 - 2] - tz) * Math.sin(b.sh) > -0.05) n--;
        add(tx, tz, jy); b.wallN = n;
      },
      // for the tests and the FPS line: how far ahead of his newest message he is shown (ms)
      ahead(b) { const R = b.far; return R && R.t !== null && R.g ? age(R, opt.clock()) : 0; },
    };
  }
  return { create, MAX };
});
