// =====================================================================
// How the arena events look (their rules: js/events.js). Used by the race page.
//   const V = NREventsFx.create(THREE, scene, { low, glowTex, PFX })
//   V.start(k) / V.stop()           'storm' | 'moon' | 'dark': it gets dark, it rains, dust rises ...; stop: everything is as before
//   V.mark(id, x, y, z, secs, R)    lightning will strike here in that many seconds
//   V.bolt(id, x, y, z)             now
//   V.flash(k)                      the sky lights up (0 .. 1)
//   V.frame(dt, time, cam, me, bikes, live)   every picture. me: whom the camera follows; live: false while a replay runs
// The dark is one sheet in front of the camera. It is painted after all solid things and before everything that glows: so trails, lamps, lightning and the
// signs of the powers stay bright, and it costs next to nothing.
// =====================================================================
(function () {
  'use strict';
  function create(THREE, scene, opt) {
    const LOW = !!opt.low, flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), still = m => { m.frustumCulled = false; m.raycast = () => {}; m.visible = false; scene.add(m); return m; };
    const LOOK = { storm: { c: '#060b20', k: 0.62, top: 0.9, beam: 0.55 }, moon: { c: '#150a3c', k: 0.46, top: 1, beam: 0 }, dark: { c: '#010208', k: 0.972, top: 0, beam: 1 } };

    // ---------------- the dark. Where a headlight shines on the floor it is thinner (LN lamps: yours and the nearest ones): for every point of the picture, where its line of sight meets the floor
    const LN = LOW ? 2 : 4, U = { c: { value: new THREE.Color('#000') }, k: { value: 0 }, top: { value: 0 }, beam: { value: 0 }, fl: { value: 0 }, inv: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, lp: { value: Array.from({ length: LN }, () => new THREE.Vector4(0, 0, 1, 0)) }, lk: { value: new Float32Array(LN) } };
    const veil = still(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform vec3 c, cam; uniform float k, top, beam, fl; uniform mat4 inv; uniform vec4 lp[${LN}]; uniform float lk[${LN}]; varying vec2 v;
        void main(){ float a = k * mix(1.0, 0.42 + 0.58 * smoothstep(-0.3, 0.55, v.y), top), L = 0.0; vec4 q = inv * vec4(v, 1.0, 1.0); vec3 d = normalize(q.xyz / q.w - cam);
          if (beam > 0.0 && d.y < -0.002) { vec2 P = cam.xz - d.xz * (cam.y / d.y); for (int i = 0; i < ${LN}; i++) { vec2 r = P - lp[i].xy; float f = dot(r, lp[i].zw), s = abs(r.x * lp[i].w - r.y * lp[i].z), w = 1.3 + max(f, 0.0) * 0.34;
              L += lk[i] * (smoothstep(w, w * 0.25, s) * smoothstep(0.2, 3.5, f) * exp(-f / 30.0) * 1.25 + 0.55 * exp(-dot(r, r) / 16.0)); } L = min(L, 1.0); }
          a *= 1.0 - beam * 0.95 * L; gl_FragColor = vec4(mix(c + vec3(0.30, 0.25, 0.16) * L * beam * a, vec3(0.72, 0.82, 1.0), fl), mix(a, max(a * 0.25, 0.5), fl)); }` }))); veil.renderOrder = 0;

    // ---------------- rain: short lines in a box that goes along with the camera
    const RN = LOW ? 320 : 1100, rainU = { t: { value: 0 }, cam: { value: new THREE.Vector3() }, a: { value: 0 } };
    const rain = (() => { const P = new Float32Array(RN * 6), E = new Float32Array(RN * 2); for (let i = 0; i < RN; i++) { const s = [Math.random(), Math.random(), Math.random()]; P.set([...s, ...s], i * 6); E[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('e', new THREE.BufferAttribute(E, 1));
      return still(new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'attribute float e; uniform float t; uniform vec3 cam; varying float f; void main(){ vec3 B = vec3(74.0, 34.0, 74.0), v = vec3(9.0, -52.0, 4.0) * (0.85 + 0.3 * position.y), q = position * B + v * t; q = mod(q - cam + B * 0.5, B) - B * 0.5 + cam; f = (1.0 - e * 0.85) * smoothstep(40.0, 6.0, length(q - cam)); q -= normalize(v) * e * 2.3; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }', fragmentShader: 'uniform float a; varying float f; void main(){ gl_FragColor = vec4(vec3(0.62, 0.76, 1.0) * f * a, 1.0); }' }))); })(); rain.renderOrder = 3;

    // ---------------- moon dust: grains that rise slowly all around
    const DN = LOW ? 90 : 300, dustU = { t: { value: 0 }, cam: { value: new THREE.Vector3() }, a: { value: 0 }, px: { value: 1 } };
    const dust = (() => { const P = new Float32Array(DN * 3); for (let i = 0; i < DN * 3; i++) P[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      return still(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'uniform float t, px; uniform vec3 cam; varying float f; void main(){ vec3 B = vec3(90.0, 30.0, 90.0), q = position * B + vec3(sin(t * 0.5 + position.x * 40.0), t * (0.9 + 1.6 * position.z), cos(t * 0.4 + position.y * 40.0)); q = mod(q - cam + B * 0.5, B) - B * 0.5 + cam; f = smoothstep(46.0, 14.0, length(q - cam)) * step(0.05, q.y) * (0.5 + 0.5 * sin(t * 2.0 + position.x * 90.0)); vec4 m = viewMatrix * vec4(q, 1.0); gl_PointSize = px * (26.0 + 46.0 * position.y) / max(1.0, -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float a; varying float f; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, k = smoothstep(1.0, 0.1, r) * f * a; if (k < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.62, 0.52, 1.0), vec3(1.0), smoothstep(0.5, 0.0, r)) * k, 1.0); }' }))); })(); dust.renderOrder = 3;

    // ---------------- where lightning will strike: a ring that turns from yellow to red, and a disc that fills it
    const marks = []; for (let i = 0; i < 7; i++) {
      const u = { t: { value: 0 }, n: { value: 0 } }, m = still(new THREE.Mesh(flat, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -13, polygonOffsetUnits: -13, vertexShader: 'varying vec2 p; void main(){ p = position.xz * 1.12; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t, n; varying vec2 p; void main(){ float r = length(p), a = atan(p.y, p.x), in_ = smoothstep(0.0, 0.12, t), ring = smoothstep(0.05, 0.02, abs(r - 0.96)), dash = step(0.35, fract((a + n * 1.4) * 1.9099)) * smoothstep(0.035, 0.015, abs(r - 0.82)), fill = step(r, t * 0.94) * (0.20 + 0.34 * t), edge = smoothstep(0.05, 0.0, abs(r - t * 0.94)), x = smoothstep(0.035, 0.015, min(abs(p.x), abs(p.y))) * step(0.60, r) * step(r, 0.82), on = 0.72 + 0.28 * sin(n * (10.0 + 26.0 * t)); vec3 c = mix(vec3(1.0, 0.82, 0.16), vec3(1.0, 0.12, 0.10), smoothstep(0.35, 0.95, t)); float k = max(max(ring, dash), max(max(fill, edge * 0.9), x)) * in_ * on; if (k < 0.01) discard; gl_FragColor = vec4(mix(c, vec3(1.0), edge * 0.4 + ring * 0.15), k); }' }))); m.renderOrder = 2;
      const col = still(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 20, 1, true).translate(0, 15, 0), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, vertexShader: 'varying float y; void main(){ y = position.y / 30.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t, n; varying float y; void main(){ float k = (0.05 + 0.10 * t) * pow(1.0 - y, 1.6) * smoothstep(0.0, 0.15, t) * (0.8 + 0.2 * sin(n * 40.0 + y * 20.0)); gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.2), vec3(1.0, 0.25, 0.2), t) * k, 1.0); }' }))); col.renderOrder = 2; marks.push({ id: 0, left: 0, len: 1, u, m, col });
    }

    // ---------------- lights out: every bike has a white lamp in front and a red one behind
    const sprite = (hex, s) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: opt.glowTex, color: new THREE.Color(hex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); q.scale.setScalar(s); q.renderOrder = 3; q.visible = false; q.raycast = () => {}; scene.add(q); return q; }, lamps = [];
    const lampOf = i => lamps[i] || (lamps[i] = { f: sprite('#fff4d8', 2.3), r: sprite('#ff2433', 1.5), p: (() => { const m = still(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: opt.glowTex, color: new THREE.Color('#ffe9b8'), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12 }))); m.scale.set(7.5, 1, 3.4); m.renderOrder = 1; return m; })() }); for (let i = 0; i < 6; i++) lampOf(i);
    if (opt.PFX) opt.PFX.storm();

    let kind = null, age = 0, k = 0, out = 0, fl = 0; const near = [];
    function lights(camera, me, bikes, live) {
      U.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); U.cam.value.setFromMatrixPosition(camera.matrixWorld); near.length = 0;
      for (const b of bikes) if (b.alive && b.model && b.model.root.visible) { const d = Math.hypot(b.model.root.position.x - camera.position.x, b.model.root.position.z - camera.position.z); if (d < 150) near.push([b === me ? -1 : d, b]); } near.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < LN; i++) { const n = near[i]; U.lk.value[i] = n ? 1 : 0; if (!n) continue; const R = n[1].model.root, h = R.rotation.y, x = Math.cos(h), z = -Math.sin(h); U.lp.value[i].set(R.position.x + x * 0.9, R.position.z + z * 0.9, x, z); } void live;
    }
    const V = {
      get on() { return kind; },
      start(q) { kind = q; age = 0; out = 0; const L = LOOK[q]; U.c.value.set(L.c); U.top.value = L.top; U.beam.value = L.beam; veil.visible = true; rain.visible = q === 'storm'; dust.visible = q === 'moon'; },
      stop(now) { if (!kind) return; out = now ? 9 : 0.0001; for (const m of marks) { m.left = 0; m.m.visible = m.col.visible = false; } if (now) V.end(); },
      end() { kind = null; out = 0; k = 0; fl = 0; U.k.value = 0; veil.visible = rain.visible = dust.visible = false; for (const l of lamps) l.f.visible = l.r.visible = l.p.visible = false; },
      mark(id, x, y, z, secs, R) { const m = marks.find(q => q.left <= 0) || marks.reduce((a, b) => (a.left < b.left ? a : b)); m.id = id; m.left = m.len = secs; m.m.position.set(x, y + 0.08, z); m.m.scale.setScalar(R * 1.12); m.col.position.set(x, y, z); m.col.scale.set(R * 0.97, 1, R * 0.97); m.m.visible = m.col.visible = true; },
      bolt(id, x, y, z) { const m = marks.find(q => q.id === id && q.left > -9); if (m) { m.left = 0; m.m.visible = m.col.visible = false; } opt.PFX.strike(x, y, z, '#9fc4ff'); },
      flash(v) { fl = Math.max(fl, v); },
      frame(dt, time, camera, me, bikes, live) {
        for (const m of marks) if (m.left > 0) { m.left = Math.max(0.001, m.left - dt); m.u.t.value = 1 - m.left / m.len; m.u.n.value = time % 100; m.m.visible = m.col.visible = live; }
        if (!kind) return; age += dt; const L = LOOK[kind]; let want = L.k;
        // the lights don't just go out: they flicker, die, and come back in the same way
        if (kind === 'dark') want *= age < 0.9 ? [0.0, 0.8, 0.15, 0.9, 0.3, 1][Math.min(5, Math.floor(age / 0.15))] : 1; else want *= Math.min(1, age / 1.2);
        if (out) { out += dt; const T = kind === 'dark' ? 0.75 : 1.1, u = out / T; want = kind === 'dark' ? L.k * [0.2, 0.9, 0.1, 0.6, 0][Math.min(4, Math.floor(u * 5))] : L.k * Math.max(0, 1 - u); if (u >= 1) { V.end(); return; } }
        k = kind === 'dark' ? k + (want - k) * Math.min(1, dt * 26) : want; U.k.value = k; fl = Math.max(0, fl - dt * 3.4); U.fl.value = fl * fl; if (L.beam) lights(camera, me, bikes, live); const fade = Math.min(1, age / 1.2) * (out ? Math.max(0, 1 - out) : 1);
        if (rain.visible) { rainU.t.value = time % 1000; rainU.cam.value.copy(camera.position); rainU.a.value = 0.95 * fade; }
        if (dust.visible) { dustU.t.value = time % 1000; dustU.cam.value.copy(camera.position); dustU.a.value = 0.85 * fade; dustU.px.value = (innerHeight || 768) / 768 * 4; }
        if (kind === 'dark') bikes.forEach((b, i) => { const l = lampOf(i), on = b.alive && b.model && b.model.root.visible && live; l.f.visible = l.r.visible = l.p.visible = on; if (!on) return; const x = Math.cos(b.rh), z = -Math.sin(b.rh), y = b.ry || 0; l.f.position.set(b.rx + x * 1.25, y + 0.95, b.rz + z * 1.25); l.r.position.set(b.rx - x * 1.15, y + 0.95, b.rz - z * 1.15); l.p.position.set(b.rx + x * 8.2, y + 0.07, b.rz + z * 8.2); l.p.rotation.y = b.rh; const a = Math.min(1, k * 1.1); l.f.material.opacity = a; l.r.material.opacity = a; l.p.material.opacity = 0.5 * a; });
      },
    };
    return V;
  }
  window.NREventsFx = { create };
})();
