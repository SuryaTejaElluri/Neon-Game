// =====================================================================
// Workshop, part 9: jackets. They replace the upper half of the racing suit (the piece `Top` in kai.js) and are cut from
// the same body (body.js), a little wider, so they bend with him. Laid flat (400 = 1 metre):
//   back and front in one piece   x 0 spine, + his right side, +-200 the zip in front   y 0 neck .. 190 waist .. HEM
//   sleeve (both the same)        x - behind, 0 outside, + in front                     y 0 shoulder .. 138 elbow .. END
// Seen from behind, a print on the back reads the right way round.
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, P = window.Paint, S = window.Sculpt, B = window.Body, T = window.Tailor, L = window.Cloth, { clamp, mix } = K, { PI, abs, max, min, sqrt, cos, sin, pow, sign } = Math, U = 400;
  const { INK, blend, alpha, trace, shape, within, brush, disc, ring, dice, fade, gloss } = P, { wash, fold, sheen, seam, stitch, ribs, panel, lit, glow, grain } = L, { step } = B;
  const HEM = 213, WRIST = B.armRule(B.J.handR).s, END = (WRIST - 0.014) * U;                       // END: where a sleeve stops
  const noLeg = p => B.weights(p, { no: ['leg'] }), around = p => B.weights(p, { no: ['leg', 'arm'] }), neckAt = (x, y, z = 0) => B.at('neck', x, y, z);
  const sleeveW = p => { const s = B.armRule(p).s; return s > 0.4 ? [['foreR', 1]] : noLeg(p); };

  const yOf = B.downAt;
  // the turned-in edge along a cut (g = 0): a strip from the edge to where into(p, n) says
  function rim(m, f, g, into, half) {
    const count = new Map(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), on = m.V.map(p => abs(g(p[0], p[1], p[2])) < 0.0013), V = [], T = [], id = new Map();
    for (const t of m.T) for (let e = 0; e < 3; e++) { const k = key(t[e], t[(e + 1) % 3]); count.set(k, (count.get(k) || 0) + 1); }
    const at = i => { if (!id.has(i)) { const p = m.V[i].slice(0, 3); id.set(i, V.length); V.push(p, into(p, S.dirOf(f, p, half))); } return id.get(i); };
    for (const t of m.T) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if (!on[a] || !on[b] || count.get(key(a, b)) !== 1) continue; const p = at(a), q = at(b); T.push([q, p, p + 1], [q, p + 1, q + 1]); }
    const h = 4e-4, N = V.map((_, i) => { const p = V[i - i % 2]; return S.unit([g(p[0] - h, p[1], p[2]) - g(p[0] + h, p[1], p[2]), g(p[0], p[1] - h, p[2]) - g(p[0], p[1] + h, p[2]), g(p[0], p[1], p[2] - h) - g(p[0], p[1], p[2] + h)]); }); return { V: V.map(p => [...p, 0, 0]), T, N };
  }
  const tuckIn = d => (p, n) => S.off(p, n, -d);
  // the cut. o: body(y) and arm(s): how much wider than the bare rider (metres; y on the paper, s metres down the arm), extra: more shapes,
  // hem, end, lap (how far over the thigh), under: colour inside the hem, mouth: how far the sleeve closes around the wrist (0..1), inner: its colour
  function sew(b, o, paint) {
    const base = S.blend(0.05, S.blend(0.05, B.torso({ collar: 0 }), B.bum), (x, y, z) => B.leg(x, y, z) + 0.004), arm = B.arm(), hem = o.hem || HEM, end = o.end || END, lap = o.lap ?? -0.012;
    const trunk = (x, y, z) => base(x, y, z) - o.body(yOf(x, y)), sleeve = (x, y, z) => { const d = arm(x, y, z); return d > 0.12 ? d - 0.02 : d - o.arm(B.armRule([x, y, z]).s); }, f = S.both(S.blend(0.045, trunk, sleeve, ...(o.extra || [])), 0.012);
    const m = S.carve(f, { box: [[-0.64, 0.9, 0], [0.5, 1.78, 0.62]], cell: o.cell || 0.0135, err: o.err || 0.0015, edge: 0.11, half: true }), [sl0, tr0] = S.cut(m, B.armhole, 0.0015), cloth = q => T.dirs(q, f, true), node = { node: 'Jacket' };
    const gHem = (x, y) => (hem - yOf(x, y)) / U, gLap = (x, y, z) => lap - B.hipline(x, y, z), gEnd = (x, y, z) => end / U - B.armRule([x, y, z]).s, tr = S.cut(S.cut(tr0, gHem, 0.001)[0], gLap, 0.001)[0], sl = S.cut(sl0, gEnd, 0.001)[0], wr = B.J.handR;
    b.sheet('trunk', paint.trunk, paint.trunkYou); b.sheet('sleeve', paint.sleeve, paint.sleeveYou);
    const right = cloth(T.flat(tr, B.torsoAt)), left = S.flip(right); left.V = left.V.map(p => [p[0], p[1], p[2], -p[3], p[4]]);
    T.put(b, right, 'trunk', B.weights, { ...node, single: true }); b.add({ ...left, W: right.V.map(p => B.pack4(B.weights(p), true)) }, 'trunk', node);
    for (const g of [gHem, gLap]) T.put(b, rim(right, f, g, tuckIn(0.018), true), o.under || '#0d0f14', B.weights, node);
    T.put(b, rim(sl, f, gEnd, o.mouth ? p => S.lerp(p, S.off(wr, S.unit(S.sub(wr, B.J.foreR)), -0.03), o.mouth) : tuckIn(0.016)), o.inner || '#0d0f14', sleeveW, node);
    for (const q of B.unroll(sl, B.armRule, B.AR)) T.put(b, cloth(q), 'sleeve', sleeveW, node); return { f, right };
  }
  // a belt lying on the jacket between y0 and y1, `t` thick
  function belt(b, j, y0, y1, t, look, edge = '#0d0f14') {
    const top = (x, y) => (yOf(x, y) - y0) / U, low = (x, y) => (y1 - yOf(x, y)) / U, cutOut = S.cut(S.cut({ V: j.right.V.map(p => p.slice(0, 3)), T: j.right.T }, top, 0.001)[0], low, 0.001)[0], n = cutOut.V.map(p => S.dirOf(j.f, p, true)), m = { V: cutOut.V.map((p, i) => S.off(p, n[i], t)), T: cutOut.T, N: n }, up = (x, y, z) => j.f(x, y, z) - t;
    const V = m.V.map(p => p.slice()); m.V = m.V.map((p, i) => [...p, ...B.torsoAt(cutOut.V[i])]); T.put(b, m, look, around, { node: 'Jacket' });
    for (const g of [top, low]) { const r = rim({ V: cutOut.V, T: cutOut.T }, j.f, g, p => p, true); r.V = r.V.map((p, i) => (i % 2 ? p : [...S.off(p.slice(0, 3), S.dirOf(j.f, p, true), t), 0, 0])); T.put(b, r, edge, around, { node: 'Jacket' }); }
  }
  // a ring around the neck (collar). prof: [how far out, how high] from the outside below over the edge to the inside, in the neck's space; o: x, sx, sz, drop(front 0..1), paper width
  function collar(b, prof, look, o = {}) {
    const at = v => { const q = v * (prof.length - 1), i = min(prof.length - 2, Math.floor(q)), t = q - i; return [0, 1].map(c => mix(prof[i][c], prof[i + 1][c], t)); }, len = [0]; for (let i = 1; i < prof.length; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]) * U);
    const w = v => { const q = v * (prof.length - 1), i = min(prof.length - 2, Math.floor(q)); return mix(len[i], len[i + 1], q - i); }, gap = o.gap || 0, ang = u => -PI + gap + u * 2 * (PI - gap);      // u 0 .. 1: once around, the seam is in front
    const f = (u, v) => { const a = ang(u), [r, y] = at(v), front = 0.5 - 0.5 * cos(a), k = o.drop ? o.drop(front, v) : 0, wide = 1 + (o.open ? o.open(front, v) : 0); return [(o.x ?? -0.008) - r * (o.sx || 1) * cos(a) * wide, y - k, r * (o.sz || 1.02) * sin(a)]; };
    const m = T.weave(f, (u, v) => [ang(u) * 0.075 * U, w(v)], o.nu || 20, (prof.length - 1) * (o.nv || 1), { place: neckAt, axis: v => { const mids = prof.reduce((s, p) => [s[0] + p[0] / prof.length, s[1] + p[1] / prof.length], [0, 0]); return [o.x ?? -0.008, mids[1], 0]; } });
    // directions: out of the cloth, i.e. to the right of the profile as it runs up outside and down inside
    m.N = m.V.map((p, i) => { const nu = o.nu || 20, nv = (prof.length - 1) * (o.nv || 1), u = (i % (nu + 1)) / nu, v = Math.floor(i / (nu + 1)) / nv, e = 0.004, A = neckAt(...f(min(1, u + e), v)), C = neckAt(...f(max(0, u - e), v)), D = neckAt(...f(u, min(1, v + e))), E = neckAt(...f(u, max(0, v - e))); return S.unit(S.cross(S.sub(A, C), S.sub(D, E))); });
    const mid = m.V.length >> 3, c0 = neckAt(o.x ?? -0.008, prof[0][1], 0); if (S.dot(m.N[mid % ((o.nu || 20) + 1)], S.sub(m.V[mid % ((o.nu || 20) + 1)], c0)) < 0) m.N = m.N.map(n => S.mul(n, -1));
    m.T = m.T.map(t => { const g = S.cross(S.sub(m.V[t[1]], m.V[t[0]]), S.sub(m.V[t[2]], m.V[t[0]])); return S.dot(g, S.add(S.add(m.N[t[0]], m.N[t[1]]), m.N[t[2]])) < 0 ? [t[0], t[2], t[1]] : t; });
    T.put(b, m, look, around, { node: 'Jacket', single: true }); return m;
  }
  // a hood lying on his shoulders
  function hood(b, look, o = {}) {
    const k = o.big || 1, A = B.axes('neck'), e = (x, y, z, r) => S.egg(neckAt(x, y, z), r.map(v => v * k), A), sack = S.blend(0.035, e(-0.098, -0.028, 0, [0.05, 0.088, 0.112]), S.cone(neckAt(-0.085, 0.034, 0.05), neckAt(-0.03, 0.03, 0.093), 0.034 * k, 0.03 * k), S.cone(neckAt(-0.03, 0.03, 0.093), neckAt(0.052, -0.004, 0.066), 0.03 * k, 0.025 * k), S.cone(neckAt(0.052, -0.004, 0.066), neckAt(0.088, -0.05, 0.022), 0.025 * k, 0.018 * k));
    const f = S.both(S.minus(sack, S.blend(0.02, e(-0.045, 0.062, 0, [0.075, 0.052, 0.073]), e(-0.085, 0.028, 0, [0.03, 0.045, 0.06])), 0.012), 0.03), at = p => { const q = B.into('neck', p); return [Math.atan2(max(0, q[2]), -q[0] - 0.01) * 0.09 * U, -q[1] * U]; };
    const m = S.carve(f, { box: [S.sub(B.J.neck, [0.24, 0.24, 0]), S.add(B.J.neck, [0.2, 0.18, 0.2])], cell: 0.0115, err: 0.0013, edge: 0.07, half: true }); T.put(b, T.dirs(T.flat(m, at), f, true), look, around, { node: 'Jacket' });
  }
  const start = (o = {}) => { const b = new K.Bike({ cloth: true }); b.file = { span: 2.2, glow: 1, width: 1024, height: 1024, scale: 3, ...o }; return b; };
  const G = (o, f) => (o.grid ? T.GRID() : f);
  // drawing something in front: the middle of the front is where the sheet begins and ends, so it is drawn on both ends. draw(g) has x 0 at the zip, seen from the front
  const front = (g, draw) => { for (const w of [1, -1]) { g.save(); g.beginPath(); g.rect(w > 0 ? 100 : -330, -80, 230, 420); g.clip(); g.translate(200 * w, 0); draw(g); g.restore(); } };
  const both = (g, draw) => { draw(g); g.save(); g.scale(-1, 1); draw(g); g.restore(); };
  const print = (g, n, x, y, w, h, o = {}) => { const i = window.Prints && window.Prints[n]; if (!i) return; g.save(); if (o.mode) g.globalCompositeOperation = o.mode; g.translate(x, y); if (o.flip) g.scale(-1, 1); g.imageSmoothingQuality = 'high'; g.drawImage(i, -w / 2, 0, w, h); g.restore(); };
  const zip = (g, x, y0, y1, o = {}) => { seam(g, [[x, y0], [x, y1]], { w: 4.6, dark: o.bed || '#0b0c10', light: 'rgba(0,0,0,0)' }); for (let y = y0; y < y1; y += 2.7) { g.fillStyle = o.teeth || '#c9d0db'; g.fillRect(x - 1.5, y, 3, 1.5); } };
  const zipAt = (g, a, b, o = {}) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - PI / 2); zip(g, 0, 0, l, o); panel(g, [[-2.2, -3], [2.2, -3], [2.6, 7], [0, 10], [-2.6, 7]], o.pull || '#d9dfe8', { deep: 1.6, high: 0.8, ink: 1 }); g.restore(); };
  const buckle = (g, x, y, w, h, c = '#cfd6e1') => { panel(g, [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], c, { deep: 2, high: 1.2, ink: 1.4 }); shape(g, [[x - w * 0.5, y - h * 0.5], [x + w * 0.5, y - h * 0.5], [x + w * 0.5, y + h * 0.5], [x - w * 0.5, y + h * 0.5]], '#14161c'); brush(g, [[x - w * 0.8, y], [x + w * 0.5, y]], 1.5, c); };
  const strips = (g, x0, x1, y0, y1, c, bands) => { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); for (const [a, h, k] of bands) { g.fillStyle = k; g.fillRect(x0, y0 + a, x1 - x0, h); } for (let x = x0; x < x1; x += 3.2) { g.fillStyle = 'rgba(4,6,14,0.42)'; g.fillRect(x, y0, 1.2, y1 - y0); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 1.5, y0, 0.7, y1 - y0); } seam(g, [[x0, y0], [x1, y0]], { w: 1.8 }); };
  const hemline = (g, y, c = '#0b0c10') => { g.fillStyle = c; g.fillRect(-260, y, 520, 60); };

  // ---------------------------------------------------------------- VOLT: black leather, lightning on the back
  function volt(o) {
    const b = start(), leather = '#22252d', gold = '#f7c31b', Z = [[62, 17], [-50, 112], [-4, 108], [-57, 181], [55, 80], [9, 84]];
    const skin = (g, box, n) => { wash(g, box, leather); grain(g, box, n, 380); };
    const trunk = g => {
      skin(g, [-220, -40, 220, 230], 41);
      both(g, h => { sheen(h, [[30, 30], [54, 60, 's'], [48, 104]], 15, 0.2); sheen(h, [[24, 128], [48, 150, 's'], [40, 184]], 12, 0.16); sheen(h, [[84, 110], [96, 140, 's'], [88, 180]], 12, 0.2); for (const [p, w] of [[[[72, 78], [56, 92, 's'], [38, 92]], 3], [[[80, 100], [66, 118, 's'], [40, 122]], 3], [[[90, 120], [74, 146, 's'], [50, 152]], 3], [[[118, 96], [110, 124, 's'], [116, 156]], 3], [[[20, 186], [40, 176, 's'], [66, 178]], 2.6]]) fold(h, p, w); seam(h, [[0, 6], [40, 9, 's'], [84, 2]], { w: 2 }); stitch(h, [[0, 9.5], [40, 12.5, 's'], [84, 5.5]]); seam(h, [[66, 6], [70, 50, 's'], [80, 190]], { w: 1.8 }); zipAt(h, [64, 140], [57, 178]); });
      shape(g, Z.map(p => [p[0] + 1.2, p[1] + 3.4]), '#0b0c10'); shape(g, Z, gold); within(g, Z, () => { shape(g, [[62, 17], [9, 84], [55, 80], [-57, 181], [-20, 181], [80, 80], [40, 70]], '#e09a06'); for (const [p, w] of [[[[48, 34], [-28, 102]], 3.6], [[[24, 62], [-6, 92]], 2], [[[26, 90], [-30, 150]], 3]]) brush(g, p, [0.4, w, 0.4], '#ffe98a'); }); trace(g, Z); g.lineWidth = 2.4; g.lineJoin = 'miter'; g.strokeStyle = '#0b0c10'; g.stroke();
      front(g, h => {
        sheen(h, [[-40, 70], [-34, 110, 's'], [-44, 160]], 13, 0.22); sheen(h, [[44, 80], [38, 120, 's'], [46, 160]], 12, 0.2); for (const [p, w] of [[[[-70, 96], [-52, 108, 's'], [-30, 104]], 3], [[[74, 100], [56, 114, 's'], [30, 112]], 3], [[[-60, 150], [-40, 160, 's'], [-16, 156]], 2.8], [[[60, 152], [42, 166, 's'], [18, 164]], 2.8]]) fold(h, p, w);
        zipAt(h, [-22, 56], [6, 200]); zipAt(h, [-62, 118], [-50, 164]); zipAt(h, [60, 118], [50, 164]); zipAt(h, [58, 62], [32, 88]);
        for (const [w, l] of [[-1, [[-4, 34], [-27, 4], [-46, 6], [-60, 34], [-40, 43], [-46, 58], [-20, 84]]], [1, [[-4, 34], [25, 4], [46, 6], [60, 34], [40, 45], [44, 60], [-6, 92]]]]) panel(h, l, '#2b2f39', { deep: 5, high: 2.6, ink: 2.2, light: '#59617a', over: () => { stitch(h, l.map(p => [p[0] * 0.93, p[1] * 0.95 + 2])); disc(h, 47 * w, 27, 2.6, '#cfd6e1'); disc(h, 36 * w, 53, 2.6, '#cfd6e1'); } });
      });
      // belt
      g.fillStyle = '#1a1c23'; g.fillRect(-240, 190, 480, 40); for (const y of [190, 209]) seam(g, [[-240, y], [240, y]], { w: 2 }); for (let x = -190; x <= 190; x += 15) disc(g, x, 199.5, 2, '#5d6577'); for (const x of [-70, 70]) buckle(g, x, 199.5, 9, 7.4); hemline(g, HEM - 1);
    };
    const sleeve = (g, box) => {
      skin(g, box, 43); sheen(g, [[-8, 88], [-2, 112, 's'], [-10, 136]], 12, 0.24); sheen(g, [[-4, 154], [4, 180, 's'], [-2, 208]], 12, 0.22);
      for (const [p, w] of [[[[70, 14], [48, 34, 's'], [30, 44]], 3], [[[-76, 86], [-52, 98, 's'], [-26, 98]], 3], [[[72, 88], [50, 98, 's'], [30, 96]], 3], [[[-70, 118], [-44, 128, 's'], [-16, 122]], 3.2], [[[74, 126], [52, 136, 's'], [24, 130]], 3.2], [[[-60, 150], [-40, 160, 's'], [-14, 156]], 2.8], [[[66, 160], [46, 170, 's'], [20, 168]], 2.8], [[[-64, 186], [-44, 194, 's'], [-20, 190]], 2.6]]) fold(g, p, w);
      for (let i = 0; i < 4; i++) { const y = 24 + i * 12.5, q = [[-44, y + 4], [-8, y - 3], [13, y - 3], [13, y + 5], [-8, y + 5], [-44, y + 12]]; panel(g, q, gold, { deep: 2.4, high: 1.4, ink: 1.8, shade: '#d08e04', light: '#ffe98a' }); }
      panel(g, [[24, -30], [31, -30], [31, 40, 's'], [22, 96, 's'], [15, 140, 's'], [16, 180], [18, 240], [11, 240], [9, 180], [8, 140, 's'], [15, 96, 's'], [24, 40, 's']], gold, { deep: 2, high: 1, ink: 1.8, shade: '#d08e04', light: '#ffe98a' });
      zipAt(g, [56, 168], [52, 204]); for (const y of [END - 27, END - 11]) { g.fillStyle = '#181a20'; g.fillRect(-120, y - 5, 240, 10); seam(g, [[-120, y - 5], [120, y - 5]]); seam(g, [[-120, y + 5], [120, y + 5]]); buckle(g, 34, y, 7, 5.6); } hemline(g, END - 1);
    };
    sew(b, { body: y => mix(0.009, 0.013, step(20, 120, y)) - 0.004 * step(182, 190, y), arm: s => 0.009 + 0.005 * step(0.33, 0.45, s) - 0.003 * step(0.5, 0.53, s) }, { trunk: G(o, trunk), sleeve: G(o, sleeve) });
    b.sheet('collar', G(o, (g, box) => { wash(g, box, '#2b2f39'); sheen(g, [[-60, 14], [0, 9, 's'], [60, 14]], 6, 0.4); sheen(g, [[-92, 16], [-70, 12]], 5, 0.4); stitch(g, [[-110, 3], [110, 3]]); for (const x of [-84, 84]) disc(g, x, 8, 2.4, '#cfd6e1'); g.fillStyle = '#14161c'; g.fillRect(-120, 32, 240, 60); }));
    collar(b, [[0.112, -0.03], [0.104, 0.0], [0.09, 0.034], [0.083, 0.044], [0.076, 0.036], [0.074, -0.02]], 'collar', { gap: 0.36, sz: 1.06, drop: (f, v) => 0.05 * f ** 3 }); return b;
  }

  // satin: soft shadows and hard lights
  const satin = (g, box, base, hi, lo, seed, n = 26) => { wash(g, box, base); const r = dice(seed); for (let i = 0; i < n; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]), l = r(22, 52), t = r(-16, 16); brush(g, [[x, y], [x + t, y + l / 2, 's'], [x + t * 0.5, y + l]], [0.3, r(6, 13), 0.3], alpha(lo, 0.5)); } for (let i = 0; i < n; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]), l = r(16, 40), t = r(-14, 14); brush(g, [[x, y], [x + t, y + l / 2, 's'], [x + t * 0.4, y + l]], [0.2, r(1.6, 4.4), 0.2], alpha(hi, r(0.35, 0.8))); } };

  // ---------------------------------------------------------------- DRAGON: navy satin bomber, cream sleeves, a dragon on the back
  function dragon(o) {
    const b = start(), navy = '#17275f', dark = '#0d1740', cream = '#ecd6a9', gold = '#e8b340', bands = [[4, 3.6, gold], [11, 3.6, gold]];
    const trunk = g => {
      satin(g, [-220, -40, 220, 230], navy, '#4466bd', dark, 17, 34);
      both(g, h => { const R = [[26, -30], [38, 0, 's'], [62, 36, 's'], [74, 70], [80, 104], [150, 104], [146, 66, 's'], [158, 30, 's'], [176, -8], [180, -30]]; panel(h, R, cream, { deep: 6, high: 0, ink: 2, shade: '#c9a877', art: () => { for (const [p, w] of [[[[70, 20], [96, 30, 's'], [120, 20]], 3], [[[80, 46], [104, 58, 's'], [132, 44]], 3], [[[84, 78], [106, 84, 's'], [134, 76]], 3]]) fold(h, p, w, { dark: '#b08c58', light: alpha('#fff6dd', 0.9) }); } }); seam(h, [[26, -30], [38, 0, 's'], [62, 36, 's'], [74, 70], [80, 104]], { w: 2.6, dark: gold, light: '#6d4a10' }); });
      print(g, 'dragon', 0, 10, 116, 172);
      front(g, h => { zip(h, 0, -30, HEM, { teeth: '#ffe39a', bed: '#8a6412' }); panel(h, [[-2.6, 6], [2.6, 6], [3, 18], [0, 22], [-3, 18]], gold, { deep: 2, high: 1, ink: 1.2 }); print(h, 'dragonet', -29, 40, 44, 53); print(h, 'dragonet', 29, 40, 44, 53, { flip: true }); for (const w of [1, -1]) { seam(h, [[44 * w, 132], [56 * w, 174]], { w: 4.4, dark: gold, light: '#8a6412' }); seam(h, [[44 * w, 132], [56 * w, 174]], { w: 1.2, light: 'rgba(0,0,0,0)' }); } });
      strips(g, -240, 240, 192, HEM + 1, '#121e4c', bands); hemline(g, HEM - 0.5);
    };
    const sleeve = (g, box) => {
      satin(g, box, cream, '#fff8e4', '#c29c66', 23, 20); panel(g, [[12, -40], [40, -40], [36, 40, 's'], [24, 100, 's'], [16, 140], [16, 250], [2, 250], [3, 140, 's'], [8, 100, 's'], [16, 40, 's']], navy, { deep: 4, high: 1.6, ink: 0.8, shade: dark, light: '#4466bd' });
      for (const p of [[[12, -40], [16, 40, 's'], [8, 100, 's'], [3, 140], [2, 250]], [[40, -40], [36, 40, 's'], [24, 100, 's'], [16, 140], [16, 250]]]) seam(g, p, { w: 2.2, dark: gold, light: '#8a6412' });
      for (const [p, w] of [[[[-76, 88], [-52, 102, 's'], [-22, 98]], 3.4], [[[-72, 118], [-44, 130, 's'], [-10, 122]], 3.6], [[[-66, 150], [-42, 162, 's'], [-12, 156]], 3.2], [[[72, 126], [54, 136, 's'], [30, 130]], 3], [[[70, 96], [54, 104, 's'], [36, 98]], 3], [[[-64, 184], [-42, 192, 's'], [-14, 186]], 3]]) fold(g, p, w, { dark: '#a98552', light: alpha('#fff8e4', 0.95) });
      strips(g, -140, 140, END - 20, END + 1, '#121e4c', bands); hemline(g, END - 0.5);
    };
    sew(b, { body: y => 0.01 + 0.011 * step(60, 130, y) + 0.006 * step(150, 184, y) - 0.017 * step(187, 193, y), arm: s => 0.011 + 0.009 * step(0.32, 0.46, s) - 0.01 * step(WRIST - 0.075, WRIST - 0.063, s) }, { trunk: G(o, trunk), sleeve: G(o, sleeve) });
    b.sheet('collar', G(o, (g, box) => strips(g, -120, 120, -4, box[3] + 10, '#121e4c', [[8, 3.6, gold], [15, 3.6, gold]])));
    collar(b, [[0.098, -0.034], [0.094, 0.0], [0.09, 0.022], [0.084, 0.027], [0.078, 0.018], [0.076, -0.02]], 'collar', { drop: (f, v) => 0.03 * f ** 3 }); return b;
  }

  // ---------------------------------------------------------------- ONI: red hoodie with a demon mask
  function oni(o) {
    const b = start(), red = '#8a1c26', low = '#5c0f18', black = '#1d1f26', rib = [];
    const cloth = (g, box, c, lo, hi, seed) => { wash(g, box, c); const r = dice(seed); for (let i = 0; i < 26; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]), l = r(20, 44), t = r(-14, 14); brush(g, [[x, y], [x + t, y + l / 2, 's'], [x + t * 0.4, y + l]], [0.3, r(5, 11), 0.3], alpha(lo, 0.42)); } for (let i = 0; i < 12; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]); brush(g, [[x, y], [x + r(-8, 8), y + r(18, 34)]], [0.3, r(3, 7), 0.3], alpha(hi, 0.4)); } };
    const trunk = g => {
      cloth(g, [-220, -40, 220, 230], red, low, '#b5303c', 51);
      both(g, h => { panel(h, [[74, 74], [104, 70], [112, 120, 's'], [106, 196], [78, 196], [84, 130, 's']], black, { deep: 5, high: 2, ink: 2, light: '#4a5264' }); panel(h, [[150, -40], [214, -40], [186, -4, 's'], [160, 34, 's'], [146, 78], [140, 96], [128, 80], [136, 20]], black, { deep: 5, high: 2, ink: 2, light: '#4a5264' }); for (const [p, w] of [[[[70, 80], [56, 98, 's'], [44, 100]], 3], [[[82, 150], [70, 166, 's'], [54, 168]], 3], [[[120, 110], [132, 126, 's'], [150, 124]], 3], [[[118, 150], [134, 166, 's'], [160, 162]], 3]]) fold(h, p, w, { dark: '#3d0910', light: alpha('#d9525c', 0.5) }); });
      print(g, 'oni', 0, 14, 122, 168);
      front(g, h => { zip(h, 0, -30, HEM, { teeth: '#8d97aa' }); panel(h, [[-2.4, 10], [2.4, 10], [2.8, 22], [0, 25], [-2.8, 22]], '#c9d0db', { deep: 2, high: 1, ink: 1.2 }); for (const w of [1, -1]) { panel(h, [[34 * w, 124], [48 * w, 118], [58 * w, 162], [44 * w, 168]], '#7a1822', { deep: 3, high: 1.4, ink: 1.8, shade: low }); disc(h, 46 * w, 144, 2.2, '#c9d0db'); brush(h, [[15 * w, 6], [18 * w, 40, 's'], [16 * w, 74]], [2.6, 2.6, 2.6], '#0b0c10'); brush(h, [[15 * w, 6], [18 * w, 40, 's'], [16 * w, 72]], [1.1, 1.1, 1.1], '#4a5264'); panel(h, [[14 * w, 72], [18 * w, 72], [17.6 * w, 83], [14.4 * w, 83]], '#c9d0db', { deep: 1.4, high: 0.7, ink: 1 }); } });
      strips(g, -240, 240, 191, HEM + 1, black, rib); hemline(g, HEM - 0.5);
    };
    const sleeve = (g, box) => {
      cloth(g, box, red, low, '#b5303c', 53); panel(g, [[4, -60], [160, -60], [160, 260], [2, 260], [4, 140, 's'], [-2, 90, 's'], [6, 30, 's']], black, { deep: 6, high: 2.4, ink: 2.2, light: '#59617a', over: () => { sheen(g, [[24, 40], [22, 80, 's'], [14, 118]], 9, 0.24); sheen(g, [[18, 160], [22, 186, 's'], [16, 206]], 9, 0.24); } });
      for (const [p, w] of [[[[-76, 86], [-54, 100, 's'], [-24, 96]], 3.4], [[[-72, 116], [-46, 130, 's'], [-12, 122]], 3.6], [[[-66, 150], [-42, 162, 's'], [-12, 156]], 3.2], [[[-62, 182], [-42, 192, 's'], [-14, 186]], 3]]) fold(g, p, w, { dark: '#3d0910', light: alpha('#d9525c', 0.5) });
      for (const [p, w] of [[[[70, 96], [48, 106, 's'], [18, 100]], 3], [[[72, 128], [50, 138, 's'], [18, 130]], 3.2], [[[66, 160], [46, 170, 's'], [18, 164]], 3]]) fold(g, p, w);
      strips(g, -140, 140, END - 21, END + 1, black, rib); hemline(g, END - 0.5);
    };
    sew(b, { body: y => 0.011 + 0.01 * step(60, 130, y) + 0.005 * step(150, 184, y) - 0.016 * step(186, 192, y), arm: s => 0.011 + 0.009 * step(0.32, 0.46, s) - 0.01 * step(WRIST - 0.078, WRIST - 0.066, s) }, { trunk: G(o, trunk), sleeve: G(o, sleeve) });
    b.sheet('hood', G(o, (g, box) => { cloth(g, box, black, '#0d0e12', '#4a5264', 57); seam(g, [[0, box[1] - 5], [0, box[3] + 5]], { w: 2 }); for (const [p, w] of [[[[20, -6], [44, 6, 's'], [70, 2]], 3], [[[12, 14], [40, 26, 's'], [74, 20]], 3], [[[80, -4], [92, 8, 's'], [106, 10]], 2.6]]) fold(g, p, w); sheen(g, [[14, -8], [30, -2, 's'], [50, -10]], 6, 0.36); sheen(g, [[24, 8], [44, 14, 's'], [60, 10]], 6, 0.26); })); hood(b, 'hood'); return b;
  }

  // ---------------------------------------------------------------- SAKURA: white kimono jacket, blossoms, red moon, wide sleeves, a sash
  function sakura(o) {
    const b = start(), white = '#f3f2f0', grey = '#c3c6d2', wine = '#a51f41', pink = '#f3a9bd';
    const cloth = (g, box, seed) => { wash(g, box, white); const r = dice(seed); for (let i = 0; i < 16; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]), l = r(24, 56), t = r(-10, 10); shape(g, [[x, y], [x + 5 + t, y + l / 2, 's'], [x + t, y + l], [x - 1 + t * 0.6, y + l / 2, 's']], alpha(grey, 0.5)); } };
    const flower = (g, x, y, r, a = 0) => { for (let i = 0; i < 5; i++) { const q = a + i * PI * 2 / 5; disc(g, x + cos(q) * r * 0.62, y + sin(q) * r * 0.62, r * 0.5, i % 2 ? '#f7bccb' : '#f3a4ba'); } disc(g, x, y, r * 0.26, '#c8335a'); for (let i = 0; i < 5; i++) { const q = a + 0.6 + i * PI * 2 / 5; brush(g, [[x, y], [x + cos(q) * r * 0.55, y + sin(q) * r * 0.55]], [0.6, 0.6, 0.4], '#c8335a'); } };
    const trunk = g => {
      cloth(g, [-220, -40, 220, 240], 61); both(g, h => { for (const [p, w] of [[[[76, 84], [60, 104, 's'], [40, 106]], 2.6], [[[84, 130], [70, 150, 's'], [44, 156]], 2.6], [[[116, 100], [130, 118, 's'], [150, 116]], 2.6], [[[24, 150], [30, 172], [28, 190]], 2.2]]) fold(h, p, w, { dark: '#9a9fb2', light: alpha('#ffffff', 0.9) }); });
      g.save(); g.beginPath(); g.rect(-86, 14, 172, 160); g.clip(); g.beginPath(); g.moveTo(-82, 30); g.lineTo(26, 30); g.lineTo(26, 6); g.lineTo(90, 6); g.lineTo(90, 178); g.lineTo(-82, 178); g.closePath(); g.clip(); print(g, 'sakura', 4, 8, 152, 180, { mode: 'multiply' }); g.restore();
      front(g, h => { const band = [[-30, -40], [-46, -40], [-40, -8], [34, 120], [38, 260], [54, 260], [50, 116], [-22, -12]]; shape(h, [[-20, -40], [60, -40], [40, 0], [4, 62], [-22, -10]], '#dfe2ea'); panel(h, [[30, -40], [46, -40], [40, -8], [8, 52], [0, 38], [22, -12]], wine, { deep: 2.6, high: 1.2, ink: 2, shade: '#6d1028' }); panel(h, band, wine, { deep: 2.6, high: 1.2, ink: 2, shade: '#6d1028' }); fold(h, [[-60, 84], [-40, 96, 's'], [-14, 92]], 2.4, { dark: '#9a9fb2', light: '#ffffff' }); fold(h, [[70, 90], [58, 100, 's'], [50, 98]], 2.4, { dark: '#9a9fb2', light: '#ffffff' }); });
      hemline(g, 233, '#8f94a8'); g.fillStyle = alpha(grey, 0.6); g.fillRect(-240, 196, 480, 12); for (let i = -9; i <= 9; i++) flower(g, i * 21 + 6, 220 + (i % 2) * 4, 5.4, i);
    };
    const sleeve = (g, box) => { cloth(g, box, 67); for (const [p, w] of [[[[-76, 84], [-54, 100, 's'], [-26, 96]], 2.8], [[[-80, 118], [-50, 134, 's'], [-14, 126]], 3], [[[72, 100], [50, 112, 's'], [20, 106]], 2.8], [[[74, 130], [50, 142, 's'], [18, 134]], 3], [[[-70, 160], [-60, 184, 's'], [-64, 214]], 2.6], [[[50, 160], [44, 186, 's'], [48, 214]], 2.6]]) fold(g, p, w, { dark: '#9a9fb2', light: alpha('#ffffff', 0.9) }); const r = dice(5); for (let i = 0; i < 26; i++) { const x = r(-150, 150), y = END - r(4, 44) * r(0.4, 1); flower(g, x, y, r(3.4, 7), i); } g.fillStyle = wine; g.fillRect(-200, END - 6, 400, 5); seam(g, [[-200, END - 6], [200, END - 6]], { w: 1.4 }); hemline(g, END - 1, '#6d1028'); };
    // wide sleeves that hang down from the forearm
    const elbow = B.J.foreR, wrist = B.J.handR, dn = [0, -1, 0], mid = S.lerp(elbow, wrist, 0.55), bell = S.blend(0.06, S.cone(S.off(elbow, dn, 0.014), S.off(wrist, dn, 0.05), 0.068, 0.092), S.cone(S.off(mid, dn, 0.055), S.off(wrist, dn, 0.105), 0.045, 0.066));
    const J = sew(b, { extra: [bell], hem: 234, lap: 0.014, under: '#8f94a8', mouth: 0.72, inner: '#7a1430', body: y => 0.012 + 0.007 * step(80, 150, y) - 0.011 * step(158, 172, y) + 0.02 * step(194, 226, y), arm: s => 0.012 + 0.011 * step(0.3, 0.45, s) }, { trunk: G(o, trunk), sleeve: G(o, sleeve) });
    // sash around the waist, tied behind
    b.sheet('sash', G(o, (g, box) => { wash(g, box, '#e4e5ec'); for (const y of [177, 184, 191]) { fold(g, [[box[0] - 10, y], [90, y + 1.6, 's'], [box[2] + 10, y]], 1.8, { dark: '#9398ac', light: '#ffffff' }); } g.fillStyle = wine; g.fillRect(box[0] - 20, 181.6, box[2] - box[0] + 40, 5); seam(g, [[box[0] - 10, 181.6], [box[2] + 10, 181.6]], { w: 1.3 }); seam(g, [[box[0] - 10, 186.6], [box[2] + 10, 186.6]], { w: 1.3 }); }));
    belt(b, J, 174, 194, 0.008, 'sash', '#9398ac');
    b.sheet('ribbon', G(o, (g, box) => { wash(g, box, '#f0f0f3'); fold(g, [[-6, 0], [-4, 40, 's'], [-7, 90]], 2.4, { dark: '#9a9fb2', light: '#ffffff' }); fold(g, [[7, 10], [5, 50, 's'], [8, 90]], 2, { dark: '#b4b8c7', light: '#ffffff' }); g.fillStyle = wine; g.fillRect(-30, 78, 60, 4); g.fillRect(-30, 84, 60, 1.6); }));
    const A = B.axes('hips'), kn = p => S.add(B.at('spine', -0.142, -0.036, 0), S.add(S.mul(A[0], p[0]), S.add(S.mul(A[1], p[1]), [0, 0, p[2]])));
    const ribbon = (pts, w, look, y0 = 0) => { const at = v => { const q = v * (pts.length - 1), i = min(pts.length - 2, Math.floor(q)), t = q - i, c = [0, 1, 2].map(k => { const p0 = pts[max(0, i - 1)][k], p1 = pts[i][k], p2 = pts[i + 1][k], p3 = pts[min(pts.length - 1, i + 2)][k]; return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3); }); return c; };
      const f = (u, v) => { const p = at(v), t = S.unit(S.sub(at(min(1, v + 0.02)), at(max(0, v - 0.02)))), sd = S.unit(S.cross(t, S.unit([1, 0.4, 0.2]))), n = S.cross(sd, t), a = u * 2 * PI, W = w(v); return [0, 1, 2].map(k => p[k] + sd[k] * W * cos(a) + n[k] * 0.0045 * sin(a)); };
      const m = T.weave(f, (u, v) => [cos(u * 2 * PI) * 14, y0 + v * 90], 6, 8, { place: (...p) => kn(p), axis: at }); T.put(b, m, look, () => [['hips', 0.5], ['spine', 0.5]], { node: 'Jacket', single: true }); };
    for (const w of [1, -1]) { ribbon([[-0.004, 0.0, 0.004 * w], [-0.04, 0.034, 0.06 * w], [-0.05, 0.012, 0.115 * w], [-0.034, -0.026, 0.07 * w], [-0.008, -0.004, 0.006 * w]], v => 0.026 - 0.012 * abs(cos(v * PI)), 'ribbon'); ribbon([[-0.012, -0.004, 0.01 * w], [-0.05, -0.06, 0.03 * w], [-0.1, -0.12, 0.05 * w + 0.01], [-0.17, -0.165, 0.062 * w + 0.02 * w * w]], v => 0.013 + 0.016 * v, 'ribbon'); }
    T.put(b, T.dirs(T.flat(S.carve(S.egg(kn([-0.014, 0, 0]), [0.022, 0.026, 0.024], A), { box: [S.sub(kn([-0.014, 0, 0]), [0.05, 0.05, 0.05]), S.add(kn([-0.014, 0, 0]), [0.05, 0.05, 0.05])], cell: 0.009, err: 0.001 }), () => [0, 0]), S.egg(kn([-0.014, 0, 0]), [0.022, 0.026, 0.024], A)), wine, () => [['hips', 0.5], ['spine', 0.5]], { node: 'Jacket', single: true });
    b.sheet('collar', G(o, (g, box) => { wash(g, box, white); g.fillStyle = wine; g.fillRect(-130, 11, 260, 26); seam(g, [[-130, 11], [130, 11]], { w: 1.6 }); g.fillStyle = grey; g.fillRect(-130, 37, 260, 40); }));
    collar(b, [[0.105, -0.036], [0.1, 0.0], [0.098, 0.026], [0.093, 0.031], [0.087, 0.022], [0.084, -0.02]], 'collar', { gap: 0.3, drop: (f, v) => 0.07 * f ** 2.4 }); return b;
  }

  // ---------------------------------------------------------------- NEON: black tech jacket; every line shines in your colour
  const NT = [[[[0, 128], [0, 230]], 6], [[[0, 118], [46, 34], [22, 34]], 5.4], [[[0, 88], [27, 46]], 3.4], [[[70, -10], [62, 22], [74, 60], [74, 96], [54, 132], [54, 230]], 5.4], [[[98, 104], [98, 150], [84, 170], [84, 230]], 4]], NS = [[[[-20, -40], [-20, 34], [-4, 58], [-4, 106], [4, 130], [4, 172], [-8, 190], [-8, 240]], 5.6], [[[14, 40], [22, 54], [22, 84], [14, 96]], 3.4], [[[-26, 150], [-26, 200]], 3.4]], NF = [[[[6, -40], [6, 230]], 3.6], [[[-6, -40], [-6, 230]], 3.6], [[[-47, -12], [-39, 38], [-22, 54]], 4], [[[47, -12], [39, 38], [22, 54]], 4]];
  function neonJacket(o) {
    const b = start(), black = '#1c2028', mid = '#2a303b', half = L2 => g => both(g, h => L2(h));
    const strap = (g, a, c, w = 8.5) => { const d = S.unit([c[0] - a[0], c[1] - a[1], 0]), n = [-d[1] * w / 2, d[0] * w / 2], q = [[a[0] + n[0], a[1] + n[1]], [c[0] + n[0], c[1] + n[1]], [c[0] - n[0], c[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]; shape(g, q.map(p => [p[0] + 1, p[1] + 3]), alpha('#000000', 0.5)); panel(g, q, '#3b424f', { deep: 2.4, high: 1.4, ink: 1.8, light: '#7d8aa3' }); for (const k of [0.32, -0.32]) stitch(g, [[a[0] + n[0] * 2 * k, a[1] + n[1] * 2 * k], [c[0] + n[0] * 2 * k, c[1] + n[1] * 2 * k]], alpha('#9aa6bd', 0.6)); };
    const trunk = g => {
      wash(g, [-220, -40, 220, 230], black); grain(g, [-220, -40, 220, 230], 71, 380);
      both(g, h => { panel(h, [[8, 20], [56, 20], [66, 62], [64, 98], [44, 128], [44, 186], [6, 186], [6, 132]], mid, { deep: 5, high: 2, ink: 1.6, light: '#56617a' }); for (const [p, w] of [[[[80, 110], [92, 130, 's'], [86, 160]], 3], [[[112, 100], [124, 120, 's'], [148, 116]], 3], [[[40, 150], [28, 164], [10, 166]], 2.6]]) fold(h, p, w); });
      both(g, h => lit(h, NT)); front(g, h => { panel(h, [[-58, 70], [-20, 66], [-20, 150], [-58, 146]], mid, { deep: 4, high: 2, ink: 1.6, light: '#56617a' }); panel(h, [[58, 70], [20, 66], [20, 150], [58, 146]], mid, { deep: 4, high: 2, ink: 1.6, light: '#56617a' }); lit(h, NF); zip(h, 0, -30, HEM, { teeth: '#59617a' }); strap(h, [-45, -2], [44, 120]); strap(h, [45, -2], [-44, 120]); panel(h, [[-10, 54], [0, 46], [10, 54], [10, 66], [0, 74], [-10, 66]], '#59657c', { deep: 3, high: 1.6, ink: 1.6, light: '#cdd7e8' }); });
      strap(g, [-76, 10], [72, 156]); strap(g, [76, 10], [-72, 156]); panel(g, [[-12, 85], [0, 73], [12, 85], [0, 97]], '#59657c', { deep: 3, high: 1.8, ink: 1.8, light: '#cdd7e8' });
      hemline(g, HEM - 0.5);
    };
    const trunkYou = g => { both(g, h => glow(NT)(h)); front(g, h => glow(NF)(h)); g.save(); g.shadowBlur = 0; g.fillStyle = '#000'; for (const [a, c] of [[[-76, 10], [72, 156]], [[76, 10], [-72, 156]]]) { trace(g, [a, c], false); g.lineWidth = 9; g.lineCap = 'butt'; g.strokeStyle = '#000'; g.stroke(); } shape(g, [[-13, 85], [0, 72], [13, 85], [0, 98]], '#000'); g.restore(); };
    const sleeve = (g, box) => {
      wash(g, box, black); grain(g, box, 73, 340); panel(g, [[-34, -40], [-6, -40], [-6, 30], [10, 54], [10, 108], [16, 132], [16, 176], [4, 194], [4, 250], [-20, 250], [-20, 186], [-10, 168], [-10, 134], [-18, 110], [-18, 62], [-34, 38]], mid, { deep: 4, high: 2, ink: 1.6, light: '#56617a' });
      for (const [p, w] of [[[[-74, 88], [-52, 102, 's'], [-26, 98]], 3], [[[72, 98], [52, 110, 's'], [26, 106]], 3], [[[-70, 120], [-48, 132, 's'], [-20, 126]], 3.2], [[[72, 130], [52, 140, 's'], [26, 134]], 3.2], [[[64, 164], [46, 172, 's'], [24, 168]], 2.8]]) fold(g, p, w);
      lit(g, NS); g.fillStyle = '#12151b'; g.fillRect(-160, END - 18, 320, 60); seam(g, [[-160, END - 18], [160, END - 18]]); panel(g, [[-16, END - 16], [22, END - 16], [22, END - 3], [-16, END - 3]], '#3b424f', { deep: 2.4, high: 1.4, ink: 1.6, light: '#7d8aa3' }); hemline(g, END - 0.5);
    };
    const J = sew(b, { body: y => 0.011 + 0.007 * step(60, 130, y) - 0.006 * step(150, 176, y), arm: s => 0.011 + 0.006 * step(0.32, 0.46, s) - 0.006 * step(WRIST - 0.08, WRIST - 0.068, s) }, { trunk: G(o, trunk), trunkYou: o.grid ? null : trunkYou, sleeve: G(o, sleeve), sleeveYou: o.grid ? null : glow(NS) });
    // belt with two bags
    const at = B.at('spine', -0.098, -0.046, 0.142), ax = B.axes('spine'), out = S.unit(S.dirOf(J.f, at)), up = S.unit(S.off(ax[1], out, -S.dot(ax[1], out))), bag = S.blend(0.004, S.block(S.off(at, out, 0.012), [0.04, 0.03, 0.02], 0.011, [S.cross(up, out), up, out]), S.block(S.off(S.off(at, out, 0.017), up, 0.02), [0.042, 0.016, 0.019], 0.008, [S.cross(up, out), up, out]));
    b.sheet('belt', G(o, (g, box) => { wash(g, box, '#39414e'); for (const y of [176.6, 187.4]) stitch(g, [[box[0] - 10, y], [box[2] + 10, y]], alpha('#9aa6bd', 0.7)); panel(g, [[-15, 173], [15, 173], [15, 191], [-15, 191]], '#69758c', { deep: 2.6, high: 1.6, ink: 1.6, light: '#cdd7e8' }); for (const x of [30, 118, 150]) panel(g, [[x - 4, 173], [x + 4, 173], [x + 4, 191], [x - 4, 191]], '#69758c', { deep: 2, high: 1.2, ink: 1.4, light: '#cdd7e8' }); }));
    belt(b, J, 174, 190, 0.0065, 'belt');
    T.put(b, T.dirs(T.flat(S.carve(bag, { box: [S.sub(at, [0.08, 0.08, 0.07]), S.add(at, [0.08, 0.08, 0.08])], cell: 0.0085, err: 0.0012, edge: 0.06 }), () => [0, 0]), bag), '#434b5a', around, { node: 'Jacket' });
    const HL = [[[[0, -30], [0, 40]], 4.6], [[[30, -30], [40, 4], [70, 16]], 3.6]]; b.sheet('hood', G(o, (g, box) => { wash(g, box, '#232833'); grain(g, box, 77, 120); for (const [p, w] of [[[[20, -6], [44, 6, 's'], [70, 2]], 3], [[[12, 14], [40, 26, 's'], [74, 20]], 3]]) fold(g, p, w); sheen(g, [[14, -8], [30, -2, 's'], [50, -10]], 6, 0.3); lit(g, HL); }), o.grid ? null : glow(HL)); hood(b, 'hood', { big: 0.95 }); return b;
  }

  window.Jackets = { volt: (o = {}) => volt(o), dragon: (o = {}) => dragon(o), oni: (o = {}) => oni(o), sakura: (o = {}) => sakura(o), neon: (o = {}) => neonJacket(o) };
  window.Sew = { sew, belt, rim, collar, hood, start, G, front, both, print, zip, zipAt, buckle, strips, hemline, HEM, END, noLeg, around, neckAt, sleeveW };
})();
