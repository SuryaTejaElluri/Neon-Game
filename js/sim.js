// =====================================================================
// Neon Rush simulation: bike physics, light trails, collisions, AI.
// The SAME file runs in the browser (window.NRSim) and on the server
// (require('../js/sim.js')), so every machine moves bikes identically.
// No rendering here – just numbers.
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRSim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    HALF: 120,            // arena half-size (m)
    TICK: 1 / 60,         // fixed simulation step (s)
    CRUISE: 17, MAXS: 30, BOOSTS: 44, MINS: 9,   // speeds (m/s)
    ACC: 11, DEC: 7,
    PT_SPACING: 0.8,      // metres between trail points
    TRAIL_LIFE: 5,        // seconds a light wall stays before it disappears
    TRAIL_MAXPTS: 750,    // safety cap (points)
    GC: 8,                // collision grid cell (m)
    SELF_SKIP: 5,         // ignore own newest trail segments
    NOSE: 1.25, TAIL: 1.3, // bike front / ribbon start offsets (m)
    CONTACT: 1.8,         // bike-to-bike crash distance (m)
  };
  // Power-ups: three fixed spots down the middle of the arena. Each time a spot comes back,
  // it carries the NEXT power in the cycle (speed -> jump -> ghost -> speed ...), so the powers swap places.
  //   speed: much faster for a few seconds, no boost used
  //   jump : leap over trails (the trail under you keeps going)
  //   ghost: invincible: ride through trails and other bikes (arena walls still count)
  const PW = {
    TYPES: ['speed', 'jump', 'ghost'],
    SPOTS: [[0, -52], [0, 0], [0, 52]],
    RADIUS: 3.4, RESPAWN: 8,
    DUR: { speed: 4, jump: 1.1, ghost: 4 },
    SUPER: 54, JUMP_H: 4.2,
  };

  // ---------------------------------------------------------------- world
  function createWorld(half) {
    const HALF = half || C.HALF, GN = Math.ceil(HALF * 2 / C.GC);
    return { HALF, GN, cells: Array.from({ length: GN * GN }, () => []), stampArr: new Uint32Array(GN * GN), stamp: 1, bikes: [], time: 0 };
  }
  function newBike(id, o) {
    o = o || {};
    return {
      id, name: o.name || 'Rider', color: o.color || '#1e8cff', kind: o.kind || 'ai', pid: o.id || null, team: o.team || null,
      x: 0, z: 0, h: 0, px0: 0, pz0: 0, h0: 0, speed: C.CRUISE, steer: 0, boost: 100, boosting: false, alive: true,
      px: [], pz: [], pd: [], pt: [], n: 0, tail: 0, odo: 0,
      aiSteer: 0, aiBoost: false, aiTimer: id, chaos: 3 + Math.random() * 6, aggro: 0.2 + Math.random() * 0.8,
      pw: null, fx: { speed: 0, jump: 0, ghost: 0 },      // held power + seconds left on active ones
    };
  }
  function clearGrid(w) { for (const c of w.cells) c.length = 0; }
  const cl = (w, v) => Math.max(0, Math.min(w.GN - 1, Math.floor((v + w.HALF) / C.GC)));

  function addSeg(w, b, g) {         // segment from point g-1 to g
    const x1 = b.px[g - 1], z1 = b.pz[g - 1], x2 = b.px[g], z2 = b.pz[g];
    const ref = b.id * 1e7 + g;
    for (let cx = cl(w, Math.min(x1, x2)); cx <= cl(w, Math.max(x1, x2)); cx++)
      for (let cz = cl(w, Math.min(z1, z2)); cz <= cl(w, Math.max(z1, z2)); cz++) w.cells[cz * w.GN + cx].push(ref);
  }
  function pushPoint(w, b, x, z) {
    if (b.n > 0) b.odo += Math.hypot(x - b.px[b.n - 1], z - b.pz[b.n - 1]);
    b.px.push(x); b.pz.push(z); b.pd.push(b.odo); b.pt.push(w.time); b.n++;
    if (b.n > 1) addSeg(w, b, b.n - 1);
    if (b.n - b.tail > C.TRAIL_MAXPTS) b.tail++;
  }
  // Advance the world clock by dt seconds and drop wall segments older than TRAIL_LIFE.
  // (Each machine stamps points when it receives them, so all copies expire within ~0.1 s of each other.)
  function advance(w, dt) {
    w.time += dt;
    const cutoff = w.time - C.TRAIL_LIFE;
    for (const b of w.bikes) while (b.tail < b.n - 1 && b.pt[b.tail + 1] <= cutoff) b.tail++;
  }

  // t in [0,1] along p->q where it crosses a->b, or -1
  function segT(px, pz, qx, qz, ax, az, bx, bz) {
    const rx = qx - px, rz = qz - pz, sx = bx - ax, sz = bz - az;
    const den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) return -1;
    const ux = ax - px, uz = az - pz;
    const t = (ux * sz - uz * sx) / den, u = (ux * rz - uz * rx) / den;
    return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
  }
  function segOwner(w, self, ref) {
    const o = w.bikes[(ref / 1e7) | 0], g = ref % 1e7;
    if (!o || g - 1 < o.tail || g >= o.n) return null;
    if (o === self && g > o.n - 1 - C.SELF_SKIP) return null;
    return o;
  }
  // First trail hit along p->q (t in 0..1) or -1. w.hitBy = id of the bike whose trail was hit.
  function sweep(w, self, px, pz, qx, qz) {
    w.stamp++;
    let best = 2; w.hitBy = -1;
    for (let cx = cl(w, Math.min(px, qx)); cx <= cl(w, Math.max(px, qx)); cx++)
      for (let cz = cl(w, Math.min(pz, qz)); cz <= cl(w, Math.max(pz, qz)); cz++) {
        const ci = cz * w.GN + cx; if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = segOwner(w, self, ref); if (!o) continue;
          const g = ref % 1e7;
          const t = segT(px, pz, qx, qz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]);
          if (t >= 0 && t < best) { best = t; w.hitBy = o.id; }
        }
      }
    return best <= 1 ? best : -1;
  }
  // Free distance from (ox,oz) along heading a (walls, trails, other bikes)
  function ray(w, self, ox, oz, a, maxD) {
    const dx = Math.cos(a), dz = -Math.sin(a), H = w.HALF - 1.5;
    let best = maxD;
    if (dx > 1e-6) best = Math.min(best, (H - ox) / dx); else if (dx < -1e-6) best = Math.min(best, (-H - ox) / dx);
    if (dz > 1e-6) best = Math.min(best, (H - oz) / dz); else if (dz < -1e-6) best = Math.min(best, (-H - oz) / dz);
    w.stamp++;
    const qx = ox + dx * best, qz = oz + dz * best, len = Math.hypot(qx - ox, qz - oz) || 1;
    for (let s = 0; s <= best; s += C.GC * 0.5) {
      const ci = cl(w, oz + dz * s) * w.GN + cl(w, ox + dx * s);
      if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
      for (const ref of w.cells[ci]) {
        const o = segOwner(w, self, ref); if (!o) continue;
        const g = ref % 1e7;
        const t = segT(ox, oz, qx, qz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]);
        if (t >= 0) best = Math.min(best, t * len);
      }
    }
    for (const o of w.bikes) {
      if (o === self || !o.alive) continue;
      const rx = o.x - ox, rz = o.z - oz, along = rx * dx + rz * dz;
      if (along > 0 && along < best && Math.abs(rx * dz - rz * dx) < 2) best = along;
    }
    return Math.max(0, best);
  }

  // ---------------------------------------------------------------- round setup
  function spawn(w, b, i, N) {
    const a = Math.PI / 2 + (i / N) * Math.PI * 2, r = Math.min(62, w.HALF * 0.52);
    b.x = Math.cos(a) * r; b.z = Math.sin(a) * r;
    b.h = -(a + Math.PI / 2) + 0.35;               // roughly tangential, angled slightly inward
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.px.length = b.pz.length = b.pd.length = b.pt.length = 0; b.n = 0; b.tail = 0; b.odo = 0;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined;
    pushPoint(w, b, b.x - Math.cos(b.h) * C.NOSE, b.z + Math.sin(b.h) * C.NOSE);
  }
  // Team spawn: team A on the west side facing east, team B on the east side facing west.
  function teamSpot(w, team, k, n) {
    const side = team === 'B' ? 1 : -1, x = side * Math.min(80, w.HALF * 0.62);
    const z = (k - (n - 1) / 2) * 22 + (team === 'B' ? 11 : 0);   // staggered so nobody starts head-on
    return { x, z, h: team === 'B' ? Math.PI : 0 };
  }
  function place(w, b, x, z, h) {
    b.x = x; b.z = z; b.h = h; b.px0 = x; b.pz0 = z; b.h0 = h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined;
    pushPoint(w, b, x - Math.cos(h) * C.NOSE, z + Math.sin(h) * C.NOSE);
  }
  function startRound(w) {
    clearGrid(w);
    w.time = 0;
    if (w.bikes.some(b => b.team)) {                 // team match
      const count = { A: 0, B: 0 }, seen = { A: 0, B: 0 };
      for (const b of w.bikes) count[b.team === 'B' ? 'B' : 'A']++;
      for (const b of w.bikes) {
        const tm = b.team === 'B' ? 'B' : 'A', s = teamSpot(w, tm, seen[tm]++, count[tm]);
        b.px.length = b.pz.length = b.pd.length = b.pt.length = 0; b.n = 0; b.tail = 0; b.odo = 0;
        place(w, b, s.x, s.z, s.h);
      }
      return;
    }
    w.bikes.forEach((b, i) => spawn(w, b, i, w.bikes.length));
  }
  // Timer mode: choose a safe spot on the bike's own side (the server decides, then tells everyone).
  function respawnSpot(w, b) {
    const side = b.team === 'B' ? 1 : b.team === 'A' ? -1 : 0, H = w.HALF;
    let best = null, bestScore = -1e9;
    for (let k = 0; k < 14; k++) {
      const x = side ? side * (H * (0.35 + Math.random() * 0.4)) : (Math.random() - 0.5) * H * 1.2;
      const z = (Math.random() - 0.5) * H * 1.3;
      const h = side ? (side > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.8 : Math.random() * Math.PI * 2;
      let near = 1e9;
      for (const o of w.bikes) if (o !== b && o.alive) near = Math.min(near, Math.hypot(o.x - x, o.z - z));
      const score = Math.min(60, ray(w, b, x, z, h, 60)) + Math.min(40, near) * 0.5;
      if (score > bestScore) { bestScore = score; best = { x, z, h }; }
    }
    return best;
  }
  // Bring a dead bike back at (x,z,h). g = trail index where the new trail starts (same on every machine):
  // the old trail is dropped and the jump from the old trail to the new spot is never a wall.
  function respawn(w, b, x, z, h, g) {
    if (b.n > g) { b.px.length = b.pz.length = b.pd.length = b.pt.length = g; b.n = g; }
    while (b.n < g) {                               // missing points: pad (they sit below the tail, never walls)
      const lx = b.n ? b.px[b.n - 1] : x, lz = b.n ? b.pz[b.n - 1] : z;
      b.px.push(lx); b.pz.push(lz); b.pd.push(b.odo); b.pt.push(w.time); b.n++;
    }
    b.tail = g;
    place(w, b, x, z, h);
  }
  // Rebuild the collision grid from live walls only (long timer matches would otherwise pile up old entries).
  function compact(w) {
    clearGrid(w);
    for (const b of w.bikes) for (let g = Math.max(1, b.tail + 1); g < b.n; g++) addSeg(w, b, g);
  }

  // ---------------------------------------------------------------- AI
  function aiThink(w, b, target) {
    const look = 55;
    const front = ray(w, b, b.x, b.z, b.h, look);
    const offs = [-1.25, -0.7, -0.32, -0.12, 0, 0.12, 0.32, 0.7, 1.25];
    let bestScore = -1e9, bestOff = 0;
    for (const o of offs) {
      const d = ray(w, b, b.x, b.z, b.h + o, look);
      let score = d - Math.abs(o) * 5 + (Math.sign(o) === -Math.sign(b.aiSteer) ? 3 : 0) + Math.random() * b.chaos;
      const tx = b.x + Math.cos(b.h + o) * 20, tz = b.z - Math.sin(b.h + o) * 20;
      score -= Math.max(0, Math.max(Math.abs(tx), Math.abs(tz)) - (w.HALF - 25)) * 0.8;
      if (target && target.alive && target !== b && d > 25) {           // try to cut in front of the target
        const cx = target.x + Math.cos(target.h) * 18, cz = target.z - Math.sin(target.h) * 18;
        if (Math.hypot(cx - b.x, cz - b.z) < 70) {
          let diff = Math.atan2(-(cz - b.z), cx - b.x) - (b.h + o);
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          score += b.aggro * 18 * Math.max(0, 1 - Math.abs(diff) / 0.5);
        }
      }
      if (score > bestScore) { bestScore = score; bestOff = o; }
    }
    let steer = -Math.max(-1, Math.min(1, bestOff / 0.5));
    if (front < 14) {
      const l = ray(w, b, b.x, b.z, b.h + 0.9, 40), r = ray(w, b, b.x, b.z, b.h - 0.9, 40);
      steer = l > r ? -1 : 1;
    }
    b.aiSteer = steer;
    if (b.aiBoost) b.aiBoost = front > 30 && b.boost > 5;
    else b.aiBoost = front > 52 && b.boost > 50 && Math.random() < .04;
  }
  // Input for an AI bike this tick (thinks every 4 ticks)
  function aiInput(w, b, target) {
    if (--b.aiTimer <= 0) { aiThink(w, b, target); b.aiTimer = 4; }
    return { steer: b.aiSteer, accel: true, brake: false, boost: b.aiBoost };
  }

  // ---------------------------------------------------------------- one physics step
  // input: { steer: -1..1 (right = +1), accel, brake, boost }
  // Returns null, or { x, z, by } where the bike crashed (by = id of the bike whose trail it hit, -1 = arena wall).
  function step(w, b, input) {
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    if (!b.alive) return null;
    const T = C.TICK;
    fxTick(b, T);
    const fast = b.fx.speed > 0;
    b.steer += (input.steer - b.steer) * Math.min(1, T * 9);
    b.boosting = fast || (!!input.boost && b.boost > 0);
    const target = fast ? PW.SUPER : b.boosting ? C.BOOSTS : input.brake ? C.MINS : input.accel ? C.MAXS : C.CRUISE;
    const up = (b.boosting ? C.ACC * 2.2 : C.ACC) * T, down = (input.brake ? C.DEC * 2 : C.DEC) * T;
    b.speed += Math.max(-down, Math.min(up, target - b.speed));
    b.boost = b.boosting && !fast ? Math.max(0, b.boost - 32 * T) : Math.min(100, b.boost + 7 * T);
    const k = Math.min(1, (b.speed - C.MINS) / (C.BOOSTS - C.MINS));
    b.h -= b.steer * (2.5 - 1.15 * k) * T;            // tighter turns at low speed

    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    const ax = b.x + fx * C.NOSE, az = b.z + fz * C.NOSE;
    b.x += fx * b.speed * T; b.z += fz * b.speed * T;
    const bx = b.x + fx * C.NOSE, bz = b.z + fz * C.NOSE;

    if (Math.abs(bx) > w.HALF - 1 || Math.abs(bz) > w.HALF - 1) { b.alive = false; return { x: bx, z: bz, by: -1 }; }
    const t = passing(b) ? -1 : sweep(w, b, ax, az, bx, bz);     // jumping / invincible: trails can't stop you
    if (t >= 0) { b.alive = false; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, by: w.hitBy }; }

    const rx = b.x - fx * C.TAIL, rz = b.z - fz * C.TAIL;
    if (Math.hypot(rx - b.px[b.n - 1], rz - b.pz[b.n - 1]) >= C.PT_SPACING) pushPoint(w, b, rx, rz);
    return null;
  }

  // ---------------------------------------------------------------- power-ups
  function fxTick(b, dt) { const f = b.fx; if (f.speed > 0) f.speed -= dt; if (f.jump > 0) f.jump -= dt; if (f.ghost > 0) f.ghost -= dt; }
  // true while a bike can't be stopped by trails or other bikes
  function passing(b) { return b.fx.jump > 0 || b.fx.ghost > 0; }
  // height of a jumping bike (for drawing)
  function jumpY(b) { return b.fx.jump > 0 ? PW.JUMP_H * Math.sin(Math.PI * (1 - b.fx.jump / PW.DUR.jump)) : 0; }
  function createPowers() { return PW.SPOTS.map(([x, z], k) => ({ x, z, type: PW.TYPES[k % 3], active: true, timer: 0 })); }
  // Count down empty spots; returns the indexes that just came back (with the next power type).
  function powerTick(spots, dt) {
    const back = [];
    spots.forEach((s, k) => {
      if (s.active) return;
      s.timer -= dt;
      if (s.timer <= 0) { s.active = true; s.type = PW.TYPES[(PW.TYPES.indexOf(s.type) + 1) % 3]; back.push(k); }
    });
    return back;
  }
  // Bike b moved from (x0,z0) to (x1,z1): grab a power if it passed over an active spot and holds none.
  // Returns the spot index or -1.
  function pickup(spots, b, x0, z0, x1, z1) {
    if (!b.alive || b.pw) return -1;
    for (let k = 0; k < spots.length; k++) {
      const s = spots[k]; if (!s.active) continue;
      const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz;
      const t = L > 0 ? Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / L)) : 0;
      if (Math.hypot(x0 + dx * t - s.x, z0 + dz * t - s.z) < PW.RADIUS) {
        s.active = false; s.timer = PW.RESPAWN; b.pw = s.type; return k;
      }
    }
    return -1;
  }
  // Fire the held power. Returns its type or null.
  function usePower(b) {
    if (!b.alive || !b.pw) return null;
    const t = b.pw; b.pw = null; b.fx[t] = PW.DUR[t]; return t;
  }

  // Add trail points received from the network for bike b (index `from` = index of first point)
  function addPoints(w, b, from, pts) {
    for (let k = 0; k + 1 < pts.length; k += 2) {
      const g = from + k / 2;
      if (g < b.n) continue;                 // already have it
      if (g > b.n) return false;             // gap: missed a message
      pushPoint(w, b, pts[k], pts[k + 1]);
    }
    return true;
  }
  // Trail points of b from index `from` as a flat rounded array
  function pointsFrom(b, from) {
    const out = [];
    for (let g = Math.max(from, 0); g < b.n; g++) out.push(Math.round(b.px[g] * 100) / 100, Math.round(b.pz[g] * 100) / 100);
    return out;
  }

  return { C, PW, fxTick, passing, jumpY, createPowers, powerTick, pickup, usePower, advance, createWorld, newBike, clearGrid, pushPoint, addPoints, pointsFrom, sweep, ray, spawn, startRound, respawnSpot, respawn, compact, aiThink, aiInput, step };
});
