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
    GONE: 0.9,            // seconds until the whole trail of a rider who is out has vanished, from its old end to where he crashed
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
  //   freeze: an ice wave all around you (ICE: how far). Riders it reaches are slow and stiff for some seconds. Jump over it, or
  //           be invincible, and it does nothing
  //   wall  : a wall of light shoots out behind you, to both sides (WALL: how far each way, how long it stays). It is a real trail:
  //           whoever is next to you or behind you runs into it, and the kill is yours. You ride through it untouched
  //   blink : gone here and back there in the same moment, BLINK.LEN metres further on: through every trail on the way. Your own trail has a gap there
  const PW = {
    TYPES: ['comet', 'speed', 'jump', 'ghost', 'cutter', 'decoy', 'magnet', 'stealth', 'freeze', 'wall', 'blink', 'rocket', 'mine', 'cannon', 'swarm', 'gatling', 'spear', 'blade', 'tesla', 'hole', 'chain', 'laser'],
    ONLY_DRAGON: ['cannon', 'swarm', 'gatling', 'spear', 'comet', 'blade', 'tesla', 'hole', 'chain', 'laser'],      // (never in a race. What they do: js/dragon.js)
    // The order a spot hands them out. This is a game about trails: the powers that make a trail stronger (magnet, decoy, stealth, light
    // wall), Freeze and Blink come twice as often as the others. A mine is one in nine. The three spots are 5 apart in it, so they never offer
    // the same thing at the start of a round (the same item is always 9 apart), and every round starts somewhere else.
    CYCLE: ['magnet', 'speed', 'stealth', 'wall', 'mine', 'decoy', 'freeze', 'jump', 'blink', 'magnet', 'ghost', 'stealth', 'wall', 'mine', 'decoy', 'freeze', 'cutter', 'blink'],
    // The rocket is rare and not in that order. After this many seconds of racing (from, to) the next spot that comes back holds one:
    // about one per match, however many riders collect. Never at the start of a round, never two lying there.
    ROCKET: { FIRST: [90, 300], NEXT: [180, 360] },
    SPOTS: [[0, -52], [0, 0], [0, 52]],
    RADIUS: 4.2, REACH: 1.1, RESPAWN: 8,      // (the ring on the floor; whoever touches it with any part of his bike has it)
    DUR: { speed: 4, jump: 1.1, ghost: 4, cutter: 0.5, decoy: 8, magnet: 3, stealth: 4, freeze: 0.6, wall: 4.5, blink: 0.5, comet: 3.2, tesla: 7 },      // (blink: so long nothing can hurt him where he comes out)
    COMET_MORE: 0.7,                              // the shield lasts a little longer than the flames
    DECOY: { PEEL: 0.5 },                         // how sharply it turns away from you (radians)
    CUT: { LEN: 34, HALFW: 4.5, BACK: 0.5 },      // a strip 34 m long, 9 m wide
    MAG: { R: 65, RATE: 1.7 },
    ICE: { R: 44, T: 2.8, SPEED: 21, TURN: 0.55 },   // the wave reaches R metres; its cold lasts T seconds: this fast at most, and turning only so well
    WALL: { LEN: 26, LIFE: 4.5, STEP: 2 },           // each arm that long (m), solid for so long (s)
    BLINK: { LEN: 36, MIN: 12, MAX: 48, ROOM: 20 },  // so far (m), or a little more or less, where there is ROOM to ride on
    SUPER: 64, JUMP_H: 4.2,
    SAFE: 3.5,            // seconds of spawn shield at the start of a round and after a respawn: nothing can hurt you. Whoever fires a power gives up the rest of it
  };
  // Near miss: skim past a rival's trail without touching it and you get a short burst of speed.
  //   DIST : closer than this (m, bike centre line to the wall) counts as a close call
  //   REARM: you must get this far away again before the next one counts (riding alongside a wall pays once)
  //   DUR / SPEED: the burst (seconds, m/s): faster than full throttle, slower than the Speed power
  const NEAR = { DIST: 1.5, REARM: 2.6, DUR: 1.2, SPEED: 58 };
  // Bounty: knock out AT kills in a row without crashing and there's a price on your head: whoever takes you
  // out gets one extra kill. b.streak counts them; a crash resets it. The crown (Kills and Timer matches) is worth the same, and
  // the two don't add up: one knockout is never more than 2 kills.
  const BOUNTY = { AT: 3 };
  const bountyOf = streak => (streak >= BOUNTY.AT ? 1 : 0);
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
  };
  const JUMP_G = 24, LAND_BOOST = 0.8;
  // Flips: SPACE while you fly. The rider does them, nothing flips by itself. One takes T seconds, and it neither lifts you nor carries you
  // further: it is a bet. Down before it is over (EASE: this little is forgiven) and you crash; landed, it pays a longer burst of speed (BOOST: by how many you
  // did in this one flight). MIN: with less air than this left SPACE does nothing, so nobody dies of a key pressed a moment too late.
  // The Jump power is up for 1.1 s: room for one. The big ramps: for two.
  const FLIP = { T: 0.7, EASE: 0.09, MIN: 0.3, BOOST: [0, 1.5, 2.3, 3], BACK: 1, FRONT: 2, RIGHT: 3, LEFT: 4 };
  const RAMP = RAMPS.big;
  const rampSize = r => RAMPS[r.k] || RAMP;

  // ---------------------------------------------------------------- arena size + layout
  // Bigger arena for more riders (all riders count, AI included).
  function arenaHalf(n) { return n <= 3 ? 212 : n === 4 ? 246 : n <= 6 ? 280 : n <= 8 ? 290 : n <= 10 ? 300 : 316; }   // (up to six against six)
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
    // Warp gates: ONE pair of rings hanging in the air right against the west and east fences, facing each
    // other across the arena. A ramp in front of each throws you up into it, and you fly out of the ring on
    // the opposite fence, heading back in. n = the way its open face looks; pair = its partner.
    const g = H - STRUCT.GATE_SET, gates = [
      { x: -g, z: 0, nx: 1, nz: 0, pair: 1 }, { x: g, z: 0, nx: -1, nz: 0, pair: 0 },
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
    return { blocks, ramps, pillars, gates, pads, boxes, solids: blocks.concat(boxes) };
  }
  // ---------------------------------------------------------------- pillars, warp gates, boost strips

  const STRUCT = {
    PILLAR_R: 3.4, PILLAR_H: 9,          // ice pillar radius / height (a big ramp jump clears them)
    GATE_R: 6, GATE_Y: 11,               // warp ring radius and the height of its centre (it stands on the gate platform)
    GATE_SET: 3, GATE_LIP: 10,           // ring this far from the fence; its ramp's lip this far in front of it
    GAP: 8,                              // a trail piece longer than this is the jump through a gate (or a respawn): never a wall
    PAD_LEN: 22, PAD_WID: 7, PAD_T: 1.6, // boost strip size / how long its burst lasts (s)
  };
  const gapSeg = (b, g) => Math.hypot(b.px[g] - b.px[g - 1], b.pz[g] - b.pz[g - 1]) > STRUCT.GAP;
  function pillarAt(w, x, z, m) {
    for (const p of w.layout.pillars) if (Math.hypot(x - p.x, z - p.z) < p.r + m) return p;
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
  function rampFace(w, ax, az, bx, bz) {
    for (const r of w.layout.ramps) for (const e of wedges(r)) {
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
  function wedges(r) { return r.wedges || (r.wedges = makeWedges(r)); }
  function makeWedges(r) {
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
    for (const r of w.layout.ramps) for (const e of wedges(r)) {
      const P = e.p, dx = x - e.x, dz = z - e.z, a = dx * e.ux + dz * e.uz;
      if (a < P.LEN / 2 && a > P.LEN / 2 - P.LIP && Math.abs(-dx * e.uz + dz * e.ux) < P.WID / 2 && fx * e.ux + fz * e.uz > 0.35) { upWedge = e; return P; }
    }
    return null;
  }
  // height of the ramp surface at (x,z) (0 off the ramps); the wedge rises towards its gap
  function rampY(w, x, z) {
    let y = 0;
    for (const r of w.layout.ramps) for (const e of wedges(r)) {
      const P = e.p, dx = x - e.x, dz = z - e.z, a = dx * e.ux + dz * e.uz;
      if (Math.abs(a) < P.LEN / 2 && Math.abs(-dx * e.uz + dz * e.ux) < P.WID / 2) y = Math.max(y, P.H * (a + P.LEN / 2) / P.LEN);
    }
    return y;
  }
  // height of whatever a bike rolls on at (x,z): the ramp slope (0 while flying: the jump arc is the height then)
  function groundY(w, b, x, z, h) {
    if (b && b.fx && b.fx.jump > 0) return 0;
    return rampY(w, x, z);
  }
  // off a lip: fly from the lip height in an arc and land on the ground
  function launch(b, P) {
    P = P && P.JUMP ? P : RAMP;
    b.speed = Math.max(b.speed, P.KICK || 0);
    const vy = b.speed * Math.sin(Math.atan2(P.H, P.LEN)) + (P.POP || 0);
    const T = (vy + Math.sqrt(vy * vy + 2 * JUMP_G * P.H)) / JUMP_G;     // until the arc reaches the ground
    b.fx.jump = T; b.jumpDur = T; b.jumpVy = vy; b.jumpBase = P.H; b.jumpH = 0; b.isFall = false;
    b.launches = (b.launches || 0) + 1;                                  // for the game: launch effects
  }
  // A flying bike that comes down onto a ramp deck (e.g. the Jump power used just before a ramp) lands on
  // it instead of sinking into it: the jump ends there and it rides the ramp normally (and can launch off the lip).
  // Rode off the side of a ramp (no launch): drop to the ground in a short curve instead of snapping down,
  // so the bike and its light wall come down smoothly.
  function rampDrop(w, b, x0, z0, x1, z1) {
    if (b.fx.jump > 0) return false;
    const y0 = rampY(w, x0, z0); if (y0 < 1) return false;
    if (rampY(w, x1, z1) > y0 - 0.8) return false;
    const T = Math.max(0.2, Math.sqrt(2 * y0 / JUMP_G));
    b.fx.jump = T; b.jumpDur = T; b.jumpVy = 0; b.jumpH = 0; b.jumpBase = y0; b.isFall = true;
    return true;
  }
  function landOnRamp(w, b, x, z) {
    if (!(b.fx.jump > 0) || b.fx.jump > (b.jumpDur || 0) - 0.1) return false;
    const ry = rampY(w, x, z);
    if (ry > 0 && jumpY(b) <= ry) { b.fx.jump = 0; return true; }
    return false;
  }

  // ---------------------------------------------------------------- world
  function createWorld(half) {
    const HALF = half || C.HALF, GN = Math.ceil(HALF * 2 / C.GC);
    return { HALF, GN, layout: layout(HALF), cells: Array.from({ length: GN * GN }, () => []), stampArr: new Uint32Array(GN * GN), stamp: 1, bikes: [], time: 0 };
  }
  // Teams (3 against 3): a rider with a team can't be hurt by anything of that team, his own trail included: trails, bikes, mines and
  // blasts of mates let him through, and nothing he does hurts them. No team (undefined): everyone for themselves. Works for decoys too.
  const mates = (a, b) => a.team !== undefined && a.team === b.team;
  function newBike(id, o) {
    o = o || {};
    return {
      id, team: o.team, name: o.name || 'Rider', color: o.color || '#1e8cff', kind: o.kind || 'ai', pid: o.id || null,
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
    if (Math.abs(x2 - x1) > STRUCT.GAP || Math.abs(z2 - z1) > STRUCT.GAP || gapSeg(b, g)) return;   // a gate jump / respawn: no wall
    const ref = b.id * 1e7 + g;
    for (let cx = cl(w, Math.min(x1, x2)); cx <= cl(w, Math.max(x1, x2)); cx++)
      for (let cz = cl(w, Math.min(z1, z2)); cz <= cl(w, Math.max(z1, z2)); cz++) w.cells[cz * w.GN + cx].push(ref);
  }
  // j: its jump height, when somebody else measured it (points from the network). Everyone then has the same wall: whether it
  // floats over the arena (AIR_CLEAR) must never depend on when a message arrived.
  function pushPoint(w, b, x, z, j) {
    if (b.sham) return;                                        // (a rider played ahead, js/remote.js: he leaves nothing behind)
    if (b.n > 0) { const d = Math.hypot(x - b.px[b.n - 1], z - b.pz[b.n - 1]); if (d <= STRUCT.GAP) b.odo += d; }
    b.px.push(x); b.pz.push(z); b.pd.push(b.odo); b.pt.push(w.time); b.n++;
    if (b.fx && b.fx.stealth > 0) (b.hid || (b.hid = []))[b.n - 1] = 1;   // Ghost Trail: drawn only on its owner's screen
    b.py.push(j === undefined ? groundY(w, b, x, z, b.h) : j > 0 ? 0 : rampY(w, x, z));      // (0 while flying: the jump height covers it)
    b.pj.push(j === undefined ? jumpY(b) : j);                 // the light wall follows the bike up ramps and jumps
    if (b.n > 1) addSeg(w, b, b.n - 1);
    if (b.n - b.tail > C.TRAIL_MAXPTS) b.tail++;
  }
  // Advance the world clock by dt seconds and drop wall segments older than TRAIL_LIFE.
  // (Each machine stamps points when it receives them, so all copies expire within ~0.1 s of each other.)
  // Somebody is out: nobody has to ride round his trail for long, it burns away within C.GONE seconds.
  function advance(w, dt) {
    w.time += dt;
    const cutoff = w.time - C.TRAIL_LIFE;
    for (const b of w.bikes) { const c = b.trailLife ? w.time - b.trailLife : cutoff; while (b.tail < b.n - 1 && b.pt[b.tail + 1] <= c) b.tail++; if (b.alive) b.outT = undefined; else if (b.outT === undefined) { b.outT = w.time; b.outFrom = b.tail; } else if (b.tail < b.n - 1) b.tail = Math.min(b.n - 1, Math.max(b.tail, Math.ceil(b.outFrom + (b.n - 1 - b.outFrom) * (w.time - b.outT) / C.GONE))); }      // (trailLife, pace, grip: Survival's upgrades)
    if (w.decoys) for (const d of w.decoys) if (d) while (d.tail < d.n - 1 && d.pt[d.tail + 1] <= cutoff) d.tail++;
    if (w.walls) for (const d of w.walls) if (d && d.alive && w.time - d.born >= PW.WALL.LIFE) { d.alive = false; d.tail = d.n; }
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
  // and their light wall WAL + their id
  const DEC = 64, WAL = 128;
  function trailOf(w, idx) { return idx >= WAL ? (w.walls ? w.walls[idx - WAL] : null) : idx >= DEC ? (w.decoys ? w.decoys[idx - DEC] : null) : w.bikes[idx]; }
  const ownerOf = o => (o.decoyOf !== undefined ? o.decoyOf : o.id);
  function segOwner(w, self, ref) {
    const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
    if (!o || g - 1 < o.tail || g >= o.n) return null;
    const harmless = self && self.bounceT > 0; if (self && self.sham) self = self.sham;      // (played ahead: his own trail is the real rider's)
    if (self && (o.decoyOf === self.id || self.decoyOf === o.id || (self.decoyOf !== undefined && self.decoyOf === o.decoyOf))) return null;   // you, your own decoy and your own light wall never hurt each other
    if (self && mates(self, o)) return null;                       // teams: your side's trails, your own too
    if (o.cut && o.cut[g]) return null;                            // erased by a Trail Cutter
    if (o === self && g > o.n - 1 - C.SELF_SKIP) return null;
    if (o === self && harmless) return null;                      // just bounced off a wall: your own trail is harmless
    if (o.pj[g - 1] > C.AIR_CLEAR && o.pj[g] > C.AIR_CLEAR) return null;   // laid high in a jump: you ride under it
    return o;
  }
  // What kind of trail it was, for the ones who want to know why: 'wall' (a light wall), 'decoy', 'ghost' (laid invisibly), 'own', or undefined
  const kindOf = (o, g, self) => (o.wall ? 'wall' : o.decoyOf !== undefined ? 'decoy' : o === self || (self && o === self.sham) ? 'own' : o.hid && o.hid[g] ? 'ghost' : undefined);
  // First trail hit along p->q (t in 0..1) or -1. w.hitBy = id of the bike whose trail was hit, w.hitKind: see kindOf.
  // ok(o, g, t) (optional): return false to ignore that crossing (the server uses it to skip trail
  // pieces that were laid only after the rider had already passed that spot).
  function sweep(w, self, px, pz, qx, qz, ok) {
    w.stamp++;
    let best = 2; w.hitBy = -1; w.hitKind = undefined;
    for (let cx = cl(w, Math.min(px, qx)); cx <= cl(w, Math.max(px, qx)); cx++)
      for (let cz = cl(w, Math.min(pz, qz)); cz <= cl(w, Math.max(pz, qz)); cz++) {
        const ci = cz * w.GN + cx; if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = segOwner(w, self, ref); if (!o) continue;
          const g = ref % 1e7;
          const t = segT(px, pz, qx, qz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]);
          if (t >= 0 && t < best && (!ok || ok(o, g, t))) { best = t; w.hitBy = ownerOf(o); w.hitKind = kindOf(o, g, self); }
        }
      }
    return best <= 1 ? best : -1;
  }
  // The newest bit of a trail, between its last point and the bike that lays it (up to 0.8 m). It is drawn, so it has to be solid.
  // (w.far: this machine only knows the others from the network: there js/remote.js has their newest bit.)
  function freshHit(w, self, px, pz, qx, qz) {
    let best = 2; w.hitBy = -1; w.hitKind = undefined; if (w.far) return -1;
    for (const o of w.bikes) {
      if (o === self || mates(o, self) || !o.alive || o.n < 1 || (o.fx.jump > 0 && jumpY(o) > C.AIR_CLEAR)) continue;
      const x1 = o.px[o.n - 1], z1 = o.pz[o.n - 1], x2 = o.x - Math.cos(o.h) * C.TAIL, z2 = o.z + Math.sin(o.h) * C.TAIL;
      if (Math.abs(x1 - px) > 6 || Math.abs(z1 - pz) > 6 || Math.hypot(x2 - x1, z2 - z1) > 2) continue;
      const t = segT(px, pz, qx, qz, x1, z1, x2, z2); if (t >= 0 && t < best) { best = t; w.hitBy = o.id; w.hitKind = o.fx.stealth > 0 ? 'ghost' : undefined; }
    }
    return best <= 1 ? best : -1;
  }
  // Where a line enters a box, in the box's own frame (ex, ez: half its size): 0 to `far`, or Infinity. (No lists made: computer riders ask
  // this hundreds of times a tick)
  function slab(lx, vx, ex, lz, vz, ez, far) {
    let t0 = 0, t1 = far;
    if (Math.abs(vx) < 1e-9) { if (Math.abs(lx) > ex) return Infinity; }
    else { let a = (-ex - lx) / vx, b = (ex - lx) / vx; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return Infinity; }
    if (Math.abs(vz) < 1e-9) { if (Math.abs(lz) > ez) return Infinity; }
    else { let a = (-ez - lz) / vz, b = (ez - lz) / vz; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return Infinity; }
    return t0;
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
      best = Math.min(best, slab(lx, vx, o.hl + 1.2, lz, vz, o.hw + 1.2, best));
    }
    for (const p of w.layout.pillars) {                // pillars (circles, with a little room)
      const qx = p.x - ox, qz = p.z - oz, along = qx * dx + qz * dz;
      if (along <= 0 || along - p.r > best) continue;
      const side = Math.abs(qx * dz - qz * dx), R = p.r + 1.4;
      if (side < R) best = Math.min(best, Math.max(0, along - Math.sqrt(R * R - side * side)));
    }
    for (const r of w.layout.ramps) for (const e of wedges(r)) {   // ramps: solid unless you ride up from the low end
      const P = e.p, px = ox - e.x, pz = oz - e.z;
      const lx = px * e.ux + pz * e.uz, lz = -px * e.uz + pz * e.ux, vx = dx * e.ux + dz * e.uz, vz = -dx * e.uz + dz * e.ux;
      if (Math.abs(lx) < P.LEN / 2 && Math.abs(lz) < P.WID / 2) continue;          // already on it
      if (lx <= -P.LEN / 2 && vx > 0.5) continue;                                  // coming up the low end: that's the way on
      best = Math.min(best, slab(lx, vx, P.LEN / 2 + 1.2, lz, vz, P.WID / 2 + 1.2, best));
    }
    for (const o of w.bikes) {
      if (o === self || !o.alive) continue;
      const rx = o.x - ox, rz = o.z - oz, along = rx * dx + rz * dz;
      if (along > 0 && along < best && Math.abs(rx * dz - rz * dx) < 2) best = along;
    }
    return Math.max(0, best);
  }

  // ---------------------------------------------------------------- round setup
  // seat (teams): his place in the start line of his team. The two lines stand face to face, far apart
  // (one next to the other, `n` in the line: the bigger the team, the closer)
  const lineAt = (k, n) => ((k % 2 ? -1 : 1) * Math.ceil(k / 2) + (n % 2 ? 0 : 0.5)) * (n <= 3 ? 55 : n === 4 ? 48 : n === 5 ? 44 : 38);
  function spawn(w, b, i, N, seat, n) {
    const a = Math.PI / 2 + (i / N) * Math.PI * 2, r = w.HALF * 0.48;
    b.x = Math.cos(a) * r; b.z = Math.sin(a) * r;
    b.h = -(a + Math.PI / 2) + 0.35;               // roughly tangential, angled slightly inward
    if (seat !== undefined) { const side = b.team ? -1 : 1; b.x = lineAt(seat, n) * side; b.z = w.HALF * 0.62 * side; b.h = Math.PI / 2 * side; }
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.px.length = b.pz.length = b.pd.length = b.pt.length = b.py.length = b.pj.length = 0; b.n = 0; b.tail = 0; b.odo = 0; b.cut = null; b.hid = null;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = b.nx = undefined; b.bounceT = b.flips = 0;
    pushPoint(w, b, b.x - Math.cos(b.h) * C.NOSE, b.z + Math.sin(b.h) * C.NOSE);
  }
  function place(w, b, x, z, h) {
    b.x = x; b.z = z; b.h = h; b.px0 = x; b.pz0 = z; b.h0 = h;
    b.speed = C.CRUISE; b.steer = 0; b.boost = 100; b.boosting = false; b.alive = true;
    b.aiSteer = 0; b.aiBoost = false;
    b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.snx = b.nx = undefined; b.bounceT = b.flips = 0; b.safe = 0; b.streak = b.streak || 0;
    pushPoint(w, b, x - Math.cos(h) * C.NOSE, z + Math.sin(h) * C.NOSE);
  }
  function startRound(w) {
    clearGrid(w); w.decoys = []; w.walls = []; w.shots = [];
    w.time = 0;
    const line = [0, 0];                           // (it follows from the roster alone: the same on every machine)
    const size = [0, 1].map(t => w.bikes.filter(b => b.team !== undefined && (b.team ? 1 : 0) === t).length);
    w.bikes.forEach((b, i) => { spawn(w, b, i, w.bikes.length, b.team === undefined ? undefined : line[b.team ? 1 : 0]++, size[b.team ? 1 : 0]); b.safe = PW.SAFE; b.outT = undefined; });      // (everybody starts with the spawn shield)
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
    if (b.cut && b.cut.length > g) b.cut.length = g;                 // cuts belonged to the points we just dropped
    if (b.hid && b.hid.length > g) b.hid.length = g;
    while (b.n < g) {                               // missing points: pad (they sit below the tail, never walls)
      const lx = b.n ? b.px[b.n - 1] : x, lz = b.n ? b.pz[b.n - 1] : z;
      b.px.push(lx); b.pz.push(lz); b.pd.push(b.odo); b.pt.push(w.time); b.py.push(0); b.pj.push(0); b.n++;
    }
    b.tail = g;
    place(w, b, x, z, h);
    b.safe = PW.SAFE;                               // spawn shield: can't be hurt for a moment
  }
  // Rebuild the collision grid from live walls only (long timer matches would otherwise pile up old entries).
  function compact(w) {
    clearGrid(w);
    for (const b of w.bikes) for (let g = Math.max(1, b.tail + 1); g < b.n; g++) addSeg(w, b, g);
    for (const l of [w.decoys, w.walls]) if (l) for (const d of l) if (d && d.alive) for (let g = Math.max(1, d.tail + 1); g < d.n; g++) addSeg(w, d, g);
  }

  // ---------------------------------------------------------------- AI
  // Teams start face to face: how bad it is to go on along heading a with the riders coming towards him (0: nobody is in the way)
  function crowd(w, b, a) {
    let bad = 0; const vx = Math.cos(a) * b.speed, vz = -Math.sin(a) * b.speed;
    for (const o of w.bikes) {
      if (o === b || !o.alive || (passing(o) && !mates(o, b))) continue;
      const px = o.x - b.x, pz = o.z - b.z; if (px * px + pz * pz > 22500) continue;
      const rx = Math.cos(o.h) * o.speed - vx, rz = -Math.sin(o.h) * o.speed - vz, v2 = rx * rx + rz * rz, t = v2 > 1 ? -(px * rx + pz * rz) / v2 : -1;
      if (t <= 0 || t > 1.6) continue;
      const d = Math.hypot(px + rx * t, pz + rz * t), R = mates(o, b) ? 4 : 7;
      if (d < R) bad += (1 - d / R) * (1.9 - t);
    }
    return bad;
  }
  function aiThink(w, b, target) {
    const look = w.dim ? 42 : 90, team = b.team !== undefined, chaos = b.chaos + (team && !w.endless ? Math.max(0, w.time - 50) * 0.7 : 0), goal = w.goal ? w.goal(w, b) : null;      // (teams: they get reckless after a while, so a round comes to its end. endless: riders come back, there is no round to end; goal: a place to be, js/heist.js)
    const front = ray(w, b, b.x, b.z, b.h, look);
    const offs = [-1.25, -0.7, -0.32, -0.12, 0, 0.12, 0.32, 0.7, 1.25];
    let bestScore = -1e9, bestOff = 0;
    // teams: a power lying near is worth a ride, if no mate is closer to it (w.spots: the arena's power spots, if this machine has them)
    let gift = null, gd = 150;
    if (team && !b.pw && w.spots) for (const s of w.spots) {
      const d = s.active ? Math.hypot(s.x - b.x, s.z - b.z) : 1e9; if (d >= gd) continue;
      if (!w.bikes.some(m => m !== b && m.alive && mates(m, b) && !m.pw && Math.hypot(s.x - m.x, s.z - m.z) < d)) { gd = d; gift = s; }
    }
    for (const o of offs) {
      const d = ray(w, b, b.x, b.z, b.h + o, look);
      let score = d - Math.abs(o) * 5 + (Math.sign(o) === -Math.sign(b.aiSteer) ? 3 : 0) + Math.random() * chaos;
      const tx = b.x + Math.cos(b.h + o) * 20, tz = b.z - Math.sin(b.h + o) * 20;
      score -= Math.max(0, Math.max(Math.abs(tx), Math.abs(tz)) - (w.HALF - 40)) * 0.8;
      if (team) score -= crowd(w, b, b.h + o) * 60;
      if (goal) { const a = Math.atan2(-(goal.z - b.z), goal.x - b.x) - (b.h + o); score += goal.w * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / 1.3); }
      if (gift) { const a = Math.atan2(-(gift.z - b.z), gift.x - b.x) - (b.h + o); score += 26 * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / 0.6); }
      if (target && target.alive && target !== b && d > 25 && !(goal && goal.w > 25)) {           // try to cut in front of the target
        let cx = target.x + Math.cos(target.h) * 18, cz = target.z - Math.sin(target.h) * 18;
        // teams: coming from far away he rides towards them; if they come towards him he aims beside them, to turn in behind
        const facing = team && Math.cos(target.h - b.h) < -0.5, D = Math.hypot(cx - b.x, cz - b.z);
        if (facing) { const s = (b.id >> 1) % 2 ? 1 : -1; cx = target.x + Math.sin(target.h) * 16 * s; cz = target.z + Math.cos(target.h) * 16 * s; }
        if (D < 70 || team) {
          let diff = Math.atan2(-(cz - b.z), cx - b.x) - (b.h + o);
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          score += (team ? 8 + b.aggro * 14 : b.aggro * 18) * Math.max(0, 1 - Math.abs(diff) / (D < 70 ? 0.5 : 0.9));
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
  // Teams: whom a computer rider goes for. The nearest enemy, rather one that no mate is after already, and not a new one every moment.
  function foeOf(w, b) {
    let best = null, bs = 1e9;
    for (const o of w.bikes) {
      if (o === b || !o.alive || mates(o, b)) continue;
      let s = Math.hypot(o.x - b.x, o.z - b.z) * (b.foe === o.id ? 0.7 : 1);
      for (const m of w.bikes) if (m !== b && m.alive && m.foe === o.id && mates(m, b)) s += 45;
      if (s < bs) { bs = s; best = o; }
    }
    b.foe = best ? best.id : -1; return best;
  }
  // Input for an AI bike this tick (thinks every 4 ticks). w.think: another way to think (the dragon fight, js/dragon.js)
  function aiInput(w, b, target) {
    if (b.team !== undefined && b.aiTimer <= 1 && !w.think) target = foeOf(w, b);
    if (--b.aiTimer <= 0) { (w.think || aiThink)(w, b, target); b.aiTimer = 4; }
    // now and then he shows off, and only when there is time for it
    const flip = b.fx.jump > FLIP.T + 0.16 && !(b.fx.flip > 0) && !b.isFall && Math.random() < 0.02 ? 1 + Math.floor(Math.random() * 4) : 0;
    return { steer: b.aiSteer, accel: !b.aiBrake, brake: !!b.aiBrake, boost: false, flip };
  }

  // ---------------------------------------------------------------- one physics step
  // input: { steer: -1..1 (right = +1), accel, brake, boost, flip: start one (FLIP.BACK ...), if he flies }
  // Returns null, or { x, z, by, how } where the bike crashed (by = id of the bike whose trail it hit, -1 = a block; how: see kindOf).
  // The arena edge never kills: wallBounce turns the bike off it.
  function step(w, b, input) {
    b.px0 = b.x; b.pz0 = b.z; b.h0 = b.h;
    if (!b.alive) return null;
    const T = C.TICK;
    fxTick(b, T);
    const air = b.fx.jump > 0;                          // touched down from a ramp jump: a short burst of speed
    if (b.inAir && !air) { if (b.jumpVy) b.fx.near = Math.max(b.fx.near || 0, LAND_BOOST); b.landings = (b.landings || 0) + 1; b.jumpVy = 0; }
    if (b.inAir && !air && (b.fx.flip > 0 || b.flips)) {      // down again: was it done in time?
      const late = b.fx.flip > FLIP.EASE; if (b.fx.flip > 0 && !late) b.flips = (b.flips || 0) + 1;
      b.fx.flip = 0; const n = b.flips || 0; b.flips = 0;
      if (late && !passing(b) && !b.sham) { b.alive = false; return { x: b.x, z: b.z, by: -1, how: 'flip' }; }      // (invincible riders and the stand-ins of js/remote.js get away with it)
      if (!late && n) { b.fx.near = Math.max(b.fx.near || 0, FLIP.BOOST[Math.min(n, FLIP.BOOST.length - 1)]); b.tricks = n; b.trickN = (b.trickN || 0) + 1; }
    }
    if (air) {
      if (b.fx.flip > 0) { b.fx.flip -= T; if (b.fx.flip <= 0) { b.fx.flip = 0; b.flips = (b.flips || 0) + 1; } }
      if (input.flip && !(b.fx.flip > 0) && !b.isFall && b.fx.jump > FLIP.MIN) { b.fx.flip = FLIP.T; b.flipKind = input.flip; b.flipN = (b.flipN || 0) + 1; }
    }
    b.inAir = air;
    const fast = b.fx.speed > 0 || b.fx.pad > 0;         // Speed power or a boost strip
    b.steer += (input.steer - b.steer) * Math.min(1, T * 9);
    b.boosting = fast;                                  // no boost key any more: only the speed power
    const near = !fast && !input.brake && b.fx.near > 0;      // close-call burst
    const cold = b.fx.ice > 0;                           // an ice wave got him (Freeze)
    const slow = (b.load ? 0.93 : 1) * (b.pace || 1);                      // Core Heist: he carries a core (js/heist.js RULES.LOAD)
    const target = slow * (cold ? PW.ICE.SPEED : fast ? PW.SUPER : input.brake ? C.MINS : near ? NEAR.SPEED : input.accel ? C.MAXS : C.CRUISE);
    const up = (fast ? C.ACC * 2.2 : near ? C.ACC * 1.8 : C.ACC) * T, down = (cold ? 60 : input.brake ? C.DEC * 2 : C.DEC) * T;
    b.speed += Math.max(-down, Math.min(up, target - b.speed));
    const k = Math.max(0, Math.min(1, (b.speed - C.MINS) / (PW.SUPER - C.MINS)));
    b.h -= b.steer * (2.8 - 1.0 * k) * (cold ? PW.ICE.TURN : 1) * (b.grip || 1) * T;             // tighter turns at low speed
    if (!passing(b)) magnetPull(w, b, T);

    // The nose's way this tick starts where it ended the last one. (Not where it would be with the new heading: a turn swings
    // it sideways, and that crack let riders slip through a trail at a flat angle, up to 9 times out of 100.)
    const fx = Math.cos(b.h), fz = -Math.sin(b.h);
    let ax = b.x + fx * C.NOSE, az = b.z + fz * C.NOSE;
    if (b.nx !== undefined && Math.hypot(b.nx - ax, b.nz - az) < 0.6) { ax = b.nx; az = b.nz; }
    b.x += fx * b.speed * T; b.z += fz * b.speed * T;
    const bx = b.x + fx * C.NOSE, bz = b.z + fz * C.NOSE;
    b.ax = ax; b.az = az; b.nx = undefined;                    // (set again at the end: not after a bounce or a portal)

    if (hitBlock(w, bx, bz, 0.3)) { b.alive = false; return { x: bx, z: bz, by: -1 }; }
    if (Math.abs(bx) > w.HALF - 1 || Math.abs(bz) > w.HALF - 1) { wallBounce(w, b, bx, bz); return null; }   // the edge barrier: bounce, never crash
    if (jumpY(b) < STRUCT.PILLAR_H) { const p = pillarAt(w, bx, bz, 0); if (p) { pillarBounce(b, p); return null; } }   // a pillar: bounce
    { const bh = boxHit(w, ax, az, bx, bz, jumpY(b)); if (bh) { boxBounce(b, bh); return null; } }                    // a gate platform: bounce
    if (!(b.warpT > 0) && b.fx.jump > 0) {                 // only a jump reaches the rings
      const g = gateCross(w, ax, az, bx, bz, jumpY(b));
      if (g) {                                                // through a warp gate: out of its partner
        warp(w, b, g);
        const gx = Math.cos(b.h), gz = -Math.sin(b.h);
        pushPoint(w, b, b.x - gx * C.TAIL, b.z - gz * C.TAIL);  // the trail starts again here (the jump is never a wall)
        return null;
      }
    }
    rampDrop(w, b, b.px0, b.pz0, b.x, b.z);
    landOnRamp(w, b, b.x, b.z);
    if (b.fx.jump <= 0) { const f = rampFace(w, ax, az, bx, bz); if (f) { rampBounce(b, f); return null; } }   // a ramp's lip / tall side
    if (b.fx.jump <= 0) {
      const rp = onRampUp(w, b.x, b.z, b.h);
      if (rp) {
        launch(b, rp);
        if (rp.single) { b.h = Math.atan2(-upWedge.uz, upWedge.ux); b.steer = 0; }   // a gate ramp's rails line you up with the ring
      }
    }
    if (b.fx.jump <= 0 && padAt(w, b.x, b.z, b.h)) { if (!(b.fx.pad > 0.2)) b.pads = (b.pads || 0) + 1; b.fx.pad = STRUCT.PAD_T; }   // boost strip
    // Trail fights: riding THROUGH a trail on the ground (Invincible, spawn shield) burns a hole in it, so
    // the newer trail wins where two cross. b.xcuts collects the spots (the game sends them on).
    if (!(b.fx.jump > 0) && (b.fx.ghost > 0 || b.safe > 0) && !b.sham) {
      const tc = sweep(w, b, ax, az, bx, bz);
      if (tc >= 0) { const hx = ax + (bx - ax) * tc, hz = az + (bz - az) * tc; const res = holeAt(w, hx, hz, b); if (res) { (b.xcuts || (b.xcuts = [])).push(hx, hz); (b.xres || (b.xres = [])).push(res); } }
    }
    let t = -1, by = -1;                                         // jumping / invincible: trails can't stop you
    if (!passing(b)) { t = sweep(w, b, ax, az, bx, bz); by = w.hitBy; if (t < 0) { t = freshHit(w, b, ax, az, bx, bz); by = w.hitBy; } }
    if (t >= 0) { b.alive = false; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, by, how: w.hitKind }; }
    b.nx = bx; b.nz = bz;

    const rx = b.x - fx * C.TAIL, rz = b.z - fz * C.TAIL;
    if (Math.hypot(rx - b.px[b.n - 1], rz - b.pz[b.n - 1]) >= C.PT_SPACING) pushPoint(w, b, rx, rz);
    return null;
  }

  // ---------------------------------------------------------------- Trail Cutter / Magnet
  // Erase every trail piece in a box in front of a bike at (x,z) heading h (any rider's trail, yours too; by: who cuts. In teams his
  // own side's trails stay).
  // Returns { id: [firstSeg, lastSeg] } for the trails it cut, or null. Only pieces that exist right now:
  // trails laid through the gap later are solid again.
  function cutTrails(w, x, z, h, by) {
    const fx = Math.cos(h), fz = -Math.sin(h), { LEN, HALFW, BACK } = PW.CUT;
    const inBox = (px, pz) => { const dx = px - x, dz = pz - z, a = dx * fx + dz * fz; return a > -BACK && a < LEN && Math.abs(-dx * fz + dz * fx) < HALFW; };
    const mx = x + fx * LEN / 2, mz = z + fz * LEN / 2, R = LEN / 2 + HALFW + 1;
    let out = null;
    for (let cx = cl(w, mx - R); cx <= cl(w, mx + R); cx++)
      for (let cz = cl(w, mz - R); cz <= cl(w, mz + R); cz++)
        for (const ref of w.cells[cz * w.GN + cx]) {
          const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
          if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g]) || (by && mates(by, o))) continue;
          const x1 = o.px[g - 1], z1 = o.pz[g - 1], x2 = o.px[g], z2 = o.pz[g];
          if (!inBox(x1, z1) && !inBox(x2, z2) && !inBox((x1 + x2) / 2, (z1 + z2) / 2)) continue;
          (o.cut || (o.cut = []))[g] = 1;
          out = out || {}; const r = out[o.id] || (out[o.id] = [g, g]); r[0] = Math.min(r[0], g); r[1] = Math.max(r[1], g);
        }
    return out;
  }
  // Burn a hole HOLE_R metres around (x,z) in every trail there (not by's own newest pieces).
  // Returns { id: [firstSeg, lastSeg] } like cutTrails, or null.
  const HOLE_R = 2.6;
  function holeAt(w, x, z, by, r) {
    let out = null;
    const HR = r || HOLE_R;
    for (let cx = cl(w, x - HR - 1); cx <= cl(w, x + HR + 1); cx++)
      for (let cz = cl(w, z - HR - 1); cz <= cl(w, z + HR + 1); cz++)
        for (const ref of w.cells[cz * w.GN + cx]) {
          const o = trailOf(w, (ref / 1e7) | 0), g = ref % 1e7;
          if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g])) continue;
          if (by && (mates(by, o) || (o === by && g > o.n - 1 - 12))) continue;
          if (segDist(x, z, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]) > HR) continue;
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
      if (o === b || o === b.sham || mates(o, b.sham || b) || !o.alive || !(o.fx && o.fx.magnet > 0)) continue;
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
    const d = { id: DEC + b.id, decoyOf: b.id, team: b.team, alive: true, x, z, h, x0: x, z0: z, hp: h, t: 0, steer: 0,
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

  // ---------------------------------------------------------------- Light Wall / Freeze
  // The wall stands across the way b was going, right behind him. Each arm ends at the fence or at a gate platform. x, z, h: where he
  // was (they travel in the 'use' / 'used' messages: the same wall on every machine). stampT: when (the server's clock, ms)
  function startWall(w, b, x, z, h, stampT) {
    const W = PW.WALL, sx = Math.sin(h), sz = Math.cos(h), cx = x - Math.cos(h) * C.TAIL, cz = z + Math.sin(h) * C.TAIL, lim = w.HALF - 1.2;
    const arm = s => { let l = 0; while (l + W.STEP <= W.LEN) { const px = cx + sx * s * (l + W.STEP), pz = cz + sz * s * (l + W.STEP); if (Math.abs(px) > lim || Math.abs(pz) > lim || w.layout.boxes.some(o => inBlock(o, px, pz, 0.5))) break; l += W.STEP; } return l; };
    const L = arm(-1), R = arm(1), d = { id: WAL + b.id, decoyOf: b.id, wall: true, team: b.team, alive: true, x: cx, z: cz, h, L, R, born: w.time, px: [], pz: [], pd: [], pt: [], py: [], pj: [], n: 0, tail: 0, odo: 0, cut: null, lt: null, fx: {}, safe: 0 };
    (w.walls || (w.walls = []))[b.id] = d;
    for (let q = -L; q <= R; q += W.STEP) {
      const px = cx + sx * q, pz = cz + sz * q; d.px.push(px); d.pz.push(pz); d.pd.push(q); d.pt.push(w.time + 60); d.py.push(rampY(w, px, pz)); d.pj.push(0); d.n++; if (stampT !== undefined) (d.lt || (d.lt = []))[d.n - 1] = stampT;
      if (d.n > 1) addSeg(w, d, d.n - 1);
    }
    return d;
  }
  // whom an ice wave of b from (x, z) reaches: the ids. chill: what it does to a rider
  function iceHits(w, b, x, z) { return w.bikes.filter(o => o !== b && o.alive && !mates(o, b) && !passing(o) && Math.hypot(o.x - x, o.z - z) < PW.ICE.R).map(o => o.id); }
  function chill(b) { if (b && b.alive) { b.fx.ice = PW.ICE.T; b.fx.speed = 0; b.fx.near = 0; } }
  // A computer rider with a power that isn't a weapon: use it now? (Most of them at once; these two when somebody is there for it)
  function aiPower(w, b, dt) {
    if (b.pw === 'blink') { if (b.fx.jump > 0) return false; b.holdT = (b.holdT || 0) + dt; const a = ray(w, b, b.x, b.z, b.h, 40); return (a < 15 || b.holdT > 12) && blinkTo(w, b, b.x, b.z, b.h) > a; }      // (something right in front of him: through it)
    if (b.pw !== 'freeze' && b.pw !== 'wall') return true; b.holdT = (b.holdT || 0) + dt; if (b.holdT > 13) return true;
    for (const o of w.bikes) {
      if (o === b || !o.alive || mates(o, b) || passing(o)) continue; const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz); if (d > 34) continue;
      if (b.pw === 'freeze') return b.holdT > 0.4; const a = Math.abs(angD(Math.atan2(-dz, dx), b.h));
      if (d > 4 && d < 28 && a > 1.9 && Math.cos(o.h - b.h) > 0.3) return true;      // somebody on his heels
    }
    return false;
  }

  // ---------------------------------------------------------------- power-ups
  function fxTick(b, dt) { const f = b.fx; if (f.speed > 0) f.speed -= dt; if (f.near > 0) f.near -= dt; if (f.cutter > 0) f.cutter -= dt; if (f.decoy > 0) f.decoy -= dt; if (f.magnet > 0) f.magnet -= dt; if (f.stealth > 0) f.stealth -= dt; if (f.freeze > 0) f.freeze -= dt; if (f.comet > 0) f.comet -= dt; if (f.tesla > 0) f.tesla -= dt; if (f.wall > 0) f.wall -= dt; if (f.blink > 0) f.blink -= dt; if (f.ice > 0) f.ice -= dt; if (f.jump > 0) f.jump -= dt; if (f.ghost > 0) f.ghost -= dt; if (f.pad > 0) f.pad -= dt; if (b.warpT > 0) b.warpT -= dt; if (b.safe > 0) b.safe -= dt; if (b.bounceT > 0) b.bounceT -= dt; if (b.wcd > 0) b.wcd -= dt; }
  // true while a bike can't be stopped by trails or other bikes (jumping, invincible, spawn shield)
  function passing(b) { return b.fx.jump > 0 || b.fx.ghost > 0 || b.safe > 0 || b.fx.blink > 0; }
  // height of a jumping bike (for drawing)
  // (a ramp jump starts at the lip height, jumpBase, and comes down to the ground)
  function jumpY(b) {
    if (b.fx.jump <= 0) return 0;
    if (b.jumpVy) { const t = (b.jumpDur || 0) - b.fx.jump; return Math.max(0, b.jumpBase + b.jumpVy * t - JUMP_G * t * t / 2); }   // ramp: a real arc
    const d = b.jumpDur || PW.DUR.jump, p = Math.max(0, 1 - b.fx.jump / d);
    if (b.isFall) return b.jumpBase * (1 - p * p);                      // off a ramp's side: falling
    return (b.jumpH || PW.JUMP_H) * Math.sin(Math.PI * p) + (b.jumpBase || 0) * (1 - p);
  }
  // how far round he is (0 .. 2 pi) in the flip he is doing, 0 when he is not; which way: b.flipKind
  function flipTurn(b) { if (!(b.fx.flip > 0)) return 0; const p = 1 - b.fx.flip / FLIP.T; return Math.PI * 2 * (p * 0.55 + p * p * (3 - 2 * p) * 0.45); }
  // which way the nose points in flight (up +): along the arc, level again just before the ground
  function flightPitch(b) {
    if (!(b.fx.jump > 0)) return 0; const t = (b.jumpDur || PW.DUR.jump) - b.fx.jump, flat = Math.min(1, b.fx.jump / 0.22);
    const vy = b.jumpVy ? b.jumpVy - JUMP_G * t : b.isFall ? 0 : (b.jumpH || PW.JUMP_H) * Math.PI / (b.jumpDur || PW.DUR.jump) * Math.cos(Math.PI * t / (b.jumpDur || PW.DUR.jump));
    return Math.max(-0.3, Math.min(0.42, Math.atan2(vy, Math.max(20, b.speed)))) * flat;
  }
  // power spots down the middle, spaced with the arena size. more: one more on each side (the dragon fight)
  function powerSpots(half, more) { const d = Math.round((half || C.HALF) * 0.42); return [[0, -d], [0, 0], [0, d], ...(more ? [[-d, 0], [d, 0]] : [])]; }   // the middle one sits in the gap between the ramp lips
  const between = ([a, b]) => a + Math.random() * (b - a);
  // was: the spots of the round before: this one starts with other things, and the wait for the next rocket goes on
  // list: other powers than usual, in the order they come, and five spots (the dragon fight, js/dragon.js)
  function createPowers(half, was, list) {
    const L = list || PW.CYCLE, turn = was ? (was.turn || 0) + 1 : 0, spots = powerSpots(half, !!list).map(([x, z], k) => { const ci = (k * 5 + turn * 7) % L.length; return { x, z, ci, type: L[ci], active: true, timer: 0 }; });
    spots.list = L; spots.turn = turn; spots.rocketIn = was && was.rocketIn !== undefined ? was.rocketIn : between(PW.ROCKET.FIRST); return spots;
  }
  const backIn = spots => (spots.list && spots.list.back) || PW.RESPAWN;      // so long until a spot has something again (s)
  // Count down empty spots; returns the indexes that just came back (with the next power type).
  function powerTick(spots, dt) {
    const back = []; spots.rocketIn -= dt;
    spots.forEach((s, k) => {
      if (s.active) return;
      s.timer -= dt;
      if (s.timer > 0) return;
      const L = spots.list || PW.CYCLE; let n = 0; do { s.ci = ((s.ci || 0) + 1) % L.length; s.type = L[s.ci]; } while (spots.only && !spots.only.includes(s.type) && ++n < L.length);      // (only: nothing else right now)
      if (spots.rocketIn <= 0 && L === PW.CYCLE && !spots.some(o => o.active && o.type === 'rocket')) { s.type = 'rocket'; spots.rocketIn = between(PW.ROCKET.NEXT); }
      s.active = true; back.push(k);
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
      if (Math.hypot(x0 + dx * t - s.x, z0 + dz * t - s.z) < PW.RADIUS + PW.REACH) {
        s.active = false; s.timer = backIn(spots); givePower(b, s.type); return k;
      }
    }
    return -1;
  }
  // Fire the held power. Returns its type or null.
  function givePower(b, type) { b.pw = type; b.pwUses = WPN[type] ? WPN[type].USES : 1; b.holdT = 0; b.lockOn = -1; b.lockT = 0; }
  // the comet of the dragon fight: as fast as with Speed, and nothing can hurt him
  function burnOn(b) { b.fx.comet = b.fx.speed = PW.DUR.comet; b.fx.ghost = PW.DUR.comet + PW.COMET_MORE; b.ramAt = 0; }
  function usePower(b, w) {
    if (!b.alive || !b.pw || b.safe > 0) return null;     // no powers during the spawn shield
    if (WPN[b.pw] && b.wcd > 0) return null;               // a weapon between shots
    const t = b.pw; if ((t === 'comet' || t === 'tesla') && b.fx[t] > 0.25) return null;      // (he has it twice, see js/dragon.js RING: one after the other)
    b.pwUses = (b.pwUses || 1) - 1;
    if (b.pwUses <= 0) b.pw = null;                        // sticky mines come in twos, everything else is one use
    if (WPN[t]) { b.wcd = WPN[t].CD; return t; }           // a weapon: the caller fires the shot (fireWeapon)
    if (t === 'jump') {
      // already in the air (a ramp jump): carry on from the current height instead of dropping down
      const y0 = jumpY(b), left = b.fx.jump > 0 ? b.fx.jump : 0, d = Math.max(PW.DUR.jump, left);
      b.fx.jump = d; b.jumpDur = d; b.jumpH = PW.JUMP_H; b.jumpBase = y0; b.jumpVy = 0; b.isFall = false;
    } else if (t === 'comet') burnOn(b); else if (PW.DUR[t]) b.fx[t] = PW.DUR[t];
    return t;
  }

  // ---------------------------------------------------------------- Blink
  // is there room for a bike at (x,z): no ramp, no portal, no block?
  function roomAt(w, x, z) {
    if (hitBlock(w, x, z, 3)) return false; const L = w.layout;
    for (const r of L.ramps) for (const e of wedges(r)) { const P = e.p, px = x - e.x, pz = z - e.z; if (Math.abs(px * e.ux + pz * e.uz) < P.LEN / 2 + 3 && Math.abs(pz * e.ux - px * e.uz) < P.WID / 2 + 3) return false; }
    for (const p of L.pillars || []) if (Math.hypot(x - p.x, z - p.z) < p.r + 3) return false;
    for (const e of L.gates || []) if (Math.hypot(x - e.x, z - e.z) < STRUCT.GATE_R + 9) return false;
    return true;
  }
  // how far he blinks from (x,z) along h (metres), 0: there is no room
  function blinkTo(w, b, x, z, h) {
    const B = PW.BLINK, fx = Math.cos(h), fz = -Math.sin(h), E = w.HALF - 9; let best = 0, bs = 1e9;
    for (let d = B.MIN; d <= B.MAX; d += 2) {
      const X = x + fx * d, Z = z + fz * d; if (Math.abs(X) > E || Math.abs(Z) > E || !roomAt(w, X, Z)) continue;
      const free = ray(w, b, X - fx * C.TAIL, Z - fz * C.TAIL, h, B.ROOM + C.TAIL) - C.TAIL, s = Math.abs(d - B.LEN) + (free < B.ROOM ? (B.ROOM - free) * 2.5 + 6 : 0);
      if (s < bs) { bs = s; best = d; }
    }
    return best;
  }
  // lay: his trail is laid on this machine (a rider's own page, or whoever moves a computer rider): it ends here and begins again over there
  function doBlink(w, b, x, z, h, d, lay) {
    const fx = Math.cos(h), fz = -Math.sin(h), tx = x - fx * C.TAIL, tz = z - fz * C.TAIL;
    if (lay && b.n && Math.hypot(tx - b.px[b.n - 1], tz - b.pz[b.n - 1]) > 0.3) pushPoint(w, b, tx, tz);
    b.x = b.px0 = x + fx * d; b.z = b.pz0 = z + fz * d; b.h = b.h0 = h; b.nx = undefined; b.fx.blink = PW.DUR.blink; b.blinks = (b.blinks || 0) + 1;
    if (lay) pushPoint(w, b, b.x - fx * C.TAIL, b.z - fz * C.TAIL);
  }

  // ---------------------------------------------------------------- weapons
  // Two weapons (they come up in the power spots like the other powers):
  //   rocket: hold a rider in your sights for LOCK_T s to lock on, then fire. It pops up, chases them above
  //           the trails and dives in for the kill. It turns slower than a bike, so a sharp turn at the
  //           right moment makes it overshoot (it loops round and comes back until LIFE runs out). Jump,
  //           Invincible, or a trail in its way during the dive can save you.
  //   mine  : two sticky mines thrown up and back in a real arc (gravity, your speed carries them). A mine
  //           sticks to the first thing it touches: the floor, a ramp, the fence... or a rider, and then it
  //           goes off STUCK s later. On the ground it arms after ARM s and blows up FUSE s after anyone
  //           comes within TRIG m (you too). BLAST: everyone that close is knocked out.
  // Blasts burn a hole of HOLE m in every trail near them. Invincible and the spawn shield protect you.
  //   cannon, swarm, gatling, spear, blade, hole, chain, laser: only in the dragon fight. There all weapons aim and fly by rules of their own (js/dragon.js), just USES and CD are from here
  const WPN = {
    rocket: { USES: 1, CD: 0.3, SPEED: 86, ACC: 70, TURN: 2.6, LIFE: 7, CRUISE: 3.4, POP: 5.5, DIVE: 26, HIT: 2.3, BLAST: 5.5, HOLE: 5,
              LOCK_T: 0.7, LOCK_R: 200, LOCK_CONE: 0.5, SEEK_CONE: 0.9, SEEK_R: 170, BOOST: 0.4 },
    mine:   { USES: 2, CD: 0.5, BACK: 14, UP: 8, ARM: 0.7, TRIG: 5, FUSE: 0.08, STUCK: 1.5, BLAST: 8, HOLE: 6, LIFE: 30, MAX: 3, R: 0.45 },
    cannon: { USES: 3, CD: 0.42 }, swarm: { USES: 1, CD: 0.5 }, gatling: { USES: 2, CD: 1.5 }, spear: { USES: 1, CD: 0.4 },
    blade: { USES: 3, CD: 0.55 }, hole: { USES: 1, CD: 0.5 }, chain: { USES: 1, CD: 0.5 }, laser: { USES: 1, CD: 0.5 },
  };
  const TRAIL_TOP = 1.6;                                  // shots lower than this hit trails
  const angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function bikeY(w, b) { return groundY(w, b, b.x, b.z, b.h) + jumpY(b); }
  function shielded(b) { return b.fx.ghost > 0 || b.safe > 0 || b.fx.blink > 0; }
  const simPos = (w, o) => ({ x: o.x, y: bikeY(w, o), z: o.z, h: o.h, s: o.speed });
  // The rider best in the sights from (x,z) looking along h (within cone radians and range metres), or -1.
  // pos(o) -> { x, y, z, h, s } (where each rider is on this machine)
  function lockTarget(w, self, x, z, h, cone, range, pos) {
    pos = pos || (o => simPos(w, o));
    let best = -1, bs = 1e9; const me = w.bikes[self];
    for (const o of w.bikes) {
      if (o.id === self || !o.alive || (me && mates(me, o))) continue;
      const p = pos(o), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > range || d < 3) continue;
      const a = Math.abs(angD(Math.atan2(-dz, dx), h));
      if (a > cone) continue;
      const sc = a * 140 + d;
      if (sc < bs) { bs = sc; best = o.id; }
    }
    return best;
  }
  // Fire weapon `type` for bike b. o = { x, z, h, s (speed), y (ground height), tgt (rocket), id (the
  // shot's id: the server's, so every machine uses the same) }. Returns the shot.
  function fireWeapon(w, b, type, o) {
    const P = WPN[type]; if (!P) return null;
    const shots = w.shots || (w.shots = []);
    const id = o.id !== undefined ? o.id : (w.shotSeq = (w.shotSeq || 0) + 1);
    const h = o.h, fx = Math.cos(h), fz = -Math.sin(h), y0 = o.y || 0, s = o.s || C.CRUISE;
    const sh = { id, type, own: b.id, age: 0, life: P.LIFE, dead: false, x: o.x, y: y0 + 1.2, z: o.z, h, s, vx: 0, vy: 0, vz: 0, tgt: -1, st: 'fly' };
    if (type === 'rocket') {
      sh.x += fx * 0.6; sh.z += fz * 0.6; sh.y = y0 + 1.7; sh.s = s * 0.7; sh.vy = P.POP * 2;
      sh.tgt = o.tgt >= 0 && w.bikes[o.tgt] && o.tgt !== b.id && !mates(b, w.bikes[o.tgt]) ? o.tgt : -1;
    } else {
      sh.x -= fx * 1.4; sh.z -= fz * 1.4; sh.y = y0 + 1.4;
      sh.vx = fx * (s - P.BACK); sh.vz = fz * (s - P.BACK); sh.vy = P.UP; sh.to = -1;
      const mine = shots.filter(q => q.type === 'mine' && q.own === b.id && !q.dead);
      if (mine.length >= P.MAX) mine[0].life = 0;                  // too many: the oldest one goes
    }
    shots.push(sh);
    return sh;
  }
  // What a shot moving (x0,y0,z0) -> (x,y,z) runs into: { f (0..1 along the move), why } or null.
  // Trails count only for shots low enough (trails: false to skip them).
  function shotObstacle(w, s, x0, y0, z0, x, y, z, trails) {
    const lim = w.HALF - 0.6;
    if (Math.abs(x) > lim || Math.abs(z) > lim) {
      const fx = Math.abs(x) > lim ? (lim - Math.abs(x0)) / Math.max(1e-6, Math.abs(x) - Math.abs(x0)) : 1;
      const fz = Math.abs(z) > lim ? (lim - Math.abs(z0)) / Math.max(1e-6, Math.abs(z) - Math.abs(z0)) : 1;
      return { f: Math.max(0, Math.min(1, fx, fz)), why: 'wall' };
    }
    if (y <= rampY(w, x, z) + 0.05) {                               // the floor or a ramp
      const g0 = y0 - rampY(w, x0, z0), g1 = y - rampY(w, x, z);
      return { f: g0 > 0 && g0 !== g1 ? Math.max(0, Math.min(1, g0 / (g0 - g1))) : 0, why: 'ground' };
    }
    if (boxHit(w, x0, z0, x, z, y)) return { f: 0.5, why: 'wall' };
    if (y < STRUCT.PILLAR_H && pillarAt(w, x, z, 0.3)) return { f: 0.5, why: 'wall' };
    if (hitBlock(w, x, z, 0.3)) return { f: 0.5, why: 'wall' };
    if (trails && Math.min(y0, y) < TRAIL_TOP) {
      // only a trail it crosses counts: one running (nearly) the same way as the shot is skimmed past, so
      // you can shoot the rider you're chasing along their own trail
      const mx = x - x0, mz = z - z0, M = Math.hypot(mx, mz) || 1, by = w.bikes[s.own];
      const t = sweep(w, null, x0, z0, x, z, (o, g) => {
        if (by && mates(by, o)) return false;                       // (teams: it flies through its own side's trails)
        const ex = o.px[g] - o.px[g - 1], ez = o.pz[g] - o.pz[g - 1];
        return Math.abs(ex * mz - ez * mx) / ((Math.hypot(ex, ez) || 1) * M) > 0.26;
      });
      if (t >= 0) return { f: t, why: 'trail', by: w.hitBy };
    }
    return null;
  }
  // distance from point (px,py,pz) to the segment a->b (3D)
  function segPt3(ax, ay, az, bx, by, bz, px, py, pz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz;
    const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L)) : 0;
    return { d: Math.hypot(ax + dx * t - px, ay + dy * t - py, az + dz * t - pz), t };
  }
  // Move every shot by dt. Returns events:
  //   { e: 'boom', id, type, own, x, y, z, why, kills: [rider ids], direct, holes }   (a shot went off)
  //   { e: 'stick', id, x, y, z, to }   a mine stuck (to = rider id, -1 = the floor / a wall)
  //   { e: 'arm', id } / { e: 'trig', id }   a mine armed / was set off
  //   { e: 'seek', id, tgt }   a rocket picked a new target      { e: 'gone', id }   fizzled out
  // opt.judge (default true): this machine decides hits (practice, the server). false: a rider's own PC
  //   online. Shots still fly and burst on walls / trails for the picture, but hit no one: they hold on
  //   to a rider they reach (latch) and wait for the server's verdict; mines never go off by themselves.
  // opt.pos(o): where rider o is on this machine (default: its sim position). opt.immune(o): can't be hurt.
  const ownSide = (w, s, o) => { const b = w.bikes[s.own]; return !!b && mates(b, o); };      // teams: a shot passes by its own side, whoever fired it included
  function weaponTick(w, dt, opt) {
    const shots = w.shots, ev = [];
    if (!shots || !shots.length) return ev;
    opt = opt || {};
    const judge = opt.judge !== false, immune = opt.immune || shielded, cache = {};
    const pos = o => cache[o.id] || (cache[o.id] = opt.pos ? opt.pos(o) : simPos(w, o));
    const boom = (s, x, y, z, why, direct, local) => {
      s.dead = true; s.x = x; s.y = y; s.z = z;
      const P = WPN[s.type], kills = [];
      let holes = null;
      if (judge) {
        const d = direct >= 0 ? w.bikes[direct] : null;
        if (d && d.alive && !immune(d) && !ownSide(w, s, d)) kills.push(direct);
        if (P.BLAST) for (const o of w.bikes) {
          if (!o.alive || kills.includes(o.id) || immune(o) || ownSide(w, s, o)) continue;
          const p = pos(o);
          if (Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z) < P.BLAST) kills.push(o.id);
        }
        if (P.HOLE && y < 5) holes = holeAt(w, x, z, null, P.HOLE);
      }
      ev.push({ e: 'boom', id: s.id, type: s.type, own: s.own, x, y, z, why, kills, direct: direct >= 0 ? direct : -1, holes, local: !!local });
    };
    for (const s of shots) {
      if (s.dead) continue;
      s.age += dt;
      if (s.type === 'mine') { mineTick(w, s, dt, judge, immune, pos, boom, ev); continue; }
      if (s.latch !== undefined) {                       // (not judging) riding along with the rider it reached
        const o = w.bikes[s.latch], p = o && pos(o);
        s.latchT += dt;
        if (p) { s.x = p.x; s.y = p.y + 0.9; s.z = p.z; }
        if (!o || !o.alive || s.latchT > 0.45) boom(s, s.x, s.y, s.z, 'latch', -1, true);
        continue;
      }
      const P = WPN[s.type], x0 = s.x, y0 = s.y, z0 = s.z;
      if (s.type === 'rocket') {
        let T = s.tgt >= 0 ? w.bikes[s.tgt] : null;
        if (T && !T.alive) { T = null; s.tgt = -1; }
        if (!T && s.age > P.BOOST) {
          const id = lockTarget(w, s.own, s.x, s.z, s.h, P.SEEK_CONE, P.SEEK_R, pos);
          if (id >= 0) { s.tgt = id; T = w.bikes[id]; ev.push({ e: 'seek', id: s.id, tgt: id }); }
        }
        s.s = Math.min(P.SPEED, s.s + P.ACC * dt);
        let wantY = s.age < P.BOOST ? P.CRUISE + P.POP : P.CRUISE;
        if (T) {
          const p = pos(T), d0 = Math.hypot(p.x - s.x, p.z - s.z), lead = Math.min(0.45, d0 / s.s) * 0.7;
          const lx = p.x + Math.cos(p.h) * p.s * lead, lz = p.z - Math.sin(p.h) * p.s * lead;
          const turn = P.TURN * (s.age < P.BOOST ? 0.45 : 1) * dt;
          s.h += Math.max(-turn, Math.min(turn, angD(Math.atan2(-(lz - s.z), lx - s.x), s.h)));
          const hy = p.y + 0.9;
          if (s.age >= P.BOOST && d0 < P.DIVE) wantY = hy + (Math.max(P.CRUISE, hy) - hy) * (d0 / P.DIVE);   // the dive
          else wantY = Math.max(wantY, hy);
        }
        const vyT = Math.max(-30, Math.min(24, (wantY - s.y) * 7));
        s.vy += (vyT - s.vy) * Math.min(1, dt * 9);
        s.x += Math.cos(s.h) * s.s * dt; s.z -= Math.sin(s.h) * s.s * dt; s.y += s.vy * dt;
      }
      // riders along the way (the first one reached)
      let hit = -1, hf = 2;
      for (const o of w.bikes) {
        if (!o.alive || (o.id === s.own && s.age < 0.8) || ownSide(w, s, o)) continue;
        const p = pos(o), r = segPt3(x0, y0, z0, s.x, s.y, s.z, p.x, p.y + 0.9, p.z);
        if (r.d < P.HIT && r.t < hf) { hf = r.t; hit = o.id; }
      }
      const ob = shotObstacle(w, s, x0, y0, z0, s.x, s.y, s.z, true);
      if (ob && ob.f <= hf) {
        const f = ob.f;
        boom(s, x0 + (s.x - x0) * f, Math.max(0.3, y0 + (s.y - y0) * f), z0 + (s.z - z0) * f, ob.why, -1, !judge);
        continue;
      }
      if (hit >= 0) {
        if (!judge) { s.latch = hit; s.latchT = 0; continue; }
        boom(s, x0 + (s.x - x0) * hf, y0 + (s.y - y0) * hf, z0 + (s.z - z0) * hf, 'hit', hit);
        continue;
      }
      if (s.age >= s.life) boom(s, s.x, s.y, s.z, 'fuel', -1, !judge);
    }
    if (shots.some(s => s.dead)) w.shots = shots.filter(s => !s.dead);
    return ev;
  }
  function mineTick(w, s, dt, judge, immune, pos, boom, ev) {
    const P = WPN.mine;
    if (s.st === 'fly') {
      const x0 = s.x, y0 = s.y, z0 = s.z;
      s.vy -= JUMP_G * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.spin = (s.spin || 0) + dt * 14;
      if (judge) {                                           // onto a rider: it sticks to them
        for (const o of w.bikes) {
          if (!o.alive || (o.id === s.own && s.age < 1.2) || ownSide(w, s, o)) continue;
          const p = pos(o), r = segPt3(x0, y0, z0, s.x, s.y, s.z, p.x, p.y + 0.9, p.z);
          if (r.d < 1.7) { s.st = 'rider'; s.to = o.id; s.fuse = P.STUCK; ev.push({ e: 'stick', id: s.id, x: p.x, y: p.y + 1.1, z: p.z, to: o.id }); return; }
        }
      }
      const ob = shotObstacle(w, s, x0, y0, z0, s.x, s.y, s.z, false);
      if (ob) {
        const f = ob.why === 'ground' ? ob.f : Math.max(0, ob.f - 0.05);
        s.x = x0 + (s.x - x0) * f; s.z = z0 + (s.z - z0) * f; s.y = ob.why === 'ground' ? rampY(w, s.x, s.z) + P.R : Math.max(P.R, y0 + (s.y - y0) * f);
        s.st = 'set'; s.arm = P.ARM; s.wall = ob.why !== 'ground'; s.age = 0;
        ev.push({ e: 'stick', id: s.id, x: s.x, y: s.y, z: s.z, to: -1 });
      }
      return;
    }
    if (s.st === 'rider') {
      const o = w.bikes[s.to], p = o && pos(o);
      if (p) { s.x = p.x; s.y = p.y + 1.1; s.z = p.z; }
      s.fuse -= dt;
      if (!judge) return;                                     // the server says when it goes
      if (!o || !o.alive || s.fuse <= 0) boom(s, s.x, s.y, s.z, 'stuck', o && o.alive ? o.id : -1);
      return;
    }
    if (s.st === 'set') {
      if (!s.armed) { s.arm -= dt; if (s.arm <= 0) { s.armed = true; ev.push({ e: 'arm', id: s.id }); } return; }
      if (s.age >= s.life + P.ARM) { s.dead = true; ev.push({ e: 'gone', id: s.id }); return; }
      if (!judge) return;
      for (const o of w.bikes) {
        if (!o.alive || immune(o) || ownSide(w, s, o)) continue;
        const p = pos(o);
        if (Math.hypot(p.x - s.x, p.z - s.z) < P.TRIG && Math.abs(p.y - s.y) < 3) { s.st = 'trig'; s.fuse = P.FUSE; s.by = o.id; ev.push({ e: 'trig', id: s.id }); break; }
      }
      return;
    }
    if (s.st === 'trig') {
      s.fuse -= dt;
      if (judge && s.fuse <= 0) boom(s, s.x, s.y, s.z, 'mine', -1);
    }
  }
  // An AI rider holding a weapon: when to fire it. Returns { tgt } or null.
  function aiWeapon(w, b, dt, pos) {
    const t = b.pw; if (!t || !WPN[t] || !b.alive || b.safe > 0 || b.wcd > 0) return null;
    pos = pos || (o => simPos(w, o));
    b.holdT = (b.holdT || 0) + dt;
    if (t === 'rocket') {
      const P = WPN.rocket, id = lockTarget(w, b.id, b.x, b.z, b.h, P.LOCK_CONE, P.LOCK_R, pos);
      if (id !== b.lockOn) { b.lockOn = id; b.lockT = 0; } else if (id >= 0) b.lockT += dt;
      if (b.aiWait === undefined) b.aiWait = 0.2 + Math.random() * 0.8;
      if ((id >= 0 && b.lockT >= P.LOCK_T + b.aiWait) || b.holdT > 14) { b.aiWait = undefined; return { tgt: id }; }
    } else {
      for (const o of w.bikes) {
        if (o === b || !o.alive || mates(o, b)) continue;
        const p = pos(o), dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
        if (d < 40 && d > 5 && Math.abs(angD(Math.atan2(-dz, dx), b.h)) > 2.2 && Math.random() < dt * 3) return { tgt: -1 };
      }
      if (b.holdT > 9 && Math.random() < dt * 0.4) return { tgt: -1 };
    }
    return null;
  }

  // Add trail points received from the network for bike b (index `from` = index of first point, ys: jump heights, see airOf).
  // A message that never arrived leaves a gap: it is closed with a straight piece (or none, if it is longer than STRUCT.GAP).
  function addPoints(w, b, from, pts, ys) {
    if (from - b.n > 600) return false;      // (nonsense)
    for (let k = 0; k + 1 < pts.length; k += 2) {
      const g = from + k / 2, q = k / 2;
      if (g < b.n) continue;                 // already have it
      while (b.n < g) pushPoint(w, b, b.n ? b.px[b.n - 1] : pts[k], b.n ? b.pz[b.n - 1] : pts[k + 1], b.n ? b.pj[b.n - 1] : 0);
      pushPoint(w, b, pts[k], pts[k + 1], ys === null ? 0 : ys ? ys[q] || 0 : undefined);
    }
    return true;
  }
  // jump heights of the points from index `from`, or null when they are all on the ground (the usual case: nothing to send)
  function airOf(b, from) {
    const out = []; let any = false;
    for (let g = Math.max(from, 0); g < b.n; g++) { const v = Math.round(b.pj[g] * 10) / 10; if (v) any = true; out.push(v); }
    return any ? out : null;
  }
  // What a rider's own PC (or the server, for its AI riders) tells the others besides where he is, so that they can play him
  // ahead with the same physics: in = where he steers, m = what drives him, j = his flight, if he is in the air
  const DRIVE = { cruise: 0, gas: 1, brake: 2, near: 3, speed: 4, ice: 5 };
  function driveOf(b, input) { return b.fx.ice > 0 ? DRIVE.ice : b.fx.speed > 0 || b.fx.pad > 0 ? DRIVE.speed : input.brake ? DRIVE.brake : b.fx.near > 0 ? DRIVE.near : input.accel ? DRIVE.gas : DRIVE.cruise; }
  const r2 = v => Math.round((v || 0) * 100) / 100, r3 = v => Math.round((v || 0) * 1000) / 1000;
  function flightOf(b) { return b.fx.jump > 0 ? [r3(b.fx.jump), r3(b.jumpDur), r2(b.jumpVy), r2(b.jumpBase), r2(b.jumpH), b.isFall ? 1 : 0] : undefined; }
  function flipOf(b) { return b.fx.jump > 0 && (b.fx.flip > 0 || b.flips) ? [r3(b.fx.flip), b.flipKind || 1, b.flips || 0] : undefined; }      // the flip he is in the middle of: time left, which, how many before it
  // Trail pieces somebody else erased (the server's word): { id: [first, last] } -> the ones that were still there, or null
  function cutRanges(w, res) {
    let out = null;
    for (const id in res || {}) {
      const o = trailOf(w, +id), r = res[id]; if (!o || !Array.isArray(r)) continue;
      for (let g = Math.max(1, r[0], o.tail); g <= Math.min(r[1], o.n - 1, r[0] + 400); g++) if (!(o.cut && o.cut[g])) { (o.cut || (o.cut = []))[g] = 1; out = out || {}; const q = out[id] || (out[id] = [g, g]); q[0] = Math.min(q[0], g); q[1] = Math.max(q[1], g); }
    }
    return out;
  }
  // Trail points of b from index `from` as a flat rounded array
  function pointsFrom(b, from) {
    const out = [];
    for (let g = Math.max(from, 0); g < b.n; g++) out.push(Math.round(b.px[g] * 100) / 100, Math.round(b.pz[g] * 100) / 100);
    return out;
  }

  return { blinkTo, doBlink, FLIP, flipTurn, flightPitch, flipOf, mates, foeOf, DRIVE, driveOf, flightOf, airOf, cutRanges, freshHit, C, PW, NEAR, BOUNTY, bountyOf, nearMiss, cutTrails, magnetPull, JUMP_G, RAMP, RAMPS, nearRamp, rampY, rampFace, groundY, wallBounce, arenaHalf, layout, inBlock, hitBlock, wedges, onRampUp, launch, rampDrop, landOnRamp, powerSpots, fxTick, passing, jumpY, STRUCT, gapSeg, pillarAt, boxHit, holeAt, gateCross, warp, warpPath, padAt, createPowers, backIn, powerTick, pickup, givePower, usePower, burnOn, WPN, bikeY, shielded, lockTarget, fireWeapon, weaponTick, aiWeapon, aiPower, startWall, iceHits, chill, DEC, WAL, trailOf, decoySide, startDecoy, endDecoy, decoyTick, advance, createWorld, newBike, clearGrid, pushPoint, addPoints, pointsFrom, segT, sweep, ray, spawn, startRound, respawnSpot, respawn, compact, aiThink, aiInput, step };
});
