// =====================================================================
// Ball Brawl simulation: a glowing ball, bikes and cars, a closed glass arena, two goals.
// No trails. Pure numbers (no rendering), so it can also run on the server later.
//   heading h: forward = (cos h, -sin h); steer +1 = right (h goes down), same as js/sim.js
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRBall = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TICK = 1 / 60, G = 24;
  // The field: x runs goal to goal, z across. Corners are cut at 45 degrees so the ball never gets stuck.
  const F = {
    LX: 52, LZ: 34,       // half length / half width (m)
    CORNER: 9,            // corner cut
    WALL_H: 16,           // glass wall height (drawing; the ball is kept in by the roof)
    ROOF: 22,             // invisible glass roof
    GW: 9, GH: 7.5, GD: 7, // goal mouth half-width, height, depth
  };
  const BALL = { R: 2.4, MASS: 0.7, E_GROUND: 0.6, E_WALL: 0.72, DRAG: 0.12, ROLL: 0.55, MAXV: 70 };
  // vehicle types: r = body radius (m), h = height, m = mass
  const KINDS = {
    bike: { r: 1.25, h: 1.9, m: 1.0, top: 40, rev: 14, acc: 34, turn: 3.1, turnTop: 2.1, grip: 9, hop: 10, dash: 24 },
    car:  { r: 1.95, h: 1.7, m: 2.3, top: 34, rev: 16, acc: 27, turn: 2.5, turnTop: 1.7, grip: 11, hop: 9, dash: 21 },
  };
  const DASH_T = 0.32, DASH_CD = 2.4, HOP_CD = 0.9, MATCH_T = 180, KICKOFF_T = 3, GOAL_PAUSE = 3.2;

  // ---------------------------------------------------------------- walls
  // The outline, counter-clockwise seen from above (x right, z down the screen doesn't matter: we only
  // need a consistent inward normal). Each goal is a box sticking out behind the end wall.
  function buildWalls() {
    const { LX, LZ, CORNER: C, GW, GD } = F;
    const P = [
      [-LX + C, -LZ], [LX - C, -LZ], [LX, -LZ + C], [LX, -GW], [LX + GD, -GW], [LX + GD, GW], [LX, GW], [LX, LZ - C],
      [LX - C, LZ], [-LX + C, LZ], [-LX, LZ - C], [-LX, GW], [-LX - GD, GW], [-LX - GD, -GW], [-LX, -GW], [-LX, -LZ + C],
    ];
    // signed area -> which side is inside
    let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; }
    const s = A > 0 ? 1 : -1, walls = [];
    const seg = (a, b, yMin) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); walls.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], nx: -dz / L * s, nz: dx / L * s, L, yMin }); };
    for (let i = 0; i < P.length; i++) seg(P[i], P[(i + 1) % P.length], 0);
    // above the crossbar the end wall closes the goal mouth
    seg([LX, -GW], [LX, GW], F.GH); seg([-LX, GW], [-LX, -GW], F.GH);
    // the mouth segments' normals must point into the field
    for (const w of walls.slice(-2)) if (w.nx * -Math.sign(w.ax) < 0) { w.nx = -w.nx; w.nz = -w.nz; }
    return walls;
  }
  const WALLS = buildWalls();
  // push a circle (x,z,r) at height range [y0,y1] out of the walls. Returns the last wall normal hit or null.
  function wallPush(o, r, y0, y1) {
    let hit = null;
    for (const w of WALLS) {
      if (w.yMin > 0 && (y0 + y1) / 2 < w.yMin) continue;      // centre under the crossbar: the goal mouth is open
      const px = o.x - w.ax, pz = o.z - w.az, dx = w.bx - w.ax, dz = w.bz - w.az;
      const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (w.L * w.L)));
      const qx = w.ax + dx * t, qz = w.az + dz * t;
      let ex = o.x - qx, ez = o.z - qz, d = Math.hypot(ex, ez);
      const side = ex * w.nx + ez * w.nz;
      if (d >= r && side >= 0) continue;
      if (side < 0 && t > 0 && t < 1) { ex = w.nx; ez = w.nz; d = -d; }   // went through: back in
      else if (d > 1e-6) { ex /= d; ez /= d; } else { ex = w.nx; ez = w.nz; }
      if (d >= r) continue;
      o.x = qx + ex * r; o.z = qz + ez * r;
      hit = { nx: ex, nz: ez };
      const vn = o.vx * ex + o.vz * ez;
      if (vn < 0) { o._vn = vn; o._wn = hit; }
    }
    return hit;
  }

  // ---------------------------------------------------------------- world
  function createWorld(opt = {}) {
    return {
      t: 0, clock: opt.time || MATCH_T, over: false, overtime: false,
      score: [0, 0], phase: 'kickoff', phaseT: KICKOFF_T, lastGoal: null,
      ball: { x: 0, y: BALL.R, z: 0, vx: 0, vy: 0, vz: 0, spinX: 0, spinZ: 0, touch: -1, touch2: -1 },
      cars: [], events: [],
    };
  }
  function newVehicle(id, team, kind, info = {}) {
    return { id, team, kind: KINDS[kind] ? kind : 'bike', name: info.name || 'Player', color: info.color || '#fff', ai: !!info.ai,
      x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, h: 0, steer: 0, onGround: true, dashT: 0, dashCd: 0, hopCd: 0, stun: 0,
      goals: 0, saves: 0, touches: 0, speed: 0 };
  }
  // kickoff spots: team 0 on the west half facing east, team 1 mirrored
  function kickoff(w) {
    const b = w.ball; b.x = 0; b.z = 0; b.y = BALL.R; b.vx = b.vy = b.vz = 0; b.touch = b.touch2 = -1;
    const spots = [[-24, 0], [-34, -14], [-34, 14], [-44, 0]];
    const count = [0, 0];
    for (const c of w.cars) {
      const k = count[c.team]++, s = spots[k % spots.length], sx = c.team === 0 ? 1 : -1;
      c.x = s[0] * sx; c.z = s[1] * sx; c.y = 0; c.vx = c.vz = c.vy = 0; c.h = c.team === 0 ? 0 : Math.PI;
      c.steer = 0; c.dashT = 0; c.dashCd = 0; c.hopCd = 0; c.stun = 0; c.onGround = true; c.speed = 0;
      c.aiOff = (Math.random() - 0.5) * 3; c.aiDash = 7 + Math.random() * 6; c.aiLate = Math.random() * 0.35;   // computer players: a bit different every time
    }
    w.phase = 'kickoff'; w.phaseT = KICKOFF_T;
  }

  // ---------------------------------------------------------------- vehicles
  function driveCar(c, inp, dt) {
    const K = KINDS[c.kind];
    if (c.dashT > 0) c.dashT -= dt; if (c.dashCd > 0) c.dashCd -= dt; if (c.hopCd > 0) c.hopCd -= dt; if (c.stun > 0) c.stun -= dt;
    const ctl = c.stun > 0 ? 0.25 : 1;
    const fx = Math.cos(c.h), fz = -Math.sin(c.h), rx = -fz, rz = fx;
    let s = c.vx * fx + c.vz * fz, l = c.vx * rx + c.vz * rz;
    // steering: needs a little speed (you can't spin on the spot), reversed when going backwards
    const k = Math.min(1, Math.abs(s) / K.top), rate = (K.turn + (K.turnTop - K.turn) * k) * Math.min(1, (Math.abs(s) + 3) / 9);
    c.steer += ((inp.steer || 0) * ctl - c.steer) * Math.min(1, dt * 10);
    c.h -= c.steer * rate * (s < -0.5 ? -1 : 1) * dt * (c.onGround ? 1 : 0.7);
    if (c.onGround) {
      const thr = (inp.throttle || 0) * ctl, target = thr > 0 ? K.top * thr : thr < 0 ? -K.rev * -thr : 0;
      const a = thr === 0 ? K.acc * 0.45 : (Math.sign(target - s) !== Math.sign(s) && Math.abs(s) > 1 ? K.acc * 1.6 : K.acc);   // braking bites harder
      if (c.dashT <= 0 || s < target) s += Math.max(-a * dt, Math.min(a * dt, target - s));
      l *= Math.max(0, 1 - K.grip * dt);                 // tyres grip: sideways slide dies away
    }
    const fx2 = Math.cos(c.h), fz2 = -Math.sin(c.h), rx2 = -fz2, rz2 = fx2;
    c.vx = fx2 * s + rx2 * l; c.vz = fz2 * s + rz2 * l;
    if (inp.dash && c.dashCd <= 0 && ctl === 1) {        // a burst forward: hit the ball hard
      c.vx += fx2 * K.dash; c.vz += fz2 * K.dash; c.dashT = DASH_T; c.dashCd = DASH_CD; c.dashes = (c.dashes || 0) + 1;
    }
    if (inp.hop && c.onGround && c.hopCd <= 0) { c.vy = K.hop; c.onGround = false; c.hopCd = HOP_CD; c.hops = (c.hops || 0) + 1; }
    const sp = Math.hypot(c.vx, c.vz), cap = K.top + (c.dashT > 0 ? K.dash : 6);
    if (sp > cap) { c.vx *= cap / sp; c.vz *= cap / sp; }
    c.x += c.vx * dt; c.z += c.vz * dt;
    if (!c.onGround) { c.vy -= G * dt; c.y += c.vy * dt; if (c.y <= 0) { c.y = 0; c.vy = 0; c.onGround = true; } }
    c._vn = 0;
    if (wallPush(c, K.r, c.y, c.y + K.h) && c._vn < 0) {   // bounce off the glass a little
      const n = c._wn; c.vx -= 1.35 * c._vn * n.nx; c.vz -= 1.35 * c._vn * n.nz;
    }
    c.speed = Math.hypot(c.vx, c.vz);
  }

  // vehicle against vehicle: push apart, trade momentum; a hard hit leaves the other one wobbling
  function carCar(w, a, b) {
    const A = KINDS[a.kind], B = KINDS[b.kind];
    if (a.y > b.y + B.h || b.y > a.y + A.h) return;
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); const R = A.r + B.r;
    if (d >= R) return;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
    const nx = dx / d, nz = dz / d, over = R - d, mA = A.m, mB = B.m;
    a.x -= nx * over * mB / (mA + mB); a.z -= nz * over * mB / (mA + mB);
    b.x += nx * over * mA / (mA + mB); b.z += nz * over * mA / (mA + mB);
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (vn >= 0) return;
    const j = -(1 + 0.45) * vn / (1 / mA + 1 / mB);
    a.vx -= j * nx / mA; a.vz -= j * nz / mA; b.vx += j * nx / mB; b.vz += j * nz / mB;
    if (-vn > 18) {
      const hitter = (a.vx * nx + a.vz * nz) > -(b.vx * nx + b.vz * nz) ? a : b, other = hitter === a ? b : a;
      other.stun = Math.max(other.stun, 0.5); w.events.push({ t: 'bump', a: hitter.id, b: other.id, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, s: -vn });
    }
  }

  // ---------------------------------------------------------------- ball
  function ballHit(w, c) {
    const b = w.ball, K = KINDS[c.kind], R = BALL.R + K.r * 0.92;
    const cy = Math.max(c.y + 0.3, Math.min(c.y + K.h, b.y));
    let dx = b.x - c.x, dy = b.y - cy, dz = b.z - c.z, d = Math.hypot(dx, dy, dz);
    if (d >= R) return false;
    if (d < 1e-6) { dx = Math.cos(c.h); dz = -Math.sin(c.h); dy = 0; d = 1; }
    let nx = dx / d, ny = dy / d, nz = dz / d;
    b.x = c.x + nx * R; b.z = c.z + nz * R; b.y = Math.max(BALL.R, cy + ny * R);
    const rvx = b.vx - c.vx, rvy = b.vy - c.vy, rvz = b.vz - c.vz, vn = rvx * nx + rvy * ny + rvz * nz;
    if (vn < 0) {
      const mB = BALL.MASS, mC = K.m, j = -(1 + 0.55) * vn / (1 / mB + 1 / mC) * (c.dashT > 0 ? 1.45 : 1);
      b.vx += j * nx / mB; b.vy += j * ny / mB; b.vz += j * nz / mB;
      c.vx -= j * nx / mC * 0.6; c.vz -= j * nz / mC * 0.6;
      // a solid hit lifts the ball a little, so it flies instead of only rolling
      const hard = Math.max(0, -vn);
      b.vy += Math.min(9, hard * 0.22) + (c.dashT > 0 ? 3 : 0);
      if (b.touch !== c.id) { b.touch2 = b.touch; b.touch = c.id; }
      c.touches++;
      w.events.push({ t: 'hit', id: c.id, x: b.x, y: b.y, z: b.z, s: hard, dash: c.dashT > 0 });
    } else if (b.touch !== c.id) { b.touch2 = b.touch; b.touch = c.id; }
    return true;
  }
  function moveBall(w, dt) {
    const b = w.ball;
    b.vy -= G * dt;
    const drag = Math.max(0, 1 - BALL.DRAG * dt); b.vx *= drag; b.vz *= drag; b.vy *= drag;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < BALL.R) {                                       // the floor
      b.y = BALL.R;
      if (b.vy < -2) { w.events.push({ t: 'bounce', x: b.x, z: b.z, s: -b.vy }); b.vy = -b.vy * BALL.E_GROUND; } else b.vy = 0;
      if (b.vy === 0) { const k = Math.max(0, 1 - BALL.ROLL * dt); b.vx *= k; b.vz *= k; }
    }
    if (b.y > F.ROOF - BALL.R) { b.y = F.ROOF - BALL.R; if (b.vy > 0) b.vy = -b.vy * BALL.E_WALL; }
    const inGoal = Math.abs(b.x) > F.LX;                     // inside a goal box: its roof is the crossbar
    if (inGoal && b.y > F.GH - BALL.R && Math.abs(b.x) > F.LX + BALL.R * 0.6) { b.y = F.GH - BALL.R; if (b.vy > 0) b.vy = -b.vy * 0.5; }
    b._vn = 0;
    if (wallPush(b, BALL.R, b.y - BALL.R, b.y + BALL.R) && b._vn < 0) {
      const n = b._wn; b.vx -= (1 + BALL.E_WALL) * b._vn * n.nx; b.vz -= (1 + BALL.E_WALL) * b._vn * n.nz;
      if (-b._vn > 6) w.events.push({ t: 'wall', x: b.x, y: b.y, z: b.z, s: -b._vn });
    }
    const sp = Math.hypot(b.vx, b.vy, b.vz); if (sp > BALL.MAXV) { b.vx *= BALL.MAXV / sp; b.vy *= BALL.MAXV / sp; b.vz *= BALL.MAXV / sp; }
    b.spinX += b.vz * dt / BALL.R; b.spinZ -= b.vx * dt / BALL.R;
  }
  // which team scored (or -1): the whole ball past the goal line
  function goalCheck(w) {
    const b = w.ball;
    if (b.x > F.LX + BALL.R && Math.abs(b.z) < F.GW) return 0;    // team 0 attacks +x
    if (b.x < -F.LX - BALL.R && Math.abs(b.z) < F.GW) return 1;
    return -1;
  }

  // ---------------------------------------------------------------- one step
  // inputs[i] = { steer, throttle, hop, dash } for w.cars[i]
  function step(w, inputs, dt = TICK) {
    w.events.length = 0;
    if (w.over) return;
    w.t += dt;
    if (w.phase === 'kickoff') {                              // countdown: everyone frozen
      w.phaseT -= dt; if (w.phaseT <= 0) { w.phase = 'play'; w.playFrom = w.t; w.events.push({ t: 'go' }); }
      return;
    }
    if (w.phase === 'goal') {                                 // celebration: cars still drive, the ball is gone
      w.phaseT -= dt;
      w.cars.forEach((c, i) => driveCar(c, inputs[i] || {}, dt));
      if (w.phaseT <= 0) {
        if (w.endAfterGoal) { w.over = true; w.events.push({ t: 'end' }); return; }
        kickoff(w);
      }
      return;
    }
    if (!w.overtime) {
      w.clock -= dt;
      if (w.clock <= 0) {
        w.clock = 0;
        if (w.score[0] !== w.score[1] && w.ball.y < BALL.R + 0.5) { w.over = true; w.events.push({ t: 'end' }); return; }
        if (w.score[0] === w.score[1]) { w.overtime = true; w.events.push({ t: 'overtime' }); }   // next goal wins
      }
    }
    w.cars.forEach((c, i) => driveCar(c, inputs[i] || {}, dt));
    for (let i = 0; i < w.cars.length; i++) for (let j = i + 1; j < w.cars.length; j++) carCar(w, w.cars[i], w.cars[j]);
    moveBall(w, dt);
    // two hits in the same instant: take turns who goes last (last one wins), so neither team is favoured
    if (((w.t / dt) | 0) % 2) for (const c of w.cars) ballHit(w, c); else for (let i = w.cars.length - 1; i >= 0; i--) ballHit(w, w.cars[i]);
    const g = goalCheck(w);
    if (g >= 0) {
      w.score[g]++;
      const sc = w.cars.find(c => c.id === w.ball.touch), as = w.cars.find(c => c.id === w.ball.touch2);
      const own = sc && sc.team !== g;
      if (sc && !own) sc.goals++;
      w.lastGoal = { team: g, by: sc ? sc.id : -1, assist: as && !own && as.team === g ? as.id : -1, own, x: w.ball.x, y: w.ball.y, z: w.ball.z, speed: Math.hypot(w.ball.vx, w.ball.vy, w.ball.vz) };
      w.events.push({ t: 'goal', ...w.lastGoal });
      w.phase = 'goal'; w.phaseT = GOAL_PAUSE;
      if (w.overtime || (w.clock <= 0)) w.endAfterGoal = true;
    }
  }

  // ---------------------------------------------------------------- computer players
  // One per team goes for the ball (the closest), the others guard the goal or wait for a pass.
  function aiInput(w, c) {
    const b = w.ball, K = KINDS[c.kind];
    const sx = c.team === 0 ? 1 : -1;                       // the way this team attacks
    const goalX = sx * (F.LX + 2), ownX = -sx * (F.LX - 4);
    const mates = w.cars.filter(o => o.team === c.team);
    const dist = o => Math.hypot(o.x - b.x, o.z - b.z) - (Math.sign(b.x - o.x) === sx ? 6 : 0);
    const chaser = mates.reduce((a, o) => (dist(o) < dist(a) ? o : a), mates[0]);
    // where the ball will be a moment from now
    const look = Math.min(0.9, Math.hypot(c.x - b.x, c.z - b.z) / 45);
    const px = b.x + b.vx * look, pz = b.z + b.vz * look;
    let tx, tz, dash = false, hop = false, throttle = 1;
    if (c === chaser) {
      let gx = goalX - px, gz = (Math.abs(pz) < F.GW ? 0 : Math.sign(pz) * F.GW * 0.5) - pz; const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const behind = (c.x - px) * gx + (c.z - pz) * gz;          // < 0: on the right side of the ball
      if (behind < -1.5) {
        const ax = px - gx * (BALL.R + K.r + 2.5), az = pz - gz * (BALL.R + K.r + 2.5);
        const toA = Math.hypot(ax - c.x, az - c.z);
        if (toA < 5) { tx = px + gx * 4; tz = pz + gz * 4; } else { tx = ax; tz = az; }
      } else {                                                    // wrong side: go round it
        const side = ((c.x - px) * -gz + (c.z - pz) * gx) >= 0 ? 1 : -1;
        tx = px - gx * 9 + -gz * side * 8; tz = pz - gz * 9 + gx * side * 8;
      }
      const dB = Math.hypot(b.x - c.x, b.z - c.z), fx = Math.cos(c.h), fz = -Math.sin(c.h);
      const facing = ((b.x - c.x) * fx + (b.z - c.z) * fz) / (dB || 1);
      if (dB < (c.aiDash || 10) && facing > 0.93 && behind < 0 && Math.random() < 0.3) dash = true;
      if (dB > 14) tz += (c.aiOff || 0);                            // not every approach is dead straight
      if (w.phase === 'play' && w.t - (w.playFrom || 0) < (c.aiLate || 0)) throttle = 0;   // a short reaction at kickoff
      if (dB < 7 && b.y > 4.2 && facing > 0.7) hop = true;
    } else {
      // defend: sit between the ball and our goal, a bit toward the middle
      const k = (b.x * sx < 0) ? 0.55 : 0.3;
      tx = ownX + (b.x - ownX) * k; tz = b.z * 0.45;
      if (Math.hypot(tx - c.x, tz - c.z) < 4) throttle = 0;
    }
    tx = Math.max(-F.LX + 3, Math.min(F.LX - 3, tx)); tz = Math.max(-F.LZ + 3, Math.min(F.LZ - 3, tz));
    const want = Math.atan2(-(tz - c.z), tx - c.x);
    let diff = want - c.h; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, -diff * 2.6));
    if (Math.abs(diff) > 1.6 && Math.hypot(tx - c.x, tz - c.z) < 10) throttle = -0.6;   // tight spot: back up and turn
    else if (Math.abs(diff) > 1.1) throttle = Math.min(throttle, 0.55);
    return { steer: throttle < 0 ? -steer : steer, throttle, hop, dash };
  }

  return { TICK, G, F, BALL, KINDS, WALLS, MATCH_T, KICKOFF_T, DASH_CD, createWorld, newVehicle, kickoff, step, aiInput, wallPush, goalCheck };
});
