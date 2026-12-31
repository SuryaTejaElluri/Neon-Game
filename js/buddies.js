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
//       9 fan a gill or paddle, 10 pulse a sound bar, 11 skate, 12 punch,
//       13 spin the leaf rotor, 14 bank a rudder, 15 undulate a fin.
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
      else if (k > 14.5) {
        float phase = t * 3.54 - 3.3 * w + P.x * 1.17;
        P.y += w * (0.61 * sin(phase) + 0.13 * sin(t * 1.77));
        mat2 R = rot(sign(P.z) * (0.28 * sin(phase) - 0.83 * w * cos(phase)));
        N.yz = R * N.yz;
      }
      else if (k > 13.5) {
        mat2 R = rot(w * 0.42 * sin(t * 2.58));
        P -= o; P.xy = R * P.xy; P += o; N.xy = R * N.xy;
      }
      else if (k > 12.5) {
        mat2 R = rot(t * 6.6 + 0.65 * sin(t * 2.4));
        P -= o; P.xz = R * P.xz; P += o; N.xz = R * N.xz;
      }
      else if (k > 11.5) {
        float jab = max(0.0, cos(t * 3.15 - 0.54 * w));
        jab *= jab; jab *= jab; jab *= jab;
        P += vec3(0.68 * jab, 0.08 * sin(4.2 * t + w) + 0.18 * jab, -0.29 * w * jab);
      }
      else if (k > 10.5) {
        float stride = w * sin(t * 3.72);
        mat2 R = rot(0.64 * stride);
        P -= o; P.xy = R * P.xy; P += o; N.xy = R * N.xy;
        P.z += 0.16 * w * max(0.0, -stride);
      }
      else if (k > 9.5) { P.y = o.y + (P.y - o.y) * (0.63 + 0.37 * sin(t * 12.0 + w)); }
      else if (k > 8.5) { mat2 R = rot(0.245 * w * sin(t * 4.4 + abs(w) * 7.0)); P -= o; P.yz = R * P.yz; P += o; N.yz = R * N.yz; }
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
  const taper = (a, b = 0.01, p = 1) => u => a * Math.pow(1 - u, p) + b;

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

  // Draw the eye layers as curved strips directly on the ellipsoid. A single
  // pivot closes the pupil, irises, lashes and catchlights together.
  function animeHead(b, center, radii, paint, style) {
    const [x, y, z] = center, [rx, ry, rz] = radii;
    const { iris, angle = .61, width = .43, height = .34, slope = .16, level = 0, round = false, slit = false } = style;
    b.ball(center, radii, { n: 44, m: 30, c: paint });
    const dark = '#190e29', pivot = [x, y + level * ry, z];
    function surface(a, v, d) {
      const r = Math.sqrt(Math.max(0, 1 - v * v));
      return [x + (rx + d) * r * Math.cos(a), y + ry * v, z + (rz + d) * r * Math.sin(a)];
    }
    b.both(s => {
      const arc = t => Math.sqrt(Math.max(0, 1 - t * t));
      function layer(at, half, base, top, d, c, n = 12, rows = 3) {
        b.patch(n, rows, s, (u, v) => {
          const t = u * 2 - 1, h = at + half * t;
          return surface(s * (angle + width * h), level + slope * h + height * (base(t) * (1 - v) + top(t) * v), d);
        }, { part: 5, pivot, ink: 0, glow: .87, c });
      }
      const crown = t => (round ? .98 : .59) * arc(t), floor = t => -(round ? .98 : 1.05) * arc(t);
      layer(0, 1.08, t => floor(t) - .06, t => crown(t) + .14, .018, dark, 16);
      layer(0, 1, t => floor(t) + .035, t => crown(t) - .04, .032, '#fffbff', 16);
      const irisWidth = round ? .79 : .59;
      layer(-.05, irisWidth, t => -.97 * arc(t), t => crown(t * irisWidth) - .02, .044, dark, 16);
      layer(-.05, irisWidth - .085, t => -.86 * arc(t), t => crown(t * irisWidth) - .09, .056,
        (X, Y) => steps([[-.96, '#fffac2'], [-.57, iris[1]], [0, iris[0]], [.45, '#1f123c']], (Y - pivot[1]) / (ry * height)), 16, 5);
      function oval(at, half, h, r, d, c) {
        layer(at, half, t => h - r * arc(t), t => h + r * arc(t), d, c, 9, 2);
      }
      oval(-.045, slit ? .118 : .307, .04, round ? .637 : .49, .067, dark);
      oval(-.349, .179, .27, .189, .078, '#ffffff');
      oval(.21, .089, -.412, .085, .078, '#fffaff');
      layer(.25, 1.25, t => crown(t) + .012, t => crown(t) + .23 * arc(t), .071, dark, 15, 1);
    });
    return surface;
  }

  // Feather, fur or a lock of hair, broad at the base with a sharp tip.
  function tuft(b, points, r, h, c, o = {}) {
    const profile = u => (.69 + .76 * Math.sin(Math.PI * u)) * Math.pow(1 - u, .81);
    b.tube(points, u => r * profile(u) + .003, u => h * profile(u) + .003, { n: 11, m: 8, c, ink: .68, ...o });
  }

  // A faceted badge in the YZ plane, facing down the track.
  function badge(b, [x, y, z], r, points, c, o = {}) {
    const p = [];
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points, l = i % 2 ? r * .46 : r;
      p.push([0, l * Math.cos(a), l * Math.sin(a)]);
    }
    b.sheet(p.map((q, i) => [[r * .29, 0, 0], q, p[(i + 1) % p.length]]), { at: [x, y, z], c, ink: 0, glow: .51, ...o });
  }
  const swept = (base, len) => ({ part: 3, w: x => Math.max(0, Math.min(1, (base - x) / len)) });

  // Homura. Shoulder, primaries and the shorter gold coverts flex together.
  function homura(b) {
    const red = '#ec1933', fire = '#ff6c0e', hot = '#fff486', gold = '#ffca19', wine = '#850a36';
    const burn = (x, y) => steps([[-.55, wine], [.16, red], [.61, fire], [1, gold]], y);
    const mask = (x, y) => steps([[-.19, '#fff9d4'], [.1, '#fff09c'], [.21, '#fc6420'], [.44, red], [.9, wine]], y);
    b.ball([-.18, -.24, 0], [.84, .55, .54], { c: burn, rot: [0, 0, .18] });
    b.ball([.18, -.37, 0], [.54, .42, .43], { c: '#fff2b6', ink: .25 });
    animeHead(b, [.47, .27, 0], [.645, .61, .66], mask, {
      iris: ['#ca151b', '#ffcf00'], height: .361, angle: .71, width: .489, slope: .21
    });
    b.tube([[.89, .131, 0], [1.16, .12, 0], [1.325, .018, 0], [1.343, -.138, 0]],
      taper(.23), taper(.158), { c: gold, n: 13, gloss: .37, ink: .7 });
    b.tube([[.92, -.065, 0], [1.12, -.09, 0], [1.264, -.081, 0]], taper(.17), taper(.084), { c: '#fc8819', n: 8 });
    const crest = (x, y) => steps([[.57, wine], [.82, red], [1.13, fire], [1.39, hot]], y);
    tuft(b, [[.72, .63, 0], [.48, .92, 0], [-.09, 1.05, 0], [-.5, 1.47, 0]], .194, .238, crest, { glow: .49, n: 18 });
    tuft(b, [[.18, .69, 0], [-.3, .74, 0], [-.75, 1.09, 0]], .16, .194, red);
    badge(b, [1.022, .543, 0], .161, 4, gold);
    b.both(s => {
      tuft(b, [[.92, .39, .26 * s], [.705, .621, .48 * s], [.262, .675, .638 * s], [-.136, .94, .798 * s]],
        .104, .097, gold, { glow: .45 });
      for (let i = 0; i < 3; i++) {
        tuft(b, [[.651, .058 + i * .1, .412 * s], [.331, -.01 + i * .142, .623 * s], [-.223, .03 + .246 * i, .825 * s]],
          .121, .123, [hot, fire, red][i]);
      }
      const wing = { part: s < 0 ? 1 : 2, pivot: [-.156, -.122, .294 * s],
        w: (x, y, z) => Math.max(0, Math.min(1, (Math.abs(z) - .31) / 1.85)) };
      const edge = (x, y, z) => steps([[.31, wine], [.87, red], [1.57, fire], [2.23, hot]], Math.abs(z));
      tuft(b, [[-.051, -.16, .289 * s], [-.12, .22, 1.02 * s], [-.578, .61, 1.63 * s], [-1.063, 1.241, 2.28 * s]],
        .379, .203, edge, { ...wing, n: 19, glow: .33 });
      for (let i = 0; i < 6; i++) {
        const span = 2.39 - .073 * i - .045 * i * i;
        const flare = (x, y, z) => steps([[.3, wine], [.61, red], [.846, i % 2 ? fire : '#ff9932'], [1, '#fff683']], Math.abs(z) / span);
        tuft(b, [[-.25 - i * .073, -.16 - i * .021, .364 * s], [-.674 - .113 * i, .361 - .119 * i, (.94 - .029 * i) * s],
          [-1.101 - .098 * i, .562 - .196 * i, .767 * span * s], [-1.55 - .107 * i, .923 - .293 * i, span * s]],
          .319, .141, flare, { ...wing, n: 14, glow: .35 });
        if (i < 4) tuft(b, [[-.16, -.064, .42 * s], [-.448 - .121 * i, .204 - .11 * i, .891 * s],
          [-.57 - i * .258, .699 - .215 * i, (1.758 - i * .118) * s]], .173, .102, i % 2 ? fire : gold, { ...wing, glow: .5 });
      }
      b.ball([-.447, -.658, .269 * s], [.319, .173, .149], { c: wine, n: 14, m: 10 });
      for (let i = 0; i < 3; i++) tuft(b, [[-.629, -.732, (.18 + .077 * i) * s], [-.774, -.788, (.17 + .09 * i) * s],
        [-.882, -.705, (.15 + .114 * i) * s]], .051, .054, gold, { n: 6 });
      // Scarf-like fire streaming from either side of the breast jewel.
      tuft(b, [[.591, -.394, .084 * s], [.362, -.485, .378 * s], [-.064, -.378, .569 * s], [-.474, -.462, .605 * s]], .058, .094, gold);
    });
    badge(b, [.714, -.405, 0], .224, 4, gold);
    b.ball([.75, -.391, 0], [.064, .114, .083], { c: '#efffff', you: 1, glow: 1, n: 14, m: 10 });
    for (let i = -2; i <= 2; i++) {
      const k = Math.abs(i), len = 3.24 - k * .437, y = -.709 + k * .36;
      const plume = x => steps([[.22, wine], [.48, red], [.76, fire], [.99, hot]], -x / len);
      tuft(b, [[-.615, -.32, .106 * i], [-1.164, -.54, i * .195], [-.694 * len, y - .45, .37 * i], [-len, y + .173, .476 * i]],
        .218, .248, plume, { ...swept(-.6, len - .6), glow: .62, n: 20 });
      tuft(b, [[-.694 * len, y - .47, .37 * i], [-.78 * len, y - .475, .38 * i], [-.934 * len, y - .561, .44 * i]],
        .115, .109, fire, { ...swept(-.6, len - .6), glow: .8 });
    }
  }

  // Seiryu. The ridge, belly and limbs use the same travelling wave as the spine.
  function seiryu(b) {
    const deep = '#162d66', ocean = '#0078a1', jade = '#0dd9c6', ice = '#efffff', gold = '#ffcc4b';
    const scale = (x, y, z) => steps([[-.69, deep], [-.29, ocean], [.3, jade], [.85, '#80ffff']], y + .08 * Math.cos(20 * x + 8 * z));
    const wave = { part: 8, w: x => Math.max(0, Math.min(1, (.47 - x) * .62)) };
    const spine = [[.567, .153, 0], [.194, -.556, .045], [-.423, -.647, .18], [-1.03, .057, .286],
      [-1.664, .23, -.226], [-2.034, -.41, -.118], [-2.61, -.72, .317], [-3.177, -.385, .831]];
    const girth = u => .075 + .299 * (1 - u) ** .67;
    b.tube(spine, girth, null, { ...wave, c: scale, n: 75, m: 19, gloss: .23 });
    b.tube(spine.map(([x, y, z], i) => [x + (i < 2 ? .178 : 0), y - .239 + .024 * i, z]), u => girth(u) * .864,
      u => girth(u) * .56, { ...wave, c: x => Math.sin(x * 20) > .78 ? '#66cbd5' : '#d6fff8', n: 74, m: 13, ink: .12 });
    for (let i = 1; i < spine.length - 1; i++) {
      const [x, y, z] = spine[i], h = .63 - .049 * i;
      tuft(b, [[x, y + h * .34, z], [x - .128, y + h * .976, z], [x - .459, y + h * 1.33, z]],
        .094, .194, i % 2 ? '#7effff' : '#3bbddb', { ...wave, you: .41, glow: .45 });
    }
    for (let i = -2; i <= 2; i++) tuft(b, [[-2.946, -.552, .624], [-3.318, -.412 + i * .096, .969 + i * .096],
      [-3.537 + i * .065, -.123 + i * .182, 1.12 + .129 * i], [-4.043 + .151 * i + .052 * i * i, -.046 + .357 * i, 1.296 + .17 * i]],
      .153, .208, i % 2 ? jade : ice, { ...wave, glow: .36, up: [.12, 1, .36] });
    animeHead(b, [.768, .308, 0], [.692, .619, .676], scale,
      { iris: ['#e9620a', '#ffef33'], angle: .815, width: .444, height: .31, slope: .174, level: .053, slit: true });
    const mane = (x, y) => steps([[-.4, '#5dbfd9'], [.18, ice], [.71, '#fffaff']], y);
    const horn = (x, y) => steps([[.56, '#943918'], [1.14, gold], [1.62, '#fff7a3']], y);
    b.ball([1.327, .002, 0], [.423, .23, .414], { c: '#05193c', n: 22, m: 14 });
    b.ball([1.331, .147, 0], [.462, .251, .424], { c: '#64e6da', n: 24, m: 16, ink: .68 });
    b.ball([1.302, -.141, 0], [.415, .135, .38], { c: ice, n: 22, m: 14, ink: .56 });
    badge(b, [1.362, .571, 0], .179, 4, gold);
    tuft(b, [[.769, .734, 0], [.447, 1.028, 0], [-.061, 1.222, 0]], .186, .234, ice);
    b.both(s => {
      b.ball([1.744, .216, .143 * s], [.043, .038, .079], { c: deep, rot: [s * .45, 0, 0], n: 11, m: 8, ink: 0 });
      b.cone([1.571, -.029, .291 * s], .063, .225, { c: '#ffffff', rot: [Math.PI, 0, -.176], n: 10, ink: .4 });
      tuft(b, [[1.303, .46, .302 * s], [.957, .684, .565 * s], [.592, .763, .663 * s], [.144, 1.063, .838 * s]],
        .114, .116, ice, { n: 16 });
      for (let i = 0; i < 5; i++) {
        const h = i * .218;
        tuft(b, [[.712, h - .133, .338 * s], [.389, h - .186, .654 * s], [-.136, h - .354 + .074 * i, .751 * s],
          [-.344 - .146 * Math.sin(.73 * i), h - .251 + .083 * i, (.705 + .056 * i) * s]], .188, .184, i === 3 ? jade : mane);
      }
      const antler = { c: horn, gloss: .58, n: 17, m: 10 };
      b.tube([[.556, .72, .344 * s], [.357, 1.123, .47 * s], [-.171, 1.218, .544 * s], [-.659, 1.608, .692 * s]],
        taper(.131, .006, .713), null, antler);
      b.tube([[.201, 1.17, .495 * s], [.17, 1.324, .548 * s], [.243, 1.609, .695 * s]], taper(.071), null, antler);
      b.tube([[1.527, .127, .335 * s], [1.526, .037, .68 * s], [1.043, -.246, .929 * s], [.466, -.273, 1.115 * s],
        [-.06, -.607, 1.141 * s], [-.948, -.662, .963 * s]], taper(.03, .008), null, { c: gold, ink: .29, n: 33, m: 7, ...swept(1.21, 2.21) });
      for (const [x, y, z] of [[.209, -.447, .18 * s], [-1.542, .165, .161 * s - .19]]) {
        const reach = x > 0 ? .461 : -.474;
        b.tube([[x, y, z], [x - .143, y - .213, z + .308 * s], [x + reach, y - .452, z + .365 * s]],
          taper(.076, .091), null, { c: ocean, ...wave, n: 12 });
        b.ball([x + reach, y - .457, z + .364 * s], [.171, .107, .153], { c: jade, ...wave, n: 13, m: 9 });
        for (let i = -1; i <= 1; i++) b.cone([x + reach + .144, y - .522, z + .364 * s + .091 * i], .048, .158,
          { c: gold, ...wave, rot: [0, 0, -2.178], n: 6, ink: .31 });
      }
    });
    b.ball([.972, -.619, 0], .247, { c: '#eafcff', you: .68, gloss: .98, glow: .29, n: 22, m: 16 });
    b.ring([.972, -.619, 0], .25, .026, { c: gold, rot: [0, 0, -.34], n: 22 });
  }

  // Mochi. Six petal-like gills breathe open and closed around a cherry blossom.
  function mochi(b) {
    const white = '#fff2f6', peach = '#ffafc2', rose = '#ff457e', pink = '#ff8dba', plum = '#6d2255';
    const skin = (x, y) => steps([[-.69, '#ff99bc'], [-.15, '#ffdee2'], [.438, white], [1, peach]], y);
    const face = animeHead(b, [.33, .115, 0], [.877, .739, .978], skin, {
      iris: ['#7e2059', '#ff5692'], round: true, level: -.027, width: .334, height: .367, angle: .573, slope: .042
    });
    b.ball([-.413, -.275, 0], [.754, .524, .57], { c: skin });
    const swim = { part: 8, w: x => Math.max(0, Math.min(1, (-x - .41) / 1.48)) };
    const tail = [[-.539, -.387, 0], [-1.145, -.273, 0], [-1.486, .239, .066], [-1.964, .452, .124], [-2.334, .284, .184]];
    tuft(b, tail, .127, .654, (x, y) => steps([[-.2, pink], [.289, '#ff538c'], [.714, '#ffbdeb']], y), { ...swim, n: 23, m: 12 });
    b.tube(tail.slice(0, 4), taper(.334, .024), taper(.234), { ...swim, c: '#ffe7f7', n: 21 });
    b.both(s => {
      const blush = face(s * .85, -.344, .024);
      b.ball(blush, [.022, .074, .162], { c: pink, rot: [0, -.84 * s, 0], glow: .65, n: 14, m: 10, ink: 0 });
      for (let i = -1; i <= 1; i++) {
        const h = .207 + .437 * i;
        const base = [.148, .155 + .229 * i, s * .671], end = [-.331 + .141 * i, h + .531 * i, s * (1.766 - .321 * i * i)];
        const gill = { part: 9, pivot: base, w: s * (.69 + .18 * i), n: 17 };
        tuft(b, [base, [.046, h + i * .163, 1.076 * s], [-.048, h + .41 * i, 1.243 * s], end], .213, .263,
          (x, y, z) => mixHex('#db2064', '#ffabdc', (Math.abs(z) - .757) * 1.33), gill);
        tuft(b, [[.175, h - .081 * i, .731 * s], [.199, h + .17 * i, 1.041 * s], [.104, h + .403 * i, 1.347 * s]],
          .057, .062, '#ffdbec', { ...gill, n: 10, ink: 0 });
        b.tube([face(s * (.773 + i * .078), -.38, .048), face(s * (.809 + i * .078), -.314, .048)], .009, null,
          { c: '#ff3263', ink: 0, n: 4, m: 4 });
      }
      for (const hind of [true, false]) {
        const knee = hind ? [-.722, -.422, s * .25] : [.146, -.384, s * .444];
        const paw = hind ? [-1.213, -.716, s * .526] : [.673, -.738, s * .761];
        const o = { c: skin, part: 9, pivot: knee, w: s * (hind ? -1 : 1), n: 11, m: 9 };
        b.tube([knee, [(knee[0] + paw[0]) * .5, -.622, paw[2] * .94], paw], taper(.109, .102), null, o);
        for (let i = -1; i <= 1; i++) b.ball([paw[0] + (hind ? -.041 : .062), paw[1] - .046 * i, paw[2] + i * .073],
          [.113, .079, .067], { ...o, c: peach, ink: .29, n: 9, m: 7 });
      }
      b.tube([[1.196, -.045, 0], [1.2, -.103, .085 * s], [1.183, -.077, .168 * s]], .022, null,
        { c: plum, ink: 0, n: 10, m: 6 });
    });
    b.ball([1.175, -.149, 0], [.033, .113, .107], { c: plum, ink: 0, n: 16, m: 10 });
    b.ball([1.192, -.182, 0], [.021, .06, .081], { c: rose, ink: 0, n: 12, m: 8 });
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      b.ball([.682, .656 + .174 * Math.cos(a), .638 + .174 * Math.sin(a)], [.087, .188, .134],
        { c: i % 2 ? rose : '#ff6490', rot: [a, 0, 0], n: 16, m: 10, ink: .602 });
    }
    b.ball([.783, .656, .638], [.081, .115, .114], { c: '#ffcf38', gloss: .612, n: 14, m: 9 });
    for (const [x, y, z, r] of [[-.838, .76, -.43, .125], [-1.38, .937, .113, .081], [-1.676, -.697, .223, .126]]) {
      b.ball([x, y, z], r, { c: '#f4ffff', you: .64, gloss: 1, part: 6, pivot: [-.957, 0, 0], w: .63, n: 13, m: 10, ink: .29 });
    }
  }

  // Ronin. The crescent sits on the visor, in front of the ears. Behind it the
  // armour wraps only around the back, leaving the face open from both sides.
  function ronin(b) {
    const black = '#21182f', iron = '#302944', red = '#db1038', gold = '#ffc334', fur = '#453652', white = '#fff5e3';
    const gilded = (x, y) => steps([[.46, '#d8640a'], [.86, gold], [1.41, '#fffca7']], y);
    const face = animeHead(b, [.272, .131, 0], [.667, .665, .747], (x, y, z) =>
      Math.abs(z) < .157 - (y - .044) * .65 ? white : mixHex(black, fur, y + .43),
      { iris: ['#008580', '#79ff9a'], level: .035, slope: .224, width: .426, height: .324, slit: true });
    b.ball([.961, .021, 0], [.039, .045, .081], { c: '#682337', n: 12, m: 8, ink: .38 });
    b.ball([-.287, -.54, 0], [.536, .47, .457], { c: iron });
    b.ball([.097, -.628, 0], [.299, .353, .431], { c: '#51233b', ink: .51 });
    for (let i = 0; i < 3; i++) b.tube([[.236, -.629 - i * .104, -.358], [.402 - .037 * i, -.701 - i * .104, 0],
      [.236, -.629 - i * .104, .358]], .019, .051, { c: i === 1 ? gold : iron, n: 12, m: 6 });
    b.both(s => {
      b.tube([[.935, -.009, 0], [.917, -.066, .088 * s], [.927, -.047, .176 * s]], .014, null, { c: black, ink: 0, n: 7, m: 5 });
      for (const h of [-.415, -.296]) {
        b.tube([face(.76 * s, h, .033), face(1.012 * s, h + .061, .036), face(1.218 * s, h + .123, .041)],
          taper(.024), null, { c: red, glow: .47, ink: 0, n: 9, m: 5 });
        tuft(b, [[.586, h + .119, .493 * s], [.416, h + .158, .717 * s], [.316, h + .264, .92 * s]], .118, .119, white);
      }
      const ear = [[.13, .509, .412 * s], [.013, .866, .672 * s], [-.017, 1.309, .903 * s]];
      tuft(b, ear, .302, .261, black, { up: [1, .12, 0], n: 14, m: 10 });
      tuft(b, [[.323, .675, .541 * s], [.163, .927, .733 * s], [.053, 1.206, .867 * s]], .143, .079, '#fb5c65', { up: [1, 0, 0] });
      // Braced front paws and layered shoulder plates.
      b.tube([[-.179, -.464, .338 * s], [.026, -.643, .529 * s], [.448, -.777, .495 * s]], .168, null, { c: black, n: 11 });
      for (let j = 0; j < 3; j++) b.ball([-.089 + j * .111, -.513 - j * .075, .579 * s], [.247, .184, .131],
        { c: j === 1 ? '#a52a32' : iron, rot: [0, 0, -.792], n: 14, m: 9 });
      b.rod([.404, -.747, .515 * s], .186, .161, .112, { c: gold, rot: [0, 0, -1.92], n: 13 });
      b.ball([.565, -.798, .481 * s], [.188, .149, .164], { c: white, n: 15, m: 11 });
      for (let i = -1; i <= 1; i++) b.ball([.682, -.817, .487 * s + i * .086], [.077, .081, .057], { c: white, n: 8, m: 7, ink: .39 });
      b.ball([-.678, -.784, .312 * s], [.364, .203, .167], { c: black, rot: [0, 0, .42], n: 17, m: 10 });
      b.ball([-.951, -.892, .313 * s], [.173, .127, .15], { c: white, n: 11, m: 9 });
    });
    b.ball([.074, .429, 0], [.683, .552, .768], { c: iron, gloss: .36, n: 32, m: 19 });
    for (let i = 0; i < 4; i++) {
      const h = .547 - i * .21, z = .75 + .076 * i;
      const path = [[.391 - .076 * i, h, -z], [-.209, h, -.934 * z], [-.557, h, -.623 * z],
        [-.636 - .071 * i, h, 0], [-.557, h, .623 * z], [-.209, h, .934 * z], [.391 - .076 * i, h, z]];
      b.tube(path, .086, .158, { c: i % 2 ? iron : black, n: 27 });
      b.tube(path.map(([x, y, v]) => [x - .043, y - .083, v * 1.069]), .031, .039, { c: i === 3 ? gold : red, n: 28, m: 5, ink: .24 });
      b.both(s => b.ball([.292 - .071 * i, h, (z + .079) * s], .043, { c: gold, n: 8, m: 7, ink: .18 }));
    }
    b.tube([[.172, .56, -.829], [.704, .574, -.583], [.968, .586, 0], [.704, .574, .583], [.172, .56, .829]],
      .174, .099, { c: black, n: 28 });
    b.tube([[.807, 1.385, -.933], [.921, .891, -.628], [.991, .731, 0], [.921, .891, .628], [.807, 1.385, .933]],
      u => .004 + .088 * Math.sin(Math.PI * u), u => .002 + .142 * Math.sin(Math.PI * u), { c: gilded, n: 38, m: 11, gloss: .48 });
    badge(b, [1.075, .768, 0], .184, 5, red);
    b.ball([1.121, .768, 0], .065, { c: '#ffffff', you: 1, glow: .8, n: 11, m: 8 });
    b.ring([.081, -.342, 0], .521, .143, { c: red, n: 32, m: 13, rot: [0, 0, -.098] });
    for (const k of [-1, 1]) {
      const cloth = [[-.32, -.39, .453], [-.88, -.19 + k * .136, .521], [-1.518, -.1 + k * .318, .616], [-2.167, .136 + k * .332, .448]];
      tuft(b, cloth, .058, .18, k === 1 ? '#ff2147' : '#a7072d', { ...swept(-.321, 1.843), n: 22 });
    }
    b.tube([[-.588, -.578, -.081], [-1.139, -.495, -.223], [-1.506, .297, -.23], [-1.915, .635, -.214], [-2.202, .422, -.224],
      [-2.036, .235, -.204]], .113, null, { ...swept(-.601, 1.53), c: (x, y) => x < -1.7 && y < .429 ? white : Math.cos(15 * x) > .39 ? '#975436' : black, n: 45, m: 11 });
  }

  // Yume leans over the broom handle. Split bangs leave two windows for her eyes.
  function yume(b) {
    const plum = '#35205c', purple = '#733bd5', gold = '#ffcb4b', light = '#fff2bb', skin = '#ffdfd1', boot = '#351d4d';
    const hair = (x, y) => steps([[-.735, '#ff83ce'], [-.16, '#ac83fd'], [.356, '#e6ceff'], [.91, '#9070e8']], y);
    const face = animeHead(b, [.193, .18, 0], [.658, .653, .692], skin, {
      iris: ['#7330b4', '#48dfff'], angle: .553, height: .349, level: -.078, width: .382, slope: .041, round: true
    });
    b.ball([.808, -.046, 0], [.029, .079, .092], { c: '#862053', n: 16, m: 11, ink: 0 });
    b.ball([.812, -.073, 0], [.018, .042, .068], { c: '#ff7594', n: 11, m: 8, ink: 0 });
    b.ball([-.174, .264, 0], [.674, .726, .752], { c: hair, n: 29, m: 19 });
    tuft(b, [[.435, .843, .097], [.787, .56, .035], [.856, .3, -.085], [.864, .165, .042]],
      .182, .093, hair, { up: [1, 0, 0], n: 17, m: 11 });
    b.ball([-.077, -.596, 0], [.342, .417, .337], { c: purple, rot: [0, 0, -.413] });
    b.rod([-.233, -.765, 0], .488, .251, .357, { c: plum, rot: [0, 0, -.425] });
    b.rod([-.301, -.892, 0], .507, .469, .056, { c: gold, rot: [0, 0, -.425] });
    b.both(s => {
      b.ball(face(.821 * s, -.45, .023), [.022, .054, .104], { c: '#ff9eb0', ink: 0, n: 13, m: 8, rot: [0, -.794 * s, 0] });
      tuft(b, [[.348, .862, .063 * s], [.646, .703, .254 * s], [.675, .54, .431 * s], [.707, .376, .518 * s]],
        .211, .137, hair, { up: [1, 0, 0], n: 16 });
      tuft(b, [[.227, .719, .432 * s], [.489, .421, .627 * s], [.366, -.019, .685 * s], [.643, -.309, .682 * s]],
        .148, .135, hair, { up: [1, 0, .07], n: 17 });
      const flow = swept(-.322, 1.269);
      for (let i = 0; i < 3; i++) {
        const h = .226 - i * .261;
        tuft(b, [[-.289, .472, .434 * s], [-.451, h, .594 * s], [-.954, h - .166, (.723 - i * .04) * s],
          [-1.622 + .204 * i, h + .123 * i, (.617 - i * .055) * s]], .164, .224, hair, { ...flow, n: 17 });
      }
      // One knee on each side of the broom, with turned-up boots.
      b.tube([[-.257, -.733, .21 * s], [.185, -.861, .397 * s], [.106, -1.142, .412 * s]], .13, null, { c: '#ffeafe', n: 12 });
      b.rod([.098, -1.159, .415 * s], .138, .167, .234, { c: boot, rot: [0, 0, -.221], n: 15 });
      b.ring([.108, -1.089, .415 * s], .157, .025, { c: gold, rot: [0, 0, -.221], n: 17 });
      b.ball([.204, -1.276, .428 * s], [.228, .122, .145], { c: plum, rot: [0, 0, .114], n: 15, m: 10 });
      b.tube([[.002, -.451, .226 * s], [.251, -.532, .394 * s], [.572 + s * .085, -.694, .138 * s]],
        u => .137 + u * .062, null, { c: purple, n: 16, m: 11 });
      b.ball([.508 + s * .081, -.669, .202 * s], [.145, .181, .17], { c: '#ffedee', n: 12, m: 9 });
      b.ball([.649 + s * .091, -.726 + s * .019, .072 * s], [.119, .117, .101], { c: skin, n: 13, m: 9 });
    });
    badge(b, [.326, -.471, 0], .14, 5, gold);
    // Broom binding, fanned bristles and a floating star inside a crescent.
    b.tube([[-1.386, -1.123, 0], [-.339, -.976, 0], [.738, -.746, 0], [1.286, -.614, .171]], .065, null, { c: '#9c4237', n: 15 });
    for (let i = -3; i <= 3; i++) {
      const z = .231 * Math.sin(i * 2.693);
      tuft(b, [[-1.089, -1.082, 0], [-1.571, -1.136 + .075 * i, z * .79], [-2.016, -1.075 + i * .126, z],
        [-2.524 + Math.abs(i) * .123, -.897 + .162 * i, z]], .153, .148, i % 2 ? '#f5a13f' : '#ffe677',
        { ...swept(-1.092, 1.398), n: 15, glow: .29 });
    }
    b.rod([-1.267, -1.11, 0], .182, .228, .18, { c: purple, rot: [0, 0, 1.706], n: 14 });
    b.tube([[1.558, -.563, .288], [1.286, -.606, .171], [1.092, -.409, .157], [1.144, -.208, .196], [1.347, -.105, .278]],
      u => .104 * Math.sin(Math.PI * u) + .005, null, { c: gold, glow: .42, n: 24, m: 10 });
    badge(b, [1.416, -.331, .265], .143, 5, light, { rot: [0, -.841, 0], glow: .81, you: .65 });
    const tilt = [0, 0, .091];
    b.rod([.013, .68, 0], 1.046, 1.019, .084, { c: plum, rot: tilt, n: 51 });
    b.ring([.013, .668, 0], 1.043, .026, { c: gold, rot: tilt, n: 48 });
    b.tube([[.021, .67, 0], [-.047, 1.013, 0], [-.27, 1.359, .045], [-.707, 1.536, .049], [-1.096, 1.296, .087]],
      taper(.768, .012, 1.31), null, { c: plum, up: [.003, 0, 1], n: 25, m: 24 });
    b.rod([-.018, .853, 0], .779, .684, .176, { c: purple, n: 34, rot: tilt });
    b.ring([-.013, .928, 0], .69, .032, { c: gold, n: 36, rot: tilt });
    badge(b, [.614, .934, .419], .236, 5, gold);
    b.ball([.666, .934, .421], .082, { c: '#fefeff', you: .923, glow: .74, n: 13, m: 10 });
    b.ball([-1.087, 1.242, .087], .099, { c: gold, gloss: .67, n: 13, m: 9 });
  }

  // Riff. The smile and individual teeth wrap around the snout. The five bars
  // on either headphone pulse in a different order, without an audio source.
  function riff(b) {
    const blue = '#2860cd', indigo = '#112659', purple = '#8141fa', aqua = '#38fff2', neon = '#ff3382', white = '#ecfdff';
    const paint = (x, y) => steps([[-.322, white], [-.126, '#cdfcfc'], [-.044, '#49d5f5'], [.458, blue], [.882, indigo]], y);
    const face = animeHead(b, [.478, .026, 0], [.969, .804, .897], paint,
      { iris: ['#db1040', '#ffc23d'], level: .213, angle: .691, width: .32, height: .249, slope: .124 });
    const wave = { part: 8, w: x => Math.min(1, Math.max(0, (-x - .33) * .713)) };
    const body = [[.35, 0, 0], [-.254, -.016, 0], [-1.105, -.228, .03], [-1.81, -.048, .032], [-2.166, .14, 0]];
    b.tube(body, taper(.678, .132, 1.23), taper(.59, .144), { c: paint, ...wave, n: 33, m: 24 });
    const fin = (x, y) => steps([[.462, blue], [1.12, indigo], [1.25, aqua]], y);
    tuft(b, [[-.214, .427, 0], [-.36, .905, 0], [-.794, 1.204, .033], [-1.134, 1.323, 0]], .176, .343, fin,
      { up: [1, -.15, .008], n: 19, m: 12 });
    for (const i of [-1, 1]) tuft(b, [[-1.851, .033, 0], [-2.13, .138 + .266 * i, 0], [-2.378, .17 + i * .676, .039],
      [-2.813 + i * .086, .247 + .976 * i, 0]], .089, .272,
      (x, y) => Math.abs(y - .226) > .735 ? aqua : blue, { ...wave, n: 17 });
    b.both(s => {
      // Upper and lower jaw lines meet at the dimples.
      const high = t => -.233 + .182 * t * t, low = t => high(t) - .449 * Math.pow(1 - t * t, .97);
      const strip = (a, len, base, top, d, c, segments, rows) => b.patch(segments, rows, s, (u, v) =>
        face(s * (a + u * len) * .975, base(u) * (1 - v) + top(u) * v, d), { c, glow: .61, ink: 0 });
      strip(0, 1, low, high, .029, '#311039', 28, 5);
      strip(0, .627, u => low(u * .627) + .026, u => low(u * .627) + .026 + .126 * (1 - u), .044, neon, 16, 2);
      for (let i = 0; i < 5; i++) {
        const t = u => (i + u) / 5;
        strip(i * .2, .199, u => high(t(u)) - .024 - .198 * (1 - t(u) ** 2) * (1 - Math.abs(2 * u - 1)),
          u => high(t(u)) - .018, .053, white, 5, 1);
      }
      b.ball(face(.173 * s, -.032, .016), [.024, .019, .047], { c: indigo, ink: 0, n: 8, m: 6 });
      tuft(b, [[.028, -.378, .403 * s], [-.421, -.528, .937 * s], [-1.223, -.443, 1.473 * s]],
        .356, .121, (x, y, z) => Math.abs(z) > 1.093 ? '#3afaff' : blue, { part: 9, pivot: [.028, -.378, .403 * s], w: s * .57, n: 15 });
      // Cans sit on a padded arc behind the dorsal fin.
      const rot = [s * Math.PI / 2, 0, 0];
      b.rod([-.168, .141, s * .771], .489, .49, .216, { c: indigo, rot, n: 32 });
      b.rod([-.168, .141, s * .931], .465, .421, .151, { c: purple, rot, n: 33 });
      b.rod([-.168, .141, s * 1.012], .389, .375, .066, { c: '#211239', rot, n: 30 });
      b.ring([-.168, .141, s * 1.05], .366, .033, { c: neon, glow: 1, up: false, n: 32, m: 8, ink: 0 });
      for (let i = -2; i <= 2; i++) {
        const at = [-.168 + .104 * i, .141, s * 1.062];
        b.box([.067, .515 - Math.abs(i) * .128, .045], { at, c: i === 0 ? '#ffffff' : aqua, you: i === 0 ? .62 : .087,
          glow: 1, ink: 0, part: 10, w: i * 2.129 });
      }
    });
    b.tube([[-.168, .353, -.869], [.01, .725, -.631], [.126, .87, 0], [.01, .725, .631], [-.168, .353, .869]],
      .149, .079, { c: purple, n: 27, m: 10, up: [.012, 1, 0] });
    b.tube([[-.047, .576, -.807], [.112, .802, -.494], [.168, .948, 0], [.112, .802, .494], [-.047, .576, .807]],
      .033, null, { c: neon, n: 28, m: 7, glow: .97, ink: 0 });
  }

  // Raiko. Hard-edged armour over the dark frame, swept stabilizers and
  // two thruster bells with a bright core inside each exhaust plume.
  function raiko(b) {
    const pearl = '#f7fcff', white = '#bccdeb', gold = '#ffbc12', coal = '#11142b', blue = '#2349c9', cyan = '#28f5ff';
    const armor = (x, y) => mixHex(white, pearl, y + .37);
    function plate(s, p, c, glow = 0) {
      const pts = p.map(([x, y, z]) => [x, y, z * s]);
      b.sheet(pts.slice(1, -1).map((v, i) => [pts[0], v, pts[i + 2]]), { c, glow, thick: .018, ink: .64 });
    }
    b.ball([.196, .336, 0], [.679, .635, .694], { c: armor, n: 23, m: 16 });
    b.ball([.444, .276, 0], [.53, .437, .603], { c: coal, n: 22, m: 14 });
    b.box([.596, .646, .736], { at: [-.233, -.448, 0], c: coal, rot: [0, 0, -.31] });
    b.box([.479, .287, .534], { at: [-.371, -.758, 0], c: blue, rot: [0, 0, .31] });
    b.both(s => {
      const rot = [Math.PI / 2, 0, 0];
      // Lightning crest and the visor cut under it.
      plate(s, [[.847, .693, .031], [.289, 1.413, .031], [-.118, 1.54, .078], [.262, 1.126, .103],
        [-.713, 1.289, .115], [.286, .634, .167]], gold, .47);
      plate(s, [[.939, .612, .233], [.578, .846, .327], [.193, .774, .657], [.699, .522, .559]], blue);
      plate(s, [[.971, .485, .192], [.788, .638, .523], [.285, .633, .821], [.759, .454, .551]], gold, .27);
      plate(s, [[.996, .292, 0], [.8, .47, .521], [.477, .639, .556], [.674, .832, .244], [.923, .731, 0]], pearl);
      plate(s, [[.672, .549, .54], [.783, .469, .513], [.461, .313, .711], [.139, .321, .733], [.372, .69, .55]], white);
      b.patch(13, 2, s, (u, v) => {
        const h = .251 + .182 * u - (1 - v) * .162 * Math.sin(Math.PI * u) ** .54;
        const a = .087 + .999 * u;
        return [.445 + .55 * Math.cos(a), h, .638 * Math.sin(a) * s];
      }, { c: cyan, part: 5, pivot: [.571, .273, 0], glow: 1, ink: 0 });
      plate(s, [[1.039, .161, 0], [.857, .093, .279], [.766, -.167, .271], [.997, -.182, 0]], pearl);
      plate(s, [[.743, .081, .351], [.646, .257, .549], [.341, .325, .716], [.396, -.178, .634], [.619, -.287, .484]], armor);
      b.rod([.101, .299, .697 * s], .268, .265, .14, { c: coal, rot, n: 11 });
      b.rod([.101, .299, .784 * s], .216, .208, .08, { c: blue, rot, n: 11 });
      b.rod([.101, .299, .832 * s], .118, .116, .03, { c: cyan, glow: .96, rot, n: 11 });
      plate(s, [[.277, .088, .814], [-.12, .244, .799], [-.843, .992, .965], [-.043, .519, .74]], pearl);
      // Shoulder shields, elbow joints, gauntlets and individual knuckles.
      b.ball([-.23, -.314, .583 * s], .276, { c: coal, n: 13, m: 9 });
      b.box([.503, .433, .486], { at: [-.198, -.319, .808 * s], c: blue, rot: [s * .17, 0, -.36] });
      plate(s, [[.162, -.319, 1.016], [-.18, .018, 1.052], [-.811, .063, 1.135], [-.462, -.548, 1.104], [-.091, -.607, 1.03]], pearl);
      plate(s, [[-.111, -.213, 1.108], [-.68, -.015, 1.18], [-.372, -.294, 1.179], [-.492, -.322, 1.167], [-.019, -.491, 1.093]], gold, .29);
      b.box([.582, .261, .265], { at: [.116, -.636, .728 * s], c: coal, rot: [0, 0, -.593] });
      const fx = .419 + s * .173;
      b.rod([fx, -.712, .694 * s], .306, .231, .469, { c: pearl, rot: [0, 0, -1.474], n: 12 });
      b.rod([fx + .122, -.702, .694 * s], .273, .26, .079, { c: blue, rot: [0, 0, -1.474], n: 11 });
      b.box([.258, .297, .328], { at: [fx + .285, -.664, .69 * s], c: coal, rot: [0, 0, .102] });
      for (let i = -1; i <= 1; i++) b.box([.165, .124, .095], { at: [fx + .393, -.619, .692 * s + i * .106], c: '#484664' });
      plate(s, [[.184, -.379, .034], [-.023, -.281, .412], [.135, -.49, .432], [.256, -.613, .068]], blue);
      b.box([.378, .314, .287], { at: [-.676, -.902, .297 * s], c: white, rot: [0, 0, .493] });
      b.box([.532, .312, .327], { at: [-1.032, -.861, .334 * s], c: pearl, rot: [0, 0, -.395] });
      b.box([.226, .415, .353], { at: [-1.263, -.872, .343 * s], c: blue, rot: [0, 0, -.416] });
      // Wing-shaped stabilizers over the nozzles.
      plate(s, [[-.371, .097, .481], [-.628, .642, .644], [-1.897, 1.394, 1.288], [-1.672, .578, 1.183], [-.913, .105, .622]], blue);
      plate(s, [[-.644, .609, .694], [-1.914, 1.414, 1.323], [-1.578, .993, 1.193], [-.81, .491, .793]], pearl);
      plate(s, [[-.853, .364, .755], [-1.858, 1.127, 1.322], [-1.652, .812, 1.229]], cyan, 1);
      const side = .716 * s;
      b.rod([-.905, .018, side], .253, .194, .894, { c: coal, rot: [0, 0, -1.58], n: 14 });
      b.rod([-1.19, .018, side], .274, .247, .179, { c: gold, rot: [0, 0, -1.58], n: 13 });
      b.rod([-1.357, .018, side], .217, .22, .068, { c: cyan, glow: 1, rot: [0, 0, -1.58], n: 14 });
      const jet = { part: 4, pivot: [-1.367, .018, side], w: x => Math.max(0, (-x - 1.37) * .831), glow: 1, ink: 0, n: 16 };
      b.tube([[-1.341, .018, side], [-1.814, .018, side], [-2.592, .057, side]], taper(.193), null,
        { ...jet, c: x => mixHex(blue, cyan, (x + 2.357) * 1.48), you: .44 });
      for (let j = -1; j <= 1; j += 2) tuft(b, [[-1.373, .043 + .109 * j, side], [-1.744, .038 + .144 * j, side], [-2.159, .039 + .159 * j, side]],
        .041, .068, '#a2ffff', jet);
    });
    b.box([.182, .313, .172], { at: [.94, .678, 0], c: blue, rot: [0, 0, .175] });
    b.box([.084, .211, .108], { at: [1.014, .7, 0], c: cyan, glow: .93, rot: [0, 0, .175] });
    b.box([.147, .18, .142], { at: [.973, -.116, 0], c: gold, rot: [0, 0, -.232] });
    b.ball([.242, -.454, 0], [.097, .128, .144], { c: cyan, you: .481, glow: .94, n: 12, m: 8 });
  }

  // Six-sided ice and gemstone spires. Separate facets keep their edges sharp
  // at race resolution, even when the outline is switched off.
  function crystal(b, from, tip, radius, palette, o = {}) {
    const a = b.V(...from), axis = b.V(...tip).sub(a), d = axis.clone().normalize();
    const u = b.V(0, 0, 0).crossVectors(d, Math.abs(d.y) < .91 ? b.V(0, 1, 0) : b.V(1, 0, 0)).normalize();
    const v = b.V(0, 0, 0).crossVectors(d, u);
    function ringAt(f, r) {
      return Array.from({ length: 6 }, (_, i) => {
        const theta = i * Math.PI / 3;
        return a.clone().addScaledVector(axis, f).addScaledVector(u, Math.cos(theta) * r).addScaledVector(v, Math.sin(theta) * r).toArray();
      });
    }
    const foot = ringAt(0, radius * .52), rim = ringAt(.55, radius);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, paint = { ink: .28, thick: .002, glow: .48, ...o };
      b.sheet([[foot[i], rim[i], rim[j]], [foot[i], rim[j], foot[j]]], { ...paint, c: palette[i % 3] });
      b.sheet([[rim[i], tip, rim[j]]], { ...paint, c: palette[1 + (i + 1) % 3] });
    }
  }

  // Yuki glides on two independent skates. The boot, supports and cutting
  // edge share the same hip pivot so they stay connected through each stride.
  function yuki(b) {
    const navy = '#132955', blue = '#2450b5', snow = '#f6fdff', aqua = '#26e3ff', gold = '#ffbd29';
    const ice = ['#3a8dfd', '#47dafa', '#a9faff', '#ffffff'];
    const back = (x, y) => mixHex(navy, blue, (y + .41) * .64);
    b.ball([-.173, -.341, 0], [.657, .639, .613], { c: back, rot: [0, 0, -.334] });
    b.ball([.099, -.419, 0], [.449, .497, .484], { c: snow, ink: .21, n: 23, m: 15 });
    const face = animeHead(b, [.112, .347, 0], [.764, .723, .803], back,
      { iris: ['#0a459f', '#1be7ff'], level: -.047, width: .373, angle: .591, height: .327, slope: .116 });
    b.tube([[.773, .196, 0], [.927, .193, 0], [1.089, .114, 0]], taper(.168, .034), taper(.085, .017),
      { c: gold, n: 11, m: 10, ink: .54 });
    b.ball([.899, .108, 0], [.123, .064, .126], { c: '#ff8610', n: 13, m: 8, ink: .59 });
    crystal(b, [.439, .913, 0], [.16, 1.64, 0], .181, ice);
    badge(b, [.691, .799, 0], .157, 4, '#f9ffff');
    for (const j of [-1, 0, 1]) tuft(b, [[-.558, -.494, j * .128], [-.881, -.642, j * .23], [-1.258, -.417, j * .306]], .143, .124, navy);
    b.ring([-.015, -.134, 0], .582, .133, { c: aqua, you: .36, n: 32, m: 11, rot: [0, 0, -.129] });
    b.both(s => {
      // A heart-shaped bib, curved around the shell underneath the eyes.
      b.patch(31, 14, s, (u, v) => {
        const top = .719 - .367 * Math.exp(-32 * u * u) - .956 * u ** 4;
        return face(1.383 * u * s, -.812 + (top + .812) * v, .009);
      }, { c: snow, ink: 0 });
      b.ball(face(.845 * s, -.36, .028), [.024, .046, .125], { c: '#ffa0b9', ink: 0, n: 13, m: 8, rot: [0, -.859 * s, 0] });
      crystal(b, [.362, .844, .241 * s], [.097, 1.347, .58 * s], .135, ice);
      crystal(b, [.197, .807, .456 * s], [-.33, 1.136, .783 * s], .129, ice);
      b.tube([[.628, .677, .226 * s], [.41, .829, .481 * s], [.008, .807, .68 * s]], .028, null,
        { c: '#b3fbff', ink: .26, n: 13, m: 6 });
      const wing = { part: 9, pivot: [-.07, -.227, .451 * s], w: -.85 * s };
      tuft(b, [[-.011, -.193, .405 * s], [-.216, -.146, 1.044 * s], [-.846, .103, 1.759 * s]], .347, .152, back, { ...wing, n: 19 });
      for (let j = 0; j < 3; j++) crystal(b, [-.108 - j * .163, -.181, (.88 - .093 * j) * s],
        [-.775 - .251 * j, .042 + .145 * j, (1.772 - j * .263) * s], .126, ice, wing);
      const hip = { part: 11, pivot: [-.088, -.712, s * .298], w: s };
      b.ball([-.035, -.914, .349 * s], [.286, .262, .204], { c: navy, n: 15, m: 10, ...hip });
      b.ball([.118, -1.068, .365 * s], [.402, .173, .218], { c: blue, n: 20, m: 12, ...hip });
      b.ball([.354, -1.064, .365 * s], [.182, .145, .199], { c: snow, n: 13, m: 9, ink: .38, ...hip });
      b.ring([-.038, -.934, .356 * s], .212, .047, { c: aqua, n: 17, glow: .68, ...hip });
      for (const x of [-.092, .283]) b.box([.106, .189, .097], { at: [x, -1.219, .365 * s], c: snow, ...hip });
      b.tube([[-.444, -1.204, .365 * s], [-.272, -1.313, .365 * s], [.417, -1.313, .365 * s], [.666, -1.154, .365 * s]],
        .044, .069, { c: (x, y) => y > -1.314 ? aqua : snow, glow: .74, n: 18, m: 6, ...hip });
      const scarf = [[-.462, -.136, s * .227], [-1.016, .026 + .114 * s, .321 * s], [-1.552, -.168 + .211 * s, .366 * s],
        [-2.033 + .166 * s, .053 + .28 * s, .313 * s]];
      b.tube(scarf, .046, u => .132 - .031 * u, { c: x => x < -1.58 && x > -1.713 ? snow : aqua,
        you: .39, ...swept(-.47, 1.601), n: 28, m: 6 });
    });
    badge(b, [.656, -.177, 0], .212, 6, snow);
    b.ball([.726, -.17, 0], .066, { c: blue, glow: .42, n: 10, m: 7 });
  }

  // Ignis is a wisp with no legs. The ribbons of fire pull away from the
  // dark core. Each stone gauntlet gets its own beat of the one-two punch.
  function ignis(b) {
    const core = '#29132d', lava = '#ff4210', hot = '#ffc113', white = '#fff5af', red = '#ed1033', coal = '#4e1634';
    const burn = (x, y, z) => steps([[-.64, '#ff6410'], [.36, '#ffdf18'], [.79, '#ff850b'], [1.11, lava], [1.61, red]], y + .157 * Math.sin(5 * x - z));
    const flare = (path, r, h, c) => {
      const [x, y, z] = path[0], [X, Y, Z] = path[path.length - 1], length = Math.hypot(X - x, Y - y, Z - z);
      tuft(b, path, r, h, c, { n: 15, m: 9, glow: .91, part: 4, pivot: path[0], ink: .32,
        w: (i, j, k) => Math.min(1, Math.hypot(i - x, j - y, k - z) / length) ** 1.76 });
    };
    b.ball([-.167, .102, 0], [.861, .935, .915], { c: burn, n: 31, m: 21, glow: .778 });
    b.tube([[.019, -.269, 0], [-.163, -.824, 0], [-.921, -1.039, .057], [-1.455, -.863, .06], [-1.819, -.41, .15]],
      taper(.588, .006, .92), taper(.493, .001, .94), { c: x => steps([[-1.76, red], [-1.223, lava], [-.747, hot], [.02, white]], x),
        ...swept(-.254, 1.514), glow: .84, n: 28, m: 13 });
    flare([[.34, .681, 0], [.103, 1.248, .035], [-.621, 1.582, .094], [-.776, 2.213, 0]], .442, .433, burn);
    flare([[.232, .777, 0], [.364, 1.057, 0], [-.06, 1.488, .018]], .225, .187, hot);
    flare([[-.533, .278, 0], [-1.126, .578, .02], [-1.278, 1.151, .104], [-1.71, 1.335, .061]], .34, .401, burn);
    const face = animeHead(b, [.395, .153, 0], [.693, .727, .802],
      (x, y) => steps([[-.634, '#901c35'], [-.266, coal], [.181, core], [.835, '#520f2d']], y),
      { iris: ['#eb1e04', '#ffcb09'], angle: .624, height: .324, level: .046, slope: .219, width: .427, slit: true });
    b.both(s => {
      for (let j = 0; j < 3; j++) {
        const y = .432 - j * .368;
        flare([[.078, y, .561 * s], [-.276, y + .318, .876 * s], [-.835, y + .489, (.969 + .088 * j) * s],
          [-1.013 - .271 * j, y + .977 - j * .215, (.781 + .248 * j) * s]], .254, .34, j === 1 ? lava : burn);
        flare([[.266, y, .571 * s], [.141, y + .173, .772 * s], [-.394, y + .428, .987 * s]], .149, .209, hot);
      }
      tuft(b, [[.995, .318, .209 * s], [.82, .574, .453 * s], [.582, .741, .543 * s], [.53, .978, .589 * s]],
        .074, .116, hot, { n: 15, glow: 1 });
      b.patch(13, 2, s, (u, v) => face(.413 * s * u, -.637 + .174 * u * u + .182 * v * (1 - u * u), .026), { c: hot, ink: 0, glow: 1 });
      b.patch(9, 1, s, (u, v) => face(.087 * s * (1 + 2 * u), -.453 + .012 * u - (.139 - .116 * v) * (1 - Math.abs(2 * u - 1)), .041), { c: white, ink: 0, glow: 1 });
      const hand = { part: 12, pivot: [.28, -.492, 1.072 * s], w: s };
      b.ball([.411, -.492, 1.073 * s], [.336, .354, .343], { c: core, ...hand, n: 17, m: 11 });
      for (let j = -1; j <= 1; j++) {
        const o = { ...hand, n: 12, m: 8 };
        b.ball([.659, -.467 + .194 * j, 1.12 * s], [.186, .148, .216], { ...o, c: coal, ink: .66 });
        b.ball([.803, -.46 + .192 * j, 1.17 * s], [.066, .074, .102], { ...o, c: hot, ink: 0, glow: 1 });
      }
      b.ball([.462, -.257, .91 * s], [.191, .149, .147], { c: coal, n: 13, m: 9, ...hand });
      for (let i = 0; i < 2; i++) b.ring([.117 + .111 * i, -.495, 1.071 * s], .301, .063,
        { ...hand, c: i ? hot : lava, glow: .926, n: 19, m: 7, rot: [0, 0, Math.PI / 2] });
      for (const d of [-1, 1]) tuft(b, [[.172, -.501, 1.072 * s], [-.254, -.485 + d * .168, 1.159 * s],
        [-.667, -.267 + d * .232, 1.211 * s]], .173, .188, d === 1 ? hot : lava, { ...hand, glow: .91 });
    });
    badge(b, [1.005, .55, 0], .144, 4, hot);
    b.ball([.614, -.573, 0], [.118, .138, .132], { c: '#fffdeb', glow: 1, you: .85, n: 14, m: 10 });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      b.ball([1.291 * Math.sin(a), 1.085 + .521 * Math.sin(2 * a), 1.361 * Math.cos(a)], [.046, .119, .053],
        { c: i % 2 ? hot : lava, glow: 1, part: 6, pivot: [0, 0, 0], w: .786, n: 8, m: 6, ink: 0 });
    }
  }

  // Sprig has a fixed stalk with a freely spinning pair of sycamore seeds.
  // The ribs rotate with the leaves. The lower petals ripple separately.
  function sprig(b) {
    const dark = '#085151', jade = '#00b576', lime = '#9ef346', sun = '#ffca27', cream = '#fff9da';
    const bud = (x, y) => steps([[-.719, dark], [.038, jade], [.809, lime]], y);
    b.ball([-.071, -.419, 0], [.476, .539, .463], { c: '#52c94e', n: 21, m: 14 });
    b.ball([.143, -.491, 0], [.299, .379, .321], { c: cream, n: 16, m: 12, ink: .37 });
    b.ball([-.118, .278, 0], [.771, .714, .836], { c: bud, n: 31, m: 18 });
    const face = animeHead(b, [.274, .169, 0], [.622, .574, .716], cream,
      { iris: ['#265434', '#a0e234'], round: true, width: .381, height: .398, angle: .637, level: .033, slope: .039 });
    b.tube([[-.07, .735, 0], [0, 1.03, 0], [0, 1.307, 0]], taper(.045, .058), null, { c: dark, up: [1, 0, 0], n: 10 });
    const rotor = { part: 13, pivot: [0, 1.269, 0] };
    b.ball([0, 1.269, 0], [.164, .124, .163], { c: sun, gloss: .54, n: 14, m: 10 });
    b.both(s => {
      const path = [[0, 1.269, 0], [.016 * s, 1.38, .542 * s], [.159 * s, 1.502, 1.17 * s], [.415 * s, 1.405, 1.843 * s]];
      b.tube(path, u => .024 + .417 * Math.sin(u * Math.PI) ** .877, u => .015 + .119 * Math.sin(u * Math.PI),
        { ...rotor, n: 23, m: 11, c: (x, y, z) => steps([[0, jade], [.98, '#4ddd4c'], [1.819, '#e2fc41']], Math.abs(z)) });
      b.tube(path.map(([x, y, z], j) => [x, y - [0, .121, .133, .012][j], z]), taper(.018, .009), null,
        { ...rotor, c: '#f2ff92', n: 20, m: 5, ink: 0 });
      // Side leaves, blush and the two little feet peeking out of the cape.
      tuft(b, [[.024, .231, .523 * s], [.028, .319, .952 * s], [-.098, .693, 1.264 * s]], .146, .232, bud);
      tuft(b, [[.203, .28, .654 * s], [.168, .323, .904 * s], [.03, .52, 1.114 * s]], .05, .094, lime, { ink: .3 });
      b.ball(face(.846 * s, -.365, .023), [.018, .059, .124], { c: '#ff9d73', ink: 0, rot: [0, -.88 * s, 0], n: 15, m: 8 });
      b.tube([[-.076, -.283, .328 * s], [.018, -.398, .57 * s], [.3, -.355, .814 * s]], taper(.041, .124), null, { c: jade, n: 12 });
      b.ball([.336, -.338, .827 * s], .153, { c: cream, n: 13, m: 10 });
      b.ball([.106, -.908, .219 * s], [.209, .19, .176], { c: dark, part: 9, pivot: [0, -.604, .191 * s], w: s, n: 14, m: 10 });
      b.ball([.249, -.902, .22 * s], [.134, .141, .157], { c: lime, part: 9, pivot: [0, -.604, .191 * s], w: s, n: 13, m: 8 });
      tuft(b, [[.412, .707, .072 * s], [.509, .671, .432 * s], [.604, .429, .647 * s]],
        .161, .083, jade, { up: [1, 0, 0] });
      b.tube([[.885, .089, 0], [.888, .044, .078 * s], [.876, .071, .166 * s]], .019, null, { c: dark, n: 8, m: 6, ink: 0 });
    });
    b.ball([.854, -.015, 0], [.041, .074, .085], { c: '#da4861', n: 13, m: 8, ink: .43 });
    for (let i = -3; i <= 3; i++) {
      const a = i * .738, point = (r, y) => [-.079 - r * Math.cos(a), y, r * Math.sin(a)];
      tuft(b, [point(.395, -.183), point(.577, -.519), point(.812, -.858 + .096 * Math.cos(a * 3))], .283, .069,
        i % 2 ? jade : '#70df54', { part: 7, w: (x, y) => Math.max(0, -y - .19) * 1.52, n: 13 });
    }
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4;
      b.ball([.522, .679 + .143 * Math.cos(a), .458 + .143 * Math.sin(a)], [.051, .151, .087],
        { c: '#fffadb', rot: [a, 0, 0], n: 10, m: 8, ink: .41 });
    }
    b.ball([.607, .677, .454], .113, { c: sun, n: 12, m: 8, gloss: .498 });
    badge(b, [.438, -.459, 0], .135, 4, '#ffffff', { you: .91 });
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      b.ball([1.09 * Math.sin(a), .579 * Math.cos(a) - .324, 1.109 * Math.cos(a)], .077,
        { c: sun, glow: 1, part: 6, w: -.898, pivot: [0, 0, 0], n: 9, m: 7, ink: .18 });
    }
  }

  // Piko steers a creased paper dart. Each aileron hinges along the actual
  // trailing fold. A banded tail acts as a counterweight through turns.
  function piko(b) {
    const russet = '#dc5030', milk = '#fff4ce', brown = '#4c1d32', blue = '#0c6398', red = '#fd2442', gold = '#ffc232';
    const coat = (x, y) => steps([[-.427, brown], [.228, russet], [.938, '#ff943e']], y);
    b.ball([-.144, -.222, 0], [.485, .52, .526], { c: brown });
    const face = animeHead(b, [.168, .339, 0], [.715, .674, .773], coat,
      { iris: ['#07486c', '#21dbc8'], height: .349, angle: .584, width: .367, level: .017, slope: .127, round: true });
    b.ball([.791, .107, 0], [.216, .172, .346], { c: milk, ink: .275, n: 19, m: 12 });
    b.ball([.989, .146, 0], [.059, .053, .092], { c: brown, n: 12, m: 9 });
    b.ball([.957, .005, 0], [.049, .08, .129], { c: brown, n: 13, m: 9, ink: 0 });
    b.ball([.98, -.012, 0], [.032, .046, .087], { c: '#ff5765', n: 10, m: 7, ink: 0 });
    b.ring([.089, -.156, 0], .524, .117, { c: blue, you: .338, n: 26, m: 9 });
    b.both(s => {
      const ear = [-.184, .837, .638 * s], turn = [s * .614, 0, 0];
      b.ball(ear, [.193, .369, .301], { c: milk, rot: turn, n: 17, m: 13 });
      b.ball([-.093, .885, .702 * s], [.134, .247, .207], { c: brown, rot: turn, n: 16, m: 11, ink: .36 });
      for (let j = 0; j < 2; j++) tuft(b, [[.403, .067 + .122 * j, .474 * s], [.266, .058 + .133 * j, .732 * s],
        [-.069, .024 + .247 * j, .991 * s]], .143, .131, milk);
      b.patch(11, 6, s, (u, v) => face(s * (.584 + u * .562), -.68 + .379 * u + .34 * v * Math.sin(Math.PI * u), .019), { c: milk, ink: 0 });
      b.ball(face(s * .435, .504, .021), [.029, .073, .137], { c: milk, rot: [0, -.432 * s, .498], n: 13, m: 9, ink: 0 });
      b.tube([[-.072, -.098, .351 * s], [.185, -.303, .46 * s], [.514, -.437, .313 * s]], .125, null, { c: brown, n: 10 });
      b.ball([.539, -.398, .287 * s], [.184, .141, .158], { c: brown, n: 13, m: 10 });
      // The wings are folded from a single white sheet, with red airmail tips.
      const nose = [1.936, -.492, 0], keel = [-1.12, -1.132, 0], fold = [-1.372, -.436, .244 * s];
      const outer = [-1.583, -.317, 1.576 * s], tip = [-1.936, -.428, 1.384 * s], hinge = [-1.372, -.317, 1.126 * s];
      b.sheet([[nose, keel, fold]], { c: s === 1 ? '#b2c8e9' : '#e5f6ff', ink: .64 });
      b.sheet([[nose, fold, hinge], [nose, hinge, outer]], { c: '#fffdf5', ink: .682 });
      b.sheet([[outer, hinge, tip]], { part: 14, pivot: hinge, w: s, c: red, ink: .569 });
      b.sheet([[[-1.265, -.489, .259 * s], [-.539, -.482, .212 * s], [-.642, -.692, .139 * s]]], { c: blue, ink: 0 });
      b.tube([[1.784, -.47, .069 * s], [-.651, -.323, 1.144 * s], [-1.574, -.31, 1.554 * s]], .031, null, { c: red, n: 15, m: 5, glow: .55, ink: 0 });
      const scarf = [[-.346, -.114, .288 * s], [-.824, .105, .56 * s], [-1.491, -.005, .664 * s], [-1.912 + .317 * s, .324, .593 * s]];
      tuft(b, scarf, .064, .138, '#1fc5ff', { ...swept(-.37, 1.571), you: .31, n: 19 });
    });
    b.tube([[-.453, -.348, -.094], [-1.164, -.095, -.128], [-1.61, .423, .026], [-2.134, .466, .096],
      [-2.419, .196, .123]], u => .126 + .228 * Math.sin(Math.PI * u), u => .135 + .214 * Math.sin(Math.PI * u),
      { c: (x, y) => x < -2.321 ? milk : Math.sin(x * 13.58 + y) > -.08 ? brown : russet, n: 63, m: 14, ...swept(-.511, 1.83) });
    b.ball([-2.418, .188, .125], .137, { c: milk, n: 12, m: 8, ...swept(-.511, 1.83) });
    // Small postal cap and its winged envelope pin.
    b.ball([-.003, .879, 0], [.586, .294, .613], { c: blue, n: 23, m: 14 });
    b.rod([.071, .932, 0], .553, .612, .194, { c: blue, n: 29 });
    b.ring([.071, .973, 0], .609, .029, { c: gold, n: 31 });
    b.ball([.392, .838, 0], [.41, .061, .571], { c: '#16213e', n: 26, m: 10 });
    b.box([.073, .214, .331], { c: milk, at: [.686, 1.026, 0] });
    b.tube([[.733, 1.104, -.142], [.736, .992, 0], [.733, 1.104, .142]], .016, null, { c: red, n: 7, m: 5, ink: 0 });
  }

  // Nyx. A continuous scalloped membrane, framed by three articulated spars.
  // The sparkling pattern and the bone tips bend with the same wing weights.
  function nyx(b) {
    const black = '#201333', fur = '#412056', rose = '#ff3174', purple = '#8337ea', lilac = '#ebadff', gold = '#ffce57';
    const coat = (x, y) => mixHex(black, fur, (y + .108) * 1.721);
    b.ball([-.188, -.37, 0], [.53, .55, .459], { c: black });
    const face = animeHead(b, [.253, .199, 0], [.753, .703, .822], coat,
      { iris: ['#be0757', '#ff4c8c'], angle: .62, width: .397, height: .352, slope: .116, level: .088 });
    b.ball([.963, .073, 0], [.096, .071, .121], { c: '#ec76b6', n: 12, m: 9, ink: .68 });
    b.patch(19, 4, 1, (u, v) => {
      const t = u * 2 - 1;
      return face(.464 * t, -.611 + .197 * t * t + v * .201 * (1 - t * t), .028);
    }, { c: '#ff6f9f', glow: .34, ink: .52 });
    b.both(s => {
      b.cone([.927, -.14, .179 * s], .062, .17, { c: '#fff4fe', rot: [Math.PI, 0, -.31], n: 8, ink: .17, glow: .84 });
      for (let i = 0; i < 2; i++) tuft(b, [[.466, -.178 + i * .13, .458 * s], [.174, -.141 + i * .152, .722 * s],
        [-.15, -.111 + i * .23, .957 * s]], .148, .173, i ? '#561e74' : fur);
      const ear = [[.006, .531, .464 * s], [-.073, .942, .874 * s], [-.21, 1.53, 1.213 * s]];
      tuft(b, ear, .45, .207, black, { up: [1, .021, 0], n: 17, m: 12 });
      tuft(b, [[.131, .642, .546 * s], [.109, 1.017, .869 * s], [-.113, 1.363, 1.112 * s]], .257, .071,
        (x, y) => mixHex(rose, purple, (y - .707) * 1.62), { up: [1, 0, 0], n: 17 });
      tuft(b, [[.135, .646, .203 * s], [.608, .744, .341 * s], [.729, .459, .512 * s]], .188, .134, purple, { n: 16, up: [1, 0, .033] });
      b.tube([[.179, -.477, .237 * s], [.429, -.652, .382 * s], [.551, -.692, .156 * s]], .106, null, { c: fur, n: 10 });
      b.ball([.604, -.643, .178 * s], [.152, .124, .123], { c: black, n: 13, m: 8 });
      b.ball([-.289, -.847, .194 * s], [.172, .165, .131], { c: fur, n: 12, m: 9 });
      for (const k of [-1, 0, 1]) b.cone([-.223, -.974, s * .208 + .068 * k], .033, .108, { c: lilac, rot: [0, 0, -2.761], n: 6, ink: .41 });
      const root = [-.227, -.143, .354 * s], elbow = [-.214, .621, 1.593 * s];
      const wing = { part: s < 0 ? 1 : 2, pivot: root, w: (x, y, z) => Math.min(1, Math.max(0, Math.abs(z) - .373) * .427) };
      const tips = [[-.291, .35, 2.736 * s], [-.717, -.399, 2.263 * s], [-.931, -.662, 1.547 * s], [-.934, -.726, .809 * s], root];
      const mix = (p, q, t) => p.map((x, i) => x * (1 - t) + q[i] * t);
      for (let j = 0; j < tips.length - 1; j++) {
        const a = tips[j], c = tips[j + 1], curve = t => mix(mix(a, c, t), elbow, Math.sin(t * Math.PI) * .28);
        const mid = curve(.5), web = [];
        for (let k = 0; k < 6; k++) web.push([elbow, curve(k / 6), curve((k + 1) / 6)]);
        b.sheet(web, { ...wing, c: (x, y, z) => mixHex('#42218e', j % 2 ? '#ed297f' : '#b639e6', Math.min(1, Math.hypot(y - .621, Math.abs(z) - 1.59))), glow: .587, ink: .41 });
        b.tube([a, mid, c], .036, null, { ...wing, c: black, n: 9, m: 6 });
        b.tube([elbow, a], taper(.049, .019), null, { ...wing, c: black, n: 11, m: 6 });
        const point = mix(elbow, mid, .69);
        b.ball(point, [.056, .077, .05], { ...wing, c: lilac, glow: .961, n: 9, m: 6, ink: 0 });
      }
      b.tube([root, [-.082, .311, 1.13 * s], elbow, [-.163, .704, 2.019 * s], tips[0]], taper(.071, .034), null,
        { ...wing, c: black, n: 22, m: 9 });
      b.cone([-.217, .711, 1.591 * s], .075, .292, { ...wing, c: gold, n: 9 });
      b.tube([[.008, -.037, .593 * s], [.479, -.266, .394 * s], [.649, -.406, 0]], .073, null, { c: rose, n: 12, m: 9 });
    });
    tuft(b, [[.246, .853, .32], [.584, .763, .211], [.813, .653, -.101], [.943, .428, .01]],
      .194, .148, '#a254ff', { n: 18 });
    b.ring([.071, .852, .974], .139, .032, { c: gold, rot: [0, 0, 1.57], n: 18 });
    badge(b, [.664, -.389, 0], .223, 4, gold);
    b.ball([.727, -.39, 0], [.056, .113, .104], { c: '#fdfaff', you: .91, glow: .7, n: 12, m: 8 });
    for (let j = -2; j <= 2; j++) tuft(b, [[-.33, -.297, .125 * j], [-.672, -.451, .259 * j], [-1.502 + .219 * Math.abs(j), -.344, .379 * j]],
      .227, .077, j % 2 ? purple : '#6320a3', { ...swept(-.33, 1.181), n: 14 });
  }

  // Astra's rays are curved surfaces. The constellation dots share the same
  // wave as the fin below them, so they never detach at the top of a stroke.
  function astra(b) {
    const dark = '#1b1d61', violet = '#6627d7', glow = '#24e4ff', pearl = '#e9faff', gold = '#ffcb53';
    const midnight = (x, y) => steps([[-.338, pearl], [-.178, '#78e5ff'], [-.092, '#17429f'], [.328, dark], [.76, violet]], y);
    const face = animeHead(b, [.375, .064, 0], [.877, .579, .963], midnight,
      { iris: ['#7c33e9', '#39ffff'], angle: .711, width: .34, height: .426, level: .037, round: true, slope: .071 });
    b.tube([[.051, .023, 0], [-.693, .027, 0], [-1.504, -.137, 0], [-2.167, -.139, 0]],
      taper(.836, .046, 1.023), taper(.516, .049, 1.034), { c: midnight, n: 25, m: 18 });
    const tail = swept(-1.45, 2.128);
    b.tube([[-1.461, -.159, 0], [-2.072, -.152, .048], [-2.879, .267, -.124], [-3.464, .259, -.066]],
      taper(.077, .034), null, { ...tail, c: glow, glow: .67, n: 27, m: 8 });
    badge(b, [-3.471, .261, -.066], .241, 4, gold, { ...tail, rot: [0, -1.136, .059] });
    b.both(s => {
      b.tube([[1.246, -.065, 0], [1.218, -.105, .107 * s], [1.221, -.046, .212 * s]], .016, null, { c: dark, n: 9, m: 5, ink: 0 });
      tuft(b, [[.688, -.211, .549 * s], [1.069, -.269, .776 * s], [1.439, -.155, .723 * s], [1.552, .076, .595 * s]],
        .173, .107, (x, y) => mixHex('#42cdec', pearl, x - .588), { n: 17, glow: .32 });
      b.ball(face(.995 * s, -.362, .027), [.028, .048, .123], { c: '#dda4ff', ink: 0, rot: [0, -s, 0], n: 13, m: 8 });
      const weight = (x, y, z) => Math.min(1, Math.max(0, (Math.abs(z) - .522) / 2.355));
      const wing = { part: 15, w: weight };
      const point = (u, v, side = 1) => {
        const edge = .796 - 1.724 * u ** 1.481, span = 2.591 * (1 - u) ** 1.163 + .011;
        const h = .012 + .184 * Math.sin(u * Math.PI * 1.345) + .168 * u + .287 * Math.sin(Math.PI * v) * (1 - u) * side;
        return [edge - span * v, h, s * (.432 + 2.445 * u)];
      };
      for (const side of [1, -1]) b.patch(39, 10, s * side, (u, v) => point(u, v, side), { ...wing,
        c: (x, y, z) => steps([[0, side > 0 ? dark : pearl], [.541, side > 0 ? violet : '#7770ed'], [.888, '#197feb'], [1, glow]], weight(x, y, z)), glow: .38, ink: .487 });
      for (const side of [0, 1]) {
        const edge = Array.from({ length: 9 }, (_, i) => point(i * .125, side));
        b.tube(edge, taper(.029, .012), null, { ...wing, n: 27, m: 6, c: side ? '#ea99ff' : glow, glow: 1, ink: 0 });
      }
      const stars = [[.194, .57], [.284, .24], [.419, .483], [.607, .316], [.737, .532]];
      const line = stars.map(([u, v]) => { const p = point(u, v); p[1] += .019; return p; });
      b.tube(line, .012, null, { ...wing, c: pearl, glow: .964, n: 24, m: 5, ink: 0 });
      line.forEach((p, i) => b.ball(p, i % 2 ? .054 : .077, { ...wing, c: i % 2 ? pearl : gold, glow: 1, n: 9, m: 6, ink: .08 }));
      for (let i = 0; i < 17; i++) {
        const u = .141 + .716 * noise(i, 4, 1), v = .129 + .732 * noise(i, 7, 2);
        b.ball(point(u, v), .017 + .026 * noise(i, 2, 7), { ...wing, c: pearl, n: 6, m: 4, glow: 1, ink: 0 });
      }
    });
    // The moon drifts round the planet in a shallow orbit.
    b.ball([-.421, .807, 0], .334, { c: (x, y) => mixHex('#9c55ff', '#ff8adc', y - .523), you: .24, n: 24, m: 15, gloss: .387 });
    b.ring([-.421, .807, 0], .517, .046, { c: gold, glow: .664, rot: [.28, 0, -.26], n: 37, m: 8 });
    b.ball([-.42, .814, .788], .115, { c: pearl, glow: .84, part: 6, pivot: [-.421, .813, 0], w: .917, n: 13, m: 9 });
    badge(b, [1.098, .368, 0], .129, 4, gold);
  }

  // Local offsets in metres and radians. Each rider reuses one scratch pose.
  // Sample the race clock directly, including when a replay seeks backwards.
  function pose(o, x, y, z, bank, yaw, pitch) {
    o.x = x; o.y = y; o.z = z; o.bank = bank; o.yaw = yaw; o.pitch = pitch;
  }
  const { sin, cos } = Math;
  const flight = {
    robo(t, o) { // Follow the speeding rotor up, then drift in a widening circle.
      const a = 2.4 * t, r = .086 - .043 * cos(a);
      pose(o, r * cos(2 * a), .156 * sin(a) - .026 * sin(2 * a), r * sin(2 * a),
        -.129 * cos(2 * a), .242 * sin(a), .075 * cos(a));
    },
    boo(t, o) { // Fly two banked corners per paper-plane swoop.
      const bank = sin(2.58 * t), dip = cos(1.29 * t);
      pose(o, .124 * dip, -.116 * dip - .04 * bank * bank, .154 * bank,
        .341 * bank, -.132 * cos(2.58 * t), .176 * sin(1.29 * t));
    },
    hoot(t, o) { // Three wingbeats followed by two beats of level glide.
      const cycle = (9 * t / (2 * Math.PI)) % 5;
      o.flap = Math.min(1, Math.max(0, (.25 + Math.min(cycle, 3 - cycle)) * 4));
      const beat = o.flap * sin(9 * t), glide = sin(1.8 * t);
      pose(o, .079 * glide, -.094 * cos(1.8 * t) - .05 * beat, .084 * glide, .148 * glide, -.11 * cos(1.8 * t), .118 * glide - .042 * beat);
    },
    ember(t, o) { // Broad lift on the downstroke and a forward dive.
      const a = t * 2.25, beat = sin(t * 9 - .52);
      pose(o, .104 * cos(a) - .03 * beat, .089 * sin(a) - .064 * beat, .079 * sin(a * .5), .182 * cos(a * .5), .08 * sin(a), .158 * cos(a) - .051 * beat);
    },
    koi(t, o) { // Rise behind the wave passing down the two fins.
      const a = t * 1.77;
      pose(o, .053 * sin(a * 2), .112 * sin(a) - .037 * cos(2 * a), .121 * cos(a * .5),
        -.19 * sin(a * .5), .135 * sin(a * .5), .113 * cos(a));
    },
    drake(t, o) { // A long climbing spiral, the pearl tracing the leading edge.
      const a = t * 2.03;
      pose(o, .137 * cos(a), .142 * sin(a), .132 * cos(a), .18 * sin(a), .167 * sin(a) + .059 * cos(5.2 * t), .179 * cos(a));
    },
    oni(t, o) { // Transfer weight onto the leading skate, crouching at each push.
      const stride = sin(t * 3.72);
      pose(o, .073 * cos(t * 7.44), .096 * stride ** 2 - .056, .146 * stride, .216 * stride,
        -.178 * cos(t * 3.72), .077 * sin(t * 7.44));
    },
    grim(t, o) { // Roll the shoulders and recover between the two punches.
      const a = 3.15 * t, left = Math.max(0, cos(a + .54)) ** 8, right = Math.max(0, cos(a - .54)) ** 8;
      const jab = left + right;
      pose(o, .159 * jab - .054, .088 * sin(a - .3) + .035 * jab, .078 * (right - left),
        .14 * sin(a), .232 * (right - left), -.112 * jab);
    },
    kaze(t, o) { // Bounding in pairs like a running fox.
      const a = t * 3.17, stride = sin(a * 2);
      pose(o, .076 * cos(a * 2), .067 * stride + .058 * sin(a), .063 * sin(a), .095 * sin(a), .056 * cos(a), .109 * cos(2 * a));
    },
    rivet(t, o) { // Carve from rail to rail and kick the nose up.
      const a = t * 2.53;
      pose(o, .09 * sin(a), -.053 * cos(2 * a), .164 * sin(a), .297 * sin(a), -.161 * cos(a), .124 * sin(2 * a));
    },
    mochi(t, o) { // Paddle, float at the top, then sink for the next stroke.
      const a = t * 4.4, up = sin(a * .5);
      pose(o, .068 * cos(a), .162 * up - .035 * cos(a), .077 * cos(a * .5), .14 * cos(a * .5), -.103 * sin(a), .107 * cos(a * .5));
    },
    ronin(t, o) { // Tuck low, spring forward, settle back into guard.
      const a = t * 2.91, leap = (.5 + .5 * sin(a)) ** 3;
      pose(o, .147 * leap - .048, .098 * cos(a) + .044 * leap, .066 * sin(a * .5), .124 * sin(a * .5), -.107 * cos(a * .5), -.183 * leap + .051);
    },
    yume(t, o) { // Swooping broomstick with a delayed tilt at the crest.
      const a = t * 1.88;
      pose(o, .095 * sin(a - .5), .157 * sin(a), .14 * sin(a * .5), -.183 * cos(a * .5), -.157 * cos(a * .5), .209 * cos(a - .37));
    },
    riff(t, o) { // Swim in time with the tail, nod in half-time.
      const a = t * 5.2;
      pose(o, .061 * sin(a), .061 * sin(a * .5), .087 * cos(a), .16 * cos(a * .5), .151 * sin(a), .135 * cos(a));
    },
    raiko(t, o) { // Double thrust and a short level coast.
      const a = t * 2.72, boost = Math.max(0, sin(a)) ** 2 * (.71 + .29 * cos(6 * a));
      pose(o, .222 * boost - .049, .049 * cos(a) + .037 * boost, .051 * cos(a * .5), .105 * sin(a * .5), -.065 * cos(a), -.153 * boost);
    },
  };

  // ---------------------------------------------------------------- the companions
  const LIST = {
    robo: sprig,
    boo: piko,
    drake: seiryu,
    hoot: nyx,
    ember: homura,
    koi: astra,
    oni: yuki,
    grim: ignis,
    kaze, rivet, mochi, ronin, yume, riff, raiko,
  };
  const BIG = { koi: .855, hoot: .895, grim: .91 };
  Object.keys(LIST).forEach(k => { NAMES[k] = 1; });

  function create(THREE, id, hex, fine) {
    if (!NAMES[id]) return null; mats(THREE);
    const float = flight[id] || flight.robo, motion = { flap: 1 };
    const key = id + (fine ? '+' : ''); let geo = built.get(key); if (!geo) { const b = builder(THREE, fine ? 0.85 : 0.5); LIST[id](b); built.set(key, geo = b.done()); }
    const group = new THREE.Group(), body = new THREE.Group(), mat = toonMat.clone(), line = lineMat.clone(), phase = noise(id.length, hex ? parseInt(hex.slice(1), 16) % 997 : 0, 3) * 20; line.uniforms.zoomCap = lineMat.uniforms.zoomCap;
    const a = new THREE.Mesh(geo, mat), l = new THREE.Mesh(geo, line); body.add(a, l); group.add(body); body.scale.setScalar(SIZE * (BIG[id] || 1)); group.position.set(PLACE.x, PLACE.y, PLACE.z); a.raycast = l.raycast = () => {};
    const color = h => mat.uniforms.you.value.set(h || '#1e8cff'); color(hex); let at = null, fx = PLACE.x, fz = PLACE.z, turn = 0;
    return { group, body, ink: l, color, id,
      update(time, o = {}) {
        const T = time + phase, dt = at === null ? 0 : Math.max(0, Math.min(0.1, time - at)), U = mat.uniforms, W = line.uniforms, blinkAt = (T * 0.37 + phase) % 1.35, v = Math.min(1, (o.speed || 0) / 52), k = 1 - Math.exp(-dt * 6); at = time;
        U.t.value = W.t.value = T; U.blink.value = W.blink.value = blinkAt < 0.045 ? Math.max(0.08, Math.abs(blinkAt - 0.0225) / 0.0225) : 1;
        float(T, motion);
        U.flap.value = W.flap.value = motion.flap * (.75 + .45 * (o.joy || 0) + .25 * v);
        // it flies a little behind his shoulder, further back when he is fast, and swings out of the way when he leans over to its side
        const lean = o.lean || 0, hop = o.joy > 0 ? Math.abs(Math.sin(o.joy * Math.PI * 2)) * 0.42 : 0, tx = o.front ? 5.4 : PLACE.x - 0.34 * v, tz = o.front ? 3.1 : PLACE.z + 1.15 * Math.max(0, lean); fx += (tx - fx) * (dt ? k : 1); fz += (tz - fz) * (dt ? k : 1);
        // The local pose is added after steering so it never feeds back into the follow position.
        group.position.set(fx + motion.x * (o.still ? .5 : 1), (o.front ? 2.15 : PLACE.y) + motion.y + hop - .12 * Math.max(0, -lean), fz + motion.z);
        const g = (T % 9.5) / 1.9, back = o.still || o.joy > 0 || g > 1 ? 0 : Math.min(1, 3.2 * Math.sin(Math.PI * g)) * 2.35;      // (now and then it looks back at its rider)
        turn += (back - turn) * (dt ? 1 - Math.exp(-dt * 7) : 1);
        body.rotation.set(lean * .7 + motion.bank, (o.still ? 0 : -.10) + motion.yaw + turn,
          -.16 * v + motion.pitch + (o.spin || 0) + (o.joy > 0 ? (1 - o.joy) * Math.PI * 2 : 0));
        l.visible = !o.low;
      },
      dispose() { group.removeFromParent(); mat.dispose(); line.dispose(); } };
  }
  window.NRBuddies = { create, IDS: Object.keys(LIST), tris: k => built.has(k) ? built.get(k).index.count / 3 : 0, SIZE };
})();
