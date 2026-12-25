// =====================================================================
// Tools for drawing maps (js/map-harbor.js, js/map-sakura.js and friends).
//   NRMapKit.*            numbers, seamless noise and stone patterns, small painting helpers
//   NRMapKit.of(c)        tools that build things in the scene (c: what js/maps.js hands to a map)
//     clay(o)             a model put together from simple shapes, with its light painted on in three hard steps, like the
//                         bikes. No lights, no normals, one material: cheap on every device
//     many(model, list)   the same model many times, cut into slices around the arena so that what is behind you isn't drawn
// =====================================================================
(function () {
  'use strict';
  const { PI, sin, cos, min, max, abs, floor, atan2, hypot, sqrt } = Math, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // random numbers that are the same every time: rand() 0..1, rand(a), rand(a, b)
  const dice = seed => (a = 1, b) => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
  const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  function pixels(w, h, fn) { return canvas(w, h, g => { const im = g.createImageData(w, h), d = im.data; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const r = fn(x, y, i); d[i * 4] = r[0]; d[i * 4 + 1] = r[1]; d[i * 4 + 2] = r[2]; d[i * 4 + 3] = r[3] === undefined ? 255 : r[3]; } g.putImageData(im, 0, 0); }); }
  // cells that repeat without a seam (rubble walls, cracks): N pixels, G x G cells. d: distance to the nearest edge (1 = one cell), a: which cell
  function cells(N, G, seed) {
    const R = dice(seed), X = [], Y = [], n = N * N, d = new Float32Array(n), a = new Uint16Array(n); for (let i = 0; i < G * G; i++) { X.push((i % G + R(.12, .88)) / G); Y.push((floor(i / G) + R(.12, .88)) / G); }
    for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
      const u = (x + .5) / N, v = (y + .5) / N, gi = floor(u * G), gj = floor(v * G); let f1 = 9, f2 = 9, i1 = 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const i = (gi + p + G) % G, j = (gj + q + G) % G, id = j * G + i, ex = X[id] + (gi + p - i) / G - u, ey = Y[id] + (gj + q - j) / G - v, e = ex * ex + ey * ey; if (e < f1) { f2 = f1; f1 = e; i1 = id; } else if (e < f2) f2 = e; }
      d[k] = (sqrt(f2) - sqrt(f1)) * G / 2; a[k] = i1;
    }
    return { d, a };
  }
  // soft clouds of numbers 0..1 that repeat without a seam
  function noise(N, G, seed, oct = 1) {
    const out = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, G *= 2, amp *= .5) { const R = dice(seed + o * 91), g = Float32Array.from({ length: G * G }, () => R()); sum += amp;
      for (let y = 0, k = 0; y < N; y++) { const v = y / N * G, j = floor(v), t = v - j, tv = t * t * (3 - 2 * t), r0 = (j % G) * G, r1 = ((j + 1) % G) * G; for (let x = 0; x < N; x++, k++) { const u = x / N * G, i = floor(u), s = u - i, tu = s * s * (3 - 2 * s), i0 = i % G, i1 = (i + 1) % G; out[k] += amp * mix(mix(g[r0 + i0], g[r0 + i1], tu), mix(g[r1 + i0], g[r1 + i1], tu), tv); } } }
    for (let k = 0; k < out.length; k++) out[k] /= sum; return out;
  }
  const specks = (g, w, h, n, cols, s0 = 1, s1 = 2.5, R = Math.random) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const s = mix(s0, s1, R()); g.fillRect(R() * w, R() * h, s, s); } };

  function of(c) {
    const { THREE, scene, HALF, rand } = c, tmp = new THREE.Color(), K = {};
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    K.tex = (cv, rep = true) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    K.again = (t, rx, ry = rx) => { const q = t.clone(); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(rx, ry); q.needsUpdate = true; return q; };
    let halo, cloud;
    K.halo = () => halo || (halo = K.tex(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), false));
    K.cloud = () => cloud || (cloud = K.tex(canvas(256, 256, g => { const R = dice(3); for (let i = 0; i < 26; i++) { const a = R(TAU), q = R(62), x = 128 + cos(a) * q, y = 128 + sin(a) * q * .8, r = R(26, 54), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(.6, 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 256); } }), false));
    K.sprite = (map, color, opacity, x, y, z, w, h = w, add) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.position.set(x, y, z); s.scale.set(w, h, 1); scene.add(s); return s; };

    // color: a number, or (spot, direction) -> Color. glow: no shadow on it, and this much brighter
    K.clay = (o = {}) => {
      let base = null;                                   // everything added is moved there (M.at)
      const P = [], C = [], sun = V(...(o.sun || [.45, .75, .5])).normalize(), shade = new THREE.Color(o.shade ?? 0x7078a0), a = V(), b = V(), d = V(), n = V(), e1 = V(), e2 = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
      const M = {
        add(geo, color, at = [0, 0, 0], rot = [0, 0, 0], size = 1, glow = 0) {
          const g = geo.index ? geo.toNonIndexed() : geo.clone(), S = Array.isArray(size) ? size : [size, size, size]; m.compose(V(...at), q.setFromEuler(new THREE.Euler(...rot)), V(...S)); if (base) m.premultiply(base); g.applyMatrix4(m); const p = g.attributes.position;
          for (let i = 0; i < p.count; i += 3) {
            a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); n.crossVectors(e1.subVectors(b, a), e2.subVectors(d, a)); if (n.lengthSq() < 1e-12) continue; n.normalize();
            const l = n.dot(sun), t = glow ? 1 : l > .32 ? 1 : l > -.2 ? .55 : .12, k = glow || 1;
            for (const v of [a, b, d]) { if (typeof color === 'function') tmp.copy(color(v, n)); else tmp.set(color); P.push(v.x, v.y, v.z); C.push(tmp.r * mix(shade.r, 1, t) * k, tmp.g * mix(shade.g, 1, t) * k, tmp.b * mix(shade.b, 1, t) * k); }
          }
          geo.dispose(); g.dispose(); return M;
        },
        // from here on things are put together round this spot (turned, sized); at(): back to the middle
        at(x, y = 0, z = 0, turn = 0, size = 1) { base = x === undefined ? null : new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(...(Array.isArray(size) ? size : [size, size, size]))); return M; },
        // a rod from one spot to another
        limb(p, r, ra, rb, color, sides = 6, glow) { const w = V(r[0] - p[0], r[1] - p[1], r[2] - p[2]), l = w.length(); return M.add(new THREE.CylinderGeometry(rb, ra, l, sides, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), w.normalize())), color, p, [0, 0, 0], 1, glow); },
        box(w, h, d2, color, x, y, z, ry = 0, glow) { return M.add(new THREE.BoxGeometry(w, h, d2), color, [x, y, z], [0, ry, 0], 1, glow); },
        geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; },
        // stands it in the scene
        put(x, y, z, turn = 0, size = 1, o2 = {}) { const e = new THREE.Mesh(M.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, ...o2 })); e.position.set(x, y, z); e.rotation.y = turn; e.scale.setScalar(size); e.updateMatrix(); e.matrixAutoUpdate = false; scene.add(e); return e; },
        get triangles() { return P.length / 9; },
      };
      return M;
    };
    // list: [x, y, z, turn, size x, size y, size z, tint] each; slices: into how many directions they are sorted
    K.many = (model, list, o = {}) => {
      const geo = model.isBufferGeometry ? model : model.geo(), mat = o.mat || new THREE.MeshBasicMaterial({ vertexColors: true, ...o.look }), S = o.slices || 8, by = Array.from({ length: S }, () => []), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), out = [];
      for (const e of list) by[floor((atan2(e[2], e[0]) / TAU + 1) * S + .5) % S].push(e);
      for (const l of by) if (l.length) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([x, y, z, r = 0, sx = 1, sy = sx, sz = sx, tint], i) => { im.setMatrixAt(i, m.compose(V(x, y, z), q.setFromAxisAngle(up, r), V(sx, sy, sz))); if (tint !== undefined) im.setColorAt(i, tmp.set(tint)); }); im.computeBoundingSphere(); im.matrixAutoUpdate = false; scene.add(im); out.push(im); }
      return out;
    };
    // a random spot between a and b metres outside the border, on any side (side: 0 north, 1 south, 2 west, 3 east)
    K.spot = (a, b, side = floor(rand(0, 4))) => { const d = HALF + rand(a, b), t = rand(-d, d); return side === 0 ? [t, -d] : side === 1 ? [t, d] : side === 2 ? [-d, t] : [d, t]; };
    // soft lights around lamps: one draw call for all of them
    K.lamps = (list, color, size, opacity = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: K.halo(), color, size, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); p.frustumCulled = false; scene.add(p); return p; };
    // something flat lying on the floor. layer: what lies on top of what (two things on the same layer flicker)
    K.flat = (geo, mat, layer = 1, x = 0, z = 0, turn = 0) => { const e = new THREE.Mesh(geo.rotateX(-PI / 2), mat); e.position.set(x, .01 * layer, z); e.rotation.y = turn; mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2 * layer; e.receiveShadow = !!mat.isMeshStandardMaterial; e.renderOrder = layer - 20; scene.add(e); return e; };
    // several flat shapes as one (one draw call)
    K.join = list => { const A = ['position', 'normal', 'uv'].filter(k => list.every(g => g.attributes[k])), O = Object.fromEntries(A.map(k => [k, []])), I = []; let b = 0; for (const g of list) { for (const k of A) for (const v of g.attributes[k].array) O[k].push(v); for (const i of g.index.array) I.push(i + b); b += g.attributes.position.count; g.dispose(); } const g = new THREE.BufferGeometry(); for (const k of A) g.setAttribute(k, new THREE.Float32BufferAttribute(O[k], k === 'uv' ? 2 : 3)); g.setIndex(I); return g; };
    // a line of constant width through points [[x, y] ...] as flat triangles
    K.ribbon = (pts, w, closed) => { const P = [], I = [], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[closed ? (i + n - 1) % n : max(0, i - 1)], b = pts[closed ? (i + 1) % n : min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w / 2, y = (b[0] - a[0]) / l * w / 2; P.push(pts[i][0] + x, pts[i][1] + y, 0, pts[i][0] - x, pts[i][1] - y, 0); if (i || closed) { const p = 2 * ((i + n - 1) % n), q = 2 * i; I.push(p, p + 1, q, q, p + 1, q + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setIndex(I); return g; };
    return K;
  }
  window.NRMapKit = { PI, TAU, clamp, mix, step, dice, hash, canvas, pixels, cells, noise, specks, of };
})();
