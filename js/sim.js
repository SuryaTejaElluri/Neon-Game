// =====================================================================
// Turbo Trails simulation: bike physics, light trails, collisions, AI.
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
    HALF: 125,            // arena half-size (m) for 2-3 riders; see arenaHalf() for bigger races
    TICK: 1 / 60,         // fixed simulation step (s)
    CRUISE: 44, MAXS: 52, BOOSTS: 52, MINS: 24,  // speeds (m/s): cruise is the old boost speed; there is no boost any more
    ACC: 16, DEC: 10,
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
    SUPER: 64, JUMP_H: 4.2,
    SAFE: 1.5,            // seconds of spawn shield after a respawn: trails and bikes can't hurt you, powers can't be fired yet
  };
  // Ramps: a pair of wedges facing each other across a gap. Riding UP a wedge launches the bike
  // over the gap (a jump: trails can't stop it); riding down / across one does nothing.
  const RAMP = { OFF: 11, LEN: 7, WID: 10, H: 1.7, JUMP: 1.15, JUMP_H: 5.2 };

  // ---------------------------------------------------------------- arena size + layout
  // Bigger arena for more riders (all riders count, AI included).
  function arenaHalf(n) { return n <= 3 ? 125 : n === 4 ? 145 : 165; }
  // Fixed, mirror-symmetric layout from the arena size alone, so the server and every browser
  // build the same one without sending it. Blocks are solid (crash like the arena wall).
  //   block: { x, z, a (angle), hl (half length), hw (half width), h (height), kind }
  //   ramp : { x, z, a (axis angle) }  -> two wedges at +-RAMP.OFF along the axis
  function layout(H) {
    const blocks = [], ramps = [];                   // blocks: none any more (the solid code stays for later use)
    // jump ramps far north/south (axis north-south); two more in bigger arenas
    for (const sz of [-1, 1]) ramps.push({ x: 0, z: sz * H * 0.74, a: Math.PI / 2 });
    if (H >= 145) for (const sx of [-1, 1]) ramps.push({ x: sx * H * 0.84, z: sx * H * 0.36, a: Math.PI / 2 });
    return { blocks, ramps, bridge: BRIDGE };
  }
  // ---------------------------------------------------------------- the arch bridge in the middle
  // Runs east-west across the centre. Ride up either end (heading towards the middle) and over the top,
  // or ride north-south straight through the half-circle tunnel underneath. Nothing on it is deadly:
  // its solid sides push you along them, the deck edges keep you on the deck, and the low ends can be
  // ridden onto from any side.
  //   L: half length, W: deck width, HOLE: tunnel radius, TOP: deck height over the tunnel
  const BRIDGE = { L: 50, W: 16, HOLE: 10.5, TOP: 13, FLAT: 14 };
  const inBridge = (x, z, m = 0) => Math.abs(x) < BRIDGE.L + m && Math.abs(z) < BRIDGE.W / 2 + m;
  // deck height at x (smooth climb from each end, flat-ish crown over the tunnel)
  function deckY(x) {
    const ax = Math.abs(x), B = BRIDGE;
    if (ax >= B.L) return 0;
    if (ax <= B.FLAT) return B.TOP + 0.6 * (1 - (ax / B.FLAT) ** 2);
    const t = (B.L - ax) / (B.L - B.FLAT);
    return B.TOP * t * t * (3 - 2 * t);
  }
  // height a bike is drawn at: its own deck state if known, else a guess from where it is and where it points
  function bikeDeckY(b, x, z, h) {
    if (b.onBridge !== undefined && b.local) return b.onBridge ? deckY(x) : 0;
    if (!inBridge(x, z)) return 0;
    return Math.abs(x) >= BRIDGE.HOLE || Math.abs(Math.cos(h)) > 0.6 ? deckY(x) : 0;
  }
  // ground bike nose at (x,z) heading h: 'mount' (rides up an end, or onto a low end from any side),
  // 'wall' (hits a tall side / tunnel wall: the bike slides along it) or null
  // The low ends can be ridden onto from any side; everywhere else the side is a wall. (Riding up an end
  // always starts on the low part, so nothing else needs to mount: cutting diagonally into a tall side
  // used to pop the bike up onto the deck.)
  function bridgeContact(x, z) {
    if (!inBridge(x, z) || Math.abs(x) < BRIDGE.HOLE) return null;
    return deckY(x) < 2 ? 'mount' : 'wall';
  }
  // turn a bike to run along the x axis ('x') or the z axis ('z'), keeping its forward sense
  function alignAlong(b, axis) {
    if (axis === 'x') b.h = Math.cos(b.h) >= 0 ? 0 : Math.PI;
    else b.h = -Math.sin(b.h) >= 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  // inside the bridge's solid part (beside the tunnel, too high to ride onto)?
  function inBridgeSolid(x, z) { return inBridge(x, z) && Math.abs(x) >= BRIDGE.HOLE && deckY(x) >= 2; }
  // Bumped a solid side of the bridge. (ox,oz) = the nose before the move, (nx,nz) = the nose that went in.
  // Glancing hits slide along the face; harder hits bounce off it like a ball off a wall.
  function bridgeBounce(b, ox, oz, nx, nz) {
    const B = BRIDGE;
    let n;                                                      // unit normal of the face, pointing out of the solid
    if (Math.abs(oz) >= B.W / 2) n = [0, Math.sign(oz) || 1];         // a long side
    else if (Math.abs(ox) < B.HOLE) n = [-Math.sign(nx) || 1, 0];     // a tunnel wall (seen from inside the tunnel)
    else n = Math.abs(Math.abs(oz) - B.W / 2) < Math.abs(Math.abs(ox) - B.HOLE) ? [0, Math.sign(oz) || 1] : [-Math.sign(ox) || 1, 0];
    const fx = Math.cos(b.h), fz = -Math.sin(b.h), d = fx * n[0] + fz * n[1];   // d < 0: heading into the face
    b.x = b.px0; b.z = b.pz0;                                   // back to where we were (outside the solid)
    if (d > -0.55) {                                            // glancing (< ~33 degrees): slide along, keep moving
      const tx = fx - d * n[0], tz = fz - d * n[1], l = Math.hypot(tx, tz) || 1;
      b.h = Math.atan2(-tz / l, tx / l);
      b.speed *= 0.97;
      b.x += tx / l * b.speed * C.TICK; b.z += tz / l * b.speed * C.TICK;
    } else {                                                    // head-on: bounce off
      const rx = fx - 2 * d * n[0], rz = fz - 2 * d * n[1];
      b.h = Math.atan2(-rz, rx);
      b.speed = Math.max(C.MINS, b.speed * 0.65);
      b.bumped = (b.bumped || 0) + 1;                           // for the game: sound / camera kick
    }
    // keep a little gap from the face, so the nose can't sit right on the edge (and pop onto the deck)
    const GAP = 0.45;
    if (n[1]) b.z = n[1] * Math.max(Math.abs(b.z), B.W / 2 + GAP);
    else b.x = -n[0] * Math.min(Math.abs(b.x), B.HOLE - GAP);
    b.steer = 0;                                                // let go of the turn so you don't steer straight back in
    unstick(b);
  }
  // never leave a bike inside the solid part: push it out through the nearest face
  function unstick(b) {
    if (b.onBridge || !inBridgeSolid(b.x, b.z)) return;
    const B = BRIDGE, side = B.W / 2 - Math.abs(b.z), tunnel = Math.abs(b.x) - B.HOLE;
    if (side <= tunnel) b.z = Math.sign(b.z || 1) * (B.W / 2 + 0.6);
    else b.x = Math.sign(b.x || 1) * (B.HOLE - 0.6);
  }
  // point (x,z) inside a block (grown by m metres)?
  function inBlock(o, x, z, m) {
    const c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c + dz * s) < o.hl + m && Math.abs(-dx * s + dz * c) < o.hw + m;
  }
  function hitBlock(w, x, z, m) { for (const o of w.layout.blocks) if (inBlock(o, x, z, m)) return o; return null; }
  // the two wedges of a ramp: centre, and the unit direction pointing UP the wedge (towards the gap)
  function wedges(r) {
    const c = Math.cos(r.a), s = Math.sin(r.a);
    return [{ x: r.x - c * RAMP.OFF, z: r.z - s * RAMP.OFF, ux: c, uz: s }, { x: r.x + c * RAMP.OFF, z: r.z + s * RAMP.OFF, ux: -c, uz: -s }];
  }
  // a bike at (x,z) heading h: is it riding up a wedge? (used for every bike, including remote ones on screen)
  function onRampUp(w, x, z, h) {
    const fx = Math.cos(h), fz = -Math.sin(h);
    for (const r of w.layout.ramps) for (const e of wedges(r)) {
      const dx = x - e.x, dz = z - e.z;
      if (Math.abs(dx * e.ux + dz * e.uz) < RAMP.LEN / 2 && Math.abs(-dx * e.uz + dz * e.ux) < RAMP.WID / 2 && fx * e.ux + fz * e.uz > 0.35) return true;
    }
    return false;
  }
  // height of the ramp surface at (x,z) (0 off the ramps); the wedge rises towards its gap
  function rampY(w, x, z) {
    let y = 0;
    for (const r of w.layout.ramps) for (const e of wedges(r)) {
      const dx = x - e.x, dz = z - e.z, a = dx * e.ux + dz * e.uz;
      if (Math.abs(a) < RAMP.LEN / 2 && Math.abs(-dx * e.uz + dz * e.ux) < RAMP.WID / 2) y = Math.max(y, RAMP.H * (a + RAMP.LEN / 2) / RAMP.LEN);
    }
    return y;
  }
  // height of whatever a bike rolls on at (x,z): bridge deck or ramp slope (jumps are added on top)
  function groundY(w, b, x, z, h) { return Math.max(bikeDeckY(b, x, z, h), rampY(w, x, z)); }
  function launch(b) { b.fx.jump = RAMP.JUMP; b.jumpDur = RAMP.JUMP; b.jumpH = RAMP.JUMP_H; }

  // ---------------------------------------------------------------- world
  function createWorld(half) {
    const HALF = half || C.HALF, GN = Math.ceil(HALF * 2 / C.GC);
    return { HALF, GN, layout: layout(HALF), cells: Array.from({ length: GN * GN }, () => []), stampArr: new Uint32Array(GN * GN), stamp: 1, bikes: [], time: 0 };
  }
  function newBike(id, o) {
    o = o || {};
    return {
      id, name: o.name || 'Rider', color: o.color || '#1e8cff', kind: o.kind || 'ai', pid: o.id || null, team: o.team || null,
      x: 0, z: 0, h: 0, px0: 0, pz0: 0, h0: 0, speed: C.CRUISE, steer: 0, boost: 100, boosting: false, alive: true,
      px: [], pz: [], pd: [], pt: [], py: [], pj: [], n: 0, tail: 0, odo: 0,
      aiSteer: 0, aiBoost: false, aiTimer: id, chaos: 3 + Math.random() * 6, aggro: 0.2 + Math.random() * 0.8,
      pw: null, fx: { speed: 0, jump: 0, ghost: 0 },      // held power + seconds left on active ones
      safe: 0,                                            // spawn shield seconds left (PW.SAFE after a respawn)
    };
  }
  function clearGrid(w) { for (const c of w.cells) c.length = 0; }
  const cl = (w, v) => Math.max(0, Math.min(w.GN - 1, Math.floor((v + w.HALF) / C.GC)));

  function addSeg(w, b, g) {         // segment from point g-1 to g
    const x1 = b.px[g - 1], z1 = b.pz[g - 1], x2 = b.px[g], z2 = b.pz[g];
    if (inBridge(x1, z1, 0.5) || inBridge(x2, z2, 0.5)) return;   // on / under the bridge: trails don't block
    const ref = b.id * 1e7 + g;
    for (let cx = cl(w, Math.min(x1, x2)); cx <= cl(w, Math.max(x1, x2)); cx++)
      for (let cz = cl(w, Math.min(z1, z2)); cz <= cl(w, Math.max(z1, z2)); cz++) w.cells[cz * w.GN + cx].push(ref);
  }
  function pushPoint(w, b, x, z) {
    if (b.n > 0) b.odo += Math.hypot(x - b.px[b.n - 1], z - b.pz[b.n - 1]);
    b.px.push(x); b.pz.push(z); b.pd.push(b.odo); b.pt.push(w.time); b.n++;
    b.py.push(groundY(w, b, x, z, b.h)); b.pj.push(jumpY(b));   // drawing only: the light wall follows the bike up ramps / the bridge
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
    if (self && o !== self && self.team && o.team === self.team) return null;   // team matches: ride through teammates' trails
    return o;
  }
  // First trail hit along p->q (t in 0..1) or -1. w.hitBy = id of the bike whose trail was hit.
  // ok(o, g, t) (optional): return false to ignore that crossing (the server uses it to skip trail
  // pieces that were laid only after the rider had already passed that spot).
  function sweep(w, self, px, pz, qx, qz, ok) {
    w.stamp++;
    let best = 2; w.hitBy = -1;
    for (let cx = cl(w, Math.min(px, qx)); cx <= cl(w, Math.max(px, qx)); cx++)
      for (let cz = cl(w, Math.min(pz, qz)); cz <= cl(w, Math.max(pz, qz)); cz++) {
        const ci = cz * w.GN + cx; if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = segOwner(w, self, ref); if (!o) continue;
          const g = ref % 1e7;
          const t = segT(px, pz, qx, qz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]);
          if (t >= 0 && t < best && (!ok || ok(o, g, t))) { best = t; w.hitBy = o.id; }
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
    for (const o of w.layout.blocks) {                // solid blocks (slab test in the block's own frame)
      const c = Math.cos(o.a), s = Math.sin(o.a), px = ox - o.x, pz = oz - o.z;
      const lx = px * c + pz * s, lz = -px * s + pz * c, vx = dx * c + dz * s, vz = -dx * s + dz * c;
      let t0 = 0, t1 = best, ok = true;
      for (const [p, v, e] of [[lx, vx, o.hl + 1.2], [lz, vz, o.hw + 1.2]]) {
        if (Math.abs(v) < 1e-9) { if (Math.abs(p) > e) { ok = false; break; } continue; }
        let a = (-e - p) / v, b2 = (e - p) / v; if (a > b2) [a, b2] = [b2, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b2); if (t0 > t1) { ok = false; break; }
      }
      if (ok) best = Math.min(best, t0);
    }
    {                                                 // the bridge's solid sides (the two halves beside the tunnel)
      const B = BRIDGE, onIt = self && self.onBridge;
      for (const sx of [-1, 1]) {
        if (onIt || (Math.abs(dx) > 0.85 && dx * sx < 0 && Math.abs(oz) < B.W / 2 - 1)) continue;   // riding up this end: fine
        const cx = sx * (B.L + B.HOLE) / 2, hl = (B.L - B.HOLE) / 2 + 1.2, hw = B.W / 2 + 1.2;
        let t0 = 0, t1 = best, ok = true;
        for (const [p, v, e] of [[ox - cx, dx, hl], [oz, dz, hw]]) {
          if (Math.abs(v) < 1e-9) { if (Math.abs(p) > e) { ok = false; break; } continue; }
          let a = (-e - p) / v, b2 = (e - p) / v; if (a > b2) [a, b2] = [b2, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, b2); if (t0 > t1) { ok = false; break; }
        }
        if (ok) best = Math.min(best, t0);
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
    const a = Math.PI / 2 + (i / N) * Math.PI * 2, r = w.HALF * 0.48;
    b.x = Math.cos(a) * r; b.z = Math.sin(a) * r;
    b.h = -(a + Math.PI / 2) + 0.35;               // roughly tangential, angled slightly inward
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.px.length = b.pz.length = b.pd.length = b.pt.length = b.py.length = b.pj.length = 0; b.n = 0; b.tail = 0; b.odo = 0;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined; b.onBridge = false;
    pushPoint(w, b, b.x - Math.cos(b.h) * C.NOSE, b.z + Math.sin(b.h) * C.NOSE);
  }
  // Team spawn: team A on the west side facing east, team B on the east side facing west.
  function teamSpot(w, team, k, n) {
    const side = team === 'B' ? 1 : -1, x = side * w.HALF * 0.56;
    const z = (k - (n - 1) / 2) * 22 + (team === 'B' ? 11 : 0);   // staggered so nobody starts head-on
    return { x, z, h: team === 'B' ? Math.PI : 0 };
  }
  function place(w, b, x, z, h) {
    b.x = x; b.z = z; b.h = h; b.px0 = x; b.pz0 = z; b.h0 = h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined; b.onBridge = false; b.safe = 0;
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
        b.px.length = b.pz.length = b.pd.length = b.pt.length = b.py.length = b.pj.length = 0; b.n = 0; b.tail = 0; b.odo = 0;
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
      if (hitBlock(w, x, z, 8) || inBridge(x, z, 10)) continue;   // never inside / right next to a block or the bridge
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
    if (b.n > g) { b.px.length = b.pz.length = b.pd.length = b.pt.length = b.py.length = b.pj.length = g; b.n = g; }
    while (b.n < g) {                               // missing points: pad (they sit below the tail, never walls)
      const lx = b.n ? b.px[b.n - 1] : x, lz = b.n ? b.pz[b.n - 1] : z;
      b.px.push(lx); b.pz.push(lz); b.pd.push(b.odo); b.pt.push(w.time); b.py.push(0); b.pj.push(0); b.n++;
    }
    b.tail = g;
    place(w, b, x, z, h);
    b.safe = PW.SAFE;                               // spawn shield: can't be hurt (or fire a power) for a moment
  }
  // Rebuild the collision grid from live walls only (long timer matches would otherwise pile up old entries).
  function compact(w) {
    clearGrid(w);
    for (const b of w.bikes) for (let g = Math.max(1, b.tail + 1); g < b.n; g++) addSeg(w, b, g);
  }

  // ---------------------------------------------------------------- AI
  function aiThink(w, b, target) {
    const look = 90;
    const front = ray(w, b, b.x, b.z, b.h, look);
    const offs = [-1.25, -0.7, -0.32, -0.12, 0, 0.12, 0.32, 0.7, 1.25];
    let bestScore = -1e9, bestOff = 0;
    for (const o of offs) {
      const d = ray(w, b, b.x, b.z, b.h + o, look);
      let score = d - Math.abs(o) * 5 + (Math.sign(o) === -Math.sign(b.aiSteer) ? 3 : 0) + Math.random() * b.chaos;
      const tx = b.x + Math.cos(b.h + o) * 20, tz = b.z - Math.sin(b.h + o) * 20;
      score -= Math.max(0, Math.max(Math.abs(tx), Math.abs(tz)) - (w.HALF - 40)) * 0.8;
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
    if (front < 26) {
      const l = ray(w, b, b.x, b.z, b.h + 0.9, 60), r = ray(w, b, b.x, b.z, b.h - 0.9, 60);
      steer = l > r ? -1 : 1;
    }
    b.aiSteer = steer;
    b.aiBoost = false;
    b.aiBrake = front < 34;                          // ease off when something is close
  }
  // Input for an AI bike this tick (thinks every 4 ticks)
  function aiInput(w, b, target) {
    if (--b.aiTimer <= 0) { aiThink(w, b, target); b.aiTimer = 4; }
    return { steer: b.aiSteer, accel: !b.aiBrake, brake: !!b.aiBrake, boost: false };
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
    b.boosting = fast;                                  // no boost key any more: only the speed power
    const target = fast ? PW.SUPER : input.brake ? C.MINS : input.accel ? C.MAXS : C.CRUISE;
    const up = (fast ? C.ACC * 2.2 : C.ACC) * T, down = (input.brake ? C.DEC * 2 : C.DEC) * T;
    b.speed += Math.max(-down, Math.min(up, target - b.speed));
    const k = Math.max(0, Math.min(1, (b.speed - C.MINS) / (PW.SUPER - C.MINS)));
    b.h -= b.steer * (2.8 - 1.0 * k) * T;             // tighter turns at low speed

    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    const ax = b.x + fx * C.NOSE, az = b.z + fz * C.NOSE;
    b.x += fx * b.speed * T; b.z += fz * b.speed * T;
    const bx = b.x + fx * C.NOSE, bz = b.z + fz * C.NOSE;

    if (Math.abs(bx) > w.HALF - 1 || Math.abs(bz) > w.HALF - 1 || hitBlock(w, bx, bz, 0.3)) { b.alive = false; return { x: bx, z: bz, by: -1 }; }
    if (b.onBridge) {
      if (!inBridge(b.x, b.z, 0.5)) {
        // off the deck: fine at the low ends; up high the edge keeps you on and you slide along it
        if (Math.abs(b.x) < BRIDGE.L - 2 && deckY(b.x) > 2) { b.z = Math.sign(b.z) * BRIDGE.W / 2; alignAlong(b, 'x'); }
        else b.onBridge = false;
      }
    }
    else {
      const c = bridgeContact(bx, bz);
      if (c && b.fx.jump > 0) {
        // in the air: high enough to clear the deck here -> land on it, else the side stops you like on the ground
        if (deckY(bx) <= jumpY(b) + 0.3) { b.onBridge = true; b.fx.jump = 0; }
        else { bridgeBounce(b, ax, az, bx, bz); return null; }
      }
      else if (c === 'mount') b.onBridge = true;
      else if (c === 'wall') { bridgeBounce(b, ax, az, bx, bz); return null; }
      unstick(b);                                       // safety net: never end a step inside the bridge
    }
    if (b.fx.jump <= 0 && onRampUp(w, b.x, b.z, b.h)) launch(b);
    const t = passing(b) ? -1 : sweep(w, b, ax, az, bx, bz);     // jumping / invincible: trails can't stop you
    if (t >= 0) { b.alive = false; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, by: w.hitBy }; }

    const rx = b.x - fx * C.TAIL, rz = b.z - fz * C.TAIL;
    if (Math.hypot(rx - b.px[b.n - 1], rz - b.pz[b.n - 1]) >= C.PT_SPACING) pushPoint(w, b, rx, rz);
    return null;
  }

  // ---------------------------------------------------------------- power-ups
  function fxTick(b, dt) { const f = b.fx; if (f.speed > 0) f.speed -= dt; if (f.jump > 0) f.jump -= dt; if (f.ghost > 0) f.ghost -= dt; if (b.safe > 0) b.safe -= dt; }
  // true while a bike can't be stopped by trails or other bikes (jumping, invincible, on the bridge, spawn shield)
  function passing(b) { return b.fx.jump > 0 || b.fx.ghost > 0 || !!b.onBridge || b.safe > 0; }
  // height of a jumping bike (for drawing)
  function jumpY(b) { const d = b.jumpDur || PW.DUR.jump; return b.fx.jump > 0 ? (b.jumpH || PW.JUMP_H) * Math.sin(Math.PI * Math.max(0, 1 - b.fx.jump / d)) : 0; }
  // power spots down the middle, spaced with the arena size
  function powerSpots(half) { const d = Math.round((half || C.HALF) * 0.42); return [[0, -d], [0, 0], [0, d]]; }   // the middle one sits in the bridge tunnel
  function createPowers(half) { return powerSpots(half).map(([x, z], k) => ({ x, z, type: PW.TYPES[k % 3], active: true, timer: 0 })); }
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
      if (inBridge(s.x, s.z) && Math.abs(dx) > Math.abs(dz)) continue;   // spot in the tunnel: riders on the deck pass over it
      const t = L > 0 ? Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / L)) : 0;
      if (Math.hypot(x0 + dx * t - s.x, z0 + dz * t - s.z) < PW.RADIUS) {
        s.active = false; s.timer = PW.RESPAWN; b.pw = s.type; return k;
      }
    }
    return -1;
  }
  // Fire the held power. Returns its type or null.
  function usePower(b) {
    if (!b.alive || !b.pw || b.safe > 0) return null;     // no powers during the spawn shield
    const t = b.pw; b.pw = null; b.fx[t] = PW.DUR[t];
    if (t === 'jump') { b.jumpDur = PW.DUR.jump; b.jumpH = PW.JUMP_H; }
    return t;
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

  return { C, PW, RAMP, BRIDGE, inBridge, inBridgeSolid, unstick, deckY, bikeDeckY, rampY, groundY, bridgeContact, arenaHalf, layout, inBlock, hitBlock, wedges, onRampUp, launch, powerSpots, fxTick, passing, jumpY, createPowers, powerTick, pickup, usePower, advance, createWorld, newBike, clearGrid, pushPoint, addPoints, pointsFrom, segT, sweep, ray, spawn, startRound, respawnSpot, respawn, compact, aiThink, aiInput, step };
});
