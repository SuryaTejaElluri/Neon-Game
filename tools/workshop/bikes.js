// =====================================================================
// Bike workshop, part 3: the bikes. Every shape is traced from a drawing of the bike seen from its right side:
// `photo(...)` turns a spot on that drawing into paper units (see kit.js). `rig(...)` is the shared machine
// (engine, frame, fork, wheels, handlebar); each bike brings its own panels, tail, nose and paint.
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, P = window.Paint, { TAU, mix, line, both, plate, solid, skin, tube, drum, lathe, spin, spot, lining } = K;
  const { INK, blend, alpha, cel, fade, flare, brush, bolt, neon, shape, within, crescent, disc, ring, gloss, screw, vent, dice } = P;
  // our bikes: wheel radius and where the hubs are (metres). Nose at 1.26, tail end at -1.25: the length the rules use
  const R = 0.43, REAR = -0.815, FRONT = 0.835;

  // Drawing -> paper. The drawings have longer wheelbases than our bikes: the parts above the wheels keep their
  // true shape and the middle is pushed together. (rx, ry) rear hub, (fx, fy) front hub, r wheel radius on the drawing.
  function photo(rx, ry, fx, fy, r) {
    const f = R * 400 / r, a = rx + 0.75 * r, b = rx + 1.3 * r, c = fx - 1.3 * r, d = fx - 0.75 * r, T = (FRONT - REAR) * 400, q = (T - 1.5 * r * f - 0.55 * r * f) / (0.55 * r + c - b);
    const ramp = (x, x0, x1, f0, f1) => { const t = x - x0, l = x1 - x0; return f0 * t + (f1 - f0) * t * t / (2 * l); };
    const X = x => { let s = REAR * 400; if (x <= a) return s + (x - rx) * f; s += (a - rx) * f; if (x <= b) return s + ramp(x, a, b, f, q); s += (f + q) / 2 * (b - a); if (x <= c) return s + (x - b) * q; s += (c - b) * q; if (x <= d) return s + ramp(x, c, d, q, f); return FRONT * 400 + (x - fx) * f; };
    const Y = (x, y) => -(mix(ry, fy, (x - rx) / (fx - rx)) + r - y) * f, one = p => [X(p[0]), Y(p[0], p[1]), ...p.slice(2)];
    return p => (Array.isArray(p[0]) ? p.map(one) : one(p));
  }
  // half width of the body (metres) over the paper: rows from top to bottom, smooth in between
  function field(xs, ys, rows) {
    const find = (l, v) => { let i = 0; while (i < l.length - 2 && v > l[i + 1]) i++; return [i, K.clamp((v - l[i]) / (l[i + 1] - l[i]))]; };
    const cr = (g, i, t, n) => { const a = g(Math.max(0, i - 1)), b = g(i), c = g(i + 1), d = g(Math.min(n - 1, i + 2)); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    return (x, y) => { const [i, t] = find(xs, x), [j, s] = find(ys, y); return cr(k => cr(q => rows[k][q], i, t, xs.length), j, s, ys.length); };
  }
  const BODY = field([-60, 20, 80, 140, 220, 300, 360], [-560, -480, -420, -360, -300, -240, -180, -120, -60], [
    [0.06, 0.07, 0.08, 0.085, 0.07, 0.04, 0.02], [0.115, 0.125, 0.14, 0.15, 0.135, 0.085, 0.03], [0.155, 0.17, 0.185, 0.2, 0.18, 0.13, 0.07],
    [0.165, 0.18, 0.2, 0.212, 0.195, 0.15, 0.1], [0.165, 0.18, 0.198, 0.208, 0.185, 0.145, 0.1], [0.155, 0.17, 0.185, 0.19, 0.17, 0.13, 0.09],
    [0.14, 0.155, 0.168, 0.17, 0.15, 0.115, 0.08], [0.12, 0.135, 0.148, 0.148, 0.13, 0.1, 0.07], [0.1, 0.112, 0.122, 0.122, 0.105, 0.085, 0.06]]);
  const on = (d = 0, k = 1) => (x, y) => BODY(x, y) * k + d;

  // cross sections, top to bottom (see kit.js)
  const SEC = {
    tank: [[0, 0], [0.5, 0], [0.8, 0.055], [0.93, 0.15, 'd'], [1, 0.3], [0.95, 0.5], [0.76, 0.78], [0.56, 1], [0, 1]],
    seat: [[0, 0.06], [0.45, 0.02], [0.8, 0], [0.96, 0.16, 'd'], [1, 0.4], [0.94, 0.75], [0.8, 1], [0, 1]],
    tail: [[0, 0], [0.5, 0], [0.84, 0], [1, 0.12, 'd'], [0.97, 0.34], [0.8, 0.72], [0.5, 1], [0, 1]],
    beak: [[0, 0], [0.16, 0.025], [0.36, 0.09], [0.56, 0.2], [0.74, 0.36], [0.88, 0.56], [0.96, 0.78], [1, 1]],
  };
  const sil = st => st.map(s => [s[0], s[1]]).concat(st.map(s => [s[2], s[3]]).reverse());       // the side view of a skin
  const paper = l => l.map(s => [s[0] * 400, -s[1] * 400, s[2] * 400, -s[3] * 400, s[4], s[5]]);   // stations given in metres
  const TANK = paper([[-0.065, 1.055, -0.05, 1.01, 0.07], [0.005, 1.145, -0.01, 0.93, 0.122], [0.085, 1.2, 0.05, 0.86, 0.158], [0.19, 1.224, 0.16, 0.89, 0.176], [0.31, 1.213, 0.28, 0.955, 0.17], [0.405, 1.175, 0.385, 1.005, 0.146], [0.465, 1.11, 0.45, 1.05, 0.1]]);

  // ---------------------------------------------------------------- the shared machine
  // d: photo [hubs, wheel radius], col (colours), geo (outlines on the drawing, over SPORT), wheel, build(T): the bike's own parts
  const SPORT = {
    core: [[596, 345], [690, 270], [840, 214], [970, 214], [1010, 262], [962, 330], [908, 385], [888, 450], [902, 545], [700, 545], [600, 520], [566, 470], [570, 400]],
    frame: [[912, 170], [845, 184], [786, 204], [698, 252], [628, 300], [590, 336], [569, 376], [565, 420], [574, 464], [600, 494], [630, 495], [634, 470], [613, 440], [609, 400], [623, 362], [660, 328], [720, 288], [790, 242], [850, 216], [912, 204]], frameScrews: [[600, 420], [592, 474], [650, 318], [760, 236], [880, 188]],
    engine: [[584, 352], [650, 326], [740, 344], [778, 400], [772, 450], [716, 490], [640, 498], [588, 495], [558, 460], [562, 400]], clutch: [665, 400, 44], covers: [[726, 446, 23], [652, 468, 17]], fins: [690, 338, 768, 14],
    swing: [[232, 458], [262, 440], [300, 434], [420, 398], [470, 386], [506, 392], [523, 424], [516, 462], [488, 478], [420, 484], [300, 491], [255, 487]], swingHole: [[338, 446], [432, 418], [456, 424], [462, 446], [440, 462], [338, 470]], axle: [263, 465],
    hanger: [[476, 350], [500, 332], [522, 336], [546, 384], [538, 404], [508, 406], [490, 388]], hangerHoles: [[500, 350], [520, 384], [504, 372]], bracket: [[498, 434], [560, 402], [574, 410], [584, 468], [566, 476], [518, 458]], bracketHole: [[526, 437], [556, 421], [565, 454]],
    stays: [[[434, 226], [598, 336]]], shock: [[512, 338], [598, 292]],
    fork: [[946, 150], [1062, 350], [1056, 340], [1094, 420], [1084, 398], [1116, 466]], frontCaliper: [[1018, 402], [1040, 396], [1050, 420], [1046, 478], [1028, 492], [1014, 470]], rearCaliper: [[262, 398], [296, 388], [312, 404], [304, 424], [270, 424]],
  };
  function rig(d) {
    const b = new K.Bike({ hubs: {} }), m = photo(...d.photo), c = d.col, S = { ...SPORT, ...d.geo }, o = k => m(S[k]);
    const T = {
      b, m, c,
      // a panel on both sides. look: base colour, or cel() options; o: z, t, b, grid, holes, glow(g)
      panel(name, pts, look, x = {}) { const q = m(pts), l = typeof look === 'string' ? { base: look } : look; b.sheet(name, g => cel(g, q, l), x.glow); const s = plate(q, { z: on(0.004), t: 0.03, b: 7, ...x, holes: x.holes && x.holes.map(m) }); b.add(both(s.face), name, x); b.add(both(s.wall), x.wall || blend(l.base, '#0b0d1c', 0.5), { fine: x.fine }); b.add(both(s.back), x.inside || '#0c0e13', { fine: x.fine }); return q; },
      // one closed body across the middle
      block(name, pts, look, x = {}) { const q = m(pts); b.sheet(name, g => cel(g, q, { ink: 0, ...(typeof look === 'string' ? { base: look } : look) }), x.glow); b.add(solid(q, x), name, x); return q; },
      // a body through cross sections. st: [top x, top y, bottom x, bottom y, half width] on the drawing (or already on paper)
      hull(name, st, look, x = {}) {
        const s = x.paper ? st : st.map(q => [...m([q[0], q[1]]), ...m([q[2], q[3]]), q[4], q[5]]), mesh = skin(s, { sub: 4, ...x });
        b.sheet(name, g => { g.fillStyle = look.base; g.fillRect(-900, -900, 1800, 900); if (!x.unroll) cel(g, sil(s), { ink: 0, high: 0, deep: 14, ...look }); if (look.top) look.top(g, s, mesh); }, x.glow && (g => x.glow(g, s, mesh)));
        b.add(mesh, name, x); if (x.open) b.add(lining(mesh), '#0e1016', { fine: true }); return mesh;
      },
    };
    // ---- behind the panels
    b.add(solid(o('core'), { w: 0.118, b: 14, grid: 110, edge: 26 }), '#101217');
    const e = c.engine || '#4a4038', [cx, cy, cr] = S.clutch, kr = 172 / d.photo[4];
    b.sheet('engine', g => enginePaint(g, S, m, c, kr)); b.add(solid(o('engine'), { w: 0.128, b: 9, grid: 80, edge: 18, pull: 0.3 }), 'engine');
    b.add(both(drum(...m([cx, cy]), cr * kr / 400, 0.12, 0.172, { n: 26, b: 0.012 })), 'engine'); for (const [x, y, r] of S.covers) b.add(both(drum(...m([x, y]), r * kr / 400, 0.12, 0.15, { n: 16, b: 0.008 })), 'engine', { fine: true });
    // ---- frame, swing arm, foot pegs, shock
    T.panel('frame', S.frame, { base: c.frame, deep: 9, high: 4, ...(d.frameLook || {}), over: g => { if (d.frameArt) d.frameArt(g, m); for (const p of S.frameScrews) screw(g, ...m(p), 3); } }, { z: on(-0.012, 0.93), t: 0.04, b: 6, glow: d.frameGlow && (g => d.frameGlow(g, m)) });
    T.panel('swing', S.swing, { base: c.swing, deep: 9, high: 5, over: g => { neon(g, m([[S.swingHole[0][0] + 2, S.swingHole[0][1]], [S.swingHole[1][0], S.swingHole[1][1] + 1]]), 2.6, c.line || c.swing, { halo: 0 }); disc(g, ...m(S.axle), 11, INK); disc(g, ...m(S.axle), 7.5, '#cbd3df'); } }, { z: 0.134, t: 0.036, b: 6, holes: [S.swingHole] });
    const metal = { base: c.plate || '#c9d0db', deep: 5, high: 3 };
    T.panel('hanger', S.hanger, { ...metal, over: g => { for (const p of S.hangerHoles) disc(g, ...m(p), 3.4, INK); } }, { z: 0.166, t: 0.016, b: 3, fine: true, edge: 10 }); T.panel('bracket', S.bracket, metal, { z: 0.172, t: 0.014, b: 3, fine: true, edge: 10, holes: S.bracketHole && [S.bracketHole] });
    b.add(both(tube([[-100, -228, 0.13], [-100, -228, 0.276]], 0.0145, { n: 8 })), '#aeb7c5', { fine: true });      // (where js/rider.js puts his feet)
    for (const [p, q] of S.stays) b.add(both(tube([[...m(p), 0.088], [...m(q), 0.115]], 0.015, { n: 8 })), c.sub || '#4c5361');
    b.sheet('spring', g => { g.fillStyle = '#17191f'; g.fillRect(-800, -800, 200, 400); for (let i = -2; i < 14; i++) brush(g, [[-705, -700 + i * 9], [-655, -696 + i * 9]], [5, 5.4, 5], c.spring || '#d99a26'); }); { const [p, q] = S.shock.map(p => m(p)); b.add(tube([[...p, 0], [...q, 0]], 0.036, { n: 14, wrap: [-700, -700, 40] }), 'spring'); b.add(tube([[mix(p[0], q[0], -0.35), mix(p[1], q[1], -0.35), 0], [mix(p[0], q[0], 1.3), mix(p[1], q[1], 1.3), 0]], 0.016, { n: 8 }), '#8d96a6'); }
    // ---- fork and brakes
    const f = o('fork'); b.add(both(tube([[...f[0], 0.1], [...f[1], 0.1]], 0.029, { n: 12 })), c.fork || '#1a1d25'); b.add(both(tube([[...f[2], 0.1], [...f[3], 0.1]], 0.021, { n: 12 })), '#d4dbe6'); b.add(both(tube([[...f[4], 0.1], [...f[5], 0.1]], [0.03, 0.026], { n: 12 })), c.forkLow || c.fork || '#1a1d25');
    b.add(both(drum(...f[5], 0.034, 0.08, 0.134, { n: 14, b: 0.006 })), '#2b303b');
    for (const [n, z] of [['frontCaliper', 0.088], ['rearCaliper', 0.1]]) { const q = o(n), x = q.reduce((s, p) => s + p[0] / q.length, 0), y = q.reduce((s, p) => s + p[1] / q.length, 0); T.panel(n, S[n], { base: c.caliper || '#a5762e', deep: 5, high: 3, over: g => { for (const s of [-1, 1]) { const u = x + (n[0] === 'f' ? 0 : s * 9), v = y + (n[0] === 'f' ? s * 17 : 0); disc(g, u, v, 7, INK); disc(g, u, v, 5.2, blend(c.caliper || '#a5762e', '#05060a', 0.35)); disc(g, u - 1, v - 1.4, 2.6, blend(c.caliper || '#a5762e', '#ffffff', 0.4)); } } }, { z, t: 0.03, b: 4, edge: 12 }); }
    // ---- cockpit: where the rider's hands are
    b.add(tube([[184, -458, -0.125], [184, -458, 0.125]], 0.024, { n: 10 }), '#20242c');
    b.add(both(tube([[182, -462, 0.1], [172, -456, 0.17], [160, -448, 0.235]], 0.015, { n: 8 })), '#3a404c', { fine: true }); b.add(both(tube([[160, -448, 0.225], [160, -448, 0.372]], 0.0215, { n: 12 })), c.grip || '#15171c'); b.add(both(tube([[160, -448, 0.366], [160, -448, 0.382]], 0.027, { n: 12 })), c.barEnd || c.line || '#8a93a3', { fine: true });
    b.add(both(tube([[176, -451, 0.2], [191, -447, 0.238], [193, -440, 0.35]], [0.009, 0.0085, 0.007], { n: 6 })), '#9aa4b4', { fine: true });      // levers, a finger's width in front of his knuckles
    b.add(both(tube([[190, -466, 0.16], [222, -474, 0.13], [236, -440, 0.09]], 0.006, { n: 5, smooth: true })), '#0d0f14', { fine: true });                       // cables
    b.sheet('tyre', (g, box) => tyrePaint(g, box, { spill: d.wheel.neon })); b.sheet('disc', discPaint({ r: 0.186, ...d.wheel.paint })); b.sheet('spoke', d.wheel.spokePaint);
    d.build(T);
    const wh = d.wheel; wheel(b, 'WheelRear', REAR, { half: 0.092, ...wh, ...wh.rear }); wheel(b, 'WheelFront', FRONT, { half: 0.074, ...wh, ...wh.front });
    return b;
  }
  function enginePaint(g, S, m, c, k) {
    const e = c.engine || '#4a4038', l = blend(e, '#ffffff', 0.28), d = blend(e, '#05060a', 0.58), q = m(S.engine), [fx, fy, tx, sl] = S.fins;
    cel(g, q, { base: blend(e, '#0b0d12', 0.5), deep: 10, high: 3 });
    for (let i = 0; i < 7; i++) { const y = fy + i * 8.5; brush(g, m([[fx + i * 4, y], [tx, y + sl]]), [2.4, 3.4, 2.4], '#07080c'); brush(g, m([[fx + i * 4, y + 3.4], [tx - 2, y + 3 + sl]]), [0.8, 1.6, 0.6], blend(e, '#ffffff', 0.12)); }
    const cover = (x, y, r, big) => {
      disc(g, x, y, r + 3.5, INK); disc(g, x, y, r, e); g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); disc(g, x + r * 0.14, y + r * 0.24, r, d); disc(g, x - 1, y - 2, r * 0.93, e); g.restore();
      if (!big) { disc(g, x + 1.5, y + 2, r * 0.66, d); disc(g, x, y, r * 0.52, l); return; }
      ring(g, x, y, r * 0.8, 2, d); for (let i = 0; i < 6; i++) { const a = TAU * i / 6 + 0.26; brush(g, [[x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36], [x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74]], [3, 4, 5], d); disc(g, x + Math.cos(a + 0.52) * r * 0.89, y + Math.sin(a + 0.52) * r * 0.89, 2, l); }
      disc(g, x, y, r * 0.34, INK); disc(g, x, y, r * 0.28, c.cover || e); disc(g, x - 1.5, y - 2, r * 0.17, blend(c.cover || e, '#ffffff', 0.35)); brush(g, [[x - r * 0.68, y - r * 0.4], [x - r * 0.36, y - r * 0.72, 's'], [x + r * 0.1, y - r * 0.84]], [0.5, 3.4, 0.5], l);
    };
    cover(...m([S.clutch[0], S.clutch[1]]), S.clutch[2] * k * 0.86, true); for (const [x, y, r] of S.covers) cover(...m([x, y]), r * k * 0.86);
  }

  // ---------------------------------------------------------------- wheels
  // o: half (tyre half width), rim, neon, gaps (the neon ring in pieces), spokes(add), disc (radius), tint
  function wheel(b, node, x, o) {
    b.node = node; b.hubs[node] = [x, R, 0];
    const h = o.half, p = [[0.294, h * 0.6], [0.312, h * 0.86], [0.345, h], [0.382, h * 0.98], [0.408, h * 0.78], [0.424, h * 0.44], [R, 0]], full = p.concat(p.slice(0, -1).reverse().map(q => [q[0], -q[1]])), L = [0];
    for (let i = 1; i < full.length; i++) L.push(L[i - 1] + Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]) * 400);
    const wave = j => { const k = j % 8; return (k > 4 ? 8 - k : k) * 14; };                       // the tread runs forth and back, no seams
    b.add(lathe(full, { n: 48, uv: (i, j) => [wave(j), L[i]] }), 'tyre');
    b.add(lathe([[0.298, h * 0.68], [0.268, h * 0.74], [0.256, h * 0.5], [0.25, 0], [0.256, -h * 0.5], [0.268, -h * 0.74], [0.298, -h * 0.68]], { n: 48 }), o.rim, { crease: 30 });
    if (o.neon) { const g = o.gaps || 0, n = g || 1; for (let k = 0; k < n; k++) { const w = o.gap || 0.06, a = TAU * k / n + (o.phase || 0) + (g ? w : 0); b.add(both(lathe([[0.274, h * 0.7], [0.277, h * 0.84], [0.291, h * 0.82], [0.294, h * 0.66]], { n: g ? Math.ceil(48 / n) : 48, from: a, to: a + TAU / n - (g ? w * 2 : 0) })), 'neon:' + o.neon); } }
    o.spokes((m, look, x) => b.add(m, look || 'spoke', x), h);
    if (o.disc) b.add(both(drum(0, 0, o.disc, h * 0.5, h * 0.6, { n: 32, b: 0.001, closed: true })), 'disc', { fine: true });
    b.add(both(drum(0, 0, 0.05, 0, h * 1.02, { n: 16, b: 0.008 })), 'disc');
    b.node = 'Body';
  }
  function tyrePaint(g, box, c = {}) {
    const w = 56, len = box[3], mid = len / 2; g.fillStyle = '#25272d'; g.fillRect(-20, -20, w + 40, len + 40);
    for (const s of [1, -1]) { const y = v => mid + s * (v - mid);
      g.fillStyle = '#34363e'; g.fillRect(-20, Math.min(y(6), y(26)), w + 40, 20); g.fillStyle = '#4c4f59'; g.fillRect(-20, Math.min(y(27), y(30)), w + 40, 3);
      if (c.spill) for (let k = 0; k < 9; k++) { g.fillStyle = alpha(c.spill, 0.5 * (1 - k / 9)); g.fillRect(-20, Math.min(y(k * 1.7 - 3), y(k * 1.7 - 1.2)), w + 40, 1.8); }
      for (const [x0, y0, x1, y1, t] of [[4, 40, 34, mid - 6, 5.5], [30, 38, 58, mid - 22, 5], [-8, 52, 10, mid - 4, 4]]) brush(g, [[x0, y(y0)], [mix(x0, x1, 0.4), y(mix(y0, y1, 0.62)), 's'], [x1, y(y1)]], [1.5, t, 1], '#0a0b0f');
    }
  }
  const discPaint = (o = {}) => g => {
    const r = (o.r || 0.18) * 400; disc(g, 0, 0, r + 8, o.metal || '#a3adbd'); ring(g, 0, 0, r - 1, 3, '#5b6474'); const n = 28; for (let k = 0; k < n; k++) for (const [q, s] of [[0.93, 0], [0.84, 0.5], [0.75, 0.2]]) { const a = TAU * (k + s) / n; disc(g, Math.cos(a) * r * q, Math.sin(a) * r * q, 1.5, '#2b303b'); }
    shape(g, [[r * 0.62, -r * 0.9], [r * 0.95, -r * 0.55], [r * 0.2, r * 0.1], [0, -r * 0.05]], 'rgba(255,255,255,.38)');
    disc(g, 0, 0, r * 0.66, INK); ring(g, 0, 0, r * 0.62, 2.4, o.carrier || '#3a4150'); for (let k = 0; k < 6; k++) { const a = TAU * k / 6; brush(g, [[Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2], [Math.cos(a + 0.22) * r * 0.64, Math.sin(a + 0.22) * r * 0.64]], [9, 5, 8], o.carrier || '#3a4150'); }
    disc(g, 0, 0, 21, INK); disc(g, 0, 0, 18, o.hub || '#4a5262'); disc(g, -2, -3, 13, blend(o.hub || '#4a5262', '#ffffff', 0.25)); disc(g, 0, 0, 7.5, INK); disc(g, -1, -1, 5, '#c3ccd9');
  };
  const around = (n, turn, f) => { for (let k = 0; k < n; k++) f(TAU * k / n + turn); };
  // twin tail pipes breathing fire in the bike's colour. (x, y) on paper, z0 half way between them, len: length of the flame
  function pipes(b, x, y, z0, r, fire, o = {}) {
    const l = o.len || 60, hot = blend(fire, '#ffffff', 0.72);
    for (const s of [-1, 1]) {
      b.add(tube([[x + 14, y - 3, s * z0], [x, y, s * z0]], [r, r], { n: 14 }), o.look || '#3a3f4a'); b.add(tube([[x + 1, y, s * z0], [x - 1.4, y, s * z0]], [r * 0.8, r * 0.76], { n: 14 }), 'neon:' + hot);
      const jet = (k, w, d) => tube([[x + 1, y + d, s * z0], [x - l * 0.16 * k, y - 1 + d, s * (z0 + 0.002)], [x - l * 0.45 * k, y - 4 + d, s * (z0 + 0.004)], [x - l * k, y - l * 0.2 + d, s * (z0 + 0.006)]], [r * 0.5 * w, r * 0.72 * w, r * 0.42 * w, 0.0008], { n: 8 });
      b.add(jet(1, 1, 0), 'neon:' + fire); b.add(jet(0.6, 0.6, -r * 190), 'neon:' + hot);
    }
  }

  // ---------------------------------------------------------------- THUNDER: black, crossed by yellow lightning
  const YEL = '#ffe60a';
  function thunder() {
    const c = { body: '#2b323f', frame: '#363d4b', swing: '#2d3340', line: YEL, engine: '#5d4a3b', cover: '#7a6250', grip: YEL, barEnd: '#15171c', fork: '#1b1e26', sub: '#474e5c', caliper: '#b07c2c' }, lo = '#1f242e', hi = '#3d4759';
    const zaps = {
      fairing: [[[1046, 291], [1012, 270], [985, 262], [958, 266], [940, 240], [908, 226], [880, 208], [842, 205], [800, 196]], 13, [[966, 264], [925, 272], [900, 290], [862, 298], [838, 326], [815, 345], [806, 366], [794, 388]], 12, [[822, 342], [786, 346], [768, 356], [724, 357]], 6, [[905, 286], [880, 268], [846, 260]], 6, [[868, 299], [842, 290], [806, 300], [768, 296]], 5, [[790, 298], [745, 322], [702, 324]], 4.5, [[976, 284], [968, 318], [946, 338], [930, 350], [894, 362], [880, 392], [862, 412], [866, 446], [874, 494]], 8, [[882, 390], [856, 404], [822, 418]], 4.5, [[932, 349], [928, 372], [914, 392]], 4],
      belly: [[[872, 562], [830, 538], [800, 516], [766, 498], [744, 512], [716, 514], [690, 526], [650, 530]], 8, [[766, 499], [752, 484], [742, 470]], 4, [[916, 566], [898, 548], [880, 532], [858, 520]], 6],
      tail: [[[416, 210], [392, 192], [372, 178], [342, 166], [300, 160], [240, 148]], 9, [[344, 166], [336, 146], [306, 134]], 4.5, [[392, 194], [372, 204], [350, 200]], 4],
    };
    let T; const M = p => T.m(p), wedge = (g, q, f) => shape(g, M(q), f);
    const strike = (g, q, w) => { g.save(); g.shadowColor = YEL; g.shadowBlur = 12; bolt(g, q, w, alpha(YEL, 0.9)); g.restore(); bolt(g, q, w, YEL); bolt(g, q, w * 0.42, '#fffcd8'); };
    const zap = k => g => { const l = zaps[k]; for (let i = 0; i < l.length; i += 2) strike(g, M(l[i]), l[i + 1]); };
    const lines = (l, w = 4.5) => g => { for (const q of l) neon(g, M(q), w, YEL, { halo: 7, core: 0.35, join: 'miter' }); };
    const rear = (g, s) => { const [A, B, C] = s, q = [[C[0], C[1] - 30], [mix(B[0], C[0], 0.5), B[1] - 12], [B[0], B[1] - 26], [mix(A[0], B[0], 0.5), A[1] - 12], [A[0] + 2, A[1] - 24]]; strike(g, q, 8); };
    // on top of the tail: a bolt running back along the middle, and the blade's rim (seen from the race camera)
    const crown = (g, s) => { const A = s[0], Z = s[s.length - 1], y = t => mix(A[1], Z[1], t), x = t => mix(A[0], Z[0], t), h = t => mix(A[4], Z[4], t) * 400 * 0.84; strike(g, [0.98, 0.8, 0.66, 0.5, 0.36, 0.2, 0.04].map((t, i) => [x(t), y(t) + 1 - h(t) * (i % 2 ? 0.62 : 0.95)]), 8); strike(g, [[x(0.66), y(0.66) - h(0.66) * 0.9], [x(0.56), y(0.56) - h(0.56) * 0.45], [x(0.5), y(0.5) - 2]], 4.5); neon(g, [[x(0), y(0) + 1], [x(0.45), y(0.45) + 1]], 3, YEL, { halo: 5, core: 0 }); };
    return rig({
      photo: [263, 465, 1116, 468, 181], col: c,
      wheel: { rim: '#2b303c', neon: YEL, gaps: 10, phase: 0.157, gap: 0.035, disc: 0.186, rear: { disc: 0.17 }, spokePaint: g => { g.fillStyle = '#171a21'; g.fillRect(-50, -60, 300, 120); },
        spokes: (add, h) => around(5, TAU / 4, a => { add(spin(solid([[14, -8], [84, -5], [103, -15], [107, -14], [107, 14], [103, 15], [84, 5], [14, 8]], { w: 0.02, b: 4, grid: 9999, edge: 40 }), a, true), '#171a21', { fine: true }); add(both(spin(plate([[34, -2.6], [86, -2.4], [104, -11], [104, 11], [86, 2.4], [34, 2.6]], { z: 0.0245, t: 0.005, b: 0, grid: 9999, edge: 40 }).face, a, true)), YEL, { fine: true }); }) },
      build(t) {
        T = t; const { b, panel, block, hull, m } = t;
        // the big side panel, the dark hollow behind it, the belly pan
        panel('recess', [[690, 344], [742, 350], [800, 396], [852, 510], [790, 476], [742, 430]], { base: '#11141a', deep: 5, high: 0, art: lines([[[704, 352], [752, 430], [846, 504]], [[742, 362], [784, 424]]], 5) }, { z: on(-0.016), t: 0.02, b: 4, glow: lines([[[704, 352], [752, 430], [846, 504]], [[742, 362], [784, 424]]], 5) });
        panel('belly', [[522, 546], [572, 512], [640, 496], [716, 487], [772, 446], [800, 446], [844, 500], [921, 571], [700, 561]], { base: c.body, art: g => { wedge(g, [[522, 546], [640, 520], [921, 571], [700, 561]], lo); wedge(g, [[590, 512], [716, 487], [760, 456], [752, 480], [700, 502]], hi); zap('belly')(g); } }, { z: on(-0.004), glow: zap('belly') });
        b.add(solid(m([[540, 540], [600, 508], [720, 494], [790, 462], [880, 545], [700, 552]]), { w: 0.104, b: 8, grid: 120, edge: 30 }), '#14171d'); b.add(solid(m([[494, 502], [540, 476], [600, 488], [572, 520], [527, 540], [500, 526]]), { w: 0.095, b: 10, grid: 90, edge: 16 }), '#6a5544');
        const edge = [[[768, 208], [826, 238], [806, 254], [682, 304]]];
        panel('fairing', [[768, 202], [832, 236], [812, 258], [662, 317], [730, 352], [792, 402], [844, 500], [921, 571], [913, 520], [911, 460], [918, 408], [942, 362], [985, 322], [1040, 290], [1052, 250], [1010, 196], [960, 184], [900, 184], [830, 190]], { base: c.body, deep: 12, high: 4, art: g => {
          wedge(g, [[768, 202], [1010, 196], [1052, 250], [900, 236], [832, 236]], hi); wedge(g, [[662, 317], [812, 258], [1000, 300], [900, 420], [800, 400]], lo); wedge(g, [[830, 440], [900, 420], [950, 350], [911, 460], [921, 571], [844, 500]], '#232935');
          wedge(g, [[980, 200], [1008, 200], [900, 330], [886, 330]], 'rgba(150,175,215,.22)'); wedge(g, [[1018, 214], [1026, 222], [930, 340], [924, 340]], 'rgba(150,175,215,.16)'); brush(g, M([[832, 236], [900, 238], [1050, 252]]), [1, 1.8, 1], INK); zap('fairing')(g); lines(edge)(g); } }, { t: 0.034, b: 9, grid: 44, glow: g => { zap('fairing')(g); lines(edge)(g); } });
        // tank and seat
        hull('tank', TANK, { base: c.body, deep: 14, art: g => { shape(g, [[-40, -420], [40, -440], [190, -452], [200, -380], [60, -330]], lo); shape(g, [[10, -470], [60, -486], [150, -480], [120, -452], [44, -450]], hi); strike(g, [[4, -434], [14, -414], [24, -400], [30, -384], [46, -380]], 6); strike(g, [[30, -386], [20, -378], [8, -378]], 4); }, top: g => { brush(g, [[-20, -462], [40, -498, 's'], [90, -512, 's'], [180, -490]], [1.5, 5, 1.5], '#4b566b'); brush(g, [[-20, -448], [40, -482, 's'], [90, -494, 's'], [186, -470]], [1, 2.4, 1], INK); } }, { paper: true, sec: SEC.tank, crease: 26, glow: g => { strike(g, [[4, -434], [14, -414], [24, -400], [30, -384], [46, -380]], 6); strike(g, [[30, -386], [20, -378], [8, -378]], 4); } });
        hull('seat', [[405, 163, 412, 186, 0.075], [455, 184, 456, 224, 0.115], [530, 201, 530, 252, 0.138], [602, 207, 602, 248, 0.125], [648, 200, 645, 216, 0.09]], { base: '#1d212a', deep: 12, top: (g, s) => { brush(g, s.map(q => [q[0], q[1] + 11, 's']), [1, 1.8, 1], '#4a5263'); for (let i = 0; i < 4; i++) brush(g, [[-150 + i * 34, -424 + i * 4], [-138 + i * 34, -458 + i * 4]], [1, 2, 1], '#0b0d12'); } }, { sec: SEC.seat });
        // nose: painted as seen from the front (z, y in metres)
        const eye = [[0.06, 0.968], [0.098, 0.966], [0.137, 0.982], [0.142, 1.046], [0.108, 1.014]];
        hull('nose', [[1013, 126, 1002, 146, 0.03], [1036, 152, 988, 180, 0.1], [1062, 183, 966, 208, 0.148], [1088, 213, 954, 232, 0.176], [1110, 239, 950, 254, 0.186], [1088, 262, 962, 276, 0.18], [1040, 291, 1000, 294, 0.16]], { base: c.body, top: (g, s, n) => {
          const F = l => l.map(([z, y, r]) => [...spot(n, z, y), r]), lit = 0; shape(g, [[-9, -520], [200, -520], [200, -430], [60, -440], [-9, -420]], lo);
          const glass = [[0, 1.24], [0.03, 1.21], [0.06, 1.12], [0.046, 1.036], [0, 1.006]]; shape(g, F(glass), '#5a6c8c'); shape(g, F([[0, 1.1], [0.057, 1.105], [0.046, 1.036], [0, 1.006]]), '#3b4860'); shape(g, F([[0.012, 1.2], [0.03, 1.2], [0.05, 1.13], [0.036, 1.12]]), '#a9bddc'); neon(g, F(glass.slice(1)), 4, INK, { halo: 0, core: 0 });
          shape(g, F([[0.0, 0.985], [0.05, 0.952], [0.13, 0.958], [0.17, 0.99], [0.16, 0.93], [0.09, 0.9], [0, 0.9]]), '#191d26'); shape(g, F([[0, 0.94], [0.058, 0.934], [0.046, 0.902], [0, 0.894]]), INK); for (let i = 0; i < 3; i++) brush(g, F([[0.002, 0.93 - i * 0.011], [0.05 - i * 0.004, 0.927 - i * 0.011]]), [1.2, 1.2, 1.2], '#3b4353');
          brush(g, F([[0.1, 1.16], [0.066, 1.075], [0.03, 0.985]]), [1, 5, 1], YEL); shape(g, F([[0.048, 0.962], [0.1, 0.954], [0.15, 0.974], [0.156, 1.068], [0.104, 1.024]]), INK); shape(g, F(eye), YEL); shape(g, F([[0.078, 0.974], [0.122, 0.982], [0.13, 1.026], [0.108, 1.004]]), '#fffde0');
          strike(g, F([[0.186, 0.868], [0.15, 0.89], [0.12, 0.876], [0.085, 0.89], [0.05, 0.874]]), 8);
        } }, { sec: SEC.beak, open: true, unroll: true, glow: (g, s, n) => { const F = l => l.map(([z, y]) => spot(n, z, y)); shape(g, F(eye), YEL); brush(g, F([[0.1, 1.16], [0.066, 1.075], [0.03, 0.985]]), [1, 4, 1], YEL); strike(g, F([[0.186, 0.868], [0.15, 0.89], [0.12, 0.876], [0.085, 0.89], [0.05, 0.874]]), 8); } });
        // tail: two blades on top of each other, a light strip along the edge
        hull('tail', [[158, 120, 160, 126, 0.066], [205, 125, 206, 146, 0.08], [262, 136, 264, 172, 0.092], [330, 150, 332, 204, 0.106], [402, 162, 402, 248, 0.118], [468, 188, 472, 284, 0.118], [540, 236, 522, 282, 0.1]], { base: c.body, deep: 13, art: g => { wedge(g, [[158, 120], [330, 172], [470, 236], [540, 236], [470, 290], [330, 210]], lo); zap('tail')(g); }, top: (g, s) => rear(g, s) }, { sec: SEC.tail, sub: 3, crease: 28, glow: (g, s) => { zap('tail')(g); rear(g, s); } });
        hull('fin', [[233, 95, 242, 107, 0.05], [300, 106, 290, 147, 0.076], [380, 121, 360, 162, 0.09], [418, 166, 412, 178, 0.092]], { base: c.body, deep: 8, art: g => wedge(g, [[233, 95], [380, 121], [416, 160], [330, 140]], hi), top: (g, s) => crown(g, s) }, { sec: SEC.tail, sub: 3, crease: 26, glow: (g, s) => crown(g, s) });
        b.add(tube([[...m([157, 123]), -0.06], [...m([157, 123]), 0.06]], 0.0095, { n: 6 }), 'you');
        block('muffler', [[226, 164], [268, 168], [334, 186], [342, 216], [292, 218], [244, 207]], { base: '#5f6675', deep: 6, high: 4, ink: 0, over: g => { for (const x of [272, 302]) brush(g, M([[x, 160], [x + 8, 222]]), [2, 2.4, 2], INK); } }, { w: 0.076, b: 9, grid: 90, edge: 18, pull: 0.5 }); pipes(b, ...m([228, 184]), 0.036, 0.03, YEL, { look: '#22262f' });
        block('hugger', [[352, 278], [398, 306], [440, 350], [466, 390], [432, 398], [402, 392], [388, 352], [372, 318]], { base: '#232833', high: 3 }, { w: 0.108, b: 9, grid: 90, edge: 18 });
        block('fender', [[1052, 304], [1078, 278], [1112, 267], [1160, 273], [1212, 298], [1172, 302], [1148, 312], [1131, 336], [1126, 380], [1124, 444], [1106, 424], [1092, 396], [1080, 350], [1066, 328]], { base: c.body, deep: 9, high: 0, art: g => { wedge(g, [[1052, 304], [1078, 278], [1112, 267], [1160, 273], [1212, 298], [1150, 292], [1100, 296]], hi); brush(g, M([[1066, 322], [1100, 296], [1150, 292], [1206, 298]]), [1, 2, 1], INK); } }, { w: 0.094, b: 12, grid: 60, edge: 13 });
      },
    });
  }

  // ---------------------------------------------------------------- PHOENIX: layered fire and golden feathers
  const FEATHERS = [
    [[217, 31], [262, 45], [310, 62], [326, 106], [290, 93], [250, 77], [230, 57]], [[205, 61], [232, 70], [290, 94], [326, 108], [345, 150], [300, 136], [262, 121], [240, 110], [218, 86]], [[228, 117], [262, 124], [300, 137], [346, 152], [374, 192], [330, 181], [290, 170], [264, 162], [244, 142]],
    [[265, 170], [297, 174], [335, 183], [376, 194], [412, 226], [360, 219], [320, 212], [298, 202]], [[311, 219], [344, 220], [414, 228], [464, 256], [390, 255], [360, 249], [336, 236]], [[384, 259], [404, 256], [466, 258], [512, 282], [470, 284], [440, 285], [412, 277]],
  ], PLUMES = [[[313, 64], [350, 80], [392, 100], [412, 145], [370, 128], [332, 110], [318, 84]], [[332, 113], [370, 130], [412, 147], [446, 187], [400, 171], [350, 153]], [[352, 156], [400, 172], [448, 189], [480, 216], [430, 206], [376, 193]], [[396, 105], [436, 126], [460, 155], [498, 206], [470, 190], [420, 150]]];
  function phoenix() {
    const c = { frame: '#d8431c', swing: '#3b322d', line: '#ff9a1e', engine: '#514b48', cover: '#6f6763', grip: '#2a2420', barEnd: '#b0662a', fork: '#6d4a2c', forkLow: '#2a2623', plate: '#6b625e', sub: '#b3261a', caliper: '#8d6a34', spring: '#c98d1d' };
    const RED = '#c62d18', ORG = '#f2581c', HOT = '#ff8a1e', GOLD = '#e0a92f', PALE = '#ffe277', DGOLD = '#9a6217', MAG = '#ff2bb0';
    let T; const M = p => T.m(p), wedge = (g, q, f) => shape(g, M(q), f), mag = (l, w = 4) => g => { for (const q of l) neon(g, M(q), w, MAG, { halo: 8, core: 0.3, white: '#ffb3e6' }); };
    const fire = (g, a, z, cols = [HOT, ORG, RED]) => { const [p, q] = [M(a), M(z)]; g.fillStyle = fade(g, ...p, ...q, cols); g.fillRect(-900, -900, 1800, 900); }, gold = { base: GOLD, shade: DGOLD, light: PALE };
    return rig({
      photo: [315, 455, 1140, 455, 186], col: c,
      geo: {
        core: [[640, 400], [700, 320], [830, 235], [960, 215], [1050, 225], [1060, 290], [980, 360], [915, 430], [905, 520], [880, 540], [700, 530], [610, 510], [600, 440]],
        frame: [[812, 188], [822, 216], [862, 228], [790, 284], [715, 328], [650, 368], [638, 400], [634, 440], [640, 468], [626, 492], [604, 492], [594, 468], [596, 400], [600, 362], [628, 338], [668, 300], [700, 274], [760, 232]], frameScrews: [[622, 418], [622, 470], [748, 254], [718, 246]],
        engine: [[640, 372], [700, 340], [800, 330], [850, 380], [850, 440], [830, 500], [760, 520], [680, 528], [620, 500], [628, 430]], clutch: [694, 448, 52], covers: [[768, 460, 24], [742, 494, 16]], fins: [720, 356, 812, 12],
        swing: [[290, 448], [318, 430], [352, 426], [450, 400], [510, 388], [548, 396], [566, 430], [558, 466], [530, 480], [460, 484], [352, 484], [308, 478]], swingHole: [[386, 440], [470, 416], [496, 424], [500, 446], [480, 460], [386, 466]], axle: [316, 455],
        hanger: [[514, 374], [532, 372], [560, 398], [566, 420], [546, 420], [526, 402]], hangerHoles: [[534, 388], [548, 408]], bracket: [[543, 438], [594, 414], [602, 420], [602, 470], [592, 470]], bracketHole: [[560, 440], [590, 426], [592, 456]],
        stays: [[[548, 282], [622, 344]], [[590, 266], [672, 302]]], shock: [[572, 372], [626, 306]],
        fork: [[1006, 130], [1098, 350], [1086, 322], [1112, 396], [1106, 384], [1140, 456]], frontCaliper: [[1040, 402], [1064, 396], [1074, 418], [1070, 466], [1050, 478], [1038, 456]], rearCaliper: [[318, 388], [350, 378], [366, 394], [358, 414], [326, 414]],
      },
      frameLook: { base: '#a8241a', deep: 0, high: 0, art: g => { fire(g, [820, 200], [600, 480], ['#f0602a', '#e2481e', '#b32a1a']); wedge(g, [[862, 228], [822, 216], [640, 350], [612, 366], [640, 400], [715, 328], [790, 284]], '#8f1f1a'); wedge(g, [[600, 362], [628, 338], [640, 350], [622, 366], [606, 384]], '#ffa25a'); } },
      frameArt: (g, m) => mag([[[660, 312], [700, 280], [760, 236], [814, 192]]], 4.5)(g), frameGlow: (g, m) => mag([[[660, 312], [700, 280], [760, 236], [814, 192]]], 4.5)(g),
      wheel: { rim: '#43362f', neon: '#ffb62a', disc: 0.15, paint: { r: 0.15, metal: '#5b5650', carrier: '#4a4139', hub: '#3b3431' }, rear: { gaps: 5, phase: 0.314, gap: 0.2 }, spokePaint: g => {
        g.fillStyle = '#1b1715'; g.fillRect(-20, -60, 200, 120); const s = [[40, -11], [104, -17], [104, 17], [40, 11]]; vent(g, s, { base: '#100d0c', mesh: '#d9d2c8', step: 6.5, rim: INK, w: 3 }); shape(g, [[24, -10], [42, -11], [42, 11], [24, 10]], INK); shape(g, [[26, -7.5], [39, -8.5], [39, 8.5], [26, 7.5]], GOLD); shape(g, [[26, -7.5], [39, -8.5], [39, -3], [26, -2.5]], PALE); },
        spokes: add => around(5, TAU / 4, a => add(spin(solid([[14, -11], [44, -13], [106, -20], [106, 20], [44, 13], [14, 11]], { w: 0.03, b: 5, grid: 9999, edge: 40, pull: 0 }), a, true), 'spoke', { fine: true })) },
      build(t) {
        T = t; const { b, panel, block, hull, m } = t, sheen = (g, q, a = 0.35) => wedge(g, q, `rgba(255,240,190,${a})`);
        // trellis tubes behind the panels
        for (const [p, q, z] of [[[660, 365], [776, 348], 0.13], [[765, 300], [812, 316], 0.135], [[800, 268], [870, 292], 0.14], [[866, 236], [912, 266], 0.15]]) b.add(both(tube([[...m(p), z], [...m(q), z]], 0.0135, { n: 8 })), '#c5301b', { fine: true });
        // ---- the layers of the side, from the inside out
        panel('blade', [[738, 398], [792, 396], [828, 380], [866, 345], [900, 320], [980, 292], [960, 330], [880, 356], [840, 388], [792, 414], [768, 420]], { ...gold, deep: 6, art: g => { fire(g, [980, 292], [740, 410], [GOLD, PALE, GOLD, DGOLD]); } }, { z: on(-0.02), t: 0.02, b: 5 });
        panel('wing', [[812, 184], [850, 172], [905, 164], [964, 166], [1010, 182], [1052, 206], [1106, 236], [1040, 236], [960, 252], [900, 264], [868, 236], [822, 216]], { base: ORG, deep: 0, high: 0, art: g => {
          fire(g, [1050, 200], [820, 240], ['#ff6a1e', '#ee4c1c', '#d63a1a']); wedge(g, [[812, 184], [830, 192], [890, 206], [964, 240], [900, 268], [812, 220]], '#a3241b'); wedge(g, [[830, 190], [880, 200], [930, 222], [866, 212], [822, 214]], '#dc3f1c'); wedge(g, [[812, 184], [850, 172], [905, 164], [964, 166], [1010, 182], [1056, 208], [1030, 208], [960, 188], [900, 178]], GOLD); wedge(g, [[830, 181], [905, 167], [962, 170], [900, 173]], PALE); brush(g, M([[812, 186], [900, 179], [960, 189], [1036, 210]]), [1, 2, 1], INK); mag([[[890, 258], [960, 240], [1020, 220], [1046, 213]]])(g); } }, { z: on(-0.006), t: 0.03, b: 6, glow: mag([[[890, 258], [960, 240], [1020, 220], [1046, 213]]]) });
        panel('arrow', [[726, 392], [790, 335], [842, 284], [862, 275], [920, 260], [980, 242], [1024, 227], [1006, 262], [976, 297], [900, 323], [868, 346], [836, 369], [816, 381], [770, 387]], { base: '#d43a1a', deep: 0, high: 5, light: '#ffb347', art: g => {
          fire(g, [1024, 227], [740, 392], ['#ff7a1c', '#ee4f1a', '#cf3519', '#b92a18']); wedge(g, [[862, 278], [1024, 227], [1000, 270], [976, 297], [930, 288]], '#ff6d17'); wedge(g, [[862, 278], [930, 288], [976, 297], [900, 323], [908, 298]], '#a82418'); wedge(g, [[726, 392], [820, 352], [868, 346], [816, 381]], '#8f1d18'); sheen(g, [[930, 262], [960, 252], [936, 286], [916, 284]]); } }, { z: on(0.006), t: 0.032, b: 7 });
        const slash = [[[838, 436], [880, 398], [908, 372], [940, 346]]];
        panel('front', [[1024, 227], [1075, 231], [1119, 239], [1100, 266], [1058, 312], [1015, 358], [978, 395], [942, 440], [948, 500], [958, 583], [930, 570], [912, 552], [893, 446], [906, 398], [838, 438], [772, 440], [776, 426], [824, 394], [862, 358], [915, 330], [976, 297], [1006, 262]], { base: ORG, deep: 0, high: 4, light: '#ffc05a', art: g => {
          fire(g, [1060, 230], [880, 560], ['#ff7a1c', '#f4581a', '#d43a1a', '#a92418']); wedge(g, [[1024, 227], [1119, 239], [1100, 266], [1010, 330], [952, 330], [976, 297], [1006, 262]], '#ff6a17'); wedge(g, [[1119, 239], [1100, 266], [978, 395], [942, 440], [930, 420], [960, 360], [1060, 280]], '#b3261a'); wedge(g, [[942, 440], [920, 430], [930, 520], [958, 583], [948, 500]], '#7f1a17'); wedge(g, [[772, 440], [860, 396], [908, 352], [940, 334], [838, 438]], '#ff6a17'); flare(g, ...M([912, 352]), 34, '#ffb62a', { core: '#fff6cf' }); wedge(g, [[776, 426], [824, 394], [862, 358], [880, 350], [800, 420], [790, 438], [772, 440]], '#b3261a'); mag(slash, 4.5)(g); screw(g, ...M([1022, 278]), 3); screw(g, ...M([1050, 274]), 3); sheen(g, [[1052, 238], [1072, 240], [1010, 300], [996, 298]]); } }, { z: on(0.014), t: 0.038, b: 7, grid: 44, glow: mag(slash, 4.5) });
        panel('keel', [[838, 436], [910, 376], [900, 440], [918, 556]], { ...gold, deep: 0, high: 0, art: g => { fire(g, [838, 430], [915, 556], [PALE, GOLD, '#c08422', DGOLD]); wedge(g, [[838, 436], [872, 440], [918, 556]], DGOLD); screw(g, ...M([864, 448]), 3); } }, { z: on(-0.004), t: 0.024, b: 5 });
        // ---- belly pan with a glowing crack
        panel('sole', [[503, 544], [560, 543], [592, 526], [625, 550], [690, 566], [704, 585], [640, 585], [620, 578], [588, 586], [525, 564]], { base: RED, deep: 8, high: 4, light: '#ff9a4a' }, { z: on(-0.008), b: 6 });
        const crack = [[590, 526], [604, 520], [640, 545], [692, 557], [698, 568], [650, 568], [604, 544]]; panel('crack', crack, { base: '#ffc22e', ink: 0, deep: 0, high: 0, art: g => { fire(g, [590, 520], [696, 566], ['#ff8a1e', '#ffe14a', '#fff3a0', '#ffc22e']); } }, { z: on(0.0), t: 0.03, b: 3, fine: true, glow: g => shape(g, M(crack), '#ffd23a') });
        const spark = [[[760, 527], [800, 548], [836, 564]]]; panel('belly', [[664, 527], [750, 525], [800, 490], [870, 532], [912, 552], [958, 583], [870, 585], [842, 572], [820, 585], [700, 585], [690, 566]], { base: ORG, deep: 9, high: 4, light: '#ffc05a', art: g => { fire(g, [800, 490], [800, 585], ['#ff7a1c', '#e2461a', '#a92418']); wedge(g, [[700, 540], [756, 536], [812, 560], [700, 552]], '#741816'); wedge(g, [[712, 566], [820, 566], [900, 585], [700, 585]], '#8f1f18'); flare(g, ...M([818, 524]), 30, '#ffb347', { core: '#fff6cf', rays: 6, turn: 0.3 }); mag(spark)(g); } }, { z: on(0.0), glow: mag(spark) });
        b.add(solid(m([[540, 556], [660, 534], [800, 505], [900, 552], [900, 578], [640, 578]]), { w: 0.1, b: 8, grid: 120, edge: 30 }), '#2a1512');
        // ---- tank, seat
        hull('tank', TANK, { base: ORG, deep: 0, art: g => { g.fillStyle = fade(g, 0, -500, 0, -340, ['#ff7a1c', '#ec4c1c', '#c4301a']); g.fillRect(-100, -560, 400, 300); shape(g, [[-40, -470], [70, -500], [110, -440], [80, -430], [30, -446], [-10, -430], [-34, -410]], GOLD); shape(g, [[-10, -430], [30, -446], [80, -430], [104, -432], [80, -414], [40, -424]], DGOLD); brush(g, [[60, -500], [112, -436]], [2, 2.4, 1], INK); brush(g, [[126, -462], [190, -440]], [1, 4, 1], '#a3241b'); shape(g, [[10, -392], [36, -416], [44, -412], [16, -384]], INK); neon(g, [[11, -396], [37, -420]], 4, MAG, { halo: 7, core: 0.3, white: '#ffb3e6' }); },
          top: g => { g.fillStyle = GOLD; shape(g, [[-60, -600], [58, -600], [64, -488], [-60, -440]], GOLD); shape(g, [[-10, -500], [40, -520], [56, -506], [10, -478]], PALE); shape(g, [[66, -600], [220, -600], [220, -470], [66, -488]], '#ff7a1c'); shape(g, [[90, -505], [170, -500], [190, -488], [100, -490]], '#ffb052'); brush(g, [[62, -560], [64, -500], [72, -478]], [2.4, 2.4, 2], INK); } }, { paper: true, sec: SEC.tank, crease: 26, glow: g => neon(g, [[11, -396], [37, -420]], 4, MAG, { halo: 7 }) });
        hull('seat', [[484, 172, 498, 200, 0.09], [520, 178, 540, 238, 0.118], [590, 190, 606, 266, 0.136], [650, 186, 664, 288, 0.13], [692, 206, 704, 262, 0.1]], { base: '#322f2f', deep: 14, shade: '#15131a', top: (g, s) => { brush(g, s.map(q => [q[0], q[1] + 14, 's']), [1, 2, 1], '#5d5756'); brush(g, M([[604, 262], [690, 216]]), [1, 2, 1], INK); } }, { sec: SEC.seat });
        // ---- nose: painted as seen from the front (z, y in metres)
        const vee = [[0, 1.012], [0.07, 1.03], [0.14, 1.062], [0.165, 1.07]];
        hull('nose', [[1062, 65, 1026, 88, 0.035], [1096, 92, 1052, 118, 0.088], [1130, 122, 1076, 146, 0.126], [1160, 153, 1046, 168, 0.156], [1186, 185, 1030, 192, 0.176], [1202, 208, 1040, 212, 0.18], [1196, 235, 1070, 236, 0.165], [1168, 247, 1112, 247, 0.13]], { base: GOLD, top: (g, s, n) => {
          const F = l => l.map(([z, y, r]) => [...spot(n, z, y), r]); g.fillStyle = fade(g, 0, 0, 190, 0, [GOLD, GOLD, '#d39a2a', DGOLD]); g.fillRect(-20, -600, 260, 300); shape(g, F([[0.12, 1.2], [0.15, 1.13], [0.17, 1.08], [0.13, 1.1]]), PALE);
          const mid = [[0, 1.34], [0.03, 1.31], [0.062, 1.25], [0.085, 1.16], [0.1, 1.075], [0.05, 1.045], [0, 1.03]]; shape(g, F(mid), '#ff6a17'); neon(g, F(mid.slice(1, -1)), 4.4, INK, { halo: 0, core: 0 }); neon(g, F([[0.05, 1.034], [0, 1.02]]), 4.4, INK, { halo: 0, core: 0 }); shape(g, F([[0, 1.32], [0.016, 1.29], [0.02, 1.15], [0, 1.08]]), '#ff9a3a'); brush(g, F([[0.03, 1.29], [0.05, 1.18], [0.06, 1.08]]), [1, 3.4, 1], '#b3261a');
          shape(g, F([[0, 1.0], [0.07, 1.016], [0.165, 1.058], [0.172, 1.0], [0.13, 0.948], [0.05, 0.93], [0, 0.927]]), INK); shape(g, F([[0.018, 0.99], [0.072, 1.002], [0.158, 1.04], [0.16, 0.998], [0.124, 0.956], [0.05, 0.94], [0.018, 0.94]]), '#c4231f'); shape(g, F([[0.03, 0.986], [0.075, 0.994], [0.15, 1.026], [0.14, 1.0], [0.07, 0.974]]), '#ff6a5a'); shape(g, F([[0.05, 0.984], [0.09, 0.996], [0.084, 0.976]]), '#fff0e0');
          neon(g, F(vee), 5, MAG, { halo: 8, core: 0.3, white: '#ffb3e6' }); shape(g, F([[0, 0.92], [0.12, 0.94], [0.1, 0.915], [0, 0.905]]), DGOLD);
        } }, { sec: SEC.beak, open: true, unroll: true, glow: (g, s, n) => { const F = l => l.map(([z, y]) => spot(n, z, y)); neon(g, F(vee), 5, MAG); shape(g, F([[0.03, 0.986], [0.075, 0.994], [0.15, 1.026], [0.14, 1.0], [0.07, 0.974]]), '#ff6a5a'); } });
        // ---- the wings: two rows of feathers on each side, spreading out behind
        b.add(solid(m([[330, 84], [470, 112], [500, 180], [600, 262], [575, 280], [512, 280], [400, 222], [346, 150]]), { w: 0.088, b: 14, grid: 90, edge: 24 }), '#5a1914');
        const rise = (x0, k, d) => { const X = m([x0, 150])[0]; return x => 0.106 + d + Math.max(0, X - x) * k; };
        FEATHERS.forEach((f, i) => { const low = i / 5, n = 'f' + i, tip = f[0], end = f[2]; panel(n, f, { base: GOLD, shade: '#8a4f14', light: PALE, deep: 6, high: 3, art: g => { fire(g, tip, [end[0] + 20, end[1] + 30], [blend(PALE, GOLD, 0.4 + low * 0.6), blend(GOLD, '#c06a1a', low), blend('#f09a24', '#d6401b', low)]); brush(g, M([[tip[0] + 14, tip[1] + 10], [mix(tip[0], end[0], 0.6), mix(tip[1], end[1], 0.6) + 14], [end[0], end[1] + 18]]), [0.6, 1.6, 0.6], alpha('#6a3a10', 0.8)); } }, { z: rise(420, 0.0014 - low * 0.0004, 0.004 + (5 - i) * 0.0035), t: 0.012, b: 4, edge: 18, grid: 70, inside: n }); });
        PLUMES.forEach((f, i) => panel('p' + i, f, { base: GOLD, shade: DGOLD, light: PALE, deep: 6, high: 3, art: g => fire(g, f[0], f[3], [PALE, GOLD, '#d8952a']) }, { z: rise(420, 0.0007, 0.022 - i * 0.004), t: 0.014, b: 4, edge: 18, grid: 70, inside: 'p' + i }));
        const vein = [[[318, 80], [332, 116], [350, 154], [378, 195], [414, 228], [466, 258], [514, 284]]]; panel('flank', [[374, 190], [430, 205], [480, 216], [500, 208], [532, 226], [598, 262], [576, 283], [512, 284], [464, 257], [412, 226]], { base: RED, deep: 6, high: 4, light: HOT, art: g => { fire(g, [380, 190], [590, 280], ['#f0781e', '#d6401b', '#a3241b']); wedge(g, [[500, 208], [598, 262], [588, 272], [520, 232]], '#ff9a2a'); mag([[[486, 226], [530, 254], [574, 280]]])(g); } }, { z: rise(420, 0.0004, 0.008), t: 0.02, b: 5, edge: 18, glow: mag([[[486, 226], [530, 254], [574, 280]]]) });
        { const l = K.line(m(vein[0].map(p => [...p, 's'])), false), z = rise(420, 0.0011, 0.03); b.add(both(tube(l.filter((_, i) => i % 2 === 0).map(p => [p[0], p[1], z(p[0])]), 0.0075, { n: 6 })), 'neon:' + MAG); }
        hull('hump', [[322, 66, 330, 110, 0.07], [410, 78, 404, 150, 0.084], [462, 92, 456, 186, 0.088], [482, 118, 482, 190, 0.082]], { base: '#4c4442', deep: 12, shade: '#1d1816', art: g => wedge(g, [[322, 60], [470, 90], [466, 112], [330, 80]], '#7b726e') }, { sec: SEC.tail, sub: 3, crease: 28 });
        b.add(tube([[...m([322, 76]), -0.058], [...m([322, 76]), 0.058]], 0.012, { n: 6 }), 'you'); pipes(b, ...m([330, 172]), 0.04, 0.033, '#ff8a1e', { look: '#3a322e', len: 110 });
        // ---- mudguards
        block('hugger', [[392, 268], [440, 284], [500, 318], [535, 350], [540, 385], [520, 398], [490, 370], [450, 332], [420, 300]], { base: '#3b3431', high: 3 }, { w: 0.108, b: 9, grid: 90, edge: 18 });
        block('fender', [[1064, 292], [1086, 268], [1125, 261], [1172, 266], [1232, 286], [1195, 293], [1160, 305], [1145, 330], [1150, 380], [1156, 428], [1135, 388], [1112, 340], [1098, 310], [1080, 304]], { ...gold, deep: 0, high: 0, art: g => { fire(g, [1100, 262], [1140, 420], [GOLD, '#c98d25', DGOLD]); wedge(g, [[1130, 262], [1232, 286], [1160, 296], [1140, 284]], PALE); wedge(g, [[1102, 308], [1148, 302], [1144, 340], [1120, 340]], '#f3c548'); brush(g, M([[1090, 306], [1150, 298], [1200, 290]]), [1, 2.2, 1], INK); screw(g, ...M([1134, 360]), 2.6); } }, { w: 0.094, b: 12, grid: 60, edge: 13 });
        panel('spur', [[1026, 346], [1064, 312], [1086, 392], [1070, 380], [1050, 356]], { ...gold, deep: 5 }, { z: 0.118, t: 0.014, b: 3, edge: 14 });
      },
    });
  }

  window.Designs = { thunder, phoenix };
})();
