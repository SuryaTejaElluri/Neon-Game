// =====================================================================
// Bike workshop, part 1: shapes, paint and export. Runs in a browser page (tools/workshop/index.html),
// started by  node tools/make-models.js  . No Blender needed.
//
// A bike is drawn like a side view on paper. Paper units: 400 = 1 metre in the game, x to the front, y DOWN,
// ground at y = 0 (so a point 1 m up is at y = -400). Every panel has an outline on that paper and is then
// inflated into 3D; whatever is painted on the paper inside the outline ends up on the panel (both sides alike).
//
//   solid(outline)   one closed body across the middle (mudguard, engine block)
//   plate(outline)   a panel on each side (fairings, frame), standing on a given half width
//   skin(stations)   a body through cross sections (tank, seat, tail, nose)
//   tube / drum      pipes and round covers
//   wheel(...)       a wheel around its own hub
//
// What the game relies on (see js/bike.js): nodes Body, WheelFront, WheelRear; +X is forward; materials called
// Glow follow the player's colour, ArtFine gets no ink outline. Riders sit on (-0.31, 1.08) with their hands
// on (0.40, 1.12, +-0.30) and their feet on (-0.25, 0.57, +-0.21), whatever the bike (js/rider.js, FIT).
// =====================================================================
(function () {
  'use strict';
  const U = 400, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l, l]; };

  // ---------------------------------------------------------------- lines
  // [x, y] a corner · [x, y, 12] a corner rounded off by 12 · [x, y, 's'] the line runs smoothly through this point
  function line(pts, closed = true) {
    const n = pts.length, out = [], at = i => pts[((i % n) + n) % n], S = i => at(i)[2] === 's';
    const put = (x, y) => { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - y) > 0.05) out.push([x, y]); };
    for (let i = 0; i < n; i++) {
      const a = at(i), r = typeof a[2] === 'number' ? a[2] : 0, end = !closed && (i === 0 || i === n - 1);
      if (r && !end) {
        const p = dir(a, at(i - 1)), q = dir(a, at(i + 1)), k = Math.min(r, p[2] * 0.48, q[2] * 0.48);
        const A = [a[0] + p[0] * k, a[1] + p[1] * k], B = [a[0] + q[0] * k, a[1] + q[1] * k];
        for (let j = 0; j <= 5; j++) { const t = j / 5, u = 1 - t; put(u * u * A[0] + 2 * u * t * a[0] + t * t * B[0], u * u * A[1] + 2 * u * t * a[1] + t * t * B[1]); }
      } else put(a[0], a[1]);
      if (!closed && i === n - 1) break;
      const b = at(i + 1);
      if (S(i) || S(i + 1)) {
        const l = dir(a, b)[2], h = l * 0.36, ta = S(i) && (closed || i > 0) && dir(at(i - 1), b), tb = S(i + 1) && (closed || i + 1 < n - 1) && dir(a, at(i + 2));
        const c1 = ta && [a[0] + ta[0] * h, a[1] + ta[1] * h], c2 = tb && [b[0] - tb[0] * h, b[1] - tb[1] * h];
        const C1 = c1 || [mix(a[0], (c2 || b)[0], 0.45), mix(a[1], (c2 || b)[1], 0.45)], C2 = c2 || [mix(b[0], (c1 || a)[0], 0.45), mix(b[1], (c1 || a)[1], 0.45)];
        const k = Math.max(3, Math.round(l / 9));
        for (let j = 1; j < k; j++) { const t = j / k, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; put(w[0] * a[0] + w[1] * C1[0] + w[2] * C2[0] + w[3] * b[0], w[0] * a[1] + w[1] * C1[1] + w[2] * C2[1] + w[3] * b[1]); }
      }
    }
    if (closed && out.length > 2) { const f = out[0], l = out[out.length - 1]; if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.05) out.pop(); }
    return out;
  }
  const area = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const split = (p, h) => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], k = Math.max(1, Math.ceil(dir(a, b)[2] / h)); for (let j = 0; j < k; j++) o.push([mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)]); }); return o; };
  // drops points that hardly bend the line, so curves don't cost more triangles than they show
  const thin = (p, h) => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = o[o.length - 1], b = p[i], c = p[(i + 1) % p.length], d1 = dir(a, b), d2 = dir(b, c); if (d1[2] < h && d1[0] * d2[0] + d1[1] * d2[1] > 0.985) continue; o.push(b); } return o; };
  const inside = (loops, x, y) => { let c = false; for (const p of loops) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const distTo = (loops, x, y) => { let m = 1e18; for (const p of loops) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / q) : 0, ex = x - a[0] - dx * t, ey = y - a[1] - dy * t; m = Math.min(m, ex * ex + ey * ey); } return Math.sqrt(m); };

  // ---------------------------------------------------------------- triangles inside an outline
  function delaunay(P) {                                 // sweep from left to right; circles left of the sweep are finished
    const n = P.length, ix = [...P.keys()].sort((a, b) => P[a][0] - P[b][0]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const d = Math.max(x1 - x0, y1 - y0, 1) * 30, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, Q = P.concat([[cx - d, cy - d], [cx, cy + d], [cx + d, cy - d]]);
    const circle = (a, b, c) => { const A = Q[a], B = Q[b], C = Q[c], bx = B[0] - A[0], by = B[1] - A[1], ex = C[0] - A[0], ey = C[1] - A[1], D = 2 * (bx * ey - by * ex); if (Math.abs(D) < 1e-12) return null; const b2 = bx * bx + by * by, c2 = ex * ex + ey * ey, ux = (ey * b2 - by * c2) / D, uy = (bx * c2 - ex * b2) / D; return { a, b, c, x: A[0] + ux, y: A[1] + uy, r: ux * ux + uy * uy }; };
    let open = [circle(n, n + 1, n + 2)]; const done = [];
    for (const i of ix) {
      const p = Q[i], edges = new Map(), keep = [];
      const edge = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; edges.has(k) ? edges.set(k, null) : edges.set(k, [a, b]); };
      for (const t of open) {
        const dx = p[0] - t.x, dy = p[1] - t.y;
        if (dx > 0 && dx * dx > t.r + 1e-9) { done.push(t); continue; }
        if (dx * dx + dy * dy - t.r > 1e-9) { keep.push(t); continue; }
        edge(t.a, t.b); edge(t.b, t.c); edge(t.c, t.a);
      }
      open = keep; for (const e of edges.values()) if (e) { const c = circle(e[0], e[1], i); if (c) open.push(c); }
    }
    return done.concat(open).filter(t => t.a < n && t.b < n && t.c < n).map(t => [t.a, t.b, t.c]);
  }
  // Each outline point's way inwards: `b` far, less where the shape is narrow. -> the inner outline, point for point
  function inset(loops, b) {
    const E = []; loops.forEach((l, q) => l.forEach((p, i) => E.push([p, l[(i + 1) % l.length], q, i, l.length])));
    const hit = (p, d, q, i) => { let m = 1e9; for (const [a, c, Q, I, n] of E) { if (Q === q && (I === i || (I + 1) % n === i)) continue; const ex = c[0] - a[0], ey = c[1] - a[1], D = d[0] * ey - d[1] * ex; if (Math.abs(D) < 1e-9) continue; const wx = a[0] - p[0], wy = a[1] - p[1], t = (wx * ey - wy * ex) / D, u = (wx * d[1] - wy * d[0]) / D; if (t > 1e-6 && u > -0.01 && u < 1.01) m = Math.min(m, t); } return m; };
    return loops.map((l, q) => {
      const n = l.length, R = l.map((p, i) => { const u = dir(l[(i + n - 1) % n], p), v = dir(p, l[(i + 1) % n]), m = dir([0, 0], [-u[1] - v[1], u[0] + v[0]]), k = Math.max(0.42, -u[1] * m[0] + u[0] * m[1]), t = Math.min(b / k, hit(p, m, q, i) * 0.42); return [p[0] + m[0] * t, p[1] + m[1] * t]; });
      for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = R[i], c = R[j]; if ((c[0] - a[0]) * (l[j][0] - l[i][0]) + (c[1] - a[1]) * (l[j][1] - l[i][1]) < 0) { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; R[i] = m; R[j] = m.slice(); } }   // crossed over in a tight corner: meet in the middle
      return R;
    });
  }
  // An outline (with holes) as: a band of width `b` along the edge + triangles filling the rest.
  // -> { loops: outline, inner: inner outline (same point count), ids: inner outline -> index in P, P: points of the middle, T: its triangles }
  function shell(outer, holes, o = {}) {
    const e = o.edge || 14, h = o.grid || 60, b = o.b || 0;
    let loops = [outer, ...(holes || [])].map((p, i) => { p = thin(split(p, e * 1.6), e * 0.55); return (area(p) > 0) === (i === 0) ? p : p.reverse(); });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 1e-4;
    for (let round = 0; ; round++) {
      const inner = b ? inset(loops, b) : loops, P = [], put = p => P.push([p[0] + rnd(), p[1] + rnd()]) - 1, same = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]) < 0.35;
      const ids = inner.map(l => { const a = []; l.forEach((p, i) => a.push(i && same(p, l[i - 1]) ? a[i - 1] : put(p))); if (l.length > 1 && a[0] !== a[a.length - 1] && same(l[0], l[l.length - 1])) { const z = a[a.length - 1]; for (let i = a.length - 1; i >= 0 && a[i] === z; i--) a[i] = a[0]; } return a; });
      const poly = ids.map(a => a.filter((k, i) => k !== a[(i + a.length - 1) % a.length]).map(k => P[k])).filter(l => l.length > 2);
      if (h < 9000 && poly.length) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of poly[0]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
        let row = 0; for (let y = y0 + h * 0.4; y < y1; y += h * 0.866, row++) for (let x = x0 + (row % 2 ? h * 0.5 : 0); x < x1; x += h) if (inside(poly, x, y) && distTo(poly, x, y) > h * 0.36) put([x, y]);
      }
      const T = tri(P, poly), E = new Set(); for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3]; E.add(Math.min(a, c) * 1e5 + Math.max(a, c)); }
      let miss = 0; const next = loops.map((l, q) => { const out = []; l.forEach((p, i) => { out.push(p); const j = (i + 1) % l.length, a = ids[q][i], c = ids[q][j]; if (a !== c && !E.has(Math.min(a, c) * 1e5 + Math.max(a, c)) && dir(p, l[j])[2] > 3) { miss++; out.push([(p[0] + l[j][0]) / 2, (p[1] + l[j][1]) / 2]); } }); return out; });
      if (miss && round < 6) { loops = next; continue; }
      return { loops, inner, ids, P, T };
    }
  }
  // triangles between points, only those inside the outlines, all turning the same way
  const tri = (P, loops) => delaunay(P).filter(t => { const a = P[t[0]], b = P[t[1]], c = P[t[2]]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.02 && inside(loops, (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3); })
    .map(t => { const a = P[t[0]], b = P[t[1]], c = P[t[2]]; return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? t : [t[0], t[2], t[1]]; });

  // ---------------------------------------------------------------- one bike being built
  // Points: x, y, z in metres + the spot on the paper (a, b) their paint comes from.
  class Bike {
    constructor(o = {}) { this.parts = []; this.layers = new Map(); this.flat = new Map(); this.crease = 38; Object.assign(this, o); }
    // a sheet of paper. Parts on the same sheet share the paint; overlapping parts need different sheets.
    sheet(name, paint, glow) { this.layers.set(name, { name, paint, glow, box: [1e9, 1e9, -1e9, -1e9] }); return name; }
    // where a part gets its look: 'sheet name' · '#rrggbb' flat colour · 'neon:#rrggbb' glows · 'you' the player's colour
    add(part, look, o = {}) {
      const p = { V: part.V, T: part.T, look, node: o.node || this.node || 'Body', fine: !!(o.fine ?? this.fine), crease: o.crease ?? part.crease ?? this.crease };
      if (part.N) p.N = part.N; if (part.W) p.W = part.W; if (o.mat) p.mat = o.mat;
      if (o.move) p.V = p.V.map(v => [v[0] + o.move[0], v[1] + o.move[1], v[2] + (o.move[2] || 0), v[3], v[4]]);
      const l = this.layers.get(look);
      if (l) for (const v of p.V) { l.box[0] = Math.min(l.box[0], v[3]); l.box[1] = Math.min(l.box[1], v[4]); l.box[2] = Math.max(l.box[2], v[3]); l.box[3] = Math.max(l.box[3], v[4]); }
      else if (look[0] !== '#' && !look.startsWith('neon:') && look !== 'you') throw new Error('no sheet called ' + look);
      this.parts.push(p); return p;
    }
  }
  const at = (x, y, z) => [x / U, -y / U, z, x, y];             // paper -> a point of the bike
  // turns the triangles so that the outside is outside, seen from the point c
  const orient = (m, c) => { let v = 0; for (const t of m.T) { const [p, q, r] = t.map(i => [m.V[i][0] - c[0], m.V[i][1] - c[1], m.V[i][2] - c[2]]); v += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); } if (v < 0) m.T = m.T.map(t => [t[0], t[2], t[1]]); return m; };
  const flip = m => ({ V: m.V.map(v => [v[0], v[1], -v[2], v[3], v[4]]), T: m.T.map(t => [t[0], t[2], t[1]]), crease: m.crease });
  const join = (...l) => { const V = [], T = []; for (const m of l) { const o = V.length; V.push(...m.V); for (const t of m.T) T.push([t[0] + o, t[1] + o, t[2] + o]); } return { V, T, crease: l[0].crease }; };
  const both = m => join(m, flip(m));                             // the same thing on the left side
  const fn = v => (typeof v === 'function' ? v : () => v);
  const round = (t, p) => (t >= 1 ? 1 : Math.pow(1 - Math.pow(1 - t, p), 1 / p));

  // The near face of a shell: z(x, y) in the middle, falling to `low(x, y)` at the edge over `steps` rings. pull: how much
  // of the edge takes its colour from further in (1: an edge seen from above doesn't show a smeared side view).
  function face(f, z, low, steps, p, pull) {
    const V = f.P.map(q => at(q[0], q[1], z(q[0], q[1]))), T = f.T.map(k => [k[0], k[2], k[1]]), rim = [];
    f.loops.forEach((l, q) => {
      const n = l.length; let last = f.ids[q];
      for (let s = steps.length - 1; s >= 0; s--) {
        const base = V.length, now = l.map((_, i) => base + i);
        l.forEach((a, i) => { const c = f.inner[q][i], x = mix(a[0], c[0], steps[s]), y = mix(a[1], c[1], steps[s]), v = at(x, y, mix(low(x, y), z(c[0], c[1]), round(steps[s], p))); if (pull) { v[3] = mix(x, c[0], pull); v[4] = mix(y, c[1], pull); } V.push(v); });
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([now[i], last[i], now[j]], [now[j], last[i], last[j]]); }
        last = now;
      }
      rim.push(last);
    });
    return { V, T: T.filter(t => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]), rim };
  }
  // a closed body: `w` half width (metres, a number or (x, y) => metres), `b` how far in from the edge it curves (paper), `p` roundness
  function solid(outer, o = {}) {
    const w = fn(o.w ?? 0.1), f = shell(outer, o.holes, { edge: o.edge, grid: o.grid ?? 70, b: o.b ?? 16 }), m = face(f, w, () => 0, o.steps || [0, 0.13, 0.45], o.p ?? 2, o.pull ?? 1);
    return { ...both(m), crease: o.crease };
  }
  // a panel on each side: `z` where its face stands, `t` thickness, `b` rounded edge.
  // -> { face, wall, back }: painted front, the thin sides (one plain colour), the inside
  function plate(outer, o = {}) {
    const z = fn(o.z ?? 0.15), b = o.b ?? 7, t = o.t ?? 0.03, bz = b ? Math.min(b / U * (o.lift ?? 1), t * 0.9) : 0, f = shell(outer, o.holes, { edge: o.edge, grid: o.grid ?? 60, b });
    const m = face(f, z, (x, y) => z(x, y) - bz, b ? [0, 0.4] : [], 2, 0), WV = [], WT = [], Q = f.loops.flat();
    if (b) f.loops.forEach((l, q) => l.forEach((p, i) => { const v = m.V[m.rim[q][i]], c = f.inner[q][i], k = Math.min(1, 2.6 / (Math.hypot(c[0] - p[0], c[1] - p[1]) || 1)); v[3] = mix(p[0], c[0], k); v[4] = mix(p[1], c[1], k); }));       // the very edge takes its colour from inside the ink line
    f.loops.forEach((l, q) => { const base = WV.length, n = l.length; l.forEach((p, i) => { const r = m.V[m.rim[q][i]], v = at(p[0], p[1], z(p[0], p[1]) - t); WV.push(r.slice(), v); }); for (let i = 0; i < n; i++) { const a = base + i * 2, c = base + (i + 1) % n * 2; WT.push([a, c, c + 1], [a, c + 1, a + 1]); } });
    return { face: { V: m.V, T: m.T, crease: o.crease ?? 50 }, wall: { V: WV, T: WT, crease: 40 }, back: { V: Q.map(q => at(q[0], q[1], z(q[0], q[1]) - t)), T: tri(Q.map((q, i) => [q[0] + (i % 7) * 1e-5, q[1] + (i % 5) * 1e-5]), f.loops), crease: 60 } };
  }

  // Cross sections from the front view: [z 0..1, how far down 0..1]. 'd' on a point: from there up it is a deck (seen
  // from above), and its paint lies above the outline on the paper instead of being smeared from the side.
  const SECTION = {
    round: k => Array.from({ length: k + 1 }, (_, i) => { const a = PI * i / k; return [Math.sin(a), (1 - Math.cos(a)) / 2]; }),
    box: (k, p = 4) => Array.from({ length: k + 1 }, (_, i) => { const a = PI * i / k, c = Math.cos(a), s = Math.sin(a); return [Math.pow(Math.abs(s), 2 / p), (1 - Math.sign(c) * Math.pow(Math.abs(c), 2 / p)) / 2]; }),
  };
  // stations: [top x, top y, bottom x, bottom y, half width, (options)] in paper units, half width in metres.
  // The surface runs smoothly through them; { hard: 1 } makes an edge there. `sec` a section, or (t 0..1) => section.
  function skin(st, o = {}) {
    const sub = o.sub ?? 4, S = [], n = st.length, opt = i => st[i][5] || {};
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < (i === n - 2 ? sub + 1 : sub); j++) {
      const t = j / sub, a = st[i], b = st[i + 1], p = i > 0 && !opt(i).hard ? st[i - 1] : null, q = i + 2 < n && !opt(i + 1).hard ? st[i + 2] : null, r = [];
      for (let k = 0; k < 5; k++) {
        const m0 = p ? (b[k] - p[k]) / 2 : b[k] - a[k], m1 = q ? (q[k] - a[k]) / 2 : b[k] - a[k], t2 = t * t, t3 = t2 * t, d = b[k] - a[k];
        const lim = m => (d === 0 ? 0 : clamp(m / d, 0, 3) * d);                            // never swings past a station
        r.push((2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * lim(m0) + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * lim(m1));
      }
      r.push((i + t) / (n - 1)); S.push(r);
    }
    const sec = typeof o.sec === 'function' ? o.sec : () => o.sec || SECTION.round(10), V = [], T = [], k0 = sec(0).length, open = !!o.open;
    const ring = 2 * k0 - (open ? 0 : 2);                        // near side top -> bottom, then the far side back up
    for (const r of S) {
      const c = sec(r[5]), kd = o.unroll ? -1 : c.findIndex(q => q[2] === 'd'), row = c.map(q => at(mix(r[0], r[2], q[1]), mix(r[1], r[3], q[1]), q[0] * r[4]));
      for (let i = kd - 1; i >= 0; i--) row[i][4] = row[i + 1][4] - Math.hypot(row[i][1] - row[i + 1][1], row[i][2] - row[i + 1][2]) * U;
      if (o.unroll) for (let i = 0, a = 0; i < k0; i++) { if (i) a += Math.hypot(row[i][0] - row[i - 1][0], row[i][1] - row[i - 1][1], row[i][2] - row[i - 1][2]) * U; row[i][3] = a; }
      for (let i = 0; i < k0; i++) V.push(row[i]); for (let i = k0 - (open ? 1 : 2); i >= (open ? 0 : 1); i--) { const v = row[i]; V.push([v[0], v[1], -v[2], v[3], v[4]]); }
    }
    const m = S.length; for (let s = 0; s < m - 1; s++) for (let i = 0; i < ring - (open ? 1 : 0); i++) { if (open && i === k0 - 1) continue; const a = s * ring + i, b = s * ring + (i + 1) % ring; T.push([a, a + ring, b + ring], [a, b + ring, b]); }
    if (!open) for (const s of [0, m - 1]) { const r = S[s]; if (Math.hypot(r[0] - r[2], r[1] - r[3]) < 1.5 && r[4] < 0.004) continue; for (let i = 1; i < ring - 1; i++) T.push(s ? [s * ring, s * ring + i + 1, s * ring + i] : [0, i, i + 1]); }
    const M = { V, T, crease: o.crease ?? 38 };
    const c = V.reduce((s, v) => [s[0] + v[0] / V.length, s[1] + v[1] / V.length], [0, 0]);
    return orient(M, [...c, 0]);
  }

  // Where on the paper is this spot of a skin? Seen from the front (z, y) or from the side (x, y), in metres.
  function spot(m, u, v, side) {
    const p = side ? 0 : 2; let best = null, bd = 1e9;
    for (const t of m.T) { const [a, b, c] = t.map(i => m.V[i]); if (a[2] < -1e-6 || b[2] < -1e-6 || c[2] < -1e-6) continue; const D = (b[1] - c[1]) * (a[p] - c[p]) + (c[p] - b[p]) * (a[1] - c[1]); if (Math.abs(D) < 1e-10) continue; const l = ((b[1] - c[1]) * (u - c[p]) + (c[p] - b[p]) * (v - c[1])) / D, k = ((c[1] - a[1]) * (u - c[p]) + (a[p] - c[p]) * (v - c[1])) / D, r = 1 - l - k, off = Math.max(0, -l, -k, -r); if (off < bd - 1e-9) { bd = off; best = [l * a[3] + k * b[3] + r * c[3], l * a[4] + k * b[4] + r * c[4]]; } if (!off) break; }
    return best;
  }
  // the inside of an open shell (seen from behind), a hair further in
  const lining = m => ({ V: m.V.map(v => v.slice()), T: m.T.map(t => [t[0], t[2], t[1]]), crease: m.crease });

  // a pipe through 3D points [x, y (paper), z (metres)]; radius in metres (a number or one per point). flat: height / width
  function tube(pts, rad, o = {}) {
    const n = o.n ?? 10, k = o.sub ?? (o.smooth ? 5 : 1), Q = [], R = [], N = pts.length, r = i => (Array.isArray(rad) ? rad[i] : rad), M = pts.map(p => [p[0] / U, -p[1] / U, p[2]]);
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < (i === N - 2 ? k + 1 : k); j++) {
      const t = j / k, a = M[i], b = M[i + 1], p = M[i - 1] || a, q = M[i + 2] || b;
      Q.push(o.smooth ? [0, 1, 2].map(c => 0.5 * (2 * a[c] + (b[c] - p[c]) * t + (2 * p[c] - 5 * a[c] + 4 * b[c] - q[c]) * t * t + (3 * a[c] - p[c] - 3 * b[c] + q[c]) * t * t * t)) : [0, 1, 2].map(c => mix(a[c], b[c], t)));
      R.push(mix(r(i), r(i + 1), t));
    }
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const V = [], T = []; let u = null, len = 0;
    Q.forEach((c, i) => {
      const d = unit(sub(Q[Math.min(i + 1, Q.length - 1)], Q[Math.max(i - 1, 0)])); if (i) len += Math.hypot(...sub(c, Q[i - 1]));
      if (!u) u = unit(cross(d, Math.abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])); u = unit(u.map((v, a) => v - dot(u, d) * d[a])); const w = cross(d, u);
      for (let j = 0; j < n; j++) { const a = TAU * j / n + (o.turn || 0), x = Math.cos(a) * R[i] * (o.flat ?? 1), y = Math.sin(a) * R[i], p = [0, 1, 2].map(m => c[m] + u[m] * x + w[m] * y); V.push([...p, ...(o.wrap ? [o.wrap[0] + ((j <= n / 2 ? j : n - j) / (n / 2)) * o.wrap[2], o.wrap[1] + len * U] : [p[0] * U, -p[1] * U])]); }
      if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * n + j, b = (i - 1) * n + (j + 1) % n; T.push([a, b, b + n], [a, b + n, a + n]); }
    });
    if (o.caps !== false) for (const s of [0, Q.length - 1]) for (let j = 1; j < n - 1; j++) T.push(s ? [s * n, s * n + j, s * n + j + 1] : [0, j + 1, j]);
    return orient({ V, T, crease: o.crease ?? (o.flatShade ? 10 : 50) }, Q[Q.length >> 1]);
  }
  // a round cover standing out sideways: centre on paper, radius (metres), from half width z0 out to z1, rounded edge b (metres)
  function drum(x, y, r, z0, z1, o = {}) {
    const n = o.n ?? 28, b = Math.min(o.b ?? 0.008, Math.abs(z1 - z0), r * 0.5), prof = o.profile || [[r, z0], [r, z1 - b], [r - b * 0.3, z1 - b * 0.3], [r - b, z1], [0, z1 + (o.dome || 0)]], V = [], T = [];
    prof.forEach(([q, z], i) => { for (let j = 0; j < n; j++) { const a = TAU * j / n + (o.turn || 0); V.push(at(x + Math.cos(a) * q * U, y - Math.sin(a) * q * U, z)); } if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * n + j, c = (i - 1) * n + (j + 1) % n; T.push([a, c, c + n], [a, c + n, a + n]); } });
    if (o.closed) for (let j = 1; j < n - 1; j++) T.push([0, j + 1, j]);                       // seen from behind too
    return orient({ V, T, crease: o.crease ?? 35 }, [x / U, -y / U, o.closed ? (z0 + z1) / 2 : z0]);
  }
  // turned around the wheel's axle: profile of [radius, z]; `uv(i, a)` -> spot on the paper
  function lathe(prof, o = {}) {
    const n = o.n ?? 48, V = [], T = [], a0 = o.from ?? 0, a1 = o.to ?? TAU, full = Math.abs(a1 - a0 - TAU) < 1e-6 && !o.uv;
    const m = full ? n : n + 1;
    prof.forEach(([r, z], i) => { for (let j = 0; j < m; j++) { const a = mix(a0, a1, j / n), x = Math.cos(a) * r, y = Math.sin(a) * r; V.push([x, y, z, ...(o.uv ? o.uv(i, j, r, z) : [x * U, -y * U])]); } if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * m + j, c = (i - 1) * m + (j + 1) % m; T.push([a, c, c + m], [a, c + m, a + m]); } });
    return orient({ V, T, crease: o.crease ?? 40 }, [0, 0, 0]);
  }
  // the same thing turned around the axle; the paint turns along (its own spot on the paper), or stays (all copies share one drawing)
  const spin = (m, a, stay) => { const c = Math.cos(a), s = Math.sin(a); return { V: m.V.map(v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2], ...(stay ? [v[3], v[4]] : [v[3] * c + v[4] * s, v[4] * c - v[3] * s])]), T: m.T, crease: m.crease }; };

  // ---------------------------------------------------------------- finishing: soft / hard edges, paint sheets, file
  function normals(p) {                                       // corners sharper than `crease` degrees stay hard
    const { V, T } = p, cos = Math.cos(p.crease * PI / 180), key = v => Math.round(v[0] * 2e4) + ',' + Math.round(v[1] * 2e4) + ',' + Math.round(v[2] * 2e4), id = new Map(), W = V.map(v => { const k = key(v); if (!id.has(k)) id.set(k, id.size); return id.get(k); });
    const F = [], by = Array.from({ length: id.size }, () => []), keep = [];
    for (const t of T) { const [a, b, c] = t.map(i => V[i]); if (W[t[0]] === W[t[1]] || W[t[1]] === W[t[2]] || W[t[0]] === W[t[2]]) continue; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-12) continue; const f = F.length; F.push({ n, d: n.map(q => q / l) }); for (const i of t) by[W[i]].push(f); keep.push(t); }
    const out = { pos: [], nor: [], ab: [], idx: [] }, seen = new Map();
    keep.forEach((t, f) => { for (const i of t) { const n = [0, 0, 0]; for (const g of by[W[i]]) { const d = F[g].d, e = F[f].d; if (d[0] * e[0] + d[1] * e[1] + d[2] * e[2] >= cos) for (let c = 0; c < 3; c++) n[c] += F[g].n[c]; } const l = Math.hypot(...n) || 1, q = n.map(c => Math.round(c / l * 127)), v = V[i], k = W[i] + '|' + q + '|' + v[3].toFixed(1) + ',' + v[4].toFixed(1); let j = seen.get(k); if (j === undefined) { j = out.pos.length / 3; seen.set(k, j); out.pos.push(v[0], v[1], v[2]); out.nor.push(...q); out.ab.push(v[3], v[4]); } out.idx.push(j); } });
    return out;
  }
  // a sculpted part (see sculpt.js) comes with its directions, and with the bones that carry it
  function given(p) { const o = { pos: [], nor: [], ab: [], idx: p.T.flat(), jo: p.W && [], we: p.W && [] }; p.V.forEach((v, i) => { o.pos.push(v[0], v[1], v[2]); o.nor.push(...p.N[i].map(c => Math.round(clamp(c, -1, 1) * 127))); o.ab.push(v[3], v[4]); if (p.W) for (const [b, w] of p.W[i]) { o.jo.push(b); o.we.push(w); } }); return o; }
  function pack(rects, W, H) {                                // biggest first, into the lowest free corner
    const placed = [], hit = (x, y, w, h) => placed.some(q => x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + h);
    for (const r of rects.slice().sort((a, b) => b.h * b.w - a.h * a.w)) {
      let best = null; const xs = [0, ...placed.map(q => q.x + q.w)], ys = [0, ...placed.map(q => q.y + q.h)];
      for (const y of ys) for (const x of xs) if (x + r.w <= W && y + r.h <= H && !hit(x, y, r.w, r.h) && (!best || y + r.h < best.y + best.h || (y + r.h === best.y + best.h && x < best.x))) best = { x, y, w: r.w, h: r.h };
      if (!best) return null; Object.assign(r, best); placed.push(r);
    }
    return rects;
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const webp = (c, q) => { const s = atob(c.toDataURL('image/webp', q).split(',')[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

  // -> { glb: Uint8Array, art: canvas, glow: canvas, stats }
  function finish(bike, o = {}) {
    const W = o.width || 1024, H = o.height || 1024, PAD = 7, used = [...bike.layers.values()].filter(l => l.box[2] > l.box[0]);
    let k = o.scale || 1.7, rects; for (; ; k *= 0.975) { rects = used.map(l => ({ l, w: Math.ceil((l.box[2] - l.box[0]) * k) + PAD * 2, h: Math.ceil((l.box[3] - l.box[1]) * k) + PAD * 2 })); rects.push({ sw: 1, w: 132, h: 36 }); if (pack(rects, W, H)) break; if (k < 0.2) throw new Error('paint does not fit'); }
    const art = canvas(W, H), gs = o.glow || 0.5, glow = canvas(W * gs, H * gs), A = art.getContext('2d'), G = glow.getContext('2d'); A.fillStyle = '#15171c'; A.fillRect(0, 0, W, H); G.fillStyle = '#000'; G.fillRect(0, 0, W, H);
    const where = new Map();
    for (const r of rects) {
      if (r.sw) { where.set('sw', r); continue; }
      const l = r.l, t = [k, 0, 0, k, r.x + PAD - l.box[0] * k, r.y + PAD - l.box[1] * k]; where.set(l.name, t);
      for (const [g, f, s] of [[A, l.paint, 1], [G, l.glow, gs]]) if (f) { g.save(); g.setTransform(s, 0, 0, s, 0, 0); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.setTransform(t[0] * s, 0, 0, t[3] * s, t[4] * s, t[5] * s); g.lineJoin = g.lineCap = 'round'; f(g, l.box); g.restore(); }
    }
    const sw = where.get('sw'), tile = hex => { let t = bike.flat.get(hex); if (!t) { const i = bike.flat.size; if (i >= 44) throw new Error('too many flat colours'); t = [sw.x + (i % 22) * 6, sw.y + Math.floor(i / 22) * 6 * 2]; bike.flat.set(hex, t); A.fillStyle = hex; A.fillRect(t[0], t[1], 6, 12); } return [(t[0] + 3) / W, (t[1] + 6) / H]; };
    const nodes = {}, stats = { triangles: 0, points: 0, paper: +(k * U).toFixed(0) };
    for (const p of bike.parts) {
      const m = p.N ? given(p) : normals(p), art = bike.cloth ? 'Suit' : 'Art', mat = p.mat || (p.look === 'you' ? 'Glow' : p.look.startsWith('neon:') ? p.look : p.fine ? art + 'Fine' : art), node = nodes[p.node] = nodes[p.node] || {}, g = node[mat] = node[mat] || { pos: [], nor: [], uv: [], idx: [], jo: [], we: [] }, base = g.pos.length / 3;
      const t = where.get(p.look), f = p.look[0] === '#' ? tile(p.look) : null;
      for (const v of m.pos) g.pos.push(v); for (const v of m.nor) g.nor.push(v); for (const i of m.idx) g.idx.push(base + i); if (bike.cloth) { if (!m.jo) throw new Error('a part without bones'); for (const v of m.jo) g.jo.push(v); for (const v of m.we) g.we.push(v); }
      if (/^(Art|Suit)/.test(mat)) for (let i = 0; i < m.ab.length; i += 2) f ? g.uv.push(...f) : g.uv.push((m.ab[i] * t[0] + t[4]) / W, (m.ab[i + 1] * t[3] + t[5]) / H);
      stats.triangles += m.idx.length / 3; stats.points += m.pos.length / 3; stats[p.node] = (stats[p.node] || 0) + m.idx.length / 3;
    }
    // ---- glTF: whole numbers for places (-1..1 times SC), directions and paint spots
    const SC = o.span || bike.span || 1.6, J = { asset: { version: '2.0', generator: 'Turbo Trails workshop' }, ...(bike.extras ? { extras: bike.extras } : {}), extensionsUsed: ['KHR_materials_unlit'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [], textures: [{ source: 0 }], images: [] }, bin = []; let size = 0;
    const view = arr => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), i = J.bufferViews.length; J.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length }); bin.push(b); size += b.length; const pad = (4 - size % 4) % 4; if (pad) { bin.push(new Uint8Array(pad)); size += pad; } return i; };
    const acc = (arr, type, comp, ex = {}) => { J.accessors.push({ bufferView: view(arr), componentType: { Int16Array: 5122, Uint16Array: 5123, Int8Array: 5120, Uint8Array: 5121 }[arr.constructor.name], count: arr.length / comp, type, ...ex }); return J.accessors.length - 1; };
    const mats = new Map();
    const matOf = name => { if (mats.has(name)) return mats.get(name); const i = J.materials.length; if (name === 'Glow') J.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [0.6, 0.95, 1, 1] } }); else if (name.startsWith('neon:')) { const h = parseInt(name.slice(6), 16), c = [h >> 16, h >> 8 & 255, h & 255].map(v => +lin(v / 255).toFixed(4)); J.materials.push({ name: 'Neon', pbrMetallicRoughness: { baseColorFactor: [...c, 1] }, extensions: { KHR_materials_unlit: {} } }); } else J.materials.push({ name, pbrMetallicRoughness: { metallicFactor: 0.2, roughnessFactor: 0.5, baseColorTexture: { index: 0 } }, ...(bike.shine ? { emissiveFactor: [1, 1, 1], emissiveTexture: { index: 1 }} : {}) }); mats.set(name, i); return i; };
    bike.shine = used.some(l => l.glow);
    for (const [name, groups] of Object.entries(nodes)) {
      const prim = [], off = bike.hubs && bike.hubs[name];
      for (const [mat, g] of Object.entries(groups)) {
        if (g.pos.length / 3 > 65535) throw new Error('too many points');
        const a = { POSITION: acc(Int16Array.from(g.pos, v => Math.round(clamp(v / SC, -1, 1) * 32767)), 'VEC3', 3, { normalized: true, extras: { scale: SC } }), NORMAL: acc(Int8Array.from(g.nor), 'VEC3', 3, { normalized: true }) };
        if (g.uv.length) a.TEXCOORD_0 = acc(Uint16Array.from(g.uv, v => Math.round(clamp(v) * 65535)), 'VEC2', 2, { normalized: true });
        if (g.jo.length) { a.JOINTS_0 = acc(Uint8Array.from(g.jo), 'VEC4', 4); a.WEIGHTS_0 = acc(Uint8Array.from(g.we), 'VEC4', 4, { normalized: true }); }
        prim.push({ attributes: a, indices: acc(Uint16Array.from(g.idx), 'SCALAR', 1), material: matOf(mat) });
      }
      J.meshes.push({ name, primitives: prim }); J.scenes[0].nodes.push(J.nodes.length); J.nodes.push({ name, mesh: J.meshes.length - 1, ...(off ? { translation: off } : {}) });
    }
    const pics = [[art, o.quality || 0.92]]; if (bike.shine) { pics.push([glow, 0.8]); J.textures.push({ source: 1 }); }
    for (const [c, q] of pics) { const b = webp(c, q); J.images.push({ bufferView: view(b), mimeType: 'image/webp' }); stats['picture' + J.images.length] = b.length; }
    J.buffers.push({ byteLength: size });
    let js = new TextEncoder().encode(JSON.stringify(J)); if (js.length % 4) { const n = new Uint8Array(js.length + 4 - js.length % 4).fill(32); n.set(js); js = n; }
    const out = new Uint8Array(28 + js.length + size), dv = new DataView(out.buffer); [[0, 0x46546C67], [4, 2], [8, out.length], [12, js.length], [16, 0x4E4F534A], [20 + js.length, size], [24 + js.length, 0x004E4942]].forEach(([p, v]) => dv.setUint32(p, v, true));
    out.set(js, 20); let p = 28 + js.length; for (const b of bin) { out.set(b, p); p += b.length; }
    stats.bytes = out.length; return { glb: out, art, glow, stats };
  }

  window.Kit = { U, PI, TAU, clamp, mix, ease, line, area, shell, inside, distTo, Bike, at, flip, join, both, solid, plate, skin, spot, lining, SECTION, tube, drum, lathe, spin, finish, canvas };
})();
