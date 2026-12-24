// =====================================================================
// Workshop, part 4: the rider's body, in clay. Everything is modelled around his riding pose (js/rider.js), right half
// only; the left half is its mirror image. Caps and outfits are built from the same shapes, so they always fit.
//   Body.top / legs / glove / boot   shapes (see sculpt.js)
//   Body.charts                      how cloth is cut and laid flat on the paper (so that it can be painted)
//   Body.weights                     which bones carry a point
// Paper: 400 = 1 metre, like the bikes.
// =====================================================================
(function () {
  'use strict';
  const R = window.NR.Rider, S = window.Sculpt, { clamp, mix } = window.Kit, { add, sub, mul, dot, cross, len, unit, off, lerp, egg, ball, cone, block, plane, sleeve, trunk, blend, inside, minus, swell } = S, { PI, abs, max, min, sqrt, atan2, cos, sin } = Math;
  const BIND = R.pose(null, {}), U = 400, ix = n => R.BONES.indexOf(n);
  const J = {}; for (const b of R.BONES) J[b] = R.spot(BIND, b);
  const axes = b => { const k = ix(b) * 16; return [0, 4, 8].map(c => [BIND[k + c], BIND[k + c + 1], BIND[k + c + 2]]); };
  const at = (b, x, y, z = 0) => { const [u, v, w] = axes(b); return add(J[b], add(add(mul(u, x), mul(v, y)), mul(w, z))); };        // a spot in a bone's own space -> bike space
  const into = (b, p) => { const d = sub(p, J[b]); return axes(b).map(a => dot(d, a)); };                                              // and back
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const [sh, el, wr, hi, kn, an] = ['armR', 'foreR', 'handR', 'legR', 'shinR', 'footR'].map(b => J[b]);

  // ---------------------------------------------------------------- shapes. `o.cloth`: how much thicker than the bare suit
  const LINE = [add(J.hips, [-0.022, -0.085, 0]), add(J.hips, [-0.004, 0.004, 0]), J.spine, J.chest, at('chest', 0, 0.135), J.neck];
  // clay that only sticks together around one joint (a bent knee doesn't grow into the thigh)
  const joint = (f, g, c, r, k) => (x, y, z) => { const a = f(x, y, z), b = g(x, y, z), d = sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2), q = k * (1 - step(r * 0.5, r, d)) + 1e-4, h = q - abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h / (4 * q) : 0); };
  function torso(o = {}) {
    const c = o.cloth || 0, g = l => l.map((v, i) => [[0, 0.13, 0.36, 0.6, 0.8, 1][i], v + c]);
    const t = trunk(LINE, { back: g(o.back || [0.08, 0.107, 0.102, 0.12, 0.111, 0.064]), front: g(o.front || [0.07, 0.096, 0.103, 0.125, 0.115, 0.059]), side: g(o.side || [0.1, 0.152, 0.14, 0.166, 0.164, 0.068]), p: [2.1, 2.2, 2.3, 2.4, 2.3, 2] }, { cap: 0.7 });
    const parts = [t, cone(add(J.neck, [-0.012, -0.012, 0.031]), add(sh, [-0.006, 0.002, -0.018]), 0.057 + c, 0.063 + c), egg(at('chest', -0.04, 0.072, 0.106), [0.055 + c, 0.118 + c, 0.063 + c], axes('chest')), egg(at('chest', 0.07, 0.106, 0.066), [0.046 + c, 0.07 + c, 0.066 + c], axes('chest'))];
    let f = blend(0.055, parts); if (o.collar !== 0) f = blend(0.03, f, inside(cone(at('neck', -0.012, -0.05), at('neck', 0.002, 0.07), 0.075 + c, 0.07 + c), plane(at('neck', 0, 0.034), axes('neck')[1]), 0.012)); f.axis = t.axis; return f;
  }
  const seatOf = (c = 0) => egg(at('hips', -0.048, -0.017, 0.075), [0.087 + c, 0.106 + c, 0.088 + c], axes('hips'));
  function arm(o = {}) {
    const c = o.cloth || 0, g = l => l.map(v => v + c), out = [0, 0.35, 1];
    const up = sleeve(sh, el, { f: g([0.06, 0.059, 0.053, 0.047]), b: g([0.06, 0.062, 0.054, 0.048]), o: g([0.062, 0.057, 0.05, 0.047]), i: g([0.053, 0.052, 0.048, 0.045]) }, out), low = sleeve(el, wr, { r: g(o.fore || [0.047, 0.05, 0.043, 0.0345]) }, out);
    return joint(blend(0.045, up, ball(add(sh, [0.004, 0.004, 0.008]), 0.067 + c)), low, el, 0.112, 0.03);
  }
  function thigh(o = {}) { const c = o.cloth || 0, g = l => l.map(v => v + c); return sleeve(hi, kn, { f: g([0.086, 0.091, 0.084, 0.073, 0.063]), b: g([0.095, 0.096, 0.085, 0.068, 0.06]), o: g([0.096, 0.097, 0.087, 0.074, 0.065]), i: g([0.081, 0.081, 0.072, 0.063, 0.059]) }, [0.2, 1, 0]); }
  function shin(o = {}) { const c = o.cloth || 0, g = l => l.map(v => v + c); return sleeve(kn, an, { f: g([0.059, 0.053, 0.048, 0.042, 0.04]), b: g([0.055, 0.072, 0.066, 0.049, 0.044]), o: g([0.06, 0.06, 0.054, 0.045, 0.041]), i: g([0.055, 0.057, 0.051, 0.043, 0.04]) }, [1, 0.1, 0]); }
  const arms = arm(), body = torso(), th = thigh(), sn = shin(), leg = joint(th, sn, kn, 0.15, 0.04), bum = seatOf();
  // armour on the racing suit
  const kneeDir = unit(add(axes('legR')[1], [0.35, -0.25, 0.4])), elbowDir = unit(add(axes('armR')[1], [-0.35, -0.55, 0.25]));
  const HUMP = blend(0.03, egg(at('chest', -0.109, 0.13), [0.047, 0.13, 0.057], axes('chest')), egg(at('chest', -0.118, 0.197), [0.042, 0.072, 0.05], axes('chest')));
  // (soft bumps under the leather; the hard plates on top are cut out in kai.js)
  const cupS = egg(add(sh, [-0.002, 0.021, 0.029]), [0.066, 0.057, 0.055]), cupE = blend(0.013, egg(off(el, elbowDir, 0.017), [0.0485, 0.0485, 0.0485]), egg(add(off(el, elbowDir, 0.01), mul(axes('foreR')[0], 0.052)), [0.065, 0.0395, 0.0395], axes('foreR')));
  const shinAx = axes('shinR'), cupK = blend(0.02, egg(off(kn, kneeDir, 0.025), [0.0585, 0.0585, 0.055]), egg(add(off(kn, shinAx[1], 0.032), mul(shinAx[0], 0.093)), [0.089, 0.034, 0.04], shinAx));
  const pads = [cupS, cupE, cupK];
  const whole = S.both((() => { const a = blend(0.05, body, bum), b = blend(0.07, a, leg), c = blend(0.05, b, arms), d = blend(0.014, c, HUMP); return pads.reduce((f, p) => blend(0.006, f, p), d); })(), 0.02);

  // ---- glove: fingers around the grip, thumb below, cuff over the sleeve
  const GR = R.FIT.grip, gz = GR[2];
  const glove = (() => {
    const P = (x, y, z) => [GR[0] + x, GR[1] + y, gz + z], fing = [-0.0338, -0.0113, 0.0108, 0.032].map((z, i) => { const l = [1, 1.06, 1.02, 0.9][i], a = P(0.02, 0.046, z), b = P(0.05 * l, 0.014, z * 1.02), c = P(0.035 * l, -0.027, z), d = P(-0.002, -0.034, z * 0.96), r = 0.0134 - (i === 3 ? 0.001 : 0); return blend(0.006, cone(a, b, r + 0.0012, r), cone(b, c, r, r - 0.0008), cone(c, d, r - 0.0008, r - 0.002)); });
    const back = block(P(-0.018, 0.043, 0), [0.043, 0.019, 0.0445], 0.017, S.turn(0.14)), heel = egg(P(-0.036, 0.012, -0.002), [0.029, 0.032, 0.039]), thumb = blend(0.012, cone(P(-0.045, 0.025, -0.04), P(-0.012, -0.012, -0.056), 0.019, 0.0155), cone(P(-0.012, -0.012, -0.056), P(0.022, -0.027, -0.048), 0.0155, 0.012));
    const kn1 = [-0.0282, -0.0056, 0.0169, 0.0357].map(z => egg(P(0.016, 0.057, z * 0.95), [0.016, 0.0105, 0.009])), ax = unit(sub(el, wr)), cuff = cone(off(wr, ax, -0.012), off(wr, ax, 0.094), 0.037, 0.052), end = plane(off(wr, ax, 0.084), ax);
    let f = blend(0.006, fing[0], fing[1], fing[2], fing[3]); f = blend(0.014, f, back, heel); f = blend(0.01, f, thumb); f = blend(0.004, f, kn1); return blend(0.018, f, inside(cuff, end, 0.008));
  })();
  // ---- boot: shaft over the shin, ankle guard, sole
  const FT = (x, y, z = 0) => at('footR', x, y, z), fa = axes('footR');
  const boot = (() => {
    const foot = sleeve(FT(-0.05, -0.046), FT(0.215, -0.062), { f: [0.054, 0.06, 0.052, 0.039, 0.028], b: [0.062, 0.062, 0.058, 0.052, 0.05], o: [0.04, 0.041, 0.047, 0.054, 0.045], i: [0.038, 0.038, 0.044, 0.05, 0.039] }, fa[1], { cap: 0.7, p: 2.5 }), up = lerp(an, kn, 0.61), shaft = sleeve(up, an, { f: [0.063, 0.057, 0.05, 0.051], b: [0.08, 0.071, 0.055, 0.053], o: [0.066, 0.06, 0.05, 0.048], i: [0.063, 0.057, 0.048, 0.045] }, [1, 0.1, 0]);
    const cutTop = plane(up, unit(sub(kn, an)));
    let f = joint(foot, inside(shaft, cutTop, 0.006), an, 0.15, 0.045); f = blend(0.01, f, egg(FT(-0.002, 0.004, 0.043), [0.034, 0.036, 0.018], fa)); f = blend(0.01, f, egg(add(lerp(an, kn, 0.36), mul(shinAx[1], 0.046)), [0.105, 0.02, 0.034], shinAx));
    f = blend(0.008, f, egg(FT(-0.088, -0.03), [0.022, 0.04, 0.026], fa)); return inside(f, plane(FT(0, -0.1), mul(fa[1], -1)), 0.012);
  })();

  // ---------------------------------------------------------------- how it is laid flat
  // a bent tube's own ruler: how far along (metres), and the angle around it (0 = `out`, growing towards the front).
  // out: a direction, carried along the bends, or a function of 0..1 that gives it (null: carry on from there)
  // paper: where the points of `pts` lie on the paper (metres). The ruler stretches to fit, so a painted sheet stays right when a limb gets longer or shorter
  function ruler(pts, out, r = 0.08, paper) {
    const P = [], knots = [0], n = pts.length; for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], l = len(sub(b, a)), p = i ? pts[i - 1] : null, q = i < n - 2 ? pts[i + 2] : null, k = min(r, l * 0.45); const s = p ? off(a, unit(sub(b, a)), k) : a, e = q ? off(b, unit(sub(a, b)), k) : b; if (p) { const s0 = P[P.length - 1]; for (let j = 1; j < 8; j++) { const t = j / 8; P.push(add(add(mul(s0, (1 - t) * (1 - t)), mul(a, 2 * t * (1 - t))), mul(s, t * t))); if (j === 4) knots.push(P.length - 1); } } for (let j = 0; j <= 6; j++) P.push(lerp(s, e, j / 6)); }
    const m = P.length, L = [0], T = [], O = []; for (let i = 1; i < m; i++) L.push(L[i - 1] + len(sub(P[i], P[i - 1]))); for (let i = 0; i < m; i++) T.push(unit(sub(P[min(m - 1, i + 1)], P[max(0, i - 1)])));
    let o = out; for (let i = 0; i < m; i++) { const g = (typeof out === 'function' && out(L[i] / L[m - 1])) || o; o = unit(off(g, T[i], -dot(g, T[i]))); O.push(o); }
    knots.push(m - 1); const R = knots.map(i => L[i]), onPaper = s => { if (!paper) return s; let i = 0; while (i < n - 2 && s > R[i + 1]) i++; return paper[i] + (s - R[i]) * (paper[i + 1] - paper[i]) / (R[i + 1] - R[i]); };
    return p => {
      let bd = 1e9, bi = 0, bt = 0; for (let i = 0; i < m - 1; i++) { const d = sub(P[i + 1], P[i]), t = clamp(dot(sub(p, P[i]), d) / dot(d, d)), e = len(sub(p, off(P[i], d, t))); if (e < bd) { bd = e; bi = i; bt = t; } }
      const c = lerp(P[bi], P[bi + 1], bt), t = unit(lerp(T[bi], T[bi + 1], bt)), q = sub(p, c), over = dot(q, t), u = unit(off(lerp(O[bi], O[bi + 1], bt), t, -dot(lerp(O[bi], O[bi + 1], bt), t))), v = cross(t, u);
      return { s: onPaper(mix(L[bi], L[bi + 1], bt) + over), a: atan2(dot(q, v), dot(q, u)), r: len(off(q, t, -over)), L: onPaper(L[m - 1]) };
    };
  }
  // the line down the outside of the sleeve: over the shoulder, a little to the back at the elbow, on top of the wrist
  const elbowOut = unit([-0.62, 0.05, 1]), wristOut = unit([0, 0.35, 1]), armRule = ruler([sh, el, wr], t => (t < 0.5 ? lerp(unit([0, 0.45, 1]), elbowOut, step(0.06, 0.45, t)) : lerp(elbowOut, wristOut, step(0.6, 1, t))), 0.1, [0, 0.35, 0.625]);
  const legRule = ruler([hi, kn, an], [0, 0.12, 1], 0.12, [0, 0.4347, 0.8633]), TR = 0.158, AR = 0.056, LR = 0.076, TALL = 0.6807 / body.axis.L;
  const downAt = (x, y) => { const q = body.axis.near(x, y); return (body.axis.L - q[0] - q[2]) * TALL * U; };                                      // down the trunk: 0 neck, 176 where the back bends, 190 waist
  const torsoAt = p => [atan2(max(0, p[2]), body.axis.near(p[0], p[1])[1]) * TR * U, downAt(p[0], p[1])];       // [0 spine .. 200 breastbone, 0 neck .. down]
  const armAt = p => { const q = armRule(p); return [-q.a * AR * U, q.s * U]; };                                                                    // [- behind .. + in front, 0 shoulder .. down]
  const legAt = p => { const q = legRule(p); return [-q.a * LR * U, q.s * U]; };                                                                    // [- behind .. + in front, 0 hip .. down]
  const plain = { arm: arms, torso: blend(0.05, body, bum), leg: th };
  // where sleeve and trunk, trunk and thigh meet, and the waist (g > 0: on the arm, on the leg, above the waist)
  const armN = unit([-0.04, -0.14, 1]), upAx = axes('armR')[0], armhole = (x, y, z) => { const a = arms(x, y, z), s = (x - sh[0]) * upAx[0] + (y - sh[1]) * upAx[1] + (z - sh[2]) * upAx[2]; return min((x - sh[0]) * armN[0] + (y - sh[1]) * armN[1] + (z - sh[2] + 0.02) * armN[2], mix(0.07, -0.004, step(0.0, 0.075, s)) + plain.torso(x, y, z) - a, leg(x, y, z) - a); };      // (over the shoulder the sleeve reaches up to the seam, below it ends where the arm leaves the chest)
  const legN = unit(add(unit(sub(kn, hi)), mul(axes('hips')[1], -0.75))), hipline = (x, y, z) => min((x - hi[0]) * legN[0] + (y - hi[1]) * legN[1] + (z - hi[2]) * legN[2] - 0.045, 0.07 + plain.torso(x, y, z) - leg(x, y, z));
  const WAIST = at('spine', 0, -0.055), waist = (x, y) => (x - WAIST[0]) * axes('spine')[1][0] + (y - WAIST[1]) * axes('spine')[1][1];
  // pieces of a tube, cut open along its inside: every piece with its flat coordinates in V[3], V[4]
  function unroll(m, rule, R0) {
    const on = (x, y, z) => rule([x, y, z]).a, side = S.cut(m, (x, y, z) => (PI / 2 - abs(on(x, y, z))) * 0.05, 0.0004), out = [[side[0], 0], ...S.cut(side[1], (x, y, z) => { const a = on(x, y, z); return a > 0 ? min(1, PI - a) * 0.05 : -min(1, PI + a) * 0.05; }, 0.0002).map((q, i) => [q, i ? -1 : 1])];
    for (const [q, w] of out) q.V = q.V.map(p => { const r = rule(p); let a = r.a; if (w && a * w < -0.3) a += 2 * PI * w; return [p[0], p[1], p[2], -a * R0 * U, r.s * U]; }); return out.map(q => q[0]);
  }

  // ---------------------------------------------------------------- bones
  const spineSplit = p => { const q = body.axis.near(p[0], p[1])[0], at = b => body.axis.near(J[b][0], J[b][1])[0], a = step(at('spine') - 0.07, at('spine') + 0.05, q), b = step(at('chest') - 0.08, at('chest') + 0.05, q), c = step(at('neck') - 0.045, at('neck') + 0.05, q); return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b * (1 - c)], ['neck', a * b * c]]; };
  const share = (d, k) => { const m = min(...d), w = d.map(v => max(0, 1 - (v - m) / k) ** 2), s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); };
  const beyond = (p, a, b, c, w) => { const n = unit(sub(unit(sub(c, b)), unit(sub(a, b)))); return step(-w, w, dot(sub(p, b), n)); };        // 0 before the joint b, 1 past it
  function weights(p, o = {}) {                                 // -> [[bone, share], ...]; both sides count, so that the middle never tears
    const [x, y, z] = p, no = o.no || [], leg = z => (no.includes('leg') ? 9 : min(plain.leg(x, y, z), sn(x, y, z))), arm = z => (no.includes('arm') ? 9 : plain.arm(x, y, z));
    const [t, a, l, a2, l2] = share([plain.torso(x, y, z), arm(z), leg(z), arm(-z), leg(-z)], o.soft || 0.07), W = [], m = [x, y, -z]; if (t > 0) for (const [b, w] of spineSplit(p)) W.push([b, w * t]);
    for (const [w, q, e] of [[a, p, 'R'], [a2, m, 'L']]) if (w > 0) { const k = beyond(q, sh, el, wr, 0.05); W.push(['arm' + e, w * (1 - k)], ['fore' + e, w * k]); }
    for (const [w, q, e] of [[l, p, 'R'], [l2, m, 'L']]) if (w > 0) { const k = beyond(q, hi, kn, an, 0.055); W.push(['leg' + e, w * (1 - k)], ['shin' + e, w * k]); }
    return W;
  }
  const gloveW = p => { const ax = unit(sub(el, wr)), e = step(-0.01, 0.075, dot(sub(p, wr), ax)); return [['handR', 1 - e], ['foreR', e]]; };
  const bootW = p => { const ax = unit(sub(kn, an)), e = step(-0.02, 0.06, dot(sub(p, an), ax)); return [['footR', 1 - e], ['shinR', e]]; };
  const only = b => () => [[b, 1]];
  // the strongest four, as bone numbers and shares of 255; `left`: on the mirror image
  function pack4(W, left) { const m = new Map(); for (const [b, w] of W) { const n = ix(left ? b.replace(/[RL]$/, c => (c === 'R' ? 'L' : 'R')) : b); m.set(n, (m.get(n) || 0) + w); } let l = [...m].filter(q => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = l.reduce((a, q) => a + q[1], 0); l = l.map(q => [q[0], Math.round(q[1] / s * 255)]); l[0][1] += 255 - l.reduce((a, q) => a + q[1], 0); while (l.length < 4) l.push([0, 0]); return l; }

  window.Body = { J, U, BIND, at, into, axes, step, joint, torso, arm, thigh, shin, seatOf, whole, glove, boot, HUMP, body, arms, leg, bum, pads: { cupS, cupE, cupK }, ruler, armRule, legRule, downAt, torsoAt, armAt, legAt, armhole, hipline, waist, unroll, weights, gloveW, bootW, only, pack4, TR, AR, LR, dirs: { kneeDir, elbowDir } };
})();
