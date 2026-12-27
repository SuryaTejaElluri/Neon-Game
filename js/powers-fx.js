// =====================================================================
// How Freeze and Light Wall look (their rules: js/sim.js). Used by the race page.
//   const P = NRPowersFx.create(THREE, scene)
//   P.wave(x, y, z, R)    an ice wave runs over the floor, R metres far
//   P.shell()             the ice around a frozen bike (a mesh for its root; show it while he is cold, P.grow(mesh, k): 0 gone .. 1)
//   P.wall(mat)           a light wall in the look of its rider's trail -> { mesh, set(d), refresh(d), show(age, left) }: d from Sim.startWall,
//                         age: seconds since it was fired, left: until it goes
//   P.wideWall(body)      the same for a wide trail: its body (NRTrails.body) instead of a material
//   P.frame(dt)           every picture
// =====================================================================
(function () {
  'use strict';
  function create(THREE, scene) {
    // ---------------- the wave: a disc on the floor. Frost flowers grow behind a bright edge, then melt
    const waves = [], flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const waveMat = () => new THREE.ShaderMaterial({
      uniforms: { t: { value: 1 }, seed: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -13, polygonOffsetUnits: -13,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t, seed; varying vec2 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){ float r = length(vP), a = atan(vP.y, vP.x), f = 1.0 - pow(1.0 - min(1.0, t * 3.4), 2.6), tooth = 0.05 * n(vec2(a * 9.0, 1.0)) + 0.03 * n(vec2(a * 31.0, 4.0)); if (r > f + 0.01 || r > 1.0) discard;
          float edge = smoothstep(0.09, 0.0, f - r - tooth) * step(tooth, f - r + 0.03) * (1.0 - smoothstep(0.3, 0.42, t)), v = abs(n(vP * 16.0) + 0.5 * n(vP * 34.0) - 0.75), vein = smoothstep(0.07, 0.0, v), spoke = smoothstep(0.1, 0.0, abs(fract(a * 3.8197 + 0.12 * n(vP * 9.0)) - 0.5)) * smoothstep(0.05, 0.2, r);
          float ice = step(r, f - tooth) * (0.2 + 0.55 * vein + 0.4 * spoke) * (1.0 - 0.55 * r) * (1.0 - smoothstep(0.45, 1.0, t));
          gl_FragColor = vec4(mix(vec3(0.45, 0.82, 1.0), vec3(1.0), clamp(edge + vein * 0.6 + spoke * 0.4, 0.0, 1.0)), clamp(max(ice, edge), 0.0, 1.0)); }` });
    const make = () => { const w = { t: 1, mesh: new THREE.Mesh(flat, waveMat()) }; w.mesh.visible = false; w.mesh.frustumCulled = false; w.mesh.renderOrder = -7; w.mesh.raycast = () => {}; scene.add(w.mesh); waves.push(w); return w; };
    make(); make();

    // ---------------- ice around a bike: crystals of eight faces, light on one side
    const shellGeo = (() => {
      const P = [], C = [], c1 = new THREE.Color('#e9fbff'), c2 = new THREE.Color('#8fd8ff'), c3 = new THREE.Color('#3f9fee');
      const gem = (x, y, z, r, l, ax, az) => {              // middle, half width, half length, tilt
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, 0.6 * x, az)), v = (a, b, d) => new THREE.Vector3(a, b, d).applyQuaternion(q).add(new THREE.Vector3(x, y, z)), up = v(0, l, 0), dn = v(0, -l * 0.55, 0), R = [0, 1, 2, 3].map(k => v(Math.cos(k * 1.5708 + 0.4) * r, 0, Math.sin(k * 1.5708 + 0.4) * r));
        for (let k = 0; k < 4; k++) for (const [tip, a, b] of [[up, R[k], R[(k + 1) % 4]], [dn, R[(k + 1) % 4], R[k]]]) { const c = [c1, c2, c3, c2][(k + (tip === dn ? 1 : 0)) % 4]; for (const p of [tip, b, a]) { P.push(p.x, p.y, p.z); C.push(c.r, c.g, c.b); } }
      };
      for (const [x, y, z, r, l, ax, az] of [[0.85, 0.5, 0.42, 0.3, 0.75, 0.5, -0.35], [0.9, 0.5, -0.4, 0.28, 0.7, -0.5, -0.3], [-0.85, 0.45, 0.42, 0.34, 0.85, 0.5, 0.35], [-0.8, 0.5, -0.44, 0.3, 0.75, -0.55, 0.4], [0.1, 0.55, 0.55, 0.34, 0.8, 0.7, 0.1], [0.05, 0.5, -0.55, 0.34, 0.85, -0.7, -0.1],
        [-0.45, 1.25, 0.28, 0.2, 0.5, 0.5, 0.5], [-0.4, 1.3, -0.28, 0.18, 0.46, -0.5, 0.5], [0.55, 1.05, 0.2, 0.18, 0.42, 0.3, -0.7], [-1.2, 0.8, 0.02, 0.2, 0.5, 0, 0.9], [1.25, 0.75, 0, 0.18, 0.46, 0, -0.8]]) gem(x, y, z, r, l, ax, az);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
    })();
    const shellMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.74, toneMapped: false });
    const shell = () => { const m = new THREE.Mesh(shellGeo, shellMat); m.visible = false; m.renderOrder = 2; m.raycast = () => {}; return m; };
    { const warm = shell(); warm.position.y = -60; scene.add(warm); }                 // (drawn once behind the loading screen)

    // ---------------- the wall: a quad for every piece of it, so that holes can be burned into it
    const MAXSEG = 40, idx = new Uint16Array(MAXSEG * 6); for (let i = 0; i < MAXSEG; i++) idx.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
    function wall(mat, H) {
      const pos = new Float32Array(MAXSEG * 12), dist = new Float32Array(MAXSEG * 4), side = new Float32Array(MAXSEG * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < MAXSEG * 2; i++) side[i * 2 + 1] = 1;
      const pa = new THREE.BufferAttribute(pos, 3), da = new THREE.BufferAttribute(dist, 1); g.setAttribute('position', pa); g.setAttribute('dist', da); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.raycast = () => {}; scene.add(m); let len = 1;
      const fill = d => {
        const n = Math.min(MAXSEG, d.n - 1); for (let s = 0; s < n; s++) { const cut = d.cut && d.cut[s + 1]; for (let e = 0; e < 2; e++) { const k = s + e, o = (s * 2 + e) * 6, x = d.px[k], z = d.pz[k], y = d.py[k] + 0.03; pos[o] = pos[o + 3] = x; pos[o + 2] = pos[o + 5] = z; pos[o + 1] = y; pos[o + 4] = cut ? y : y + H; dist[(s * 2 + e) * 2] = dist[(s * 2 + e) * 2 + 1] = Math.abs(d.pd[k]); } }
        pa.needsUpdate = da.needsUpdate = true; g.setDrawRange(0, n * 6); len = Math.max(d.L, d.R);
      };
      return { mesh: m, mat, set: fill, refresh: fill,
        show(age, left, time) { const on = age >= 0 && left > 0; m.visible = on; if (!on) return; const u = mat.uniforms; u.tail.value = -30; u.head.value = (len + 3) * Math.min(1, Math.max(0.02, age / 0.17), Math.max(0.02, left / 0.3)); u.time.value = time; } };
    }
    // the same power for a wide trail (js/trails3d.js): its body stands across the way. The middle of the wall is metre 100 of that line
    function wideWall(B) {
      const m = B.mesh, u = B.mat.uniforms; m.visible = false; scene.add(m); B.ends.set(1.3, 1.3); let L = 1, R = 1;
      const fill = d => { for (let k = 0; k < d.n; k++) { const c = d.cut, a = k < 1 || (c && c[k]), z = k + 1 >= d.n || (c && c[k + 1]); B.put(k, d.px[k], d.py[k] + 0.03, d.pz[k], 100 + d.pd[k], !!c && a && z); } B.show(0, d.n - 1); L = d.L; R = d.R; };
      return { mesh: m, mat: B.mat, set: fill, refresh: fill, body: B,
        show(age, left, time) { const on = age >= 0 && left > 0; m.visible = on; if (!on) return; const k = Math.min(1, Math.max(0.02, age / 0.17), Math.max(0.02, left / 0.3)); u.tail.value = 100 - L * k; u.head.value = 100 + R * k; u.time.value = time; } };
    }
    return {
      wideWall,
      wave(x, y, z, R) { const w = waves.find(q => q.t >= 1) || (waves.length < 5 ? make() : waves[0]); w.t = 0; w.mesh.position.set(x, y + 0.09, z); w.mesh.scale.setScalar(R); w.mesh.material.uniforms.seed.value = Math.random() * 9; w.mesh.material.uniforms.t.value = 0; w.mesh.visible = true; },
      shell, grow(m, k) { m.visible = k > 0.01; if (m.visible) m.scale.setScalar(0.35 + 0.65 * k); }, wall,
      frame(dt) { for (const w of waves) if (w.t < 1) { w.t += dt / 1.7; w.mesh.material.uniforms.t.value = Math.min(1, w.t); if (w.t >= 1) w.mesh.visible = false; } },
    };
  }
  window.NRPowersFx = { create };
})();
