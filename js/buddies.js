// =====================================================================
// Companions: a little friend who flies beside your bike. For the looks only: nobody can hit it, and it can't help you.
//   NRBuddies.create(THREE, id, colorHex, fine) -> { group, update(time, o), color(hex), dispose() } or null ('none', or a name this version doesn't know)
//       fine: more corners, for the lobby and the shop, where you see it from close by
//       group: hang it on the bike's root (not on the part that leans and flips): where it flies follows from the time and the bike alone, so it is
//              right in every replay too, without being recorded
//       o: { lean, speed (m/s), spin (0..2 pi: his rider is doing a flip, and it does one as well), joy (0..1: a knockout!), front (first-person view: a bit
//              further ahead, so that you see it), low, still (the lobby and the shop: it hovers on the spot) }
//   NRBuddies.IDS                          every name with a body here (their card: js/catalog.js buddies)
// Each is one body made of code, no pictures: painted corner by corner, drawn twice (itself and its ink line). All share one program, and what moves
// (wings, flames, tails, eyes that blink) moves on the graphics card.
//   Building: B(paint) collects parts. A part: { c: colour or (x,y,z) -> colour, glow, you (0..1: how much of the player's colour), gloss, part, pivot, w }
//       part: how it moves. 1 left wing, 2 right wing, 3 tail, 4 flame, 5 blinking eye, 6 turns round, 7 hem of a cloth, 8 swims      w: how much, 0..1 (or (x,y,z) -> 0..1)
// They look along +x and are about 2 high here; SIZE makes them small.
// =====================================================================
(function () {
  'use strict';
  const SIZE = 0.31, PLACE = { x: -0.10, y: 2.02, z: 1.16 };
  const VERT = head => `
    attribute vec3 tint; attribute vec4 how; attribute vec4 move;      // how: glow, you, gloss, part      move: pivot, how much
    uniform float t, blink, flap; ${head}
    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    vec3 P, N;
    void pose() {
      P = position; N = normal; float k = how.w, w = move.w; vec3 o = move.xyz;
      if (k > 0.5 && k < 2.5) { float s = k < 1.5 ? 1.0 : -1.0, a = s * (sin(t * 9.0) * 0.62 * flap + 0.16) * (0.75 + 0.5 * w); mat2 R = rot(a); P -= o; P.yz = R * P.yz; P += o; N.yz = R * N.yz; }
      else if (k > 2.5 && k < 3.5) { P.z += sin(t * 3.4 - w * 2.6) * w * 0.42; P.y += sin(t * 2.3 - w * 2.0) * w * 0.16; }
      else if (k > 3.5 && k < 4.5) { vec3 d = P - o; P += d * w * (0.17 * sin(t * 17.0 + o.x * 9.0 + o.z * 7.0) + 0.10 * sin(t * 29.0 + o.y * 13.0)); P.x += w * w * 0.10 * sin(t * 11.0 + P.y * 4.0); P.z += w * w * 0.13 * sin(t * 13.0 + P.y * 5.0 + o.z * 3.0); }
      else if (k > 4.5 && k < 5.5) P.y = o.y + (P.y - o.y) * blink;
      else if (k > 5.5 && k < 6.5) { mat2 R = rot(t * 1.7 * w); P -= o; P.xz = R * P.xz; P += o; P.y += 0.12 * sin(t * 2.6 + w * 9.0); N.xz = R * N.xz; }
      else if (k > 6.5 && k < 7.5) { float a = atan(P.z, P.x); P.y += w * 0.11 * sin(a * 5.0 + t * 5.0); P.xz *= 1.0 + w * 0.07 * sin(a * 3.0 - t * 3.4); P.x -= w * 0.10; }
      else if (k > 7.5) { P.z += w * 0.34 * sin(t * 5.2 + P.x * 2.6); N.x += w * 0.3 * cos(t * 5.2 + P.x * 2.6); }
    }`;
  const NAMES = {}; let toonMat = null, lineMat = null; const built = new Map();

  // ---------------------------------------------------------------- the paint
  function mats(THREE) {
    if (toonMat) return;
    const zoom = window.NR && window.NR.zoomCap || { value: 2.4 };
    toonMat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, blink: { value: 1 }, flap: { value: 1 }, you: { value: new THREE.Color('#1e8cff') } },
      vertexShader: VERT('varying vec3 vC, vN, vE; varying vec3 vH;') + `
      void main() { pose(); vec4 m = modelViewMatrix * vec4(P, 1.0); vC = tint; vH = how.xyz; vN = normalMatrix * N; vE = -m.xyz; gl_Position = projectionMatrix * m; }`,
      // light from above the camera's shoulder in three flat steps, like the bikes (js/bike.js paintMat)
      fragmentShader: `uniform vec3 you; varying vec3 vC, vN, vE, vH;
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), e = normalize(vE), l = normalize(vec3(-0.42, 0.80, 0.52));
        float d = dot(n, l), s = 0.60 + 0.22 * smoothstep(-0.20, -0.12, d) + 0.22 * smoothstep(0.34, 0.42, d), rim = smoothstep(0.62, 0.74, 1.0 - max(dot(n, e), 0.0)) * smoothstep(-0.3, 0.5, n.y);
        vec3 hot = mix(you, vec3(1.0), 0.18), c = mix(vC, hot * (0.35 + 0.65 * max(vC.r, max(vC.g, vC.b))), vH.y);
        float shine = vH.z * smoothstep(0.955, 0.972, dot(n, normalize(l + e)));
        vec3 lit = c * s * mix(vec3(0.90, 0.93, 1.06), vec3(1.0), smoothstep(0.6, 1.0, s)) + rim * 0.22 * (0.4 + c) + shine * 0.85;
        gl_FragColor = vec4(mix(lit, c * 1.12, vH.x), 1.0);
        #include <colorspace_fragment>
      }` });
    lineMat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, blink: { value: 1 }, flap: { value: 1 }, zoomCap: zoom }, side: THREE.BackSide,
      vertexShader: VERT('uniform float zoomCap; attribute float ink; varying vec3 vI;') + `
      void main() { pose(); vec4 m = modelViewMatrix * vec4(P, 1.0); vec3 n = normalize(normalMatrix * N); m.xyz += n * 0.0030 * ink * max(-m.z, 1.0) * min(1.0, zoomCap / projectionMatrix[1][1]); vI = mix(vec3(0.016, 0.018, 0.034), tint * 0.32, how.x); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec3 vI; void main() { gl_FragColor = vec4(vI, 1.0);
        #include <colorspace_fragment>
      }` });
  }

  // ---------------------------------------------------------------- building
  function builder(THREE, k0) {
    const seg = (n, lo = 5) => Math.max(Math.min(n, lo), Math.round(n * k0));
    const pos = [], nor = [], col = [], how = [], move = [], ink = [], idx = [], C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = THREE.Matrix4;
    const val = (v, x, y, z, d) => (typeof v === 'function' ? v(x, y, z) : v === undefined ? d : v);
    // a finished shape: at (place), turned (rot), stretched (size)
    function put(g, o = {}) {
      const m = new M4().compose(V(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]), o.order || 'XYZ')), V(...(o.size === undefined ? [1, 1, 1] : typeof o.size === 'number' ? [o.size, o.size, o.size] : o.size)));
      if (!g.attributes.normal) g.computeVertexNormals(); const base = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, NM = new THREE.Matrix3().getNormalMatrix(m), p = V(0, 0, 0), n = V(0, 0, 0), piv = o.pivot || o.at || [0, 0, 0], neg = (m.determinant() < 0) !== !!o.turn;
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); if (o.turn) n.negate(); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
        C.set(val(o.c, p.x, p.y, p.z, '#ffffff')); col.push(C.r, C.g, C.b); how.push(val(o.glow, p.x, p.y, p.z, 0), val(o.you, p.x, p.y, p.z, 0), o.gloss || 0, o.part || 0); move.push(piv[0], piv[1], piv[2], val(o.w, p.x, p.y, p.z, 1)); ink.push(o.ink === undefined ? 1 : o.ink);
      }
      const I = g.index, c = I ? I.count : P.count; for (let i = 0; i < c; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; if (neg) idx.push(base + a, base + d, base + b); else idx.push(base + a, base + b, base + d); }
      g.dispose(); return api;
    }
    // a round body along a line of points; W, H: half width and half height at 0..1
    function tube(L, W, H, o = {}) {
      const cv = new THREE.CatmullRomCurve3(L.map(p => V(...p)), false, 'centripetal'), n = seg(o.n || 14, 4), k = seg(o.m || 10, 5), up = V(...(o.up || [0, 1, 0])), P = [], I = [], w = u => val(W, u), h = u => val(H === undefined || H === null ? W : H, u);
      for (let i = 0; i <= n; i++) { const u = i / n, c = cv.getPointAt(u), t = cv.getTangentAt(u), r = V(0, 0, 0).crossVectors(t, up).normalize(), v = V(0, 0, 0).crossVectors(r, t).normalize(); for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2; c.clone().addScaledVector(r, Math.cos(a) * w(u)).addScaledVector(v, Math.sin(a) * h(u)).toArray(P, P.length); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k, c = a + k, d = b + k; I.push(a, c, b, b, c, d); }
      const s = P.length / 3; cv.getPointAt(0).toArray(P, P.length); cv.getPointAt(1).toArray(P, P.length); for (let j = 0; j < k; j++) { I.push(s, j, (j + 1) % k); I.push(s + 1, n * k + (j + 1) % k, n * k + j); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return put(g, o);
    }
    // a thin sheet out of triangles, with a front and a back (wings, fins)
    function sheet(T, o = {}) {
      const P = [], I = [], th = o.thick || 0.012, n = V(0, 0, 0); for (const t of T) { const [a, b, c] = t.map(p => V(...p)); n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); for (const s of [1, -1]) { const q = s > 0 ? [a, b, c] : [a, c, b], i = P.length / 3; for (const v of q) v.clone().addScaledVector(n, s * th).toArray(P, P.length); I.push(i, i + 1, i + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return put(g, o);
    }
    const ball = (at, size, o = {}) => put(new THREE.SphereGeometry(1, seg(o.n || 24, 7), seg(o.m || 16, 5)), { ...o, at, size });
    const ring = (at, R, r, o = {}) => put(new THREE.TorusGeometry(R, r, seg(o.m || 8, 5), seg(o.n || 36, 14)).rotateX(o.up === false ? 0 : Math.PI / 2), { ...o, at });
    const rod = (at, r0, r1, h, o = {}) => put(new THREE.CylinderGeometry(r1, r0, h, seg(o.n || 20, 10)), { ...o, at });
    const cone = (at, r, h, o = {}) => put(new THREE.ConeGeometry(r, h, seg(o.n || 14, 6)), { ...o, at });
    const lathe = (L, o = {}) => put(new THREE.LatheGeometry(new THREE.SplineCurve(L.map(p => new THREE.Vector2(...p))).getPoints(o.k || 26).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), seg(o.n || 40)), { ...o, turn: o.turn === undefined ? true : o.turn });
    const box = (d, o) => put(new THREE.BoxGeometry(...d), o);
    const both = f => { for (const s of [-1, 1]) f(s); return api; };
    // an eye: white, iris, pupil and the little light in it. at: its middle on the head, r: half its height
    const eye = (at, r, o = {}) => { const [x, y, z] = at, k = o.out || [1, 0], pv = [x, y, z], go = d => [x + k[0] * d, y, z + k[1] * d]; ball(go(0), [r * 0.55, r, r * 0.86], { c: o.white || '#ffffff', part: 5, pivot: pv, gloss: 0, rot: [0, -Math.atan2(k[1], k[0]), 0], n: 18, m: 14 });
      if (o.iris) ball(go(r * 0.30), [r * 0.36, r * 0.74, r * 0.62], { c: o.iris, glow: o.glow || 0, part: 5, pivot: pv, ink: 0, rot: [0, -Math.atan2(k[1], k[0]), 0], n: 16, m: 12 }); ball(go(r * 0.42), [r * 0.30, r * (o.slit ? 0.62 : 0.5), r * (o.slit ? 0.17 : 0.4)], { c: '#0b0a14', part: 5, pivot: pv, ink: 0, rot: [0, -Math.atan2(k[1], k[0]), 0], n: 14, m: 10 }); const q = go(r * 0.62); return ball([q[0], q[1] + r * 0.3, q[2] + r * 0.2], r * 0.17, { c: '#ffffff', glow: 1, part: 5, pivot: pv, ink: 0, n: 10, m: 8 }); };
    function done() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('tint', F(col, 3)); g.setAttribute('how', F(how, 4)); g.setAttribute('move', F(move, 4)); g.setAttribute('ink', F(ink, 1)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.35; return g; }
    // A curved patch on the face. Share vertices between adjacent cells and
    // draw only the outside; there is solid geometry underneath.
    function patch(cols, rows, side, sample, o) {
      const p = [], index = [], n = seg(cols, 4);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= rows; j++) {
        const a = p.length / 3, e = a + rows + 1;
        p.push(...sample(i / n, j / rows));
        if (i < n && j < rows) index.push(a, a + 1, e, e, a + 1, e + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index);
      return put(g, { ...o, turn: side < 0 });
    }
    const api = { put, tube, sheet, patch, ball, ring, rod, cone, lathe, box, both, eye, done, V }; return api;
  }
  const mixHex = (a, b, k) => { k = Math.max(0, Math.min(1, k)); const f = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map(i => Math.round(f(a, i) + (f(b, i) - f(a, i)) * k).toString(16).padStart(2, '0')).join(''); };
  const steps = (L, u) => { for (let i = 1; i < L.length; i++) if (u <= L[i][0]) return mixHex(L[i - 1][1], L[i][1], (u - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };
  const noise = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
  const soft = (x, y, z, k) => { const f = Math.floor, X = x * k, Y = y * k, Z = z * k, u = X - f(X), v = Y - f(Y), w = Z - f(Z), e = a => a * a * (3 - 2 * a); let s = 0; for (let i = 0; i < 8; i++) { const a = i & 1, b = i >> 1 & 1, c = i >> 2; s += noise(f(X) + a, f(Y) + b, f(Z) + c) * (a ? e(u) : 1 - e(u)) * (b ? e(v) : 1 - e(v)) * (c ? e(w) : 1 - e(w)); } return s; };
  const taper = (a, b = 0.01, p = 1) => u => a * Math.pow(1 - u, p) + b;
  // flames: tongues that start on a body and lick up and back
  const tongues = (b, L, o) => { for (const [x, y, z, h, r, back = 0.3, side = 0] of L) b.tube([[x, y, z], [x - back * 0.35, y + h * 0.45, z + side * 0.5], [x - back * 0.6, y + h * 0.78, z + side * 0.7], [x - back * 1.15, y + h, z + side]], u => r * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u * 0.92 + 0.08, 0.55))), 0.9) + 0.006, null, { n: 13, m: 9, part: 4, pivot: [x, y, z], w: (X, Y) => Math.max(0, (Y - y) / h), glow: 1, ink: 0.7, up: [1, 0, 0.01], ...o(h, y) }); };

  // The two racers share the same rounded head. Paint each eyelid and marking
  // on the curved face in angular coordinates so it also reads in profile.
  function racingFace(b, x, y, fox) {
    const black = '#170f2a', red = '#ed1236', fur = fox ? '#fff8ff' : '#352646';
    const shade = fox ? '#b4b3e8' : '#19132d';
    b.ball([x, y, 0], [.66, .625, .73], { n: 44, m: 30, c: (X, Y) => mixHex(shade, fur, (Y - y + .64) * 1.9) });
    const point = (a, h, d) => {
      const r = Math.sqrt(1 - (h / .625) ** 2);
      return [x + (.66 + d) * r * Math.cos(a), y + h, (.73 + d) * r * Math.sin(a)];
    };
    // Narrow curved strips, from bottom to top. The eye layers share a blink pivot.
    function stripe(s, left, right, bottom, top, d, c, blink = false, n = 9) {
      b.patch(n, blink ? 3 : 1, s, (u, j) => {
        const a = s * (left + (right - left) * u);
        return point(a, bottom(u) + (top(u) - bottom(u)) * j, d);
      }, { c, glow: .86, ink: 0, part: blink ? 5 : 0, pivot: [x, y, 0] });
    }
    const arc = u => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
    b.both(s => {
      const lid = u => -.022 + .237 * u + .034 * Math.sin(Math.PI * u);
      const lower = u => lid(u) - .32 * Math.sin(Math.PI * u) ** .7;
      stripe(s, .165, 1.095, u => lower(u) - .012, u => lid(u) + .05, .015, black, true);
      stripe(s, .202, 1.04, u => lower(u) + .012, u => lid(u) - .023, .027, '#fff9ff', true);
      stripe(s, .355, .85, u => -.052 + .075 * u - .165 * arc(u), u => .026 + .117 * u, .039, black, true);
      stripe(s, .392, .81, u => -.05 + .072 * u - .142 * arc(u), u => .017 + .10 * u, .051,
        (X, Y) => steps([[-.19, fox ? '#a3fffb' : '#fff475'], [-.07, fox ? '#00e3dc' : '#ffb414'], [.1, fox ? '#005797' : '#c42c07']], Y - y), true);
      stripe(s, .52, .665, u => -.024 - .115 * arc(u), u => .04 + .044 * arc(u), .06, black, true, 5);
      stripe(s, .435, .55, u => .006 - .044 * arc(u), u => .006 + .04 * arc(u), .071, '#ffffff', true, 6);
      stripe(s, .16, 1.27, u => lid(u) + .012, u => lid(u) + .092 * Math.sin(Math.PI * u), .064, black, true);
      if (fox) {
        for (const dy of [0, -.095]) stripe(s, .52, 1.32, u => dy - .254 + .156 * u * u,
          u => dy - .254 + .156 * u * u + .066 * Math.sin(Math.PI * u), .023, red, false, 7);
      } else {
        stripe(s, .27, 1.1, u => .086 + .205 * u, u => .086 + .205 * u + .069 * arc(u), .02, black);
      }
      // Layered, swept cheek fur.
      for (let j = 0; j < 3; j++) {
        const h = y - .28 + j * .148;
        b.tube([[x + .09, h, s * .43], [x - .02, h - .025, s * .64], [x - .30, h + .075 * (j - 1), s * (.79 + .075 * j)]],
          taper(.145, .004, .7), taper(.145, .004, .72), { c: j ? fur : shade, n: 7, m: 8, ink: .48 });
      }
    });
    if (fox) stripe(1, -.127, .127, u => .13 + .17 * Math.abs(2 * u - 1), u => .48 - .18 * Math.abs(2 * u - 1), .024, red, false, 6);
    // Kaze has an open grin. Rivet has a sideways smirk and whiskers.
    const muzzle = fox ? '#fffaff' : '#493252';
    b.ball([x + .54, y - .237, 0], [.213, .168, .274], { c: muzzle, n: 22, m: 14, ink: .3 });
    b.ball([x + .735, y - .195, 0], fox ? [.065, .054, .085] : [.038, .044, .068], { c: fox ? black : '#f176ab', gloss: .5, n: 14, m: 9 });
    if (!fox) {
      b.tube([[x + .72, y - .285, -.15], [x + .753, y - .3, .03], [x + .698, y - .265, .19], [x + .62, y - .198, .267]],
        .014, u => .014 + .025 * Math.sin(Math.PI * u), { c: black, n: 14, m: 6, ink: 0 });
      b.tube([[x + .761, y - .296, 0], [x + .746, y - .288, .123], [x + .691, y - .249, .204]],
        .009, taper(.018, .002), { c: '#fff9ff', n: 10, m: 5, ink: 0, glow: .63 });
      b.both(s => {
        for (const d of [-1, 1]) b.tube([[x + .547, y - .238, s * .36], [x + .491, y - .245 + .042 * d, s * .574],
          [x + .37, y - .26 + .089 * d, s * .856]], taper(.012, .003), null, { c: '#ddc1ff', glow: .5, ink: 0, n: 7, m: 5 });
      });
      return;
    }
    b.ball([x + .679, y - .326, 0], [.061, .104, .139], { c: '#330e29', n: 18, m: 10, ink: .4, rot: [0, 0, -.35] });
    b.ball([x + .703, y - .374, 0], [.028, .043, .086], { c: '#ff6287', glow: .5, n: 12, m: 8, ink: 0 });
    b.both(s => {
      b.tube([[x + .747, y - .288, 0], [x + .724, y - .28, s * .134], [x + .644, y - .232, s * .243]], taper(.019, .004), null, { c: black, ink: 0, n: 8, m: 5 });
      b.cone([x + .724, y - .304, s * .093], .029, .077, { c: '#ffffff', glow: .65, rot: [Math.PI, 0, 0], n: 7, ink: 0 });
    });
  }

  // Kaze bounds forward, three plumes opening into a fan behind the bike.
  function kaze(b) {
    const white = '#fffaff', red = '#f20b32', gold = '#ffb324', violet = '#bab8e3';
    const coat = (x, y) => mixHex(violet, white, (y + .55) * 1.6);
    const plumes = [
      [[-.5, -.16, 0], [-.98, .24, -.24], [-1.32, .88, -.44], [-2.02, 1.09, -.56], [-2.56, .86, -.61]],
      [[-.6, -.19, 0], [-1.19, .07, .03], [-1.89, .39, .08], [-2.46, .37, .07], [-3.06, .01, -.05]],
      [[-.55, -.12, .06], [-1.21, -.32, .45], [-1.87, -.31, .67], [-2.42, -.59, .82], [-2.66, -1.02, .98]],
    ];
    for (const path of plumes) {
      const tip = path[4][0], len = -.53 - tip;
      const progress = x => Math.min(1, Math.max(0, (-x - .53) / len));
      const plume = u => .305 * Math.sin(Math.PI * Math.pow(.038 + .962 * u, .85)) + .004;
      b.tube(path, plume, u => plume(u) * 1.12, {
        c: (x, y, z) => steps([[0, violet], [.4, white], [.66, white], [.77, '#4efff8'], [.86, '#00dddf'], [1, '#89fffc']],
          progress(x) + .065 * Math.sin(13 * z + y * 5)),
        part: 3, w: progress, glow: x => progress(x) ** 3, you: x => .60 * progress(x) ** 4, n: 27, m: 14,
      });
      // A short secondary tuft on the leading edge of each plume.
      const [x, y, z] = path[2];
      b.tube([[x + .21, y, z], [x, y + .22, z + .025], [x - .32, y + .46, z + .05]],
        taper(.138), taper(.17), { c: white, n: 7, m: 7, part: 3, w: progress, ink: .21 });
    }
    b.ball([-.25, -.21, 0], [.75, .42, .41], { c: coat, rot: [0, 0, -.13], n: 26, m: 16 });
    b.both(s => {
      const stride = s * .105;
      b.tube([[-.58, -.20, s * .22], [-.86, -.42, s * .28], [-1.24 + stride, -.67 - stride, s * .33]],
        taper(.174, .087), taper(.177, .09), { c: coat, n: 11, m: 10 });
      b.ball([-1.27 + stride, -.68 - stride, s * .33], [.19, .115, .126], { c: white, rot: [0, 0, .38], n: 13, m: 10 });
      const ax = .935 + stride, ay = -.72 + stride;
      b.tube([[.14, -.33, s * .27], [.41, -.49, s * .39], [ax, ay, s * .48]],
        taper(.075, .135), null, { c: white, n: 10, m: 10 });
      b.rod([ax - .087, ay + .039, s * .47], .17, .18, .14, { c: gold, gloss: .95, rot: [0, 0, 1.17], n: 16 });
      b.ball([ax + .081, ay - .042, s * .51], [.204, .158, .176], { c: white, n: 16, m: 12, rot: [0, 0, -.47] });
      for (const i of [-1, 0, 1]) b.ball([ax + .183 - .032 * Math.abs(i), ay - .106, s * .52 + .095 * i],
        [.104, .09, .076], { c: white, ink: .44, n: 9, m: 7 });
    });
    // The scarf splits at the knot. Its loose ends and the tails use the
    // same GPU motion as the other companions, with different travel lengths.
    b.ring([.27, -.285, 0], .462, .139, { c: red, rot: [0, 0, -.38], n: 34, m: 11 });
    b.ball([.015, -.18, .46], [.18, .15, .15], { c: '#bd0932', n: 13, m: 9 });
    for (const s of [-1, 1]) {
      b.tube([[.055, -.17, .42], [-.36, .065, .51], [-.79, .17 + .12 * s, .58], [-1.22, .045 + .14 * s, .66], [-1.68 - .16 * s, .2 + .12 * s, .57]],
        .045, u => .126 * (1.02 - u ** 6), { c: s > 0 ? red : '#ad103f', part: 3, w: x => Math.max(0, -x * .49), ink: .34, n: 22, m: 8, glow: .21 });
    }
    const bell = [.395, -.465, .542];
    b.rod([.37, -.31, .53], .037, .046, .14, { c: gold, n: 10 });
    b.ball(bell, .146, { c: gold, gloss: 1, n: 18, m: 14 });
    b.ring(bell, .146, .017, { c: '#ffda56', gloss: .75, n: 20, m: 6, ink: .5 });
    b.ball([.47, -.53, .646], .033, { c: '#461426', ink: 0, n: 9, m: 7 });
    racingFace(b, .63, .238, true);
    b.both(s => {
      const ear = [[.47, .53, s * .36], [.43, .88, s * .57], [.24, 1.44, s * .82]];
      const shape = u => .285 * (1 - u ** 1.7) + .003;
      b.tube(ear, shape, u => shape(u) * .56, { c: white, up: [1, 0, 0], n: 14, m: 10 });
      b.tube([[.63, .624, s * .428], [.58, .896, s * .58], [.301, 1.335, s * .785]],
        u => shape(u) * .678, taper(.052, .004), { c: (x, y) => mixHex('#7c0632', '#ff3652', y - .59), up: [1, 0, 0], n: 12, m: 8, ink: .4 });
      b.tube([[.33, .63, s * .18], [.115, .79, s * .27], [-.112, .81, s * .29]],
        taper(.145), taper(.11), { c: white, n: 8, m: 8, ink: .48 });
    });
  }

  function rivet(b) {
    const fur = '#382648', ink = '#170e2c', violet = '#8434fa', lemon = '#ffdc16', metal = '#514565';
    const fabric = (x, y) => mixHex('#3f1396', '#ae48ff', y + .72);

    // Short, swept nose and a pair of independent thrusters under the deck.
    const spine = [[-1.39, -.889, 0], [-1.13, -1.04, 0], [-.47, -1.10, 0], [.87, -1.10, 0], [1.29, -1.01, 0], [1.66, -.73, 0]];
    const width = u => .44 * (1 - .44 * (1 - u) ** 12 - .53 * u ** 9);
    b.tube(spine, width, u => .119 * (1 - .9 * u ** 9), { c: ink, n: 26, m: 14, gloss: .37 });
    b.both(s => {
      const edge = [[-1.37, -.9, .25], [-1.07, -1.04, .42], [-.33, -1.08, .44],
        [.76, -1.08, .42], [1.31, -.98, .344], [1.65, -.73, .20]].map(([x, y, z]) => [x, y, z * s]);
      b.tube(edge, .043, u => .076 * (1 - u ** 7), { c: '#4a3174', n: 22, m: 8 });
      b.tube(edge.map(([x, y, z]) => [x, y, z + s * .04]), .022, .029,
        { c: '#dc59ff', glow: 1, you: .28, ink: 0, n: 22, m: 6 });
      b.tube([[1.04, -.981, s * .36], [1.27, -.931, s * .313], [1.62, -.71, s * .182]],
        taper(.046, .007), null, { c: lemon, glow: .76, ink: 0, n: 9, m: 6 });
      const jet = [-1.32, -1.11, s * .252];
      b.rod([-1.16, -1.11, jet[2]], .137, .129, .34, { c: metal, gloss: .55, n: 12, rot: [0, 0, Math.PI / 2] });
      b.rod(jet, .14, .125, .09, { c: violet, glow: .65, n: 12, rot: [0, 0, Math.PI / 2] });
      b.tube([jet, [-1.57, -1.1, jet[2]], [-2.19, -1.06, jet[2]]],
        taper(.091, .004), null, { c: x => steps([[-2.2, '#6820ff'], [-1.67, '#e42fff'], [-1.48, '#ffae23'], [-1.32, '#ffffee']], x),
          n: 14, m: 9, ink: 0, glow: 1, part: 4, pivot: jet, w: x => Math.max(0, -1.32 - x), you: x => Math.max(0, -1.7 - x) });
    });

    // Front knee tucked high against the chest, back leg extended. The shoes
    // and the gloved front paw all stay planted when the board banks.
    b.ball([-.42, -.37, 0], [.355, .305, .326], { c: ink, n: 16, m: 12 });
    b.ball([-.797, -.26, -.03], [.203, .187, .185], { c: '#635271', n: 15, m: 11 });
    b.both(s => {
      const front = s > 0, foot = front ? .323 : -.834, z = s * .176;
      const knee = front ? [.27, -.37, .278] : [-.655, -.573, -.21];
      b.tube([[-.403, -.395, s * .13], knee, [foot - .039, -.8, z]], taper(.115, .13), null,
        { c: '#2c223e', n: 14, m: 11, up: [0, 0, 1] });
      b.rod([foot - .04, -.708, z], .146, .159, .107, { c: metal, n: 12 });
      b.rod([foot - .04, -.666, z], .147, .155, .041, { c: lemon, n: 12, ink: .35 });
      b.ball([foot + .043, -.845, z], [.29, .148, .18], { c: violet, n: 16, m: 10 });
      b.ball([foot + .188, -.859, z], [.179, .119, .168], { c: '#e4dffc', n: 14, m: 9, ink: .42 });
      b.ball([foot + .052, -.946, z], [.322, .061, .188], { c: '#dbd2ed', n: 15, m: 9 });
      b.box([.087, .041, .345], { at: [foot + .069, -.756, z], c: lemon, rot: [0, 0, -.29], ink: .4 });
    });
    b.ball([-.15, -.189, 0], [.528, .349, .34], { c: fabric, rot: [0, 0, .36], n: 24, m: 16 });
    b.ball([-.378, .012, 0], [.286, .161, .314], { c: fabric, rot: [0, 0, -.25], n: 16, m: 10 });
    b.tube([[-.53, -.35, .226], [-.24, -.166, .342], [.074, -.095, .298]], .024, null, { c: lemon, n: 10, m: 5, ink: .22 });
    // Trailing arm and splayed fingers.
    b.tube([[.012, -.067, -.17], [-.52, -.048, -.24], [-1.075, .02, -.27]],
      taper(.108, .139), null, { c: fabric, n: 16, m: 11 });
    b.rod([-1.001, .01, -.265], .155, .153, .081, { c: lemon, n: 12, rot: [0, 0, 1.45] });
    b.ball([-1.15, .024, -.27], [.174, .132, .14], { c: ink, n: 12, m: 8 });
    for (const k of [-1, 0, 1]) b.tube([[-1.213, .04 + k * .055, -.27], [-1.34, .06 + k * .117, -.283], [-1.45 + .046 * Math.abs(k), .006 + k * .146, -.28]],
      taper(.027, .034), null, { c: metal, n: 6, m: 6, ink: .5 });
    b.tube([[-.06, -.04, .255], [.32, -.252, .491], [.72, -.533, .505]],
      taper(.093, .164), null, { c: fabric, n: 14, m: 11 });
    const sleeve = [0, 0, .855];
    b.rod([.486, -.378, .496], .214, .236, .075, { c: '#ce90ff', n: 15, rot: sleeve, ink: .29, you: .48 });
    b.rod([.67, -.521, .508], .177, .194, .133, { c: ink, n: 15, rot: sleeve });
    b.tube([[.7, -.527, .497], [.845, -.699, .443], [.968, -.881, .364]],
      .119, null, { c: '#322443', n: 10, m: 9 });
    b.rod([.882, -.756, .425], .143, .137, .065, { c: lemon, n: 14, rot: [0, 0, .567] });
    b.ball([.98, -.897, .364], [.157, .122, .137], { c: ink, n: 14, m: 9 });
    for (const k of [-1, 0, 1]) b.ball([.99 + k * .087, -.957, .453],
      [.054, .094, .059], { c: metal, rot: [.22, 0, -.225], n: 9, m: 7, ink: .52 });
    b.ring([.167, -.064, 0], .406, .092, { c: lemon, n: 26, m: 8, rot: [0, 0, -.47] });
    b.tube([[-.17, .114, .255], [-.655, .331, .256], [-1.197, .299, .158], [-1.77, .118, .287]],
      .031, u => .094 - .031 * u, { c: lemon, glow: .18, n: 18, m: 6, part: 3, w: x => Math.max(0, -.47 * x) });

    racingFace(b, .455, .427, false);
    b.both(s => {
      // One ear stands high, the other streams nearly horizontally.
      const path = s > 0 ? [[.189, .781, .277], [-.31, 1.109, .463], [-.947, 1.026, .656], [-1.67, .815, .814]]
        : [[.203, .834, -.275], [-.158, 1.327, -.421], [-.672, 1.637, -.615], [-1.201, 1.726, -.748]];
      const ear = u => .249 * (1 - u ** 2.7) * (.71 + .62 * Math.sin(u * Math.PI)) + .004;
      const swing = { part: 3, w: x => Math.max(0, .17 - x) * .204, up: [.43, 0, s], n: 17, m: 8 };
      b.tube(path, ear, u => ear(u) * .42, { ...swing, c: (x, y, z) => mixHex(fur, '#9253fd', Math.max(0, Math.abs(z) - .48) * 2.1) });
      const inside = path.map(([x, y, z], i) => [x + (i === 3 ? .113 : .044), y, z + s * (i === 3 ? .024 : .08)]);
      b.tube(inside, u => ear(u) * .63, u => ear(u) * .196, { ...swing, c: x => mixHex('#a417ff', '#ff6cee', -x * .79), glow: .48, ink: .3 });
    });
    // Amber flight goggles rest above the eyebrows, on a continuous strap.
    b.ring([.416, .741, 0], .628, .084, { c: ink, rot: [0, 0, .135], n: 32, m: 8 });
    b.both(s => {
      const rot = [0, -s * .49, .674];
      b.ball([.836, .853, s * .314], [.125, .213, .31], { c: ink, n: 17, m: 10, rot });
      b.ball([.901, .902, s * .351], [.107, .173, .265], { c: (x, y, z) => steps([[.09, '#ff7a0b'], [.3, '#ffbf1e'], [.4, '#fff284'], [.455, '#ff9d00'], [.62, '#d43b05']], Math.abs(z)),
        glow: .51, gloss: .87, ink: .49, n: 16, m: 10, rot });
      b.box([.15, .16, .075], { at: [.512, .785, s * .651], c: lemon, rot: [0, 0, -.15] });
    });
    b.box([.13, .11, .215], { at: [.931, .905, 0], c: metal, rot: [0, 0, -.59] });
  }

  // ---------------------------------------------------------------- the companions
  const LIST = {
    robo(b) {                                       // a round robot with a black visor
      const white = (x, y) => steps([[-1, '#8fa6c8'], [-0.45, '#c9d6ea'], [0.1, '#f3f7ff'], [1, '#ffffff']], y);
      b.ball([0, 0, 0], 1, { c: white, gloss: 1, n: 40, m: 28 }); b.ring([0, -0.36, 0], 0.935, 0.045, { c: '#2c3a58', ink: 0 }); b.ring([0, -0.5, 0], 0.87, 0.02, { c: '#6b7fa6', ink: 0 });
      b.ball([0.13, 0.12, 0], [0.93, 0.70, 0.90], { c: '#ffffff', you: 1, gloss: 0.6, n: 36, m: 24 }); b.ball([0.20, 0.12, 0], [0.90, 0.60, 0.83], { c: (x, y) => mixHex('#050915', '#1c2c52', y * 0.9), gloss: 1, n: 36, m: 24, ink: 0 });
      b.both(s => { b.ball([1.045, 0.16, s * 0.29], [0.07, 0.20, 0.115], { c: '#8ff6ff', glow: 1, part: 5, ink: 0, n: 16, m: 12, rot: [0, -s * 0.24, 0] }); b.rod([0, 0.06, s * 1.0], 0.40, 0.36, 0.2, { rot: [s * Math.PI / 2, 0, 0], c: '#ffffff', you: 1, gloss: 0.6, n: 26 }); b.rod([0, 0.06, s * 1.12], 0.22, 0.2, 0.12, { rot: [s * Math.PI / 2, 0, 0], c: '#33415f', n: 22 }); b.ball([0, 0.06, s * 1.19], [0.1, 0.1, 0.04], { c: '#8ff6ff', glow: 1, ink: 0, n: 12, m: 8 });
        b.tube([[0.1, -0.52, s * 0.86], [0.3, -0.78, s * 1.04], [0.62, -0.82, s * 0.98]], u => 0.085, null, { c: '#41506f', n: 8, m: 8 }); b.ball([0.76, -0.8, s * 0.95], [0.2, 0.17, 0.17], { c: '#f3f7ff', gloss: 0.8, n: 16, m: 12 }); for (const k of [-1, 0, 1]) b.ball([0.94, -0.8 + k * 0.03, s * 0.95 + k * 0.09], [0.085, 0.05, 0.045], { c: '#ffffff', you: 1, n: 8, m: 6, ink: 0.6 }); });
      b.tube([[1.03, -0.09, -0.16], [1.075, -0.15, 0], [1.03, -0.09, 0.16]], u => 0.026, null, { c: '#8ff6ff', glow: 1, ink: 0, n: 10, m: 6 });
      b.tube([[-0.08, 0.95, 0], [-0.14, 1.28, 0], [-0.3, 1.5, 0]], u => 0.045, null, { c: '#7c8fb4', n: 8, m: 8 }); b.ball([-0.32, 1.58, 0], 0.15, { c: '#ffd93d', glow: 0.9, n: 16, m: 12 }); b.rod([-0.06, 0.96, 0], 0.2, 0.13, 0.14, { c: '#ffffff', you: 1 });
      b.rod([0, -1.02, 0], 0.26, 0.42, 0.24, { c: '#33415f', n: 24 }); b.ring([0, -1.13, 0], 0.27, 0.045, { c: '#8ff6ff', glow: 1, ink: 0 });
      b.tube([[0, -1.1, 0], [-0.05, -1.42, 0], [-0.18, -1.85, 0]], u => 0.22 * Math.pow(1 - u, 0.8) * (1 + 0.5 * u) + 0.004, null, { c: (x, y) => steps([[-1.85, '#2f7dff'], [-1.4, '#55d8ff'], [-1.1, '#f0ffff']], y), glow: 1, ink: 0, part: 4, pivot: [0, -1.1, 0], w: (x, y) => (-1.1 - y) / 0.75, up: [1, 0, 0] });
    },
    boo(b) {                                        // a ghost under a sheet, with a scarf in your colour
      b.lathe([[0, 1.12], [0.3, 1.08], [0.62, 0.9], [0.84, 0.5], [0.88, 0.02], [0.92, -0.5], [1.04, -0.98], [1.12, -1.22]], { c: (x, y) => steps([[-1.25, '#8a5cff'], [-0.8, '#bfa2ff'], [-0.1, '#e9e0ff'], [0.6, '#ffffff'], [1.2, '#ffffff']], y), glow: (x, y) => 0.42 * Math.max(0, Math.min(1, (0.2 - y) / 1.3)), part: 7, w: (x, y) => Math.max(0, Math.min(1, (-0.25 - y) / 0.9)), n: 48, k: 30 });
      b.lathe([[1.02, -1.16], [0.78, -0.86], [0.4, -0.7], [0, -0.68]], { c: '#3d2391', glow: 0.5, turn: false, part: 7, w: (x, y) => Math.max(0, Math.min(1, (-0.25 - y) / 0.9)), n: 48, k: 10, ink: 0 });
      b.both(s => { b.ball([0.74, 0.36, s * 0.31], [0.12, 0.25, 0.155], { c: '#150d2e', part: 5, ink: 0, rot: [0, -s * 0.36, 0], n: 20, m: 16 }); b.ball([0.855, 0.47, s * 0.27], [0.04, 0.07, 0.05], { c: '#ffffff', glow: 1, part: 5, pivot: [0.74, 0.36, s * 0.31], ink: 0, n: 10, m: 8 }); b.ball([0.70, 0.06, s * 0.52], [0.05, 0.08, 0.13], { c: '#ff9fc6', glow: 0.5, ink: 0, rot: [0, -s * 0.66, 0], n: 14, m: 10 }); b.tube([[0.28, -0.12, s * 0.78], [0.55, -0.2, s * 1.02], [0.82, -0.06, s * 1.04]], u => 0.14, null, { c: '#f4eeff', n: 10, m: 14 }); b.ball([0.86, -0.04, s * 1.04], 0.2, { c: '#ffffff', n: 22, m: 16 }); });
      b.ball([0.83, 0.07, 0], [0.06, 0.13, 0.115], { c: '#2a1552', ink: 0, n: 16, m: 12 }); b.ball([0.862, 0.02, 0], [0.04, 0.06, 0.07], { c: '#ff7d9f', ink: 0, n: 12, m: 8 });
      b.ring([0, -0.26, 0], 0.90, 0.13, { c: '#ffffff', you: 1, n: 44, m: 10, rot: [0, 0, 0.06] }); b.tube([[-0.86, -0.24, 0.12], [-1.25, -0.2, 0.2], [-1.7, -0.36, 0.1], [-2.1, -0.24, 0.2]], u => 0.045, u => 0.17 + 0.03 * u, { c: '#ffffff', you: 1, part: 3, pivot: [-0.86, -0.24, 0.12], w: x => (-0.86 - x) / 1.25, n: 16 }); b.tube([[-0.86, -0.3, -0.1], [-1.2, -0.42, -0.2], [-1.6, -0.68, -0.12]], u => 0.04, u => 0.15, { c: '#d8d8d8', you: 1, part: 3, pivot: [-0.86, -0.24, 0], w: x => (-0.86 - x) / 1.25, n: 12 }); b.ball([-0.88, -0.27, 0], 0.18, { c: '#ffffff', you: 1, n: 14, m: 10 });
    },
    drake(b) {                                      // a baby dragon
      const skin = (x, y, z) => { const n = soft(x + 9, y, z, 5); return steps([[-1, '#0e7a52'], [-0.1, '#19a969'], [0.9, '#3fe08e']], y + (n - 0.5) * 0.5); }, belly = (x, y) => (Math.sin(y * 21) > 0.72 ? '#e5bb6b' : '#ffe7ac'), gold = (x, y) => steps([[0.6, '#c97d18'], [1.6, '#ffe08a']], y);
      b.ball([-0.32, -0.42, 0], [0.62, 0.72, 0.56], { c: skin, gloss: 0.35, rot: [0, 0, -0.25], n: 28, m: 20 }); b.ball([-0.14, -0.46, 0], [0.55, 0.62, 0.43], { c: belly, rot: [0, 0, -0.25], n: 28, m: 24, ink: 0 });
      b.ball([0.2, 0.5, 0], [0.70, 0.62, 0.66], { c: skin, gloss: 0.4, n: 32, m: 24 }); b.ball([0.72, 0.3, 0], [0.46, 0.33, 0.45], { c: skin, gloss: 0.4, n: 26, m: 18 }); b.ball([0.70, 0.16, 0], [0.42, 0.22, 0.40], { c: '#ffe7ac', n: 24, m: 14, ink: 0.7 });
      b.tube([[0.52, 0.16, -0.45], [0.98, 0.19, -0.29], [1.155, 0.2, 0], [0.98, 0.19, 0.29], [0.52, 0.16, 0.45]], u => 0.022, null, { c: '#0a3a2a', ink: 0, n: 22, m: 6 });
      b.both(s => {
        b.eye([0.60, 0.70, s * 0.40], 0.27, { iris: '#ffb01e', slit: true, out: [0.80, s * 0.60] }); b.ball([1.12, 0.44, s * 0.15], [0.05, 0.05, 0.065], { c: '#0a3a2a', ink: 0, n: 10, m: 8 }); b.cone([0.98, 0.09, s * 0.25], 0.052, 0.16, { c: '#ffffff', rot: [Math.PI, 0, 0], n: 10, ink: 0.6 });
        b.tube([[-0.02, 0.96, s * 0.30], [-0.26, 1.24, s * 0.42], [-0.62, 1.42, s * 0.48], [-0.86, 1.68, s * 0.46]], taper(0.15, 0.012, 0.8), null, { c: gold, gloss: 0.7, n: 16, m: 10 }); b.tube([[-0.08, 0.5, s * 0.60], [-0.38, 0.62, s * 0.92], [-0.62, 0.92, s * 1.05]], taper(0.05, 0.008), taper(0.2, 0.01), { c: '#ffffff', you: 0.9, n: 10 });
        // wings: an arm, three fingers and the skin between them
        const S = [-0.34, 0.02, s * 0.44], W = [-0.22, 0.72, s * 1.02], T = [[-0.42, 1.42, s * 1.9], [-1.02, 0.86, s * 2.04], [-1.36, 0.22, s * 1.62], [-1.08, -0.26, s * 0.62]], mid = (p, q, k) => p.map((v, i) => (v + q[i]) / 2 + (W[i] - (v + q[i]) / 2) * k), o = { part: s < 0 ? 1 : 2, pivot: S, w: (x, y, z) => Math.min(1, (Math.abs(z) - 0.44) / 1.6) }, tri = [];
        [[T[0], T[1]], [T[1], T[2]], [T[2], T[3]]].forEach(([p, q]) => { const m = mid(p, q, 0.26); tri.push([W, p, m], [W, m, q]); }); tri.push([S, W, T[3]]); b.sheet(tri, { ...o, c: (x, y, z) => mixHex('#ffffff', '#8c8c8c', Math.abs(z) / 2.2), you: 1, ink: 0.8 });
        b.tube([S, [-0.18, 0.4, s * 0.7], W], u => 0.10 - 0.03 * u, null, { ...o, c: skin, n: 8, m: 8 }); T.slice(0, 3).forEach(p => b.tube([W, mid(W, p, 0), p], taper(0.062, 0.012, 0.8), null, { ...o, c: skin, n: 8, m: 7 })); b.cone([W[0] + 0.05, W[1] + 0.12, W[2]], 0.05, 0.22, { ...o, c: '#ffe08a', n: 8 });
        b.tube([[0.12, -0.42, s * 0.42], [0.42, -0.5, s * 0.46], [0.6, -0.34, s * 0.36]], u => 0.12 - 0.03 * u, null, { c: skin, n: 8, m: 10 }); b.ball([-0.18, -1.06, s * 0.34], [0.30, 0.2, 0.2], { c: skin, n: 16, m: 12 }); for (const k of [-1, 0, 1]) b.cone([0.14, -1.12, s * 0.34 + k * 0.1], 0.045, 0.16, { c: '#ffe7ac', rot: [0, 0, -Math.PI / 2], n: 8, ink: 0.6 });
      });
      b.tube([[-0.72, -0.72, 0], [-1.2, -0.92, 0], [-1.72, -0.72, 0], [-2.1, -0.26, 0]], taper(0.33, 0.04, 0.75), null, { c: skin, n: 20, m: 12, part: 3, pivot: [-0.72, -0.72, 0], w: x => (-0.72 - x) / 1.5 }); b.sheet([[[-2.02, -0.34, 0], [-2.0, 0.12, 0.30], [-2.42, 0.36, 0]], [[-2.02, -0.34, 0], [-2.42, 0.36, 0], [-2.0, 0.12, -0.30]]], { c: '#ffffff', you: 1, part: 3, pivot: [-0.72, -0.72, 0], w: x => (-0.72 - x) / 1.5, thick: 0.03 });
      [[-0.18, 1.14, 0.26, 0.5], [-0.5, 0.78, 0.26, 1.1], [-0.74, 0.18, 0.2, 1.3], [-0.95, -0.28, 0.18, 1.2]].forEach(([x, y, h, a]) => b.tube([[x, y - 0.06, 0], [x - Math.sin(a) * h * 0.6, y + Math.cos(a) * h * 0.7, 0], [x - Math.sin(a) * h * 1.5, y + Math.cos(a) * h, 0]], taper(0.07, 0.008), taper(0.15, 0.008), { c: '#ffffff', you: 0.9, n: 7, m: 8 }));
    },
    hoot(b) {                                       // a snowy owl with a pilot's goggles
      const down = (x, y, z) => { const n = noise(Math.round(x * 6.5), Math.round(y * 7), Math.round(z * 6.5)), back = x < 0.1; return n > (back ? 0.62 : 0.9) ? '#6d7a96' : y < -0.5 ? '#d5dfef' : '#ffffff'; };
      b.ball([0, -0.22, 0], [0.80, 0.98, 0.78], { c: down, n: 44, m: 34 }); b.ball([0.1, 0.52, 0], [0.80, 0.68, 0.82], { c: (x, y, z) => (x < 0 && noise(Math.round(x * 7), Math.round(y * 7), Math.round(z * 7)) > 0.7 ? '#6d7a96' : '#ffffff'), n: 44, m: 30 });
      for (let r = 0; r < 4; r++) for (let k = -2 + (r % 2) * 0.5; k <= 2; k++) { const y = -0.26 - r * 0.19, a = k * 0.27, R = 0.80 * Math.sqrt(Math.max(0, 1 - Math.pow((y + 0.22) / 0.98, 2))) + 0.005; b.ball([Math.cos(a) * R, y, Math.sin(a) * R * 0.97], [0.03, 0.045, 0.075], { c: '#8793b0', ink: 0, rot: [0, -a, 0], n: 8, m: 6 }); }
      b.both(s => { b.ball([0.60, 0.50, s * 0.33], [0.26, 0.44, 0.40], { c: '#eef3fb', rot: [0, -s * 0.36, 0], n: 24, m: 16, ink: 0.6 }); b.eye([0.76, 0.52, s * 0.325], 0.27, { white: '#1a1420', iris: '#ffc21e', glow: 0.35, out: [0.92, s * 0.38] }); b.tube([[0.2, 1.0, s * 0.46], [0.06, 1.3, s * 0.62], [-0.08, 1.52, s * 0.66]], taper(0.15, 0.01), taper(0.2, 0.01), { c: '#dfe7f5', n: 9 });
        b.ring([0.60, 0.97, s * 0.27], 0.225, 0.075, { c: '#e0a03a', gloss: 0.9, up: false, rot: [0, Math.PI / 2 - s * 0.22, 0.62], order: 'ZYX', n: 26 }); b.ball([0.60, 0.97, s * 0.27], [0.10, 0.21, 0.21], { c: '#ffffff', you: 1, gloss: 1, rot: [0, -s * 0.22, 0.62], order: 'ZYX', n: 18, m: 12, ink: 0 });
        const S = [-0.05, 0.12, s * 0.7], o = { part: s < 0 ? 1 : 2, pivot: S, w: (x, y, z) => Math.min(1, (Math.abs(z) - 0.7) / 1.25) }; b.ball([-0.12, 0.10, s * 1.02], [0.36, 0.15, 0.5], { ...o, c: down, n: 22, m: 14, rot: [s * 0.1, 0, 0] });
        for (let k = 0; k < 6; k++) { const a = 0.15 + k * 0.24, L = 1.28 - k * 0.12; b.tube([[-0.08 - k * 0.06, 0.08, s * 0.9], [-0.1 - Math.sin(a) * L * 0.55, 0.08 + 0.05 * L, s * (0.9 + Math.cos(a) * L * 0.55)], [-0.1 - Math.sin(a) * L, 0.02, s * (0.9 + Math.cos(a) * L)]], u => 0.11 * Math.sin(Math.PI * (0.15 + 0.78 * u)) + 0.01, u => 0.03, { ...o, c: (x, y, z) => (Math.abs(z) > 1.75 - k * 0.07 ? '#4a5672' : k % 2 ? '#e4ebf7' : '#ffffff'), n: 10, m: 8, up: [0, 1, 0], ink: 0.7 }); }
        b.tube([[0.2, -1.12, s * 0.28], [0.22, -1.26, s * 0.28]], u => 0.08, null, { c: '#f0a02a', n: 3, m: 8 }); for (const k of [-1, 0, 1]) b.tube([[0.2, -1.26, s * 0.28], [0.44, -1.3, s * 0.28 + k * 0.12]], taper(0.07, 0.02), null, { c: '#f0a02a', n: 5, m: 7 }); });
      b.tube([[0.64, 0.97, -0.09], [0.67, 0.99, 0], [0.64, 0.97, 0.09]], u => 0.05, null, { c: '#7a4a20', n: 5, m: 7 }); b.ring([0.02, 0.80, 0], 0.79, 0.055, { c: '#7a4a20', rot: [0, 0, 0.36], n: 44 });
      b.tube([[0.80, 0.46, 0], [0.98, 0.38, 0], [1.0, 0.2, 0]], taper(0.10, 0.012, 0.7), taper(0.13, 0.012, 0.7), { c: '#ffab2e', gloss: 0.7, n: 10, m: 10 });
      b.ring([0.03, 0.02, 0], 0.76, 0.12, { c: '#ffffff', you: 1, n: 40, m: 10, rot: [0, 0, 0.08] }); b.tube([[-0.68, -0.02, 0.2], [-1.05, 0.02, 0.3], [-1.45, -0.12, 0.2], [-1.85, -0.02, 0.3]], u => 0.04, u => 0.15, { c: '#ffffff', you: 1, part: 3, pivot: [-0.68, 0, 0.2], w: x => (-0.68 - x) / 1.2, n: 14 });
      for (const k of [-1, 0, 1]) b.tube([[-0.55, -0.86, k * 0.12], [-0.95, -1.12, k * 0.24], [-1.25, -1.22, k * 0.32]], u => 0.14 * Math.sin(Math.PI * (0.2 + 0.72 * u)), u => 0.035, { c: (x) => (x < -1.05 ? '#4a5672' : '#ffffff'), n: 8, m: 8 });
    },
    ember(b) {                                      // a spirit of fire
      const fire = (h0, h1) => (x, y) => steps([[0, '#fff6c0'], [0.22, '#ffdf5a'], [0.5, '#ff9a1e'], [0.8, '#ff4d12'], [1, '#d9210c']], (y - h0) / (h1 - h0)), bend = y => -0.26 * Math.pow(Math.max(0, y + 0.1), 1.7);
      const L = [[0, -1.0], [0.42, -0.94], [0.74, -0.66], [0.86, -0.24], [0.78, 0.2], [0.56, 0.62], [0.34, 0.98], [0.16, 1.32], [0, 1.72]], g = []; b.tube(L.map(p => [bend(p[1]), p[1], 0]), u => { const y = Math.min(1.7199, -1 + u * 2.72), k = L.findIndex(p => p[1] >= y), a = L[Math.max(0, k - 1)], c = L[Math.max(1, k)] || L[8], f = Math.max(0, Math.min(1, (y - a[1]) / (c[1] - a[1] || 1))), e = f * f * (3 - 2 * f); return Math.max(0.012, a[0] + (c[0] - a[0]) * e); }, null, { c: fire(-0.75, 1.55), glow: 1, n: 40, m: 28, part: 4, pivot: [0, -0.9, 0], w: (x, y) => 0.7 * Math.pow(Math.max(0, (y + 0.35) / 2.05), 1.2), up: [1, 0, 0.001] });
      tongues(b, [[-0.28, 0.2, 0.52, 1.0, 0.24, 0.42, 0.16], [-0.28, 0.2, -0.52, 1.0, 0.24, 0.42, -0.16], [-0.62, -0.1, 0.12, 1.15, 0.27, 0.6, 0.05], [0.32, 0.5, 0.26, 0.62, 0.15, 0.22, 0.12], [0.32, 0.5, -0.26, 0.62, 0.15, 0.22, -0.12], [-0.5, -0.45, -0.36, 0.9, 0.24, 0.6, -0.22], [-0.42, -0.5, 0.5, 0.8, 0.22, 0.6, 0.26]], (h, y) => ({ c: fire(y - 0.3, y + h) }));
      b.both(s => { b.ball([0.73, -0.08, s * 0.29], [0.11, 0.21, 0.135], { c: '#40100a', part: 5, ink: 0, rot: [0, -s * 0.34, 0], n: 20, m: 16 }); b.ball([0.835, 0.02, s * 0.255], [0.035, 0.065, 0.05], { c: '#ffffff', glow: 1, part: 5, pivot: [0.73, -0.08, s * 0.29], ink: 0, n: 10, m: 8 }); b.ball([0.71, -0.36, s * 0.46], [0.045, 0.065, 0.11], { c: '#ff6a3a', glow: 0.8, ink: 0, rot: [0, -s * 0.56, 0], n: 12, m: 8 });
        b.tube([[0.2, -0.42, s * 0.76], [0.42, -0.4, s * 1.02], [0.6, -0.16, s * 1.12]], u => 0.15 - 0.09 * u, null, { c: fire(-0.8, 0.35), glow: 1, n: 9, m: 10, ink: 0.7 }); });
      b.tube([[0.80, -0.34, -0.15], [0.86, -0.42, 0], [0.80, -0.34, 0.15]], u => 0.075 * Math.sin(Math.PI * (0.12 + 0.76 * u)), null, { c: '#40100a', ink: 0, n: 12, m: 8 });
      for (let k = 0; k < 5; k++) { const a = k * 1.257; b.ball([Math.cos(a) * 1.35, -0.25 + 0.34 * (k % 3), Math.sin(a) * 1.35], 0.07 + 0.03 * (k % 2), { c: '#ffffff', you: 1, glow: 1, part: 6, pivot: [0, 0, 0], w: 1, ink: 0.6, n: 10, m: 8 }); }
    },
    koi(b) {                                        // a koi that swims through the air
      const skin = (x, y, z) => { const n = soft(x + 4, y * 0.7 + 7, z + 2, 1.7), k = soft(x + 20, y + 3, z, 3.2), sc = Math.sin(x * 19) * Math.sin((y + z) * 15); return y < -0.24 ? '#fff8ee' : k > 0.74 && y > 0 ? '#241c2b' : n > 0.50 ? (sc > 0.5 ? '#ff8a3c' : '#f4501f') : sc > 0.55 ? '#ffe3cf' : '#ffffff'; }, w = x => Math.pow(Math.max(0, Math.min(1, (0.8 - x) / 2.4)), 1.25), o = { part: 8, pivot: [0, 0, 0], w };
      const prof = [[0, 0.10], [0.06, 0.25], [0.2, 0.45], [0.38, 0.54], [0.55, 0.47], [0.75, 0.28], [0.92, 0.13], [1, 0.07]], R = u => { for (let i = 1; i < prof.length; i++) if (u <= prof[i][0]) { const f = (u - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0]), e = f * f * (3 - 2 * f); return prof[i - 1][1] + (prof[i][1] - prof[i - 1][1]) * e; } return 0.07; };
      b.tube([[1.3, -0.02, 0], [0.6, 0.06, 0], [-0.2, 0.04, 0], [-1.3, 0, 0]], u => R(u) * 0.86, u => R(u) * 1.06, { ...o, c: skin, gloss: 0.6, n: 52, m: 30 });
      const fin = (x, y, z) => mixHex('#ffffff', '#ffb08a', 0.5 + 0.5 * Math.sin((y * 2 + z * 2 + x) * 13)), F = { ...o, c: fin, you: 0.55, glow: 0.25, ink: 0.7, thick: 0.014 };
      // tail: two long veils; back fin; side fins
      const fan = (O, L) => { const P = new window.THREE.CatmullRomCurve3(L.map(p => b.V(...p)), false, 'centripetal').getPoints(L.length * 4).map((p, i) => { const q = p.toArray(), k = i % 4 === 2 ? 0.93 : 1; return q.map((v, j) => O[j] + (v - O[j]) * k); }); return P.slice(1).map((p, i) => [O, P[i], p]); }; b.sheet(fan([-1.2, 0, 0], [[-1.75, 0.72, 0.04], [-2.25, 0.86, 0.1], [-2.62, 0.66, 0.12], [-2.4, 0.34, 0.06], [-1.95, 0.06, 0], [-2.35, -0.24, -0.05], [-2.55, -0.6, -0.1], [-2.12, -0.72, -0.08], [-1.7, -0.56, -0.03]]), F);
      b.sheet(fan([-0.35, 0.36, 0], [[0.52, 0.5, 0], [0.3, 0.98, 0], [-0.05, 1.12, 0.02], [-0.45, 0.98, 0.03], [-0.85, 0.72, 0.03], [-1.0, 0.36, 0.01]]), F); b.sheet(fan([-0.7, -0.24, 0], [[-0.5, -0.42, 0], [-0.8, -0.78, 0], [-1.1, -0.72, 0], [-1.05, -0.22, 0]]), F);
      b.both(s => { const S = [0.5, -0.24, s * 0.36], q = { ...F, part: s < 0 ? 1 : 2, pivot: S, w: 0.2 }; b.sheet(fan(S, [[0.55, -0.3, s * 0.75], [0.3, -0.42, s * 1.18], [-0.05, -0.5, s * 1.32], [-0.28, -0.44, s * 1.05], [-0.08, -0.34, s * 0.55]]), q); b.eye([0.88, 0.17, s * 0.33], 0.135, { iris: '#ffcf3a', out: [0.35, s * 0.94] }); b.tube([[1.16, -0.12, s * 0.14], [1.34, -0.3, s * 0.3], [1.22, -0.52, s * 0.44]], taper(0.035, 0.008), null, { c: '#ffc23a', gloss: 0.5, n: 10, m: 6, ink: 0.7 }); b.tube([[0.72, 0.36, s * 0.18], [0.60, 0.16, s * 0.40], [0.66, -0.16, s * 0.385]], u => 0.016, null, { c: '#b3361a', ink: 0, n: 10, m: 5 }); });
      b.ball([1.27, -0.04, 0], [0.07, 0.075, 0.12], { c: '#5a1a1a', ink: 0, n: 12, m: 8 }); for (const [x, y, z, r] of [[1.7, 0.36, 0.2, 0.1], [1.5, 0.7, -0.25, 0.07], [-0.4, 1.4, 0.3, 0.08], [0.2, -0.95, -0.3, 0.07]]) b.ball([x, y, z], r, { c: '#ffffff', you: 0.4, glow: 0.8, part: 6, pivot: [x + 0.12, y, z], w: 1, ink: 0.5, n: 12, m: 8 });
    },
    oni(b) {                                        // a demon's mask, and two will-o'-the-wisps beside it
      const red = (x, y, z) => steps([[-1, '#7d0d14'], [-0.2, '#c81d1f'], [0.9, '#f23a2a']], y + 0.25 * soft(x, y, z + 5, 4)), gold = (x, y) => steps([[-0.6, '#b8741a'], [0.4, '#ffc63a'], [2.1, '#fff0b0']], y);
      b.ball([0, 0.06, 0], [0.62, 0.98, 0.86], { c: red, gloss: 0.8, n: 40, m: 30 }); b.ball([-0.16, 0.05, 0], [0.56, 1.02, 0.92], { c: '#2a0d12', n: 32, m: 20 });
      b.both(s => {
        b.ball([0.40, -0.16, s * 0.47], [0.26, 0.25, 0.27], { c: red, gloss: 0.8, n: 20, m: 14, ink: 0.6 }); b.tube([[0.60, 0.33, s * 0.08], [0.62, 0.50, s * 0.32], [0.38, 0.78, s * 0.72]], u => 0.12 - 0.05 * u, u => 0.13 - 0.06 * u, { c: gold, gloss: 0.9, n: 12, m: 10 });
        b.ball([0.50, 0.19, s * 0.33], [0.13, 0.16, 0.225], { c: '#0c0408', rot: [s * 0.36, -s * 0.42, 0], n: 18, m: 12, ink: 0 }); b.ball([0.60, 0.19, s * 0.32], [0.05, 0.085, 0.13], { c: '#ffffff', you: 0.85, glow: 1, rot: [s * 0.36, -s * 0.42, 0], n: 14, m: 10, ink: 0, part: 5, pivot: [0.6, 0.19, s * 0.32] });
        b.tube([[0.28, 0.80, s * 0.36], [0.44, 1.18, s * 0.60], [0.34, 1.58, s * 0.74], [0.08, 1.98, s * 0.70]], taper(0.2, 0.014, 0.75), null, { c: (x, y) => steps([[0.8, '#3a1410'], [1.05, '#c98a22'], [2, '#fff0b0']], y), gloss: 0.9, n: 20, m: 12 }); for (const y of [0.98, 1.12]) b.ring([0.36, y, s * (0.36 + (y - 0.8) * 0.62)], 0.19 - (y - 0.98) * 0.14, 0.035, { c: '#ffd45a', rot: [s * 0.42, 0, -0.3], n: 20, m: 6, ink: 0.5 });
        b.cone([0.60, -0.40, s * 0.31], 0.072, 0.34, { c: '#fff4d8', gloss: 0.8, n: 10 }); b.cone([0.60, -0.66, s * 0.17], 0.055, 0.22, { c: '#fff4d8', gloss: 0.8, rot: [Math.PI, 0, 0], n: 10 }); b.ball([-0.05, 0.02, s * 0.90], [0.14, 0.26, 0.1], { c: red, n: 14, m: 12 });
        // the wisps
        const X = -0.1, Y = -0.15, Z = s * 1.62, fire = (h0, h1) => (x, y) => steps([[0, '#ffffff'], [0.35, '#e8e8e8'], [1, '#8c8c8c']], (y - h0) / (h1 - h0)); b.ball([X, Y, Z], [0.2, 0.22, 0.2], { c: '#ffffff', you: 0.35, glow: 1, n: 16, m: 12, ink: 0.7 }); tongues(b, [[X, Y - 0.08, Z, 0.95, 0.24, 0.35, 0], [X - 0.06, Y, Z + 0.1, 0.62, 0.15, 0.3, 0.1], [X - 0.06, Y, Z - 0.1, 0.7, 0.15, 0.36, -0.1]], (h, y) => ({ c: fire(y, y + h), you: 1 })); });
      b.ball([0.66, 0.02, 0], [0.24, 0.17, 0.20], { c: red, gloss: 0.9, n: 20, m: 14 }); b.both(s => b.ball([0.70, -0.05, s * 0.15], [0.12, 0.1, 0.1], { c: red, n: 12, m: 10, ink: 0.6 })); b.ball([0.46, -0.52, 0], [0.20, 0.20, 0.42], { c: '#1a0508', n: 24, m: 14, ink: 0.8 }); for (let k = -3; k <= 3; k++) if (Math.abs(k) !== 2) { b.box([0.06, 0.12, 0.085], { at: [0.63 - Math.abs(k) * 0.014, -0.41, k * 0.095], c: '#fff4d8', ink: 0.5 }); }
      b.tube([[0.52, -0.3, -0.46], [0.66, -0.30, 0], [0.52, -0.3, 0.46]], u => 0.05, null, { c: gold, gloss: 0.8, n: 14, m: 8 }); b.tube([[0.44, -0.74, -0.36], [0.58, -0.78, 0], [0.44, -0.74, 0.36]], u => 0.055, null, { c: gold, gloss: 0.8, n: 14, m: 8 }); b.ball([0.60, 0.72, 0], [0.09, 0.13, 0.09], { c: '#ffd45a', gloss: 1, n: 14, m: 10 });
      const hair = x => steps([[-2, '#ffffff'], [-1.2, '#e8e2ee'], [-0.4, '#a89bb8']], x); b.ball([-0.46, 0.1, 0], [0.5, 0.86, 0.78], { c: '#9a8dab', n: 24, m: 16 });
      for (const [R, K, l, o0] of [[0.56, 9, 0.9, 0.3], [0.2, 4, 0.98, 0]]) for (let k = 0; k < K; k++) { const a = o0 + k / K * Math.PI * 2, y = Math.cos(a) * R + 0.14, z = Math.sin(a) * R * 0.92; b.tube([[-0.72, y, z], [-1.15, y * 1.2 + 0.08, z * 1.2], [-1.55 * l, y * 1.2 + 0.04, z * 1.3], [-2.05 * l, y * 1.05 - 0.12, z * 1.15]], u => 0.23 * Math.pow(1 - u, 0.65) + 0.01, null, { c: hair, part: 3, pivot: [-0.7, y, z], w: x => Math.min(1, (-0.7 - x) / 1.8), n: 11, m: 8 }); }
      for (let k = 0; k < 15; k++) { const a = -2.35 + k * 0.336, y = Math.cos(a) * 0.86 + 0.08, z = Math.sin(a) * 0.80; b.tube([[-0.42, y, z], [-0.95, y * 1.15 + 0.12, z * 1.25], [-1.5, y * 1.1 + 0.2, z * 1.3], [-1.95 - 0.12 * (k % 3), y * 0.95 + 0.05, z * 1.1]], u => 0.19 * Math.pow(1 - u, 0.7) + 0.01, null, { c: hair, part: 3, pivot: [-0.42, y, z], w: x => Math.min(1, (-0.42 - x) / 2.1), n: 12, m: 8 }); }
    },
    grim(b) {                                       // a burning skull
      const bone = (x, y, z) => steps([[-0.9, '#b99f74'], [-0.2, '#e8d9b4'], [0.6, '#fff8e4']], y + 0.3 * (soft(x + 3, y, z, 5) - 0.5));
      b.ball([-0.08, 0.30, 0], [0.90, 0.80, 0.74], { c: bone, gloss: 0.5, n: 40, m: 28 }); b.ball([0.30, -0.10, 0], [0.58, 0.55, 0.58], { c: bone, gloss: 0.4, n: 30, m: 22, ink: 0.8 }); b.ball([0.42, -0.42, 0], [0.40, 0.26, 0.36], { c: bone, n: 24, m: 16, ink: 0.8 });
      b.both(s => { b.tube([[0.66, 0.38, s * 0.06], [0.66, 0.46, s * 0.30], [0.40, 0.30, s * 0.62]], u => 0.11, u => 0.09, { c: bone, n: 12, m: 10, ink: 0.7 }); b.tube([[0.56, -0.18, s * 0.44], [0.24, -0.12, s * 0.66], [-0.16, -0.02, s * 0.70]], u => 0.085, u => 0.10, { c: bone, n: 10, m: 10, ink: 0.7 });
        b.ball([0.655, 0.13, s * 0.285], [0.20, 0.225, 0.215], { c: '#0a0610', rot: [s * -0.18, -s * 0.3, 0], n: 22, m: 16, ink: 0 }); b.ball([0.815, 0.12, s * 0.27], 0.085, { c: '#ffffff', you: 0.7, glow: 1, n: 14, m: 10, ink: 0 }); b.ball([0.78, 0.12, s * 0.275], [0.075, 0.14, 0.14], { c: '#ffffff', you: 1, glow: 1, n: 14, m: 10, ink: 0 }); b.tube([[0.845, -0.1, s * 0.03], [0.84, -0.22, s * 0.085]], u => 0.045 + 0.02 * u, null, { c: '#0a0610', ink: 0, n: 5, m: 7 });
        b.tube([[-0.02, -0.30, s * 0.56], [0.1, -0.66, s * 0.54], [0.44, -0.86, s * 0.36], [0.66, -0.90, 0]], u => 0.10, u => 0.13, { c: bone, n: 14, m: 10 }); });
      for (let k = -3; k <= 3; k++) { const a = k * 0.21, x = 0.42 + Math.cos(a) * 0.40, z = Math.sin(a) * 0.62; b.ball([x, -0.52, z], [0.055, 0.11, 0.06], { c: '#fff6dc', gloss: 0.6, n: 10, m: 8, ink: 0.7 }); b.ball([x - 0.05, -0.77, z * 0.92], [0.05, 0.09, 0.055], { c: '#fff6dc', gloss: 0.6, n: 10, m: 8, ink: 0.7 }); } b.ball([0.34, -0.65, 0], [0.38, 0.08, 0.36], { c: '#0a0610', ink: 0, n: 20, m: 8 });
      b.tube([[0.52, 0.86, 0.22], [0.60, 0.74, 0.12], [0.62, 0.72, 0.24], [0.72, 0.56, 0.16]], u => 0.014, null, { c: '#3a2a1a', ink: 0, n: 14, m: 5 });
      const L = []; for (let k = 0; k < 13; k++) { const a = -1.5 + k * 0.25, r = k % 2; L.push([-0.24 - 0.3 * r, 0.62 - 0.18 * Math.abs(a) + 0.08 * r, Math.sin(a) * 0.60, 0.95 + 0.55 * (k % 3 === 1) + 0.22 * r, 0.19, 0.62 + 0.3 * r, Math.sin(a) * 0.22]); } L.push([0.14, 0.92, 0.2, 0.62, 0.13, 0.42, 0.08], [0.14, 0.92, -0.2, 0.75, 0.13, 0.4, -0.08], [-0.72, 0.42, 0.18, 1.3, 0.21, 0.75, 0.1], [-0.72, 0.42, -0.18, 1.12, 0.21, 0.85, -0.1], [-0.76, 0.12, 0.38, 0.85, 0.15, 0.75, 0.2], [-0.76, 0.12, -0.38, 0.95, 0.15, 0.8, -0.2], [-0.84, 0.16, 0, 1.0, 0.17, 0.95, 0]);
      tongues(b, L, (h, y) => ({ c: (X, Y) => steps([[0, '#ffffff'], [0.35, '#ffffff'], [0.62, '#c4c4c4'], [1, '#4a4a4a']], (Y - y) / h), you: (X, Y) => Math.min(1, 0.55 + (Y - y) / h * 1.3) }));
    },
    kaze, rivet,
  };
  const BIG = { koi: 1.18, oni: 0.92 };
  Object.keys(LIST).forEach(k => { NAMES[k] = 1; });

  function create(THREE, id, hex, fine) {
    if (!NAMES[id]) return null; mats(THREE);
    const key = id + (fine ? '+' : ''); let geo = built.get(key); if (!geo) { const b = builder(THREE, fine ? 0.85 : 0.5); LIST[id](b); built.set(key, geo = b.done()); }
    const group = new THREE.Group(), body = new THREE.Group(), mat = toonMat.clone(), line = lineMat.clone(), phase = noise(id.length, hex ? parseInt(hex.slice(1), 16) % 997 : 0, 3) * 20; line.uniforms.zoomCap = lineMat.uniforms.zoomCap;
    const a = new THREE.Mesh(geo, mat), l = new THREE.Mesh(geo, line); body.add(a, l); group.add(body); body.scale.setScalar(SIZE * (BIG[id] || 1)); group.position.set(PLACE.x, PLACE.y, PLACE.z); a.raycast = l.raycast = () => {};
    const color = h => mat.uniforms.you.value.set(h || '#1e8cff'); color(hex); let at = null, fx = PLACE.x, fz = PLACE.z, turn = 0;
    return { group, body, ink: l, color, id,
      update(time, o = {}) {
        const T = time + phase, dt = at === null ? 0 : Math.max(0, Math.min(0.1, time - at)), U = mat.uniforms, W = line.uniforms, blinkAt = (T * 0.37 + phase) % 1.35, v = Math.min(1, (o.speed || 0) / 52), k = 1 - Math.exp(-dt * 6); at = time;
        U.t.value = W.t.value = T; U.blink.value = W.blink.value = blinkAt < 0.045 ? Math.max(0.08, Math.abs(blinkAt - 0.0225) / 0.0225) : 1; U.flap.value = W.flap.value = 0.75 + 0.45 * (o.joy || 0) + 0.25 * v;
        // it flies a little behind his shoulder, further back when he is fast, and swings out of the way when he leans over to its side
        const lean = o.lean || 0, hop = o.joy > 0 ? Math.abs(Math.sin(o.joy * Math.PI * 2)) * 0.42 : 0, tx = o.front ? 5.4 : PLACE.x - 0.34 * v, tz = o.front ? 3.1 : PLACE.z + 1.15 * Math.max(0, lean); fx += (tx - fx) * (dt ? k : 1); fz += (tz - fz) * (dt ? k : 1);
        group.position.set(fx + (o.still ? 0 : 0.10 * Math.sin(T * 1.1)), (o.front ? 2.15 : PLACE.y) + 0.09 * Math.sin(T * 2.1) + hop - 0.12 * Math.max(0, -lean), fz + 0.07 * Math.sin(T * 1.4));
        const g = (T % 9.5) / 1.9, back = o.still || o.joy > 0 || g > 1 ? 0 : Math.min(1, 3.2 * Math.sin(Math.PI * g)) * 2.35;      // (now and then it looks back at its rider)
        turn += (back - turn) * (dt ? 1 - Math.exp(-dt * 7) : 1);
        body.rotation.set(lean * 0.7 + 0.08 * Math.sin(T * 1.7), (o.still ? 0 : -0.10) + 0.10 * Math.sin(T * 0.9) + turn, -0.16 * v + 0.05 * Math.sin(T * 2.1) + (o.spin || 0) + (o.joy > 0 ? (1 - o.joy) * Math.PI * 2 : 0));
        l.visible = !o.low;
      },
      dispose() { group.removeFromParent(); mat.dispose(); line.dispose(); } };
  }
  window.NRBuddies = { create, IDS: Object.keys(LIST), tris: k => built.has(k) ? built.get(k).index.count / 3 : 0, SIZE };
})();
