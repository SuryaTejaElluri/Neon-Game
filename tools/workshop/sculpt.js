// =====================================================================
// Workshop, part 3: soft shapes (bodies, clothes, helmets). A shape is a function (x, y, z) -> metres to its surface,
// negative inside. Shapes melt into each other like clay (`blend`), then `carve` turns the result into triangles:
// a fine mesh first, laid exactly onto the surface, then thinned out where nothing would be lost.
// Metres, +x forward, +y up, +z the rider's right side.
// =====================================================================
(function () {
  'use strict';
  const { clamp, mix } = window.Kit, { sqrt, abs, min, max } = Math;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => sqrt(dot(a, a));
  const unit = a => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], off = (a, d, k) => add(a, mul(d, k));
  const turn = a => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];                   // axes tilted by `a` in the side view
  // a value along 0..1 through equally spaced numbers (or [t, v] pairs), smooth, never swinging past them
  function curve(v) {
    const T = v.map((q, i) => (Array.isArray(q) ? q[0] : i / (v.length - 1))), Y = v.map(q => (Array.isArray(q) ? q[1] : q)), n = T.length, M = Y.map((_, i) => { if (!i || i === n - 1) return 0; const a = (Y[i] - Y[i - 1]) / (T[i] - T[i - 1]), b = (Y[i + 1] - Y[i]) / (T[i + 1] - T[i]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
    if (n > 1) { M[0] = (Y[1] - Y[0]) / (T[1] - T[0]); M[n - 1] = (Y[n - 1] - Y[n - 2]) / (T[n - 1] - T[n - 2]); }
    return t => { if (n === 1 || t <= T[0]) return Y[0]; if (t >= T[n - 1]) return Y[n - 1]; let i = 0; while (t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * M[i] + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * M[i + 1]; };
  }

  // ---------------------------------------------------------------- shapes
  const ball = (c, r) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return sqrt(x * x + y * y + z * z) - r; };
  // egg: radii along its axes (default x, y, z)
  function egg(c, r, ax) {
    const [u, v, w] = ax || turn(0), [a, b, d] = r;
    return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const p = x * u[0] + y * u[1] + z * u[2], q = x * v[0] + y * v[1] + z * v[2], s = x * w[0] + y * w[1] + z * w[2], P = p / a, Q = q / b, S = s / d, k = sqrt(P * P + Q * Q + S * S); if (k < 1e-6) return -min(a, b, d); const P2 = P / a, Q2 = Q / b, S2 = S / d; return k * (k - 1) / sqrt(P2 * P2 + Q2 * Q2 + S2 * S2); };
  }
  const cone = (a, b, ra, rb = ra) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = 1 / (dx * dx + dy * dy + dz * dz || 1); return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = clamp((x * dx + y * dy + z * dz) * q); x -= dx * t; y -= dy * t; z -= dz * t; return sqrt(x * x + y * y + z * z) - ra - (rb - ra) * t; }; };
  // block: half sizes h, edges rounded by r
  function block(c, h, r, ax) { const [u, v, w] = ax || turn(0); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const p = abs(x * u[0] + y * u[1] + z * u[2]) - h[0] + r, q = abs(x * v[0] + y * v[1] + z * v[2]) - h[1] + r, s = abs(x * w[0] + y * w[1] + z * w[2]) - h[2] + r, P = max(p, 0), Q = max(q, 0), S = max(s, 0); return sqrt(P * P + Q * Q + S * S) + min(max(p, q, s), 0) - r; }; }
  const plane = (c, n) => { n = unit(n); const d = dot(c, n); return (x, y, z) => x * n[0] + y * n[1] + z * n[2] - d; };        // negative behind it (n points out of the solid)
  // sleeve: a limb from a to b. r = { f, b, o, i }: how far it reaches to the front, back, outside, inside, each a list along the limb.
  // `front`: which way is front. Ends are round (cap: how long, as a share of the thickness).
  function sleeve(a, b, r, front, o = {}) {
    const ax = unit(sub(b, a)), L = len(sub(b, a)), F = unit(off(front, ax, -dot(front, ax))), O = o.side || unit(cross(F, ax)), R = ['f', 'b', 'o', 'i'].map(k => curve([].concat(r[k] ?? r.r))), pw = o.p || 2, cap = o.cap ?? 0.8;
    return (x, y, z) => {
      x -= a[0]; y -= a[1]; z -= a[2]; let s = x * ax[0] + y * ax[1] + z * ax[2]; const n = x * F[0] + y * F[1] + z * F[2], m = x * O[0] + y * O[1] + z * O[2], t = clamp(s / L);
      s = s < 0 ? s : s > L ? s - L : 0; const Rn = R[n > 0 ? 0 : 1](t), Rm = R[m > 0 ? 2 : 3](t), Re = cap * (Rn + Rm) / 2 || 1e-3, N = abs(n / Rn), M = abs(m / Rm), S = s / Re;
      const k = pw === 2 ? sqrt(N * N + M * M + S * S) : sqrt(Math.pow(Math.pow(N, pw) + Math.pow(M, pw), 2 / pw) + S * S), q = sqrt(n * n + m * m + s * s); return k < 1e-4 ? -min(Rn, Rm) : q * (1 - 1 / k);
    };
  }
  // trunk: a body around a bent line in the middle plane. line: [[x, y] ...]; r = { back, front, side, p } lists along it
  function trunk(line, r, o = {}) {
    const A = spine(line), B = curve(r.back), F = curve(r.front), W = curve(r.side), PW = curve([].concat(r.p ?? 2)), cap = o.cap ?? 0.8;
    const f = (x, y, z) => {
      const q = A.near(x, y), t = q[0] / A.L, n = q[1], over = q[2], Rn = (n > 0 ? B : F)(t), Rm = W(t), pw = PW(t), N = abs(n / Rn), M = abs(z / Rm), S = over / (cap * min(Rn, Rm)), k = sqrt(Math.pow(Math.pow(N, pw) + Math.pow(M, pw), 2 / pw) + S * S), d = sqrt(n * n + z * z + over * over);
      return k < 1e-4 ? -min(Rn, Rm) : d * (1 - 1 / k);
    };
    f.axis = A; return f;
  }
  // a smooth line in the side view. near(x, y) -> [how far along, how far to its back side, how far past its ends]
  function spine(pts) {
    const n = pts.length, P = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 12; j++) { const t = j / 12, a = pts[i], b = pts[i + 1], p = pts[i - 1] || [2 * a[0] - b[0], 2 * a[1] - b[1]], q = pts[i + 2] || [2 * b[0] - a[0], 2 * b[1] - a[1]]; P.push([0, 1].map(c => 0.5 * (2 * a[c] + (b[c] - p[c]) * t + (2 * p[c] - 5 * a[c] + 4 * b[c] - q[c]) * t * t + (3 * a[c] - p[c] - 3 * b[c] + q[c]) * t * t * t))); } P.push(pts[n - 1].slice(0, 2));
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1], m = P.length;
    const near = (x, y) => {
      let bd = 1e9, bi = 0, bt = 0; for (let i = 0; i < m - 1; i++) { const a = P[i], dx = P[i + 1][0] - a[0], dy = P[i + 1][1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)), ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, d = ex * ex + ey * ey; if (d < bd) { bd = d; bi = i; bt = t; } }
      const a = P[bi], b = P[bi + 1], l = S[bi + 1] - S[bi], tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, cx = x - a[0] - (b[0] - a[0]) * bt, cy = y - a[1] - (b[1] - a[1]) * bt; return [S[bi] + l * bt, -cx * ty + cy * tx, cx * tx + cy * ty];
    };
    const at = s => { let i = 0; while (i < m - 2 && s > S[i + 1]) i++; const l = S[i + 1] - S[i], t = (s - S[i]) / l, a = P[i], b = P[i + 1], tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0], t: [tx, ty, 0], n: [-ty, tx, 0] }; };
    return { L, near, at };
  }
  const blend = (k, ...f) => { f = f.flat(); const n = f.length; return (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < n; i++) { const e = f[i](x, y, z), h = k - abs(d - e); d = (d < e ? d : e) - (h > 0 ? h * h / (4 * k) : 0); } return d; }; };
  const both = (f, k = 0.004) => (x, y, z) => { const a = f(x, y, z), b = f(x, y, -z), h = k - abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h / (4 * k) : 0); };      // the same on the left side
  const inside = (f, g, k = 0.004) => (x, y, z) => { const a = f(x, y, z), b = g(x, y, z), h = k - abs(a - b); return (a > b ? a : b) + (h > 0 ? h * h / (4 * k) : 0); };      // what both have in common
  const minus = (f, g, k = 0.004) => inside(f, (x, y, z) => -g(x, y, z), k);
  const swell = (f, by) => (typeof by === 'number' ? (x, y, z) => f(x, y, z) - by : (x, y, z) => f(x, y, z) - by(x, y, z));      // thicker by so many metres
  const shell = (f, t) => (x, y, z) => abs(f(x, y, z) + t / 2) - t / 2;                                                           // hollow, `t` thick

  // ---------------------------------------------------------------- surface -> triangles
  const slope = (f, p, e = 6e-4) => [(f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2])) / (2 * e), (f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2])) / (2 * e), (f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)) / (2 * e)];
  function settle(f, p, reach, rounds = 4, flat) { const s = p.slice(); for (let i = 0; i < rounds; i++) { const d = f(p[0], p[1], p[2]), g = slope(f, p); if (flat) g[2] = 0; const l = dot(g, g); if (l < 1e-4) break; const k = clamp(d / l, -reach, reach); p = [p[0] - g[0] * k, p[1] - g[1] * k, p[2] - g[2] * k]; if (abs(d) < 2e-5) break; } return len(sub(p, s)) > reach * 2.5 ? s : p; }
  // a fine net over the surface: one point per grid cell it passes through
  function net(f, lo, hi, h) {
    const [nx, ny, nz] = [0, 1, 2].map(c => Math.ceil((hi[c] - lo[c]) / h) + 1), D = new Float32Array(nx * ny * nz), B = 5, far = sqrt(3) * B * h / 2 * 1.5 + h * 1.5, id = (i, j, k) => (k * ny + j) * nx + i;
    for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
      const c = f(lo[0] + (I + (B - 1) / 2) * h, lo[1] + (J + (B - 1) / 2) * h, lo[2] + (K + (B - 1) / 2) * h), skip = abs(c) > far;
      for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++) D[id(i, j, k)] = skip ? c : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    }
    const V = [], T = [], at = new Int32Array(nx * ny * nz).fill(-1), C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = id(i, j, k), d = [D[q], D[q + 1], D[q + nx], D[q + nx + 1], D[q + nx * ny], D[q + nx * ny + 1], D[q + nx * ny + nx], D[q + nx * ny + nx + 1]]; let m = 0; for (let c = 0; c < 8; c++) if (d[c] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((d[a] < 0) !== (d[b] < 0)) { const t = d[a] / (d[a] - d[b]); x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t); n++; }
      at[q] = V.length; V.push(settle(f, [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h], h * 0.6));
    }
    const quad = (a, b, c, d, turned) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (turned) [b, d] = [d, b]; const s = (p, q) => len(sub(V[p], V[q])); if (s(a, c) < s(b, d)) T.push([a, b, c], [a, c, d]); else T.push([a, b, d], [b, c, d]); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = id(i, j, k), s = D[q] < 0, X = nx, Y = nx * ny;
      if (s !== D[q + 1] < 0) quad(at[q - X - Y], at[q - Y], at[q], at[q - X], !s); if (s !== D[q + X] < 0) quad(at[q - 1 - Y], at[q - 1], at[q], at[q - Y], !s); if (s !== D[q + Y] < 0) quad(at[q - 1 - X], at[q - X], at[q], at[q - 1], !s);
    }
    return { V, T };
  }
  // cuts along g = 0 -> [the part where g > 0, the part where g < 0]. Points closer than `snap` to the cut move onto it.
  function cut(m, g, snap = 0) {
    const G = m.V.map(p => { const v = g(p[0], p[1], p[2]); return abs(v) < snap ? 0 : v; }), side = () => ({ V: [], T: [], id: new Map() }), A = side(), B = side(), mid = new Map();
    const put = (s, k, p) => { if (!s.id.has(k)) { s.id.set(k, s.V.length); s.V.push(p); } return s.id.get(k); }, on = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!mid.has(k)) { const [i, j] = a < b ? [a, b] : [b, a]; mid.set(k, lerp(m.V[i], m.V[j], G[i] / (G[i] - G[j]))); } return [1e13 + k, mid.get(k)]; };
    for (const t of m.T) {
      const pos = t.some(i => G[i] > 0), neg = t.some(i => G[i] < 0); if (!pos && !neg) continue;
      if (!pos || !neg) { const s = pos ? A : B; s.T.push(t.map(i => put(s, i, m.V[i]))); continue; }
      const P = [], N = []; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if (G[a] >= 0) P.push([a, m.V[a]]); if (G[a] <= 0) N.push([a, m.V[a]]); if (G[a] * G[b] < 0) { const q = on(a, b); P.push(q); N.push(q); } }
      for (const [s, Q] of [[A, P], [B, N]]) { const k = Q.map(q => put(s, q[0], q[1])); for (let i = 1; i < k.length - 1; i++) s.T.push([k[0], k[i], k[i + 1]]); }
    }
    return [{ V: A.V, T: A.T }, { V: B.V, T: B.T }];
  }

  // Thins a mesh out: joins neighbours as long as the surface moves less than `err` metres (or until `count` triangles are
  // left). Open edges stay where they are; points stay on f. o: err, count, edge (longest side allowed), rim(p) -> locked edge line
  function thin(m, f, o = {}) {
    const P = m.V.map(p => p.slice()), T = m.T.map(t => t.slice()), n = P.length, alive = new Uint8Array(T.length).fill(1), by = Array.from({ length: n }, () => new Set()), Q = P.map(() => new Float64Array(11)), ver = new Uint32Array(n), rim = new Uint8Array(n), err = (o.err || 0.0012) ** 2, far = (o.edge || 0.09) ** 2;
    T.forEach((t, i) => t.forEach(v => by[v].add(i)));
    const plane3 = (q, a, b, c, d, w) => { q[0] += a * a * w; q[1] += a * b * w; q[2] += a * c * w; q[3] += a * d * w; q[4] += b * b * w; q[5] += b * c * w; q[6] += b * d * w; q[7] += c * c * w; q[8] += c * d * w; q[9] += d * d * w; q[10] += w; };
    const face = (a, b, c) => cross(sub(P[b], P[a]), sub(P[c], P[a])), edges = new Map(), key = (a, b) => (a < b ? a * n + b : b * n + a);
    for (const t of T) { const c = face(...t), l = len(c); if (l > 1e-14) { const u = mul(c, 1 / l), d = -dot(u, P[t[0]]); for (const v of t) plane3(Q[v], u[0], u[1], u[2], d, l / 2); } for (let e = 0; e < 3; e++) { const k = key(t[e], t[(e + 1) % 3]); edges.set(k, (edges.get(k) || 0) + 1); } }
    for (const t of T) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if (edges.get(key(a, b)) !== 1) continue; rim[a] = rim[b] = 1; const d = sub(P[b], P[a]), w = dot(d, d), u = unit(cross(d, face(...t))); for (const v of [a, b]) plane3(Q[v], u[0], u[1], u[2], -dot(u, P[a]), w * 6); }
    const cost = (q, p) => { const [x, y, z] = p; return (q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]) / (q[10] || 1); };
    const plan = (a, b) => {
      const l = sub(P[a], P[b]), L = dot(l, l); if (L > far) return null; const open = edges.get(key(a, b)) === 1; if (rim[a] && rim[b] && !open) return null;
      const q = new Float64Array(11); for (let i = 0; i < 11; i++) q[i] = Q[a][i] + Q[b][i]; let best = null; const tries = rim[a] && !rim[b] ? [P[a]] : rim[b] && !rim[a] ? [P[b]] : [P[a], P[b], lerp(P[a], P[b], 0.5)];
      if (tries.length === 3 && !open) { const [A, B, C, D, E, F, G, H, I] = q, d = A * (E * H - F * F) - B * (B * H - F * C) + C * (B * F - E * C); if (abs(d) > 1e-18 * max(1, q[10])) { const x = -(D * (E * H - F * F) - B * (G * H - F * I) + C * (G * F - E * I)) / d, y = -(A * (G * H - I * F) - D * (B * H - F * C) + C * (B * I - G * C)) / d, z = -(A * (E * I - F * G) - B * (B * I - G * C) + D * (B * F - E * C)) / d, p = [x, y, z]; if (len(sub(p, tries[2])) < sqrt(L) * 1.2) tries.push(p); } }
      for (const p of tries) { const c = max(0, cost(q, p)) + L * 2e-6; if (!best || c < best.c) best = { c, p }; } return { a, b, c: best.c, p: best.p, va: ver[a], vb: ver[b] };
    };
    const heap = [], up = i => { while (i) { const p = (i - 1) >> 1; if (heap[p].c <= heap[i].c) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, push = e => { if (e) { heap.push(e); up(heap.length - 1); } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let s = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a].c < heap[s].c) s = a; if (b < heap.length && heap[b].c < heap[s].c) s = b; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return r; };
    const around = v => { const s = new Set(); for (const i of by[v]) for (const w of T[i]) if (w !== v) s.add(w); return s; };
    const seen = new Set(); for (const t of T) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], k = key(a, b); if (!seen.has(k)) { seen.add(k); push(plan(a, b)); } }
    let left = T.length;
    while (heap.length) {
      const e = pop(); if (e.va !== ver[e.a] || e.vb !== ver[e.b] || !by[e.a].size || !by[e.b].size) continue; if (o.count ? left <= o.count : false) break; if (e.c > err) break;
      const { a, b } = e; let shared = 0; const A = around(a), Bn = around(b); for (const v of A) if (Bn.has(v)) shared++; if (shared > (edges.get(key(a, b)) === 1 ? 1 : 2)) continue;
      const p = f && !(rim[a] || rim[b]) ? settle(f, e.p, 0.004, 2) : e.p; let ok = true;
      for (const [v, w] of [[a, b], [b, a]]) for (const i of by[v]) { const t = T[i]; if (t.includes(w)) continue; const old = face(...t), q = t.map(k => (k === v ? p : P[k])), nu = cross(sub(q[1], q[0]), sub(q[2], q[0])), l = len(nu); if (dot(old, nu) < 0.55 * len(old) * l) { ok = false; break; } const s = max(dot(sub(q[1], q[0]), sub(q[1], q[0])), dot(sub(q[2], q[1]), sub(q[2], q[1])), dot(sub(q[0], q[2]), sub(q[0], q[2]))); if (l < s * 0.09) { ok = false; break; } }
      if (!ok) continue;
      P[a] = p; for (let i = 0; i < 11; i++) Q[a][i] += Q[b][i]; rim[a] |= rim[b];
      for (const i of [...by[b]]) { const t = T[i]; if (t.includes(a)) { alive[i] = 0; left--; for (const v of t) by[v].delete(i); } else { T[i] = t.map(v => (v === b ? a : v)); by[a].add(i); } } by[b].clear();
      ver[a]++; ver[b]++; const N = around(a); for (const v of N) { const k = key(a, v); let c = 0; for (const i of by[a]) if (T[i].includes(v)) c++; edges.set(k, c); } for (const v of N) push(plan(a, v));
    }
    const id = new Map(), V = [], U = []; T.forEach((t, i) => { if (alive[i]) U.push(t.map(v => { if (!id.has(v)) { id.set(v, V.length); V.push(P[v]); } return id.get(v); })); }); return { V, T: U };
  }

  // shape -> { V: points, T: triangles, N: directions }. o: box [low, high], cell (metres), err, edge, half (right side only: mirrored later)
  function carve(f, o) {
    const h = o.cell || 0.012, lo = o.box[0].slice(), hi = o.box[1].slice(); if (o.half) lo[2] = -h * 2.5; let m = net(f, lo, hi, h);
    if (o.half) { m = cut(m, (x, y, z) => z, h * 0.3)[0]; for (const p of m.V) if (abs(p[2]) < h * 0.3) { p[2] = 0; const q = settle(f, p, h * 0.5, 3, true); p[0] = q[0]; p[1] = q[1]; } }
    m = thin(m, f, o); m.N = m.V.map(p => dirOf(f, p, o.half)); return m;
  }
  const dirOf = (f, p, half) => { const g = slope(f, p, 1.5e-3); if (half && abs(p[2]) < 1e-6) g[2] = 0; return unit(g); };
  // the left half: a mirror image
  const flip = m => ({ ...m, V: m.V.map(p => [p[0], p[1], -p[2], ...p.slice(3)]), N: m.N && m.N.map(q => [q[0], q[1], -q[2]]), T: m.T.map(t => [t[0], t[2], t[1]]) });

  window.Sculpt = { add, sub, mul, dot, cross, len, unit, lerp, off, turn, curve, ball, egg, cone, block, plane, sleeve, trunk, spine, blend, both, inside, minus, swell, shell, slope, settle, net, cut, thin, carve, dirOf, flip };
})();
