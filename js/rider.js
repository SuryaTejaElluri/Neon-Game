// =====================================================================
// The rider's skeleton: 17 bones, and one function that seats him on a bike. His hands are always on the grips and his
// feet on the pegs; hips, back, elbows and knees follow from that. Used by js/bike.js (lobby and race) and by the
// workshop (tools/workshop), which models his body around the pose of `pose(FIT, {})`.
// Metres in the bike's own space: +x forward, +y up, +z the right side.
// =====================================================================
(function () {
  'use strict';
  const NR = (window.NR = window.NR || {});
  const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'], N = BONES.length;
  // Lengths. The seat height is where his weight rests; hips sit HIP above it.
  const L = { hips: 0.144, spine: 0.163, chest: 0.26, neck: 0.082, shoulder: 0.19, wide: 0.172, arm: 0.325, fore: 0.26, hand: 0.088, hipWide: 0.096, leg: 0.442, shin: 0.436, ball: 0.16, ankle: 0.1 }, HIP = 0.1;
  // where a bike's seat, grips and foot pegs are, unless the bike's model brings its own (userData.fit)
  const FIT = { seat: [-0.315, 1.075], grip: [0.4, 1.12, 0.305], peg: [-0.25, 0.57, 0.215] };
  // how steep hips, back, chest and neck are (degrees from lying flat): riding · tucked in behind the windscreen · sitting up
  const RIDE = [62, 47, 35, 50], TUCK = [48, 30, 17, 35], EASY = [73, 59, 47, 64];
  const D = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // scratch space, so that nothing is thrown away while racing
  const J = new Float32Array(9), o3 = new Float32Array(3);
  let M = null;
  // bone i: origin p, first axis x, second axis roughly y
  function put(i, px, py, pz, ax, ay, az, bx, by, bz) {
    let l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l;
    const d = ax * bx + ay * by + az * bz; bx -= ax * d; by -= ay * d; bz -= az * d; l = 1 / (Math.hypot(bx, by, bz) || 1); bx *= l; by *= l; bz *= l;
    const k = i * 16; M[k] = ax; M[k + 1] = ay; M[k + 2] = az; M[k + 3] = 0; M[k + 4] = bx; M[k + 5] = by; M[k + 6] = bz; M[k + 7] = 0;
    M[k + 8] = ay * bz - az * by; M[k + 9] = az * bx - ax * bz; M[k + 10] = ax * by - ay * bx; M[k + 11] = 0; M[k + 12] = px; M[k + 13] = py; M[k + 14] = pz; M[k + 15] = 1;
  }
  // a piece of the back: leaning `a` from flat, tipped sideways by `roll`, turned by `yaw`; x points out of his chest, y up the spine
  function part(i, px, py, pz, a, roll, yaw) {
    const s = Math.sin(a), c = Math.cos(a), cr = Math.cos(roll), sr = Math.sin(roll), cw = Math.cos(yaw), sw = Math.sin(yaw);
    const f = (x, y) => { const yy = y * cr, zz = y * sr; o3[0] = x * cw + zz * sw; o3[1] = yy; o3[2] = -x * sw + zz * cw; };
    f(s, -c); const ax = o3[0], ay = o3[1], az = o3[2]; f(c, s); put(i, px, py, pz, ax, ay, az, o3[0], o3[1], o3[2]);
  }
  const from = (i, x, y, z) => { const k = i * 16; for (let c = 0; c < 3; c++) o3[c] = M[k + c] * x + M[k + 4 + c] * y + M[k + 8 + c] * z + M[k + 12 + c]; };      // a spot given in bone i's own space
  // shoulder/hip a -> wrist/ankle c through a joint that bends towards (hx, hy, hz)
  function limb(i, a, c, l1, l2, hx, hy, hz) {
    let dx = J[c] - J[a], dy = J[c + 1] - J[a + 1], dz = J[c + 2] - J[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6; dx /= d; dy /= d; dz /= d;
    const D1 = clamp(d, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998), t = (l1 * l1 - l2 * l2 + D1 * D1) / (2 * D1), h = Math.sqrt(Math.max(0, l1 * l1 - t * t)), q = hx * dx + hy * dy + hz * dz;
    hx -= dx * q; hy -= dy * q; hz -= dz * q; const l = 1 / (Math.hypot(hx, hy, hz) || 1); hx *= l; hy *= l; hz *= l;
    const mx = J[a] + dx * t + hx * h, my = J[a + 1] + dy * t + hy * h, mz = J[a + 2] + dz * t + hz * h;
    put(i, J[a], J[a + 1], J[a + 2], mx - J[a], my - J[a + 1], mz - J[a + 2], hx, hy, hz); put(i + 1, mx, my, mz, J[c] - mx, J[c + 1] - my, J[c + 2] - mz, hx, hy, hz);
  }

  // Seats the rider -> 17 matrices (column by column) in `out`. o, all optional:
  //   lean   how far the bike leans (radians, + = to the right): he hangs off to the inside, knee out, eyes on the corner
  //   tuck   0..1 flat behind the windscreen     easy   0..1 sitting up     stand  0..1 up on the pegs (jumps)
  //   dip    0..1 pressed down (landing)         look   head turned (radians, + = to the right)     nod   head up (radians)
  //   air    0..1 breathing in                   side   shoulders swaying sideways (radians)
  function pose(fit, o, out) {
    M = out || new Float32Array(N * 16); fit = fit || FIT; o = o || {};
    const lean = o.lean || 0, s = clamp(lean / 0.55, -1, 1), as = Math.abs(s), tuck = o.tuck || 0, easy = o.easy || 0, stand = o.stand || 0, dip = o.dip || 0, air = o.air || 0, side = o.side || 0;
    const seat = fit.seat || FIT.seat, grip = fit.grip || FIT.grip, peg = fit.peg || FIT.peg, a = k => (RIDE[k] + (TUCK[k] - RIDE[k]) * tuck + (EASY[k] - RIDE[k]) * easy - 7 * dip * (k < 3 ? k : 2) + (k === 2 ? 1.6 * air : 0) - 3 * stand) * D;
    // ---- hips and back
    let x = seat[0] - 0.02 * tuck + 0.05 * stand, y = seat[1] + HIP + 0.115 * stand - 0.012 * as - 0.006 * dip, z = 0.075 * s;
    part(0, x, y, z, a(0), 0.1 * s + side * 0.3, -0.16 * s); from(0, 0, L.hips, 0); x = o3[0]; y = o3[1]; z = o3[2];
    part(1, x, y, z, a(1), 0.17 * s + side * 0.7, -0.2 * s); from(1, 0, L.spine + 0.002 * air, 0); x = o3[0]; y = o3[1]; z = o3[2];
    part(2, x, y, z, a(2), 0.24 * s + side, -0.24 * s); from(2, 0, L.chest, 0); x = o3[0]; y = o3[1]; z = o3[2];
    const look = clamp(-0.34 * s - (o.look || 0), -1.1, 1.1);
    part(3, x, y, z, a(3), 0.1 * s + side * 0.5, look * 0.35); from(3, 0, L.neck, 0);
    // ---- the head stays level and looks where he is going, whatever the back does
    part(4, o3[0], o3[1], o3[2], (82 + 5 * easy + 3 * tuck) * D + (o.nod || 0), -0.42 * lean + side * 0.2, look);
    // ---- arms and legs, right then left
    for (let q = 0; q < 2; q++) {
      const w = q ? -1 : 1, i = q ? 8 : 5, k = q ? 14 : 11, fa = (24 - 14 * tuck + 14 * easy + 10 * stand) * D, inner = clamp(s * w, 0, 1), outer = clamp(-s * w, 0, 1);
      from(2, 0.02, L.shoulder + 0.004 * air, L.wide * w); J[0] = o3[0]; J[1] = o3[1]; J[2] = o3[2];
      J[6] = grip[0] - Math.cos(fa) * L.hand; J[7] = grip[1] + Math.sin(fa) * L.hand; J[8] = grip[2] * w;
      limb(i, 0, 6, L.arm, L.fore, -0.3, -1, (0.3 + 0.25 * inner) * w);
      put(i + 2, J[6], J[7], J[8], grip[0] - J[6], grip[1] - J[7], 0, 0, 0, w);
      from(0, 0, 0, L.hipWide * w); J[0] = o3[0]; J[1] = o3[1]; J[2] = o3[2];
      const fp = (-28 + 9 * stand - 6 * inner) * D, cx = Math.cos(fp), sx = Math.sin(fp), bx = peg[0], by = peg[1] + 0.018, bz = (peg[2] + 0.012 * inner) * w;
      J[6] = bx - cx * L.ball - sx * L.ankle; J[7] = by - sx * L.ball + cx * L.ankle; J[8] = bz;
      limb(k, 0, 6, L.leg, L.shin, 1, 0, (0.24 + 1.05 * inner - 0.05 * outer + 0.05 * easy) * w);
      put(k + 2, J[6], J[7], J[8], cx, sx, 0.1 * w, -sx, cx, 0);
    }
    return M;
  }
  const spot = (m, i) => { const k = BONES.indexOf(i) * 16 + 12; return [m[k], m[k + 1], m[k + 2]]; };

  NR.Rider = { BONES, FIT, L, pose, spot };
})();
