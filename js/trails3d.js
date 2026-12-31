// =====================================================================
// 3D light trails: not a drawing on a thin wall but a body of its own, made to fit the bike.
// The measure: a bike with its rider is 0.75 m wide and 2.05 m high. A trail is as wide as the bike and about 1.2 m high, single tips up to
// 1.35 m. Bigger ones made the bike look like a toy, lower ones (1 m) were hard to see from far away.
// The line that counts in a race (js/sim.js) is still the one in the middle, so a 3D trail is worth no more and no less than a flat
// one.
//   NRTrails.wide(id) -> is it one of these?
//   NRTrails.body(THREE, id, colorHex, { side, low, size, twin }) -> B
//     B.mesh   the body; the light it throws on the floor hangs below it
//     B.mat    its material: uniforms { color, tail, head, time } like every trail's
//     B.put(i, x, y, z, dist, gone)   point i of the line (gone: no wall there)      B.show(first, last)   the points to draw now
//     side: 1 a friend's, 2 an enemy's (team matches)    size: 1 = as in a race    twin: a second body with the colours and times of another
//   B.ends   { x, y }: metres it takes to grow behind the bike, and to sink at its end
//   B.quality(low) fewer pieces or all of them, at any time (low above decides about the shader: smooth edges or not)
//   B.follow(on)   the camera follows this rider: his trail never stands between it and his bike
//   NRTrails.eye   where the camera is (a Vector3, set once by the page). Pieces of a trail far away from it get fewer parts; without it all of them get everything
// How it works: the points of the line are a small picture on the graphics card (`path`). A look is one little pile of pieces for one
// metre of trail; the card draws that pile once for every metre and puts each piece where that metre of the line runs. The processor
// only writes the few new points.
// A trail can be 290 m long, and six of them used to be more than half of all triangles in a race, most of them behind the camera or far
// away. So it is drawn in stretches of 36 m (see lay() below): one that can't be seen isn't drawn, a far one gets the pile that Low has.
// To add a look: an entry in LOOKS below (how many metres a pile covers, its pieces, where they go, how they are painted), then js/catalog.js.
// =====================================================================
(function () {
  'use strict';
  const NT = window.NRTrails, SQ = 32, CAP = SQ * SQ;          // the picture is 32 x 32: a point each. A trail has 750 at most (Sim.C.TRAIL_MAXPTS)

  // ---------------------------------------------------------------- what every look can use
  const RND = `
    uint hu(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
    float rnd(float a, float b){ return float(hu(uint(int(a) + 90000) * 6271u + uint(int(b) + 900)) & 0xffffffu) / 16777215.0; }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  const VS = `
    attribute vec4 q;                                           // x: which piece of the pile, y z w: numbers of its own
    uniform highp sampler2D path; uniform ivec2 span, part; uniform int from; uniform vec4 tip; uniform float tail, head, time, size, mine; uniform vec2 ends; uniform vec3 color;
    varying vec4 vA, vB; varying vec3 vW; flat varying vec4 vF;
    #define INST (gl_InstanceID + from)                         // (which pile of the whole trail this is: a stretch begins at number from)
    ${RND}
    vec4 pt(int i){ return i == span.y ? tip : texelFetch(path, ivec2(i & ${SQ - 1}, i >> ${Math.log2(SQ)}), 0); }          // (tip: the end behind the bike. It moves in every picture, the others stay where they are)
    vec3 xyz(vec4 v){ return vec3(v.x, v.y < -500.0 ? v.y + 1000.0 : v.y, v.z); }      // (a point without a wall is kept 1000 m further down)
    vec3 P, T, R, U, F; float ON;                               // a spot on the line, the way it runs there, to its right, up, forwards but level, is there a wall
    void spot(float s){
      int a = part.x, b = part.y; if (pt(a).w > s) a = span.x; if (pt(b).w < s) b = span.y;          // (part: the points of this stretch, so there is less to search)
      for (int k = 0; k < 11; k++) { if (b - a < 2) break; int m = (a + b) / 2; if (pt(m).w <= s) a = m; else b = m; }
      vec4 A = pt(a), B = pt(b), Z = pt(max(a - 1, span.x)), Y = pt(min(b + 1, span.y)); vec3 pa = xyz(A), pb = xyz(B), pz = xyz(Z), py = xyz(Y), d = pb - pa, u = d, v = d;
      float h = max(B.w - A.w, 0.001), f = clamp((s - A.w) / h, 0.0, 1.0), f2 = f * f, f3 = f2 * f;
      if (a > span.x && dot(pa - pz, pa - pz) < 9.0) u = (pb - pz) * h / max(B.w - Z.w, 0.001);
      if (b < span.y && dot(py - pb, py - pb) < 9.0) v = (py - pa) * h / max(Y.w - A.w, 0.001);
      // two points far apart are the two ends of a portal. The body closes half a metre before it and opens half a metre behind it: no piece is
      // longer than that, so none of them can reach through to the other side (it would lie across the whole arena)
      vec3 g1 = pa - pz, g2 = py - pb; float e = min(dot(g1, g1) > 16.0 ? s - A.w : 9.0, dot(g2, g2) > 16.0 ? B.w - s : 9.0);
      ON = mix(step(-500.0, A.y), step(-500.0, B.y), f) * step(dot(d, d), 16.0) * smoothstep(0.52, 0.95, e);
      P = (2.0 * f3 - 3.0 * f2 + 1.0) * pa + (f3 - 2.0 * f2 + f) * u + (3.0 * f2 - 2.0 * f3) * pb + (f3 - f2) * v; T = mix(u, v, f);
      P = (modelMatrix * vec4(P, 1.0)).xyz; T = normalize(mat3(modelMatrix) * T + vec3(1e-5, 0.0, 0.0)); R = normalize(vec3(-T.z, 0.0, T.x)); U = normalize(cross(R, T)); F = vec3(R.z, 0.0, -R.x);
    }
    // Nobody may lose sight of his bike because of a trail. A piece right in front of the camera makes room; and the trail of the rider the
    // camera follows (mine) stays below the line from the camera to his bike. On the ground it is under that line anyway; behind a jump or
    // a portal it hangs in the air where the camera comes along
    float room(){
      float k = smoothstep(1.0, 2.4, length(P + vec3(0.0, 1.0, 0.0) - cameraPosition)); if (mine < 0.5) return k;
      vec3 b = xyz(pt(span.y)); vec2 d = b.xz - cameraPosition.xz, e = P.xz - cameraPosition.xz; float L = max(dot(d, d), 1.0), u = dot(e, d) / L, off = abs(e.x * d.y - e.y * d.x) / sqrt(L);
      return min(k, mix(1.0, clamp((mix(cameraPosition.y, b.y + 0.4, u) - P.y) / 1.7, 0.0, 1.0) * smoothstep(1.7, 0.5, P.y - b.y), smoothstep(3.6, 2.0, off) * step(0.0, u) * step(u, 1.0)));
    }
    float grown(float s){ return min(smoothstep(0.0, ends.x, head - s) * smoothstep(0.0, ends.y, s - tail), room()) * ON; }      // small at the wheel, sinks at its end
    vec3 side3(vec3 p){ return normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p) + vec3(1e-4, 0.0, 0.0)); }  // to the right, as seen from the camera
`;
  const FS = `
    uniform vec3 color; uniform float time, tail, head, bright;
    varying vec4 vA, vB; varying vec3 vW; flat varying vec4 vF;
    ${RND}
    float aa(float d){ return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }          // how much of this pixel is inside (d < 0)
    float cut(float a, float b){ return clamp(0.5 + (b - a) / max(fwidth(b), 1e-5), 0.0, 1.0); }   // 1 where b > a, with a clean edge
    const vec3 SUN = vec3(-0.4464, 0.7440, 0.4960);
    vec3 flatN(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); return dot(n, cameraPosition - vW) < 0.0 ? -n : n; }          // which way this flat face looks
    vec3 toward(vec3 n){ n = normalize(n); return dot(n, cameraPosition - vW) < 0.0 ? -n : n; }
    mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
    void glow(vec3 c, float a){                                     // light: c is added, a covers what is behind
    #if SIDE == 1
      c *= 0.55; a *= 0.55;                                             // a friend's: you can see through it
    #endif
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb, a); }
    void done(vec3 c, float a){
    #if SIDE > 0
      float l = clamp(dot(c, vec3(0.34, 0.46, 0.20)), 0.0, 1.0);          // teams: the shape stays, painted in the colour of the side
    #endif
    #if SIDE == 1
      c = mix(mix(color * 0.55, color * 1.05, smoothstep(0.02, 0.62, l)), vec3(0.62, 0.86, 1.0), smoothstep(0.62, 1.0, l) * 0.75); a *= 0.5;
    #elif SIDE == 2
      c = mix(mix(color * 0.34, color, smoothstep(0.02, 0.62, l)), vec3(1.0, 0.55, 0.48), smoothstep(0.62, 1.0, l) * 0.8);
    #endif
    #ifdef HARD
      if (a < 0.5) discard; a = 1.0;                                      // no smooth edges on Low
    #else
      if (a < 0.02) discard;
    #endif
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`;

  // ---------------------------------------------------------------- the pieces
  const quad = (o, a, b, c, d) => o.i.push(a, b, c, c, b, d), piece = () => ({ v: [], i: [] });
  const card = (o, id, z = 0) => { const n = o.v.length / 4; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) o.v.push(id, x, y, z); quad(o, n, n + 1, n + 2, n + 3); };      // a small picture that faces you
  // (a strip along the trail needs a row at least every half metre: see portals in spot())
  const sheet = (o, id, rows, cols, z = 0) => { const n = o.v.length / 4, W = cols.length; for (let r = 0; r <= rows; r++) for (const c of cols) o.v.push(id, r / rows, c, z);
    for (let r = 0; r < rows; r++) for (let c = 0; c < W - 1; c++) { const k = n + r * W + c; quad(o, k, k + 1, k + W, k + W + 1); } };      // a strip along the trail: y = how far along, z = across

  const tube = (o, id, rows, n, z = 0) => sheet(o, id, rows, Array.from({ length: n + 1 }, (_, c) => c / n), z);      // a pipe along the trail: y = how far along, z = how far round (0..1)
  const spike = (o, id, n, z = 0) => { const a = o.v.length / 4; for (let c = 0; c < n; c++) o.v.push(id, 0, c / n, z); o.v.push(id, 1, 0, z); for (let c = 0; c < n; c++) o.i.push(a + c, a + (c + 1) % n, a + n); };      // a cone: y = 0 at its foot, 1 at its tip, z = round it

  // solids. A box and a ball: y z w are the corner itself (-1..1); no floor under a box
  const box = (o, id) => { const n = o.v.length / 4; for (let k = 0; k < 8; k++) o.v.push(id, k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1); for (const [a, b, c, d] of [[0, 2, 4, 6], [1, 3, 5, 7], [0, 1, 2, 3], [4, 5, 6, 7], [2, 3, 6, 7]]) quad(o, n + a, n + b, n + c, n + d); };
  const ball = (o, id, fine = 0) => { const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => v.map(x => x / Math.hypot(1, t))); let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    for (; fine > 0; fine--) { const G = [], M = {}, mid = (a, b) => { const k = Math.min(a, b) + '_' + Math.max(a, b); if (M[k] === undefined) { const v = P[a].map((x, i) => x + P[b][i]), l = Math.hypot(...v); M[k] = P.push(v.map(x => x / l)) - 1; } return M[k]; }; for (let k = 0; k < F.length; k += 3) { const [a, b, c] = [F[k], F[k + 1], F[k + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); G.push(a, x, z, b, y, x, c, z, y, x, y, z); } F = G; }
    const n = o.v.length / 4; for (const v of P) o.v.push(id, ...v); for (const k of F) o.i.push(n + k); };
  // rings of n corners one after the other: [x, y, z, how wide (z), how high (y)], closed at both ends
  const loft = (o, id, rings, n) => { const a = o.v.length / 4, m = rings.length; for (const [x, y, z, w, h] of rings) for (let k = 0; k < n; k++) { const t = (k + 0.5) / n * Math.PI * 2; o.v.push(id, x, y + Math.sin(t) * h, z + Math.cos(t) * w); } for (let r = 0; r < m - 1; r++) for (let k = 0; k < n; k++) { const e = (k + 1) % n; quad(o, a + r * n + k, a + r * n + e, a + (r + 1) * n + k, a + (r + 1) * n + e); }
    for (const r of [0, m - 1]) for (let k = 1; k < n - 1; k++) o.i.push(a + r * n, a + r * n + k, a + r * n + k + 1); };

  const LOOKS = {
    // ============ arrowheads of glass, each one flying out of the next, and one white-hot wire running through all of them
    lightcore: {
      DS: 0.94, glow: 'color', ends: [3, 6],
      pile(low) {                                                  // rings from the front (inside the one before it) to the swept back edge, and in again to the wire: [how far along, size, how much it is swept, wire?]
        const o = piece(), X = low ? [[1.22, 0.30, 0], [0.62, 0.84, 0.3], [0.16, 1, 1], [0.34, 0, 0]] : [[1.22, 0.30, 0], [0.88, 0.62, 0.1], [0.50, 0.90, 0.45], [0.16, 1, 1], [0.34, 0, 0]], C = [[-0.12, 0.05], [-0.37, 0.27], [-0.22, 0.70], [0, 1], [0.22, 0.70], [0.37, 0.27], [0.12, 0.05]];
        for (let f = 0; f < 6; f++) for (let r = 0; r < X.length - 1; r++) { const n = o.v.length / 4, cap = r === X.length - 2 ? 100 : 0; for (const k of [r, r + 1]) for (const e of [0, 1]) { const [z, y] = C[f + e], [x, w, sw] = X[k]; o.v.push(cap + f * 2 + e, x - sw * (y * y * 0.40 + Math.abs(z) * 0.18), z * w, 0.40 + (y - 0.40) * w); } quad(o, n, n + 1, n + 2, n + 3); }
        tube(o, 20, 2, low ? 4 : 6); return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), wire = step(19.5, q.x) * step(q.x, 50.0), cap = step(99.0, q.x), high = 1.22 + 0.11 * sin(g * 0.55 - time * 2.4), s = (g + q.y) * DS;
          spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * size, puls = smoothstep(0.86, 1.0, fract((s - time * 26.0) / 21.0)); vF = vec4(floor(mod(q.x, 100.0) * 0.5), g, wire, cap);
          if (wire > 0.5) { float a = q.z * 6.2832, r = 0.024 + 0.028 * puls; vec3 n = R * cos(a) + U * sin(a); vW = P + U * 0.50 * k + n * r * (0.3 + 0.7 * k) * step(0.001, k); vA = vec4(n, 0.0); vB = vec4(0.0); }
          else { vec2 p = vec2(q.z, 0.50 + (q.w - 0.40) * (q.w > 0.40 ? high : 1.18)) * k; vW = P + R * p.x + U * p.y; vA = vec4(s, p, mod(q.x, 2.0)); vB = vec4(R.x, R.z, k, abs(q.z) + abs(q.w - 0.40)); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(vW - cameraPosition), hot = mix(color, vec3(1.0), 0.78); if (vF.z > 0.5) { done(vec3(1.0), 1.0); return; }
          // what you see through the glass: how far this look passes by the wire inside, and at which metre. Its reflections in the other walls stand beside it
          vec2 d = vec2(dot(V.xz, vB.xy), V.y), c = vec2(0.0, 0.50 * vB.z) - vA.yz; float dd = max(dot(d, d), 1e-4), off = abs(c.x * d.y - c.y * d.x) / sqrt(dd), sc = vA.x + clamp(dot(c, d) / dd, -1.5, 1.5) * dot(V, vec3(vB.y, 0.0, -vB.x)), puls = smoothstep(0.80, 1.0, fract((sc - time * 26.0) / 21.0));
          vec3 N = flatN(); float li = dot(N, SUN), rim = 1.0 - abs(dot(N, V)), w = 0.018 + 0.030 * puls, back = vF.w;
          vec3 col = color * mix(0.030, 0.10, smoothstep(0.0, 1.0, vA.z)) + vec3(0.002, 0.003, 0.014); col += color * (1.05 * exp(-off * 13.0) + 0.34 * exp(-off * 3.6)) * (0.80 + 1.1 * puls) * (1.0 + 0.5 * back); col = mix(col, color * 0.9 + hot * 0.12, 0.65 * aa(abs(off - 0.150) - 0.010)); col = mix(col, color * 0.6, 0.5 * aa(abs(off - 0.235) - 0.007));
          col = mix(col, hot, cut(off, w + 0.026)); col = mix(col, vec3(1.0), cut(off, w)); float shine = cut(0.42, li); col += color * 0.115 * cut(-0.02, li); col += color * 0.17 * shine + color * 0.20 * pow(rim, 3.0);
          float gl = fract(vA.x * 0.62 - vA.z * 0.75 + vF.x * 0.21), e = min(vA.w, 1.0 - vA.w); col = mix(col, hot, (0.16 + 0.30 * shine) * aa(abs(gl - 0.5) - 0.050) * (1.0 - back)); col = mix(col, hot, 0.5 * (0.16 + 0.30 * shine) * aa(abs(gl - 0.63) - 0.016) * (1.0 - back));
          col = mix(col, mix(color, vec3(1.0), 0.60), aa(e * 0.34 * vB.z - 0.0095) * smoothstep(0.02, 0.10, vB.w)); if (back > 0.5) col = mix(col, vec3(1.0), 0.85 * cut(0.93, vB.w / (vF.x > 0.5 && vF.x < 4.5 ? 0.62 : 0.60))); done(col, 1.0); }`,
    },

    // ============ silk: a broad cloth in your colour with a golden hem, a white one winding round it, and a cord of gold
    silk: {
      DS: 1, glow: 'mix(color, vec3(1.0, 0.8, 0.45), 0.25)', ends: [3.4, 7],
      pile(low) { const o = piece(), R = low ? 3 : 5, C = low ? [-1, -0.45, 0.1, 0.6, 1] : [-1, -0.8, -0.5, -0.15, 0.2, 0.55, 0.82, 1]; sheet(o, 0, R, C); sheet(o, 1, low ? 3 : 5, low ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1]); sheet(o, 2, low ? 4 : 7, [-1, 1]); return o; },
      vs: `
        vec2 cloth(float s, float v){                              // across and up, for a spot of the cloth: v from hem to hem
          if (q.x < 0.5) { float a = 1.5708 + 0.62 * sin(s * 0.52 - time * 1.7) + 0.30 * sin(s * 1.13 - time * 2.9), b = 0.050 * sin(s * 3.0 - time * 6.2 + v * 2.2) * (0.35 + abs(v)), h = 0.46 + 0.05 * sin(s * 0.33 - time); return vec2(0.09 * sin(s * 0.85 - time * 2.3), 0.52) + vec2(cos(a), sin(a)) * v * h + vec2(-sin(a), cos(a)) * (b + 0.10 * v * v * sin(s * 0.71 - time * 1.9)); }
          float w = s * 0.92 - time * 2.6, a = w * 0.5 + 0.9; vec2 c = vec2(0.27 * cos(w), 0.54 + 0.30 * sin(w)); if (q.x < 1.5) return c + vec2(cos(a), sin(a)) * v * 0.20 + vec2(-sin(a), cos(a)) * 0.035 * sin(s * 3.6 - time * 7.0 + v * 2.0);
          w = -s * 1.35 + time * 3.4; return vec2(0.34 * cos(w), 0.54 + 0.36 * sin(w)) + vec2(-sin(w), cos(w)) * v * 0.020; }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), s = clamp((g + q.y) * DS, tail, head); spot(s); float k = grown(s) * size, j = step(0.001, k); vec2 c = cloth(s, q.z), cs = cloth(s + 0.12, q.z), cv = cloth(s, q.z + 0.08); vec2 z0 = vec2(0.0, 0.10);
          c = z0 + (c - z0) * (0.12 + 0.88 * k / size); c.y = max(c.y, 0.03); vW = P + (R * c.x + U * c.y * 1.20) * size * j * min(1.0, k * 6.0);
          vec3 ds = T * 0.12 + R * (cs.x - cloth(s, q.z).x) + U * (cs.y - cloth(s, q.z).y), dv = R * (cv.x - cloth(s, q.z).x) + U * (cv.y - cloth(s, q.z).y); vB = vec4(normalize(cross(ds, dv) + 1e-6), k); vA = vec4(s, q.z, 0.0, 0.0); vF = vec4(q.x, g, 0.0, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), N = toward(vB.xyz), H = normalize(V + SUN); float li = dot(N, SUN), sheen = pow(abs(dot(N, H)), 14.0), s = vA.x, v = abs(vA.y), back = dot(vB.xyz, cameraPosition - vW) < 0.0 ? 1.0 : 0.0;
          vec3 gold = mix(mix(vec3(0.42, 0.15, 0.015), vec3(0.95, 0.52, 0.09), cut(-0.05, li)), vec3(1.0, 0.90, 0.52), cut(0.55, li + 0.3 * sin(s * 21.0))); if (vF.x > 1.5) { done(gold, 1.0); return; }
          vec3 base = vF.x > 0.5 ? vec3(0.93, 0.90, 0.86) : mix(color, vec3(1.0), 0.05), dark = vF.x > 0.5 ? mix(vec3(0.42, 0.40, 0.56), color, 0.25) : color * vec3(0.30, 0.24, 0.34) + vec3(0.006, 0.0, 0.016), lite = mix(base, vec3(1.0), vF.x > 0.5 ? 0.6 : 0.36);
          float t = li * 0.62 + 0.38 * sin(s * 3.0 - time * 6.2 + vA.y * 2.2) * 0.45 - 0.16 * back; vec3 c = mix(dark, base * 0.62 + dark * 0.2, cut(-0.22, t)); c = mix(c, base, cut(0.10, t)); c = mix(c, lite, cut(0.44, t)); c = mix(c, vec3(1.0), 0.75 * cut(0.62, sheen));
          vec2 u = vec2(s * 2.3, vA.y * 2.1), i = floor(u), f = fract(u) - 0.5; f.y += 0.5; float r = length(f * vec2(1.0, 0.9)), wave = min(abs(r - 0.42), abs(r - 0.24)); if (vF.x < 0.5) c = mix(c, mix(c, gold, 0.55), aa(wave - 0.022) * step(v, 0.78) * step(mod(i.x + i.y, 2.0), 0.5));          // woven in: small golden waves
          float hem = vF.x > 0.5 ? 0.84 : 0.875; c = mix(c, gold, cut(hem, v)); c = mix(c, gold * 0.9, aa(abs(v - hem + 0.065) - 0.013)); done(c, 1.0); }`,
    },

    // ============ a mountain range out of an old video game: sharp peaks that jump to the beat, a sunset on their sides, neon along every edge
    synth: {
      DS: 1.26, glow: 'mix(color, vec3(1.0, 0.1, 0.6), 0.45)', ends: [3, 6],
      pile() { const o = piece(); for (let r = 0; r <= 3; r++) for (let c = -2; c <= 2; c++) o.v.push(0, r, c, 0); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const k = r * 5 + c; if (c < 2) quad(o, k, k + 1, k + 5, k + 6); else o.i.push(k, k + 1, k + 6, k, k + 6, k + 5); } return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), row = g * 3.0 + q.y, c = q.z, m = abs(c), r1 = rnd(row, c + 9.0), r2 = rnd(row, c + 19.0), s = (row + (m > 1.5 ? 0.0 : (r1 - 0.5) * 0.24)) * 0.42; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * size;
          float bt = fract(time * 1.9), beat = smoothstep(0.0, 0.20, bt) * exp(-3.2 * max(bt - 0.20, 0.0)) * smoothstep(1.0, 0.90, bt), slow = 0.5 + 0.5 * sin(s * 0.42 - time * 2.4), alt = mod(row, 2.0), H = m < 0.5 ? mix(0.78, 1.10, r2) * (alt < 0.5 ? 1.0 : 0.66) : m < 1.5 ? mix(0.30, 0.70, r2) * (alt < 0.5 ? 0.62 : 1.0) : 0.0; H *= 0.74 + 0.24 * slow + 0.20 * beat * step(0.5, r1);
          vW = P + (R * (c * 0.195 + (m > 1.5 ? 0.0 : (r2 - 0.5) * 0.09)) * (0.25 + 0.75 * k / size) * step(0.001, k)) * size + vec3(0.0, H * 1.20 * k + 0.01, 0.0); vA = vec4(row, c, H, s); vB = vec4(0.0); vF = vec4(0.0, g, 0.0, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        float near(float x){ return abs(fract(x + 0.5) - 0.5); }
        void main(){
          vec3 N = flatN(); float li = dot(N, SUN), y = vA.z, n = mix(li, 1.0, 0.25);
          vec3 c = mix(vec3(0.018, 0.004, 0.095), vec3(0.200, 0.010, 0.330), smoothstep(0.02, 0.36, y)); c = mix(c, vec3(0.900, 0.030, 0.360), smoothstep(0.30, 0.66, y)); c = mix(c, vec3(1.0, 0.44, 0.06), smoothstep(0.62, 0.86, y)); c = mix(c, vec3(1.0, 0.86, 0.32), smoothstep(0.84, 1.02, y)); c *= mix(0.34, 1.12, cut(0.05, li) * 0.55 + cut(0.45, li) * 0.45);
          float st = fract(y * 11.0 - time * 0.55); c = mix(c, c * 0.42, aa(abs(st - 0.5) - 0.24 * smoothstep(0.80, 0.25, y)) * step(0.08, y));          // the stripes of that old sun
          float e = min(near(vA.x) * 0.42, near(vA.y) * 0.24), run = smoothstep(0.75, 1.0, fract(vA.w * 0.06 - time * 0.85)); vec3 neon = mix(color, vec3(1.0), 0.28 + 0.65 * run);
          c += color * 0.55 * exp(-e * 30.0); c = mix(c, neon, aa(e - 0.0100 - 0.006 * run)); done(c, 1.0); }`,
    },

    // ============ the wheel ploughs through water: it is thrown up on both sides, curls over, and falls back behind you
    riptide: {
      DS: 1, glow: 'mix(color, vec3(0.2, 0.75, 1.0), 0.5)', ends: [2.6, 8],
      pile(low) {
        const o = piece(), calm = [[0, 0.09], [0.07, 0.13], [0.14, 0.24], [0.20, 0.40], [0.26, 0.52], [0.33, 0.55], [0.38, 0.49], [0.37, 0.36], [0.36, 0.18], [0.44, 0]], surge = [[0, 0.05], [0.07, 0.15], [0.13, 0.44], [0.17, 0.78], [0.25, 1.02], [0.38, 1.04], [0.47, 0.86], [0.375, 0.80], [0.29, 0.44], [0.42, 0]];
        const at = (L, u) => { const x = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i, p = [i - 1, i, i + 1, i + 2].map(k => L[Math.max(0, Math.min(L.length - 1, k))]); return [0, 1].map(k => { const [a, b, c, d] = p.map(v => v[k]); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }); };
        const N = low ? 9 : 14, tab = [], lip = [...at(calm, 5.6 / 9), ...at(surge, 5.6 / 9)]; for (let c = 0; c <= N; c++) tab.push([...at(calm, c / N), ...at(surge, c / N)]);
        for (const m of [0, 1]) sheet(o, m, low ? 2 : 4, Array.from({ length: N + 1 }, (_, c) => c / N)); for (const m of [2, 3]) sheet(o, m, low ? 2 : 4, [0, 0.5, 1]); for (let k = 0; k < (low ? 2 : 5); k++) card(o, 4 + k);
        o.a = []; o.b = []; for (let i = 0; i < o.v.length; i += 4) { const c = o.v[i] > 1 ? -1 : Math.round(o.v[i + 2] * N); o.a.push(...(c < 0 ? lip : tab[c])); o.b.push(...(c < 0 ? [0, 0, 0, 0] : tab[Math.min(c + 1, N)].map((v, k) => v - tab[Math.max(c - 1, 0)][k]))); }      // a: where it lies in the profile, calm and thrown up; b: which way the profile runs there
        return o;
      },
      vs: `
        attribute vec4 qa, qb;
        float swell(float s, float m){ return 0.5 + 0.5 * sin(s * 0.62 - time * 2.6 + m * 2.1 + 1.3 * sin(s * 0.21 + time * 0.6 + m)); }
        vec2 prof(vec4 t, float s, float m, float k, out float C){ C = smoothstep(0.02, 0.92, swell(s, m)); vec2 z = mix(t.xy, t.zw, C); return vec2(z.x * (0.25 + 0.75 * k) * step(0.001, k), z.y * k * 1.20 * (1.0 + C * (0.055 * sin(s * 3.7 - time * 5.2 + m) + 0.035 * sin(s * 7.9 + time * 3.1)))); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, m = mod(i, 2.0), sd = m < 0.5 ? 1.0 : -1.0, drop = step(3.5, i), r1 = rnd(g, i + 5.0), r2 = rnd(g, i + 25.0), s0 = (g + mix(q.y, r1, drop)) * DS, s = clamp(s0, tail, head), C; vF = vec4(i, g, sd, 0.0);
          spot(s); float k = grown(s) * step(tail, s0); vec2 z = prof(qa, s, m, k, C);
          if (i < 1.5) { float C2; vec2 z2 = prof(qa, s + 0.25, m, k, C2), e = mix(qb.xy, qb.zw, C) * vec2(0.25 + 0.75 * k, k); vW = P + (R * z.x * sd + U * z.y) * size; vec3 du = R * e.x * sd + U * e.y, ds = T * 0.25 + R * (z2.x - z.x) * sd + U * (z2.y - z.y), n = cross(ds, du) * sd; vB = vec4(dot(n, n) > 1e-9 ? normalize(n) : vec3(0.0, 1.0, 0.0), C); vA = vec4(s, q.z, z.y, k); }
          else if (drop < 0.5) { float l = 0.26 * C * k; vW = P + (R * (z.x + 0.012 + (0.07 - 0.03 * q.z) * q.z * C) * sd + U * (z.y + 0.02 - q.z * l)) * size; vA = vec4(s, q.z, C, l); vB = vec4(0.0); }          // the fingers of foam on its lip
          else { float L = time * 1.5 + r2 * 7.0, f = fract(L), r3 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 45.0), r = (0.022 + 0.036 * r3) * sqrt(max(0.0, 1.0 - f)) * smoothstep(0.1, 0.5, k) * step(s0, head - 0.3); vec3 at = P + (R * (0.22 + (0.12 + 0.34 * r3) * f) * sd + T * (r2 - 0.5) * f + U * max(0.03, (0.66 + 0.42 * C) * k + 0.95 * r3 * f - 1.5 * f * f)) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * r * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); vB = vec4(0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 foam = vec3(0.92, 0.98, 1.0), aqua = mix(vec3(0.07, 0.66, 0.90), color, 0.14), mid = mix(vec3(0.006, 0.200, 0.640), color * 0.6, 0.12), deep = mix(vec3(0.003, 0.040, 0.230), color * 0.16, 0.12), inkc = deep * 0.35;
          if (vF.x > 3.5) { float d = length(vA.xy); done(mix(foam, aqua, cut(0.1, dot(vA.xy, vec2(0.5, -0.8)))), aa(d - 0.96)); return; }
          if (vF.x > 1.5) { float s = vA.x + 0.05 * sin(vA.y * 3.0 + vA.x), y = vA.y * vA.w, d = 9.0; for (int j = 0; j < 2; j++) { float w = 0.085 + 0.03 * float(j), x = s / w + float(j) * 0.37, i = floor(x), r = rnd(i, 7.0 + float(j) + vF.x), l = (0.25 + 0.75 * r) * vA.w * (0.75 + 0.25 * sin(time * 6.0 + r * 20.0)), X = (fract(x) - 0.5) * w; d = min(d, length(vec2(X, max(0.0, y - l + 0.036))) - 0.018 - 0.015 * r - 0.014 * (1.0 - y / max(l, 0.01))); }
            done(mix(foam, mix(aqua, foam, 0.45), cut(0.40, vA.y)), aa(d) * step(0.05, vA.z)); return; }
          float s = vA.x, u = vA.y, y = vA.z / 1.2, C = vB.w, L = dot(toward(vB.xyz), SUN), a = 0.5 + 0.5 * sin(s * 1.6 + 2.2 * sin(u * 7.0 + s * 1.5)), b = 0.5 + 0.30 * sin(s * 7.6 - time * 3.2 + 3.0 * a) + 0.20 * sin(s * 17.0 + u * 21.0 + time * 2.7), m = 0.5 + 0.5 * sin(s * 29.0 - time * 7.0 + 4.0 * b), in_ = step(u, 0.52);
          float tone = 0.30 * y + 0.26 * L + 0.16 * a + 0.20 * in_; vec3 c = mix(mix(deep, mid, cut(0.20, tone)), aqua, cut(0.52, tone) * 0.75);
          float up = clamp(y, 0.0, 1.0), q = s * 2.6 + (in_ > 0.5 ? 5.0 : -4.0) * u + 0.45 * sin(u * 8.0 + s) + time * 1.6, w = abs(fract(q) - 0.5), w2 = abs(fract(q * 2.0 + 0.3) - 0.5); c = mix(c, deep, aa(w2 - 0.10 * (1.0 - up)) * 0.5); c = mix(c, mix(aqua, foam, 0.6), aa(w - 0.085 * (1.0 - 0.6 * up) - 0.015));          // streaks thrown up and back
          float top = u - (0.505 - 0.05 * b - 0.03 * m - 0.05 * C), low_ = (0.66 + 0.03 * b + 0.02 * m) - u, cap = min(top, low_) * 6.0, foot = in_ > 0.5 ? (0.10 + 0.07 * b + 0.03 * m - u) * 6.0 : (0.045 + 0.075 * b + 0.030 * m - y) * 5.0, fo = max(cap, foot);          // foam on the lip, where the wheel ran, and at the feet
          c = mix(c, inkc, cut(-0.09, fo) * 0.6); c = mix(c, mix(mix(aqua, foam, 0.55), foam, cut(0.08 + 0.5 * (0.5 - m), fo) * (1.0 - 0.8 * cut(0.62, b * a + 0.25 * m))), cut(0.0, fo)); done(c, 1.0); }`,
    },

    // ============ the ground breaks open: slabs of rock are pushed up on both sides, light shines out of the crack, and stones hang in the air above it
    quake: {
      DS: 0.66, glow: 'color', ends: [3, 6],
      pile(low) { const o = piece(); for (const k of [0, 1]) box(o, k); for (let k = 0; k < (low ? 1 : 3); k++) ball(o, 10 + k, 0); for (const k of low ? [] : [20, 21]) box(o, k); sheet(o, 30, 2, [-1, 0, 1]); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, slab = step(i, 1.5), rub = step(19.5, i) * step(i, 25.0), crack = step(29.5, i), sd = mod(i, 2.0) < 0.5 ? 1.0 : -1.0, r1 = rnd(g, i), r2 = rnd(g, i + 20.0), r3 = rnd(g, i + 40.0), s = (g + (crack > 0.5 ? q.y : slab > 0.5 ? 0.5 + (r1 - 0.5) * 0.24 + sd * 0.22 : r1)) * DS;
          spot(clamp(s, tail, head)); vF = vec4(i, g, r1, sd); float lead = head - s - 0.4 - 1.1 * r3, t = clamp(lead / (ends.x * 0.62), 0.0, 1.0), pop = 1.0 + 2.4 * pow(t - 1.0, 3.0) + 1.4 * pow(t - 1.0, 2.0), k = min(pop * step(0.0, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s);
          vec3 l = q.yzw; float heave = 0.03 * sin(time * 3.0 + g * 1.9 + i);
          if (crack > 0.5) { float k2 = grown(clamp(s, tail, head)); vW = P + R * q.z * 0.17 * k2 * size + U * (0.025 + 0.34 * (1.0 - abs(q.z)) * k2) * size; vA = vec4(s, q.z, 0.0, k2); vB = vec4(0.0); }
          else if (slab + rub > 0.5) {                              // a slab: thick at its foot, broken off slantwise to a point, leaning out
            float big = slab > 0.5 ? 1.0 : 0.36, H = mix(0.88, 1.32, r2) * big * (k + heave * step(0.5, k)), W = mix(0.28, 0.37, r3) * mix(1.0, 0.55, rub), D = mix(0.080, 0.125, r1) * mix(1.0, 0.7, rub), pt = r3 > 0.5 ? 1.0 : -1.0, top = l.y > 0.0 ? 1.0 : 0.0, hi = l.x * pt > 0.0 ? 1.0 : mix(0.48, 0.80, fract(r1 * 7.0)), y = mix(-0.06, hi - 0.10 * step(0.0, l.z), top), thin = mix(1.0, mix(0.55, 0.85, r2), top);
            float lean = mix(0.14, 0.36, r1) * (rub > 0.5 ? 1.8 : 1.0), yaw = (r2 - 0.5) * 0.5; vec3 A = F * cos(yaw) + R * sin(yaw), B = (R * cos(yaw) - F * sin(yaw)) * sd, foot = P + (R * sd * (slab > 0.5 ? 0.135 : 0.33) + F * (rub * (r3 - 0.5) * 0.3)) * size;
            vW = foot + (A * (l.x * W * thin + top * pt * 0.07) + B * (l.z * D * mix(1.0, 0.62, top) + y * H * tan(lean) * 0.66) + vec3(0.0, y * H, 0.0)) * size * smoothstep(0.0, 0.15, k); vA = vec4(l.x, l.y, l.z * sd, y * H); vB = vec4(H, W, l.z, k); }
          else {                                                    // a stone that hangs in the air and turns
            float j = i - 10.0, u = time * (0.7 + r2) + r1 * 20.0, y = mix(0.80, 1.38, fract(r2 + j * 0.37)) + 0.05 * sin(time * 2.1 + r1 * 30.0), sz = mix(0.045, 0.100, r3 * r3); vec3 n = l; n.xy = mat2(cos(u), sin(u), -sin(u), cos(u)) * n.xy; n.yz = mat2(cos(u * 0.7), sin(u * 0.7), -sin(u * 0.7), cos(u * 0.7)) * n.yz;
            vec3 b = floor(l * 9.0 + 0.5); vW = P + (R * (r1 - 0.5) * 0.50 + vec3(0.0, y * k, 0.0) + (F * n.x + vec3(0.0, n.y, 0.0) + R * n.z) * sz * (0.72 + 0.5 * rnd(b.x * 7.0 + b.y * 31.0, b.z * 13.0 + mod(g, 17.0))) * k) * size; vA = vec4(0.0); vB = vec4(1.0, r2, 0.0, k); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 hot = mix(color, vec3(1.0), 0.75), N; float i = vF.x, puls = 0.85 + 0.15 * sin(time * 5.0 + vF.y * 0.7);
          if (i > 29.5) { float z = abs(vA.y), n = n2(vec2(vA.x * 3.0 - time * 1.2, vA.y * 3.0 + time)); done(mix(mix(color * 0.8, hot, cut(z, 0.62 + 0.3 * (n - 0.5))), vec3(1.0), cut(z, 0.30 + 0.35 * (n - 0.5))), 1.0); return; }
          N = flatN(); float li = dot(N, SUN); vec3 dark = vec3(0.016, 0.014, 0.036), mid = vec3(0.046, 0.042, 0.088), lite = vec3(0.115, 0.110, 0.190), top = vec3(0.400, 0.405, 0.560), c = mix(dark, mid, cut(-0.15, li)); c = mix(c, lite, cut(0.30, li)); c = mix(c, top, cut(0.80, li));
          if (i > 9.5 && i < 15.0) { float un = smoothstep(0.1, -0.8, N.y); c = mix(c, color * 0.85, cut(0.4, un)); c = mix(c, hot, cut(0.85, un)); done(c, 1.0); return; }          // a stone: lit from below
          vec3 l = vA.xyz, al = abs(l); float H = max(vB.x, 0.05), y = clamp(vA.w / H, 0.0, 1.0), up = 1.0 - y, inner = step(al.x, 0.995) * step(l.z * vF.w, -0.995) * step(al.y, 0.995), n = n2(vec2(l.x * 1.7 + vF.y * 3.1, vA.w * 5.0)), big = step(i, 5.0);
          float strata = abs(fract(vA.w * 4.6 + l.x * 0.35 + vF.z * 5.0 + 0.16 * n) - 0.5); c = mix(c, c * 0.62, aa(strata - 0.035) * step(al.y, 0.995));                                    // layers in the stone
          float e1 = (1.0 - al.x) * vB.y, e2 = (1.0 - al.z) * 0.09, e3 = (1.0 - l.y) * 0.5 * H, e = al.x > 0.995 ? min(e2, e3) : al.z > 0.995 ? min(e1, e3) : al.y > 0.995 ? min(e1, e2) : 9.0; c = mix(c, mix(c, top, 0.75), aa(e - 0.010 - 0.012 * n) * step(-0.05, li));          // chipped, lighter edges
          vec2 w = vec2(l.x * 1.05 + vF.y * 2.3 + vF.z * 9.0, vA.w * 2.7); float ve = abs(n2(w) - 0.5 + 0.10 * (n2(w * 3.7) - 0.5)); ve += 0.05 * y; c = mix(c, mix(c, color, 0.55), big * cut(ve, 0.050)); c = mix(c, color, big * cut(ve, 0.030)); c = mix(c, hot, big * cut(ve, 0.012));                  // glowing cracks, closing towards the top
          float gl = puls * (inner * (0.30 + 0.75 * up) + 0.80 * up * up * up * up) + 0.22 * (n - 0.5); c += color * 0.30 * smoothstep(0.10, 0.60, gl); c = mix(c, color * 0.95, cut(0.66, gl)); c = mix(c, hot, cut(0.96, gl)); done(c, 1.0); }`,
    },

    // ============ liquid metal: it swells and sinks as if it breathed, the whole sky mirrored in it, and drops jump out and fall back in
    mercury: {
      DS: 1, glow: 'mix(color, vec3(0.8, 0.9, 1.0), 0.35)', ends: [3, 7],
      pile(low) { const o = piece(); tube(o, 0, low ? 3 : 6, low ? 9 : 16); for (let k = 0; k < (low ? 2 : 4); k++) card(o, 1 + k); return o; },
      vs: `
        float bulge(float s, float o){ float a = sin(s * 1.25 - time * 2.1 + 1.4 * sin(s * 0.41 + time * 0.7) + o), b = sin(s * 2.7 + time * 2.6 + o * 2.0); return 0.5 + 0.38 * a + 0.12 * b; }
        vec2 skin(float s, float a, float k){                       // across and up: a drop shape, broad below, with a crest that wanders
          float b = bulge(s, 0.0), sw = 0.07 * sin(s * 0.8 - time * 1.8), c = cos(a), e = sin(a), top = mix(0.76, 1.33, b * b), wide = mix(0.27, 0.375, bulge(s, 1.7)), y = 0.5 + 0.5 * e, w = wide * mix(1.0, 0.52, y * y) * (1.0 + 0.10 * sin(a * 3.0 + s * 2.2 - time * 3.0)); return vec2(c * w + sw * y, 0.02 + y * top) * vec2(0.2 + 0.8 * k, k); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x - 1.0, r1 = rnd(g, i), s = q.x < 0.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; vF = vec4(q.x, g, 0.0, 0.0); spot(clamp(s, tail, head));
          if (q.x < 0.5) { float a = q.z * 6.2832, k = grown(s); vec2 p = skin(s, a, k), pa = skin(s, a + 0.05, k), ps = skin(s + 0.08, a, k); vW = P + (R * p.x + U * p.y) * size * step(0.001, k); vec3 n = cross(R * (pa.x - p.x) + U * (pa.y - p.y), T * 0.08 + R * (ps.x - p.x) + U * (ps.y - p.y)); vB = vec4(normalize(-n + (R * cos(a) + U * sin(a)) * 1e-5), k); vA = vec4(s, q.z, p.y, 0.0); }
          else { float r2 = rnd(g, i + 20.0), L = time * (0.75 + 0.3 * r2) + r1 * 9.0, f = fract(L), r3 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 40.0); float k = grown(clamp(s, tail, head)) * step(tail, s) * step(s, head - 0.4), b = bulge(s, 0.0), y = mix(0.62, 1.08, b) + 2.0 * r2 * f * (1.0 - f) + 0.55 * f * (1.0 - f) - 0.30 * f, r = mix(0.030, 0.075, r3) * smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.85, f);
            vec3 at = P + (R * ((r3 - 0.5) * 0.75 * f + 0.05 * (r1 - 0.5)) + U * y * k + T * (r2 - 0.5) * 0.5 * f) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vec2 st = vec2(1.0, 1.0 + 0.35 * abs(1.0 - 2.0 * f)); vW = at + (sx * q.y * st.x + sy * (q.z * 2.0 - 1.0) * st.y) * r * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); vB = vec4(sx, k); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 mirror(vec3 N, vec3 V, float s){                       // what a drop of metal shows: a bright sky with a sun, a hard dark horizon, warm ground below, and your colour all along it
          vec3 r = reflect(-V, N); float a = atan(r.z, r.x), y = r.y + 0.035 * sin(a * 5.0 + s * 0.8) + 0.02 * sin(a * 11.0 - s * 1.7);
          vec3 c = mix(vec3(0.80, 0.90, 1.0), vec3(0.30, 0.48, 0.80), smoothstep(0.10, 0.55, y)); c = mix(c, vec3(0.055, 0.090, 0.230), smoothstep(0.55, 0.98, y)); c = mix(c, vec3(1.0), cut(abs(y - 0.075), 0.055)); c = mix(vec3(0.012, 0.010, 0.030), c, cut(0.0, y));
          vec3 ground = mix(color * 0.70, color * 0.12 + vec3(0.01, 0.01, 0.03), smoothstep(-0.12, -0.55, y)); ground = mix(ground, mix(color, vec3(1.0), 0.45), cut(abs(y + 0.21), 0.026)); c = mix(ground, c, cut(-0.075, y)); c = mix(c, vec3(1.0), cut(0.955, dot(r, SUN))); return mix(c, mix(color, vec3(1.0), 0.5), 0.55 * pow(1.0 - max(dot(N, V), 0.0), 3.0)); }
        void main(){
          vec3 V = normalize(cameraPosition - vW), N; if (vF.x > 0.5) { float d = length(vA.xy); vec3 X = normalize(vB.xyz), Y = normalize(cross(V, X)); N = normalize(X * vA.x + Y * vA.y + V * sqrt(max(0.0, 1.0 - d * d))); done(mirror(N, V, vF.y), aa(d - 0.96)); return; }
          N = toward(vB.xyz); done(mirror(N, V, vA.x), 1.0); }`,
    },

    // ============ a steel serpent: armour plates that slide over each other, light in every joint, fins that snap up one after the other, and its head at your back wheel
    mecha: {
      DS: 0.6, glow: 'color', ends: [3, 6],
      pile(low) {
        const o = piece(), n = 8, h = 0.5; tube(o, 0, 1, low ? 5 : 8);
        loft(o, 1, [[-0.33, h, 0, 0.250, 0.290], [-0.30, h, 0, 0.345, 0.375], [-0.06, h, 0, 0.360, 0.390], [0.17, h, 0, 0.275, 0.300], [0.24, h, 0, 0.205, 0.225]], low ? 6 : n);          // (x: forwards, y: up, z: to the right; m)
        loft(o, 2, [[-0.62, 0.36, 0, 0.006, 0.012], [-0.34, 0.20, 0, 0.028, 0.085], [-0.02, 0.03, 0, 0.042, 0.075], [0.12, -0.02, 0, 0.020, 0.030]], 4);          // a fin, turning about its foot
        if (!low) for (const z of [-1, 1]) loft(o, z < 0 ? 3 : 4, [[-0.50, 0.40, z * 0.47, 0.006, 0.010], [-0.28, 0.45, z * 0.40, 0.030, 0.055], [-0.02, 0.50, z * 0.335, 0.030, 0.075]], 4);
        o.one = o.i.length;                                          // from here on: the head. It is drawn only once
        loft(o, 10, [[-0.50, 0.02, 0, 0.21, 0.20], [-0.30, 0.05, 0, 0.32, 0.27], [0.00, 0.08, 0, 0.31, 0.24], [0.34, 0.02, 0, 0.20, 0.15], [0.66, -0.04, 0, 0.11, 0.085], [0.78, -0.06, 0, 0.05, 0.05]], low ? 6 : 8);
        loft(o, 11, [[-0.24, -0.16, 0, 0.22, 0.07], [0.14, -0.21, 0, 0.18, 0.06], [0.58, -0.18, 0, 0.09, 0.045]], low ? 5 : 6); for (const z of [-1, 1]) { loft(o, 12, [[0.02, 0.22, z * 0.17, 0.045, 0.050], [-0.34, 0.40, z * 0.27, 0.030, 0.050], [-0.74, 0.50, z * 0.30, 0.004, 0.008]], 4); if (!low) loft(o, 12, [[-0.02, 0.05, z * 0.30, 0.030, 0.070], [-0.36, 0.08, z * 0.42, 0.022, 0.055], [-0.62, 0.12, z * 0.45, 0.004, 0.008]], 4); }
        return o;
      },
      vs: `
        vec3 mid(float s){ return R * 0.075 * sin(s * 0.75 - time * 2.6) + U * (0.055 * sin(s * 0.95 - time * 3.3) + 0.12); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, skull = step(9.5, i), core = step(i, 0.5); vF = vec4(i, g, mod(g, 3.0), 0.0); vB = vec4(0.0);
          float hs = max(head - 2.35, tail), s = skull > 0.5 ? hs : core > 0.5 ? clamp((g + q.y) * DS, tail, max(tail, head)) : (g + 0.5) * DS; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * step(tail, s), lead = head - s; vec3 w = mid(s), dw = (mid(s + 0.2) - w) / 0.2, X = normalize(T + dw), Z = normalize(cross(X, U)), Y = cross(Z, X), l = q.yzw;
          if (core > 0.5) { float a = q.z * 6.2832, r = 0.135 * smoothstep(0.0, 0.4, k); vec3 n = R * cos(a) + U * sin(a); r *= mix(0.4, 1.0, smoothstep(2.2, 3.2, lead)); vW = P + (w + U * 0.53 * mix(0.4, 1.0, smoothstep(0.0, 3.0, lead)) * min(1.0, k * 1.6) + n * r) * size * step(0.001, k); vA = vec4(s, q.z, lead, 0.0); vB = vec4(n, 0.0); }
          else if (skull > 0.5) { float on = step(5.0, head - tail) * ON * room(); if (i > 10.5 && i < 11.5) { float a = 0.08 + 0.30 * max(0.0, sin(time * 5.5)), c = cos(a), e = sin(a); vec2 p = l.xy - vec2(-0.24, -0.10); l.xy = vec2(-0.24, -0.10) + vec2(p.x * c + p.y * e, -p.x * e + p.y * c); } l.y += 0.52; vW = P + (w + X * l.x + Y * l.y + Z * l.z) * size * on * 1.06; vA = vec4(q.yzw, lead); }
          else {
            float seg = step(2.75, lead) * smoothstep(0.0, 0.35, k), z = seg * min(1.0, 0.72 + 0.28 * smoothstep(2.7, 4.5, lead)) * smoothstep(0.0, ends.y * 0.7, s - tail); float snap = pow(0.5 + 0.5 * sin(s * 0.62 - time * 4.2), 3.0);
            if (i > 1.5 && i < 2.5) { float a = -0.62 + 0.62 * snap, c = cos(a), e = sin(a); l.xy = mat2(c, -e, e, c) * l.xy; l.y += 0.86; l.x -= 0.02; } else if (i > 2.5) l.z += sign(l.z) * 0.05 * snap;
            vW = P + (w * vec3(1.0) + X * l.x * 1.04 + Y * l.y * 1.10 + Z * l.z) * z * size; vA = vec4(q.yzw, lead); vB.w = snap; }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.70), l = vA.xyz; float i = vF.x;
          if (i < 0.5) { float f = abs(dot(normalize(vB.xyz), V)), p = step(0.5, fract(vA.x * 9.0)); done(mix(mix(color * 0.75, color, p), mix(hot, vec3(1.0), cut(0.80, f)), cut(0.45, f)), 1.0); return; }
          vec3 N = flatN(), nl = normalize(cross(dFdx(l), dFdy(l)) + 1e-9); nl = abs(nl); float li = dot(N, SUN); vec3 white = mix(vec3(0.19, 0.21, 0.33), vec3(0.56, 0.60, 0.72), cut(-0.05, li)); white = mix(white, vec3(0.92, 0.95, 1.0), cut(0.40, li)); vec3 steel = mix(vec3(0.014, 0.015, 0.032), vec3(0.052, 0.056, 0.100), cut(0.0, li)); steel = mix(steel, vec3(0.160, 0.175, 0.260), cut(0.55, li)); vec3 paint = mix(color * 0.35, color * 0.95, cut(0.1, li)); paint = mix(paint, hot, cut(0.85, li)); vec3 ink = vec3(0.006, 0.006, 0.016), c;
          float run = smoothstep(0.86, 1.0, fract(vF.y * 0.045 - time * 0.75));
          if (i < 1.5) {                                            // a plate: white on top, steel below, a line of light along its side
            float y = l.y - 0.5, side = step(0.16, abs(l.z)); c = y > 0.10 ? white : steel; if (vF.z < 0.5 && y > 0.10 && l.x < -0.05 && l.x > -0.27) c = paint; c = mix(c, ink, aa(abs(y - 0.10) - 0.008)); c = mix(c, ink, aa(abs(l.x + 0.05) - 0.006) * step(0.10, y)); c = mix(c, ink, aa(abs(l.x + 0.285) - 0.006));
            c = mix(c, steel, aa(abs(l.z) - 0.045) * step(0.0, y) * step(-0.27, l.x) * step(l.x, 0.13)); float strip = max(abs(y - 0.010) - 0.030, abs(l.x + 0.08) - 0.16); c = mix(c, ink, aa(strip - 0.012) * side); c = mix(c, mix(mix(color, hot, 0.35), vec3(1.0), run), aa(strip) * side); if (l.x > 0.16 || l.x < -0.31) c = mix(color * 0.5, hot, cut(0.2, li)); }
          else if (i < 2.5) { c = l.y > 0.17 ? paint : steel; float e = l.y - 0.17; c = mix(c, hot, aa(abs(e) - 0.012)); c = mix(c, vec3(1.0), step(0.5, vB.w) * 0.35 * step(0.17, l.y)); }
          else if (i < 5.0) { c = mix(steel, white, step(-0.30, l.x)); c = mix(c, hot, cut(l.x, -0.36)); }
          else if (i < 10.5) { c = l.y > 0.05 ? white : steel; float eye = max(abs(l.x - 0.20) * 0.62 + (l.y - 0.125 - 0.16 * (l.x - 0.20) * -1.0) * 1.0, -(l.y - 0.070 - (0.20 - l.x) * 0.10)) - 0.052; float ez = step(0.10, abs(l.z)); c = mix(c, ink, aa(abs(l.y - 0.05) - 0.009)); if (abs(l.z) < 0.055 && l.x < 0.62 && l.y > 0.0) c = paint; c = mix(c, ink, aa(abs(abs(l.z) - 0.055) - 0.005) * step(0.0, l.y) * step(l.x, 0.62)); vec2 p = vec2(l.x - 0.22, l.y - 0.105 + (l.x - 0.22) * 0.38); float d = max(abs(p.y) - 0.030, abs(p.x) - 0.125 + abs(p.y) * 1.5); c = mix(c, ink, aa(d - 0.020) * ez); c = mix(c, mix(hot, vec3(1.0), 0.6), aa(d) * ez); if (l.x > 0.60) c = steel; }
          else if (i < 11.5) c = mix(steel, paint, step(0.44, l.x)); else c = mix(steel, hot, cut(l.x, -0.44));
          done(c, 1.0); }`,
    },

    // ============ a dragon of the sky swims behind you: scales in your colour, a mane of fire down its back, clouds under its belly, antlers and long whiskers
    ryu: {
      DS: 0.7, glow: 'mix(color, vec3(1.0, 0.75, 0.3), 0.3)', ends: [3, 6],
      pile(low) {
        const o = piece(), G = low ? 7 : 12; tube(o, 0, low ? 2 : 3, G); sheet(o, 1, low ? 2 : 4, [0, 0.5, 1]); for (let k = 0; k < (low ? 2 : 4); k++) card(o, 20 + k);
        o.one = o.i.length;                                          // from here on: the head. It is drawn only once
        // x: forwards, y: up, z: to the right (m). 10 skull, 11 jaw, 12 antlers, 13 mane, 14 whiskers, 15 teeth
        loft(o, 10, [[-0.46, 0.02, 0, 0.23, 0.23], [-0.22, 0.09, 0, 0.29, 0.25], [0.02, 0.12, 0, 0.27, 0.20], [0.22, 0.06, 0, 0.175, 0.125], [0.52, 0.05, 0, 0.165, 0.105], [0.66, 0.075, 0, 0.150, 0.095], [0.74, 0.05, 0, 0.09, 0.06]], low ? 6 : 10);
        loft(o, 11, [[-0.30, -0.10, 0, 0.21, 0.08], [0.10, -0.155, 0, 0.165, 0.060], [0.48, -0.150, 0, 0.125, 0.050], [0.62, -0.125, 0, 0.060, 0.030]], low ? 5 : 8);
        for (const z of [-1, 1]) { loft(o, 12, [[-0.08, 0.27, z * 0.12, 0.034, 0.034], [-0.30, 0.45, z * 0.20, 0.028, 0.028], [-0.60, 0.54, z * 0.26, 0.018, 0.018], [-0.82, 0.62, z * 0.25, 0.003, 0.003]], low ? 3 : 5); loft(o, 12, [[-0.34, 0.46, z * 0.205, 0.022, 0.022], [-0.40, 0.60, z * 0.25, 0.015, 0.015], [-0.52, 0.72, z * 0.25, 0.003, 0.003]], low ? 3 : 4);
          for (const [x, y, w, l, a, b] of low ? [[-0.34, 0.12, 0.23, 0.44, 0.30, 0.55]] : [[-0.30, 0.24, 0.17, 0.42, 0.34, 0.30], [-0.36, 0.08, 0.25, 0.46, 0.12, 0.60], [-0.32, -0.08, 0.22, 0.38, -0.22, 0.55]]) loft(o, 13, [[x + 0.10, y, z * w, 0.05, 0.085], [x - l * 0.45, y + a * l * 0.6, z * (w + b * l * 0.5), 0.030, 0.060], [x - l, y + a * l, z * (w + b * l * 0.45), 0.003, 0.004]], 4);
          { const n = o.v.length / 4, W = low ? 5 : 9; for (let t = 0; t <= W; t++) for (const e of [-1, 1]) o.v.push(14, t / W, e, z); for (let t = 0; t < W; t++) quad(o, n + t * 2, n + t * 2 + 1, n + t * 2 + 2, n + t * 2 + 3); }
          for (const [x, h] of low ? [[0.58, 0.11]] : [[0.62, 0.10], [0.44, 0.065], [0.30, 0.065]]) loft(o, 15, [[x, -0.02, z * (0.135 - 0.02 * (x > 0.5)), 0.020, 0.012], [x - 0.02, -0.02 - h, z * 0.125, 0.002, 0.002]], 3); }
        return o;
      },
      vs: `
        vec3 mid(float s){ return R * 0.150 * sin(s * 0.80 - time * 2.7) + U * (0.70 + 0.215 * sin(s * 0.78 - time * 2.4 + 1.0)); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, hd = step(9.5, i) * step(i, 15.5), cloud = step(19.5, i); vF = vec4(i, g, 0.0, 0.0); vA = vB = vec4(0.0);
          float s = hd > 0.5 ? max(head - 2.25, tail) : cloud > 0.5 ? (g + (i - 20.0 + rnd(g, i)) / 4.0) * DS : clamp((g + q.y) * DS, tail, max(head - 2.45, tail)); spot(clamp(s, tail, head)); float lead = head - s, k = min(smoothstep(0.0, ends.y, s - tail), room()) * ON; vec3 w = mid(s), dw = (mid(s + 0.2) - w) / 0.2, X = normalize(T + dw), Z = normalize(cross(X, U)), Y = cross(Z, X), n = Y, l = q.yzw;
          if (hd > 0.5) {
            float on = step(6.0, head - tail) * ON * room(), nod = 0.09 * sin(time * 2.6), z = size * on * 1.08; if (i > 10.5 && i < 11.5) { float a = 0.10 + 0.22 * (0.5 + 0.5 * sin(time * 3.4)), c = cos(a), e = sin(a); vec2 p = l.xy - vec2(-0.26, -0.06); l.xy = vec2(-0.26, -0.06) + vec2(p.x * c + p.y * e, -p.x * e + p.y * c); }
            if (i > 12.5 && i < 13.5) l += vec3(0.0, 0.045 * sin(time * 7.0 + l.x * 9.0 + l.z * 5.0), l.z * 0.10 * sin(time * 6.0 + l.x * 7.0)) * smoothstep(-0.25, -0.7, l.x);
            if (i > 13.5 && i < 14.5) { float t = q.y; l = vec3(0.60 - 1.25 * t + 0.10 * sin(t * 3.0), 0.02 + 0.20 * sin(t * 5.0 - time * 4.0) * t + 0.16 * t + q.z * 0.017 * (1.0 - t), q.w * (0.15 + 0.30 * sin(t * 2.4) + 0.05 * sin(t * 7.0 - time * 5.0))); vA = vec4(t, 0.0, 0.0, 0.0); } else vA = vec4(q.yzw, 0.0);
            l.y += l.x * nod; vW = P + (w + X * l.x + Y * l.y + Z * l.z) * z; n = Y; }
          else if (cloud > 0.5) {                                    // little drawn clouds it rides on
            float r1 = rnd(g, i + 30.0), r2 = rnd(g, i + 50.0), kk = k * smoothstep(0.6, 3.6, lead) * step(tail, s), r = mix(0.14, 0.245, r2) * (0.92 + 0.08 * sin(time * 2.0 + r1 * 9.0)) * kk; vec3 at = P + (R * ((r1 - 0.5) * 0.52) + U * (r * 0.80 + 0.03 * sin(time * 1.6 + r2 * 9.0) * kk)) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y * 1.35 + sy * (q.z * 2.0 - 1.0)) * r * size; vA = vec4(q.y * 1.35, q.z * 2.0 - 1.0, r1, r2); }
          else if (i < 0.5) { float a = q.z * 6.2832, r = mix(0.215, 0.240, smoothstep(2.4, 5.0, lead)) * (0.22 + 0.78 * k) * step(0.001, k); n = Z * cos(a) + Y * sin(a); vW = P + (w * vec3(1.0) + n * r) * size - U * (1.0 - k) * 0.52 * size; vA = vec4(s, q.z, lead, 0.0); }
          else { float r = 0.218 * (0.22 + 0.78 * k), lick = 0.30 * (0.80 + 0.30 * sin(s * 1.9 - time * 5.0)) * k * smoothstep(2.4, 3.2, lead); vW = P + (w + Y * (r - 0.02 + q.z * lick * 1.25) - X * q.z * 0.24 + Z * q.z * 0.05 * sin(s * 3.0 - time * 7.0)) * size * step(0.001, k) - U * (1.0 - k) * 0.52 * size; vA = vec4(s, q.z, lead, 0.0); n = Z; }
          vB = vec4(n, k); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 flame(float h){ vec3 c = mix(vec3(0.62, 0.035, 0.010), vec3(1.0, 0.22, 0.015), cut(0.22, h)); c = mix(c, vec3(1.0, 0.52, 0.05), cut(0.48, h)); return mix(c, vec3(1.0, 0.88, 0.40), cut(0.78, h)); }
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.55), cream = vec3(1.0, 0.86, 0.58), ink = color * 0.05 + vec3(0.006, 0.003, 0.012), deep = color * vec3(0.26, 0.22, 0.32) + vec3(0.002, 0.002, 0.012);
          if (i > 19.5) { vec2 p = vA.xy; float e = vA.z * 6.28, d = length(p * vec2(0.92, 1.2) + vec2(0.0, 0.25)) - 0.62; vec2 l = p / 0.8; for (int j = 0; j < 4; j++) { float x = (float(j) - 1.5) * 0.46, r = 0.34 + 0.10 * sin(e + float(j) * 2.0); vec2 c = vec2(x, -0.12 + 0.30 * cos(x * 1.5) + 0.05 * sin(time * 1.4 + e + float(j))); float q = length(p - c) - r; if (q < d) l = (p - c) / r; d = min(d, q); } d = max(d, -p.y - 0.62);
            float o = length(l - vec2(-0.25, 0.4)), sw = abs(length(p - vec2(0.12, -0.06)) - 0.16 - 0.10 * fract(atan(p.y + 0.06, p.x - 0.12) / 6.2832 + 0.5)); vec3 c = mix(vec3(1.0, 0.98, 0.96), mix(vec3(0.80, 0.84, 0.98), color, 0.12), cut(0.95, o)); c = mix(c, mix(vec3(0.52, 0.56, 0.84), color, 0.2), max(cut(1.32, o), aa(sw - 0.022))); c = mix(c, mix(vec3(0.22, 0.22, 0.50), color * 0.4, 0.3), cut(-0.045, d)); done(c, aa(d)); return; }
          if (i > 0.5 && i < 1.5) { float s = vA.x, y = vA.y, d = 9.0, h = 0.0; for (int j = 0; j < 2; j++) { float W = 0.30, x = (s + 0.03 * sin(y * 5.0 - time * 6.0 + s)) / W + float(j) * 0.5, c = floor(x), r = rnd(c, 3.0 + float(j)), tall = (0.70 + 0.30 * r) * (0.86 + 0.14 * sin(time * 8.0 + r * 20.0)), f = (fract(x) - 0.5) + 0.20 * y * y; float e = abs(f) - 0.50 * pow(max(1.0 - y / tall, 0.0), 0.70); if (e < d) { d = e; h = 1.0 - y / tall; } } done(flame(h * 0.72 - d * 0.75 + 0.05), aa(d)); return; }          // the mane: locks of fire
          vec3 N = i < 0.5 ? toward(vB.xyz) : flatN(); float li = dot(N, SUN);
          if (i < 0.5) {
            float s = vA.x, a = vA.y, belly = smoothstep(0.115, 0.105, abs(a - 0.75)), rim = 1.0 - abs(dot(N, V)); vec2 u = vec2(s * 6.4, a * 13.0); float best = 0.0, sh = 1.0; for (int j = 0; j < 2; j++) { vec2 w = u + float(j) * 0.5, c = fract(w) - vec2(0.80, 0.5); float r = length(c * vec2(0.80, 1.0)); if (r < 0.56 && float(j) >= best) { best = float(j) + 0.5; sh = r / 0.56; } }          // scales, one row over the other
            vec3 body = mix(deep, color * 0.62 + vec3(0.0, 0.0, 0.01), cut(-0.12, li)); body = mix(body, color, cut(0.22, li)); body = mix(body, hot, cut(0.72, li)); body = mix(body, ink, cut(0.86, sh) * 0.75); body = mix(body, mix(body, hot, 0.55), cut(sh, 0.34) * step(0.05, li)); float pl = abs(fract(s * 5.2 + abs(a - 0.75) * 3.0) - 0.5); vec3 bl = mix(vec3(0.60, 0.30, 0.16), vec3(0.96, 0.68, 0.34), cut(-0.45, li)); bl = mix(bl, cream, cut(0.02, li)); bl = mix(bl, vec3(0.34, 0.11, 0.05), aa(pl - 0.05)); vec3 c = mix(body, bl, cut(0.5, belly)); done(mix(c, ink, cut(0.80, rim)), 1.0); return; }
          vec3 l = vA.xyz, c; vec3 body = mix(deep, color * 0.66, cut(-0.15, li)); body = mix(body, color, cut(0.25, li)); body = mix(body, hot, cut(0.75, li)); vec3 bone = mix(vec3(0.62, 0.36, 0.18), cream, cut(0.0, li));
          if (i < 10.5) { float az = abs(l.z), low_ = l.y - (-0.015 + 0.05 * step(0.45, l.x)); c = mix(body, bone, cut(low_, 0.0)); vec2 p = vec2(l.x - 0.115, l.y - 0.165 + (l.x - 0.115) * 0.30); float eye = max(length(p / vec2(0.090, 0.046)) - 1.0, (p.y - 0.020 + p.x * 0.10) * 26.0), brow = max(abs(p.y - 0.040 + p.x * 0.10 - 0.02 * p.x) - 0.022 - 0.06 * max(-p.x, 0.0), abs(p.x) - 0.14); c = mix(c, ink, aa((eye - 0.22) * 0.06) * step(0.10, az)); c = mix(c, vec3(1.0, 0.88, 0.30), aa(eye * 0.06) * step(0.10, az)); c = mix(c, ink, aa((length((p - vec2(0.012, 0.0)) / vec2(0.020, 0.042)) - 1.0) * 0.03) * step(0.10, az)); c = mix(c, flame(0.62), aa(brow) * step(0.07, az)); float no = length((l.xy - vec2(0.665, 0.125)) / vec2(0.034, 0.024)) - 1.0; c = mix(c, ink, aa(no * 0.03) * step(0.04, az)); c = mix(c, hot, cut(0.13, l.y) * step(0.45, l.x) * 0.0); }
          else if (i < 11.5) c = l.y > -0.11 ? mix(vec3(0.42, 0.02, 0.03), vec3(0.85, 0.10, 0.10), cut(0.2, li)) : mix(bone, body, step(l.x, -0.12)); else if (i < 12.5) c = mix(vec3(0.70, 0.34, 0.06), vec3(1.0, 0.82, 0.36), cut(0.15, li)); else if (i < 13.5) c = flame(smoothstep(-0.85, -0.25, l.x) * 0.80 + 0.22 * li + 0.05); else if (i < 14.5) c = mix(vec3(1.0, 0.80, 0.34), vec3(1.0, 0.95, 0.75), vA.x); else c = vec3(1.0, 0.97, 0.90);
          done(c, 1.0); }`,
    },

    // ============ a pack of wolves made of light hunts after you, one behind the other: they really gallop, and dust flies up under their paws
    wolves: {
      DS: 2.05, glow: 'color', ends: [3, 6],
      pile(low) {                                                  // x: forwards, y: up, z: to the right (m)
        const o = piece(), n = low ? 5 : 7; loft(o, 0, [[-0.62, 0.74, 0, 0.070, 0.100], [-0.46, 0.75, 0, 0.165, 0.200], [-0.20, 0.73, 0, 0.160, 0.180], [0.10, 0.74, 0, 0.205, 0.255], [0.30, 0.81, 0, 0.215, 0.275], [0.47, 0.93, 0, 0.180, 0.225], [0.62, 1.03, 0, 0.130, 0.150]], n);
        loft(o, 1, [[0.50, 1.04, 0, 0.130, 0.140], [0.63, 1.10, 0, 0.172, 0.148], [0.77, 1.085, 0, 0.140, 0.116], [0.85, 1.045, 0, 0.082, 0.074], [1.00, 1.020, 0, 0.060, 0.054], [1.06, 1.028, 0, 0.030, 0.030]], n); loft(o, 2, [[0.66, 0.985, 0, 0.090, 0.036], [0.84, 0.955, 0, 0.058, 0.026], [0.99, 0.955, 0, 0.030, 0.016]], 4);
        for (const z of [-1, 1]) loft(o, 3, [[0.60, 1.185, z * 0.100, 0.052, 0.036], [0.565, 1.285, z * 0.118, 0.034, 0.024], [0.520, 1.385, z * 0.124, 0.002, 0.002]], 4);
        loft(o, 4, [[-0.54, 0.79, 0, 0.055, 0.055], [-0.74, 0.85, 0, 0.125, 0.125], [-0.97, 0.89, 0, 0.115, 0.115], [-1.24, 0.90, 0, 0.004, 0.004]], low ? 4 : 6);
        for (const [x, y, l, h] of low ? [[0.40, 1.10, 0.24, 0.10], [0.14, 0.98, 0.24, 0.08]] : [[0.52, 1.14, 0.20, 0.10], [0.38, 1.09, 0.24, 0.12], [0.22, 1.01, 0.24, 0.11], [0.05, 0.95, 0.22, 0.08], [-0.14, 0.91, 0.20, 0.06]]) loft(o, 5, [[x + 0.02, y - 0.03, 0, 0.085, 0.045], [x - l, y + h, 0, 0.002, 0.002]], 4);          // the fur on its neck stands up
        const S = low ? 4 : 6, B = low ? 3 : 5; for (let k = 0; k < 4; k++) { const a = o.v.length / 4; for (let t = 0; t <= S; t++) for (let b = 0; b < B; b++) o.v.push(10 + k, t / S, b / B, 0); for (let t = 0; t < S; t++) for (let b = 0; b < B; b++) { const e = (b + 1) % B; quad(o, a + t * B + b, a + t * B + e, a + (t + 1) * B + b, a + (t + 1) * B + e); } }
        for (let k = 0; k < (low ? 3 : 6); k++) card(o, 20 + k); return o;
      },
      vs: `
        void main(){
          float go = time * 2.3, g0 = floor(head / DS - fract(go)) - float(gl_InstanceID), g = g0 - floor(go), i = q.x, r1 = rnd(g, 1.0), r2 = rnd(g, 2.0), s = (g0 + fract(go)) * DS; vB = vec4(0.0); vA = vec4(q.yzw, 0.0); vF = vec4(i, g, r1, r2);
          float j20 = i - 20.0, gg = floor(head / DS) - float(gl_InstanceID), u1 = rnd(gg, j20 + 30.0), u2 = rnd(gg, j20 + 50.0), s2 = (gg + (j20 + u1) / (6.0)) * DS, at_ = i > 19.5 ? s2 : s; spot(clamp(at_, tail, head));          // (looked up once for both: that is the dear part)
          if (i > 19.5) {                                            // dust: it stays where it was kicked up
            float k = grown(clamp(s2, tail, head)) * step(tail, s2), f = fract(time * (0.9 + 0.4 * u2) + u1 * 9.0), r = mix(0.09, 0.19, u2) * (0.55 + 0.6 * f) * smoothstep(1.0, 0.70, f) * k; vec3 at = P + (R * (u1 - 0.5) * 0.46 - F * 0.3 * f + U * (r * 0.8 + 0.16 * f * k)) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * r * size; vA = vec4(q.y, q.z * 2.0 - 1.0, u1, u2); }
          else {
            float lead = head - s, k = min(smoothstep(1.2, 3.6, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s) * step(0.0, lead), ph = time * 14.5 + r1 * 6.2832, rock = 0.13 * sin(ph + 0.6), hop = 0.075 * sin(ph - 0.9), z = k * size * mix(0.94, 1.04, r2); vec3 l;
            if (i > 9.5) {                                           // a leg: hip, knee and paw, swinging through
              float j = i - 10.0, fr = step(1.5, j), sd = mod(j, 2.0) < 0.5 ? 1.0 : -1.0, p = ph + (fr > 0.5 ? 2.6 : 0.0) + (sd > 0.0 ? 0.0 : 0.75), t = q.y, a = q.z * 6.2832, hx = fr > 0.5 ? 0.27 : -0.43; vec3 H = vec3(hx, 0.72 + hop + rock * hx, sd * 0.115), P2 = vec3(hx + 0.06 + 0.44 * cos(p), 0.045 + 0.28 * max(0.0, -sin(p)), sd * 0.125), M = mix(H, P2, 0.5) + vec3(fr > 0.5 ? 0.09 : -0.17, 0.03, 0.0), c = mix(mix(H, M, t), mix(M, P2, t), t), d = normalize(mix(M - H, P2 - M, t)); float w = (t < 0.5 ? mix(0.135, 0.062, t * 2.0) : 0.054) * (t > 0.93 ? 1.45 : 1.0); vec3 e = normalize(cross(d, vec3(0.0, 0.0, 1.0))); l = c + (e * cos(a) + vec3(0.0, 0.0, 1.0) * sin(a) * 0.85) * w; vA = vec4(0.0, l.y, sd * 0.2, t); }
            else { l = q.yzw; if (i > 1.5 && i < 2.5) l.y -= 0.20 * (l.x - 0.62) * (0.5 + 0.5 * sin(time * 9.0 + r1 * 9.0)); if (i > 3.5 && i < 4.5) { l.y += (0.10 * sin(ph * 0.5 + l.x * 4.0)) * (-0.5 - l.x); l.z += 0.10 * sin(ph * 0.5 + l.x * 5.0) * (-0.5 - l.x); } l.y += hop + rock * l.x * (l.x > 0.45 ? 0.6 : 1.0); }
            vW = P + (F * l.x + U * l.y + R * (l.z + 0.05 * sin(time * 1.1 + r2 * 20.0))) * z; }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.62), pale = mix(color, vec3(1.0), 0.86), deep = color * vec3(0.16, 0.13, 0.22) + vec3(0.003, 0.003, 0.018); float i = vF.x;
          if (i > 19.5) { vec2 p = vA.xy; float e = vA.z * 6.28, d = length(p + vec2(0.0, 0.1)) - 0.55; vec2 l = p; for (int j = 0; j < 4; j++) { float a = float(j) * 1.571 + e, r = 0.36 + 0.10 * sin(e + float(j) * 2.0); vec2 c = vec2(cos(a), sin(a) * 0.7) * (0.95 - r); float q = length(p - c) - r; if (q < d) l = (p - c) / r; d = min(d, q); } done(mix(mix(color, vec3(1.0), 0.50), pale, cut(0.0, l.y - 0.4 * l.x)), aa(d)); return; }
          vec3 N = flatN(), l = vA.xyz; float li = dot(N, SUN), rim = 1.0 - abs(dot(N, V)), fur = 0.035 * sin(l.x * 46.0 + l.y * 20.0) + 0.02 * sin(l.x * 90.0 - l.y * 60.0);
          vec3 c = mix(deep, color * 0.34 + vec3(0.002, 0.002, 0.016), cut(-0.20, li)); c = mix(c, color * 0.72, cut(0.20, li)); c = mix(c, mix(color, vec3(1.0), 0.22), cut(0.66, li)); c = mix(c, c * 0.45, cut(0.0, l.y - 0.86 - 0.28 * smoothstep(0.1, 0.6, l.x) + fur) * (i < 0.5 ? 1.0 : 0.0));          // a dark saddle over its back float belly = i < 0.5 ? 0.660 + 0.14 * smoothstep(0.1, 0.5, l.x) + fur : i < 1.5 ? 1.030 + fur * 0.4 : -9.0; c = mix(c, mix(mix(color, vec3(1.0), 0.45), pale, cut(-0.1, li)), cut(l.y, belly));
          if (i > 9.5) c = mix(c, pale, cut(0.80, vA.w)); if (i > 3.5 && i < 4.5) c = mix(c, pale, cut(l.x, -1.05 + fur));
          if (i > 0.5 && i < 1.5) { float az = abs(l.z); vec2 e = vec2(l.x - 0.755, l.y - 1.125 + (l.x - 0.755) * 0.60); float eye = max(abs(e.y) - 0.024, abs(e.x) - 0.052 + abs(e.y) * 0.9); c = mix(c, deep, aa(eye - 0.018) * step(0.05, az)); c = mix(c, vec3(1.0), aa(eye) * step(0.05, az)); c = mix(c, deep, cut(1.022, l.x)); }
          if (i > 1.5 && i < 2.5) c = mix(deep, vec3(1.0), step(0.978, l.y + 0.1 * (l.x - 0.66)) * step(0.5, fract(l.x * 22.0)));
          c = mix(c, hot, cut(0.72, rim) * (i < 5.5 ? 1.0 : 0.0)); done(c, 1.0); }`,
    },

    // ============ a squadron of drones flies up behind you and hangs a fence of laser beams between them
    drones: {
      DS: 1.7, glow: 'color', ends: [3, 6],
      pile(low) {                                                  // the middle of a drone is 0 0 0
        const o = piece(), n = low ? 6 : 8; loft(o, 0, [[-0.27, 0.02, 0, 0.040, 0.030], [-0.19, 0.03, 0, 0.115, 0.066], [0.02, 0.03, 0, 0.150, 0.082], [0.19, 0.01, 0, 0.105, 0.062], [0.29, -0.01, 0, 0.040, 0.030]], n); ball(o, 1, 0);
        for (const x of [-1, 1]) for (const z of [-1, 1]) { loft(o, 2, [[x * 0.08, 0.03, z * 0.09, 0.030, 0.024], [x * 0.235, 0.075, z * 0.27, 0.022, 0.018]], 4); const a = o.v.length / 4, N = low ? 8 : 14; for (let k = 0; k <= N; k++) for (const r of [0, 1, 2]) o.v.push(3, k / N, r, x * 2 + z); for (let k = 0; k < N; k++) for (const r of [0, 1]) quad(o, a + k * 3 + r, a + k * 3 + r + 1, a + k * 3 + r + 3, a + k * 3 + r + 4);          // a rotor in its ring
          const b = o.v.length / 4; for (let k = 0; k < 4; k++) o.v.push(4, k, 0, x * 2 + z); quad(o, b, b + 1, b + 2, b + 3); }
        const B = low ? 4 : 6; for (let k = 0; k < (low ? 4 : 6); k++) { const a = o.v.length / 4; for (const t of [0, 1]) for (let b = 0; b <= B; b++) o.v.push(10 + k, t, b / B, 0); for (let b = 0; b < B; b++) quad(o, a + b, a + b + 1, a + B + 1 + b, a + B + 2 + b); } for (let k = 0; k < (low ? 1 : 3); k++) card(o, 30 + k); return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, 1.0), r2 = rnd(g, 2.0), s = (g + 0.5) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, 0.0); vB = vec4(0.0);
          float lead = head - s, t = clamp((lead - 0.9) / 2.6, 0.0, 1.0), pop = 1.0 + 1.9 * pow(t - 1.0, 3.0) + 0.9 * pow(t - 1.0, 2.0), end = smoothstep(0.0, ends.y, s - tail), k = min(smoothstep(0.7, 1.6, lead) * end, room()) * ON * step(tail, s) * step(0.0, lead), up = mix(0.15, 1.0, pop) * (0.35 + 0.65 * end);
          float hy = (1.13 + 0.045 * sin(time * 2.7 + r1 * 20.0)) * up, tz = 0.16 * sin(time * 1.9 + r2 * 20.0), tx = 0.12 * sin(time * 2.3 + r1 * 9.0) + 0.55 * (1.0 - t); vec3 X = normalize(F - U * tx), Z = normalize(R + U * tz), Y = normalize(cross(Z, X)), C = P + (R * 0.05 * sin(time * 1.5 + r1 * 30.0) + U * hy) * size;
          if (i < 9.5) {
            vec3 l = q.yzw; if (i < 0.5) l.y = 0.03 + (l.y - 0.03) * 1.45; if (i > 0.5 && i < 1.5) l = l * vec3(0.050, 0.050, 0.060) + vec3(0.225, -0.052, 0.0);
            else if (i > 2.5) { float sx = q.w > 0.0 ? 1.0 : -1.0, sz = q.w - 2.0 * sx, a = q.y * 6.2832; vec3 c = vec3(sx * 0.235, 0.085, sz * 0.27); if (i < 3.5) { float r = q.z < 0.5 ? 0.128 : q.z < 1.5 ? 0.156 : 0.150; l = c + vec3(cos(a) * r, q.z < 1.5 ? 0.014 : -0.022, sin(a) * r); vA.w = q.z; } else { float e = time * 31.0 * sx * sz + r1 * 9.0, u = q.y < 1.5 ? -1.0 : 1.0, v = mod(q.y, 2.0) < 0.5 ? -1.0 : 1.0; l = c + vec3(cos(e), 0.0, sin(e)) * u * 0.120 + vec3(-sin(e), 0.06, cos(e)) * v * 0.020; } }
            vW = C + (X * l.x + Y * l.y + Z * l.z) * 1.24 * k * size; vA.xyz = l; if (i < 2.5 || i > 3.5) vA.w = 0.0; }
          else if (i < 29.5) {                                       // the beams: down to the ground and up again, one along the top and two between
            float j = i - 10.0, a = q.z * 6.2832, on = smoothstep(2.2, 3.4, lead) * end, fl = 0.90 + 0.10 * sin(time * 40.0 + j * 2.0 + g); vec3 A, B; float h = DS * 0.5;
            if (j < 0.5) { A = vec3(0.0, hy - 0.06, 0.0); B = vec3(h, 0.02, 0.0); } else if (j < 1.5) { A = vec3(0.0, hy - 0.06, 0.0); B = vec3(-h, 0.02, 0.0); } else if (j < 2.5) { A = vec3(-h - 0.03, 0.42, 0.0); B = vec3(h + 0.03, 0.42, 0.0); } else if (j < 3.5) { A = vec3(-h - 0.03, 0.78, 0.0); B = vec3(h + 0.03, 0.78, 0.0); } else if (j < 4.5) { A = vec3(0.0, hy - 0.06, 0.0); B = vec3(0.0, 0.02, 0.30 * sin(time * 2.4 + g * 1.3)); } else { A = vec3(-h - 0.03, 0.08, 0.0); B = vec3(h + 0.03, 0.08, 0.0); }
            vec3 c = mix(A, B, q.y), d = normalize(B - A), e = normalize(cross(d, vec3(0.0, 0.0, 1.0)) + vec3(1e-5, 0.0, 0.0)), f = cross(d, e), n = e * cos(a) + f * sin(a); float rr = (j > 1.5 && j < 3.9 || j > 4.5 ? 0.026 : 0.040) * fl * on; vec3 l = c + n * rr; vW = P + (F * l.x + U * l.y * mix(1.0, up, step(1.5, j)) + R * l.z) * size * step(0.01, k * on); vB = vec4(F * n.x + U * n.y + R * n.z, 0.0); vA = vec4(q.y, 0.0, 0.0, 0.0); }
          else { float j = i - 30.0, u = rnd(g, j + 30.0), L = time * 3.1 + u * 9.0, f = fract(L), r3 = rnd(g + mod(floor(L), 61.0) * 7.0, j + 50.0); vec3 at = P + (F * (0.85 * (j < 0.5 ? 1.0 : j < 1.5 ? -1.0 : 0.0) + (r3 - 0.5) * 0.5 * f) + R * (r3 * 2.0 - 1.0) * 0.30 * f * (u > 0.5 ? 1.0 : -1.0) + U * (0.04 + 0.45 * u * f)) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * 0.060 * (1.0 - f) * step(2.8, lead) * end * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); }          // sparks where they hit the ground
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.70); float i = vF.x; if (i > 29.5) { vec2 p = abs(vA.xy); done(mix(hot, vec3(1.0), cut(p.x + p.y, 0.45)), aa(sqrt(p.x) + sqrt(p.y) - 0.95)); return; }
          if (i > 9.5) { float f = abs(dot(normalize(vB.xyz), V)); done(mix(color * 0.85, mix(mix(color, vec3(1.0), 0.35), vec3(1.0), cut(0.86, f)), cut(0.60, f)), 1.0); return; }
          vec3 N = flatN(), l = vA.xyz; float li = dot(N, SUN); vec3 white = mix(vec3(0.20, 0.22, 0.34), vec3(0.58, 0.62, 0.74), cut(-0.05, li)); white = mix(white, vec3(0.94, 0.97, 1.0), cut(0.38, li)); vec3 steel = mix(vec3(0.012, 0.013, 0.028), vec3(0.050, 0.054, 0.095), cut(0.0, li)); steel = mix(steel, vec3(0.170, 0.185, 0.270), cut(0.55, li)); vec3 ink = vec3(0.005, 0.005, 0.014), c;
          if (i < 0.5) { c = l.y > 0.028 ? white : steel; float az = abs(l.z); c = mix(c, ink, aa(abs(l.y - 0.028) - 0.0045)); if (l.y > 0.028 && az < 0.045) c = mix(color * 0.45, color, cut(0.1, li)); c = mix(c, ink, aa(abs(az - 0.045) - 0.004) * step(0.028, l.y)); float strip = max(abs(l.y + 0.002) - 0.010, abs(l.x) - 0.16); c = mix(c, hot, aa(strip)); if (l.x < -0.205) c = hot; }
          else if (i < 1.5) { vec3 n = normalize(l - vec3(0.225, -0.052, 0.0)); float e = length(n.yz); c = steel; c = mix(c, color, step(0.0, n.x) * cut(e, 0.72)); c = mix(c, vec3(1.0), step(0.0, n.x) * cut(e, 0.38)); }
          else if (i < 2.5) c = steel; else if (i < 3.5) c = vA.w < 1.0 ? mix(color, hot, 0.5) : steel; else c = mix(steel, vec3(0.6, 0.65, 0.8), 0.6);
          done(c, 1.0); }`,
    },

    // ============ three rings in each other, each turning its own way round a burning core, and a bolt of light from core to core
    quantum: {
      DS: 1.24, glow: 'color', ends: [3, 6],
      pile(low) { const o = piece(), T = low ? [14, 11, 9] : [26, 22, 18], B = low ? 4 : 6; T.forEach((A, id) => { const n = o.v.length / 4; for (let a = 0; a <= A; a++) for (let b = 0; b <= B; b++) o.v.push(id, a / A, b / B, 0); for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const k = n + a * (B + 1) + b; quad(o, k, k + 1, k + B + 1, k + B + 2); } }); ball(o, 5, low ? 0 : 1); { const n = o.v.length / 4, N = low ? 5 : 9, C = low ? 3 : 5; for (let a = 0; a <= N; a++) for (let b = 0; b <= C; b++) o.v.push(6, a / N, b / C, 0); for (let a = 0; a < N; a++) for (let b = 0; b < C; b++) { const k = n + a * (C + 1) + b; quad(o, k, k + 1, k + C + 1, k + C + 2); } } for (let k = 0; k < (low ? 1 : 3); k++) card(o, 10 + k); return o; },
      vs: `
        vec3 spin(vec3 v, vec3 a, float w){ float c = cos(w), e = sin(w); return v * c + cross(a, v) * e + a * dot(a, v) * (1.0 - c); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, 1.0), s = (g + 0.5) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, 0.0); vB = vec4(0.0);
          float lead = head - s, t = clamp((lead - 0.6) / 2.7, 0.0, 1.0), pop = 1.0 + 2.2 * pow(t - 1.0, 3.0) + 1.2 * pow(t - 1.0, 2.0), k = min(pop * step(0.6, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s); vec3 C = P + U * (0.66 + 0.035 * sin(time * 2.1 + g * 0.9)) * (0.25 + 0.75 * k) * size;
          if (i < 2.5) {                                             // a ring: flat metal with a groove of light. Outer, middle, inner
            float a = q.y * 6.2832, b = q.z * 6.2832 + 0.785, Rr = i < 0.5 ? 0.565 : i < 1.5 ? 0.425 : 0.290, w = i < 0.5 ? 0.072 : i < 1.5 ? 0.060 : 0.050, h = i < 0.5 ? 0.036 : 0.030, dir = i < 0.5 ? 1.0 : i < 1.5 ? -1.35 : 1.9, w0 = time * dir * 1.15 + g * 0.55; vec3 ax = i < 0.5 ? vec3(0.0, 1.0, 0.0) : i < 1.5 ? normalize(vec3(0.75, 0.25, 0.55)) : normalize(vec3(0.2, 0.55, -0.8));
            vec3 e = vec3(cos(a), sin(a), 0.0), n = e * cos(b) * 0.8 + vec3(0.0, 0.0, 1.0) * sin(b), l = e * (Rr + clamp(cos(b) * 1.5, -1.0, 1.0) * h) + vec3(0.0, 0.0, clamp(sin(b) * 1.5, -1.0, 1.0) * w); l = spin(l, ax, w0); n = spin(n, ax, w0); vW = C + (F * l.x + U * l.y + R * l.z) * k * size; vB = vec4(normalize(F * n.x + U * n.y + R * n.z), 0.0); vA = vec4(q.y, clamp(sin(b) * 1.5, -1.0, 1.0), cos(b), 0.0); }
          else if (i < 5.5) { vec3 n = q.yzw; float r = 0.120 + 0.018 * sin(time * 9.0 + g * 1.7); vW = C + (F * n.x + U * n.y + R * n.z) * r * k * size; vB = vec4(F * n.x + U * n.y + R * n.z, 0.0); }
          else if (i < 6.5) { float x = q.y, a = q.z * 6.2832, e = 4.0 * x * (1.0 - x), L = floor(time * 16.0), y = (rnd(floor(x * 9.0 + 0.5) + g * 9.0, mod(L, 53.0)) - 0.5) * 0.20 * e, zz = (rnd(floor(x * 9.0 + 0.5) + g * 9.0, mod(L, 47.0) + 60.0) - 0.5) * 0.20 * e, r = (0.018 + 0.014 * rnd(g, mod(L, 31.0))) * step(3.4, lead) * step(0.5, k); vec3 n = U * cos(a) + R * sin(a); vW = C + (F * (x * DS) + U * y + R * zz + n * r) * size; vB = vec4(n, 0.0); }
          else { float j = i - 10.0, u = rnd(g, j + 30.0), a = time * (3.0 + u) + u * 20.0, r = 0.62 + 0.10 * u; vec3 at = C + (F * cos(a) * r * 0.9 + U * sin(a) * r + R * sin(a * 0.7 + u * 9.0) * 0.34) * k * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * 0.050 * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.72); float i = vF.x;
          if (i > 9.5) { vec2 p = abs(vA.xy); done(mix(hot, vec3(1.0), cut(p.x + p.y, 0.45)), aa(sqrt(p.x) + sqrt(p.y) - 0.95)); return; } float f = abs(dot(normalize(vB.xyz + 1e-6), V));
          if (i > 5.5) { done(mix(hot, vec3(1.0), cut(0.45, f)), 1.0); return; } if (i > 2.5) { done(mix(color, mix(hot, vec3(1.0), cut(0.72, f)), cut(0.40, f)), 1.0); return; }
          vec3 N = toward(vB.xyz), r = reflect(-V, N); float li = dot(N, SUN), y = r.y + 0.10 * sin(vA.x * 12.566);
          vec3 c = i < 0.5 ? mix(vec3(0.020, 0.022, 0.046), vec3(0.120, 0.130, 0.200), cut(-0.05, li)) : i < 1.5 ? mix(vec3(0.20, 0.075, 0.018), vec3(0.72, 0.36, 0.08), cut(-0.10, li)) : mix(vec3(0.19, 0.21, 0.32), vec3(0.62, 0.66, 0.78), cut(-0.05, li)); vec3 lt = i < 0.5 ? vec3(0.42, 0.46, 0.62) : i < 1.5 ? vec3(1.0, 0.76, 0.32) : vec3(0.96, 0.98, 1.0); c = mix(c, lt, cut(0.42, li)); c = mix(c, vec3(1.0), 0.85 * cut(abs(y - 0.55), 0.07));
          float outer = step(0.0, vA.z), g = abs(vA.y), seg = abs(fract(vA.x * (i < 0.5 ? 12.0 : 8.0)) - 0.5); c = mix(c, vec3(0.006, 0.006, 0.016), aa(g - 0.42)); c = mix(c, mix(color, hot, 0.55 + 0.45 * sin(time * 6.0 + vA.x * 25.0)), aa(g - 0.26) * step(0.07, seg)); c = mix(c, vec3(0.006, 0.006, 0.016), aa((seg - 0.030) * 0.6) * step(0.42, g)); done(c, 1.0); }`,
    },

    // ============ a swarm of little metal cubes: they come flying in behind your wheel, lock into a wall that ripples, and fall apart again at its end
    nano: {
      DS: 0.44, glow: 'color', ends: [3.4, 7],
      pile(low) { const o = piece(), box6 = (id, z, y, w) => { const n = o.v.length / 4; for (let k = 0; k < 8; k++) o.v.push(id * 8 + k, z, y, w); for (const [a, b, c, d] of [[0, 2, 4, 6], [1, 3, 5, 7], [0, 1, 2, 3], [4, 5, 6, 7], [2, 3, 6, 7]]) quad(o, n + a, n + b, n + c, n + d); }; let id = 0; if (low) for (const [z, y] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1], [0, 2.1]]) box6(id++, z, y, -1); else for (let sl = 0; sl < 2; sl++) for (const [z, y] of [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [-0.5, 2], [0.5, 2], [-0.5, 3], [0.5, 3], [0, 4]]) box6(id++, z, y, sl); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), id = floor(q.x / 8.0 + 0.01), c = q.x - id * 8.0; vec3 l = vec3(mod(c, 2.0) < 0.5 ? -1.0 : 1.0, mod(floor(c / 2.0), 2.0) < 0.5 ? -1.0 : 1.0, c < 3.5 ? -1.0 : 1.0);
          float fine = step(-0.5, q.w), sl = max(q.w, 0.0), cell = mix(0.36, 0.235, fine), tall = mix(0.42, 0.250, fine);          // (many small cubes on High, a few big ones on Low)
          float r1 = rnd(g * 2.0 + sl, id), r2 = rnd(g * 2.0 + sl, id + 40.0), r3 = rnd(g * 2.0 + sl, id + 80.0), s = (g + 0.25 + 0.5 * sl) * DS; spot(clamp(s, tail, head)); float lead = head - s, k = min(smoothstep(0.1, 0.9, lead) * smoothstep(0.0, 1.5, s - tail), room()) * ON * step(tail, s) * step(0.0, lead);
          float in_ = smoothstep(0.8 + 1.8 * r1, 2.4 + 2.2 * r1, lead), out_ = smoothstep(0.5 + 3.5 * r2, 2.5 + 4.5 * r2, s - tail), home = in_ * out_, w1 = sin(s * 0.85 - time * 3.2), w2 = sin(s * 2.1 + time * 2.3), swell = 0.5 + 0.5 * w1; vec3 h = vec3(0.0, (q.z + 0.5) * tall * (0.76 + 0.30 * swell) + 0.015, q.y * cell * (1.04 - 0.05 * q.z) + 0.045 * w2 * q.z * 0.5);
          float pulse = smoothstep(0.62, 0.98, sin(s * 1.3 - time * 5.0 + q.z * 0.9 + q.y * 0.7)), jit = step(0.72, r3) * pulse; h.z += sign(q.y + 0.001) * 0.07 * jit; h.y += 0.05 * pulse * step(3.5, q.z);
          vec3 far = vec3(-0.6 - 1.2 * r2 + 0.5 * sin(time * 3.0 + r1 * 20.0), 0.12 + 1.25 * r3 + 0.10 * sin(time * 4.0 + r2 * 20.0), (r1 - 0.5) * 1.15); far.y *= mix(0.15, 1.0, out_); vec3 at = mix(far, h, home); float a = (1.0 - home) * (r1 * 9.0 + time * (3.0 + 4.0 * r2)) + 0.10 * w2 * (r2 - 0.5), b = (1.0 - home) * (r3 * 9.0 + time * 3.0); l.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * l.xy; l.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * l.yz;
          float z = cell * 0.455 * mix(0.62, 1.0, home); vec3 z3 = mix(vec3(z), vec3(DS * (0.5 - 0.27 * fine) * 0.96, tall * 0.455, z), home); vW = P + (F * (at.x + l.x * z3.x) + U * (at.y + l.y * z3.y) + R * (at.z + l.z * z3.z)) * k * size;
          vA = vec4(mod(c, 2.0) < 0.5 ? -1.0 : 1.0, mod(floor(c / 2.0), 2.0) < 0.5 ? -1.0 : 1.0, c < 3.5 ? -1.0 : 1.0, home); vB = vec4(pulse, r3, s, 0.0); vF = vec4(id, g, r1, r2); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 N = flatN(), l = abs(vA.xyz), hot = mix(color, vec3(1.0), 0.72), V = normalize(cameraPosition - vW); float li = dot(N, SUN), m = max(l.x, max(l.y, l.z)), lo = min(l.x, min(l.y, l.z)), md = l.x + l.y + l.z - m - lo, e = 1.0 - md, tone = 0.8 + 0.5 * vF.z;
          vec3 c = mix(vec3(0.006, 0.006, 0.016), vec3(0.020, 0.022, 0.044) * tone, cut(-0.10, li)); c = mix(c, vec3(0.062, 0.068, 0.118) * tone, cut(0.30, li)); c = mix(c, vec3(0.260, 0.285, 0.410), cut(0.72, li)); float gl = fract((vW.x + vW.z) * 0.8 + vW.y * 0.9 - time * 0.25); c = mix(c, c * 1.7 + 0.02, aa(abs(gl - 0.5) - 0.05) * step(0.0, li));
          c = mix(c, mix(color * 0.55, vec3(0.62, 0.68, 0.85), step(0.55, li) * 0.7), cut(e, 0.10)); float lit = max(vB.x * step(0.30, vB.y), (1.0 - vA.w) * 0.9), ins = cut(0.24, e); c = mix(c, color, ins * cut(0.30, lit)); c = mix(c, hot, ins * cut(0.75, lit)); c = mix(c, color * 0.9, cut(e, 0.10) * cut(0.30, lit) * 0.8);
          done(c, 1.0); }`,
    },

    // ============ a dragon's treasure pours out behind you: heaps of gold coins, cut gems and crowns, and more coins jumping out of it all the time
    hoard: {
      DS: 1, glow: 'vec3(1.0, 0.62, 0.12)', ends: [2.8, 7],
      pile(low) {
        const o = piece(), M = low ? 6 : 8; sheet(o, 0, low ? 3 : 5, low ? [-1, -0.6, -0.2, 0.2, 0.6, 1] : [-1, -0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78, 1]);
        const coin = id => { const n = o.v.length / 4; for (const y of [0, 1]) for (let k = 0; k < M; k++) o.v.push(id, y, k / M, 0); for (let k = 0; k < M; k++) quad(o, n + k, n + (k + 1) % M, n + M + k, n + M + (k + 1) % M); for (const b of [0, M]) for (let k = 1; k < M - 1; k++) o.i.push(n + b, n + b + k, n + b + k + 1); };
        for (let k = 0; k < (low ? 4 : 12); k++) coin(10 + k); for (let k = 0; k < (low ? 1 : 4); k++) coin(40 + k);
        for (let k = 0; k < (low ? 1 : 3); k++) { const n = o.v.length / 4; for (let c = 0; c < 6; c++) o.v.push(60 + k, 0, c / 6, 0); for (let c = 0; c < 6; c++) o.v.push(60 + k, 1, c / 6, 0); o.v.push(60 + k, 2, 0, 0); for (let c = 0; c < 6; c++) { const e = (c + 1) % 6; quad(o, n + c, n + e, n + 6 + c, n + 6 + e); o.i.push(n + 6 + c, n + 6 + e, n + 12); } for (let c = 1; c < 5; c++) o.i.push(n, n + c, n + c + 1); }          // a cut gem: table, girdle, point
        { const n = o.v.length / 4, N = low ? 10 : 16; for (let k = 0; k <= N; k++) for (const y of [0, 1]) o.v.push(80, k / N, y, k % 2); for (let k = 0; k < N; k++) quad(o, n + k * 2, n + k * 2 + 1, n + k * 2 + 2, n + k * 2 + 3); } for (let k = 0; k < (low ? 1 : 3); k++) card(o, 90 + k); return o;
      },
      vs: `
        float heap(float s, float z){ float w = 0.5 + 0.5 * sin(s * 1.05 + 1.3 * sin(s * 0.37)), n = 0.5 + 0.5 * sin(s * 3.1 + z * 4.0) * cos(z * 5.0 - s * 1.7); return mix(0.50, 0.94, w) * pow(max(1.0 - z * z, 0.0), 0.72) + 0.07 * n * (1.0 - z * z); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), s = i < 0.5 ? clamp((g + q.y) * DS, tail, head) : (g + (i > 79.5 && i < 89.5 ? 0.5 : r1)) * DS; vF = vec4(i, g, 0.0, 0.0); vB = vec4(0.0); spot(clamp(s, tail, head));          // (looked up once for all: that is the dear part)
          if (i < 0.5) { float z = q.z; float k = grown(s); vec2 p = vec2(z * 0.40, heap(s, z)); vec3 dz = R * 0.40 * 0.06 + U * (heap(s, z + 0.06) - p.y), ds = T * 0.06 + U * (heap(s + 0.06, z) - p.y); vW = P + (R * p.x * (0.15 + 0.85 * k) * step(0.001, k) + U * p.y * k) * size; vB = vec4(normalize(cross(ds, dz) * -1.0), k); vA = vec4(s, z, p.y, 0.0); }
          else {
            float r2 = rnd(g, i + 100.0), r3 = rnd(g, i + 200.0), lead = head - s, k = grown(clamp(s, tail, head)) * step(tail, s) * step(0.2, lead); vF.zw = vec2(r2, r3);
            if (i < 39.5) { float z = (r2 * 2.0 - 1.0) * 0.93, y = heap(s, z); vec3 n0 = normalize(U * 0.5 + R * z * 0.9 + (F * (r3 - 0.5) + R * (fract(r1 * 7.0) - 0.5)) * 1.3), e1 = normalize(cross(n0, F + R * 0.3)), e2 = cross(n0, e1); float a = q.z * 6.2832, rad = 0.096; vec3 l = e1 * cos(a) * rad + e2 * sin(a) * rad + n0 * (q.y * 0.026 + 0.004); vW = P + (R * z * 0.40 * (0.15 + 0.85 * k) + U * y * k + l * smoothstep(0.0, 0.5, k)) * size; vA = vec4(q.y, cos(a), sin(a), 1.0); vB = vec4(n0, 0.0); }
            else if (i < 59.5) { float L = time * (0.85 + 0.35 * r2) + r3 * 9.0, f = fract(L), r4 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 40.0), a = q.z * 6.2832, sp = time * (9.0 + 5.0 * r4) + r2 * 20.0, top = heap(s, 0.0); vec3 n0 = normalize(U * cos(sp) + F * sin(sp) + R * 0.35 * sin(r4 * 9.0)), e1 = normalize(cross(n0, R + 1e-3)), e2 = cross(n0, e1); vec3 at = R * (r4 - 0.5) * 0.85 * f + T * (r3 - 0.5) * 0.7 * f + U * (top - 0.05 + (2.0 + 1.0 * r4) * f * (1.0 - f) - 0.25 * f * f); vW = P + (at + (e1 * cos(a) + e2 * sin(a)) * 0.092 + n0 * (q.y - 0.5) * 0.026) * k * size * step(1.0, lead); vA = vec4(q.y, cos(a), sin(a), 1.0); vB = vec4(n0, 0.0); }          // coins in the air
            else if (i < 79.5) { float z = (r2 * 2.0 - 1.0) * 0.70, y = heap(s, z), a = q.z * 6.2832 + r3 * 6.0, sz = mix(0.085, 0.145, r3), tw = 0.9 * (r1 - 0.5); vec3 up = normalize(U + R * z * 0.9 + F * tw), e1 = normalize(cross(up, F)), e2 = cross(up, e1); float rr = q.y < 0.5 ? 0.60 : q.y < 1.5 ? 1.0 : 0.0, hh = q.y < 0.5 ? 0.85 : q.y < 1.5 ? 0.45 : -0.55; vW = P + (R * z * 0.40 * (0.15 + 0.85 * k) + U * (y + 0.02) * k + ((e1 * cos(a) + e2 * sin(a)) * rr + up * hh) * sz * smoothstep(0.0, 0.5, k)) * size; vA = vec4(q.y, q.z, 0.0, 0.0); }
            else if (i < 89.5) { float on = step(mod(g, 4.0), 0.5), a = q.y * 6.2832; k *= step(0.5, lead) * on; vec3 up = normalize(U + R * 0.30 * (r2 - 0.5) + F * 0.4 * (r3 - 0.5)), e1 = normalize(cross(up, F)), e2 = cross(up, e1); float rr = mix(0.140, 0.180, q.z), hh = q.z * (q.w > 0.5 ? 0.115 : 0.225); vW = P + (U * (heap(s, 0.0) - 0.02) * k + ((e1 * cos(a) + e2 * sin(a)) * rr + up * hh) * k) * size; vA = vec4(q.y, q.z, q.w, 0.0); vB = vec4(e1 * cos(a) + e2 * sin(a), 0.0); }          // a crown
            else { float f = fract(time * 0.8 + r3 * 9.0), z = (r2 * 2.0 - 1.0) * 0.8; vec3 at = P + (R * z * 0.42 + U * (heap(s, z) + 0.05)) * k * size, V = normalize(cameraPosition - at), sx = side3(at), sy = normalize(cross(V, sx)); at += V * 0.10; vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * 0.105 * sin(3.14159 * f) * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); } }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 gold(float li, float sh){ vec3 c = mix(vec3(0.200, 0.045, 0.005), vec3(0.56, 0.185, 0.012), cut(-0.12, li)); c = mix(c, vec3(0.98, 0.44, 0.025), cut(0.22, li)); c = mix(c, vec3(1.0, 0.68, 0.10), cut(0.62, li)); return mix(c, vec3(1.0, 0.95, 0.62), cut(0.93, max(li, sh))); }
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW); if (i > 89.5) { vec2 p = abs(vA.xy); done(vec3(1.0, 0.98, 0.86), aa(sqrt(p.x) + sqrt(p.y) - 0.95)); return; }
          if (i < 0.5) {                                             // the heap itself: coins lying over each other like scales
            vec2 u = vec2(vA.x * 7.0, vA.y * 4.4), b = vec2(0.0); float best = -1.0, dd = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = floor(u) + vec2(float(x), float(y)), o = vec2(rnd(c.x, c.y + 7.0), 0.0), p = u - c - 0.5 - (vec2(o.x, fract(o.x * 57.31)) - 0.5) * 0.8; float d = length(p * vec2(1.0, 0.8 + 0.5 * o.x)), h = fract(o.x * 113.7); if (d < 0.74 && h > best) { best = h; dd = d / 0.74; b = p; } }
            vec3 N = toward(vB.xyz); float li = dot(N, SUN) + (best < 0.0 ? -0.5 : 0.80 * (best - 0.62)) + 0.18 * dot(b, vec2(-0.7, 0.7)); vec3 c = gold(li, 0.0); c = mix(c, vec3(0.13, 0.034, 0.006), cut(0.90, dd)); c = mix(c, c * 0.72, aa(abs(dd - 0.68) - 0.05)); c = mix(c, vec3(0.09, 0.024, 0.006), smoothstep(0.30, 0.0, vA.z) * 0.6); done(c, 1.0); return; }
          vec3 N = flatN(), H = normalize(V + SUN); float li = dot(N, SUN), sp = pow(max(dot(N, H), 0.0), 24.0);
          if (i < 59.5) { float r = length(vA.yz), flat_ = step(0.75, abs(dot(N, normalize(vB.xyz)))); vec3 c = gold(li, sp); vec2 p = vA.yz; float star = abs(p.x) + abs(p.y) - 0.42; c = mix(c, gold(li - 0.42, 0.0), flat_ * max(aa((abs(r - 0.74) - 0.05) * 0.1), aa(star * 0.1))); done(c, 1.0); return; }
          if (i < 79.5) { float h = vF.z; vec3 A = h < 0.33 ? vec3(0.95, 0.02, 0.10) : h < 0.66 ? vec3(0.02, 0.62, 0.24) : vec3(0.05, 0.22, 1.0); A = mix(A, color, step(0.5, vF.w) * 0.85); vec3 c = mix(A * 0.22, A * 0.75, cut(-0.15, li)); c = mix(c, mix(A, vec3(1.0), 0.30), cut(0.25, li)); c = mix(c, mix(A, vec3(1.0), 0.80), cut(0.62, li)); c = mix(c, vec3(1.0), cut(0.5, sp)); if (vA.x < 0.02) c = mix(c, vec3(1.0), 0.5); done(c, 1.0); return; }
          float li2 = dot(toward(vB.xyz), SUN); vec3 c = gold(li2 + 0.10 * sin(vA.x * 60.0), 0.0); c = mix(c, vec3(0.13, 0.034, 0.006), aa(abs(vA.y - 0.26) - 0.03)); vec2 j = vec2(fract(vA.x * 8.0) - 0.5, (vA.y - 0.13) * 1.6); c = mix(c, vec3(0.95, 0.04, 0.12), aa(length(j) - 0.14)); c = mix(c, vec3(1.0, 0.98, 0.8), cut(0.93, vA.y)); done(c, 1.0); }`,
    },

    // ============ a shield wall: painted round shields slam down on both sides of the line, overlapping, a roof of shields on top, and spears between them
    phalanx: {
      DS: 0.68, glow: 'color', ends: [2.6, 6],
      pile(low) {
        const o = piece(), n = low ? 9 : 16, rows = low ? [0, 2, 5, 6, 7] : [0, 2, 3, 5, 6, 7]; for (const id of low ? [0, 1] : [0, 1, 2]) sheet(o, id, rows.length - 1, Array.from({ length: n + 1 }, (_, c) => c / n)); const N = n + 1; for (let k = 0; k < o.v.length; k += 4) o.v[k + 1] = rows[Math.floor(k / 4 / N) % rows.length];
        for (const id of low ? [10] : [10, 11]) { const a = o.v.length / 4, m = 4, R = [0, 1, 3, 4, 5], M = R.length - 1; for (const r of R) for (let k = 0; k < m; k++) { const t = k / m * Math.PI * 2; o.v.push(id, r, Math.cos(t), Math.sin(t)); } for (let r = 0; r < M; r++) for (let k = 0; k < m; k++) { const e = (k + 1) % m; quad(o, a + r * m + k, a + r * m + e, a + (r + 1) * m + k, a + (r + 1) * m + e); } }
        if (!low) sheet(o, 20, 5, [-1, 1]); return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, side = i < 9.5 ? i : 0.0, r1 = rnd(g, 1.0 + i), r2 = rnd(g, 11.0 + i), r3 = rnd(g, 21.0 + i), s = (g + (i < 0.5 ? 0.25 : i < 1.5 ? 0.75 : i < 2.5 ? 0.50 : i < 10.5 ? 0.02 : i < 15.0 ? 0.50 : 0.02)) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2); vB = vec4(0.0);
          float lead = head - s, k = min(smoothstep(0.5, 1.0, lead) * smoothstep(0.0, ends.y * 0.6, s - tail), room()) * ON * step(tail, s) * step(0.0, lead), t = clamp((lead - 0.8) / 1.4, 0.0, 1.0), hit = max(lead - 2.2, 0.0), shake = exp(-hit * 1.6) * sin(hit * 9.0) * step(2.2, lead);
          float x = fract((lead + time * 8.0) / 14.0) * 14.0, wave = smoothstep(0.0, 0.8, x) * exp(-max(x - 0.8, 0.0) * 1.1);          // a jolt that runs along the wall: shields forward, spears up
          if (i < 9.5) {
            float sd = side < 0.5 ? 1.0 : -1.0; bool roof = side > 1.5; vec3 O = R * sd, N = normalize(O + U * (0.13 - 0.30 * wave + 0.10 * shake) + F * 0.16), C = P + (O * (0.225 + 0.055 * wave) + U * (0.600 + (1.0 - t) * (1.0 - t) * 0.75 + 0.03 * shake + 0.02 * wave)) * size;
            if (roof) { N = normalize(U - F * 0.26 + R * (r3 - 0.5) * 0.34); C = P + (R * (r3 - 0.5) * 0.10 + U * (0.985 + (1.0 - t) * 0.60 + 0.05 * wave + 0.03 * shake)) * size; } vec3 E1 = normalize(cross(roof ? F : U, N)), E2 = cross(N, E1);
            float rr = q.y < 0.5 ? 0.0 : q.y < 1.5 ? 0.115 : q.y < 2.5 ? 0.185 : q.y < 3.5 ? 0.215 : q.y < 4.5 ? 0.60 : q.y < 5.5 ? 0.905 : q.y < 6.5 ? 0.925 : 1.0, dp = q.y < 0.5 ? 0.120 : q.y < 1.5 ? 0.095 : q.y < 2.5 ? 0.040 : q.y < 3.5 ? 0.034 : q.y < 4.5 ? 0.024 : q.y < 5.5 ? 0.0 : q.y < 6.5 ? 0.020 : -0.012, a = q.z * 6.2832, ca = cos(a), sa = sin(a), sl = q.y < 0.5 ? 0.0 : q.y < 1.5 ? 0.6 : q.y < 2.5 ? 1.4 : 0.06; if (q.y > 6.5) sl = 0.9;
            vW = C + ((E1 * ca + E2 * sa) * rr * (roof ? 0.375 : 0.455) * mix(0.35, 1.0, t) + N * dp * 1.0) * k * size; vB = vec4(normalize(N + (E1 * ca + E2 * sa) * sl), wave); vA = vec4(ca * rr, sa * rr, q.y, rr); }
          else {
            float n = i < 15.0 ? i - 10.0 : 0.0, ra = rnd(g, 51.0 + n), rb = rnd(g, 61.0 + n), up = pow(t, 2.0) * (1.08 + 0.10 * ra) + 0.10 * wave; vec3 D = normalize(U + F * (ra - 0.5) * 0.34 + R * (rb - 0.5) * 0.36), E1 = normalize(cross(D, F)), E2 = cross(E1, D), B = R * (rb - 0.5) * 0.12;
            if (i < 15.0) { float y = q.y < 0.5 ? 0.05 : q.y < 1.5 ? up : q.y < 2.5 ? up + 0.012 : q.y < 3.5 ? up + 0.070 : q.y < 4.5 ? up + 0.110 : up + 0.255, w = q.y < 0.5 ? 0.017 : q.y < 1.5 ? 0.017 : q.y < 2.5 ? 0.030 : q.y < 3.5 ? 0.024 : q.y < 4.5 ? 0.062 : 0.0, fl = q.y > 3.2 ? 0.30 : 1.0; vW = P + (B + D * y + (E1 * q.z * fl + E2 * q.w) * w) * k * size; vA = vec4(q.y, q.w, y, wave); vB = vec4(E1 * q.z + E2 * q.w, wave); }
            else { float on = step(mod(g, 3.0), 0.5), y = up - 0.055 - 0.075 * q.z * (1.0 - 0.55 * q.y), wv = time * 9.0 - q.y * 5.0 + g; vW = P + (B + D * y - F * q.y * 0.42 + R * 0.055 * q.y * sin(wv) + U * 0.030 * q.y * cos(wv * 0.8)) * k * on * size; vA = vec4(q.y, q.z, sin(wv), 0.0); } }          // a pennant in your colour
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        float px; float ab(float d){ return clamp(0.5 - d / px, 0.0, 1.0); }          // (the size of a pixel, measured once: angles jump at the back)
        void main(){
          px = max(length(vec2(length(dFdx(vA.xy)), length(dFdy(vA.xy)))) * 0.8, 1e-5); float i = vF.x; vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.72);
          if (i > 19.5) { vec3 c = mix(color * 0.62, color, cut(-0.2, vA.z)); c = mix(c, mix(color, vec3(1.0), 0.85), aa(abs(abs(vA.y) - 0.62) - 0.12)); float cutout = vA.x - 0.80 - 0.20 * abs(vA.y); done(c, aa(cutout * 0.4)); return; }
          vec3 N = toward(vB.xyz); float li = dot(N, SUN), sp = pow(max(dot(N, normalize(V + SUN)), 0.0), 26.0); vec3 iron = mix(vec3(0.030, 0.032, 0.055), vec3(0.155, 0.165, 0.225), cut(-0.05, li)); iron = mix(iron, vec3(0.42, 0.45, 0.55), cut(0.42, li)); iron = mix(iron, vec3(0.92, 0.95, 1.0), cut(0.80, max(li, sp))); vec3 wood = mix(vec3(0.060, 0.022, 0.012), vec3(0.200, 0.085, 0.036), cut(0.05, li)), c;
          if (i > 9.5) { c = wood * 1.5; if (vA.x > 1.02) c = mix(iron, mix(color, vec3(1.0), 0.5), 0.0); if (vA.x > 3.0) { c = iron * 1.15 + 0.03; c = mix(c, hot, cut(abs(vA.y), 0.17) * clamp(0.55 + vA.w, 0.0, 1.0)); } done(c, 1.0); return; }
          float r = vA.w, row = vA.z, wave = vB.w; vec3 gold = mix(vec3(0.36, 0.115, 0.010), vec3(0.95, 0.52, 0.06), cut(0.12, li)); gold = mix(gold, vec3(1.0, 0.88, 0.45), cut(0.72, max(li, sp))); vec3 ink = vec3(0.020, 0.010, 0.018);
          float lit = mix(0.42, 1.0, cut(0.02, li)); if (row > 6.0 || row > 5.02) { float a = atan(vA.y, vA.x); c = iron; vec2 t = vec2((fract(a * 12.0 / 6.2832) - 0.5) * 0.52, r - 0.962); c = mix(c, ink, ab(length(t) - 0.030)); c = mix(c, vec3(0.80, 0.84, 0.94), ab(length(t - vec2(-0.004, 0.005)) - 0.019)); done(c, 1.0); return; }
          if (r < 0.215) { c = iron; c = mix(c, ink, aa(abs(r - 0.185) - 0.012)); c = mix(c, hot, cut(r, 0.040) * clamp(0.5 + wave, 0.0, 1.0)); done(c, 1.0); return; }
          float q0 = vF.w * 6.2832; vec2 p = rot(q0) * vA.xy; float a = atan(p.y, p.x) / 6.2832 + 0.5, kind = floor(vF.z * 4.0), m; vec3 A = mix(color, vec3(dot(color, vec3(0.33))), 0.10) * 0.88, B = vec3(0.93, 0.86, 0.70);
          if (kind < 0.5) m = ab(p.x * p.y / max(r, 0.05)); else if (kind < 1.5) m = ab((abs(fract(a * 6.0 + r * 1.1) - 0.5) - 0.25) * r); else if (kind < 2.5) { m = ab((abs(fract(a * 8.0) - 0.5) * 2.0 - (0.98 - r) * 1.25) * 0.35 * r); B = vec3(0.055, 0.045, 0.085); } else { m = aa(abs(p.x) - 0.17); m = max(m, aa(abs(abs(p.x) - 0.50) - 0.07)); B = vec3(0.060, 0.048, 0.090); }
          c = mix(B, A, m) * lit; vec2 pl = vA.xy; c *= 1.0 - 0.55 * aa(abs(fract(pl.x * 3.3 + 0.5) - 0.5) * 0.30 - 0.006); c *= 0.94 + 0.10 * step(0.5, fract(pl.x * 1.65 + 0.25));          // planks
          c = mix(c, ink, aa(abs(r - 0.255) - 0.018)); c = mix(c, gold, aa(abs(r - 0.755) - 0.030)); c = mix(c, ink, aa(abs(abs(r - 0.755) - 0.034) - 0.007)); { float b = fract(a * 24.0) - 0.5; c = mix(c, mix(ink, hot, clamp(wave * 1.4, 0.0, 1.0)), aa(abs(r - 0.755) - 0.014) * step(abs(b), 0.27)); }          // a golden band with runes that light up
          c = mix(c, c * 0.45, smoothstep(0.80, 0.905, r) * 0.6); done(c, 1.0); }`,
    },

    // ============ real fire: not a shape with a picture of flames on it, but a burning space. The card looks into it step by step and adds up what glows there
    firestorm: {
      DS: 1, soft: true, glow: 'vec3(1.0, 0.34, 0.05)', ends: [2.2, 7],
      pile(low) { const o = piece(), n = o.v.length / 4, R = 2, C = [[-1, 0], [-1, 1], [1, 1], [1, 0]]; for (let r = 0; r <= R; r++) for (const [z, y] of C) o.v.push(0, r / R, z, y); for (let r = 0; r < R; r++) for (let c = 0; c < 3; c++) quad(o, n + r * 4 + c, n + r * 4 + c + 1, n + r * 4 + c + 4, n + r * 4 + c + 5); for (let k = 0; k < (low ? 3 : 9); k++) card(o, 10 + k); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 100.0), s = i < 0.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2); vB = vec4(T, 0.0); float k = grown(clamp(s, tail, head)) * step(tail, s);
          if (i < 0.5) { float up = min(k * 1.15, 1.0); vec3 l = R * q.z * 0.44 * (0.25 + 0.75 * up) * step(0.001, k) + U * q.w * 1.48 * up; vW = P + l * size; vA = vec4(s, q.w * 1.48, q.z * 0.44, up); }          // the space it burns in (its height is measured as if it were full-grown everywhere)
          else { float L = time * (0.55 + 0.5 * r2) + r1 * 9.0, f = fract(L), r4 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 40.0), r5 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 80.0); vec3 at = P + (R * ((r4 - 0.5) * 0.5 + 0.12 * sin(f * 9.0 + r5 * 20.0)) + F * ((r5 - 0.5) * 0.4 - 0.45 * f * f) + U * (0.35 + 1.25 * f * (0.6 + 0.5 * r4))) * k * size, v = normalize(vec3(-F * 0.6 + U * 1.4 + R * cos(f * 9.0 + r5 * 20.0) * 0.8)), c = normalize(cameraPosition - at), sx = normalize(cross(v, c)); vW = at + (sx * q.y * 0.45 + v * (q.z * 2.0 - 1.0)) * mix(0.016, 0.036, r2) * (1.0 - f) * step(1.0, head - s) * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, f, 0.0); }          // sparks
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
      #ifdef WEAK
        const int STEPS = 9; const float TURB = 4.0;
      #else
        const int STEPS = 24; const float TURB = 9.0;
      #endif
        vec3 heat(float h){                                          // the colours of fire, from soot to white-hot
        #if SIDE > 0
          return mix(color * h * 1.5, vec3(1.0), smoothstep(0.65, 1.15, h) * 0.8);
        #else
          vec3 c = mix(vec3(0.16, 0.008, 0.001), vec3(0.86, 0.075, 0.004), smoothstep(0.04, 0.34, h)); c = mix(c, vec3(1.0, 0.215, 0.008), smoothstep(0.30, 0.60, h)); c = mix(c, vec3(1.0, 0.50, 0.045), smoothstep(0.60, 0.86, h)); return mix(c, vec3(1.0, 0.86, 0.42), smoothstep(0.90, 1.16, h));
        #endif
        }
        float fan(float s, float z, float h, float row, out float q){          // a row of tongues: how dense it is here, q: how far up its tongue (0..1)
          float tongue = pow(0.5 + 0.5 * sin(s * (5.7 - row) + 1.9 * sin(s * 1.63 + time * 0.7 + row * 2.0) + 0.6 * sin(time * 1.9 + row * 3.0)), 1.5), top = 0.46 + 0.92 * tongue + 0.08 * sin(s * 9.7 - time * 4.0); q = h / top;
          return smoothstep(1.0, 0.20, abs(z) / (0.215 * sqrt(max(1.0 - q, 0.0)) + 0.030)) * smoothstep(1.0, 0.80, q); }
        void main(){
          if (vF.x > 0.5) { float d = length(vA.xy); if (d > 1.0) discard; float a = smoothstep(1.0, 0.2, d); glow(mix(heat(0.55), heat(1.1), smoothstep(0.6, 0.1, d)) * a * 1.3, a * 0.6); return; }
          if (!gl_FrontFacing) discard; float up = vA.w; if (up < 0.02) discard;
          vec3 t = normalize(vB.xyz), r = normalize(vec3(-t.z, 0.0, t.x)), u = cross(r, t), v = normalize(vW - cameraPosition), d = vec3(dot(v, t), dot(v, u) / max(up, 0.25), dot(v, r)), p = vec3(vA.x, vA.y, vA.z);
          float far = min(d.z > 0.0 ? (0.44 - p.z) / d.z : d.z < 0.0 ? (-0.44 - p.z) / d.z : 9.0, d.y > 0.0 ? (1.48 - p.y) / d.y : d.y < 0.0 ? -p.y / d.y : 9.0); far = clamp(far, 0.0, 1.9); int steps = int(mix(float(STEPS), 7.0, smoothstep(9.0, 42.0, length(vW - cameraPosition)))); float dt = far / float(steps), x = dt * (0.15 + 0.7 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))), tr = 1.0; vec3 sum = vec3(0.0);
          for (int n = 0; n < STEPS; n++) { if (n >= steps) break;          // (fewer steps far away)
            vec3 c = p + d * x; x += dt; float y = c.y; vec3 w = vec3(c.x * 3.1 + 0.5 * y, y * 2.0 - time * 4.6, c.z * 3.4 + 0.5 * time), w0 = w;
            for (float f = 1.0; f < TURB; f *= 1.6) w += 0.60 * sin(w.yzx * f + vec3(0.0, time * 1.2, f * 2.1)) / f;                                    // the air whirls: big curls with smaller and smaller ones in them
            vec3 m = (w - w0) * vec3(0.24, 0.30, 0.22) * (0.12 + 1.0 * smoothstep(0.0, 1.0, y)); float s = c.x + m.x + 0.34 * y * y, z = c.z + m.z, h = max(y + m.y, 0.0);
            float thread = 0.5 + 0.5 * sin(w.x * 2.1 + w.z * 1.7 + 1.4 * sin(w.y * 1.4)), q, den = fan(s, z - 0.105, h, 0.0, q), q2, den2 = fan(s + 0.61, z + 0.105, h, 1.0, q2); if (den2 > den) { den = den2; q = q2; } den *= mix(0.30, 1.0, thread * thread);          // two rows of tongues, one behind the other
            if (den > 0.004) { float ht = den * (1.32 - 0.90 * q) + 0.13 * (1.0 - q), a = 1.0 - exp(-den * dt * mix(18.0, 10.0, q)); sum += tr * a * heat(ht) * 1.12; tr *= 1.0 - a; if (tr < 0.03) break; }
          }
          float cov = 1.0 - tr; if (cov < 0.006) discard; cov *= smoothstep(0.0, 0.30, up); glow(sum * smoothstep(0.0, 0.30, up), cov); }`,
    },

    // ============ everything freezes behind you: a burst of huge ice crystals shoots out of the ground, light breaks inside them, snow whirls around
    zero: {
      DS: 0.80, glow: 'vec3(0.35, 0.80, 1.0)', ends: [2.4, 6],
      pile(low) {                                                  // a crystal: six sides and a slanted point. y: 0 foot, 1 shoulder, 2 tip; z: which side
        const o = piece(), ice = id => { const n = o.v.length / 4; for (const r of [0, 1]) for (let k = 0; k <= 6; k++) o.v.push(id, r, k, 0); for (let k = 0; k < 6; k++) o.v.push(id, 2, k + 0.5, 0); for (let k = 0; k < 6; k++) { quad(o, n + k, n + k + 1, n + 7 + k, n + 8 + k); o.i.push(n + 7 + k, n + 8 + k, n + 14 + k); } };
        sheet(o, 0, low ? 2 : 4, low ? [-1, -0.5, 0, 0.5, 1] : [-1, -0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1]); for (let k = 0; k < (low ? 3 : 4); k++) ice(10 + k); for (let k = 0; k < (low ? 3 : 10); k++) ice(20 + k); for (let k = 0; k < (low ? 1 : 5); k++) card(o, 50 + k); return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, big = step(i, 19.5), j = i - (big > 0.5 ? 10.0 : 20.0), r1 = rnd(g, i), r2 = rnd(g, i + 100.0), r3 = rnd(g, i + 200.0), s = i < 0.5 ? clamp((g + q.y) * DS, tail, head) : i < 49.5 ? (g + (j + 0.2 + 0.6 * r1) / (big > 0.5 ? 4.0 : 10.0)) * DS : (g + r1) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2); vB = vec4(0.0); float lead = head - s;
          if (i < 0.5) { float z = q.z, k = grown(s), m = 1.0 - z * z; vW = P + (R * z * 0.40 * (0.2 + 0.8 * k) * step(0.001, k) + U * (0.05 + 0.13 * rnd(floor(s * 5.0 + 0.5), z * 9.0)) * m * k) * size; vA = vec4(s, z, 0.0, k); }
          else if (i < 49.5) {
            float t = clamp((lead - 0.45 - 0.7 * r3) / 0.95, 0.0, 1.0), pop = 1.0 + 2.8 * pow(t - 1.0, 3.0) + 1.8 * pow(t - 1.0, 2.0), k = min(pop * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s) * step(0.0, lead), sd = mod(j, 2.0) < 0.5 ? 1.0 : -1.0;
            float H = big > 0.5 ? mix(0.88, 1.40, r2) : mix(0.26, 0.66, r2 * r2), rad = big > 0.5 ? mix(0.095, 0.150, r3) : mix(0.042, 0.078, r3), out_ = big > 0.5 ? mix(0.02, 0.30, r1) : mix(0.35, 0.95, r1), z0 = big > 0.5 ? mix(0.02, 0.13, r3) : mix(0.10, 0.26, r3), a = (q.z + 6.0 * r1) * 1.0472, a0 = r2 * 40.0;
            vec3 D = normalize(U + R * sd * out_ + F * (0.10 + 0.55 * (r2 - 0.35))), e1 = normalize(cross(D, F)), e2 = cross(e1, D), rr = e1 * cos(a) + e2 * sin(a); float y = q.y < 0.5 ? -0.05 : q.y < 1.5 ? 0.70 + 0.13 * cos(a - a0) : 1.0, w = q.y < 0.5 ? 0.70 : q.y < 1.5 ? 1.0 : 0.0; if (q.y > 1.5) rr = vec3(0.0);
            vec3 l = D * y * H * k + rr * rad * w * smoothstep(0.0, 0.5, k) + (q.y > 1.5 ? (e1 * cos(a0) + e2 * sin(a0)) * rad * 0.42 * k : vec3(0.0)); float fl = dot(l, U); l -= U * min(fl - 0.01, 0.0); vW = P + (R * sd * z0 + l) * size; vA = vec4(q.z, max(y, 0.0), rad, H); vB = vec4(q.y, big, s, j); }
          else { float L = time * (0.45 + 0.3 * r2) + r3 * 9.0, f = fract(L), r4 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 40.0), k = grown(clamp(s, tail, head)) * step(tail, s) * step(1.4, lead), an = f * 5.0 + r4 * 20.0; vec3 at = P + (R * cos(an) * mix(0.16, 0.36, r4) + F * sin(an) * 0.30 + U * (0.12 + 1.24 * f)) * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); float tw = time * 1.6 + r4 * 9.0; vec2 c = vec2(q.y, q.z * 2.0 - 1.0); vW = at + (sx * c.x + sy * c.y) * mix(0.040, 0.078, r2) * sin(3.14159 * f) * k * size; vA = vec4(vec2(c.x * cos(tw) - c.y * sin(tw), c.x * sin(tw) + c.y * cos(tw)), r4, 0.0); }          // snowflakes
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW);
          if (i > 49.5) { vec2 p = vA.xy; float r = length(p), a = atan(p.y, p.x), sx = 1.0472, b = abs(mod(a + 0.5 * sx + 6.2832, sx) - 0.5 * sx); vec2 u = vec2(cos(b), sin(b)) * r; float d = max(u.y - 0.085, u.x - 0.92); vec2 m = u - vec2(0.52, 0.0); d = min(d, max(abs(m.y - m.x * 1.2) - 0.10, abs(u.x - 0.66) - 0.17)); done(mix(vec3(0.25, 0.70, 1.0), vec3(1.0), cut(d, -0.02)), aa((d - 0.03) * 0.8)); return; }
          vec3 N = flatN(); float li = dot(N, SUN); vec3 deep = mix(vec3(0.006, 0.045, 0.250), color * 0.22, 0.30), mid = vec3(0.020, 0.250, 0.780), lite = vec3(0.260, 0.740, 1.0), snow = vec3(0.90, 0.975, 1.0), c;
          if (i < 0.5) { float z = abs(vA.y), n = n2(vec2(vA.x * 5.0, vA.y * 5.0)); c = mix(mid, lite, cut(0.05, li)); c = mix(c, snow, cut(0.42, li + 0.4 * (n - 0.5))); float cr = abs(n2(vec2(vA.x * 2.2, vA.y * 2.4)) - 0.5); c = mix(c, mix(color, vec3(1.0), 0.25), cut(cr, 0.030)); done(c, 1.0); return; }
          float f = fract(vA.x), y = vA.y, rad = vA.z, H = vA.w, e = min(f, 1.0 - f) * rad * 1.05, id = floor(vA.x) + vB.w * 7.0 + vF.y, tip = step(1.001, vB.x), ref = fract(dot(reflect(-V, N), vec3(1.9, 1.3, 2.3)) + id * 0.381);
          c = mix(deep, mid, cut(-0.22, li)); c = mix(c, lite, cut(0.24, li)); c = mix(c, snow, cut(0.70, li));
          { float u = f * rad * 6.0 + y * H * 1.7 + ref * 0.9, b = abs(fract(u) - 0.5); c = mix(c, mix(c, lite, 0.60), cut(b, 0.13)); c = mix(c, mix(c, vec3(1.0), 0.75), aa((b - 0.028) * 0.5)); c = mix(c, deep, cut(0.41, b) * 0.35); }          // light that breaks inside
          float heart = smoothstep(0.62, 0.02, y); c = mix(c, mix(color, vec3(0.45, 0.85, 1.0), 0.35), heart * 0.62); c = mix(c, vec3(1.0), smoothstep(0.16, 0.0, y) * 0.55);
          c = mix(c, vec3(1.0), aa(e - 0.0055 - 0.004 * step(0.5, vB.y))); if (vB.x > 0.86) c = mix(c, vec3(1.0), aa((abs(vB.x - 1.0) - 0.022) * rad * 2.0));                                              // bright edges
          c = mix(c, snow, cut(0.62, N.y) * tip); float run = fract((vB.z - time * 7.0) / 7.0 + y * 0.12); c = mix(c, vec3(1.0), cut(abs(run - 0.5), 0.020 + 0.012 * f) * 0.9);          // a flash that runs through all of them
          done(c, 1.0); }`,
    },

    // ============ giant bolts of lightning crash down from the sky behind you, stick in the ground, and electricity jumps from one to the next
    strike: {
      DS: 0.74, glow: 'color', ends: [2.4, 6],
      pile(low) {                                                  // a bolt: three pieces with a ridge down the middle. y z: where on the bolt, w: 1 -1 the ridge in front and behind, 0 the edge
        const o = piece(), SEG = [[0.05, 0.31, 1.34, 0.13, -0.18, 0.82], [-0.05, 0.27, 0.82, 0.09, -0.15, 0.37], [-0.05, 0.20, 0.37, -0.12, -0.12, -0.06]];
        const bolt = id => { for (const [xl, xr, yt, xr2, xl2, yb] of SEG) { const n = o.v.length / 4; for (const [l, r, y] of [[xl, xr, yt], [xl2, xr2, yb]]) o.v.push(id, l, y, 0, id, r, y, 0, id, (l + r) / 2, y, l === r ? 0 : 1, id, (l + r) / 2, y, l === r ? 0 : -1); for (const [a, b] of [[0, 2], [2, 1], [1, 3], [3, 0]]) quad(o, n + a, n + b, n + a + 4, n + b + 4); quad(o, n, n + 2, n + 3, n + 1); quad(o, n + 4, n + 6, n + 7, n + 5); } };
        bolt(0); for (let k = 0; k < (low ? 1 : 2); k++) bolt(1 + k); for (let k = 0; k < (low ? 2 : 5); k++) sheet(o, 20 + k, low ? 4 : 8, [-1, 1]); sheet(o, 30, low ? 3 : 6, [-1, 1]); for (let k = 0; k < (low ? 1 : 4); k++) card(o, 40 + k); return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, small = step(0.5, i) * step(i, 9.5), r1 = rnd(g, i), r2 = rnd(g, i + 100.0), r3 = rnd(g, i + 200.0), arc = step(19.5, i) * step(i, 29.5), b = i - 20.0, tick = mod(floor(time * 11.0 + rnd(g, i + 300.0) * 9.0), 211.0), s = i < 0.5 ? (g + 0.5) * DS : i < 9.5 ? (g + r1) * DS : arc > 0.5 ? (g + 0.5 + q.y) * DS : i < 35.0 ? clamp((g + q.y) * DS, tail, head) : (g + (i - 40.0 < 0.5 ? 0.5 : r1)) * DS;
          spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2); vB = vec4(0.0); float lead = head - s, k = min(smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s) * step(0.0, lead), fl = pow(max(sin(time * (1.7 + r2) + r1 * 40.0), 0.0), 24.0);          // fl: now and then a bolt lights up white
          if (i < 9.5) {
            float t = clamp((lead - 0.5 - 0.8 * r3 * small) / 0.85, 0.0, 1.0), hit = max(lead - 1.35, 0.0), shake = exp(-hit * 1.3) * sin(hit * 14.0) * step(1.35, lead), sz = small > 0.5 ? mix(0.20, 0.38, r2) : mix(0.90, 1.03, r2), alt = mod(g, 2.0) < 0.5 ? 1.0 : -1.0, yaw = small > 0.5 ? r3 * 6.2832 : alt * mix(0.25, 0.60, r3) + (r1 > 0.5 ? 3.14159 : 0.0), sd = r1 > 0.5 ? 1.0 : -1.0;
            vec3 X = F * cos(yaw) + R * sin(yaw), Z = R * cos(yaw) - F * sin(yaw), Y = normalize(U + (small > 0.5 ? R * sd * mix(0.35, 0.80, r3) : R * 0.06 * alt) + X * (0.10 * (r3 - 0.5) + 0.10 * shake)); X = normalize(X - Y * dot(X, Y)); Z = normalize(cross(X, Y));
            float fall = 1.0 - t; vec3 l = X * (q.y - 0.02) * (small > 0.5 ? 1.0 : 1.22) * (1.0 - 0.45 * fall) + Y * q.z * (1.0 + 0.8 * fall) + Z * q.w * 0.095; vW = P + (R * sd * (small > 0.5 ? mix(0.20, 0.30, r2) : 0.0) + (l * sz + U * (fall * fall * 2.1 + 0.02 * sin(time * 3.0 + r1 * 20.0))) * k * step(0.01, t)) * size; vec3 rel = vW - P; float dn = dot(rel, U); if (t > 0.98) vW -= U * min(dn - 0.005, 0.0);
            vA = vec4(1.0 - abs(q.w), q.z, max(fl, exp(-hit * 1.1) * step(1.2, lead)), fall); }
          else if (i < 35.0) {                                       // sparks from bolt to bolt, and along the ground
            float gr = 1.0 - arc, n = floor(q.y * 8.0 + 0.5), e = gr > 0.5 ? 1.0 : sin(3.14159 * q.y), h = gr > 0.5 ? 0.06 : mix(0.16, 1.12, (b + rnd(g, tick + 40.0)) / 5.0) + (rnd(g, tick + 80.0) - 0.5) * 0.25 * (q.y - 0.5), on = gr > 0.5 ? 1.0 : step(0.38, rnd(g + b * 7.0, tick + 120.0)), id = gr > 0.5 ? floor(s / DS * 6.0 + 0.5) : g * 9.0 + n + b * 71.0; vec3 at = P + (U * (h + (rnd(id, tick + 160.0) - 0.5) * (gr > 0.5 ? 0.07 : 0.26) * e) + R * (rnd(id, tick + 200.0) - 0.5) * (gr > 0.5 ? 0.50 : 0.34) * e) * k * size;
            vec3 d = normalize(F + U * 0.01), sx = normalize(cross(d, cameraPosition - at)); vW = at + sx * q.z * (gr > 0.5 ? 0.022 : 0.024 * (0.45 + 0.55 * e)) * on * step(gr > 0.5 ? 1.2 : 1.9, lead) * k * size; vA = vec4(q.z, 0.0, 0.0, 0.0); }
          else { float f = fract(time * (1.8 + r2) + r3 * 9.0), foot = step(i, 40.5); vec3 at = P + (foot > 0.5 ? U * 0.06 : R * (r1 - 0.5) * 0.6 + U * (0.08 + 0.95 * r2 * f) + F * (r3 - 0.5) * 0.4 * f) * k * size, sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); float z = foot > 0.5 ? mix(0.15, 0.27, rnd(g, tick)) : 0.065 * (1.0 - f); vW = at + (sx * q.y * (foot > 0.5 ? 1.5 : 1.0) + sy * (q.z * 2.0 - 1.0)) * z * step(1.4, lead) * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.80);
          if (i > 35.0) { vec2 p = abs(vA.xy); float d = sqrt(p.x) + sqrt(p.y); done(mix(color, vec3(1.0), cut(d, 0.80)), aa(d - 0.98)); return; }
          if (i > 9.5) { done(mix(mix(color, hot, 0.30), vec3(1.0), cut(abs(vA.x), 0.50)), 1.0); return; }
          vec3 N = flatN(); float li = dot(N, SUN), u = vA.x, fl = vA.z, y = vA.y; vec3 dark = color * 0.30, c = mix(dark, color * 0.80, cut(-0.10, li)); c = mix(c, color * 1.05, cut(0.30, li)); c = mix(c, mix(color, vec3(1.0), 0.42), cut(0.74, li));
          float run = fract(y * 0.9 - time * 1.7 + vF.z * 7.0), b = abs(run - 0.5); c = mix(c, mix(color, vec3(1.0), 0.75), cut(b, 0.055));                     // light that runs up inside it
          c = mix(c, mix(color, vec3(1.0), 0.62), cut(u, 0.40 + 0.08 * sin(y * 8.0 - time * 10.0 + 1.0))); c = mix(c, vec3(1.0), cut(u, 0.22 + 0.10 * sin(y * 9.0 - time * 12.0) + 0.50 * fl)); c = mix(c, color * 0.10 + vec3(0.004, 0.002, 0.014), cut(0.84, u) * (1.0 - 0.6 * fl)); c = mix(c, vec3(1.0), clamp(fl * 1.2 - 0.25 + vA.w, 0.0, 1.0));          // the white core, a dark edge, a flash
          c = mix(c, hot, smoothstep(0.16, 0.0, y) * 0.8); done(c, 1.0); }`,
    },

    // Paper Flight. One rigid origami bird and two accordion fans per repeat. The
    // wings hinge at the sides of the body, so their folds keep their shape.
    cranes: {
      DS: 1.12, glow: 'color', ends: [2.2, 5],
      pile(low) {
        const o = piece(); o.a = [];
        const vertex = (part, p, edge, shade, offset = 0) => {
          o.v.push(part, ...p); o.a.push(edge, shade, offset, 0);
          return o.v.length / 4 - 1;
        };
        // Indexed pleats. Sample the path separately for each fan. No long
        // triangles across a turn, a cut in the wall or a portal.
        const folds = low ? 6 : 10;
        for (const offset of [-0.28, 0.28]) {
          const root = vertex(0, [0, 0.015, 0], 1, 0.32, offset);
          for (let i = 0; i <= folds; i++) {
            const a = Math.PI * i / folds, ridge = i % 2, r = 0.306 - ridge * 0.013;
            const x = Math.cos(a) * r, y = 0.082 + Math.sin(a) * (0.36 - 0.027 * ridge);
            const w = 0.063 + 0.088 * ridge;
            const n = vertex(0, [x, y, -w], 0, ridge ? 1 : 0.54, offset);
            vertex(0, [x, y, w], 0, ridge ? 1 : 0.54, offset);
            if (i) {
              o.i.push(root, n - 2, n, root, n - 1, n + 1);
              quad(o, n - 2, n - 1, n, n + 1);
            }
          }
        }
        // A zero at both ends of an edge paints a narrow gold hem on it.
        function face(part, a, b, c, shade, hem = 0) {
          o.i.push(vertex(part, a, hem ? 0 : 1, shade), vertex(part, b, hem ? 0 : 1, shade), vertex(part, c, 1, shade));
        }
        const chest = [0.164, -0.09, 0], back = [-0.15, -0.068, 0], peak = [-0.034, 0.138, 0];
        const tail = [-0.54, 0.258, 0], crown = [0.341, 0.324, 0], bill = [0.538, 0.196, 0];
        for (const side of [-1, 1]) {
          const a = [-0.176, 0.015, 0.072 * side], b = [0.132, 0.015, 0.072 * side];
          const neck = [0.235, 0.204, 0.039 * side], eye = [0.355, 0.264, 0.027 * side];
          face(1, a, b, peak, 0.91);
          face(1, a, back, chest, 0.59);
          face(1, chest, b, a, 0.79);
          face(1, tail, back, a, 0.72, 1);
          face(1, tail, peak, a, 0.98);
          face(1, b, chest, neck, 0.88);
          face(1, chest, eye, neck, 0.72, 1);
          face(1, neck, crown, eye, 1.06);
          const fold = [0.137, 0.058, 0];
          face(1, peak, b, fold, 0.82);
          face(1, fold, b, neck, 0.94);
          face(1, fold, neck, crown, 0.84);
          face(3, crown, bill, eye, 1);
          // Folded delta wings, with a long leading edge and raised central crease.
          const tip = [-0.242, 0.068, 0.548 * side], elbow = [0.075, 0.051, 0.359 * side];
          const pleat = [-0.118, 0.103, 0.256 * side];
          if (low) {
            face(2, b, elbow, a, 1.02, 1);
            face(2, elbow, tip, a, 0.79, 1);
          } else {
            face(2, b, elbow, pleat, 1.08, 1);
            face(2, elbow, tip, pleat, 0.86, 1);
            face(2, a, pleat, tip, 0.62);
            face(2, a, b, pleat, 0.95);
          }
        }
        return o;
      },
      vs: `
        attribute vec4 qa;
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID);
          vec3 p = q.yzw;
          float s = clamp((g + 0.5) * DS + qa.z, tail, head);
          spot(s); float k = grown(s) * size;
          if(q.x > 0.5){
            float phase = time * 4.9 - g * 0.86;
            if(q.x == 2.0){
              float angle = 0.59 + 0.56 * sin(phase), c = cos(angle), h = sin(angle);
              vec2 arm = vec2(abs(p.z) - 0.072, p.y - 0.015);
              p.z = sign(p.z) * (0.072 + c * arm.x - h * arm.y);
              p.y = 0.015 + h * arm.x + c * arm.y;
            }
            p.y += 0.639 + 0.057 * sin(phase - 1.25) + 0.035 * sin(g * 1.7 + time * 2.1);
          }
          vW = P + (T * p.x + U * p.y + R * p.z) * k;
          vA = vec4(qa.xy, sign(p.z), 0.0); vF = vec4(q.x, mod(g, 2.0), 0.0, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
      fs: `
        void main(){
          vec3 n = flatN();
          float light = 0.74 + 0.35 * dot(n, SUN);
          vec3 paper = mix(color, vec3(1.0, 0.96, 0.88), vF.y);
          vec3 c = (vF.x < 0.5 ? color : paper) * light * vA.y;
          float edge = vF.x == 3.0 ? 1.0 : aa(vA.x - (vF.x < 0.5 ? 0.046 : 0.105));
          if (vF.x < 0.5) edge *= smoothstep(0.71, 0.91, abs(vA.z));
          vec3 gold = mix(vec3(0.94, 0.36, 0.018), vec3(1.0, 0.91, 0.35), smoothstep(0.45, 1.05, light));
          done(mix(c, gold, edge), 1.0);
        }`,
    },

    // ============ the skin of the sun: it seethes behind you, and plasma climbs out of it along the lines of its magnetic field, in arcs of hair-thin glowing strands
    corona: {
      DS: 0.5, soft: true, edge: 0, halo: 2.3, glow: 'vec3(1.0, 0.20, 0.02)', ends: [1.5, 6],
      pile(low) {
        const o = piece(), L = low ? [-0.8, 0, 0.8] : [-1, -0.62, -0.22, 0.18, 0.58, 1], back = L.filter(z => z <= 0), front = L.filter(z => z > 0);
        back.forEach((z, k) => sheet(o, 10 + k, low ? 1 : 2, [0, 0.33, 0.66, 1], z)); sheet(o, 0, low ? 2 : 5, Array.from({ length: low ? 8 : 17 }, (_, k) => k / (low ? 7 : 16))); front.forEach((z, k) => sheet(o, 20 + k, low ? 1 : 2, [0, 0.33, 0.66, 1], z));
        for (let k = 0; k < (low ? 1 : 3); k++) { const n = o.v.length / 4; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) o.v.push(30 + k, x, y, 0); quad(o, n, n + 1, n + 2, n + 3); } return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 60.0), r3 = rnd(g, i + 120.0), s = i < 29.5 ? clamp((g + q.y) * DS, tail, head) : (g + (i - 30.0 + r1) / 3.0) * DS; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * step(tail, s) * step(s, head); vF = vec4(i, g, r1, r2); vB = vec4(0.0);
          if (i < 0.5) { float a = q.z * 3.14159, w = 0.290 + 0.030 * sin(s * 2.3 + time * 0.5), h = 0.135 + 0.045 * sin(s * 3.7 - time * 0.8) + 0.022 * sin(s * 9.0 + time * 1.7); vec3 n = R * cos(a) / w + U * sin(a) / h; vW = P + (R * cos(a) * w * (0.25 + 0.75 * k) * step(0.001, k) + U * sin(a) * h * k) * size; vA = vec4(s, q.z, 0.0, k); vB = vec4(normalize(n), 0.0); }
          else if (i < 29.5) { float z = q.w, y = q.z * 1.34, zz = z * (0.30 - 0.10 * q.z) + 0.05 * sin(s * 1.9 + z * 5.0 + time * 0.5) * (0.3 + q.z); vW = P + (R * zz * (0.25 + 0.75 * k) + U * y * k) * size; vA = vec4(s, y, z, k); vB = vec4(R, z * 17.0 + 40.0); }          // curtains of field lines along the way
          else { float yaw = 1.1 * (r2 - 0.5), W = 0.46, top = mix(0.70, 1.26, r3); vec3 X = R * cos(yaw) + F * sin(yaw), Y = normalize(U + F * 0.9 * (r1 - 0.5)); vW = P + (X * q.y * W + Y * q.z * 1.30) * k * size; vA = vec4(q.y * W, q.z * 1.30, top, k * 1.0001); vB = vec4(normalize(cross(X, Y)), r2 * 60.0 + g * 3.1); }          // and arcs across it
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void lay(vec3 c, float a, float cover){                      // c: light (as bright as it likes), a: how much of it, cover: how much it hides (0 = pure light)
        #if SIDE == 1
          a *= mix(0.55, 0.78, bright);
        #endif
          gl_FragColor = vec4(film(c), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, clamp(a * cover, 0.0, 1.0)); }
        vec3 heat(float h){                                          // a glowing body: dark red, orange, gold, and only the hottest spots white
        #if SIDE > 0
          h = max(h, 0.0); return color * 1.70 * pow(h, 1.3) + vec3(0.75) * pow(max(h - 0.74, 0.0), 1.5);
        #else
h = max(h, 0.0); return vec3(1.70 * pow(h, 1.5), 0.60 * pow(h, 2.9), 0.085 * pow(h, 4.6));
        #endif
        }
        vec2 strands(float f, float sd, float t, float speed, float w){          // threads side by side. x: is there one, y: how hot it is there. Plasma runs along each of them
          float i = floor(f), h = h2(vec2(i, sd)), e = fwidth(f), o = (h2(vec2(i + 7.0, sd)) - 0.5) * 0.46, x = fract(f) - 0.5 - o, ww = w * mix(0.55, 1.35, h) + e * 0.70, run = n2(vec2(t * 2.0 + (h > 0.5 ? 1.0 : -1.0) * time * speed * (0.6 + h) + i * 5.3, i * 1.9 + sd));
          return vec2(exp(-x * x / (ww * ww)) * w * 1.1 / ww * mix(0.10, 1.0, h * h), 0.25 + 1.5 * run * run); }
        float ridge(vec2 p){ float a = 0.0, m = 0.55; for (int k = 0; k < 4; k++) { float n = 1.0 - abs(2.0 * n2(p) - 1.0); a += m * n * n; p = rot(0.7) * p * 2.05 + 3.7; m *= 0.52; } return a; }
        void main(){
          float i = vF.x, k = vA.w; if (k < 0.01) discard; vec3 V = normalize(cameraPosition - vW); float on = smoothstep(0.0, 0.25, k);
          if (i < 0.5) {                                             // the surface: it boils. Bright veins, dark hollows, a glowing rim
            vec3 N = normalize(vB.xyz); vec2 p = vec2(vA.x * 2.6, vA.y * 3.2); vec2 w = vec2(n2(p * 1.3 + vec2(time * 0.20, 0.0)), n2(p * 1.3 + vec2(5.0, -time * 0.16))) - 0.5; float a = ridge(p * 1.15 + w * 1.5 + vec2(0.0, time * 0.05)), b = ridge(p * 3.4 - w * 2.0 + 7.0), big = n2(vec2(vA.x * 1.1 - time * 0.12, vA.y * 1.6)), rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);
            float h = 0.26 + 0.62 * a * a + 0.34 * b * b * a + 0.55 * pow(big, 3.0) + 0.34 * rim, edge = smoothstep(0.04, 0.62, sin(vA.y * 3.14159) + 0.75 * (n2(vec2(vA.x * 7.0 + time * 0.4, vA.y * 9.0)) - 0.5)); lay(heat(h), edge * on, 1.0); return; }
          float x, y = vA.y, sd = vB.w, u, t, top, foot; vec3 Q = normalize(vB.xyz);
          if (i < 29.5) {                                            // arcades: arcs from foot to foot, side by side, one inside the other
            float xx = vA.x + 0.34 * sin(vA.x * 1.15 + sd) + 0.16 * sin(vA.x * 2.7 + sd * 1.7) + 0.05 * sin(time * 0.35 + vA.x * 0.8 + sd), K = 2.55, a = xx * K / 3.14159 + sd * 0.37, id = floor(a), c = cos((fract(a) - 0.5) * 3.14159); top = mix(0.46, 1.26, h2(vec2(id, sd))); t = sin((fract(a) - 0.5) * 3.14159); u = y - log(max(c, 1e-3)) / K; sd += id * 13.7; foot = 1.0 - c; }
          else { float a = vA.x / (0.24 + 0.22 * smoothstep(0.0, 0.55, y)) * 1.5708; if (abs(a) > 1.57) discard; float c = cos(a); top = vA.z; t = sin(a); u = y - log(max(c, 1e-3)) / 2.75; foot = 1.0 - c; }
          u /= top; if (u > 1.10) discard; u += 0.060 * (n2(vec2(t * 1.6 + sd, time * 0.30 + sd)) - 0.5) + 0.010 * sin(t * 8.0 + sd + time * 0.9);
          float face = smoothstep(0.02, 0.32, abs(dot(Q, V))), env = smoothstep(0.02, 0.16, u) * smoothstep(1.08, 0.55, u), low_ = exp(-y * 4.5); vec2 a1 = strands(u * 13.0 * top, sd, t, 0.45, 0.080), a2 = strands(u * 37.0 * top + 3.0, sd + 5.0, t, 0.70, 0.14), a3 = strands(u * 5.0 * top + 1.0, sd + 9.0, t, 0.35, 0.055); float some = smoothstep(0.28, 0.72, n2(vec2(u * 2.4 + sd, t * 1.2 + time * 0.12)));
          float m = (a1.x * a1.y * 0.95 + a2.x * a2.y * 0.55 + a3.x * a3.y * 1.25) * env * (0.15 + some), hot = 0.46 + 0.34 * low_ + 0.80 * a3.x * a3.y + 0.46 * a1.x * a1.y + 0.22 * foot * low_, hz = env * (0.10 + 0.40 * n2(vec2(u * 3.0 * top + sd, t * 1.6 - time * 0.25))) * (0.35 + 0.9 * low_);
        #ifdef WEAK
          m *= 1.7; hz *= 1.6;                                       // (fewer arcs on Low: so each of them is stronger)
        #endif
          { float far_ = smoothstep(9.0, 34.0, length(cameraPosition - vW)); hz *= 1.0 + 2.6 * far_; m *= 1.0 + 1.1 * far_; }          // (from far away the threads are too thin to be seen: the glow between them grows)
          float a = 1.0 - exp(-(m * 2.0 + hz * 0.44) * face), w = m / max(m + hz * 0.22, 1e-4); lay(mix(heat(0.15 + 0.24 * low_), heat(hot), w), a * on, mix(0.84, 0.95, bright)); }`,
    },

    // ============ a black hole, drawn out into a line: nothing comes back out of its core. Gas is torn round it in spirals, white-hot at the edge, and light itself is bent into a ring
    horizon: {
      DS: 0.7, soft: true, edge: 0, halo: 1.5, glow: 'mix(vec3(1.0, 0.34, 0.06), color, 0.40)', ends: [1.6, 6],
      pile(low) { const o = piece(); tube(o, 0, low ? 2 : 4, low ? 10 : 18); for (let k = 0; k < (low ? 5 : 20); k++) card(o, 10 + k); return o; },
      vs: `
        const float SLIM = 0.70;                                     // no wider than the bike: it is higher than wide
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 60.0), r3 = rnd(g, i + 120.0), s = i < 1.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * step(tail, s) * step(s, head); vF = vec4(i, g, P.y, r2);
          vec3 C = P + U * (0.640 + 0.025 * sin(s * 0.7 + time * 0.8)) * k * size; vec2 c2 = vec2(dot(cameraPosition - C, R) / SLIM, dot(cameraPosition - C, U));
          if (i < 0.5) { float a = q.z * 6.2832; vW = C + (R * cos(a) * SLIM + U * sin(a)) * 0.640 * k * size; vA = vec4(s, T); vB = vec4(C, k * size); }          // the hull. What is in it is worked out in the picture, ray by ray
          else { float L = time * (0.45 + 0.4 * r2) + r3 * 9.0, f = fract(L), n = mod(floor(L), 61.0) * 7.0, a = rnd(g + n, i + 160.0) * 6.2832 - f * 4.0, ro = mix(0.64, 0.27, f * f); vec3 O = R * cos(a) * SLIM + U * sin(a), at = C + (O * ro - F * (f - 0.5) * 1.1) * k * size, v = normalize(-F * 1.1 - (U * cos(a) - R * sin(a)) * 4.0 * ro - O * 0.8 * f), sx = normalize(cross(v, cameraPosition - at)); float far = length(cameraPosition - at); vW = at + (sx * q.y * max(0.0036, 0.0008 * far) + v * (q.z - 0.5) * mix(0.05, 0.20, r2)) * k * size; vA = vec4(q.y, q.z, f, k); vB = vec4(c2, dot(vW - C, R) / SLIM, dot(vW - C, U)); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        const float SLIM = 0.70;
        const float RC = 0.255;
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void lay(vec3 c, float a, float cover){
        #if SIDE == 1
          a *= 0.55;
        #endif
          gl_FragColor = vec4(film(c), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, clamp(a * cover, 0.0, 1.0)); }
        vec3 heat(float h, float ro){                                // ro: how far out, 1 = at the edge of the core
        #if SIDE > 0
          return color * h * 1.3 + vec3(0.8) * pow(max(h - 0.6, 0.0), 1.5);
        #else
h = max(h, 0.0); vec3 fire = vec3(1.75 * pow(h, 1.5), 0.70 * pow(h, 2.6), 0.20 * pow(h, 3.8)), cool = color * 1.25 * pow(h, 1.35) + vec3(0.35) * pow(h, 4.0); return mix(fire, cool, smoothstep(1.35, 1.95, ro));
        #endif
        }
        bool hidden(vec4 b){ vec2 d = b.zw - b.xy; float t = clamp(-dot(b.xy, d) / max(dot(d, d), 1e-6), 0.0, 1.0); return t < 0.998 && length(b.xy + d * t) < RC * vA.w; }
        // gas wound round the core. u: along, v: once round (0..1). Threads that follow the spiral, clots running in them -> how much, how hot
        vec2 gas(float u, float v, float n, float sd, float speed, float w, float e){
          float f = v * n + u * n * 0.34 + 0.35 * sin(u * 2.1 + sd) + 0.22 * sin(v * 12.566 + u * 3.0 - time * 1.3), i = floor(f), id = mod(i, n), h = h2(vec2(id, sd)), x = fract(f) - 0.5 - (h - 0.5) * 0.4, ww = w * mix(0.5, 1.4, h) + e * n * 0.7, al = u * 0.9 + 0.30 * sin(v * 6.2832 + sd), run = n2(vec2(al * 1.9 + time * speed * (0.7 + 0.6 * h), id * 3.1 + sd)), clot = n2(vec2(al * 6.0 + time * speed * 1.7, id * 1.7 + sd));
          return vec2(exp(-x * x / (ww * ww)) * w * 1.1 / ww * mix(0.14, 1.0, h * h) * (0.10 + 1.5 * run * run), 0.45 + 1.0 * run * run + 0.9 * clot * clot * clot); }
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW);
          if (i > 9.5) { float k = vA.w; if (k < 0.01 || hidden(vB)) discard; float a = (1.0 - vA.x * vA.x) * smoothstep(0.0, 0.5, vA.y) * smoothstep(1.0, 0.7, vA.y) * sin(3.14159 * vA.z); lay(heat(1.1, 1.0 + 0.6 * (1.0 - vA.z)), a * smoothstep(0.0, 0.25, k), 0.7); return; }
          float k = vB.w; if (k < 0.02) discard; vec3 t = normalize(vA.yzw), r = normalize(vec3(-t.z, 0.0, t.x)), u = cross(r, t), p = (vW - vB.xyz) / k, d = -V; vec2 o2 = vec2(dot(p, r) / SLIM, dot(p, u)), d2 = vec2(dot(d, r) / SLIM, dot(d, u));          // (it is worked out as if it were round)
          float dt = dot(d, t), A = max(dot(d2, d2), 1e-4), B = dot(o2, d2); if (B > 0.0) discard; float CC = dot(o2, o2), sA = sqrt(A), b0 = abs(o2.x * d2.y - o2.y * d2.x) / sA, rc = RC * (1.0 + 0.13 * sin(vA.x * 1.3 - time * 1.1) + 0.08 * sin(vA.x * 3.1 + time * 0.7)), ro0 = b0 / rc, px = fwidth(ro0), gy = -(vB.y - vF.z) / k;          // b0: how close the ray comes to the middle
          vec3 sum = vec3(0.0); float tr = 1.0, cov = 0.0; const float RAD[3] = float[3](0.590, 0.440, 0.325); bool core = b0 < rc; float tc = core ? (-B - sqrt(max(B * B - A * (CC - rc * rc), 0.0))) / A : 1e4;
        #ifdef WEAK
          const int S0 = 1;
        #else
          const int S0 = 0;
        #endif
          for (int n = 0; n < 6; n++) { if (tr < 0.01 || (core && n > 2)) break; int j = n < 3 ? n : 5 - n; if (j < S0) continue; float rr = RAD[j], q = B * B - A * (CC - rr * rr); if (q < 0.0) continue; float th = (-B + (n < 3 ? -1.0 : 1.0) * sqrt(q)) / A; if (th < 0.0) continue; vec2 h = o2 + d2 * th; if (h.y < gy) continue;
            vec2 nn = h / rr; float s = vA.x + dt * th * k, v = atan(nn.y, nn.x) / 6.2832 + 0.5, c = abs(dot(nn, d2)), thin = 1.0 / max(c, 0.16), e = (0.0011 * length(cameraPosition - vW) + 0.002) / (rr * 6.2832) * thin, lay_ = float(2 - j), ro = rr / RC;
            vec2 a1 = gas(s, v, j == 2 ? 13.0 : j == 1 ? 11.0 : 9.0, 3.0 + lay_ * 7.0, 2.3 - 0.6 * lay_, 0.13, e), a2 = gas(s + 5.0, v, j == 2 ? 41.0 : 31.0, 11.0 + lay_ * 5.0, 2.9 - 0.7 * lay_, 0.17, e); float part = smoothstep(0.22, 0.66, n2(vec2(s * 0.9 - time * 0.35 + 0.5 * sin(v * 6.2832), lay_ * 5.0 + 0.8 * cos(v * 6.2832))));
            float N = j == 0 ? 3.0 : 2.0, arm = 0.5 + 0.5 * sin(6.2832 * v * N + s * 2.136 * N + (j == 2 ? 0.0 : j == 1 ? 2.1 : 4.0) + time * (2.6 - 0.7 * lay_) * 1.4 + 1.6 * (part - 0.5)); arm = smoothstep(j == 2 ? 0.20 : 0.35, 0.95, arm);
            float m = (a1.x * a1.y * 1.15 + a2.x * a2.y * 0.62) * (0.10 + 1.15 * arm) * (0.35 + 0.75 * part) * (j == 2 ? 1.35 : j == 1 ? 0.95 : 0.60), hz = arm * (j == 2 ? 0.13 : j == 1 ? 0.045 : 0.022), a = 1.0 - exp(-(m * 1.8 * min(thin * 0.62, 3.0) + hz)), w = m / max(m + hz * 0.45, 1e-4); vec3 col = mix(heat(j == 2 ? 0.40 : 0.30, ro), heat((0.50 + 0.62 * a1.x * a1.y + 0.34 * a2.x * a2.y) * (j == 2 ? 1.12 : j == 1 ? 0.92 : 0.85), ro), w); sum += tr * a * col; tr *= 1.0 - a * 0.94; }
          { float rg = exp(-pow((ro0 - 1.040) / (0.020 + px), 2.0)) * 0.020 / (0.020 + px), rg2 = exp(-pow((ro0 - 1.135) / (0.010 + px), 2.0)) * 0.010 / (0.010 + px), br = 0.45 + 1.1 * n2(vec2(vA.x * 1.6 + time * 3.2, step(0.0, o2.x * d2.y - o2.y * d2.x) * 7.0)); float halo = exp(-max(ro0 - 1.0, 0.0) * 5.5) * step(1.0, ro0) * 0.55 * br, a = clamp(rg * 1.6 * br + rg2 * 0.7 * br + halo, 0.0, 1.0); sum += tr * a * mix(heat(0.62, 1.0), heat(1.35, 1.0), clamp(rg * 1.4 + rg2, 0.0, 1.0)); tr *= 1.0 - a; }          // the ring of bent light
          if (core) tr = 0.0; float a = 1.0 - tr, on = smoothstep(0.0, 0.25, k); if (a < 0.004) discard;
        #if SIDE == 1
          a *= mix(0.55, 0.72, bright); sum *= mix(0.55, 0.72, bright);
        #endif
          gl_FragColor = vec4(film(sum), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * on, a * on); }`,
    },

    // ============ a tear in space: its edges burn, and through it you look out into another sky, with stars and clouds of gas that stand still while you pass
    rift: {
      DS: 0.6, soft: true, edge: 0, halo: 2.2, glow: 'color', ends: [1.6, 6],
      pile(low) { const o = piece(); tube(o, 0, low ? 2 : 5, low ? 12 : 22); tube(o, 1, low ? 2 : 4, low ? 10 : 18); for (let k = 0; k < (low ? 3 : 12); k++) card(o, 10 + k); return o; },
      vs: `
        float pk(float x){ float a = 1.0 - abs(sin(x)); return a * a; }          // a sharp point, then a soft valley
        float rag(float s, float a){ return 0.90 + 0.07 * sin(a * 3.0 + s * 2.1 + time * 0.5) + 0.30 * pk(s * 1.45 + 0.7 * sin(s * 0.8) + a + 0.10 * sin(time * 0.7)) + 0.13 * pk(s * 4.3 - a * 1.5 + 1.1 * sin(s * 1.7)) + 0.03 * sin(a * 2.0 + s * 9.3 - time * 0.9); }
        vec3 lip(float s, float a){ float m = 0.64 + 0.04 * sin(s * 0.9 + time * 0.6), h = 0.50 + 0.07 * sin(s * 1.3 + time * 0.4), w = 0.215 + 0.045 * sin(s * 1.7 - time * 0.5), q = rag(s, a), e = sin(a); return R * cos(a) * w * q + U * (m + sign(e) * pow(abs(e), 1.22) * h * q); }          // an almond, pointed above and below, with ragged edges
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 60.0), r3 = rnd(g, i + 120.0), s = i < 1.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * step(tail, s) * step(s, head); vF = vec4(i, g, r1, r2);
          if (i < 1.5) { float a = q.z * 6.2832 + 0.05, out_ = 1.0 + 0.27 * i; vec3 c = U * 0.64, l = c + (lip(s, a) - c) * out_, da = c + (lip(s, a + 0.06) - c) * out_ - l, ds = c + (lip(s + 0.05, a) - c) * out_ - l + T * 0.05; l.y = l.y; vW = P + (R * dot(l, R) * (0.15 + 0.85 * k) + U * max(dot(l, U), 0.0) * k) * size * step(0.001, k); vA = vec4(s, q.z, T.x, k); vB = vec4(normalize(cross(da, ds)), T.z); }
          else { float L = time * (0.55 + 0.5 * r2) + r3 * 9.0, f = fract(L), n = mod(floor(L), 61.0) * 7.0, a = rnd(g + n, i + 160.0) * 6.2832; vec3 l = lip(s, a), c = U * 0.64, at = P + (c + (l - c) * mix(1.70, 0.98, f * f) - F * 0.4 * (f - 0.5)) * k * size, v = normalize((c - l) * 2.4 * f - F * 0.4 + 1e-3), sx = normalize(cross(v, cameraPosition - at)); float far = length(cameraPosition - at); vW = at + (sx * q.y * max(0.0036, 0.0008 * far) + v * (q.z - 0.5) * mix(0.03, 0.14, f)) * k * size; vA = vec4(q.y, q.z, f, k); vB = vec4(0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void lay(vec3 c, float a, float cover){                      // c: light (as bright as it likes), a: how much of it, cover: how much it hides (0 = pure light)
        #if SIDE == 1
          a *= mix(0.55, 0.70, bright);
        #endif
          gl_FragColor = vec4(film(c), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, clamp(a * cover, 0.0, 1.0)); }
        float stars(vec3 d, float n, float sz, float some, out float tint){ vec3 q = d * n, c = floor(q), f = fract(q) - 0.5; float h = h2(c.xy + c.z * 17.3), b = h2(c.yz + c.x * 11.7); vec3 o = vec3(h2(c.xz + 3.1), h2(c.xy + 7.7), h2(c.yz + 5.5)) - 0.5; tint = b; float w = max(sz, length(fwidth(q)) * 0.55), r = length(f - o * 0.5); return step(some, h) * exp(-r * r / (w * w)) * min(sz * sz / (w * w) * 1.6, 1.0) * (0.25 + 2.2 * b * b * b) * (0.75 + 0.25 * sin(time * (1.0 + 3.0 * b) + h * 40.0)); }
        float gy(vec3 p){ return dot(sin(p), cos(p.yzx)); }
        float fb2(vec3 p){ return 0.5 * abs(gy(p)) + 0.265 * abs(gy(p.zxy * 1.93 + 1.7)) + 0.14 * abs(gy(p * 3.72 + 4.98)) + 0.05; }
        float fb3(vec3 p){ float a = 0.0, m = 0.5; for (int k = 0; k < 4; k++) { a += m * abs(gy(p)); p = p.zxy * 1.93 + 1.7; m *= 0.53; } return a; }
        vec3 space(vec3 d){                                          // the other sky, by direction only: so it seems endlessly far away
          vec3 w = d * 1.9 + vec3(0.0, time * 0.012, 0.7); w += 0.55 * sin(w.zxy * 1.7 + 1.0); float a = fb3(w * 1.25), b = fb3(w * 2.4 + 9.0), f = fb2(w * 5.1 + 3.0); float g1 = pow(clamp(1.38 - a * 1.20, 0.0, 1.0), 1.7), g2 = pow(clamp(1.30 - b * 1.25, 0.0, 1.0), 2.1), wisp = 0.45 + 1.1 * clamp(1.0 - f * 1.2, 0.0, 1.0), dust = smoothstep(0.55, 1.0, b + 0.35 * f);
          vec3 c = vec3(0.0016, 0.0018, 0.0070) + (mix(color, vec3(0.06, 0.10, 0.70), 0.35) * g1 * 0.75 + mix(vec3(0.95, 0.10, 0.42), color, 0.20) * g2 * (0.25 + g1) * 0.60 + vec3(1.0, 0.62, 0.36) * g2 * g2 * g1 * 0.95) * wisp; c *= 1.0 - 0.72 * dust; float t1, t2, t3; float s1 = stars(d + 0.5, 46.0, 0.070, 0.62, t1), s2 = stars(d.zxy + 0.2, 97.0, 0.095, 0.40, t2), s3 = stars(d.yzx, 15.0, 0.075, 0.80, t3);
          return c + mix(vec3(0.62, 0.76, 1.0), vec3(1.0, 0.80, 0.60), t1) * s1 * 1.9 + vec3(0.80, 0.88, 1.0) * s2 * 0.70 + mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.86, 0.72), t3) * (pow(min(s3 * 0.62, 1.0), 3.0) * 11.0 + s3 * 0.16); }
        void main(){
          float i = vF.x, k = vA.w; if (k < 0.01) discard; float on = smoothstep(0.0, 0.25, k); vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.72);
          if (i > 9.5) { float a = (1.0 - vA.x * vA.x) * smoothstep(0.0, 0.4, vA.y) * smoothstep(1.0, 0.7, vA.y) * smoothstep(0.0, 0.25, vA.z) * smoothstep(1.0, 0.93, vA.z); lay(mix(color, hot, vA.z) * 1.5, a * on, 0.6); return; }
          vec3 N = normalize(vB.xyz), T2 = normalize(vec3(vA.z, 0.0, vB.w)), R2 = vec3(-T2.z, 0.0, T2.x); float nv = dot(N, V), s = vA.x, v = vA.y, th = v * 6.2832 + 0.05, rd = dot(normalize(vec2(dot(V, R2) / 0.225, V.y / 0.52) + 1e-5), vec2(cos(th), sin(th))); rd = sqrt(max(1.0 - rd * rd, 0.0));          // rd: how far from the middle of the opening this spot looks to you (1 = at the edge of the hull)          
          if (i > 0.5) {                                             // a crown of fire that licks outward from its edge. The hull is wider than the tear: near its own rim you look past the opening
            if (nv < 0.0) discard; float o = (rd - 0.787) / 0.213; if (o < -0.06) discard; o = max(o, 0.0);          // o: how far outside of the opening (0 at its edge, 1 at the rim of the crown)
            float wob = 0.35 * sin(s * 3.1 + time * 1.3) + 0.8 * n2(vec2(s * 2.2, time * 0.8)), a1 = n2(vec2(s * 6.0 + wob + v * 9.0 + o * 0.9, o * 1.5 - time * 2.1)), a2 = n2(vec2(s * 15.0 - wob * 2.0 + v * 21.0, o * 3.0 - time * 3.5)), a3 = 1.0 - abs(2.0 * n2(vec2(s * 5.0 - wob + v * 12.0, o * 1.8 - time * 1.4)) - 1.0), t = a1 * 0.62 + a2 * 0.42;
            float lick = smoothstep(o * 0.86, o * 0.86 + 0.34, t * 1.10), bolt = smoothstep(0.90, 0.995, a3) * smoothstep(1.0, 0.45, o), core = exp(-o * mix(16.0, 6.0, a1)), haze = exp(-o * 2.2) * smoothstep(1.0, 0.5, o) * 0.42, a = lick * smoothstep(1.0, 0.55, o) * (0.22 + 0.80 * exp(-o * 2.6)); vec3 c = color * (0.45 + 1.5 * exp(-o * 3.0) * lick) + hot * (core * core * 2.2 + bolt * 1.5); lay(c, clamp(max(max(a, haze), max(core * 0.95, bolt * 0.9)), 0.0, 1.0) * on, mix(0.45, 0.90, bright)); return; }
          if (nv < 0.0) discard; float px = fwidth(rd); vec3 c = space(-V);
          float n = n2(vec2(s * 5.0 - time * 1.2, v * 14.0)) * 0.6 + n2(vec2(s * 13.0 + time * 1.7, v * 34.0)) * 0.4, rim = smoothstep(0.70 + 0.16 * n, 1.0, rd), line = smoothstep(0.955 - 0.05 * n - px, 0.985, rd);
          c = mix(c, color * 0.8, 0.50 * rim) + color * pow(rim, 2.2) * 1.5 + mix(color, hot, 0.75) * line * 2.6; lay(c, on, 1.0); }`,
    },

    // ============ black fire: flames that swallow light. Only where they are thin, at their edges and in a few cracks, does the glow break out
    blackfire: {
      DS: 1, soft: true, edge: 0, halo: 1.7, glow: 'color', ends: [2.2, 7],
      pile(low) { const o = piece(), n = o.v.length / 4, R = 2, C = [[-1, 0], [-1, 1], [1, 1], [1, 0]]; for (let r = 0; r <= R; r++) for (const [z, y] of C) o.v.push(0, r / R, z, y); for (let r = 0; r < R; r++) for (let c = 0; c < 3; c++) quad(o, n + r * 4 + c, n + r * 4 + c + 1, n + r * 4 + c + 4, n + r * 4 + c + 5); for (let k = 0; k < (low ? 3 : 10); k++) card(o, 10 + k); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 100.0), s = i < 0.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2); vB = vec4(T, 0.0); float k = grown(clamp(s, tail, head)) * step(tail, s);
          if (i < 0.5) { float up = min(k * 1.15, 1.0); vec3 l = R * q.z * 0.42 * (0.25 + 0.75 * up) * step(0.001, k) + U * q.w * 1.38 * up; vW = P + l * size; vA = vec4(s, q.w * 1.38, q.z * 0.42, up); }
          else { float L = time * (0.45 + 0.4 * r2) + r1 * 9.0, f = fract(L), r4 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 40.0), r5 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 80.0); vec3 at = P + (R * ((r4 - 0.5) * 0.55 + 0.12 * sin(f * 9.0 + r5 * 20.0)) + F * ((r5 - 0.5) * 0.4 - 0.45 * f * f) + U * (0.30 + 1.20 * f * (0.6 + 0.5 * r4))) * k * size, v = normalize(vec3(-F * 0.6 + U * 1.4 + R * cos(f * 9.0 + r5 * 20.0) * 0.8)), c = normalize(cameraPosition - at), sx = normalize(cross(v, c)); vW = at + (sx * q.y * 0.40 + v * (q.z * 2.0 - 1.0)) * mix(0.013, 0.030, r2) * (1.0 - f) * step(1.0, head - s) * k * size; vA = vec4(q.y, q.z * 2.0 - 1.0, f, 0.0); }          // sparks
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
      #ifdef WEAK
        const int STEPS = 12; const float TURB = 4.0;
      #else
        const int STEPS = 28; const float TURB = 7.0;
      #endif
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        float fan(float s, float z, float h, float row, out float q){          // a row of tongues. 1 in the middle of one, 0 at its edge, less outside; q: how far up its tongue (0..1)
          float a = 0.5 + 0.5 * sin(s * (6.6 - 1.5 * row) + 1.9 * sin(s * 1.63 + time * 0.6 + row * 2.0) + 0.6 * sin(time * 1.6 + row * 3.0)), b = 0.5 + 0.5 * sin(s * 14.3 + row * 4.0 - time * 1.9 + 1.5 * sin(s * 3.1)), top = 0.29 + 0.73 * a * a * (0.62 + 0.38 * a) + 0.13 * b * b * b; q = h / top; float w = 0.205 * pow(max(1.0 - q, 0.0), 0.95) + 0.026, k = z / w;
          return max(min(1.0 - k * k, (1.0 - q) * 3.6), -2.0); }
        // the flames at one spot. at_.x: how far up, y: along, bent by the wind; z: height, bent too; w: the row
        float flame(vec3 c, out vec4 at_){
          float y = c.y; vec3 w = vec3(c.x * 3.0 + 0.5 * y, y * 2.0 - time * 3.9, c.z * 3.3 + 0.4 * time), w0 = w; for (float f = 1.0; f < TURB; f *= 1.6) w += 0.62 * sin(w.yzx * f + vec3(0.0, time * 1.0, f * 2.1)) / f;
          vec3 m = (w - w0) * vec3(0.26, 0.17, 0.17) * (0.10 + 1.25 * smoothstep(0.0, 1.0, y)); float s = c.x + m.x + 0.46 * y * y, z = c.z + m.z, h = max(y + m.y, 0.0), q, D = fan(s, z - 0.09, h, 0.0, q), q2, D2 = fan(s + 0.67, z + 0.09, h, 1.0, q2), row = 0.0; if (D2 > D) { D = D2; q = q2; row = 1.0; }
          at_ = vec4(q, s, h, row); return D - 2.5 * smoothstep(0.35, 0.42, abs(c.z)) - 2.5 * smoothstep(1.24, 1.38, y); }
        vec3 edge_(float D, vec3 hot){ float g = exp(min(D, 0.0) * 3.2) * smoothstep(0.80, 0.02, D); return color * (0.14 * g + 1.00 * g * g) + hot * 1.10 * pow(g, 9.0); }
        void main(){
          vec3 hot = mix(color, vec3(1.0), 0.58);
          if (vF.x > 0.5) { float d = length(vA.xy); if (d > 1.0) discard; float a = smoothstep(1.0, 0.2, d); gl_FragColor = vec4(film(mix(color * 1.3, hot * 2.0, smoothstep(0.6, 0.1, d))), 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.5); return; }
          if (!gl_FrontFacing) discard; float up = vA.w; if (up < 0.02) discard;
          vec3 t = normalize(vB.xyz), r = normalize(vec3(-t.z, 0.0, t.x)), u = cross(r, t), v = normalize(vW - cameraPosition), d = vec3(dot(v, t), dot(v, u) / max(up, 0.25), dot(v, r)), p = vec3(vA.x, vA.y, vA.z);
          float far = min(d.z > 0.0 ? (0.42 - p.z) / d.z : d.z < 0.0 ? (-0.42 - p.z) / d.z : 9.0, d.y > 0.0 ? (1.38 - p.y) / d.y : d.y < 0.0 ? -p.y / d.y : 9.0); far = clamp(far, 0.0, 1.9); int steps = int(mix(float(STEPS), 9.0, smoothstep(9.0, 42.0, length(vW - cameraPosition)))); float dt = far / float(steps), x = dt * (0.15 + 0.7 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))), tr = 1.0, last = -9.0, ere = -9.0, was = 1.0, rise = 0.0, xl = 0.0; vec3 sum = vec3(0.0); vec4 at_, no;
          for (int n = 0; n < STEPS; n++) { if (n >= steps) break; vec3 c = p + d * x; float D = flame(c, at_);
            if (D < last && rise > 0.5) {                            // the ray has just passed a tongue. If it only grazed it, it sees its glowing edge: so look closer where it came nearest
              float bow = ere - 2.0 * last + D, e0 = last, f = ere > -5.0 && bow < -1e-3 ? clamp(0.5 * (ere - D) / bow, -0.6, 0.6) : 0.0;
              if (last < 0.75 && last > -1.2) { float xm = xl + f * dt, g = 0.30 * dt, a = flame(p + d * (xm - g), no), b = flame(p + d * xm, no), e = flame(p + d * (xm + g), no), bw = a - 2.0 * b + e; e0 = max(max(a, b), max(e, last)); if (bw < -1e-3) e0 = max(e0, min(b - (a - e) * (a - e) / (8.0 * bw), e0 + 0.15)); }
              sum += was * edge_(e0, hot) * smoothstep(0.02, 0.24, p.y + d.y * xl); rise = 0.0; }
            else if (D > last) { rise = 1.0; was = tr; }
            ere = last; last = D; xl = x; x += dt; if (D < -1.3) { x += dt * 0.7; ere = -9.0; }          // (nothing near: a longer step)
            float den = smoothstep(0.0, 0.55, D);
            if (den > 0.0) { float thin = clamp(1.0 - at_.x, 0.0, 1.0), th = n2(vec2(at_.y * 13.0 + at_.w * 5.0, at_.z * 1.9 - time * 2.3)), th2 = n2(vec2(at_.y * 29.0 - at_.w * 3.0, at_.z * 3.1 - time * 3.4)), a = 1.0 - exp(-den * dt * mix(5.0, 32.0, thin) * mix(0.55, 1.0, th));          // you can look through its tips
              float lit = pow(th, 4.0) * (0.25 + 0.95 * th2); vec3 e = vec3(0.0018, 0.0015, 0.0042) + color * (0.004 + 0.010 * th + 0.20 * lit * mix(0.35, 1.0, thin)) + hot * 0.20 * lit * lit * lit; sum += tr * a * e; tr *= 1.0 - a; if (tr < 0.02) break; } }          // black, and streaks of the glow drawn up through it
          if (rise > 0.5) sum += was * edge_(last, hot) * smoothstep(0.02, 0.24, p.y + d.y * xl);
          float on = smoothstep(0.0, 0.30, up), lum = dot(sum, vec3(0.3, 0.5, 0.2)), cov = max(1.0 - tr, 1.0 - exp(-lum * mix(0.6, 1.6, bright))); if (cov < 0.004 && lum < 0.002) discard;
        #if SIDE == 1
          sum *= mix(0.55, 0.72, bright); cov *= mix(0.55, 0.70, bright);
        #endif
          gl_FragColor = vec4(film(sum), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * on, cov * on); }`,
    },

    // ============ the jet of a quasar: a beam as bright as a star, and round it, drawn along at a mad speed, threads of its magnetic field wound into spirals
    quasar: {
      DS: 0.7, soft: true, edge: 0, halo: 1.9, glow: 'color', ends: [1.6, 6],
      pile(low) { const o = piece(); tube(o, 0, low ? 2 : 4, low ? 10 : 18); for (let k = 0; k < (low ? 5 : 20); k++) card(o, 10 + k); return o; },
      vs: `
        const float SLIM = 0.70;                                     // no wider than the bike: it is higher than wide
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 60.0), r3 = rnd(g, i + 120.0), s = i < 1.5 ? clamp((g + q.y) * DS, tail, head) : (g + r1) * DS; spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head)) * step(tail, s) * step(s, head); vF = vec4(i, g, P.y, r2);
          vec3 C = P + U * (0.640 + 0.025 * sin(s * 0.7 + time * 0.8)) * k * size; vec2 c2 = vec2(dot(cameraPosition - C, R) / SLIM, dot(cameraPosition - C, U));
          if (i < 0.5) { float a = q.z * 6.2832; vW = C + (R * cos(a) * SLIM + U * sin(a)) * 0.640 * k * size; vA = vec4(s, T); vB = vec4(C, k * size); }          // the hull. What is in it is worked out in the picture, ray by ray
          else { float L = time * (0.45 + 0.4 * r2) + r3 * 9.0, f = fract(L), n = mod(floor(L), 61.0) * 7.0, a = rnd(g + n, i + 160.0) * 6.2832 - f * 4.0, ro = mix(0.64, 0.27, f * f); vec3 O = R * cos(a) * SLIM + U * sin(a), at = C + (O * ro - F * (f - 0.5) * 1.1) * k * size, v = normalize(-F * 1.1 - (U * cos(a) - R * sin(a)) * 4.0 * ro - O * 0.8 * f), sx = normalize(cross(v, cameraPosition - at)); float far = length(cameraPosition - at); vW = at + (sx * q.y * max(0.0036, 0.0008 * far) + v * (q.z - 0.5) * mix(0.05, 0.20, r2)) * k * size; vA = vec4(q.y, q.z, f, k); vB = vec4(c2, dot(vW - C, R) / SLIM, dot(vW - C, U)); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        const float SLIM = 0.70;
        const float RC = 0.235;
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void lay(vec3 c, float a, float cover){
        #if SIDE == 1
          a *= 0.55;
        #endif
          gl_FragColor = vec4(film(c), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, clamp(a * cover, 0.0, 1.0)); }
        vec3 heat(float h, float ro){                                // ro: how far out, 1 = at the edge of the core
        #if SIDE > 0
          return color * h * 1.3 + vec3(0.8) * pow(max(h - 0.6, 0.0), 1.5);
        #else
          h = max(h, 0.0); vec3 near = color * 1.45 * pow(h, 1.4) + vec3(1.0) * pow(h, 4.0) * 0.55, wide = mix(color, color.brg, 0.30) * 0.95 * pow(h, 1.5) + vec3(0.16) * pow(h, 5.0); return mix(near, wide, smoothstep(1.35, 2.2, ro));
        #endif
        }
        bool hidden(vec4 b){ vec2 d = b.zw - b.xy; float t = clamp(-dot(b.xy, d) / max(dot(d, d), 1e-6), 0.0, 1.0); return t < 0.998 && length(b.xy + d * t) < RC * vA.w; }
        // gas wound round the core. u: along, v: once round (0..1). Threads that follow the spiral, clots running in them -> how much, how hot
        vec2 gas(float u, float v, float n, float sd, float speed, float w, float e){
          float f = v * n + u * n * 0.17 + 0.35 * sin(u * 2.1 + sd) + 0.22 * sin(v * 12.566 + u * 3.0 - time * 1.3), i = floor(f), id = mod(i, n), h = h2(vec2(id, sd)), x = fract(f) - 0.5 - (h - 0.5) * 0.4, ww = w * mix(0.5, 1.4, h) + e * n * 0.7, al = u * 0.9 + 0.30 * sin(v * 6.2832 + sd), run = n2(vec2(al * 1.9 + time * speed * (0.7 + 0.6 * h), id * 3.1 + sd)), clot = n2(vec2(al * 6.0 + time * speed * 1.7, id * 1.7 + sd));
          return vec2(exp(-x * x / (ww * ww)) * w * 1.1 / ww * mix(0.14, 1.0, h * h) * (0.10 + 1.5 * run * run), 0.45 + 1.0 * run * run + 0.9 * clot * clot * clot); }
        void main(){
          float i = vF.x; vec3 V = normalize(cameraPosition - vW);
          if (i > 9.5) { float k = vA.w; if (k < 0.01 || hidden(vB)) discard; float a = (1.0 - vA.x * vA.x) * smoothstep(0.0, 0.5, vA.y) * smoothstep(1.0, 0.7, vA.y) * sin(3.14159 * vA.z); lay(heat(1.1, 1.0 + 0.6 * (1.0 - vA.z)), a * smoothstep(0.0, 0.25, k), 0.7); return; }
          float k = vB.w; if (k < 0.02) discard; vec3 t = normalize(vA.yzw), r = normalize(vec3(-t.z, 0.0, t.x)), u = cross(r, t), p = (vW - vB.xyz) / k, d = -V; vec2 o2 = vec2(dot(p, r) / SLIM, dot(p, u)), d2 = vec2(dot(d, r) / SLIM, dot(d, u));          // (it is worked out as if it were round)
          float dt = dot(d, t), A = max(dot(d2, d2), 1e-4), B = dot(o2, d2); if (B > 0.0) discard; float CC = dot(o2, o2), sA = sqrt(A), b0 = abs(o2.x * d2.y - o2.y * d2.x) / sA, rc = RC * (1.0 + 0.13 * sin(vA.x * 1.3 - time * 1.1) + 0.08 * sin(vA.x * 3.1 + time * 0.7)), ro0 = b0 / rc, px = fwidth(ro0), gy = -(vB.y - vF.z) / k;          // b0: how close the ray comes to the middle
          vec3 sum = vec3(0.0); float tr = 1.0, cov = 0.0; const float RAD[3] = float[3](0.590, 0.440, 0.325); bool core = b0 < rc; float tc = core ? (-B - sqrt(max(B * B - A * (CC - rc * rc), 0.0))) / A : 1e4;
        #ifdef WEAK
          const int S0 = 1;
        #else
          const int S0 = 0;
        #endif
          float trc = 1.0; for (int n = 0; n < 6; n++) { if (tr < 0.01) break; if (n < 4) trc = tr; int j = n < 3 ? n : 5 - n; if (j < S0) continue; float rr = RAD[j], q = B * B - A * (CC - rr * rr); if (q < 0.0) continue; float th = (-B + (n < 3 ? -1.0 : 1.0) * sqrt(q)) / A; if (th < 0.0) continue; vec2 h = o2 + d2 * th; if (h.y < gy) continue;
            vec2 nn = h / rr; float s = vA.x + dt * th * k, v = atan(nn.y, nn.x) / 6.2832 + 0.5, c = abs(dot(nn, d2)), thin = 1.0 / max(c, 0.16), e = (0.0011 * length(cameraPosition - vW) + 0.002) / (rr * 6.2832) * thin, lay_ = float(2 - j), ro = rr / RC;
            vec2 a1 = gas(s, v, j == 2 ? 13.0 : j == 1 ? 11.0 : 9.0, 3.0 + lay_ * 7.0, 2.3 - 0.6 * lay_, 0.13, e), a2 = gas(s + 5.0, v, j == 2 ? 41.0 : 31.0, 11.0 + lay_ * 5.0, 2.9 - 0.7 * lay_, 0.17, e); float part = smoothstep(0.22, 0.66, n2(vec2(s * 0.9 - time * 0.35 + 0.5 * sin(v * 6.2832), lay_ * 5.0 + 0.8 * cos(v * 6.2832))));
            float N = j == 0 ? 3.0 : 2.0, arm = 0.5 + 0.5 * sin(6.2832 * v * N + s * 1.068 * N + (j == 2 ? 0.0 : j == 1 ? 2.1 : 4.0) + time * (2.6 - 0.7 * lay_) * 1.4 + 1.6 * (part - 0.5)); arm = smoothstep(j == 2 ? 0.20 : 0.35, 0.95, arm);
            float m = (a1.x * a1.y * 1.35 + a2.x * a2.y * 0.60) * (0.05 + 1.20 * arm) * (0.30 + 0.80 * part) * (j == 2 ? 1.20 : j == 1 ? 0.95 : 0.75) * smoothstep(0.10, 0.85, k), hz = arm * (j == 2 ? 0.08 : j == 1 ? 0.03 : 0.012) * mix(1.0, 2.6, bright), a = 1.0 - exp(-(m * 1.8 * min(thin * 0.62, 3.0) + hz)), w = m / max(m + hz * 0.45, 1e-4); vec3 col = mix(heat(0.34, ro), heat((0.52 + 0.70 * a1.x * a1.y + 0.34 * a2.x * a2.y) * (j == 2 ? 1.10 : j == 1 ? 0.95 : 0.88), ro), w); sum += tr * a * col; tr *= 1.0 - a * 0.90; }
          float side_ = sign(o2.x * d2.y - o2.y * d2.x), pinch = 0.82 + 0.30 * sin(vA.x * 2.6 - time * 9.0) * sin(vA.x * 1.1 - time * 4.0), beam = exp(-pow(b0 / (0.052 * pinch), 2.0)), glow_ = exp(-b0 / (0.062 * pinch)), wide_ = exp(-b0 / mix(0.19, 0.36, bright)) * smoothstep(0.62, 0.30, b0), surge = 0.70 + 0.55 * n2(vec2(vA.x * 0.9 + time * 5.0, 5.0)) + 0.35 * n2(vec2(vA.x * 4.0 + time * 11.0, 8.0)), flick = 0.4 + 1.1 * n2(vec2(vA.x * 2.2 + time * 7.0, b0 * 16.0 * side_));
          { float a = 1.0 - exp(-(beam * 3.5 + glow_ * 2.4 + wide_ * mix(0.55, 2.3, bright))); sum += trc * (mix(color, vec3(1.0), mix(0.86, 0.55, bright)) * beam * 3.0 * surge + mix(color, vec3(1.0), 0.16) * glow_ * 1.35 * surge * flick + color * wide_ * mix(0.34, 0.13, bright) * (0.6 + 0.8 * flick));          // (on snow it burns in a dark haze, or nobody would see it)
            tr *= 1.0 - a; }          // the beam
          float a = 1.0 - tr, on = smoothstep(0.0, 0.25, k); if (a < 0.004) discard;
        #if SIDE == 1
          a *= mix(0.55, 0.80, bright); sum *= mix(0.55, 0.72, bright);
        #endif
          gl_FragColor = vec4(film(sum), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * on, a * on); }`,
    },
  };

  // ---------------------------------------------------------------- the light on the floor, and a line in the rider's colour along both edges
  const FLOOR_VS = `${VS} void main(){ float g = floor(head) - float(INST), s = clamp(g + q.y, tail, head); spot(s); float k = min(smoothstep(0.0, ends.x * 0.7, head - s) * smoothstep(0.0, ends.y, s - tail), room() * 3.0) * ON; vF = vec4(q.x, 0.0, 0.0, 0.0); vB = vec4(0.0); vA = vec4(s, q.z, k, 0.0);
      if (q.x < 0.5) vW = P + R * q.z * 0.56 * size * (0.2 + 0.8 * k) * step(0.001, k) + vec3(0.0, 0.02, 0.0);
      else { float a = q.z, k2 = grown(s); vec3 e = R * cos(a) * 0.80 + vec3(0.0, sin(a) * 1.34, 0.0); vW = P + e * k2 * size; vB = vec4(normalize(R * cos(a) / 0.80 + vec3(0.0, sin(a) / 1.34, 0.0)), 0.0); vA.z = k2; }
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
  const FLOOR_FS = `${FS} void main(){ vec3 c; float a, add = 0.0;
      if (vF.x > 0.5) { if (!gl_FrontFacing) discard; float f = clamp(dot(normalize(vB.xyz), normalize(cameraPosition - vW)), 0.0, 1.0); a = f * f * f * vA.z * mix(0.30, 0.12, bright) * HALO * smoothstep(0.0, 0.5, vB.y + 0.15); c = GLOW; add = 0.75; }
      else { float z = abs(vA.y), e = z - 0.88, ln = aa(abs(e) - 0.040), g = exp(-max(e, 0.0) * 3.0) * smoothstep(2.0, 1.2, z), f = 0.8 + 0.2 * n2(vec2(vA.x * 1.3 - time * 3.0, 3.0)); ln *= EDGE; c = mix(GLOW, mix(color, vec3(1.0), 0.35), ln); a = max(ln * 0.9, g * f * mix(0.34, 0.30, bright)) * vA.z; }
    #if SIDE > 0
      c = color;
    #endif
      if (a < 0.004) discard; gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add)); }`;

  const FAR = 42;                                                // metres: from how far away the lighter pile will do (a trail is 30 dots high there)
  const made = {};                                              // the piles: one for everybody
  function pile(THREE, id, low) {
    const key = id + (low ? 1 : 0); if (made[key]) return made[key]; const o = id === 'floor' ? (() => { const p = piece(); sheet(p, 0, 2, [-2, -0.95, -0.8, 0.8, 0.95, 2]); if (!low) sheet(p, 1, 2, [-0.25, 0.1, 0.5, 0.9, 1.25, 1.5708, 1.9, 2.25, 2.65, 3.05, 3.39]); return p; })() : LOOKS[id].pile(low);
    const at = v => new THREE.BufferAttribute(new Float32Array(v), 4);
    return (made[key] = { one: o.one || 0, all: o.i.length, q: at(o.v), more: o.a ? { qa: at(o.a), ...(o.b ? { qb: at(o.b) } : {}) } : {}, i: new THREE.BufferAttribute(new Uint16Array(o.i), 1), none: new THREE.BufferAttribute(new Float32Array(o.v.length / 4 * 3), 3) });
  }

  Object.assign(NT, {
    WIDE: Object.keys(LOOKS), LOOKS3D: LOOKS,
    wide: id => Object.prototype.hasOwnProperty.call(LOOKS, id),
    body(THREE, id, hex, { side = 0, low = false, size = 1, twin = null } = {}) {
      if (twin) ({ id, side, low, size } = twin.opt);
      const L = LOOKS[id], data = new Float32Array(CAP * 4), path = new THREE.DataTexture(data, SQ, SQ, THREE.RGBAFormat, THREE.FloatType), wear = (g, p, one) => { g.setAttribute('q', p.q); g.setAttribute('position', p.none); for (const k in p.more) g.setAttribute(k, p.more[k]); g.setIndex(p.i); if (p.one) g.setDrawRange(one ? p.one : 0, one ? p.all - p.one : p.one); return g; };      // gives a mesh its pile of pieces (without what is there only once)
      let now = twin ? twin.quality() : low;
      const was = twin && twin.mat.uniforms, own = { path: { value: path }, span: { value: new THREE.Vector2(0, 0) }, part: { value: new THREE.Vector2(0, 0) }, from: { value: 0 }, tip: { value: new THREE.Vector4() } }; let first = 0;          // the first point the card doesn't know yet
      const u = { ...(was || { color: { value: new THREE.Color(hex) }, tail: { value: 0 }, head: { value: 0 }, time: { value: 0 }, size: { value: size }, ends: { value: new THREE.Vector2(...(L.ends || [3.2, 7])) }, mine: { value: 0 }, bright: NT.bright }), ...own };
      const defines = { STYLE: NT.IDS.indexOf(id), SIDE: side, DS: L.DS.toFixed(3) }; if (low) defines.WEAK = 1; if (low && side !== 1 && !L.soft) defines.HARD = 1;
      const mat = new THREE.ShaderMaterial({ defines, uniforms: u, vertexShader: VS + L.vs.replace(/gl_InstanceID/g, 'INST'), fragmentShader: FS + L.fs, side: THREE.DoubleSide, transparent: side === 1 || !!L.soft, depthWrite: !L.soft, alphaToCoverage: !low && side !== 1 && !L.soft, premultipliedAlpha: !!L.soft, forceSinglePass: true });          // (soft: fire you can look into. It writes its colour already multiplied: see glow())
      const fm = new THREE.ShaderMaterial({ defines: { ...defines, GLOW: L.glow, EDGE: (L.edge === undefined ? 1 : L.edge).toFixed(2), HALO: (L.halo === undefined ? 1 : L.halo).toFixed(2) }, uniforms: u, vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      const mesh = new THREE.Group(); mesh.material = mat; mesh.renderOrder = 0;      // (a group draws nothing itself. Its order has to stay 0: the one of its parts counts)
      const STRETCH = low ? 72 : 36, FL = low ? 300 : 72, PER = Math.max(1, Math.round(STRETCH / L.DS)), LEN = PER * L.DS, parts = [], floors = [], wide = 3 + 1.5 * L.DS;          // a stretch: so many piles, so many metres; how far a piece may stand off the line
      const piece_ = (m, order, k, per) => { m.renderOrder = order; m.raycast = () => {}; m.visible = false; m.matrixAutoUpdate = false; m.onBeforeRender = (r, s, c, g, a) => { own.from.value = k * per; own.part.value.copy(m.userData.part); a.uniformsNeedUpdate = true; }; mesh.add(m); return m; };
      const make = (what, m, order, k, per) => { const ball = new THREE.Sphere(), g = [0, 1].map(l => { const q = wear(new THREE.InstancedBufferGeometry(), pile(THREE, what, !!l)); q.instanceCount = 0; q.boundingSphere = ball; return q; }), P = { ball, g, range: new THREE.Vector2(), m: piece_(new THREE.Mesh(g[+now], m), order, k, per) }; P.m.userData.part = P.range; return P; }, body = () => parts.push(make(id, mat, 1, parts.length, PER)), light = () => floors.push(make('floor', fm, 0.5, floors.length, FL));
      let once = null; if (pile(THREE, id, now).one) { const g = [0, 1].map(l => { const p = pile(THREE, id, !!l), o = wear(new THREE.InstancedBufferGeometry(), p, true); o.instanceCount = 1; return o; }); once = piece_(new THREE.Mesh(g[+now], mat), 1, 0, 0); once.g = g; once.frustumCulled = false; once.userData.part = own.span.value; }      // the pieces a trail has only once (the head of a dragon)
      while (parts.length < 300 / STRETCH) body(); while (floors.length < 300 / FL) light();          // (all of them right away: nothing new is made in the middle of a race)
      const at = i => data[i * 4 + 3], find = (d, a, b) => { while (b - a > 1) { const m = (a + b) >> 1; if (at(m) <= d) a = m; else b = m; } return a; };          // the last point not further than d metres
      // which stretches there are now, where each of them is, and how fine it has to be. Asked for right before every picture (three.js calls updateMatrixWorld then), so it also fits a replay, which has another head and tail
      const lay = () => {
        const a = own.span.value.x, b = own.span.value.y, on = b > a, H = on ? Math.min(u.head.value, at(b)) : 0, T = on ? Math.max(u.tail.value, at(a)) : 0, n = on && H > T ? Math.min(900, Math.ceil((H - T) / L.DS) + 1) : 0, nf = n ? Math.min(900, Math.ceil(H - T) + 1) : 0, eye = NT.eye; if (once) once.visible = n > 0;
        while (parts.length < n / PER) body(); while (floors.length < nf / FL) light();
        for (const [l, count, per, len] of [[parts, n, PER, LEN], [floors, nf, FL, FL]]) for (let k = 0; k < l.length; k++) {
          const P = l[k], c = Math.max(0, Math.min(per, count - k * per)); P.m.visible = c > 0; if (!c) continue;
          const i0 = Math.max(a, find(H - (k + 1) * len - 6, a, b)), i1 = Math.min(b, find(H - k * len + 6, a, b) + 1); P.range.set(i0, i1);
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const st = Math.max(1, (i1 - i0) >> 3); for (let i = i0; ; i += st) { if (i > i1) i = i1; const o = i * 4, x = data[o], y = data[o + 1] < -500 ? data[o + 1] + 1000 : data[o + 1], z = data[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; if (i === i1) break; }
          const B = P.ball; B.center.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.6, (z0 + z1) / 2); B.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + wide * u.size.value + 1;
          const g = P.g[now || (eye && !mesh.userData.warm && Math.hypot(B.center.x - eye.x, B.center.y - eye.y, B.center.z - eye.z) - B.radius > FAR) ? 1 : 0]; g.instanceCount = c; if (P.m.geometry !== g) P.m.geometry = g;
        }
      };
      const up = mesh.updateMatrixWorld; let set = false; mesh.matrixAutoUpdate = false; mesh.updateMatrixWorld = function (force) { if (!this.visible) return; lay(); if (force || !set || this.matrixWorldNeedsUpdate) { set = true; up.call(this, true); } };          // (it lies in the world, or in a piece of land that hardly ever moves: its parts have no places of their own)
      // behind the loading screen (js/bike.js, NR.warmUp): a short trail, so that the card draws every kind of piece once and nothing has to be prepared when the race starts
      mesh.userData.warmUp = on => {
        if (on) { mesh.userData.warm = { d: data.slice(0, 24), s: own.span.value.clone(), t: own.tip.value.clone(), h: u.head.value, l: u.tail.value }; for (let i = 0; i < 6; i++) data.set([i * 1.5, 0, 0, 500 + i * 1.5], i * 4); own.span.value.set(0, 5); own.tip.value.fromArray(data, 20); u.head.value = 507.5; u.tail.value = 500; path.needsUpdate = true; lay(); for (const l of [parts, floors]) l.slice(0, 2).forEach((P, k) => { P.range.set(0, 5); P.m.visible = true; P.m.geometry = P.g[l.length > 1 ? k : +now]; P.m.geometry.instanceCount = 2; }); }
        else { const w = mesh.userData.warm; mesh.userData.warm = null; data.set(w.d); own.span.value.copy(w.s); own.tip.value.copy(w.t); u.head.value = w.h; u.tail.value = w.l; path.needsUpdate = true; lay(); }
      };
      return {
        wide: true, cap: CAP, opt: { id, side, low, size }, mesh, mat, parts, ends: u.ends.value,
        put(i, x, y, z, d, gone) { const o = i * 4; x = Math.fround(x); y = Math.fround(gone ? y - 1000 : y); z = Math.fround(z); d = Math.fround(d); if (data[o] === x && data[o + 1] === y && data[o + 2] === z && data[o + 3] === d) return; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = d; if (i < first) first = i; },
        // Low or High while it is being ridden: only the pieces change, no new shader, so the picture doesn't stop. Without a value: what is on now
        quality(l) { if (l !== undefined && l !== now) { now = l; if (once) once.geometry = once.g[+l]; } return now; },
        follow(on) { u.mine.value = on ? 1 : 0; },               // is this the trail of the rider the camera follows?
        // after the last put: which points are there now
        show(a, b) { if (first < b) { path.needsUpdate = true; first = b; } own.span.value.set(a, Math.max(a, b)); own.tip.value.fromArray(data, Math.max(a, b) * 4); },
        count() { return parts.reduce((s, P) => s + (P.m.visible ? P.m.geometry.instanceCount : 0), 0); },          // piles there are now (for tests)
        dispose() { mesh.removeFromParent(); for (const P of [...parts, ...floors]) for (const g of P.g) g.dispose(); if (once) once.g.forEach(g => g.dispose()); mat.dispose(); fm.dispose(); path.dispose(); },
      };
    },
  });
  NT.IDS.push(...Object.keys(LOOKS).filter(id => !NT.IDS.includes(id)));
  Object.assign(NT.fx, {                                        // what flies off behind the bike (see js/trails.js)
    lightcore: { rate: 12, col: null,             grav: 0,    up: [0.2, 1.2], spread: 0.8, life: [0.3, 0.6] },
    silk: { rate: 9,  col: [1, 0.85, 0.5],   grav: -0.2, up: [0.2, 1],   spread: 1,   life: [0.6, 1.1] },
    synth: { rate: 10, col: [1, 0.3, 0.75],   grav: 0,    up: [0.3, 1.6], spread: 0.9, life: [0.4, 0.8] },
    riptide: { rate: 22, col: [0.85, 0.97, 1],  grav: 10,   up: [2, 4.2],   spread: 1.9, life: [0.35, 0.7] },
    quake: { rate: 18, col: [0.75, 0.72, 0.8], grav: 13,  up: [2, 5],     spread: 1.8, life: [0.35, 0.7] },
    mercury: { rate: 12, col: [0.9, 0.95, 1],   grav: 11,   up: [1.4, 3.4], spread: 1.2, life: [0.3, 0.6] },
    mecha: { rate: 16, col: null,             grav: 9,    up: [1.2, 3.4], spread: 2,   life: [0.2, 0.45] },
    ryu: { rate: 12, col: [1, 0.8, 0.35],   grav: -1.2, up: [0.6, 2],   spread: 1,   life: [0.6, 1.1] },
    wolves: { rate: 14, col: null,             grav: -0.4, up: [0.4, 1.8], spread: 1.2, life: [0.4, 0.8] },
    drones: { rate: 16, col: null,             grav: 6,    up: [0.6, 2.2], spread: 2,   life: [0.2, 0.45] },
    quantum: { rate: 14, col: null,             grav: 0,    up: [0.3, 1.6], spread: 1.2, life: [0.3, 0.6] },
    nano: { rate: 20, col: null,             grav: 3,    up: [0.8, 2.8], spread: 2,   life: [0.3, 0.6] },
    hoard: { rate: 18, col: [1, 0.78, 0.2],   grav: 12,   up: [2.2, 4.8], spread: 1.7, life: [0.4, 0.8] },
    phalanx: { rate: 14, col: [1, 0.72, 0.3],   grav: 11,   up: [1.6, 3.8], spread: 2,   life: [0.2, 0.45] },
    firestorm: { rate: 26, col: [1, 0.5, 0.12],   grav: -2.4, up: [1.2, 3.4], spread: 1.1, life: [0.4, 1] },
    zero: { rate: 20, col: [0.75, 0.94, 1],  grav: 5,    up: [1.2, 3.6], spread: 2,   life: [0.4, 0.9] },
    strike: { rate: 18, col: null,             grav: 5,    up: [1.2, 4],   spread: 2.4, life: [0.15, 0.38] },
    corona: { rate: 14, col: [1, 0.45, 0.10],  grav: -0.6, up: [0.6, 2.2], spread: 1.2, life: [0.5, 1.1] },
    horizon: { rate: 10, col: [1, 0.78, 0.5],   grav: 0,    up: [-0.4, 0.6], spread: 1.2, life: [0.4, 0.8] },
    rift: { rate: 10, col: null,             grav: 0,    up: [-0.3, 1], spread: 1.4, life: [0.4, 0.9] },
    blackfire: { rate: 20, col: null,             grav: -2.2, up: [1.0, 3.0], spread: 1.1, life: [0.4, 1.1] },
    quasar: { rate: 16, col: null,             grav: 0,    up: [-0.4, 0.8], spread: 1.6, life: [0.3, 0.7] },
  });
})();
