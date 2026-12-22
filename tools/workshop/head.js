// =====================================================================
// Workshop, part 5: his head. Shapes are given in the head's own space (js/rider.js): origin where neck meets skull,
// +x where he looks, +y up, +z right. Without a cap he wears the helmet; with a cap you see his face, hair and glasses.
// =====================================================================
(function () {
  'use strict';
  const S = window.Sculpt, B = window.Body, { clamp, mix } = window.Kit, { egg, cone, block, plane, blend, inside, minus, swell, curve, turn, unit, add, mul, off } = S, { PI, abs, max, min, sqrt, atan2, cos, sin } = Math;
  const D = PI / 180, two = (f, k = 0.01) => S.both(f, k);

  // ---------------------------------------------------------------- racing helmet
  const shell = (() => {
    const skull = egg([0.018, 0.125, 0], [0.17, 0.158, 0.137]), nape = egg([-0.022, 0.052, 0], [0.138, 0.108, 0.118]), cheek = egg([0.055, 0.045, 0.03], [0.108, 0.09, 0.088]);
    const chin = blend(0.03, egg([0.118, 0.012, 0], [0.092, 0.058, 0.07]), egg([0.165, 0.014, 0], [0.046, 0.04, 0.036]));
    let f = blend(0.055, skull, nape, two(cheek, 0.03), chin);
const tail = egg([-0.112, 0.202, 0], [0.093, 0.021, 0.086], turn(-15 * D));      // tail: calms the air behind him
    f = blend(0.035, f, tail); f = blend(0.01, f, two(egg([0.075, 0.262, 0.036], [0.05, 0.009, 0.012], turn(-22 * D)), 0.001));
    return inside(f, plane([0.0, -0.042, 0], [0.17, -1, 0]), 0.014);
  })();
  // the opening for the visor: > 0 inside it. Round the head it runs from the middle to `END` degrees
  const TOP = curve([[0, 0.182], [40, 0.18], [75, 0.164], [100, 0.15]]), LOW = curve([[0, 0.064], [35, 0.07], [70, 0.088], [100, 0.112]]), END = 90;
  const turnOf = (x, z) => atan2(abs(z), x - 0.02) / D;
  const opening = (x, y, z) => { const a = turnOf(x, z); return min(TOP(a) - y, y - LOW(a), (END - 6 + (y - 0.12) * 160 - a) * 0.0022); };
  const glass = swell(shell, -0.0045);
  const throat = cone([-0.045, -0.07, 0], [-0.004, 0.02, 0], 0.066, 0.07);

  // ---------------------------------------------------------------- face
  const face = (() => {
    const skull = egg([0.004, 0.154, 0], [0.118, 0.102, 0.089]), front = egg([0.05, 0.1, 0], [0.074, 0.086, 0.057]), jaw = two(blend(0.02, cone([0.008, 0.054, 0.0425], [0.09, 0.0255, 0.0125], 0.0155, 0.0125), cone([0.002, 0.056, 0.0445], [-0.004, 0.1, 0.058], 0.0145, 0.017)), 0.012), chin = egg([0.107, 0.0235, 0], [0.0175, 0.0155, 0.0165]);
    let f = blend(0.038, skull, front, jaw, chin); f = blend(0.02, f, two(egg([0.088, 0.095, 0.0405], [0.027, 0.019, 0.0205])), egg([0.112, 0.142, 0], [0.02, 0.014, 0.05]));
    f = blend(0.02, f, blend(0.01, cone([0.122, 0.128, 0], [0.1385, 0.0845, 0], 0.0064, 0.0088), two(egg([0.128, 0.08, 0.0072], [0.0105, 0.0068, 0.0068])))); f = blend(0.014, f, egg([0.1155, 0.0555, 0], [0.0115, 0.0072, 0.0185]), egg([0.114, 0.0445, 0], [0.011, 0.0068, 0.015]));
    const ear = blend(0.008, egg([-0.01, 0.108, 0.088], [0.02, 0.032, 0.011], turn(-0.22)), egg([-0.003, 0.083, 0.083], [0.011, 0.012, 0.009]));
    f = blend(0.01, f, two(ear, 0.001)); return blend(0.026, f, cone([-0.045, -0.11, 0], [-0.012, 0.055, 0], 0.0505, 0.0435), two(cone([0.0, -0.09, 0.0165], [-0.02, 0.05, 0.0455], 0.0165, 0.0125)));
  })();
  // sports glasses: a strip around the eyes. a: degrees from the middle, v: 0 bottom .. 1 top
  const glasses = (a, v) => { const c = abs(a), top = mix(0.146, 0.139, clamp(c / 90)), low = curve([[0, 0.114], [9, 0.108], [24, 0.092], [48, 0.094], [66, 0.112], [78, 0.126], [96, 0.13]])(c), y = mix(low, top, v), r = 0.1445 - 0.012 * clamp((c - 20) / 70), k = Math.sin(v * PI) * 0.004; return [0.0 + (r + k) * cos(a * D) + 0.004 * cos(a * D) ** 6, y, (0.099 + k) * sin(a * D)]; };

  // ---------------------------------------------------------------- hair: short, white, a wild fringe
  // a thin layer over the skull, and on top of it single locks: curves from root over middle to tip, each point [degrees around the
  // head (0 = front), distance, height], then the width. Above the rim of a cap (0.158 in front) they stay closer than 0.137
  const hair = (() => { const cover = egg([-0.004, 0.152, 0], [0.127, 0.115, 0.1005]), back = egg([-0.045, 0.1, 0], [0.088, 0.085, 0.09]), open = blend(0.02, egg([0.125, 0.07, 0], [0.095, 0.092, 0.115]), egg([0.03, 0.0, 0], [0.12, 0.075, 0.15]), two(egg([-0.004, 0.098, 0.1], [0.03, 0.044, 0.034]), 0.001), two(egg([0.05, 0.088, 0.088], [0.05, 0.05, 0.045]), 0.001)); return minus(blend(0.03, cover, back), open, 0.006); })();
  const LOCKS = [];
  for (const [p, q, r, y, w] of [[-72, -70, -60, 0.106, 0.0135], [-54, -52, -39, 0.12, 0.015], [-33, -34, -21, 0.107, 0.016], [-14, -16, -5, 0.121, 0.016], [4, 0, 9, 0.104, 0.0155], [22, 22, 33, 0.119, 0.0165], [42, 45, 51, 0.106, 0.0155], [60, 65, 70, 0.115, 0.0135]]) LOCKS.push([[p, 0.114, 0.2], [q, 0.131, 0.162], [r, 0.153, y], w]);      // fringe
  for (const w of [1, -1]) {
    LOCKS.push([[80 * w, 0.12, 0.18], [79 * w, 0.139, 0.135], [70 * w, 0.121, 0.062 + 0.007 * w], 0.013], [[88 * w, 0.12, 0.175], [87 * w, 0.137, 0.148], [86 * w, 0.132, 0.104], 0.011]);                                                       // in front of the ears
    for (const [p, y, l] of [[116, 0.036, 0.0165], [134, 0.022, 0.018], [153, 0.034, 0.019], [171, 0.018, 0.019]]) LOCKS.push([[p * w, 0.108, 0.16], [p * w, 0.148, 0.104], [(p - 5) * w, 0.14, y + 0.004 * w], l]);          // back of the head
    for (const [p, y, l] of [[110, 0.004, 0.0135], [127, -0.02, 0.0165], [146, -0.012, 0.018], [164, -0.028, 0.0185]]) LOCKS.push([[p * w, 0.1, 0.1], [p * w, 0.133, 0.05], [(p + 3) * w, 0.124, y - 0.003 * w], l]);          // neck
  }
  const collar = inside(blend(0.012, cone([-0.052, -0.1, 0], [-0.022, 0.0, 0], 0.077, 0.066), cone([-0.034, -0.052, 0], [-0.03, -0.04, 0], 0.08, 0.08)), plane([-0.026, -0.018, 0], [0.32, 1, 0]), 0.008);

  // All of it is drawn a little too big (easier numbers) and then shrunk: `into` and `place` do that.
  const SIZE = 0.95, into = p => B.into('head', p).map(v => v / SIZE), place = (x, y, z = 0) => B.at('head', x * SIZE, y * SIZE, z * SIZE), here = f => (x, y, z) => { const q = into([x, y, z]); return f(q[0], q[1], q[2]) * SIZE; };
  window.Head = { SIZE, into, place, here, shell, opening, glass, throat, face, hair, LOCKS, collar, glasses, turnOf, TOP, LOW, END, two, D };
})();
