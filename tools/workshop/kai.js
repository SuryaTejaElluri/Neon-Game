// =====================================================================
// Workshop, part 6: Kai, the rider. Racing suit with armour, helmet, and (for when he wears a cap) face, hair, glasses.
// The file has these pieces: Body (legs, gloves, boots) and Top: hidden under an outfit; Helmet, Visor: hidden with a
// cap, or when the outfit brings its own; Head: only with a cap.
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, P = window.Paint, S = window.Sculpt, B = window.Body, H = window.Head, { clamp, mix } = K, { PI, abs, max, min, sqrt, atan2, acos, cos, sin } = Math, U = 400;
  const { INK, blend, alpha, cel, fade, flare, brush, bolt, neon, shape, within, disc, ring, gloss, trace } = P;

  // ---------------------------------------------------------------- tools shared with outfits and caps
  // a sculpted half and its mirror image. bones(p) -> shares; o: node, mat, single (no mirror image)
  function put(b, m, look, bones, o = {}) {
    const W = m.V.map(p => bones(p)), one = { V: m.V, T: m.T, N: m.N, W: W.map(w => B.pack4(w)) }; b.add(one, look, o);
    if (!o.single) { const f = S.flip(m); b.add({ V: f.V, T: f.T, N: f.N, W: W.map(w => B.pack4(w, true)) }, look, o); }
  }
  const dirs = (m, f, half) => { m.N = m.V.map(p => S.dirOf(f, p, half)); return m; };
  const flat = (m, paper) => { m.V = m.V.map(p => [p[0], p[1], p[2], ...paper(p)]); return m; };
  const inHead = H.here;
  // how far a spot of the paper is from an outline (metres, negative inside)
  const within2 = pts => { const l = [K.line(pts)]; return (a, b) => (K.inside(l, a, b) ? -1 : 1) * K.distTo(l, a, b) / U; };
  // a hard plate standing `t` proud of the cloth `f`, cut to an outline drawn on the paper
  function plate(f, paper, pts, t, box, o = {}) { const d = within2(pts), g = S.inside(S.swell(f, t), (x, y, z) => d(...paper([x, y, z])), o.round || 0.005), m = S.carve(g, { cell: 0.0075, err: 0.0008, edge: 0.06, ...o, box }); const out = S.cut(m, (x, y, z) => f(x, y, z) - 0.0012, 0.0004)[0]; return flat(dirs(out, g, o.half), paper); }
  const GRID = name => (g, box) => { const [x0, y0, x1, y1] = box.map(v => Math.floor(v / 10) * 10); g.fillStyle = '#e8edf5'; g.fillRect(x0 - 20, y0 - 20, x1 - x0 + 60, y1 - y0 + 60); g.font = 'bold 9px sans-serif'; for (let x = x0; x <= x1 + 10; x += 10) for (let y = y0; y <= y1 + 10; y += 10) { g.fillStyle = (x / 10 + y / 10) % 2 ? '#c4cfdf' : '#eef2f8'; g.fillRect(x, y, 10, 10); } for (let x = Math.ceil(x0 / 50) * 50; x <= x1; x += 50) { g.fillStyle = x ? '#d03050' : '#1060ff'; g.fillRect(x - 1, y0 - 20, 2, y1 - y0 + 60); for (let y = Math.ceil(y0 / 25) * 25; y <= y1; y += 25) { g.fillStyle = '#101828'; g.fillText(x + ',' + y, x + 2, y + 8); } } for (let y = Math.ceil(y0 / 50) * 50; y <= y1; y += 50) { g.fillStyle = '#d03050'; g.fillRect(x0 - 20, y - 1, x1 - x0 + 60, 2); } };

  // ---------------------------------------------------------------- where things are on the paper
  const DOME = 0.158 * 1.25, domeC = [0.02, 0.11, 0];
  const dome = p => { const d = S.unit(S.sub(H.into(p), domeC)), h = sqrt(d[0] ** 2 + d[1] ** 2) || 1e-6, r = acos(clamp(max(0, d[2]))) * DOME * U; return [r * d[0] / h, -r * d[1] / h]; };        // helmet: seen from its side, the rim is the middle line
  const wrapHead = (r, k = 1) => p => { const q = H.into(p); return [atan2(max(0, q[2]), q[0]) * r * U, -q[1] * U * 1.15 * k]; };                                              // face: [0 nose .. ear .. back, up]
  const wrapHair = p => { const q = H.into(p); return [atan2(abs(q[2]), q[0] + 0.01) * 0.11 * U, -(q[1] + max(0, q[1] - 0.2) * 0.8) * U]; };                                              // hair: [0 front .. 45 ear .. 138 back, up]
  // a surface from a formula: f(u, v) -> spot in the head's space, paper(u, v) -> where that is on the sheet; u, v 0..1. o.c: a spot inside, o.place: another space than the head's
  function weave(f, paper, nu, nv, o = {}) {
    const V = [], N = [], T = [], e = 1e-3, put3 = o.place || H.place, at = (u, v) => put3(...f(u, v)), mid = o.c && put3(...o.c);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = at(u, v), w = clamp(v, 0.004, 0.996), n0 = S.cross(S.sub(at(min(1, u + e), w), at(max(0, u - e), w)), S.sub(at(u, min(1, w + e)), at(u, max(0, w - e)))), n = S.unit(o.turn ? S.mul(n0, -1) : n0);
      V.push([...p, ...paper(u, v)]); N.push(n); if (i && j) { const a = j * (nu + 1) + i, b = a - 1, c = a - nu - 2, d = a - nu - 1; T.push([c, d, a], [c, a, b]); }
    }
    let s = 0; if (mid || o.axis) V.forEach((p, i) => { s += S.dot(N[i], S.sub(p, mid || put3(...o.axis(Math.floor(i / (nu + 1)) / nv)))); }); else s = 1; if (s < 0) for (const n of N) for (let c = 0; c < 3; c++) n[c] *= -1;
    return { V, N, T: T.filter(t => S.len(S.cross(S.sub(V[t[1]], V[t[0]]), S.sub(V[t[2]], V[t[0]]))) > 1e-9).map(t => { const g = S.cross(S.sub(V[t[1]], V[t[0]]), S.sub(V[t[2]], V[t[0]])); return S.dot(g, S.add(S.add(N[t[0]], N[t[1]]), N[t[2]])) < 0 ? [t[0], t[2], t[1]] : t; }) };
  }
  // one lock of hair: a flat, pointed blade along its curve. k: which of the three drawings
  function lock([a, m, e, w], k) {
    const spot = q => { const f = q[0] * PI / 180; return [q[1] * cos(f), q[2], 0.79 * q[1] * sin(f)]; }, A = spot(a), M = spot(m), E = spot(e), mid = v => [0, 1, 2].map(i => A[i] * (1 - v) ** 2 + 2 * M[i] * v * (1 - v) + E[i] * v * v);
    const f = (u, v) => { const p = mid(v), t = S.unit([0, 1, 2].map(i => 2 * (M[i] - A[i]) * (1 - v) + 2 * (E[i] - M[i]) * v)), o0 = S.unit([p[0] * 1.1, 0.02, p[2] * 1.6]), side = S.unit(S.cross(t, o0)), out = S.cross(side, t), c = u * 2 * PI, W = w * (v < 0.36 ? 0.82 + 0.18 * Math.sin(v / 0.36 * PI / 2) : Math.cos((v - 0.36) / 0.64 * PI / 2) ** 0.8); return [0, 1, 2].map(i => p[i] + side[i] * W * cos(c) + out[i] * W * 0.36 * sin(c)); };
    const g = weave(f, (u, v) => [k * 34 + 13 * cos(u * 2 * PI), v * 60], 6, 5, { axis: mid }), C = H.place(-0.01, 0.12, 0); g.N = g.N.map((n, i) => S.unit(S.add(n, S.mul(S.unit(S.sub(g.V[i], C)), 0.7)))); return g;
  }
  const bootRule = B.ruler([S.lerp(B.J.footR, B.J.shinR, 0.63), B.J.footR, B.at('footR', 0.235, -0.06)], [0, 0, 1], 0.05, [0, 0.2785, 0.512]), bootAt = p => { const q = bootRule(p); return [-q.a * 0.06 * U, q.s * U]; };
  const gloveAt = p => { const q = S.sub(p, B.J.handR), ax = S.unit(S.sub(B.R_GRIP, B.J.handR)); return [q[2] * U, S.dot(q, ax) * U]; };
  B.R_GRIP = [window.NR.Rider.FIT.grip[0], window.NR.Rider.FIT.grip[1], window.NR.Rider.FIT.grip[2]];

  function kai(o = {}) {
    const b = new K.Bike({ cloth: true, extras: { bind: [...B.BIND].map(v => +v.toFixed(5)) } }), A = o.grid ? null : window.Suit, sheet = (n, paint, glow) => (o.grid || !A || !A[n] ? b.sheet(n, GRID(n)) : b.sheet(n, A[n], A[n + 'You']));
    // ---- the suit: one body, cut into trunk, sleeve and leg
    const body = S.carve(B.whole, { box: [[-0.64, 0.72, 0], [0.45, 1.76, 0.56]], cell: 0.0115, err: 0.001, edge: 0.1, half: true });
    const under = (rule, end) => (x, y, z) => end - rule([x, y, z]).s, [armAll, rest] = S.cut(body, B.armhole, 0.0015), arm = S.cut(armAll, under(B.armRule, 0.565), 0.001)[0], [legAll, trunk] = S.cut(rest, B.hipline, 0.0015), [top, low] = S.cut(trunk, B.waist, 0.0015), leg = S.cut(legAll, under(B.legRule, 0.605), 0.001)[0], cloth = m => dirs(m, B.whole, true);
    b.file = { span: 2.2, glow: 1 }; sheet('trunk'); sheet('sleeve'); sheet('leg'); sheet('boot'); sheet('glove'); sheet('knee'); sheet('helmet'); sheet('face'); sheet('hair'); sheet('lock'); sheet('lens');
    put(b, cloth(flat(top, B.torsoAt)), 'trunk', B.weights, { node: 'Top' }); put(b, cloth(flat(low, B.torsoAt)), 'trunk', B.weights, { node: 'Body' });
    for (const m of B.unroll(arm, B.armRule, B.AR)) put(b, cloth(m), 'sleeve', B.weights, { node: 'Top' }); for (const m of B.unroll(leg, B.legRule, B.LR)) put(b, cloth(m), 'leg', B.weights, { node: 'Body' });
    // ---- knee cups: hard plates of their own
    const kd = B.dirs.kneeDir, kx = S.unit(S.off(B.axes('shinR')[0], kd, -S.dot(B.axes('shinR')[0], kd))), ko = S.unit(S.cross(kd, kx)), side = ko[2] > 0 ? ko : S.mul(ko, -1), kneeAt = p => { const q = S.sub(p, B.J.shinR); return [S.dot(q, side) * U, S.dot(q, kx) * U]; }, near = S.ball(S.off(B.J.shinR, kd, 0.06), 0.13);
    const cup = plate((x, y, z) => max(B.whole(x, y, z), near(x, y, z)), kneeAt, window.Suit.CUP, 0.009, [S.add(B.J.shinR, [-0.06, -0.17, -0.1]), S.add(B.J.shinR, [0.17, 0.15, 0.17])], { round: 0.006 }); put(b, cup, 'knee', B.weights, { node: 'Body' });
    // ---- gloves and boots
    const [cuff, hand] = S.cut(S.carve(B.glove, { box: [[0.2, 1.03, 0.19], [0.5, 1.32, 0.43]], cell: 0.0062, err: 0.0009, edge: 0.05 }), (x, y, z) => { const q = S.sub([x, y, z], B.J.handR), ax = S.unit(S.sub(B.J.foreR, B.J.handR)); return S.dot(q, ax) - 0.026; }, 0.001);      // (the cuff goes with the sleeve)
    put(b, dirs(flat(hand, gloveAt), B.glove), 'glove', B.gloveW, { node: 'Body' }); put(b, dirs(flat(cuff, gloveAt), B.glove), 'glove', B.gloveW, { node: 'Top' });
    const boot = S.carve(B.boot, { box: [[-0.56, 0.48, 0.1], [-0.02, 0.97, 0.34]], cell: 0.0085, err: 0.0009, edge: 0.08 }); for (const m of B.unroll(boot, bootRule, 0.06)) put(b, dirs(m, B.boot), 'boot', B.bootW, { node: 'Body' });
    const smooth = (m, mid, k) => { m.N = m.N.map((n, i) => { const p = m.V[i], q = k(p); return S.unit(S.add(S.mul(n, 1 - q), S.mul(S.unit(S.sub(p, mid(p))), q))); }); return m; };      // light it as if it were a ball (or column) round `mid`, by the share k
    // ---- helmet and visor
    const hf = inHead(H.shell), hbox = [[-0.12, 1.5, 0], [0.42, 2.1, 0.22]], op = q => (x, y, z) => H.opening(...H.into([x, y, z])) + q, half = f => S.cut(S.net(f, [hbox[0][0], hbox[0][1], -0.02], hbox[1], 0.008), (x, y, z) => z, 0.0025)[0];
    const shell = S.thin(S.cut(half(hf), op(0), 0.001)[1], hf, { err: 0.0008, edge: 0.07 }); put(b, dirs(flat(shell, dome), hf, true), 'helmet', B.only('head'), { node: 'Helmet' });
    const gf = inHead(H.glass), visor = S.thin(S.cut(half(gf), op(0.006), 0.001)[0], gf, { err: 0.0006, edge: 0.05 }); put(b, smooth(dirs(flat(visor, dome), gf, true), () => H.place(0.0, 0.115, 0), () => 0.85), '#ffffff', B.only('head'), { node: 'Visor', mat: 'Mirror' });      // smooth, or the sky in it breaks up
    const tf = inHead(H.throat), throat = S.carve(tf, { box: [[-0.12, 1.5, 0], [0.3, 1.8, 0.16]], cell: 0.014, err: 0.002, half: true }); put(b, flat(throat, dome), '#14161b', p => [['neck', 0.5], ['head', 0.5]], { node: 'Helmet' });
    // ---- without the helmet: face, hair, glasses, black roll-neck
    const ff = inHead(H.face), hairF = inHead(H.hair), headW = B.only('head'), neckW = p => { const e = B.step(-0.07, 0.0, B.into('head', p)[1]); return [['head', e], ['neck', 1 - e]]; };
    const face = S.cut(S.cut(S.carve(ff, { box: hbox, cell: 0.0062, err: 0.0006, edge: 0.05, half: true }), (x, y, z) => hairF(x, y, z) + 0.002, 0.0006)[0], (x, y, z) => H.into([x, y, z])[1] + 0.055, 0.001)[0]; put(b, smooth(dirs(flat(face, wrapHead(0.2, 2)), ff, true), p => H.place(0.01, clamp(H.into(p)[1] + 0.006, 0.03, 0.12), 0), p => { const [, y, z] = H.into(p), nose = (1 - B.step(0.013, 0.028, abs(z))) * B.step(0.062, 0.074, y); return mix(0.86, 0.5, nose) * B.step(0.002, 0.026, y); }), 'face', neckW, { node: 'Head' });      // drawn faces have few, big shadows; only the nose keeps its own
    const hair = S.carve(hairF, { box: [[-0.1, 1.55, 0], [0.42, 2.0, 0.2]], cell: 0.0105, err: 0.0012, edge: 0.06, half: true }); put(b, dirs(flat(hair, wrapHair), hairF, true), 'hair', headW, { node: 'Head' });
    H.LOCKS.forEach((l, i) => put(b, lock(l, i % 3), 'lock', headW, { node: 'Head', single: true }));
    const cf = inHead(H.collar), roll = S.carve(cf, { box: [[-0.14, 1.45, 0], [0.3, 1.8, 0.16]], cell: 0.01, err: 0.0012, half: true }); put(b, dirs(flat(roll, wrapHead(0.1)), cf, true), '#1b1e26', p => [['neck', 0.6], ['head', 0.4]], { node: 'Head' });
    const lens = weave((u, v) => H.glasses((u * 2 - 1) * 97, v), (u, v) => [(u * 2 - 1) * 97, -v * 26], 26, 3, { c: [0, 0.12, 0] }); put(b, lens, 'lens', headW, { node: 'Head', single: true });
    return b;
  }
  window.Riders = { kai }; window.Tailor = { weave, lock, wrapHair, put, dirs, flat, inHead, plate, within2, GRID, dome, wrapHead, bootAt, gloveAt };
})();
