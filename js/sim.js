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
    HALF: 212,            // arena half-size (m) for 2-3 riders; see arenaHalf() for bigger races
    TICK: 1 / 60,         // fixed simulation step (s)
    CRUISE: 44, MAXS: 52, BOOSTS: 52, MINS: 24,  // speeds (m/s): cruise is the old boost speed; there is no boost any more
    ACC: 16, DEC: 10,
    PT_SPACING: 0.8,      // metres between trail points
    TRAIL_LIFE: 5,        // seconds a light wall stays before it disappears
    TRAIL_MAXPTS: 750,    // safety cap (points)
    GC: 8,                // collision grid cell (m)
    SELF_SKIP: 5,         // ignore own newest trail segments
    AIR_CLEAR: 2.2,       // a trail piece laid this high in a jump (bottom edge, m) floats over bikes: it can't hit anyone
    NOSE: 1.25, TAIL: 1.3, // bike front / ribbon start offsets (m)
    CONTACT: 1.8,         // bike-to-bike crash distance (m)
  };
  // Power-ups: three fixed spots down the middle of the arena. Each time a spot comes back,
  // it carries the NEXT power in the cycle (speed -> jump -> ghost -> speed ...), so the powers swap places.
  //   speed: much faster for a few seconds, no boost used
  //   jump : leap over trails (the trail under you keeps going)
  //   ghost: invincible: ride through trails and other bikes (arena walls still count)
  //   cutter: a pulse that erases the trails just in front of you (CUT: how far ahead, half width)
  //   decoy : a copy of you peels off and rides on its own for 8 seconds. Its trail is a real wall for
  //           everyone else (a kill on it counts for you); you ride through it untouched
  //   magnet: for a few seconds riders near you are pulled toward your fresh trail (MAG: range, turn rate rad/s)
  //   stealth: Ghost Trail: for 4 seconds the trail you lay is invisible on everyone else's screen (it is
  //            still a real wall); the trail points get b.hid[g] = 1 (drawing only)
  const PW = {
    TYPES: ['speed', 'jump', 'ghost', 'cutter', 'decoy', 'magnet', 'stealth'],
    SPOTS: [[0, -52], [0, 0], [0, 52]],
    RADIUS: 3.4, RESPAWN: 8,
    DUR: { speed: 4, jump: 1.1, ghost: 4, cutter: 0.5, decoy: 8, magnet: 3, stealth: 4 },
    DECOY: { PEEL: 0.5 },                         // how sharply it turns away from you (radians)
    CUT: { LEN: 34, HALFW: 4.5, BACK: 0.5, USES: 3 },   // a strip 34 m long, 9 m wide; one pick-up fires 3 pulses
    MAG: { R: 65, RATE: 1.7 },
    SUPER: 64, JUMP_H: 4.2,
    SAFE: 1.5,            // seconds of spawn shield after a respawn: trails and bikes can't hurt you, powers can't be fired yet
  };
  // Near miss: skim past a rival's trail without touching it and you get a short burst of speed.
  //   DIST : closer than this (m, bike centre line to the wall) counts as a close call
  //   REARM: you must get this far away again before the next one counts (riding alongside a wall pays once)
  //   DUR / SPEED: the burst (seconds, m/s): faster than full throttle, slower than the Speed power
  const NEAR = { DIST: 1.5, REARM: 2.6, DUR: 1.2, SPEED: 58 };
  // Bounty: knock out AT kills in a row without crashing and there's a price on your head: whoever takes you
  // out gets +1 extra kill (+2 from BIG in a row). b.streak counts them; a crash resets it.
  const BOUNTY = { AT: 3, BIG: 6 };
  const bountyOf = streak => (streak >= BOUNTY.BIG ? 2 : streak >= BOUNTY.AT ? 1 : 0);
  // Ramps: a pair of big wedges in the middle of the arena, their high lips facing each other across a gap.
  // Riding UP a wedge and off its lip launches the bike over the gap and the other wedge (a jump: trails
  // can't stop it); riding down / across one does nothing.
  //   OFF: centre of each wedge from the middle, LEN/WID: wedge size, H: lip height, LIP: how far from the
  //   top edge the launch happens. KICK: the lip kicks you up to at least this speed (m/s), POP: extra
  //   upward speed off the lip (m/s). The flight is a real arc under JUMP_G: launch speed and the deck's
  //   angle decide how high and how far you go. You land with a short burst of speed (LAND_BOOST s).
  // Two sizes: one huge pair in the middle, a small pair in each corner. The kick makes sure even a slow
  // rider clears the gap and the far lip (big: 30 m gap, 9 m lip; small: 10 m gap, 3 m lip).
  // (JUMP / JUMP_H: older fixed-arc values, only a fallback now)
  const RAMPS = {
    big:   { OFF: 32, LEN: 34, WID: 28, H: 9, LIP: 4, KICK: 38, POP: 3, JUMP: 1.6, JUMP_H: 4 },   // ~1.6 s, ~70 m at cruise; >2 m over the far lip at the kick speed
    small: { OFF: 11, LEN: 12, WID: 10, H: 3, LIP: 3, KICK: 30, POP: 2, JUMP: 1.2, JUMP_H: 3 },
    // one ramp (not a pair) in front of each warp gate: it throws you up into the ring hanging by the fence
    gate:  { OFF: 0, LEN: 22, WID: 10, H: 5, LIP: 3, KICK: 36, POP: 3, JUMP: 1.3, JUMP_H: 5, single: true },
    // the two ends of the bridge: a slope up to the deck (no launch: you ride on along the deck)
    bridge: { OFF: 0, LEN: 26, WID: 8, H: 6, LIP: 0, single: true, bridge: true },
  };
  const JUMP_G = 24, LAND_BOOST = 0.8;
  const RAMP = RAMPS.big;
  const rampSize = r => RAMPS[r.k] || RAMP;

  // ---------------------------------------------------------------- arena size + layout
  // Bigger arena for more riders (all riders count, AI included).
  function arenaHalf(n) { return n <= 3 ? 212 : n === 4 ? 246 : 280; }   // 70% bigger than the first arenas (125 / 145 / 165)
  // Fixed, mirror-symmetric layout from the arena size alone, so the server and every browser
  // build the same one without sending it. Blocks are solid (crash like the arena wall).
  //   block: { x, z, a (angle), hl (half length), hw (half width), h (height), kind }
  //   ramp : { x, z, a (axis angle), k (size: 'big' | 'small') }  -> two wedges at +-OFF along the axis
  function layout(H) {
    const blocks = [];                               // blocks: none any more (the solid code stays for later use)
    const ramps = [{ x: 0, z: 0, a: Math.PI / 2, k: 'big' }];   // the huge pair in the middle (axis north-south)
    const d = Math.round(H * 0.7);                   // a small pair in each corner, facing along the diagonal
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ramps.push({ x: sx * d, z: sz * d, a: Math.atan2(sz, sx), k: 'small' });
    const pillars = [];                                // (none at the moment: the code stays for later use)
    // Warp gates: rings hanging in the air right against the fence, in the middle of each side, facing in.
    // Opposite sides are partners. A ramp in front of each one throws you up into it, and you fly out of
    // the ring on the opposite fence, heading back in. n = the way its open face looks; pair = its partner.
    const g = H - STRUCT.GATE_SET, gates = [
      { x: -g, z: 0, nx: 1, nz: 0, pair: 1 }, { x: g, z: 0, nx: -1, nz: 0, pair: 0 },
      { x: 0, z: -g, nx: 0, nz: 1, pair: 3 }, { x: 0, z: g, nx: 0, nz: -1, pair: 2 },
    ];
    // Each gate: its ramp, and a solid platform from the ramp's lip back to the fence (lip high) that the
    // ring stands on. The pocket behind the ramp is closed: the only way into a ring is the jump.
    const boxes = [];
    for (const e of gates) {
      e.y = STRUCT.GATE_Y;
      const d = STRUCT.GATE_LIP + RAMPS.gate.LEN / 2;        // the ramp's lip is GATE_LIP in front of the ring
      ramps.push({ x: e.x + e.nx * d, z: e.z + e.nz * d, a: Math.atan2(-e.nz, -e.nx), k: 'gate' });
      const back = -STRUCT.GATE_SET - 1, front = STRUCT.GATE_LIP, c = (back + front) / 2;   // along n, from the ring
      boxes.push({ x: e.x + e.nx * c, z: e.z + e.nz * c, a: Math.atan2(e.nz, e.nx), hl: (front - back) / 2, hw: STRUCT.GATE_R + 1.6, h: RAMPS.gate.H, gate: e });
    }
    const pads = [];                                   // boost strips: none at the moment
    // The bridge: a raised deck across the middle, east-west, with a slope up at each end. Riders on it
    // and riders underneath never touch each other or each other's trails. It collapses BRIDGE.ARM seconds
    // after the first rider gets on, and is back BRIDGE.DOWN seconds later.
    const BP = RAMPS.bridge, D = Math.round(H * BRIDGE.SPAN);
    const bridge = { D, hw: BP.WID / 2, H: BP.H };
    for (const sx of [-1, 1]) ramps.push({ x: sx * (D + BP.LEN / 2), z: 0, a: sx < 0 ? 0 : Math.PI, k: 'bridge' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pillars.push({ x: sx * D * 0.5, z: sz * (bridge.hw - 0.7), r: 0.6, bridge: true });   // its legs
    return { blocks, ramps, rampsGround: ramps.filter(r => r.k !== 'bridge'), pillars, gates, pads, boxes, bridge, solids: blocks.concat(boxes) };
  }
  // ---------------------------------------------------------------- pillars, warp gates, boost strips
  // the bridge: deck half-length (x arena half-size), how long it holds once someone is on it, how long it
  // stays down, and the warning time (it shakes and flashes) before it goes
  const BRIDGE = { SPAN: 0.25, ARM: 10, DOWN: 20, WARN: 3 };
  const bridgeUp = w => !w.bridge || w.bridge.st !== 'down';
  const liveRamps = w => (bridgeUp(w) ? w.layout.ramps : w.layout.rampsGround);
  function onDeck(w, x, z) { const B = w.layout.bridge; return !!B && Math.abs(x) <= B.D && Math.abs(z) < B.hw; }
  function inBridgeRamp(w, x, z) {
    for (const r of w.layout.ramps) if (r.k === 'bridge') {
      const P = RAMPS.bridge, dx = x - r.x, dz = z - r.z, c = Math.cos(r.a), s = Math.sin(r.a);
      if (Math.abs(dx * c + dz * s) < P.LEN / 2 && Math.abs(-dx * s + dz * c) < P.WID / 2) return true;
    }
    return false;
  }
  // Level after moving to (x,z), from the level before: 1 = up on the bridge, 0 = on the ground. The only way
  // up is a slope (it is solid: anyone on it is on the bridge); the deck keeps whatever level you came with,
  // so a rider passing under it stays on the ground. Every machine works this out the same way from the
  // trail points alone (b.pl), so nobody has to send it.
  function levelNext(w, prev, x, z) {
    if (!bridgeUp(w)) return 0;
    if (inBridgeRamp(w, x, z)) return 1;
    return onDeck(w, x, z) ? prev : 0;
  }
  // drop from height y (off the side of the deck, or when it collapses): a short fall, trails can't stop you
  function startFall(b, y) {
    if (!(y > 0.6) || b.fx.jump > 0) return;
    const T = Math.sqrt(2 * y / JUMP_G);
    b.fx.jump = T; b.jumpDur = T; b.jumpVy = 1e-3; b.jumpBase = y; b.jumpH = 0; b.jumpFloor = 0; b.isFall = true; b.falls = (b.falls || 0) + 1;
  }
  // Bridge state machine (the server, or practice, runs it; online PCs follow the server's 'bridge' messages).
  // Returns the new state when it changes. follow: only count the timer down (online PCs).
  function bridgeTick(w, dt, follow) {
    const B = w.bridge; if (!B || !w.layout.bridge) return null;
    if (B.st === 'up') {
      if (follow) return null;
      if (w.bikes.some(b => b.alive && b.lvl === 1)) { B.st = 'armed'; B.t = BRIDGE.ARM; return 'armed'; }
      return null;
    }
    B.t -= dt;
    if (B.t > 0 || follow) return null;
    return bridgeSet(w, B.st === 'armed' ? 'down' : 'up');
  }
  function bridgeSet(w, st, t) {
    const B = w.bridge || (w.bridge = { st: 'up', t: 0 });
    if (B.st === st) { if (t !== undefined) B.t = t; return null; }
    const was = B.st;
    B.st = st; B.t = t !== undefined ? t : st === 'armed' ? BRIDGE.ARM : st === 'down' ? BRIDGE.DOWN : 0;
    if (st === 'down' && was !== 'down') for (const b of w.bikes) if (b.alive && b.lvl === 1) {   // everyone on it falls
      const y = onDeck(w, b.x, b.z) ? w.layout.bridge.H : rampYAll(w, b.x, b.z);
      b.lvl = 0; startFall(b, y);
    }
    return st;
  }

  const STRUCT = {
    PILLAR_R: 3.4, PILLAR_H: 9,          // ice pillar radius / height (a big ramp jump clears them)
    GATE_R: 6, GATE_Y: 11,               // warp ring radius and the height of its centre (it stands on the gate platform)
    GATE_SET: 3, GATE_LIP: 10,           // ring this far from the fence; its ramp's lip this far in front of it
    GAP: 8,                              // a trail piece longer than this is the jump through a gate (or a respawn): never a wall
    PAD_LEN: 22, PAD_WID: 7, PAD_T: 1.6, // boost strip size / how long its burst lasts (s)
  };
  const gapSeg = (b, g) => Math.hypot(b.px[g] - b.px[g - 1], b.pz[g] - b.pz[g - 1]) > STRUCT.GAP;
  function pillarAt(w, x, z, m, b) {
    for (const p of w.layout.pillars) if (!(p.bridge && (!bridgeUp(w) || (b && b.lvl)))) if (Math.hypot(x - p.x, z - p.z) < p.r + m) return p;
    return null;
  }
  // Solid platforms (boxes): { x, z, a, hl, hw, h }. A nose moving (ax,az) -> (bx,bz) below height h into one:
  // returns { o, n } (the face it came through, outward normal) or null.
  function boxHit(w, ax, az, bx, bz, y) {
    if (!w.layout.boxes) return null;
    for (const o of w.layout.boxes) {
      if (y >= o.h) continue;
      const c = Math.cos(o.a), s = Math.sin(o.a);
      const lx1 = (bx - o.x) * c + (bz - o.z) * s, lz1 = -(bx - o.x) * s + (bz - o.z) * c;
      if (Math.abs(lx1) >= o.hl || Math.abs(lz1) >= o.hw) continue;
      const lx0 = (ax - o.x) * c + (az - o.z) * s, lz0 = -(ax - o.x) * s + (az - o.z) * c;
      // the face it crossed (or, if it was already inside, the nearest one)
      const ex = Math.abs(lx0) >= o.hl ? 1 : 0, ez = Math.abs(lz0) >= o.hw ? 1 : 0;
      const useX = ex && !ez ? true : ez && !ex ? false : (o.hl - Math.abs(lx0)) < (o.hw - Math.abs(lz0));
      const sg = Math.sign(useX ? lx0 : lz0) || 1;
      const n = useX ? [c * sg, s * sg] : [-s * sg, c * sg];
      return { o, n, face: useX ? o.hl : o.hw };
    }
    return null;
  }
  function boxBounce(b, hit) {
    b.x = b.px0 !== undefined ? b.px0 : b.x0; b.z = b.pz0 !== undefined ? b.pz0 : b.z0;
    bounce(b, hit.n);
    const fx = Math.cos(b.h), fz = -Math.sin(b.h), nx = b.x + fx * C.NOSE, nz = b.z + fz * C.NOSE;
    const out = (nx - hit.o.x) * hit.n[0] + (nz - hit.o.z) * hit.n[1];
    if (out < hit.face + WALL_GAP) { const k = hit.face + WALL_GAP - out; b.x += hit.n[0] * k; b.z += hit.n[1] * k; }
  }
  // Bounce o (a bike or a decoy) off pillar p; the nose ends just outside it.
  function pillarBounce(o, p) {
    o.x = o.px0 !== undefined ? o.px0 : o.x0; o.z = o.pz0 !== undefined ? o.pz0 : o.z0;
    const fx = Math.cos(o.h), fz = -Math.sin(o.h), nx0 = o.x + fx * C.NOSE, nz0 = o.z + fz * C.NOSE;
    let dx = nx0 - p.x, dz = nz0 - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    bounce(o, [dx, dz]);
    const gx = Math.cos(o.h), gz = -Math.sin(o.h), nx = o.x + gx * C.NOSE, nz = o.z + gz * C.NOSE;
    const d = Math.hypot(nx - p.x, nz - p.z), want = p.r + WALL_GAP;
    if (d < want) { const k = want - d, ux = (nx - p.x) / (d || 1), uz = (nz - p.z) / (d || 1); o.x += ux * k; o.z += uz * k; }
  }
  // Did a nose moving (ax,az) -> (bx,bz) pass through a gate's opening? Returns { e, back } or null
  // (back: went in through the back of the ring).
  function gateCross(w, ax, az, bx, bz, y) {
    for (const e of w.layout.gates) {
      if (Math.abs(y - e.y) > STRUCT.GATE_R - 1) continue;      // under / over the ring
      const da = (ax - e.x) * e.nx + (az - e.z) * e.nz, db = (bx - e.x) * e.nx + (bz - e.z) * e.nz;
      if ((da > 0) === (db > 0) || da === db) continue;
      const f = da / (da - db), cx = ax + (bx - ax) * f - e.x, cz = az + (bz - az) * f - e.z;
      if (Math.abs(-cx * e.nz + cz * e.nx) < STRUCT.GATE_R - 0.5) return { e, back: da < 0 };
    }
    return null;
  }
  // Send o out of the partner gate: same angle to the ring and the same side-offset, a step clear of it.
  // In through the front, out of the partner's front (and back -> back).
  function warp(w, o, hit) {
    const a = hit.e, b = w.layout.gates[a.pair], s = hit.back ? -1 : 1;
    const inA = Math.atan2(-(-a.nz * s), -a.nx * s), outB = Math.atan2(-(b.nz * s), b.nx * s);   // "into A" and "out of B" as headings
    const h = o.h + (outB - inA);
    const lat = (-(o.x - a.x) * a.nz + (o.z - a.z) * a.nx) * -1;                         // mirrored side offset
    const lx = Math.max(-STRUCT.GATE_R + 1.5, Math.min(STRUCT.GATE_R - 1.5, lat));
    const fx = Math.cos(h), fz = -Math.sin(h);
    o.x = b.x - b.nz * lx + fx * (C.NOSE + 0.6); o.z = b.z + b.nx * lx + fz * (C.NOSE + 0.6); o.h = h;
    if (o.px0 !== undefined) { o.px0 = o.x; o.pz0 = o.z; o.h0 = o.h; }
    if (o.x0 !== undefined) { o.x0 = o.x; o.z0 = o.z; o.hp = o.h; }
    o.warpT = 0.35; o.warps = (o.warps || 0) + 1; o.warpFrom = a; o.warpTo = b;
    return b;
  }
  // a ground-level bike at (x,z) heading h over a boost strip, going its way?
  function padAt(w, x, z, h) {
    const fx = Math.cos(h), fz = -Math.sin(h);
    for (const p of w.layout.pads) {
      const dx = x - p.x, dz = z - p.z, a = dx * p.dx + dz * p.dz, c = -dx * p.dz + dz * p.dx;
      if (Math.abs(a) < STRUCT.PAD_LEN / 2 && Math.abs(c) < STRUCT.PAD_WID / 2 && fx * p.dx + fz * p.dz > 0.45) return p;
    }
    return null;
  }
  // Only a gate trip right through: the old nose by gate e, the new one by its partner (the server checks this).
  function warpPath(w, ax, az, bx, bz) {
    for (const e of w.layout.gates) {
      const p = w.layout.gates[e.pair];
      if (Math.hypot(ax - e.x, az - e.z) < STRUCT.GATE_R + 14 && Math.hypot(bx - p.x, bz - p.z) < STRUCT.GATE_R + 14) return true;
    }
    return false;
  }
  // near any ramp (grown by m metres)? (spawns keep clear of them)
  function nearRamp(w, x, z, m) {
    if (w.layout.bridge && Math.abs(z) < w.layout.bridge.hw + m && Math.abs(x) < w.layout.bridge.D + RAMPS.bridge.LEN + m) return true;   // the bridge (and under it)
    for (const r of w.layout.ramps) { const P = rampSize(r); if (Math.hypot(x - r.x, z - r.z) < P.OFF + P.LEN / 2 + m) return true; }
    if (w.layout.pillars) for (const p of w.layout.pillars) if (Math.hypot(x - p.x, z - p.z) < p.r + m) return true;
    if (w.layout.gates) for (const e of w.layout.gates) if (Math.hypot(x - e.x, z - e.z) < STRUCT.GATE_R + 14 + m) return true;
    return false;
  }
  // ---------------------------------------------------------------- arena edge: a barrier you bounce off
  const WALL_GAP = 0.45;                                        // never let the nose sit right on a wall
  const BOUNCE_GRACE = 0.8;                                     // seconds your own trail is harmless after a hard bounce
  // Bounce b off a flat face with unit normal n (pointing back into the arena). Glancing hits slide along
  // the face and keep going; harder hits bounce off it like a ball, losing speed.
  function bounce(b, n) {
    const fx = Math.cos(b.h), fz = -Math.sin(b.h), d = fx * n[0] + fz * n[1];   // d < 0: heading into the face
    if (d >= 0) return;
    if (d > -0.55) {                                            // glancing (< ~33 degrees): slide along
      const tx = fx - d * n[0], tz = fz - d * n[1], l = Math.hypot(tx, tz) || 1;
      b.h = Math.atan2(-tz / l, tx / l);
      b.speed *= 0.97;
    } else {                                                    // head-on: bounce off
      const rx = fx - 2 * d * n[0], rz = fz - 2 * d * n[1];
      b.h = Math.atan2(-rz, rx);
      b.speed = Math.max(C.MINS, b.speed * 0.65);
      b.bumped = (b.bumped || 0) + 1;                           // for the game: sound / camera kick
      b.bounceT = BOUNCE_GRACE;                                 // you come back along your own trail: it can't hit you for a moment
    }
    b.steer = 0;                                                // let go of the turn so you don't steer straight back in
  }
  // Nose at (nx,nz) went past the arena edge: turn the bike off the wall(s) and keep it inside.
  function wallBounce(w, b, nx, nz) {
    const E = w.HALF - 1;
    b.x = b.px0; b.z = b.pz0;                                   // back to where we were
    // In a corner bounce off ONE wall only (the one the nose went deeper into); the other then just
    // slides you along it. Bouncing off both at once would send you straight back into your own trail.
    const px = Math.abs(nx) - E, pz = Math.abs(nz) - E;
    if (px > 0 && (pz <= 0 || px >= pz)) bounce(b, [-Math.sign(nx), 0]);
    else bounce(b, [0, -Math.sign(nz)]);
    const cx = Math.cos(b.h), cz = -Math.sin(b.h);                 // still heading into the other wall? slide along it
    if (Math.abs(nx) > E && cx * Math.sign(nx) > 0) { b.h = Math.atan2(-Math.sign(cz || -nz), 0); }
    if (Math.abs(nz) > E && cz * Math.sign(nz) > 0) { b.h = Math.atan2(0, Math.sign(cx || -nx)); }
    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    b.x += fx * b.speed * C.TICK * 0.5; b.z += fz * b.speed * C.TICK * 0.5;   // keep moving along / away
    const lim = E - C.NOSE - WALL_GAP;                          // centre limit: the nose stays inside whatever the heading
    b.x = Math.max(-lim, Math.min(lim, b.x)); b.z = Math.max(-lim, Math.min(lim, b.z));
  }
  // ---------------------------------------------------------------- the ramps' solid faces
  // A ramp is a deck on legs: you get on from the low end (or the low part of a side). Its tall lip face
  // and the tall part of its sides are solid: riding into them on the ground bounces you off (no crash).
  const RAMP_STEP = 1.1;                                        // deck height you can still ride onto from the side
  function wedgeLocal(e, x, z) { const dx = x - e.x, dz = z - e.z; return [dx * e.ux + dz * e.uz, -dx * e.uz + dz * e.ux]; }
  const inWedge = (e, l, m = 0) => Math.abs(l[0]) < e.p.LEN / 2 + m && Math.abs(l[1]) < e.p.WID / 2 + m;
  // nose moved (ax,az) -> (bx,bz): did it run into a tall face? Returns { e, n } (wedge, outward face normal) or null
  function rampFace(w, ax, az, bx, bz, b) {
    for (const r of liveRamps(w)) for (const e of wedges(r)) {
      if (e.p.bridge && b && b.lvl) continue;                              // up on the bridge: its slopes are the road
      const P = e.p, l1 = wedgeLocal(e, bx, bz); if (!inWedge(e, l1)) continue;
      const l0 = wedgeLocal(e, ax, az); if (inWedge(e, l0)) continue;       // already on it: fine
      if (l0[0] >= P.LEN / 2) return { e, n: [e.ux, e.uz] };                // the lip face (from the gap)
      if (Math.abs(l0[1]) >= P.WID / 2) {                                   // a side: only the tall part is a wall
        const y = P.H * (Math.min(l0[0], P.LEN / 2) + P.LEN / 2) / P.LEN;
        if (y > RAMP_STEP) { const sg = Math.sign(l0[1]) || 1; return { e, n: [-e.uz * sg, e.ux * sg] }; }
      }
    }
    return null;
  }
  function rampBounce(b, hit) {
    b.x = b.px0; b.z = b.pz0;
    const e0 = hit.e;
    if (hit.n[0] * e0.ux + hit.n[1] * e0.uz > 0.5) {
      // A lip face: the gap between the two halves of a pair has a lip wall at each end, so bouncing straight
      // back would ping-pong you between them. Instead turn along the wall and slide out of the open side
      // (the way you were already leaning, or the nearer side).
      const fx = Math.cos(b.h), fz = -Math.sin(b.h), px = -e0.uz, pz = e0.ux;
      const lat = fx * px + fz * pz, off = (b.x - e0.x) * px + (b.z - e0.z) * pz;
      const sg = Math.abs(lat) > 0.12 ? Math.sign(lat) : (Math.sign(off) || 1);
      const head = fx * hit.n[0] + fz * hit.n[1];                 // < 0: into the wall (-1 = straight on)
      const dx = px * sg + hit.n[0] * 0.25, dz = pz * sg + hit.n[1] * 0.25;
      b.h = Math.atan2(-dz, dx);
      if (head < -0.55) { b.speed = Math.max(C.MINS, b.speed * 0.8); b.bumped = (b.bumped || 0) + 1; b.bounceT = BOUNCE_GRACE; }
      else b.speed *= 0.97;
      b.steer = 0;
    } else bounce(b, hit.n);
    // keep the nose a little outside the face whatever the new heading
    const e = hit.e, fx = Math.cos(b.h), fz = -Math.sin(b.h), nx = b.x + fx * C.NOSE, nz = b.z + fz * C.NOSE;
    const face = hit.n[0] * e.ux + hit.n[1] * e.uz > 0.5 ? e.p.LEN / 2 : e.p.WID / 2;   // lip or side
    const dx = nx - e.x, dz = nz - e.z, out = dx * hit.n[0] + dz * hit.n[1];
    if (out < face + WALL_GAP) { const k = face + WALL_GAP - out; b.x += hit.n[0] * k; b.z += hit.n[1] * k; }
  }
  // point (x,z) inside a block (grown by m metres)?
  function inBlock(o, x, z, m) {
    const c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c + dz * s) < o.hl + m && Math.abs(-dx * s + dz * c) < o.hw + m;
  }
  function hitBlock(w, x, z, m) { for (const o of w.layout.blocks) if (inBlock(o, x, z, m)) return o; return null; }
  // the two wedges of a ramp: centre, and the unit direction pointing UP the wedge (towards the gap)
  // (p = that ramp's size: RAMPS.big / RAMPS.small)
  function wedges(r) {
    const c = Math.cos(r.a), s = Math.sin(r.a), p = rampSize(r);
    if (p.single) return [{ x: r.x, z: r.z, ux: c, uz: s, p }];     // one wedge rising along a
    return [{ x: r.x - c * p.OFF, z: r.z - s * p.OFF, ux: c, uz: s, p }, { x: r.x + c * p.OFF, z: r.z + s * p.OFF, ux: -c, uz: -s, p }];
  }
  // a bike at (x,z) heading h: is it riding up a wedge and reaching its lip? Returns that ramp's size (for
  // launch) or null. Used for every bike, including remote ones on screen; the lip band is wide enough that
  // a 30-per-second update can't skip it.
  let upWedge = null;                                           // the wedge onRampUp found (gate ramps line you up)
  function onRampUp(w, x, z, h) {
    const fx = Math.cos(h), fz = -Math.sin(h);
    for (const r of liveRamps(w)) for (const e of wedges(r)) {
      if (e.p.bridge) continue;                                     // the bridge slopes don't launch you
      const P = e.p, dx = x - e.x, dz = z - e.z, a = dx * e.ux + dz * e.uz;
      if (a < P.LEN / 2 && a > P.LEN / 2 - P.LIP && Math.abs(-dx * e.uz + dz * e.ux) < P.WID / 2 && fx * e.ux + fz * e.uz > 0.35) { upWedge = e; return P; }
    }
    return null;
  }
  // height of the ramp surface at (x,z) (0 off the ramps); the wedge rises towards its gap
  function rampY(w, x, z) { return rampYOf(liveRamps(w), x, z); }
  function rampYAll(w, x, z) { return rampYOf(w.layout.ramps, x, z); }
  function rampYOf(list, x, z) {
    let y = 0;
    for (const r of list) for (const e of wedges(r)) {
      const P = e.p, dx = x - e.x, dz = z - e.z, a = dx * e.ux + dz * e.uz;
      if (Math.abs(a) < P.LEN / 2 && Math.abs(-dx * e.uz + dz * e.ux) < P.WID / 2) y = Math.max(y, P.H * (a + P.LEN / 2) / P.LEN);
    }
    return y;
  }
  // height of whatever a bike rolls on at (x,z): the ramp slope (0 while flying: the jump arc is the height then)
  function groundY(w, b, x, z, h) {
    if (b && b.fx && b.fx.jump > 0) return 0;
    if (b && b.lvl && bridgeUp(w) && onDeck(w, x, z)) return w.layout.bridge.H;   // up on the bridge deck
    return rampY(w, x, z);
  }
  // off a lip: fly from the lip height in an arc and land on the ground
  function launch(b, P) {
    P = P && P.JUMP ? P : RAMP;
    b.speed = Math.max(b.speed, P.KICK || 0);
    const vy = b.speed * Math.sin(Math.atan2(P.H, P.LEN)) + (P.POP || 0);
    const T = (vy + Math.sqrt(vy * vy + 2 * JUMP_G * P.H)) / JUMP_G;     // until the arc reaches the ground
    b.fx.jump = T; b.jumpDur = T; b.jumpVy = vy; b.jumpBase = P.H; b.jumpH = 0; b.jumpFloor = 0; b.isFall = false;
    b.launches = (b.launches || 0) + 1;                                  // for the game: launch effects
  }
  // A flying bike that comes down onto a ramp deck (e.g. the Jump power used just before a ramp) lands on
  // it instead of sinking into it: the jump ends there and it rides the ramp normally (and can launch off the lip).
  function landOnRamp(w, b, x, z) {
    if (!(b.fx.jump > 0) || b.fx.jump > (b.jumpDur || 0) - 0.1) return false;
    const ry = rampY(w, x, z);
    if (ry > 0 && jumpY(b) <= ry) { b.fx.jump = 0; return true; }
    return false;
  }

  // ---------------------------------------------------------------- world
  function createWorld(half) {
    const HALF = half || C.HALF, GN = Math.ceil(HALF * 2 / C.GC);
    return { HALF, GN, layout: layout(HALF), bridge: { st: 'up', t: 0 }, cells: Array.from({ length: GN * GN }, () => []), stampArr: new Uint32Array(GN * GN), stamp: 1, bikes: [], time: 0 };
  }
  function newBike(id, o) {
    o = o || {};
    return {
      id, name: o.name || 'Rider', color: o.color || '#1e8cff', kind: o.kind || 'ai', pid: o.id || null,
      x: 0, z: 0, h: 0, px0: 0, pz0: 0, h0: 0, speed: C.CRUISE, steer: 0, boost: 100, boosting: false, alive: true,
      px: [], pz: [], pd: [], pt: [], py: [], pj: [], pl: [], n: 0, tail: 0, odo: 0, lvl: 0,
      aiSteer: 0, aiBoost: false, aiTimer: id, chaos: 3 + Math.random() * 6, aggro: 0.2 + Math.random() * 0.8,
      pw: null, fx: { speed: 0, jump: 0, ghost: 0 },      // held power + seconds left on active ones
      safe: 0,                                            // spawn shield seconds left (PW.SAFE after a respawn)
    };
  }
  function clearGrid(w) { for (const c of w.cells) c.length = 0; }
  const cl = (w, v) => Math.max(0, Math.min(w.GN - 1, Math.floor((v + w.HALF) / C.GC)));

  function addSeg(w, b, g) {         // segment from point g-1 to g
    const x1 = b.px[g - 1], z1 = b.pz[g - 1], x2 = b.px[g], z2 = b.pz[g];
    if (Math.abs(x2 - x1) > STRUCT.GAP || Math.abs(z2 - z1) > STRUCT.GAP || gapSeg(b, g)) return;   // a gate jump / respawn: no wall
    const ref = b.id * 1e7 + g;
    for (let cx = cl(w, Math.min(x1, x2)); cx <= cl(w, Math.max(x1, x2)); cx++)
      for (let cz = cl(w, Math.min(z1, z2)); cz <= cl(w, Math.max(z1, z2)); cz++) w.cells[cz * w.GN + cx].push(ref);
  }
  function pushPoint(w, b, x, z) {
    if (b.n > 0) { const d = Math.hypot(x - b.px[b.n - 1], z - b.pz[b.n - 1]); if (d <= STRUCT.GAP) b.odo += d; }
    const prevL = b.n > 0 && b.pl ? b.pl[b.n - 1] | 0 : 0, lv = levelNext(w, prevL, x, z);
    if (!b.pl) b.pl = [];
    b.px.push(x); b.pz.push(z); b.pd.push(b.odo); b.pt.push(w.time); b.pl.push(lv); b.n++;
    if (b.lvlBy !== 'step') {                                    // a bike we only see (online): its level comes from its trail
      if (prevL && !lv && bridgeUp(w) && onDeck(w, b.px[b.n - 2], b.pz[b.n - 2]) && !onDeck(w, x, z)) startFall(b, w.layout.bridge.H);   // off the side
      b.lvl = lv;
    }
    if (b.fx && b.fx.stealth > 0) (b.hid || (b.hid = []))[b.n - 1] = 1;   // Ghost Trail: drawn only on its owner's screen
    b.py.push(lv && bridgeUp(w) && onDeck(w, x, z) && !(b.fx && b.fx.jump > 0) ? w.layout.bridge.H : groundY(w, lv ? b : null, x, z, b.h));
    b.pj.push(jumpY(b));   // drawing only: the light wall follows the bike up ramps and jumps
    if (b.n > 1) addSeg(w, b, b.n - 1);
    if (b.n - b.tail > C.TRAIL_MAXPTS) b.tail++;
  }
  // Advance the world clock by dt seconds and drop wall segments older than TRAIL_LIFE.
  // (Each machine stamps points when it receives them, so all copies expire within ~0.1 s of each other.)
  function advance(w, dt) {
    w.time += dt;
    const cutoff = w.time - C.TRAIL_LIFE;
    for (const b of w.bikes) while (b.tail < b.n - 1 && b.pt[b.tail + 1] <= cutoff) b.tail++;
    if (w.decoys) for (const d of w.decoys) if (d) while (d.tail < d.n - 1 && d.pt[d.tail + 1] <= cutoff) d.tail++;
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
  // Collision-grid ids: riders are 0..; a rider's decoy is DEC + their id (its own trail in the same grid)
  const DEC = 64;
  function trailOf(w, idx) { return idx >= DEC ? (w.decoys ? w.decoys[idx - DEC] : null) : w.bikes[idx]; }
  const ownerOf = o => (o.decoyOf !== undefined ? o.decoyOf : o.id);
  function segOwner(w, self, ref) {
    const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
    if (!o || g - 1 < o.tail || g >= o.n) return null;
    if (self && (o.decoyOf === self.id || self.decoyOf === o.id)) return null;   // you and your own decoy never hurt each other
    if (o.cut && o.cut[g]) return null;                            // erased by a Trail Cutter
    if (o === self && g > o.n - 1 - C.SELF_SKIP) return null;
    if (o === self && self.bounceT > 0) return null;              // just bounced off a wall: your own trail is harmless
    if (o.pj[g - 1] > C.AIR_CLEAR && o.pj[g] > C.AIR_CLEAR) return null;   // laid high in a jump: you ride under it
    const L = o.pl ? o.pl[g - 1] & o.pl[g] : 0;                    // laid up on the bridge?
    if (L && !bridgeUp(w)) return null;                            // it fell with the bridge
    if (self && L !== (self.lvl | 0)) return null;                 // bridge and ground never meet
    return o;
  }
  // First trail hit along p->q (t in 0..1) or -1. w.hitBy = id of the bike whose trail was hit.
  // ok(o, g, t) (optional): return false to ignore that crossing (the server uses it to skip trail
  // pieces that were laid only after the rider had already passed that spot).
  function sweep(w, self, px, pz, qx, qz, ok) {
    w.stamp++;
    let best = 2; w.hitBy = -1; w.hitDecoy = false;
    for (let cx = cl(w, Math.min(px, qx)); cx <= cl(w, Math.max(px, qx)); cx++)
      for (let cz = cl(w, Math.min(pz, qz)); cz <= cl(w, Math.max(pz, qz)); cz++) {
        const ci = cz * w.GN + cx; if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = segOwner(w, self, ref); if (!o) continue;
          const g = ref % 1e7;
          const t = segT(px, pz, qx, qz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]);
          if (t >= 0 && t < best && (!ok || ok(o, g, t))) { best = t; w.hitBy = ownerOf(o); w.hitDecoy = o.decoyOf !== undefined; }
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
    for (const o of w.layout.solids || w.layout.blocks) {   // solid blocks / gate platforms (slab test in the block's own frame)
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
    for (const p of w.layout.pillars) {                // pillars / bridge legs (circles, with a little room)
      if (p.bridge && (self && self.lvl || !bridgeUp(w))) continue;
      const qx = p.x - ox, qz = p.z - oz, along = qx * dx + qz * dz;
      if (along <= 0 || along - p.r > best) continue;
      const side = Math.abs(qx * dz - qz * dx), R = p.r + 1.4;
      if (side < R) best = Math.min(best, Math.max(0, along - Math.sqrt(R * R - side * side)));
    }
    for (const r of liveRamps(w)) for (const e of wedges(r)) {   // ramps: solid unless you ride up from the low end
      if (e.p.bridge && self && self.lvl) continue;                 // on the bridge: its slopes are the road
      const P = e.p, px = ox - e.x, pz = oz - e.z;
      const lx = px * e.ux + pz * e.uz, lz = -px * e.uz + pz * e.ux, vx = dx * e.ux + dz * e.uz, vz = -dx * e.uz + dz * e.ux;
      if (Math.abs(lx) < P.LEN / 2 && Math.abs(lz) < P.WID / 2) continue;          // already on it
      if (lx <= -P.LEN / 2 && vx > 0.5) continue;                                  // coming up the low end: that's the way on
      let t0 = 0, t1 = best, ok = true;
      for (const [p, v, ext] of [[lx, vx, P.LEN / 2 + 1.2], [lz, vz, P.WID / 2 + 1.2]]) {
        if (Math.abs(v) < 1e-9) { if (Math.abs(p) > ext) { ok = false; break; } continue; }
        let a = (-ext - p) / v, b2 = (ext - p) / v; if (a > b2) [a, b2] = [b2, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b2); if (t0 > t1) { ok = false; break; }
      }
      if (ok) best = Math.min(best, t0);
    }
    for (const o of w.bikes) {
      if (o === self || !o.alive || (self && (o.lvl | 0) !== (self.lvl | 0))) continue;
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
    b.px.length = b.pz.length = b.pd.length = b.pt.length = b.py.length = b.pj.length = 0; if (b.pl) b.pl.length = 0; else b.pl = []; b.n = 0; b.tail = 0; b.odo = 0; b.cut = null; b.hid = null; b.lvl = 0;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined; b.bounceT = 0;
    pushPoint(w, b, b.x - Math.cos(b.h) * C.NOSE, b.z + Math.sin(b.h) * C.NOSE);
  }
  function place(w, b, x, z, h) {
    b.x = x; b.z = z; b.h = h; b.px0 = x; b.pz0 = z; b.h0 = h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = undefined; b.bounceT = 0; b.safe = 0; b.lvl = 0; b.streak = b.streak || 0;
    pushPoint(w, b, x - Math.cos(h) * C.NOSE, z + Math.sin(h) * C.NOSE);
  }
  function startRound(w) {
    clearGrid(w); w.decoys = [];
    w.time = 0; w.bridge = { st: 'up', t: 0 };
    w.bikes.forEach((b, i) => spawn(w, b, i, w.bikes.length));
  }
  // Respawn modes: choose a safe, open spot (the server decides, then tells everyone).
  function respawnSpot(w, b) {
    const H = w.HALF;
    let best = null, bestScore = -1e9;
    for (let k = 0; k < 20; k++) {
      const x = (Math.random() - 0.5) * H * 1.3, z = (Math.random() - 0.5) * H * 1.3, h = Math.random() * Math.PI * 2;
      if (hitBlock(w, x, z, 8) || nearRamp(w, x, z, 12)) continue;   // never inside / right next to a block or a ramp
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
    if (!b.pl) b.pl = [];
    if (b.pl.length > g) b.pl.length = g;
    if (b.cut && b.cut.length > g) b.cut.length = g;                 // cuts belonged to the points we just dropped
    if (b.hid && b.hid.length > g) b.hid.length = g;
    while (b.n < g) {                               // missing points: pad (they sit below the tail, never walls)
      const lx = b.n ? b.px[b.n - 1] : x, lz = b.n ? b.pz[b.n - 1] : z;
      b.px.push(lx); b.pz.push(lz); b.pd.push(b.odo); b.pt.push(w.time); b.py.push(0); b.pj.push(0); b.pl.push(0); b.n++;
    }
    b.tail = g;
    place(w, b, x, z, h);
    b.safe = PW.SAFE;                               // spawn shield: can't be hurt (or fire a power) for a moment
  }
  // Rebuild the collision grid from live walls only (long timer matches would otherwise pile up old entries).
  function compact(w) {
    clearGrid(w);
    for (const b of w.bikes) for (let g = Math.max(1, b.tail + 1); g < b.n; g++) addSeg(w, b, g);
    if (w.decoys) for (const d of w.decoys) if (d && d.alive) for (let g = Math.max(1, d.tail + 1); g < d.n; g++) addSeg(w, d, g);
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
  // Returns null, or { x, z, by } where the bike crashed (by = id of the bike whose trail it hit, -1 = a block).
  // The arena edge never kills: wallBounce turns the bike off it.
  function step(w, b, input) {
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    if (!b.alive) return null;
    const T = C.TICK;
    b.lvlBy = 'step';                                   // this machine moves this bike: it keeps its own level
    const y0 = b.lvl && onDeck(w, b.x, b.z) ? w.layout.bridge.H : 0;   // up on the deck (even if it just collapsed)
    fxTick(b, T);
    if (b.gateLock && !(b.fx.jump > 0)) b.gateLock = false;
    const air = b.fx.jump > 0;                          // touched down from a ramp jump: a short burst of speed
    if (b.inAir && !air) { if (b.jumpVy) b.fx.near = Math.max(b.fx.near || 0, LAND_BOOST); b.landings = (b.landings || 0) + 1; b.jumpVy = 0; }
    b.inAir = air;
    const fast = b.fx.speed > 0 || b.fx.pad > 0;         // Speed power or a boost strip
    b.steer += ((b.gateLock ? 0 : input.steer) - b.steer) * Math.min(1, T * 9);   // flying at a warp ring: no steering till you're through
    b.boosting = fast;                                  // no boost key any more: only the speed power
    const near = !fast && !input.brake && b.fx.near > 0;      // close-call burst
    const target = fast ? PW.SUPER : input.brake ? C.MINS : near ? NEAR.SPEED : input.accel ? C.MAXS : C.CRUISE;
    const up = (fast ? C.ACC * 2.2 : near ? C.ACC * 1.8 : C.ACC) * T, down = (input.brake ? C.DEC * 2 : C.DEC) * T;
    b.speed += Math.max(-down, Math.min(up, target - b.speed));
    const k = Math.max(0, Math.min(1, (b.speed - C.MINS) / (PW.SUPER - C.MINS)));
    b.h -= b.steer * (2.8 - 1.0 * k) * T;             // tighter turns at low speed
    if (!passing(b)) magnetPull(w, b, T);

    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    const ax = b.x + fx * C.NOSE, az = b.z + fz * C.NOSE;
    b.x += fx * b.speed * T; b.z += fz * b.speed * T;
    const bx = b.x + fx * C.NOSE, bz = b.z + fz * C.NOSE;
    { const lv = levelNext(w, b.lvl | 0, b.x, b.z);            // up on the bridge / down on the ground
      if (b.lvl && !lv && y0 > 0) startFall(b, y0);            // off the side of the deck (or it fell): drop
      b.lvl = lv; }

    if (hitBlock(w, bx, bz, 0.3)) { b.alive = false; return { x: bx, z: bz, by: -1 }; }
    if (Math.abs(bx) > w.HALF - 1 || Math.abs(bz) > w.HALF - 1) { wallBounce(w, b, bx, bz); return null; }   // the edge barrier: bounce, never crash
    if (jumpY(b) < STRUCT.PILLAR_H) { const p = pillarAt(w, bx, bz, 0, b); if (p) { pillarBounce(b, p); return null; } }   // a pillar / bridge leg: bounce
    { const bh = boxHit(w, ax, az, bx, bz, jumpY(b)); if (bh) { boxBounce(b, bh); return null; } }                    // a gate platform: bounce
    if (!(b.warpT > 0) && b.fx.jump > 0) {                 // only a jump reaches the rings
      const g = gateCross(w, ax, az, bx, bz, jumpY(b));
      if (g) {                                                // through a warp gate: out of its partner
        warp(w, b, g); b.gateLock = false;
        const gx = Math.cos(b.h), gz = -Math.sin(b.h);
        pushPoint(w, b, b.x - gx * C.TAIL, b.z - gz * C.TAIL);  // the trail starts again here (the jump is never a wall)
        return null;
      }
    }
    landOnRamp(w, b, b.x, b.z);
    if (b.fx.jump <= 0) { const f = rampFace(w, ax, az, bx, bz, b); if (f) { rampBounce(b, f); return null; } }   // a ramp's lip / tall side
    if (b.fx.jump <= 0) {
      const rp = onRampUp(w, b.x, b.z, b.h);
      if (rp) {
        launch(b, rp);
        if (rp.single) { b.h = Math.atan2(-upWedge.uz, upWedge.ux); b.steer = 0; b.gateLock = true; }   // a gate ramp's rails line you up with the ring
      }
    }
    if (b.fx.jump <= 0 && padAt(w, b.x, b.z, b.h)) { if (!(b.fx.pad > 0.2)) b.pads = (b.pads || 0) + 1; b.fx.pad = STRUCT.PAD_T; }   // boost strip
    // Trail fights: riding THROUGH a trail on the ground (Invincible, spawn shield) burns a hole in it, so
    // the newer trail wins where two cross. b.xcuts collects the spots (the game sends them on).
    if (!(b.fx.jump > 0) && (b.fx.ghost > 0 || b.safe > 0)) {
      const tc = sweep(w, b, ax, az, bx, bz);
      if (tc >= 0) { const hx = ax + (bx - ax) * tc, hz = az + (bz - az) * tc; const res = holeAt(w, hx, hz, b); if (res) { (b.xcuts || (b.xcuts = [])).push(hx, hz); (b.xres || (b.xres = [])).push(res); } }
    }
    const t = passing(b) ? -1 : sweep(w, b, ax, az, bx, bz);     // jumping / invincible: trails can't stop you
    if (t >= 0) { b.alive = false; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, by: w.hitBy }; }

    const rx = b.x - fx * C.TAIL, rz = b.z - fz * C.TAIL;
    if (Math.hypot(rx - b.px[b.n - 1], rz - b.pz[b.n - 1]) >= C.PT_SPACING) pushPoint(w, b, rx, rz);
    return null;
  }

  // ---------------------------------------------------------------- Trail Cutter / Magnet
  // Erase every trail piece in a box in front of a bike at (x,z) heading h (any rider's trail, yours too).
  // Returns { id: [firstSeg, lastSeg] } for the trails it cut, or null. Only pieces that exist right now:
  // trails laid through the gap later are solid again.
  function cutTrails(w, x, z, h) {
    const fx = Math.cos(h), fz = -Math.sin(h), { LEN, HALFW, BACK } = PW.CUT;
    const inBox = (px, pz) => { const dx = px - x, dz = pz - z, a = dx * fx + dz * fz; return a > -BACK && a < LEN && Math.abs(-dx * fz + dz * fx) < HALFW; };
    const mx = x + fx * LEN / 2, mz = z + fz * LEN / 2, R = LEN / 2 + HALFW + 1;
    let out = null;
    for (let cx = cl(w, mx - R); cx <= cl(w, mx + R); cx++)
      for (let cz = cl(w, mz - R); cz <= cl(w, mz + R); cz++)
        for (const ref of w.cells[cz * w.GN + cx]) {
          const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
          if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g])) continue;
          const x1 = o.px[g - 1], z1 = o.pz[g - 1], x2 = o.px[g], z2 = o.pz[g];
          if (!inBox(x1, z1) && !inBox(x2, z2) && !inBox((x1 + x2) / 2, (z1 + z2) / 2)) continue;
          (o.cut || (o.cut = []))[g] = 1;
          out = out || {}; const r = out[o.id] || (out[o.id] = [g, g]); r[0] = Math.min(r[0], g); r[1] = Math.max(r[1], g);
        }
    return out;
  }
  // Burn a hole HOLE_R metres around (x,z) in every trail at by's level there (not by's own newest pieces).
  // Returns { id: [firstSeg, lastSeg] } like cutTrails, or null.
  const HOLE_R = 2.6;
  function holeAt(w, x, z, by) {
    const lv = by ? by.lvl | 0 : 0;
    let out = null;
    for (let cx = cl(w, x - HOLE_R - 1); cx <= cl(w, x + HOLE_R + 1); cx++)
      for (let cz = cl(w, z - HOLE_R - 1); cz <= cl(w, z + HOLE_R + 1); cz++)
        for (const ref of w.cells[cz * w.GN + cx]) {
          const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
          if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g])) continue;
          if (by && o === by && g > o.n - 1 - 12) continue;
          if ((o.pl ? o.pl[g - 1] & o.pl[g] : 0) !== lv) continue;
          if (segDist(x, z, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]) > HOLE_R) continue;
          (o.cut || (o.cut = []))[g] = 1;
          out = out || {}; const r = out[o.id] || (out[o.id] = [g, g]); r[0] = Math.min(r[0], g); r[1] = Math.max(r[1], g);
        }
    return out;
  }
  // Riders near someone with an active Magnet are pulled toward the trail just behind them
  // (a gentle turn you can steer against). Sets b.pulled while it is happening (for the game's effects).
  function magnetPull(w, b, T) {
    b.pulled = 0;
    for (const o of w.bikes) {
      if (o === b || !o.alive || !(o.fx && o.fx.magnet > 0)) continue;
      const ofx = Math.cos(o.h), ofz = -Math.sin(o.h), tx = o.x - ofx * 6, tz = o.z - ofz * 6;
      const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
      if (d > PW.MAG.R || d < 2) continue;
      let diff = Math.atan2(-dz, dx) - b.h; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const k = PW.MAG.RATE * (0.4 + 0.6 * (1 - d / PW.MAG.R)) * T;
      b.h += Math.max(-k, Math.min(k, diff));
      b.pulled = o.id + 1;
    }
  }

  // ---------------------------------------------------------------- near miss
  // distance from point (x,z) to segment a-b
  function segDist(x, z, ax, az, bx, bz) {
    const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez;
    const u = L2 > 1e-9 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)) : 0;
    return Math.hypot(ax + ex * u - x, az + ez * u - z);
  }
  // Call once per tick after step(). Returns the id of the rival whose trail you just skimmed (a new close
  // call), or -1. Only rivals' trails count, and nothing while trails can't hurt you (jump / invincible / shield).
  function nearMiss(w, b) {
    if (!b.alive || passing(b)) { b.nearIn = false; return -1; }
    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    const ax = b.x + fx * C.NOSE, az = b.z + fz * C.NOSE, tx = b.x - fx * C.TAIL * 0.5, tz = b.z - fz * C.TAIL * 0.5;
    const R = NEAR.REARM;
    let best = 1e9, who = -1;
    w.stamp++;
    for (let cx = cl(w, Math.min(ax, tx) - R); cx <= cl(w, Math.max(ax, tx) + R); cx++)
      for (let cz = cl(w, Math.min(az, tz) - R); cz <= cl(w, Math.max(az, tz) + R); cz++) {
        const ci = cz * w.GN + cx; if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = segOwner(w, b, ref); if (!o || o === b) continue;
          const g = ref % 1e7, x1 = o.px[g - 1], z1 = o.pz[g - 1], x2 = o.px[g], z2 = o.pz[g];
          const d = Math.min(segDist(ax, az, x1, z1, x2, z2), segDist(tx, tz, x1, z1, x2, z2),
            segDist(x1, z1, ax, az, tx, tz), segDist(x2, z2, ax, az, tx, tz));
          if (d < best) { best = d; who = ownerOf(o); }
        }
      }
    if (best < NEAR.DIST) { if (!b.nearIn) { b.nearIn = true; return who; } }
    else if (best > NEAR.REARM) b.nearIn = false;
    return -1;
  }

  // ---------------------------------------------------------------- decoys
  // Same code on every PC and the server: it starts from where it was fired (position, heading, speed and
  // the steering it replays all travel in the 'use' / 'used' messages), so every copy rides the same path.
  function decoySide(w, b, x, z, h) { return ray(w, b, x, z, h + 0.6, 60) >= ray(w, b, x, z, h - 0.6, 60) ? 1 : -1; }   // the open side
  function startDecoy(w, b, x, z, h, ds, s) {          // h: its starting heading (already turned to its side)
    w.decoys = w.decoys || [];
    const old = w.decoys[b.id]; if (old && old.alive) endDecoy(old);
    const d = { id: DEC + b.id, decoyOf: b.id, alive: true, x, z, h, x0: x, z0: z, hp: h, t: 0, steer: 0,
      speed: Math.max(C.CRUISE, Math.min(PW.SUPER, s || b.speed)), ds: Array.isArray(ds) && ds.length ? ds : [0],
      px: [], pz: [], pd: [], pt: [], py: [], pj: [], n: 0, tail: 0, odo: 0, cut: null, lt: null, fx: {}, safe: 0 };
    w.decoys[b.id] = d;
    decoyPoint(w, d, x - Math.cos(h) * C.TAIL, z + Math.sin(h) * C.TAIL);
    return d;
  }
  function endDecoy(d) { d.alive = false; d.tail = d.n; }          // its trail goes with it
  function decoyPoint(w, d, x, z, stampT) {
    if (d.n > 0) { const l = Math.hypot(x - d.px[d.n - 1], z - d.pz[d.n - 1]); if (l <= STRUCT.GAP) d.odo += l; }
    d.px.push(x); d.pz.push(z); d.pd.push(d.odo); d.pt.push(w.time); d.py.push(0); d.pj.push(0); d.n++;
    if (stampT !== undefined) (d.lt || (d.lt = []))[d.n - 1] = stampT;
    if (d.n > 1) addSeg(w, d, d.n - 1);
    if (d.n - d.tail > C.TRAIL_MAXPTS) d.tail++;
  }
  // One tick for every decoy. Returns [{ d, how: 'end' | 'crash', by }] for the ones that just ended.
  function decoyTick(w, T, stampT) {
    const out = [];
    if (!w.decoys) return out;
    for (const d of w.decoys) {
      if (!d || !d.alive) continue;
      d.x0 = d.x; d.z0 = d.z; d.hp = d.h; d.t += T;
      if (d.t >= PW.DUR.decoy) { endDecoy(d); out.push({ d, how: 'end' }); continue; }
      const want = (d.ds[Math.floor(d.t * 20) % d.ds.length] || 0) / 100;   // replays the steering (loops it)
      d.steer += (want - d.steer) * Math.min(1, T * 9);
      const k = Math.max(0, Math.min(1, (d.speed - C.MINS) / (PW.SUPER - C.MINS)));
      d.h -= d.steer * (2.8 - 1.0 * k) * T;
      const fx = Math.cos(d.h), fz = -Math.sin(d.h), N = C.NOSE;
      const ax = d.x + fx * N, az = d.z + fz * N;
      d.x += fx * d.speed * T; d.z += fz * d.speed * T;
      const bx = d.x + fx * N, bz = d.z + fz * N;
      const E = w.HALF - 2;
      if (Math.abs(bx) > E || Math.abs(bz) > E) {                   // the barrier bounces it back in, like a rider
        if (Math.abs(bx) > E) d.h = Math.PI - d.h;
        if (Math.abs(bz) > E) d.h = -d.h;
        d.x = Math.max(-E + N, Math.min(E - N, d.x)); d.z = Math.max(-E + N, Math.min(E - N, d.z)); d.steer = -d.steer;
        continue;
      }
      { const p = pillarAt(w, bx, bz, 0); if (p) { pillarBounce(d, p); d.bumped = 0; continue; } }
      { const bh = boxHit(w, ax, az, bx, bz, 0); if (bh) { boxBounce(d, bh); d.bumped = 0; continue; } }
      if (!(d.warpT > 0)) { const g = gateCross(w, ax, az, bx, bz, 0); if (g) { warp(w, d, g); const gx = Math.cos(d.h), gz = -Math.sin(d.h); decoyPoint(w, d, d.x - gx * C.TAIL, d.z - gz * C.TAIL, stampT); continue; } }
      if (d.warpT > 0) d.warpT -= T;
      if (rampFace(w, ax, az, bx, bz) || rampY(w, d.x, d.z) > 0) {   // a ramp: swerve away from it (it can't jump)
        d.x = d.x0; d.z = d.z0; d.h += (d.steer > 0 ? 1 : -1) * Math.PI / 2; d.steer = -d.steer;
        continue;
      }
      if (sweep(w, d, ax, az, bx, bz) >= 0) { const by = w.hitBy; endDecoy(d); out.push({ d, how: 'crash', by }); continue; }
      const rx = d.x - fx * C.TAIL, rz = d.z - fz * C.TAIL;
      if (Math.hypot(rx - d.px[d.n - 1], rz - d.pz[d.n - 1]) >= C.PT_SPACING) decoyPoint(w, d, rx, rz, stampT);
    }
    return out;
  }

  // ---------------------------------------------------------------- power-ups
  function fxTick(b, dt) { const f = b.fx; if (f.speed > 0) f.speed -= dt; if (f.near > 0) f.near -= dt; if (f.cutter > 0) f.cutter -= dt; if (f.decoy > 0) f.decoy -= dt; if (f.magnet > 0) f.magnet -= dt; if (f.stealth > 0) f.stealth -= dt; if (f.jump > 0) f.jump -= dt; if (f.ghost > 0) f.ghost -= dt; if (f.pad > 0) f.pad -= dt; if (b.warpT > 0) b.warpT -= dt; if (b.safe > 0) b.safe -= dt; if (b.bounceT > 0) b.bounceT -= dt; }
  // true while a bike can't be stopped by trails or other bikes (jumping, invincible, spawn shield)
  function passing(b) { return b.fx.jump > 0 || b.fx.ghost > 0 || b.safe > 0; }
  // height of a jumping bike (for drawing)
  // (a ramp jump starts at the lip height, jumpBase, and comes down to the ground)
  function jumpY(b) {
    if (b.fx.jump <= 0) return 0;
    if (b.jumpVy) { const t = (b.jumpDur || 0) - b.fx.jump; return Math.max(0, b.jumpBase + b.jumpVy * t - JUMP_G * t * t / 2); }   // ramp: a real arc
    const d = b.jumpDur || PW.DUR.jump, p = Math.max(0, 1 - b.fx.jump / d);
    return (b.jumpH || PW.JUMP_H) * Math.sin(Math.PI * p) + (b.jumpBase || 0) * (1 - p) + (b.jumpFloor || 0) * p;   // floor: lands back on the bridge deck
  }
  // power spots down the middle, spaced with the arena size
  function powerSpots(half) { const d = Math.round((half || C.HALF) * 0.42); return [[0, -d], [0, 0], [0, d]]; }   // the middle one sits in the gap between the ramp lips
  function createPowers(half) { return powerSpots(half).map(([x, z], k) => ({ x, z, type: PW.TYPES[(k * 2) % PW.TYPES.length], active: true, timer: 0 })); }
  // Count down empty spots; returns the indexes that just came back (with the next power type).
  function powerTick(spots, dt) {
    const back = [];
    spots.forEach((s, k) => {
      if (s.active) return;
      s.timer -= dt;
      if (s.timer <= 0) { s.active = true; s.type = PW.TYPES[(PW.TYPES.indexOf(s.type) + 1) % PW.TYPES.length]; back.push(k); }
    });
    return back;
  }
  // Bike b moved from (x0,z0) to (x1,z1): grab a power if it passed over an active spot and holds none.
  // Returns the spot index or -1.
  function pickup(spots, b, x0, z0, x1, z1) {
    if (!b.alive || b.pw || b.lvl) return -1;                // (riders up on the bridge pass over the spots)
    for (let k = 0; k < spots.length; k++) {
      const s = spots[k]; if (!s.active) continue;
      const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz;
      const t = L > 0 ? Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / L)) : 0;
      if (Math.hypot(x0 + dx * t - s.x, z0 + dz * t - s.z) < PW.RADIUS) {
        s.active = false; s.timer = PW.RESPAWN; givePower(b, s.type); return k;
      }
    }
    return -1;
  }
  // Fire the held power. Returns its type or null.
  function givePower(b, type) { b.pw = type; b.pwUses = type === 'cutter' ? PW.CUT.USES : 1; }
  function usePower(b, w) {
    if (!b.alive || !b.pw || b.safe > 0) return null;     // no powers during the spawn shield
    if (b.pw === 'cutter' && b.fx.cutter > 0) return null; // one pulse at a time
    const t = b.pw;
    b.pwUses = (b.pwUses || 1) - 1;
    if (b.pwUses <= 0) b.pw = null;                        // a Trail Cutter keeps its other pulses
    if (t === 'jump') {
      // already in the air (a ramp jump): carry on from the current height instead of dropping down
      const y0 = jumpY(b), left = b.fx.jump > 0 ? b.fx.jump : 0, d = Math.max(PW.DUR.jump, left);
      const deck = w && b.lvl && bridgeUp(w) && onDeck(w, b.x, b.z) ? w.layout.bridge.H : 0;
      b.fx.jump = d; b.jumpDur = d; b.jumpH = PW.JUMP_H; b.jumpBase = y0 || deck; b.jumpFloor = deck; b.jumpVy = 0; b.isFall = false;
    } else b.fx[t] = PW.DUR[t];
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

  return { C, PW, NEAR, BOUNTY, bountyOf, rampYAll, nearMiss, cutTrails, magnetPull, JUMP_G, RAMP, RAMPS, nearRamp, rampY, rampFace, groundY, wallBounce, arenaHalf, layout, inBlock, hitBlock, wedges, onRampUp, launch, landOnRamp, powerSpots, fxTick, passing, jumpY, STRUCT, BRIDGE, gapSeg, pillarAt, boxHit, holeAt, bridgeTick, bridgeSet, bridgeUp, onDeck, levelNext, startFall, gateCross, warp, warpPath, padAt, createPowers, powerTick, pickup, givePower, usePower, DEC, trailOf, decoySide, startDecoy, endDecoy, decoyTick, advance, createWorld, newBike, clearGrid, pushPoint, addPoints, pointsFrom, segT, sweep, ray, spawn, startRound, respawnSpot, respawn, compact, aiThink, aiInput, step };
});
