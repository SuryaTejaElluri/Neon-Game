// =====================================================================
// The other riders in an online race: where they are NOW.
// A message from a rider is old when it arrives: it went from their PC to the server and on to us (half their ping and half
// ours). At race speed that is 4 to 10 metres. So each of them is played ahead from the newest message, with the game's own
// physics (js/sim.js step): the same turn, ramps, jumps, portals and walls. Where his way ends at a trail he waits right in
// front of it for the server's word; he never rides through one on your screen. What the next message changes is blended in
// within a few pictures, place and speed alike, so nobody hops or shakes.
//   const R = NRRemote.create(Sim, world, { clock, ping, riding })     clock(): race clock (ms), ping(): our quickest round trip (ms),
//                                                                       riding(): false before the start (everyone stands still)
//   R.got(b, m, server)   a message: c (the sender's clock), x z h s st, in m j (see Sim.driveOf), fl (his flip, Sim.flipOf), ps, pg (their ping),
//                         f p y (new trail points: solid at once). server: from the server itself (its AI riders)
//   R.born(b, server)     he starts or comes back where he stands now (after Sim.respawn / startRound)
//   R.clock(b, c, go, server, pg)   a time signal during 3-2-1: his clock reads c, he starts at go. So his way to us is known at GO
//   R.gone(b)             he crashed
//   R.frame(b, dt, now)   every picture (now: its time on the race clock) -> b.x b.z b.h (where he is), b.sx b.sz b.sh (where to draw him), his jump, and b.wall /
//                         b.wallN: the newest bit of his trail (x, z, jump height), not confirmed yet but solid for you
//   R.beast(D, FALL)      the same for the dragon (js/dragon.js): got(d, m, ms), born(d), frame(d, dt) -> d.x d.y d.z d.h where it is now, and its body
// Also runs in Node (tests).
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRRemote = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Never play further ahead than AHEAD (ms); no news for SILENT ms: he waits. A slow PC is silent for 0.1 to 0.5 s now and then and makes up for it at once
  // (game.html CATCH): stopping its bike any earlier made it stand still and then hop
  const AHEAD = 760, SILENT = 600, MAX = 72;      // MAX: most points of a trail that is not confirmed yet (that long at full speed)
  const SOFT = 13, TURN = 16, HURRY = 7; // how quickly a correction is blended in (place, heading); big ones, from 4 m on, go up to this much quicker
  const HOP = 24;                        // further off than this (m): he came through a portal. Everything else glides, nobody hops
  const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  function create(Sim, world, opt) {
    const C = Sim.C, T = C.TICK, D = Sim.DRIVE;
    world.far = true;

    // Their clock on ours: the quickest trip of the last seconds. It never jumps: small differences go away 1 ms per message, big ones
    // within a second (the first messages can come in a heap, while the page is still busy: then all of them look slow)
    function local(k, ms) {
      const now = opt.clock(); if (typeof ms !== 'number' || !isFinite(ms)) return now;
      k.win.push(now - ms); if (k.win.length > 90) k.win.shift();
      let lo = Infinity; for (const v of k.win) if (v < lo) lo = v;
      if (k.off === null || k.n < 20) k.off = lo; else { const d = lo - k.off, m = Math.max(1, Math.abs(d) * 0.12); k.off += Math.max(-m, Math.min(m, d)); }
      k.n++; return ms + k.off;
    }
    const state = b => b.far || (b.far = { clk: { off: null, win: [], n: 0 }, trip: 0, t: null, news: null, first: false, go: undefined, g: null, inp: null, done: 0, stuck: false, path: new Float32Array(MAX * 3), pn: 0, jumped: false,
      ox: 0, oz: 0, oh: 0, vx: 0, vz: 0, vh: 0, p: {}, q: {} });

    // a stand-in for the bike, at the moment of the message
    function start(b, R, m) {
      const g = R.g || (R.g = { id: b.id, sham: b, px: [], pz: [], pd: [], pt: [], py: [], pj: [], n: 0, tail: 0, odo: 0 });
      g.x = g.px0 = m.x; g.z = g.pz0 = m.z; g.h = g.h0 = m.h; g.speed = m.s; g.steer = m.st; g.load = b.load; g.alive = true; g.boosting = !!m.bo; g.nx = undefined; g.bounceT = 0; g.warpT = 0; g.warps = 0; g.safe = 0; g.inAir = false; g.jumpVy = 0; g.isFall = false; g.jumpBase = g.jumpH = g.jumpDur = 0;
      const drive = m.m === undefined ? (m.bo ? D.speed : m.s > C.CRUISE + 1 ? D.gas : D.cruise) : m.m;      // (no m: an old message)
      g.flips = 0; g.fx = { flip: 0, speed: drive === D.speed ? 9 : 0, near: drive === D.near ? 9 : 0, ice: drive === D.ice ? 9 : 0, jump: 0, ghost: m.ps && !m.j ? 9 : 0 };
      if (m.j) { g.fx.jump = m.j[0]; g.jumpDur = m.j[1]; g.jumpVy = m.j[2]; g.jumpBase = m.j[3]; g.jumpH = m.j[4]; g.isFall = !!m.j[5]; g.inAir = true; if (m.fl) { g.fx.flip = m.fl[0]; g.flipKind = m.fl[1]; g.flips = m.fl[2]; } }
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
        { const S = SOFT + Math.max(0, Math.min(HURRY, (Math.hypot(R.ox, R.oz) - 4) * 2)), e = Math.exp(-S * dt), ax = R.vx + S * R.ox, az = R.vz + S * R.oz; R.vx = (R.vx - ax * S * dt) * e; R.vz = (R.vz - az * S * dt) * e; R.ox = (R.ox + ax * dt) * e; R.oz = (R.oz + az * dt) * e; }
        { const e = Math.exp(-TURN * dt), a = R.vh + TURN * R.oh; R.vh = (R.vh - a * TURN * dt) * e; R.oh = (R.oh + a * dt) * e; }
        if (R.news) {
          const was = R.t !== null, q = was ? at(R, age(R, now), R.q) : p; start(b, R, R.news); R.t = R.newsT; R.news = null; at(R, age(R, now), p);
          const dx = q.x - p.x, dz = q.z - p.z;                                                  // (never drawn yet: nothing to blend)
          if (dx * dx + dz * dz > HOP * HOP) { R.ox = R.oz = R.oh = R.vx = R.vz = R.vh = 0; }           // a portal or a new start: no gliding across the arena
          else { R.ox += dx; R.oz += dz; R.oh += angle(q.h, p.h); R.vx += q.vx - p.vx; R.vz += q.vz - p.vz; }
        } else at(R, age(R, now), p);
        if (R.stuck) {                                       // waiting at a trail: the correction must not push him through it
          const dx = Math.cos(p.h), dz = -Math.sin(p.h), f = R.ox * dx + R.oz * dz, v = R.vx * dx + R.vz * dz;
          if (f > 0) { R.ox -= f * dx; R.oz -= f * dz; } if (v > 0) { R.vx -= v * dx; R.vz -= v * dz; }
        }
        const g = R.g; b.x = p.x; b.z = p.z; b.h = p.h; b.speed = g.speed; b.steer = R.stuck ? 0 : g.steer; b.boosting = g.fx.speed > 0;
        b.fx.jump = p.left; b.jumpDur = g.jumpDur; b.jumpVy = g.jumpVy; b.jumpBase = g.jumpBase; b.jumpH = g.jumpH; b.isFall = g.isFall; b.fx.flip = g.fx.flip; b.flipKind = g.flipKind; b.flips = g.flips;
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
      // The dragon. The server moves it and says 30 times a second where it is, how fast it swims, turns and climbs. It is played ahead
      // on that curve for as long as the news was on its way, and what the next message changes is blended in, as with the riders
      beast(D, FALL) {
        const R = { clk: { off: null, win: [], n: 0 }, trip: 0, t: null, m: null, ox: 0, oy: 0, oz: 0, oh: 0 }, EX = 40, FAR = 400, QUIET = 250, p = {}, q = {};
        const at = (m, ms, out, way) => {
          let x = m.x, y = m.y, z = m.z, h = m.h, left = Math.max(0, ms) / 1000, n = 0, far = 0; const v = m.m === 2 || m.m === 13, up = m.m > 8;      // (js/dragon.js MODES: 2 it leaps, 13 it falls, 9 to 12 it flies)
          if (way) { way[0] = x; way[1] = y; way[2] = z; n = 1; }
          for (let t = 0; left > 1e-6; ) { const s = Math.min(T, left); left -= s; t += s; h += m.tr * s; x += Math.cos(h) * m.s * s; z -= Math.sin(h) * m.s * s; y += (v ? m.v - FALL * t : up ? m.v : m.v * Math.max(0, 1 - t * 4)) * s; far += m.s * s; if (way && far > 0.8 && n < EX) { far = 0; way[n * 3] = x; way[n * 3 + 1] = y; way[n * 3 + 2] = z; n++; } }
          const E = world.HALF - 7; out.x = Math.max(-E, Math.min(E, x)); out.y = Math.max(1.5, y); out.z = Math.max(-E, Math.min(E, z)); out.h = h; out.n = n; return out;
        };
        const age = now => (R.t === null ? 0 : Math.max(0, Math.min(FAR, Math.min(now - R.t, QUIET) + R.trip))), way = new Float32Array(EX * 3);
        return {
          got(d, m, ms) {
            const now = opt.clock(), was = R.m, t = local(R.clk, ms); if (was) at(was, age(now), q); D.unpack(d, m); R.m = m; R.t = t; d.t0 = m.t; at(m, age(now), p);
            if (was) { const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; if (dx * dx + dz * dz > 900) R.ox = R.oy = R.oz = R.oh = 0; else { R.ox += dx; R.oy += dy; R.oz += dz; R.oh += angle(q.h, p.h); } }
          },
          // it begins (GO): straight on from where it stands, until the first message
          born(d) { R.m = { x: d.x, y: d.y, z: d.z, h: d.h, s: d.s, tr: 0, v: 0, m: 1, t: 0 }; R.trip = (opt.ping() || 80) / 2; R.t = opt.clock(); d.t0 = 0; at(R.m, age(opt.clock()), p); R.ox = d.x - p.x; R.oy = d.y - p.y; R.oz = d.z - p.z; R.oh = 0; },
          gone() { R.m = null; R.t = null; R.ox = R.oy = R.oz = R.oh = 0; },
          frame(d, dt, now = opt.clock()) {
            if (!R.m) return; const want = (opt.ping() || 80) / 2; R.trip = R.trip ? R.trip + (want - R.trip) * (1 - Math.exp(-dt * 1.5)) : want;
            const e = Math.exp(-SOFT * 0.7 * dt), a = age(now); R.ox *= e; R.oy *= e; R.oz *= e; R.oh *= e; at(R.m, a, p, way);
            d.x0 = d.x = p.x + R.ox; d.y0 = d.y = p.y + R.oy; d.z0 = d.z = p.z + R.oz; d.h0 = d.h = p.h + R.oh; d.s = R.m.s; d.tr = R.m.tr; d.t = (d.t0 || 0) + a / 1000;
            // the newest bit of its way, from its head back to the last confirmed point
            const ex = d.ex || (d.ex = new Float32Array(EX * 3)); for (let i = 0; i < p.n; i++) { const o = (p.n - 1 - i) * 3, f = p.n > 1 ? 1 - i / (p.n - 1) : 1; ex[i * 3] = way[o] + R.ox * f; ex[i * 3 + 1] = way[o + 1] + R.oy * f; ex[i * 3 + 2] = way[o + 2] + R.oz * f; } d.exN = p.n;
            if (d.rest > 0) d.rest = Math.max(0, d.rest - dt); { const L = D.lengthOf(d); d.len += Math.max(-26 * dt, Math.min(26 * dt, L - d.len)); } D.spine(d);
          },
        };
      },
      // for the tests and the FPS line: how far ahead of his newest message he is shown (ms)
      ahead(b) { const R = b.far; return R && R.t !== null && R.g ? age(R, opt.clock()) : 0; },
    };
  }
  return { create, MAX };
});
