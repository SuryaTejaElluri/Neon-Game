// =====================================================================
// Bike workshop, part 3d: more machines that nobody has seen before (bikes.js has the machine they are built on).
//   pixel    "8-BIT": built from blocks, square wheels of blocks too, square fire out of its pipe
//   geode    grown, not built: crystals on black rock, wheels made of shards
// Drawn straight on the paper like those in bikes3.js: photo ME turns a spot into itself.
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, P = window.Paint, { TAU, U, mix, clamp, both, plate, solid, skin, tube, drum, lathe, spin } = K, { rig, around, SEC, TANK } = window.BikeShop, { ME, barrel, moved, both1 } = window.Bikes3, { PI, sin, cos, abs, max, min, pow, sqrt, floor, hypot, round } = Math;
  const { INK, blend, alpha, cel, fade, flare, brush, bolt, neon, shape, disc, ring, gloss, screw, vent, dice } = P;
  const BARE = { photo: ME, without: 'core engine frame swing pegs shock fork calipers', geo: { stays: [] }, wheel: {} };

  // ---------------------------------------------------------------- 8-BIT: a grid of blocks, 23 to the metre
  const CELL = 0.0432;
  // blocks -> one mesh per colour. Only the sides you can see, neighbours of one colour joined to one long side. half: only z >= 0 is given, the rest is mirrored
  function blocks(cells, half = true) {
    const key = (x, y, z) => x + ',' + y + ',' + z, has = (x, y, z) => cells.has(key(x, y, half && z < 0 ? -1 - z : z)), out = new Map(), seen = new Set();
    const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [k, look] of cells) {
      const [x, y, z] = k.split(',').map(Number); DIR.forEach((d, q) => {
        if (has(x + d[0], y + d[1], z + d[2]) || seen.has(k + q)) return; const run = q < 2 ? [0, 1, 0] : [1, 0, 0]; let n = 0;
        for (;; n++) { const a = [x + run[0] * n, y + run[1] * n, z + run[2] * n], kk = key(...a); if (cells.get(kk) !== look || seen.has(kk + q) || has(a[0] + d[0], a[1] + d[1], a[2] + d[2])) break; seen.add(kk + q); }
        const lo = [x, y, z], hi = [x + 1 + run[0] * (n - 1), y + 1 + run[1] * (n - 1), z + 1], ax = q >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3, at = d[ax] > 0 ? hi[ax] : lo[ax], c = [[lo[u], lo[v]], [hi[u], lo[v]], [hi[u], hi[v]], [lo[u], hi[v]]].map(([i, j]) => { const p = [0, 0, 0]; p[ax] = at; p[u] = i; p[v] = j; return p; });
        const l2 = q === 2 && look[0] === '#' ? blend(look, '#ffffff', 0.24) : look; if (!out.has(l2)) out.set(l2, { V: [], T: [], crease: 10 }); const m = out.get(l2), o = m.V.length; for (const p of c) m.V.push([p[0] * CELL, p[1] * CELL, p[2] * CELL, p[0] * CELL * U, -p[1] * CELL * U]); m.T.push(...(d[ax] > 0 ? [[o, o + 1, o + 2], [o, o + 2, o + 3]] : [[o, o + 2, o + 1], [o, o + 3, o + 2]]));
      });
    }
    return out;
  }
  function pixel() {
    const W = '#f3f5ff', G = '#aeb6d2', D = '#4b5170', B = '#1b1d2b', R = '#ff3348', RD = '#b3142c', Y = '#ffd02e', SKY = '#7fdcff';
    return rig({
      ...BARE, col: { grip: '#15171c', barEnd: R, line: G, sub: D },
      build(t) {
        const { b } = t, g = new Map(), put = (x, y, z, c) => g.set(x + ',' + y + ',' + z, c), box = (x0, x1, y0, y1, z0, z1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, c); }, cut = (x0, x1, y0, y1, z0, z1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) g.delete(x + ',' + y + ',' + z); };
        // a drawing made of letters, laid on the side: rows from the top, z: the layer it lies in
        const art = (rows, x0, y0, z, col) => rows.forEach((r, i) => [...r].forEach((ch, j) => { if (ch !== ' ' && ch !== '.') put(x0 + j, y0 - i, z, col[ch]); }));
        const steps = (x0, y0, x1, y1, z0, z1, h, c) => { const n = max(abs(x1 - x0), abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = round(mix(x0, x1, i / n)), y = round(mix(y0, y1, i / n)); box(x, x, y - h, y, z0, z1, c); } };
        // the motor: a dark block with ribs, a round cover, a red valve lid
        box(-8, 7, 8, 17, 0, 2, B); for (const y of [10, 12, 14, 16]) box(-7, 8, y, y, 0, 2, D); box(-4, 5, 18, 19, 0, 2, RD); box(-3, 4, 19, 19, 0, 2, R);
        art(['.GGG.', 'GWWGG', 'GWYGG', 'GGGGD', '.GGD.'], -5, 14, 3, { G, W, Y, D }); art(['GG', 'GD'], 3, 11, 3, { G, D });
        // belly pan, frame, arm to the back wheel
        box(-6, 9, 5, 7, 0, 3, W); box(-5, 8, 4, 4, 0, 2, G); box(-6, 9, 7, 7, 3, 3, R); cut(-6, -6, 5, 5, 0, 3); cut(9, 9, 5, 5, 0, 3); for (const x of [-3, -1, 1]) box(x, x, 5, 6, 3, 3, B);
        steps(10, 25, -7, 20, 0, 2, 2, W); steps(9, 23, 8, 8, 1, 2, 1, D); steps(-6, 13, -19, 10, 2, 3, 2, G); box(-20, -17, 9, 11, 2, 3, G); put(-19, 10, 4, Y); put(-19, 9, 4, Y); put(-18, 10, 4, Y); put(-18, 9, 4, Y);
        // tank with a heart on it, the lives you have left on top
        box(0, 11, 22, 26, 0, 3, W); box(1, 10, 27, 27, 0, 3, W); box(2, 9, 28, 28, 0, 2, W); box(3, 8, 28, 28, 0, 0, 'you'); cut(11, 11, 26, 26, 2, 3); cut(0, 0, 22, 23, 3, 3); box(0, 11, 22, 22, 0, 3, G); box(1, 11, 23, 23, 3, 3, R);
        art(['.BB.BB.', 'BRWBRRB', 'BRRRRRB', '.BRRRB.', '..BRB..', '...B...'], 11, 25, 4, { B, R, W }); art(['.YY.', 'YWYY', 'YYYY', '.YY.'], 3, 27, 4, { Y, W });
        // saddle, tail that climbs in steps, a square red light, the number on its side
        box(-12, -1, 23, 24, 0, 2, B); box(-13, -12, 24, 25, 0, 2, B); box(-11, -2, 22, 22, 0, 2, D); box(-17, -13, 22, 24, 0, 2, W); box(-17, -14, 25, 26, 0, 2, W); box(-21, -15, 24, 27, 0, 1, W); box(-24, -18, 26, 28, 0, 1, R); box(-26, -22, 28, 29, 0, 0, R); box(-24, -20, 25, 25, 0, 1, B); box(-25, -25, 26, 27, 0, 1, 'neon:#ff2f40'); box(-16, -14, 25, 25, 2, 2, 'you'); box(-13, -9, 21, 21, 0, 1, G);
        // the front: a nose in steps, two square eyes, glass of sky blue blocks
        box(11, 14, 18, 26, 0, 3, W); box(14, 17, 17, 25, 0, 3, W); box(17, 20, 17, 23, 0, 2, W); box(20, 22, 18, 21, 0, 2, R); box(23, 23, 18, 19, 0, 1, RD); cut(14, 17, 25, 25, 3, 3); cut(17, 17, 24, 25, 3, 3); box(11, 17, 17, 17, 1, 3, G); box(12, 18, 18, 18, 3, 3, R); box(13, 17, 19, 19, 3, 3, R);
        box(18, 21, 21, 22, 1, 2, B); box(20, 22, 21, 22, 1, 2, 'you'); put(21, 22, 2, 'neon:#ffffff');
        box(12, 14, 26, 29, 0, 2, SKY); box(15, 16, 25, 27, 0, 2, SKY); box(11, 12, 29, 30, 0, 1, W); cut(12, 12, 26, 27, 0, 2); box(17, 18, 24, 24, 0, 1, SKY); put(14, 29, 1, W); put(14, 28, 2, W); put(13, 29, 2, W);
        // fork, mudguard, bar, mirrors
        steps(13, 22, 19, 9, 2, 2, 3, D); steps(14, 17, 19, 9, 3, 3, 2, G); box(18, 20, 8, 11, 2, 3, R); put(19, 10, 4, Y); put(19, 9, 4, Y); box(13, 25, 21, 21, 0, 0, RD); cut(13, 19, 21, 21, 0, 0); box(8, 9, 25, 26, 2, 8, D); box(11, 11, 28, 28, 3, 5, D); box(10, 11, 29, 30, 5, 7, W); box(9, 9, 29, 30, 5, 7, SKY);
        // foot rests, pipe with square fire
        box(-8, -4, 12, 12, 2, 5, D); box(-7, -5, 13, 13, 2, 2, G); box(-5, 6, 7, 8, 3, 3, G); box(-17, -4, 7, 9, 3, 4, G); box(-17, -9, 8, 8, 5, 5, W); box(-20, -17, 6, 10, 3, 5, D); box(-21, -21, 7, 9, 3, 4, 'neon:#ffffff'); box(-24, -22, 7, 9, 3, 4, 'neon:#ffc928'); box(-24, -22, 6, 6, 4, 4, 'neon:#ff7a1c'); box(-26, -23, 8, 10, 4, 4, 'neon:#ff7a1c'); put(-28, 9, 4, 'neon:#ff7a1c'); put(-27, 7, 3, 'neon:#ff4a1c'); put(-25, 11, 3, 'neon:#ff4a1c');
        for (const [look, m] of blocks(g)) b.add(both(m), look);
      },
      wheels(t) {
        const { b } = t; for (const [node, x] of [['WheelRear', -0.82], ['WheelFront', 0.82]]) {
          b.node = node; b.hubs[node] = [x, 0.43, 0]; const g = new Map(), rear = x < 0;
          for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) { const r = hypot(i + 0.5, j + 0.5), a = floor((Math.atan2(j + 0.5, i + 0.5) / TAU + 1) * 16) % 2; let c = null; if (r > 7.1 && r < 10.05) c = r > 9 && a ? D : B; else if (r > 5.8 && r <= 7.1) c = 'you'; else if (r < 2.2) c = r < 1 ? Y : R; else if (r <= 5.8 && (min(abs(i + 0.5), abs(j + 0.5)) < 1)) c = W; if (c) for (let z = 0; z <= (c === B || c === D ? 1 : c === W ? 0 : 1); z++) if (!(c === 'you' && z > 0 && r < 6.4)) g.set(i + ',' + j + ',' + z, c); }
          if (rear) for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) { const r = hypot(i + 0.5, j + 0.5); if (r > 8 && r < 10.05) g.set(i + ',' + j + ',2', B); }
          for (const [look, m] of blocks(g)) b.add(both(m), look);
        }
      },
    });
  }

  // ---------------------------------------------------------------- GEODE: crystals
  // one crystal from the spot p (metres) towards d: six long sides and a point. Each side takes its paint from a strip of the sheet (0..5) x 40 wide, 200 long
  function shard(p, d, len, r, o = {}) {
    const l = hypot(...d), w = d.map(v => v / l), a = abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n1 = cr(w, a), k = hypot(...n1), u = n1.map(v => v / k), v = cr(w, u), n = o.n || 6, V = [], T = [], tip = o.tip ?? 0.7, rows = [[0, o.root ?? 0.62], [0.16, 1], [tip, o.top ?? 0.86], [1, 0]];
    const pt = (t, q, j) => { const f = (j + (o.turn || 0)) / n * TAU, x = cos(f) * r * q, y = sin(f) * r * q * (o.flat || 1), s = t * len; return [0, 1, 2].map(c => p[c] + w[c] * s + u[c] * (x + (t === 1 ? r * 0.25 : 0)) + v[c] * y); };
    for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) { const A = rows[i], B = rows[i + 1], o0 = V.length, sx = ((j + (o.shift || 0)) % 6) * 44, f = (q, s) => [sx + (s ? 36 : 4), 196 - q * 192]; V.push([...pt(...A, j), ...f(A[0], 0)], [...pt(...A, j + 1), ...f(A[0], 1)], [...pt(...B, j + 1), ...f(B[0], 1)]); T.push([o0, o0 + 1, o0 + 2]); if (i < 2) { V.push([...pt(...B, j), ...f(B[0], 0)]); T.push([o0, o0 + 2, o0 + 3]); } }
    const c = [0, 1, 2].map(q => p[q] + w[q] * len * 0.4), t0 = T[0].map(i => V[i]), e = t0[1].map((q, i) => q - t0[0][i]), f = t0[2].map((q, i) => q - t0[0][i]), nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (nn[0] * (t0[0][0] - c[0]) + nn[1] * (t0[0][1] - c[1]) + nn[2] * (t0[0][2] - c[2]) < 0) for (const q of T) q.reverse(); return { V, T, crease: 4 };
  }
  const gems = (g, deep, base, light) => { for (let j = 0; j < 6; j++) { const x = j * 44, k = [0.55, 0.15, 0.85, 0.3, 0.7, 0][j]; g.fillStyle = fade(g, 0, 200, 0, 0, [blend(deep, '#04020c', 0.35), blend(deep, base, k), blend(base, light, k * 0.55), blend(base, light, 0.35 + k * 0.5), '#ffffff']); g.fillRect(x - 2, -4, 44, 208); for (const [a, w, q] of [[8 + (j * 7) % 14, 2.2, 0.55], [24 + (j * 5) % 9, 1.1, 0.35]]) brush(g, [[x + a, 190], [x + a + 5, 90], [x + a + 2, 20]], [0.2, w, 0.2], alpha('#ffffff', q)); shape(g, [[x + 4, 118 - j * 6], [x + 36, 92 - j * 3], [x + 36, 78 - j * 3], [x + 4, 108 - j * 6]], alpha('#ffffff', 0.22)); g.fillStyle = alpha('#ffffff', 0.75); g.fillRect(x + 2.6, -4, 1.6, 208); g.fillRect(x + 35.8, -4, 1.4, 208); } };
  function geode() {
    const ROCK = '#262235', RD = '#120f1d', RL = '#544c74', V0 = '#3d10a8', V1 = '#8a3dff', V2 = '#e0b5ff', C0 = '#0b4fa8', C1 = '#22b8ff', C2 = '#c4f6ff', c = { grip: '#15171c', barEnd: V1, line: RL, sub: RD };
    const facets = (g, x0, y0, x1, y1, s, seed, cols) => { const r = dice(seed), nx = Math.ceil((x1 - x0) / s), ny = Math.ceil((y1 - y0) / s), q = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) q.push([x0 + (i + (r() - 0.5) * 0.7) * s, y0 + (j + (r() - 0.5) * 0.7) * s]); g.fillStyle = cols[0]; g.fillRect(x0 - s, y0 - s, x1 - x0 + 2 * s, y1 - y0 + 2 * s); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, t = [[q[a], q[a + 1], q[a + nx + 1]], [q[a + 1], q[a + nx + 2], q[a + nx + 1]]]; for (const p of t) shape(g, p, cols[floor(pow(r(), 1.25) * cols.length)], true); } };
    return rig({
      ...BARE, col: c,
      build(t) {
        const { b, hull } = t; b.sheet('gem', g => gems(g, V0, V1, V2), g => { for (let j = 0; j < 6; j++) { g.fillStyle = fade(g, 0, 200, 0, 0, ['#000000', '#1c0648', '#3d12a0', '#8a4be0']); g.fillRect(j * 44 - 2, -4, 44, 208); } }); b.sheet('ice', g => gems(g, C0, C1, C2), g => { for (let j = 0; j < 6; j++) { g.fillStyle = fade(g, 0, 200, 0, 0, ['#000000', '#04264a', '#0a62a8', '#5fd0ff']); g.fillRect(j * 44 - 2, -4, 44, 208); } });
        const add = (l, look, two = true) => { let i = 0; for (const [p, d, len, r, o] of l) { const m = shard(p, d, len, r, { shift: i, turn: i * 0.37, ...o }); b.add(two ? both(m) : m, look === 'mix' ? (i % 3 === 1 ? 'ice' : 'gem') : look); i++; } };
        // ---- the rock it grew on: rough, dark, with veins of light
        const rocks = [ROCK, ROCK, blend(ROCK, RD, 0.5), RD, blend(ROCK, RL, 0.45), RL]; b.sheet('rock', g => { facets(g, -430, -470, 330, -70, 30, 71, rocks); });
        b.add(skin([[-206, -330, -196, -246, 0.03], [-150, -392, -140, -176, 0.09], [-70, -400, -60, -136, 0.128], [40, -396, 30, -112, 0.135], [130, -424, 110, -146, 0.126], [196, -462, 176, -230, 0.1], [226, -470, 214, -330, 0.05]], { sub: 1, sec: [[0, 0], [0.62, 0.02], [1, 0.3], [0.9, 0.62], [0.5, 1], [0, 1]], crease: 4 }), 'rock');
        for (const q of [[[-120, -352, 0.1], [-76, -300, 0.133], [-40, -316, 0.137], [6, -262, 0.139], [52, -276, 0.139], [96, -226, 0.128]], [[6, -262, 0.139], [-8, -206, 0.13], [22, -168, 0.112]], [[96, -226, 0.128], [132, -286, 0.128], [168, -300, 0.112], [186, -360, 0.1]]]) b.add(both(tube(q, q.map((_, i) => (i === q.length - 1 ? 0.002 : 0.0085)), { n: 5 })), 'you');
        // ---- tank: one great cut stone. Saddle: polished
        const cut = [[0, 0], [0.42, 0.02], [0.86, 0.2, 'd'], [1, 0.48], [0.7, 1], [0, 1]]; b.sheet('stone', g => { g.fillStyle = fade(g, 0, -500, 0, -340, [V2, V1, V0, blend(V0, RD, 0.4)]); g.fillRect(-60, -700, 320, 400); for (const [p, k] of [[[[-30, -404], [40, -478], [60, -370]], 0.5], [[[40, -478], [126, -490], [100, -372], [60, -370]], 0.12], [[[126, -490], [190, -452], [160, -398], [100, -372]], 0.32], [[[-40, -520], [80, -560], [40, -490]], 0.6], [[[80, -560], [220, -540], [130, -492], [40, -490]], 0.35]]) shape(g, p, alpha('#ffffff', k), true); for (const l of [[[-30, -404], [40, -478], [126, -490], [190, -452]], [[40, -478], [60, -370]], [[126, -490], [100, -372]], [[-60, -580], [240, -600]]]) neon(g, l, 1.8, '#ffffff', { halo: 0, core: 0 }); }, g => { g.fillStyle = fade(g, 0, -500, 0, -340, ['#5a2bb0', '#2a0d6e', '#000000']); g.fillRect(-60, -700, 320, 400); });
        b.add(skin([[-26, -422, -20, -404, 0.06], [22, -470, 12, -356, 0.135], [92, -492, 78, -346, 0.176], [150, -472, 138, -384, 0.152], [186, -444, 180, -420, 0.09]], { sub: 1, sec: cut, crease: 4 }), 'stone');
        hull('seat', [[-300, -470, -290, -446, 0.05], [-240, -456, -234, -412, 0.1], [-172, -434, -168, -394, 0.13], [-104, -432, -100, -392, 0.13], [-48, -446, -44, -406, 0.1], [-20, -452, -18, -428, 0.055]], { base: RD, shade: '#07060c', light: RL, deep: 8, high: 3, top: (g, s) => { for (let i = 0; i < 6; i++) brush(g, [[-240 + i * 34, -470 + i * 4], [-226 + i * 34, -500 + i * 4]], [1, 2, 1], ROCK); } }, { paper: true, sec: SEC.seat });
        // ---- crystals: a crown at the front, a fan at the back, clusters where the motor would be
        add([[[0.5, 0.98, 0.03], [0.9, 0.34, 0.12], 0.36, 0.052], [[0.5, 0.9, 0.06], [0.98, -0.12, 0.2], 0.44, 0.058], [[0.46, 0.8, 0.075], [0.9, -0.42, 0.3], 0.34, 0.046], [[0.44, 1.02, 0.08], [0.72, 0.62, 0.42], 0.27, 0.036], [[0.42, 0.9, 0.1], [0.7, 0.1, 0.72], 0.24, 0.036], [[0.4, 0.74, 0.1], [0.62, -0.5, 0.6], 0.22, 0.03]], 'mix');
        add([[[0.52, 0.94, 0], [1, 0.12, 0], 0.62, 0.075], [[0.42, 1.08, 0], [0.62, 0.78, 0], 0.3, 0.05]], 'gem', false); b.add(shard([0.74, 0.9, 0], [1, -0.08, 0], 0.34, 0.045, { turn: 0.5 }), 'you');
        add([[[-0.56, 1.06, 0.03], [-0.86, 0.52, 0.12], 0.56, 0.056], [[-0.6, 1.0, 0.07], [-0.95, 0.24, 0.3], 0.5, 0.05], [[-0.56, 0.95, 0.08], [-0.95, -0.02, 0.42], 0.38, 0.042], [[-0.5, 1.1, 0.06], [-0.55, 0.8, 0.4], 0.34, 0.036], [[-0.52, 0.9, 0.07], [-0.8, -0.34, 0.5], 0.26, 0.034]], 'mix'); add([[[-0.62, 1.06, 0], [-0.93, 0.38, 0], 0.7, 0.07]], 'ice', false); b.add(both(shard([-0.72, 1.04, 0.05], [-0.95, 0.36, 0.2], 0.36, 0.028)), 'you');
        add([[[0.12, 0.42, 0.1], [0.4, -0.35, 0.8], 0.24, 0.05], [[0.0, 0.36, 0.1], [-0.05, -0.4, 0.9], 0.26, 0.055], [[-0.12, 0.42, 0.1], [-0.5, -0.3, 0.8], 0.22, 0.045], [[0.2, 0.56, 0.11], [0.6, 0.1, 0.75], 0.24, 0.048], [[0.04, 0.5, 0.11], [0.2, 0.1, 1], 0.2, 0.05], [[0.24, 0.72, 0.11], [0.5, 0.35, 0.7], 0.2, 0.038]], 'mix'); b.add(both(shard([0.08, 0.44, 0.12], [0.1, -0.1, 1], 0.17, 0.034)), 'you');
        // ---- arms of rock that hold the wheels, points of crystal at their ends; a step for his feet
        const arm = (l, r) => b.add(both(tube(l, r, { n: 5, crease: 4 })), 'rock'); arm([[176, -420, 0.06], [246, -330, 0.13], [290, -240, 0.14], [326, -172, 0.12]], [0.05, 0.046, 0.038, 0.026]); arm([[-120, -250, 0.07], [-190, -236, 0.14], [-270, -196, 0.15], [-326, -172, 0.13]], [0.055, 0.046, 0.04, 0.026]);
        add([[[0.7, 0.66, 0.13], [0.5, 0.75, 0.35], 0.15, 0.024], [[0.62, 0.78, 0.12], [0.2, 0.7, 0.6], 0.14, 0.022], [[-0.6, 0.54, 0.14], [-0.35, 0.85, 0.35], 0.17, 0.026], [[-0.72, 0.48, 0.14], [-0.7, 0.55, 0.4], 0.14, 0.022]], 'mix'); b.add(both(tube([[-104, -226, 0.09], [-100, -224, 0.27]], [0.034, 0.024], { n: 5, crease: 4 })), 'rock');
      },
      wheels(t) {
        const { b } = t, n = 11, prof = [[0.298, 0.03], [0.332, 0.082], [0.392, 0.07], [0.43, 0.026]], loop = prof.concat(prof.slice().reverse().map(q => [q[0], -q[1]]));
        // a slice of the ring, cut like a stone
        const wedge = (a0, a1, k) => { const V = [], T = [], N = loop.length, A = [a0, mix(a0, a1, 0.5), a1]; const pt = (q, a) => [cos(a) * q[0], sin(a) * q[0], q[1]]; for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, o = V.length, sx = ((i + k + s * 2) % 6) * 44, uv = [[sx + 4, 150], [sx + 36, 150], [sx + 36, 20 + 30 * s], [sx + 4, 20 + 30 * s]]; [[loop[i], A[s]], [loop[j], A[s]], [loop[j], A[s + 1]], [loop[i], A[s + 1]]].forEach((q, m) => V.push([...pt(...q), ...uv[m]])); T.push([o, o + 1, o + 2], [o, o + 2, o + 3]); } for (const a of [a0, a1]) { const o = V.length; loop.forEach((q, i) => V.push([...pt(q, a), 6 + (i % 4) * 9, 190 - i * 8])); for (let i = 1; i < N - 1; i++) T.push(a === a0 ? [o, o + i + 1, o + i] : [o, o + i, o + i + 1]); } const [p, q, r] = T[0].map(i => V[i]), e = q.map((v, i) => v - p[i]), f = r.map((v, i) => v - p[i]), am = mix(a0, a1, 0.25), cx = [cos(am) * 0.365, sin(am) * 0.365, 0], nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; return { V, T: nn[0] * (p[0] - cx[0]) + nn[1] * (p[1] - cx[1]) + nn[2] * (p[2] - cx[2]) < 0 ? T.map(t => [t[0], t[2], t[1]]) : T, crease: 4 }; };
        for (const [node, x, k] of [['WheelRear', -0.815, 1.22], ['WheelFront', 0.835, 1]]) {
          b.node = node; b.hubs[node] = [x, 0.43, 0]; const wide = m => ({ ...m, V: m.V.map(v => [v[0], v[1], v[2] * k, v[3], v[4]]) });
          for (let i = 0; i < n; i++) b.add(wide(wedge(TAU * (i + 0.055) / n, TAU * (i + 0.945) / n, i)), i % 3 === 1 ? 'ice' : 'gem'); b.add(wide(lathe([[0.305, 0.02], [0.375, 0.05], [0.405, 0.02], [0.405, -0.02], [0.375, -0.05], [0.305, -0.02], [0.305, 0.02]], { n: 33 })), 'you', { fine: true });
          for (let i = 0; i < 6; i++) { const a = TAU * i / 6; b.add(shard([cos(a) * 0.03, sin(a) * 0.03, 0], [cos(a), sin(a), 0], 0.285, 0.03, { shift: i, tip: 0.5 }), i % 2 ? 'ice' : 'gem'); b.add(both(shard([cos(a + 0.52) * 0.2, sin(a + 0.52) * 0.2, 0.035], [cos(a + 0.9), sin(a + 0.9), 0.3], 0.075, 0.016, { shift: i })), 'you', { fine: true }); }
          b.add(both(drum(0, 0, 0.06, 0, 0.1 * k, { n: 6, b: 0.03, crease: 4 })), 'you');
        }
      },
    });
  }

  window.Bikes4 = { shard, blocks, BARE };
  Object.assign(window.Designs, { pixel, geode });
})();
