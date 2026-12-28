// =====================================================================
// Wide light trails: not a drawing on a thin wall (js/trails.js) but a body of its own, about 1.7 m across.
// The line that counts in a race (js/sim.js) is still the one in the middle, so a wide trail is worth no more and no less than a thin
// one: what looks solid stands on that line, only soft things (flames, foam, smoke, tips of crystals) reach out to the sides.
//   NRTrails.wide(id) -> is it one of these?
//   NRTrails.body(THREE, id, colorHex, { side, low, size, twin }) -> B
//     B.mesh   the body; the light it throws on the floor hangs below it
//     B.mat    its material: uniforms { color, tail, head, time } like every trail's
//     B.put(i, x, y, z, dist, gone)   point i of the line (gone: no wall there)      B.show(first, last)   the points to draw now
//     side: 1 a friend's, 2 an enemy's (team matches)    size: 1 = as in a race    twin: a second body with the colours and times of another
//   B.ends   { x, y }: metres it takes to grow behind the bike, and to sink at its end
//   B.quality(low) fewer pieces or all of them, at any time (low above decides about the shader: smooth edges or not)
//   B.follow(on)   the camera follows this rider: his trail never stands between it and his bike
// How it works: the points of the line are a small picture on the graphics card (`path`). A look is one little pile of pieces for one
// metre of trail; the card draws that pile once for every metre and puts each piece where that metre of the line runs. The processor
// only writes the few new points.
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
    uniform highp sampler2D path; uniform ivec2 span; uniform vec4 tip; uniform float tail, head, time, size, mine; uniform vec2 ends; uniform vec3 color;
    varying vec4 vA, vB; varying vec3 vW; flat varying vec4 vF;
    ${RND}
    vec4 pt(int i){ return i == span.y ? tip : texelFetch(path, ivec2(i & ${SQ - 1}, i >> ${Math.log2(SQ)}), 0); }          // (tip: the end behind the bike. It moves in every picture, the others stay where they are)
    vec3 xyz(vec4 v){ return vec3(v.x, v.y < -500.0 ? v.y + 1000.0 : v.y, v.z); }      // (a point without a wall is kept 1000 m further down)
    vec3 P, T, R; float ON;                                     // a spot on the line, the way it runs there, to its right, is there a wall
    void spot(float s){
      int a = span.x, b = span.y; for (int k = 0; k < 11; k++) { if (b - a < 2) break; int m = (a + b) / 2; if (pt(m).w <= s) a = m; else b = m; }
      vec4 A = pt(a), B = pt(b), Z = pt(max(a - 1, span.x)), Y = pt(min(b + 1, span.y)); vec3 pa = xyz(A), pb = xyz(B), pz = xyz(Z), py = xyz(Y), d = pb - pa, u = d, v = d;
      float h = max(B.w - A.w, 0.001), f = clamp((s - A.w) / h, 0.0, 1.0), f2 = f * f, f3 = f2 * f;
      if (a > span.x && dot(pa - pz, pa - pz) < 9.0) u = (pb - pz) * h / max(B.w - Z.w, 0.001);
      if (b < span.y && dot(py - pb, py - pb) < 9.0) v = (py - pa) * h / max(Y.w - A.w, 0.001);
      // two points far apart are the two ends of a portal. The body closes half a metre before it and opens half a metre behind it: no piece is
      // longer than that, so none of them can reach through to the other side (it would lie across the whole arena)
      vec3 g1 = pa - pz, g2 = py - pb; float e = min(dot(g1, g1) > 16.0 ? s - A.w : 9.0, dot(g2, g2) > 16.0 ? B.w - s : 9.0);
      ON = mix(step(-500.0, A.y), step(-500.0, B.y), f) * step(dot(d, d), 16.0) * smoothstep(0.52, 0.95, e);
      P = (2.0 * f3 - 3.0 * f2 + 1.0) * pa + (f3 - 2.0 * f2 + f) * u + (3.0 * f2 - 2.0 * f3) * pb + (f3 - f2) * v; T = mix(u, v, f);
      P = (modelMatrix * vec4(P, 1.0)).xyz; T = normalize(mat3(modelMatrix) * T + vec3(1e-5, 0.0, 0.0)); R = normalize(vec3(-T.z, 0.0, T.x));
    }
    // Nobody may lose sight of his bike because of a trail. A piece right in front of the camera makes room; and the trail of the rider the
    // camera follows (mine) stays below the line from the camera to his bike. On the ground it is under that line anyway; behind a jump or
    // a portal it hangs in the air where the camera comes along
    float room(){
      float k = smoothstep(1.3, 3.2, length(P + vec3(0.0, 1.0, 0.0) - cameraPosition)); if (mine < 0.5) return k;
      vec3 b = xyz(pt(span.y)); vec2 d = b.xz - cameraPosition.xz, e = P.xz - cameraPosition.xz; float L = max(dot(d, d), 1.0), u = dot(e, d) / L, off = abs(e.x * d.y - e.y * d.x) / sqrt(L);
      return min(k, mix(1.0, clamp((mix(cameraPosition.y, b.y + 0.4, u) - P.y) / 2.5, 0.0, 1.0) * smoothstep(1.7, 0.5, P.y - b.y), smoothstep(3.6, 2.0, off) * step(0.0, u) * step(u, 1.0)));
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
    mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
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

  // solids. A box and a ball: y z w are the corner itself (-1..1); no floor under a box
  const box = (o, id) => { const n = o.v.length / 4; for (let k = 0; k < 8; k++) o.v.push(id, k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1); for (const [a, b, c, d] of [[0, 2, 4, 6], [1, 3, 5, 7], [0, 1, 2, 3], [4, 5, 6, 7], [2, 3, 6, 7]]) quad(o, n + a, n + b, n + c, n + d); };
  const ball = (o, id, fine = 0) => { const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => v.map(x => x / Math.hypot(1, t))); let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    for (; fine > 0; fine--) { const G = [], M = {}, mid = (a, b) => { const k = Math.min(a, b) + '_' + Math.max(a, b); if (M[k] === undefined) { const v = P[a].map((x, i) => x + P[b][i]), l = Math.hypot(...v); M[k] = P.push(v.map(x => x / l)) - 1; } return M[k]; }; for (let k = 0; k < F.length; k += 3) { const [a, b, c] = [F[k], F[k + 1], F[k + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); G.push(a, x, z, b, y, x, c, z, y, x, y, z); } F = G; }
    const n = o.v.length / 4; for (const v of P) o.v.push(id, ...v); for (const k of F) o.i.push(n + k); };
  // rings of n corners one after the other: [x, y, z, how wide (z), how high (y)], closed at both ends
  const loft = (o, id, rings, n) => { const a = o.v.length / 4, m = rings.length; for (const [x, y, z, w, h] of rings) for (let k = 0; k < n; k++) { const t = (k + 0.5) / n * Math.PI * 2; o.v.push(id, x, y + Math.sin(t) * h, z + Math.cos(t) * w); } for (let r = 0; r < m - 1; r++) for (let k = 0; k < n; k++) { const e = (k + 1) % n; quad(o, a + r * n + k, a + r * n + e, a + (r + 1) * n + k, a + (r + 1) * n + e); }
    for (const r of [0, m - 1]) for (let k = 1; k < n - 1; k++) o.i.push(a + r * n, a + r * n + k, a + r * n + k + 1); };

  const LOOKS = {
    // ============ a fire as wide as a road: a glowing bed, and real flames standing in three rows. Each one shoots up, tears off and dies
    wildfire: {
      DS: 1, glow: 'vec3(1.0, 0.36, 0.05)',
      pile(low) { const o = piece(); sheet(o, 0, 2, [-1, -0.72, -0.4, 0, 0.4, 0.72, 1]); for (let k = 0; k < (low ? 5 : 8); k++) card(o, 1 + k, low ? 5 : 8); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x - 1.0, r1 = rnd(g, i), r2 = rnd(g, i + 20.0), r3 = rnd(g, i + 40.0), bed = step(q.x, 0.5), s = (g + (bed > 0.5 ? q.y : (i + r1) / q.w)) * DS; vF = vec4(q.x, g, 0.0, 0.0);
          spot(clamp(s, tail, head)); float k = grown(clamp(s, tail, head));                    // (looked up once for all: the search is the longest part of this program)
          if (bed > 0.5) { vA = vec4(s, q.z, k, 0.0); vW = P + R * q.z * 0.8 * size * (0.25 + 0.75 * k) * step(0.001, k) + vec3(0.0, (1.0 - q.z * q.z) * 0.34 * k * size, 0.0); }
          else {
            float L = time * (1.15 + 0.5 * r3) + r2 * 9.0, c = rnd(g * 5.0 + mod(floor(L), 97.0), i + 60.0), f = fract(L), z = (mod(i, 3.0) - 1.0) * 0.44 + (r1 - 0.5) * 0.3; k *= step(tail, s) * step(s, head - 0.15);
            float leap = 0.76 + 0.26 * sin(s * 0.5 - time * 3.1 + 1.6 * sin(s * 0.17)), H = mix(1.15, 2.35, c) * leap * (1.0 - 0.42 * abs(z)) * (0.45 + 0.55 * smoothstep(0.0, 0.25, f)) * k * size, W = mix(0.42, 0.6, r2) * (0.75 + 0.35 * leap) * (0.45 + 0.55 * k) * size * step(0.001, k);
            vec3 at = P + R * z * size * (0.35 + 0.65 * k); vW = at + side3(at) * q.y * W + vec3(0.0, (q.z * 1.06 - 0.06) * H, 0.0); vA = vec4(q.y, q.z, f, r3 * 20.0 + g); vB = vec4(W, H, c, r2);
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 heat(float d){ vec3 c = vec3(0.30, 0.012, 0.004); c = mix(c, vec3(0.95, 0.10, 0.012), cut(0.05, d)); c = mix(c, vec3(1.0, 0.33, 0.02), cut(0.16, d)); c = mix(c, vec3(1.0, 0.62, 0.05), cut(0.31, d)); return mix(c, vec3(1.0, 0.93, 0.52), cut(0.5, d)); }
        void main(){
          if (vF.x < 0.5) { float s = vA.x, z = vA.y, n = n2(vec2(s * 2.2 + time * 1.7, z * 2.4)), m = n2(vec2(s * 5.0 - time * 0.8, z * 5.0 + time * 1.2)); done(heat((1.0 - abs(z)) * 0.42 + 0.40 * n + 0.26 * m - 0.22), aa(abs(z) - 0.9 - 0.12 * m)); return; }
          vec2 p = vA.xy; float f = vA.z, e = vA.w, t = time * 1.5 + e * 3.1, y = p.y, bend = (0.3 * sin(y * 3.4 - t * 3.2 + e) + 0.34 * (vB.w - 0.5)) * y * y + 0.1 * sin(y * 9.0 - t * 5.0);
          float a = n2(vec2(p.x * 1.7 + e, y * 2.2 - t * 1.5)), b = n2(vec2(p.x * 3.6 - e, y * 4.6 - t * 2.5));
          float w = 0.66 * pow(max(1.0 - y, 0.0), 0.8) * (0.6 + 0.4 * smoothstep(0.0, 0.16, y)), Y2 = y / (0.52 + 0.2 * sin(t * 2.3 + e * 1.7)), sd = vB.w > 0.5 ? 1.0 : -1.0, d = w - abs(p.x - bend);
          d = max(d, 0.36 * pow(max(1.0 - Y2, 0.0), 0.8) - abs(p.x - sd * (0.40 + 0.22 * Y2 * Y2) - 0.10 * sin(Y2 * 5.0 - t * 4.0))) + ((a - 0.5) * 0.62 * (0.22 + y) + (b - 0.5) * 0.36 * y) * (1.0 - 0.94 * smoothstep(0.5, 0.97, y));          // a big tongue, and a small one beside it
          d -= 0.5 * smoothstep(0.95, 1.0, y) + 0.9 * smoothstep(0.84, 1.0, abs(p.x));          // (always to a point: nothing may touch the edge of its little picture)
          float gone = smoothstep(0.62, 1.0, f); d = min(d, (y - gone * 1.1 + 0.12 * (b - 0.5)) * 1.3 + 0.0) - gone * 0.08;         // it tears off below and burns up
          done(heat(d * 1.05 + 0.30 * (1.0 - y) * (1.0 - y) * step(0.0, d)), aa(-d)); }`,
    },

    // ============ a real wave: it swells, curls over, breaks and sinks, the whole length of the trail
    tsunami: {
      DS: 1, glow: 'mix(color, vec3(0.5, 0.9, 1.0), 0.4)',
      pile(low) {
        const o = piece(), calm = [[-0.92, 0], [-0.66, 0.1], [-0.4, 0.34], [-0.2, 0.66], [-0.04, 0.92], [0.1, 1], [0.22, 0.95], [0.3, 0.86], [0.36, 0.7], [0.44, 0.46], [0.6, 0.18], [0.92, 0]],
          curl = [[-0.94, 0], [-0.62, 0.15], [-0.36, 0.48], [-0.12, 0.82], [0.18, 1], [0.52, 0.98], [0.82, 0.76], [0.62, 0.75], [0.35, 0.64], [0.14, 0.38], [0.24, 0.11], [0.92, 0]];
        const at = (L, u) => { const x = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i, p = [i - 1, i, i + 1, i + 2].map(k => L[Math.max(0, Math.min(L.length - 1, k))]); return [0, 1].map(k => { const [a, b, c, d] = p.map(v => v[k]); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }); };
        const N = low ? 14 : 19, tab = [], lip = [...at(calm, 6 / 11), ...at(curl, 6 / 11)]; for (let c = 0; c <= N; c++) tab.push([...at(calm, c / N), ...at(curl, c / N)]);
        sheet(o, 0, 2, Array.from({ length: N + 1 }, (_, c) => c / N)); sheet(o, 1, low ? 2 : 4, [0, 0.5, 1]); for (let k = 0; k < (low ? 2 : 4); k++) card(o, 2 + k);
        o.a = []; o.b = []; for (let i = 0; i < o.v.length; i += 4) { const c = o.v[i] ? -1 : Math.round(o.v[i + 2] * N); o.a.push(...(c < 0 ? lip : tab[c])); o.b.push(...(c < 0 ? [0, 0, 0, 0] : tab[Math.min(c + 1, N)].map((v, k) => v - tab[Math.max(c - 1, 0)][k]))); }      // a: where it lies in the profile, calm and curled over; b: which way the profile runs there
        return o;
      },
      vs: `
        attribute vec4 qa, qb;
        float swell(float s){ return 0.5 + 0.5 * sin(s * 0.36 - time * 2.0 + 1.5 * sin(s * 0.13 + time * 0.5)); }
        vec2 prof(vec4 t, float s, float k, out float H, out float C){ float w = swell(s); H = mix(0.95, 2.05, w) * k * size; C = smoothstep(0.3, 0.8, w) * k; vec2 z = mix(t.xy, t.zw, C); return vec2(z.x * size * (0.3 + 0.7 * k) * step(0.001, k), z.y * H); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x - 2.0, r1 = rnd(g, i + 5.0), r2 = rnd(g, i + 25.0), drop = step(1.5, q.x), s0 = (g + mix(q.y, r1, drop)) * DS, s = clamp(s0, tail, head), H, C; vF = vec4(q.x, g, 0.0, 0.0);
          spot(s); float k = grown(s) * step(tail, s0) * step(s0, max(head, s0 * (1.0 - drop))); vec2 z = prof(qa, s, k, H, C);
          if (q.x < 0.5) {
            float H2, C2; vec2 z2 = prof(qa, s + 0.3, k, H2, C2), e = mix(qb.xy, qb.zw, C) * vec2(size * (0.3 + 0.7 * k), H);
            vW = P + R * z.x + vec3(0.0, z.y, 0.0); vec3 du = R * e.x + vec3(0.0, e.y, 0.0), ds = T * 0.3 + R * (z2.x - z.x) + vec3(0.0, z2.y - z.y, 0.0), n = cross(du, ds); vB = vec4(dot(n, n) > 1e-9 ? normalize(n) : vec3(0.0, 1.0, 0.0), C); vA = vec4(s, q.z, z.y / size, H / size);
          } else if (drop < 0.5) {                                                   // the fingers of foam on its lip
            float l = 0.5 * C * size; vW = P + R * (z.x + 0.03 + (0.16 - 0.10 * q.z) * q.z * size * C) + vec3(0.0, z.y + 0.03 - q.z * l, 0.0); vA = vec4(s, q.z, C, l); vB = vec4(0.0);
          } else {                                                                   // drops thrown off the crest
            float L = time * 1.25 + r2 * 7.0, f = fract(L), r3 = rnd(g + mod(floor(L), 61.0) * 7.0, i + 45.0), r = (0.05 + 0.075 * r3) * size * smoothstep(0.35, 0.7, C) * sqrt(max(0.0, 1.0 - f));
            vec3 at = P + R * (z.x - 0.2 * size + (0.15 + 0.7 * r3) * f * size) + T * (r2 - 0.5) * f + vec3(0.0, z.y + 0.1 + (1.5 * r3 * f - 2.0 * f * f) * size, 0.0), sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * r; vA = vec4(q.y, q.z * 2.0 - 1.0, 0.0, 0.0); vB = vec4(0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 foam = vec3(0.90, 0.97, 1.0), shade = mix(color, vec3(0.55, 0.78, 0.95), 0.62), inkc = color * 0.05 + vec3(0.004, 0.01, 0.03);
          if (vF.x > 1.5) { float d = length(vA.xy); done(mix(foam, inkc, cut(0.74, d)), aa(d - 0.96)); return; }
          if (vF.x > 0.5) {                                                           // each finger: a row of round tips, bent a little
            float s = vA.x + 0.12 * sin(vA.y * 3.0 + vA.x), y = vA.y * vA.w, d = 9.0; for (int k = 0; k < 2; k++) { float w = 0.17 + 0.06 * float(k), x = s / w + float(k) * 0.37, i = floor(x), r = rnd(i, 7.0 + float(k)), l = (0.25 + 0.75 * r) * vA.w * (0.75 + 0.25 * sin(time * 5.0 + r * 20.0)), X = (fract(x) - 0.5) * w; d = min(d, length(vec2(X, max(0.0, y - l + 0.07))) - 0.035 - 0.03 * r - 0.03 * (1.0 - y / max(l, 0.01))); }
            done(mix(mix(foam, shade, cut(0.35, vA.y)), inkc, cut(-0.013, d)), aa(d) * step(0.05, vA.z)); return; }
          float s = vA.x, u = vA.y, y = vA.z, C = vB.w, L = dot(normalize(vB.xyz) * (gl_FrontFacing ? 1.0 : -1.0), vec3(-0.36, 0.82, 0.46)), r = sin(u * 7.0 + s * 0.9);          // (all its unevenness is made of a few sines: noise would cost three times as much, and a pause the first time)
          float a = 0.5 + 0.5 * sin(s * 0.8 + 2.2 * r), b = 0.5 + 0.30 * sin(s * 4.1 - time * 2.2 + 3.0 * r) + 0.20 * sin(s * 9.7 + u * 23.0 + time * 1.7), m = 0.5 + 0.5 * sin(s * 17.0 - time * 5.0 + 4.0 * b);
          vec3 deep = mix(vec3(0.004, 0.030, 0.150), color * 0.12, 0.18), mid = mix(vec3(0.004, 0.140, 0.480), color * 0.55, 0.18), lite = mix(vec3(0.06, 0.50, 0.86), color, 0.18);
          float tone = 0.34 * y + 0.24 * L + 0.16 * a; vec3 c = mix(mix(deep, mid, cut(0.24, tone)), lite, cut(0.56, tone) * 0.6);
          float up = clamp(y / vA.w, 0.0, 1.0), q = s * 1.7 + 2.6 * u + 0.55 * sin(u * 6.0 + s * 0.4) + 0.35 * a + time * 0.55, w = abs(fract(q) - 0.5), w2 = abs(fract(q * 2.0 + 0.3) - 0.5);          // lines that climb its back and follow the curl, as on an old print
          c = mix(c, deep, aa(w2 - 0.12 * (1.0 - up)) * 0.55); c = mix(c, mix(lite, foam, 0.55), aa(w - 0.10 * (1.0 - up) - 0.02));
          float top = u - (0.485 - 0.07 * b - 0.05 * m - 0.05 * C), low_ = (0.60 + 0.035 * b + 0.02 * m) - u, cap = min(top, low_) * 6.0, foot = max(0.055 + 0.05 * b - u, u - 0.945 + 0.06 * b) * 7.0, fo = max(cap, foot);      // foam on the crest and at both feet
          c = mix(c, inkc, cut(-0.10, fo) * 0.75); c = mix(c, mix(shade, foam, cut(0.10 + 0.5 * (0.5 - m), fo) * (1.0 - 0.8 * cut(0.62, b * a + 0.25 * m))), cut(0.0, fo)); done(c, 1.0); }`,
    },

    // ============ clouds of smoke in the rider's colour: fire at the exhaust, then puff on puff, rolling and heaving
    nitro: {
      DS: 1, glow: 'color',
      pile(low) { const o = piece(), n = low ? 5 : 8; for (let k = 0; k < n; k++) card(o, 1 + k, n); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x - 1.0, r1 = rnd(g, i), r2 = rnd(g, i + 20.0), r3 = rnd(g, i + 40.0), s = (g + (i + r1) / q.w) * DS, lead = head - s; vF = vec4(q.x, g, r3, r2);
          spot(clamp(s, tail, head)); float k = grown(s) * step(tail, s) * step(s, head - 0.1), row = mod(i, 3.0) - 1.0, up = fract(i * 0.618 + r1 * 0.3), heave = 0.5 + 0.5 * sin(s * 0.42 - time * 2.2 + 1.4 * sin(s * 0.15));
          float r = mix(0.38, 0.70, r2 * r2) * (0.8 + 0.3 * heave) * (1.0 - 0.22 * abs(row)) * (0.34 + 0.66 * k) * step(0.001, k) * size, z = row * 0.33 + (r1 - 0.5) * 0.16, y = r * 0.86 + (up * (0.42 + 0.5 * heave) + 0.12 * sin(time * (1.4 + r3) + r2 * 6.28) * (0.3 + up)) * k * size;
          vec3 at = P + R * z * size * (0.3 + 0.7 * k) + vec3(0.0, y, 0.0), sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * r * 1.16;
          vA = vec4(q.y * 1.16, (q.z * 2.0 - 1.0) * 1.16, lead, r); vB = vec4(y + (q.z * 2.0 - 1.0) * r, heave, r1, k);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec2 p = vA.xy, l = (p - vec2(0.0, -0.04)) / 0.72; float e = vF.z * 6.28, spin = time * (0.25 + 0.35 * vF.w) * (vF.z > 0.5 ? 1.0 : -1.0) + e, d = length(p) - 0.70, w = n2(p * 1.6 + vec2(e, -time * 0.6)), hot = 1.0 - smoothstep(1.0, 5.5, vA.z), h = clamp(vB.x / 1.7, 0.0, 1.0), back = 0.0;
          for (int k = 0; k < 5; k++) { float a = spin + float(k) * 1.2566 + 0.5 * sin(float(k) * 2.4 + e), r = 0.42 + 0.15 * sin(float(k) * 1.7 + e * 2.0); vec2 c = vec2(cos(a), sin(a)) * (0.95 - r); float q = length(p - c) - r; if (q < d && length(p) > 0.64) { l = (p - c) / r; back = 0.12; } d = min(d, q); }          // one big cloud, a few smaller ones behind it
          vec3 lite = mix(color, vec3(1.0), 0.64), mid = mix(color, vec3(1.0), 0.30), dark = mix(color, vec3(1.0), 0.04) * 0.80, deep = color * vec3(0.46, 0.36, 0.44) + vec3(0.004, 0.004, 0.02);
          float o = length(l - vec2(-0.24, 0.36)) + back + 0.34 * (0.5 - h) + 0.16 * (w - 0.5);                 // round shadows: light from above falls on every lump, and the lower ones lie in the shade of the others
          vec3 c = mix(lite, mid, cut(0.66, o)); c = mix(c, dark, cut(1.02, o)); c = mix(c, deep, cut(1.34, o));
          vec2 u = p - vec2(0.10, -0.12); float a2 = mod(atan(u.y, u.x) + spin * 1.6, 6.2832), sw = abs(length(u) - 0.13 - 0.045 * a2); c = mix(c, dark, aa(sw - 0.017) * step(1.4, a2) * step(vF.w, 0.5) * step(length(p), 0.62));          // a curl in some of them
          vec3 fire = mix(mix(vec3(0.10, 0.25, 1.0), vec3(0.35, 0.85, 1.0), cut(0.10, -d + 0.2 * w)), vec3(1.0), cut(0.42, -d + 0.2 * w)); c = mix(c, fire, cut(0.42, hot + 0.35 * (w - 0.5)));
          c = mix(c, deep * 0.8, cut(-0.026, d) * (1.0 - step(0.5, hot))); done(c, aa(d)); }`,
    },

    // ============ crystals: they shoot up out of the ground behind the bike, big ones in the middle, small ones leaning out
    crystals: {
      DS: 0.72, glow: 'color',
      pile(low) {
        const o = piece(), S = low ? [[6, 0], [4, 1], [4, 2]] : [[6, 0], [6, 1], [6, 2], [4, 3], [4, 4], [4, 5]];
        for (const [n, id] of S) { const a = o.v.length / 4; for (let k = 0; k < n; k++) { o.v.push(id, k / n, 0, n); } for (let k = 0; k < n; k++) o.v.push(id, k / n, 1, n); o.v.push(id, 0, 2, n); for (let k = 0; k < n; k++) { const m = (k + 1) % n; quad(o, a + k, a + m, a + n + k, a + n + m); o.i.push(a + n + k, a + n + m, a + 2 * n); } }
        return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, i), r2 = rnd(g, i + 20.0), r3 = rnd(g, i + 40.0), s = (g + 0.5 + (r1 - 0.5) * 0.9) * DS, sd = i < 0.5 ? (r2 - 0.5) * 0.3 : (mod(i, 2.0) < 0.5 ? 1.0 : -1.0); spot(clamp(s, tail, head));
          float lead = head - s - 0.5 - 1.6 * r3, t = clamp(lead / (ends.x * 0.62), 0.0, 1.0), pop = 1.0 + 2.2 * pow(t - 1.0, 3.0) + 1.2 * pow(t - 1.0, 2.0), k = min(pop * step(0.0, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s);      // it overshoots a little
          float big = i < 0.5 ? 1.0 : i < 2.5 ? 0.66 : 0.4, wave = 0.80 + 0.2 * sin(s * 0.55 - time * 2.4 + r3), H = mix(1.35, 2.05, r3) * big * wave * k * size, W = mix(0.17, 0.25, r2) * (0.45 + 0.55 * big) * smoothstep(0.0, 0.4, k) * size;
          float tilt = i < 0.5 ? (r2 - 0.5) * 0.35 : sd * (i < 2.5 ? mix(0.22, 0.42, r1) : mix(0.55, 0.85, r1)), lean = (r3 - 0.5) * 0.7, a = (q.y + r1) * 6.2832;
          vec3 up = normalize(vec3(0.0, 1.0, 0.0) + R * tan(tilt) + T * lean), ax = normalize(cross(up, T)), az = cross(ax, up), foot = P + R * (i < 0.5 ? sd : sd * (i < 2.5 ? 0.22 : 0.42)) * size;
          float rad = q.z < 0.5 ? 0.78 : q.z < 1.5 ? 1.0 : 0.0, hy = q.z < 0.5 ? -0.12 : q.z < 1.5 ? 0.62 + 0.14 * rnd(g, i + 60.0 + floor(q.y * q.w)) : 1.0;
          vW = foot + up * hy * H + (ax * cos(a) + az * sin(a)) * rad * W; vA = vec4(q.z > 1.5 ? vec2(0.0) : vec2(cos(a - r1 * 6.2832), sin(a - r1 * 6.2832)) * rad, hy, H / size); vB = vec4(W / size, r1, r3, big); vF = vec4(i, g, q.w, r2);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        vec3 turn(vec3 c, float a){ const vec3 k = vec3(0.57735); return max(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a)), 0.0); }
        void main(){
          vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, cameraPosition - vW) < 0.0) N = -N; float L = dot(N, normalize(vec3(-0.45, 0.75, 0.5))), n = vF.z, a = fract(atan(vA.y, vA.x) / 6.2832 + 1.0) * n, x = fract(a), rho = length(vA.xy), y = vA.z;
          vec3 tint = turn(color, 0.12 - 0.42 * vF.w), dark = tint * vec3(0.20, 0.09, 0.16) + vec3(0.006, 0.004, 0.03), mid = tint * vec3(0.66, 0.40, 0.56), lite = mix(tint, vec3(1.0), 0.32), top = mix(tint, vec3(1.0), 0.80);
          float v = L + 0.22 * (rnd(floor(a), vF.y + vF.x * 9.0) - 0.5); vec3 c = mix(dark, mid, cut(-0.12, v)); c = mix(c, lite, cut(0.28, v)); c = mix(c, top, cut(0.68, v));
          c += tint * 1.1 * pow(clamp(1.0 - y * 1.15, 0.0, 1.0), 2.0) * (0.75 + 0.25 * sin(time * 3.0 + vF.y));                                   // it glows from the ground up
          float e = min(x, 1.0 - x) * rho * 6.2832 / n * vB.x, ln = aa(e - 0.011) * smoothstep(0.02, 0.2, rho); c = mix(c, mix(tint, vec3(1.0), 0.88), ln * 0.85);          // light on the edges
          float b = y * vA.w * 0.9 + x * 0.22 - fract(time * 0.33 + vB.z + vF.y * 0.02) * 5.0; c = mix(c, vec3(1.0), aa(abs(b) - 0.05) * 0.75);                                                    // a glint runs up
          done(c, 1.0); }`,
    },

    // ============ the tunnel of a jump to light speed: a white beam, bands of light spinning round it, rings flying past
    warp: {
      DS: 1.2, glow: 'color',
      pile(low) {
        const o = piece(), R = low ? 3 : 5; for (let b = 0; b < 5; b++) sheet(o, 0, R, low ? [-1, 0, 1] : [-1, -0.4, 0.4, 1], b); sheet(o, 1, 3, [0, 1, 2, 3, 4, 5, 6].map(k => k / 6));
        { const n = o.v.length / 4, S = low ? 20 : 32; for (let k = 0; k <= S; k++) for (const z of [0, 1]) o.v.push(2, k / S, z, 0); for (let k = 0; k < S; k++) quad(o, n + k * 2, n + k * 2 + 1, n + k * 2 + 2, n + k * 2 + 3); }
        return o;
      },
      vs: `
        float wide(float s, float k){ return (0.66 + 0.13 * sin(s * 0.5 - time * 3.0 + sin(s * 0.19))) * (0.22 + 0.78 * k) * step(0.001, k); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID); vF = vec4(q.x, g, q.w, 0.0); vB = vec4(0.0);
          float s = clamp((g + (q.x < 1.5 ? q.y : 0.0)) * DS, tail, head), k; spot(s); k = grown(s); float Rr = wide(s, k), y0 = 0.12 + 0.86 * k * (Rr + 0.10) / 0.76; vec3 U = normalize(cross(R, T));
          if (q.x < 0.5) { float a = s * 1.05 + time * 6.0 + q.w * 1.2566 + q.z * 0.45, r = Rr * (1.03 - 0.06 * q.z); vW = P + (vec3(0.0, y0, 0.0) + (R * cos(a) + U * sin(a)) * r) * size + T * q.z * 0.12 * size; vA = vec4(s, q.z, k, a); vB = vec4(R * cos(a) + U * sin(a), 0.0); }
          else if (q.x < 1.5) { float a = q.z * 6.2832, r = (0.13 + 0.05 * sin(s * 2.1 - time * 16.0)) * (0.4 + 0.6 * k) * step(0.001, k); vec3 n = R * cos(a) + U * sin(a); vW = P + (vec3(0.0, y0, 0.0) + n * r) * size; vA = vec4(s, 0.0, k, 0.0); vB = vec4(n, 0.0); }
          else { float on = step(mod(g, 4.0), 0.5) * step(tail, g * DS) * step(g * DS, head), a = q.y * 6.2832, r = (Rr + 0.24 * k) * on * (0.84 + 0.2 * q.z); vW = P + (vec3(0.0, y0, 0.0) + (R * cos(a) + U * sin(a)) * r) * size; vA = vec4(q.y, q.z, k, 0.0); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 hot = mix(color, vec3(1.0), 0.66), deep = color * 0.40 + vec3(0.02, 0.0, 0.07);
          if (vF.x > 1.5) { float e = abs(vA.y - 0.5); done(mix(mix(color, hot, 0.35), vec3(1.0), aa(e - 0.20)), 1.0); return; }
          if (vF.x > 0.5) { float f = abs(dot(normalize(vB.xyz), normalize(cameraPosition - vW))); done(mix(mix(color, hot, 0.3), vec3(1.0), cut(0.40, f)), 1.0); return; }
          float s = vA.x, v = vA.y, id = vF.z, run = s * 0.15 + time * 0.9 + id * 0.43, x = fract(run), w = smoothstep(0.0, 0.25, x) * smoothstep(1.0, 0.75, x);          // a swoosh: pointed at both ends, the next one follows
          float d = abs(v) - w, y = v / max(w, 0.05), side = dot(vB.xyz, cameraPosition - vW); vec3 c = mix(deep, color, cut(-0.62, y + 0.12 * sin(s * 5.0 + id * 3.0)));
          if (side > 0.0) { c = mix(c, hot, cut(0.05, y + 0.14 * sin(s * 4.0 - time * 9.0 + id))); c = mix(c, vec3(1.0), cut(0.58, y)); } else c = mix(color * 0.42 + vec3(0.02, 0.0, 0.07), mix(color, hot, 0.25), cut(0.35, y));          // outside: white-hot along one edge; the far side, seen from within: darker
          done(c, aa(d)); }`,
    },

    // ============ a night city that shoots up out of the ground: towers in the middle, low houses on both sides, lit windows, neon signs
    skyline: {
      DS: 1.5, glow: 'color',
      pile(low) { const o = piece(); for (let k = 0; k < (low ? 4 : 6); k++) box(o, k); box(o, 9); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, mast = step(8.5, i), j = mast > 0.5 ? 0.0 : i, r1 = rnd(g, j), r2 = rnd(g, j + 20.0), r3 = rnd(g, j + 40.0), mid = step(j, 0.5), gap = step(0.5, j) * step(j, 1.5), sd = mod(j, 2.0) < 0.5 ? 1.0 : -1.0;
          float s = (g + (mid > 0.5 ? 0.5 : gap > 0.5 ? 0.02 : 0.14 + 0.72 * fract(j * 0.41 + 0.2 * r1))) * DS; spot(clamp(s, tail, head));
          float lead = head - s - 0.6 - 1.4 * r2, t = clamp(lead / (ends.x * 0.7), 0.0, 1.0), pop = 1.0 + 2.4 * pow(t - 1.0, 3.0) + 1.4 * pow(t - 1.0, 2.0), k = min(pop * step(0.0, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s);      // (up it goes, a little too far, and back)
          float H = (mid > 0.5 ? mix(1.35, 2.25, r3) : gap > 0.5 ? mix(0.7, 1.15, r3) : mix(0.40, 1.05, r3)) * (0.965 + 0.035 * sin(time * 5.0 + g * 1.7 + j)) * k, W = mid > 0.5 ? mix(0.23, 0.30, r1) : gap > 0.5 ? 0.22 : mix(0.15, 0.21, r1), L = mid > 0.5 ? mix(0.26, 0.36, r2) : gap > 0.5 ? 0.24 : mix(0.17, 0.25, r2), base = 0.0; W *= smoothstep(0.0, 0.25, k); L *= smoothstep(0.0, 0.25, k);
          if (mast > 0.5) { base = H; H = 0.42 * k * step(0.35, r1); W = L = 0.016 * step(0.001, H); }
          vec3 F = normalize(vec3(T.x, 0.0, T.z)), l = vec3(q.y * W, base + (q.z * 0.5 + 0.5) * H, q.w * L);
          vW = P + (R * (l.x + (mid + gap > 0.5 ? 0.0 : sd * mix(0.44, 0.60, r2))) + vec3(0.0, l.y, 0.0) + F * l.z) * size; vA = vec4(l, base + H); vB = vec4(W, L, r1, r2); vF = vec4(i, g, r3, k);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 l = vA.xyz, N = normalize(cross(dFdx(vW), dFdy(vW))), n = abs(normalize(cross(dFdx(l), dFdy(l)) + vec3(0.0, 1e-9, 0.0))), neon = mix(color, vec3(1.0), 0.45); if (dot(N, cameraPosition - vW) < 0.0) N = -N; float li = dot(N, normalize(vec3(-0.45, 0.75, 0.5)));
          if (vF.x > 8.5) { done(l.y > vA.w - 0.07 ? mix(vec3(0.5, 0.02, 0.03), vec3(1.0, 0.25, 0.2), step(0.0, sin(time * 4.0 + vF.y))) : vec3(0.05, 0.05, 0.10), 1.0); return; }
          vec3 wall = mix(vec3(0.030, 0.034, 0.105), color * 0.22, 0.30) * mix(0.75, 1.7, cut(0.12, li)) * (0.8 + 0.4 * vF.z); if (n.y > 0.7) { float e = max(abs(l.x) / vB.x, abs(l.z) / vB.y); done(mix(wall * 1.5, neon, cut(0.80, e)), 1.0); return; }
          float side = step(n.z, n.x), u = side > 0.5 ? l.z : l.x, hw = side > 0.5 ? vB.y : vB.x, y = l.y; vec2 w = vec2(u / 0.105 + 0.5 * step(0.5, vB.z), y / 0.135), c = floor(w), f = fract(w) - 0.5; float r = rnd(c.x + side * 31.0 + vF.x * 7.0, c.y + vF.y * 13.0), in_ = aa(max(abs(f.x) - 0.30, abs(f.y) - 0.31)) * step(abs(u), hw - 0.03) * step(0.10, y) * step(y, vA.w - 0.10);
          float on = step(0.40, fract(r * 7.0 + floor(time * 0.23 + r * 9.0) * 0.37)); vec3 lit = r > 0.86 ? neon : mix(vec3(1.0, 0.70, 0.26), vec3(1.0, 0.93, 0.70), step(0.45, r)); vec3 col = mix(wall, mix(wall * 1.9 + vec3(0.01, 0.015, 0.05), lit, on), in_);
          if (vB.z > 0.5 && vF.x < 1.5) { float z = abs(u - 0.45 * hw) - 0.030, h = max(z, abs(y - vA.w * 0.62) - vA.w * 0.24); col = mix(col, vec3(0.01, 0.01, 0.03), aa(h - 0.018)); col = mix(col, mix(color, vec3(1.0), 0.25 + 0.6 * step(0.5, fract(y * 7.0 - time * 1.4))), aa(h)); }          // a neon sign down the front
          col = mix(col, neon, cut(vA.w - 0.030, y)); col = mix(col, vec3(0.005, 0.005, 0.02), cut(hw - 0.010, abs(u))); col += color * 0.75 * pow(clamp(1.0 - y * 1.9, 0.0, 1.0), 2.0); done(col, 1.0); }`,
    },

    // ============ a chain as thick as a man: links that really hang in each other, spikes on them, red hot where you have just been
    chains: {
      DS: 1.2, glow: 'vec3(1.0, 0.28, 0.05)',
      pile(low) {
        const o = piece(), N = low ? 12 : 22, M = low ? 5 : 8; for (let a = 0; a <= N; a++) for (let b = 0; b <= M; b++) o.v.push(0, a / N, b / M, 0); for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const k = a * (M + 1) + b; quad(o, k, k + 1, k + M + 1, k + M + 2); }
        for (let k = 0; k < 4; k++) { const n = o.v.length / 4; for (let c = 0; c < 4; c++) o.v.push(1 + k, c / 4, 0, 0); o.v.push(1 + k, 0, 1, 0); for (let c = 0; c < 4; c++) o.i.push(n + c, n + (c + 1) % 4, n + 4); } return o;
      },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), s = (g + 0.5) * DS, r1 = rnd(g, 3.0); spot(clamp(s, tail, head)); float k = grown(s) * step(tail, s) * step(s, head - 0.3), z = size * (0.66 + 0.34 * k) * step(0.001, k) * smoothstep(0.2, 1.7, head - s) * smoothstep(0.0, 2.5, s - tail);
          vec3 U = normalize(cross(R, T)); float a0 = mod(g, 2.0) * 1.5708 + 0.30 * sin(g * 0.9 + time * 1.7); vec3 A = R * cos(a0) + U * sin(a0), B = cross(T, A), C = P + vec3(0.0, (0.66 + 0.13 * sin(s * 0.55 - time * 2.6)) * (0.35 + 0.65 * k) * size, 0.0), n;
          if (q.x < 0.5) { float a = q.y * 6.2832, b = q.z * 6.2832; vec3 d = T * cos(a) + A * sin(a), c = T * (0.36 * cos(a) + 0.36 * clamp(cos(a) * 3.0, -1.0, 1.0)) + A * 0.36 * sin(a); n = d * cos(b) + B * sin(b); vW = C + (c + n * 0.118) * z; vA = vec4(a, b, head - s, s); }
          else { float i = q.x - 1.0, sd = mod(i, 2.0) < 0.5 ? 1.0 : -1.0, a = q.y * 6.2832 + 0.785; vec3 D = A * sd, foot = T * (i < 1.5 ? 0.24 : -0.24) + D * 0.43; n = T * cos(a) + B * sin(a); vW = C + (foot + D * q.z * 0.42 + n * 0.095 * (1.0 - q.z)) * z * step(-0.35, D.y); n = normalize(n + D * 0.4); vA = vec4(0.0, q.z, head - s, s); }
          vB = vec4(n, r1); vF = vec4(q.x, g, k, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 N = normalize(vB.xyz), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float li = dot(N, normalize(vec3(-0.45, 0.75, 0.5))), n = n2(vec2(vA.x * 2.6 + vF.y * 3.1, vA.y * 1.6 + vF.y)), m = n2(vec2(vA.x * 7.0 - time * 0.7, vA.y * 4.0 + vF.y * 1.7));
          vec3 iron = mix(vec3(0.035, 0.034, 0.058), vec3(0.125, 0.125, 0.180), cut(-0.05, li + 0.3 * (n - 0.5))); iron = mix(iron, vec3(0.30, 0.31, 0.41), cut(0.45, li + 0.25 * (n - 0.5))); iron = mix(iron, vec3(0.80, 0.84, 0.95), cut(0.93, li));
          float x = fract(vA.w * 0.055 + time * 0.55), pulse = smoothstep(0.0, 0.10, x) * smoothstep(0.34, 0.12, x), hot = smoothstep(19.0, 1.0, vA.z) * 0.86 + pulse * 0.55 + (vF.x > 0.5 ? 0.25 * vA.y : 0.0), e = hot + 0.55 * (m - 0.5) + 0.35 * (n - 0.5) - 0.26 * li;
          vec3 c = mix(iron, vec3(0.42, 0.015, 0.004), cut(0.26, e)); c = mix(c, vec3(0.95, 0.10, 0.010), cut(0.42, e)); c = mix(c, vec3(1.0, 0.40, 0.03), cut(0.66, e)); c = mix(c, vec3(1.0, 0.86, 0.38), cut(1.0, e));
          c = mix(c, vec3(0.004, 0.003, 0.010), cut(0.74, 1.0 - dot(N, V)) * step(e, 0.66) * step(vF.x, 0.5)); done(c, 1.0); }`,
    },

    // ============ the skeleton of a dragon: ribs like the arches of a hall, a cold light inside, and a skull that snaps at your back wheel
    bonedragon: {
      DS: 0.66, glow: 'color',
      pile(low) {
        const o = piece(), G = low ? 4 : 6, D = low ? 5 : 9; ball(o, 0, low ? 0 : 1); { const n = o.v.length / 4; for (let c = 0; c < 4; c++) o.v.push(1, c / 4, 0, 0); o.v.push(1, 0, 1, 0); for (let c = 0; c < 4; c++) o.i.push(n + c, n + (c + 1) % 4, n + 4); }
        for (const id of [2, 3]) { const n = o.v.length / 4; for (let t = 0; t <= D; t++) for (let b = 0; b <= G; b++) o.v.push(id, t / D, b / G, 0); for (let t = 0; t < D; t++) for (let b = 0; b < G; b++) { const k = n + t * (G + 1) + b; quad(o, k, k + 1, k + G + 1, k + G + 2); } }
        sheet(o, 4, 2, Array.from({ length: G + 1 }, (_, c) => c / G));
        // the skull. x: forwards, y: up, z: to the right (m). 10: skull, 11: lower jaw, 12: horns
        loft(o, 10, [[-0.62, 0.10, 0, 0.20, 0.20], [-0.30, 0.20, 0, 0.36, 0.30], [0.02, 0.21, 0, 0.37, 0.25], [0.24, 0.10, 0, 0.23, 0.17], [0.66, 0.06, 0, 0.20, 0.13], [0.94, 0.02, 0, 0.13, 0.09]], low ? 6 : 8);
        loft(o, 11, [[-0.42, -0.16, 0, 0.27, 0.07], [0.10, -0.24, 0, 0.21, 0.07], [0.62, -0.23, 0, 0.15, 0.06], [0.84, -0.19, 0, 0.08, 0.04]], low ? 5 : 6);
        for (const z of [-1, 1]) { loft(o, 12, [[-0.26, 0.40, z * 0.20, 0.085, 0.085], [-0.52, 0.62, z * 0.34, 0.066, 0.066], [-0.86, 0.72, z * 0.42, 0.040, 0.040], [-1.16, 0.64, z * 0.44, 0.004, 0.004]], 5); loft(o, 12, [[0.02, 0.38, z * 0.20, 0.055, 0.055], [-0.12, 0.56, z * 0.25, 0.034, 0.034], [-0.30, 0.66, z * 0.27, 0.004, 0.004]], 4); }
        for (const [id, y, d] of [[10, -0.05, -1], [11, -0.17, 1]]) for (let k = 0; k < (low ? 3 : 5); k++) for (const z of [-1, 1]) { const x = 0.24 + k * (low ? 0.26 : 0.145), w = 0.17 - 0.09 * (x - 0.24), h = (k === 3 || (low && k === 2) ? 0.21 : 0.13) * d, n = o.v.length / 4; for (const [a, b] of [[-0.036, -0.022], [0.036, -0.022], [0, 0.036]]) o.v.push(id, x + a, y, z * w + b); o.v.push(id, x, y + h, z * w); o.i.push(n, n + 1, n + 3, n + 1, n + 2, n + 3, n + 2, n, n + 3); }
        return o;
      },
      vs: `
        float high(float s){ return 1.24 + 0.20 * sin(s * 0.50 - time * 3.0); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, skull = step(9.5, i); vA = vB = vec4(0.0); vF = vec4(i, g, 0.0, 0.0);
          if (skull > 0.5 && gl_InstanceID > 0) { vW = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }          // (there is only one)
          float core = step(3.5, i) * step(i, 4.5), s = skull > 0.5 ? max(head - 7.0, tail) : core > 0.5 ? clamp((g + q.y) * DS, tail, head) : (g + 0.5) * DS; spot(clamp(s, tail, head));
          float k = grown(s) * step(tail, s) * step(s, head) * (core + skull > 0.5 ? 1.0 : step(7.55, head - s)), y0 = high(s) * k * size, z = size * k, sw = 0.09 * sin(s * 0.42 - time * 2.1); vec3 U = normalize(cross(R, T)), C = P + R * sw * z + vec3(0.0, y0, 0.0), n = U; vB.w = k;
          if (skull > 0.5) {
            z *= step(9.0, head - tail) * 1.12; vec3 l = q.yzw; if (i > 10.5 && i < 11.5) { float a = 0.10 + 0.42 * max(0.0, sin(time * 6.5)), c = cos(a), e = sin(a); vec2 h = l.xy - vec2(-0.42, -0.08); l.xy = vec2(-0.42, -0.08) + vec2(h.x * c + h.y * e, -h.x * e + h.y * c); }
            float nod = 0.10 * sin(time * 3.2); l.y += l.x * nod; vW = C + (T * l.x + U * (l.y + 0.05) + R * l.z) * z; vA = vec4(q.yzw, 0.0); }
          else if (i < 0.5) { n = normalize(T * q.y + U * q.z + R * q.w); vW = C + (T * q.y * 0.25 + U * q.z * 0.15 + R * q.w * 0.17) * z; }
          else if (i < 1.5) { float a = q.y * 6.2832; n = T * cos(a) + R * sin(a); vW = C + (n * vec3(1.0) * mix(0.10, 0.0, q.z) + U * (0.08 + 0.36 * q.z) - T * 0.20 * q.z) * z; n = normalize(n + U * 0.4); }
          else if (i < 3.5) {                                                       // a rib: out, down and in again
            float sd = i < 2.5 ? 1.0 : -1.0, a = 0.10 + q.y * 2.55, b = q.z * 6.2832, w = 0.74 * (0.95 + 0.06 * sin(time * 2.4 + s * 0.4)); vec3 o = R * sd * sin(a) + U * cos(a), c = R * sd * sin(a) * w + U * (cos(a) - 1.0) * 0.58 - T * 0.24 * q.y * q.y; n = o * cos(b) + T * sin(b); vW = C + (c + n * mix(0.068, 0.020, q.y * q.y)) * z; vA.x = q.y; }
          else { float a = q.z * 6.2832, r = (0.105 + 0.035 * sin(s * 1.7 - time * 11.0)) * (0.35 + 0.65 * k) * step(0.001, k); n = R * cos(a) + U * sin(a); vW = P + R * sw * z + vec3(0.0, max(0.13, (high(s) - 0.60) * k) * size, 0.0) + n * r * size; vA = vec4(s, 0.0, k, 0.0); }
          vB.xyz = n; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 V = normalize(cameraPosition - vW), hot = mix(color, vec3(1.0), 0.62); float i = vF.x;
          if (i > 3.5 && i < 4.5) { float f = abs(dot(normalize(vB.xyz), V)), w = 0.5 + 0.5 * sin(vA.x * 2.3 - time * 9.0); done(mix(mix(color, hot, 0.35 + 0.4 * w), vec3(1.0), cut(0.52, f)), 1.0); return; }
          vec3 N = i > 9.5 ? normalize(cross(dFdx(vW), dFdy(vW))) : normalize(vB.xyz); if (dot(N, V) < 0.0) N = -N; float li = dot(N, normalize(vec3(-0.45, 0.75, 0.5)));
          vec3 lite = vec3(1.0, 0.96, 0.85), mid = vec3(0.90, 0.80, 0.62), dark = vec3(0.50, 0.38, 0.35), ink = vec3(0.045, 0.025, 0.05), c = mix(dark, mid, cut(-0.22, li)); c = mix(c, lite, cut(0.22, li));
          if (i > 11.5) c = mix(c * vec3(0.55, 0.45, 0.42), lite, cut(0.80, li) * 0.6);
          c += color * 0.62 * smoothstep(0.15, -0.75, N.y);                                       // the light inside shines on them from below
          if (i > 9.5 && i < 10.5) { vec3 l = vA.xyz; float e = length((l.xy - vec2(0.02, 0.235)) / vec2(0.150, 0.100)), h = length((l.xy - vec2(0.76, 0.085)) / vec2(0.075, 0.035)); c = mix(c, ink, max(aa(e - 1.0) * step(0.20, abs(l.z)), aa(h - 1.0) * step(0.08, abs(l.z)))); float p = length((l.xy - vec2(0.05, 0.235)) / vec2(0.075, 0.055)); c = mix(c, mix(hot, vec3(1.0), aa(p - 0.45)), aa(p - 1.0) * step(0.20, abs(l.z))); }
          else if (i < 9.5) c = mix(c, ink, cut(0.70, 1.0 - dot(N, V)));
          done(c, 1.0); }`,
    },

    // ============ a thunderstorm on the ground: black clouds, rain under them, lightning that lights them from inside and strikes beside the trail
    storm: {
      DS: 1, glow: 'mix(color, vec3(0.75, 0.80, 1.0), 0.35)',
      pile(low) { const o = piece(), n = low ? 5 : 8; for (let k = 0; k < n; k++) card(o, 1 + k, n); for (const id of low ? [20] : [20, 21]) { const a = o.v.length / 4, N = 8; for (let r = 0; r <= N; r++) for (const z of [-1, 1]) o.v.push(id, r / N, z, 0); for (let r = 0; r < N; r++) quad(o, a + r * 2, a + r * 2 + 1, a + r * 2 + 2, a + r * 2 + 3); } if (!low) for (let k = 0; k < 4; k++) card(o, 30 + k); return o; },
      vs: `
        float flash(float c){ float L = time * 1.35 + rnd(c, 77.0) * 9.0, f = fract(L); return step(rnd(c + mod(floor(L), 89.0) * 3.0, 5.0), 0.42) * (exp(-f * 9.0) + 0.8 * step(0.16, f) * exp(-(f - 0.16) * 12.0)); }
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x - 1.0, r1 = rnd(g, i), r2 = rnd(g, i + 20.0), r3 = rnd(g, i + 40.0), bolt = step(18.5, i) * step(i, 28.5), rain = step(28.5, i), s = (g + (bolt > 0.5 ? r1 : rain > 0.5 ? (i - 29.0 + r1) / 4.0 : (i + r1) / q.w)) * DS;
          spot(clamp(s, tail, head)); float k = grown(s) * step(tail, s) * step(s, head - 0.1), cell = floor(s / 2.5), fl = flash(cell), heave = 0.5 + 0.5 * sin(s * 0.40 - time * 1.8 + 1.4 * sin(s * 0.15)); vF = vec4(q.x, g, r3, r2); vB = vec4(0.0, fl, r1, k);
          if (bolt > 0.5) {                                                       // out of the top of the cloud, over its shoulder and into the ground
            float L = floor(time * 1.35 + rnd(cell, 77.0) * 9.0) + floor(time * 14.0) * 0.13, on = step(0.12, fl) * step(rnd(g + mod(L, 71.0) * 5.0, i), 0.62) * step(0.5, k), t = q.y, sd = r2 > 0.5 ? 1.0 : -1.0, y = mix(1.45, 0.0, t) + 0.5 * sin(t * 3.14) * r3, x = sd * mix(0.05, mix(0.85, 1.45, r1), pow(t, 0.7));
            float j = floor(q.y * 8.0 + 0.5), e = t * (1.0 - t) * 4.0; vec3 at = P + (R * (x + (rnd(j + g * 3.0, i + mod(L, 53.0)) - 0.5) * 0.55 * e) + T * (rnd(j + g * 5.0, i + mod(L, 47.0) + 9.0) - 0.5) * 0.7 * e + vec3(0.0, max(0.02, y), 0.0)) * size;
            vW = at + side3(at) * q.z * mix(0.085, 0.030, t) * size * on; vA = vec4(q.z, t, 0.0, 0.0); }
          else if (rain > 0.5) { float f = fract(time * 2.6 + r2 * 7.0), x = (r1 - 0.5) * 1.75; vec3 at = P + (R * x + vec3(0.0, mix(0.75, 0.0, f), 0.0)) * size; vW = at + side3(at) * q.y * 0.010 * step(0.3, k) * size + vec3(0.0, q.z * 0.22 * k * size * (1.0 - f * f), 0.0); vA = vec4(q.y, q.z, 0.0, 0.0); }
          else {
            float r = mix(0.40, 0.72, r2 * r2) * (0.82 + 0.28 * heave) * (0.34 + 0.66 * k) * step(0.001, k) * size, z = (mod(i, 3.0) - 1.0) * 0.34 + (r1 - 0.5) * 0.18, up = fract(i * 0.618 + r1 * 0.3), y = r * 0.84 + (up * (0.55 + 0.55 * heave) + 0.10 * sin(time * (1.1 + r3) + r2 * 6.28) * (0.3 + up)) * k * size;
            vec3 at = P + R * z * size * (0.3 + 0.7 * k) + vec3(0.0, y, 0.0), sx = side3(at), sy = normalize(cross(cameraPosition - at, sx)); vW = at + (sx * q.y + sy * (q.z * 2.0 - 1.0)) * r * 1.16; vA = vec4(q.y * 1.16, (q.z * 2.0 - 1.0) * 1.16, head - s, r); vB.x = y + (q.z * 2.0 - 1.0) * r; }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          vec3 spark = mix(color, vec3(1.0), 0.72); if (vF.x > 29.5) { done(mix(color, vec3(0.80, 0.90, 1.0), 0.7), 1.0); return; } if (vF.x > 19.5) { done(mix(spark, vec3(1.0), aa(abs(vA.x) - 0.55)), 1.0); return; }
          vec2 p = vA.xy, l = (p - vec2(0.0, -0.04)) / 0.72; float e = vF.z * 6.28, spin = time * (0.12 + 0.20 * vF.w) * (vF.z > 0.5 ? 1.0 : -1.0) + e, d = length(p) - 0.70, w = n2(p * 1.6 + vec2(e, -time * 0.4)), h = clamp(vB.x / 1.8, 0.0, 1.0), back = 0.0;
          for (int k = 0; k < 5; k++) { float a = spin + float(k) * 1.2566 + 0.5 * sin(float(k) * 2.4 + e), r = 0.42 + 0.15 * sin(float(k) * 1.7 + e * 2.0); vec2 c = vec2(cos(a), sin(a)) * (0.95 - r); float q = length(p - c) - r; if (q < d && length(p) > 0.64) { l = (p - c) / r; back = 0.12; } d = min(d, q); }
          vec3 lite = mix(vec3(0.205, 0.215, 0.340), color, 0.14), mid = mix(vec3(0.090, 0.095, 0.180), color, 0.07), dark = vec3(0.036, 0.036, 0.090), deep = vec3(0.010, 0.009, 0.034); float o = length(l - vec2(-0.24, 0.36)) + back + 0.42 * (0.5 - h) + 0.18 * (w - 0.5);
          vec3 c = mix(lite, mid, cut(0.50, o)); c = mix(c, dark, cut(0.86, o)); c = mix(c, deep, cut(1.26, o)); float f = vB.y * (0.55 + 0.9 * vF.z), g = o - 0.55 + 0.35 * (w - 0.5); c = mix(c, mix(color, vec3(0.70, 0.72, 1.0), 0.45), cut(0.10, f) * cut(g, 0.75 * f + 0.25) * 0.85); c = mix(c, spark, cut(0.30, f) * cut(g, 0.55 * f)); c = mix(c, vec3(1.0), cut(0.55, f) * cut(g, 0.55 * f - 0.28));          // lit from inside
          c = mix(c, deep * 0.6, cut(-0.026, d)); done(c, aa(d)); }`,
    },

    // ============ cherry trees: they grow out of the ground behind you, burst into blossom, and the wind takes their petals
    sakura: {
      DS: 0.98, glow: 'vec3(1.0, 0.52, 0.76)',
      pile(low) { const o = piece(), G = low ? 4 : 6; for (let t = 0; t <= 3; t++) for (let b = 0; b <= G; b++) o.v.push(0, t / 3, b / G, 0); for (let t = 0; t < 3; t++) for (let b = 0; b < G; b++) { const k = t * (G + 1) + b; quad(o, k, k + 1, k + G + 1, k + G + 2); } for (let k = 0; k < (low ? 4 : 6); k++) ball(o, 1 + k, low || k > 2 ? 0 : 1); for (let k = 0; k < (low ? 2 : 5); k++) card(o, 20 + k); return o; },
      vs: `
        void main(){
          float g = floor(head / DS) - float(gl_InstanceID), i = q.x, r1 = rnd(g, 1.0), r2 = rnd(g, 2.0), r3 = rnd(g, 3.0), petal = step(19.5, i), s = (g + 0.5 + (petal > 0.5 ? 0.0 : (r1 - 0.5) * 0.3)) * DS; spot(clamp(s, tail, head)); vF = vec4(i, g, r1, r2);
          float lead = head - s - 0.5 - 1.3 * r3, t = clamp(lead / (ends.x * 0.72), 0.0, 1.0), pop = 1.0 + 2.2 * pow(t - 1.0, 3.0) + 1.2 * pow(t - 1.0, 2.0), k = min(pop * step(0.0, lead) * smoothstep(0.0, ends.y, s - tail), room()) * ON * step(tail, s), big = mix(0.84, 1.14, r2) * (0.96 + 0.05 * sin(s * 0.5 - time * 2.0)), z = k * big * size;
          float sway = 0.09 * sin(time * 1.7 + s * 0.5) + (r1 - 0.5) * 0.18; vec3 F = normalize(vec3(T.x, 0.0, T.z)), top = R * sway + F * (r3 - 0.5) * 0.2;
          if (i < 0.5) { float a = q.z * 6.2832, y = q.y; vec3 n = R * cos(a) + F * sin(a); vW = P + (top * y * y * 0.8 + vec3(0.0, y * 0.95 - 0.02, 0.0) + n * mix(0.105, 0.050, y) * (1.0 + 0.5 * step(y, 0.1))) * z; vA = vec4(0.0, y, 0.0, 0.0); vB = vec4(n, k); }
          else if (petal > 0.5) {                                                  // a petal: off the crown, along with the wind, round and round to the ground
            float j = i - 20.0, u = rnd(g, j + 30.0), L = time * (0.42 + 0.25 * u) + u * 7.0, f = fract(L), a = time * (3.0 + 3.0 * u) + u * 20.0, x = (rnd(g + mod(floor(L), 61.0), j + 50.0) - 0.5) * 1.1; vec3 at = P + (R * (x * (1.0 + 0.7 * f) + 0.16 * sin(f * 9.0 + u * 6.0)) - F * f * 1.1 + vec3(0.0, mix(1.55, 0.03, f), 0.0)) * size, e1 = normalize(R * cos(a) + vec3(0.0, sin(a) * 0.8, 0.0)), e2 = normalize(F * cos(a * 0.7) + vec3(0.0, sin(a * 0.7), 0.0));
            vW = at + (e1 * q.y * 0.052 + e2 * (q.z * 2.0 - 1.0) * 0.074) * size * smoothstep(0.35, 0.8, k) * smoothstep(1.0, 0.92, f); vA = vec4(q.y, q.z * 2.0 - 1.0, u, 0.0); vB = vec4(0.0, 1.0, 0.0, k); }
          else {
            float j = i - 1.0; vec3 c = j < 0.5 ? vec3(0.0, 1.16, 0.0) : j < 1.5 ? vec3(0.42, 0.88, -0.16) : j < 2.5 ? vec3(-0.42, 0.93, 0.14) : j < 3.5 ? vec3(0.10, 0.76, 0.36) : j < 4.5 ? vec3(-0.16, 1.50, -0.08) : vec3(0.30, 1.30, 0.22); float r = (j < 0.5 ? 0.47 : j < 2.5 ? 0.36 : j < 4.5 ? 0.29 : 0.25) * (0.94 + 0.05 * sin(time * 2.2 + j * 1.9 + s)) * smoothstep(0.12 + 0.07 * j, 0.55 + 0.07 * j, k);
            vec3 n = normalize(q.yzw), v = floor(n * 9.0 + 0.5); r *= 0.90 + 0.20 * rnd(v.x * 7.0 + v.y * 31.0 + j, v.z * 13.0 + mod(g, 17.0)); vW = P + (top * c.y + R * c.x + F * c.z + vec3(0.0, c.y, 0.0) + (R * n.x + vec3(0.0, n.y * 0.86, 0.0) + F * n.z) * r) * z; vA = vec4(n, c.y + n.y * r); vB = vec4(n, k); }
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fs: `
        void main(){
          float i = vF.x; if (i > 19.5) { vec2 p = vA.xy; float d = max(length(p * vec2(1.0, 0.92)) - 0.92, 0.20 - length(p - vec2(0.0, 1.02))); done(mix(vec3(1.0, 0.80, 0.90), vec3(1.0, 0.46, 0.70), cut(0.1, -p.y) * 0.8 + 0.2 * vA.z), aa(d)); return; }
          vec3 V = normalize(cameraPosition - vW), N = i < 0.5 ? normalize(vB.xyz) : normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, V) < 0.0) N = -N; float li = dot(N, normalize(vec3(-0.45, 0.75, 0.5)));
          if (i < 0.5) { done(mix(vec3(0.095, 0.035, 0.070), vec3(0.30, 0.14, 0.17), cut(0.15, li + 0.25 * sin(vA.y * 26.0))), 1.0); return; }
          float v = li + 0.24 * (vA.w - 1.05) + 0.10 * (rnd(floor(vA.x * 3.0) + i * 5.0, floor(vA.z * 3.0) + mod(vF.y, 40.0)) - 0.5); vec3 deep = mix(vec3(0.40, 0.10, 0.34), color * 0.45, 0.22), dark = mix(vec3(0.86, 0.28, 0.56), color, 0.10), mid = vec3(1.0, 0.50, 0.72), lite = vec3(1.0, 0.72, 0.85), c = mix(deep, dark, cut(-0.34, v)); c = mix(c, mid, cut(0.02, v)); c = mix(c, lite, cut(0.58, v)); c = mix(c, vec3(1.0, 0.93, 0.965), cut(0.97, v)); done(c, 1.0); }`,
    },
  };

  // ---------------------------------------------------------------- the light on the floor, and a line in the rider's colour along both edges
  const FLOOR_VS = `${VS} void main(){ float g = floor(head) - float(gl_InstanceID), s = clamp(g + q.y, tail, head); spot(s); float k = min(smoothstep(0.0, ends.x * 0.7, head - s) * smoothstep(0.0, ends.y, s - tail), room() * 3.0) * ON; vF = vec4(q.x, 0.0, 0.0, 0.0); vB = vec4(0.0); vA = vec4(s, q.z, k, 0.0);
      if (q.x < 0.5) vW = P + R * q.z * size * (0.2 + 0.8 * k) * step(0.001, k) + vec3(0.0, 0.02, 0.0);
      else { float a = q.z, k2 = grown(s); vec3 e = R * cos(a) * 1.5 + vec3(0.0, sin(a) * 2.3, 0.0); vW = P + e * k2 * size; vB = vec4(normalize(R * cos(a) / 1.5 + vec3(0.0, sin(a) / 2.3, 0.0)), 0.0); vA.z = k2; }
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
  const FLOOR_FS = `${FS} void main(){ vec3 c; float a, add = 0.0;
      if (vF.x > 0.5) { if (!gl_FrontFacing) discard; float f = clamp(dot(normalize(vB.xyz), normalize(cameraPosition - vW)), 0.0, 1.0); a = f * f * f * vA.z * mix(0.30, 0.12, bright) * smoothstep(0.0, 0.5, vB.y + 0.15); c = GLOW; add = 0.75; }
      else { float z = abs(vA.y), e = z - 0.88, ln = aa(abs(e) - 0.035), g = exp(-max(e, 0.0) * 3.0) * smoothstep(2.0, 1.2, z), f = 0.8 + 0.2 * n2(vec2(vA.x * 1.3 - time * 3.0, 3.0)); c = mix(GLOW, mix(color, vec3(1.0), 0.35), ln); a = max(ln * 0.9, g * f * mix(0.34, 0.30, bright)) * vA.z; }
    #if SIDE > 0
      c = color;
    #endif
      if (a < 0.004) discard; gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add)); }`;

  const made = {};                                              // the piles: one for everybody
  function pile(THREE, id, low) {
    const key = id + (low ? 1 : 0); if (made[key]) return made[key]; const o = id === 'floor' ? (() => { const p = piece(); sheet(p, 0, 2, [-2, -0.95, -0.8, 0.8, 0.95, 2]); if (!low) sheet(p, 1, 2, [-0.25, 0.1, 0.5, 0.9, 1.25, 1.5708, 1.9, 2.25, 2.65, 3.05, 3.39]); return p; })() : LOOKS[id].pile(low);
    const at = v => new THREE.BufferAttribute(new Float32Array(v), 4);
    return (made[key] = { q: at(o.v), more: o.a ? { qa: at(o.a), qb: at(o.b) } : {}, i: new THREE.BufferAttribute(new Uint16Array(o.i), 1), none: new THREE.BufferAttribute(new Float32Array(o.v.length / 4 * 3), 3) });
  }

  Object.assign(NT, {
    WIDE: Object.keys(LOOKS), LOOKS3D: LOOKS,
    wide: id => Object.prototype.hasOwnProperty.call(LOOKS, id),
    body(THREE, id, hex, { side = 0, low = false, size = 1, twin = null } = {}) {
      if (twin) ({ id, side, low, size } = twin.opt);
      const L = LOOKS[id], data = new Float32Array(CAP * 4), path = new THREE.DataTexture(data, SQ, SQ, THREE.RGBAFormat, THREE.FloatType), wear = (g, p) => { g.setAttribute('q', p.q); g.setAttribute('position', p.none); for (const k in p.more) g.setAttribute(k, p.more[k]); g.setIndex(p.i); };      // gives a mesh its pile of pieces
      let now = twin ? twin.quality() : low;
      const was = twin && twin.mat.uniforms, own = { path: { value: path }, span: { value: new THREE.Vector2(0, 0) }, tip: { value: new THREE.Vector4() } }; let first = 0;          // the first point the card doesn't know yet
      const u = { ...(was || { color: { value: new THREE.Color(hex) }, tail: { value: 0 }, head: { value: 0 }, time: { value: 0 }, size: { value: size }, ends: { value: new THREE.Vector2(8, 9) }, mine: { value: 0 }, bright: NT.bright }), ...own };
      const defines = { STYLE: NT.IDS.indexOf(id), SIDE: side, DS: L.DS.toFixed(3) }; if (low && side !== 1) defines.HARD = 1;
      const mat = new THREE.ShaderMaterial({ defines, uniforms: u, vertexShader: VS + L.vs, fragmentShader: FS + L.fs, side: THREE.DoubleSide, transparent: side === 1, depthWrite: true, alphaToCoverage: !low && side !== 1, forceSinglePass: true });
      const geo = new THREE.InstancedBufferGeometry(); wear(geo, pile(THREE, id, now)); geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.raycast = () => {};
      const fm = new THREE.ShaderMaterial({ defines: { ...defines, GLOW: L.glow }, uniforms: u, vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      const fg = new THREE.InstancedBufferGeometry(); wear(fg, pile(THREE, 'floor', now)); fg.instanceCount = 0;
      const floor = new THREE.Mesh(fg, fm); floor.frustumCulled = false; floor.renderOrder = 0.5; floor.raycast = () => {}; mesh.add(floor);
      return {
        wide: true, cap: CAP, opt: { id, side, low, size }, mesh, mat, geo, floor, ends: u.ends.value,
        put(i, x, y, z, d, gone) { const o = i * 4; x = Math.fround(x); y = Math.fround(gone ? y - 1000 : y); z = Math.fround(z); d = Math.fround(d); if (data[o] === x && data[o + 1] === y && data[o + 2] === z && data[o + 3] === d) return; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = d; if (i < first) first = i; },
        // Low or High while it is being ridden: only the pieces change, no new shader, so the picture doesn't stop. Without a value: what is on now
        quality(l) { if (l !== undefined && l !== now) { now = l; wear(geo, pile(THREE, id, l)); wear(fg, pile(THREE, 'floor', l)); } return now; },
        follow(on) { u.mine.value = on ? 1 : 0; },               // is this the trail of the rider the camera follows?
        // after the last put: which points are there now, and how many metres that is
        show(a, b) {
          if (first < b) { path.needsUpdate = true; first = b; } own.span.value.set(a, Math.max(a, b)); own.tip.value.fromArray(data, Math.max(a, b) * 4); const on = b > a, len = on ? Math.max(0, data[b * 4 + 3] - data[a * 4 + 3]) : 0;
          geo.instanceCount = on ? Math.min(900, Math.ceil(len / L.DS) + 1) : 0; fg.instanceCount = on ? Math.min(900, Math.ceil(len) + 1) : 0;
        },
        dispose() { mesh.removeFromParent(); geo.dispose(); fg.dispose(); mat.dispose(); fm.dispose(); path.dispose(); },
      };
    },
  });
  NT.IDS.push(...Object.keys(LOOKS).filter(id => !NT.IDS.includes(id)));
  Object.assign(NT.fx, {                                        // what flies off behind the bike (see js/trails.js)
    wildfire: { rate: 30, col: [1, 0.5, 0.1],    grav: -3,   up: [1.8, 4.6], spread: 1.8, life: [0.6, 1.2] },
    tsunami:  { rate: 22, col: [0.85, 0.97, 1],  grav: 10,   up: [2.4, 5],   spread: 2.2, life: [0.4, 0.8] },
    nitro:    { rate: 14, col: [0.45, 0.85, 1],  grav: -0.6, up: [0.4, 1.6], spread: 1.4, life: [0.3, 0.6] },
    crystals: { rate: 18, col: null,             grav: 8,    up: [2, 5],     spread: 2.2, life: [0.4, 0.9] },
    warp:     { rate: 20, col: null,             grav: 0,    up: [0.2, 1.4], spread: 1.8, life: [0.4, 0.8] },
    skyline:  { rate: 9,  col: [1, 0.85, 0.5],   grav: -0.4, up: [0.3, 1.2], spread: 1.2, life: [0.6, 1.1] },
    chains:   { rate: 24, col: [1, 0.5, 0.12],   grav: 11,   up: [1.8, 5],   spread: 3,   life: [0.3, 0.6] },
    bonedragon: { rate: 18, col: null,           grav: -2.2, up: [1, 2.8],   spread: 1.4, life: [0.6, 1.1] },
    storm:    { rate: 12, col: [0.8, 0.88, 1],   grav: 12,   up: [2, 5],     spread: 3.6, life: [0.25, 0.5] },
    sakura:   { rate: 16, col: [1, 0.6, 0.78],   grav: 1.2,  up: [0.5, 1.8], spread: 1.8, life: [1.2, 2] },
  });
})();
