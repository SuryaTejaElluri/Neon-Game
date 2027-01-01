// =====================================================================
// How Freeze and Light Wall look (their rules: js/sim.js). Used by the race page.
//   const P = NRPowersFx.create(THREE, scene)
//   P.wave(x, y, z, R)    an ice wave runs over the floor, R metres far
//   P.shell()             the ice around a frozen bike (a mesh for its root; show it while he is cold, P.grow(mesh, k): 0 gone .. 1)
//   P.wall(mat)           a light wall in the look of its rider's trail -> { mesh, set(d), refresh(d), show(age, left) }: d from Sim.startWall,
//                         age: seconds since it was fired, left: until it goes
//   P.wideWall(body)      the same for a wide trail: its body (NRTrails.body) instead of a material
//   P.blink(x0, y0, z0, x1, y1, z1, hex)   Blink: lightning from here to there, a ring that closes where he vanishes and one that bursts where he comes out
//   P.strike(x, y, z, hex)   lightning out of the sky (js/events.js, the thunderstorm)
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
    // ---------------- Blink. One mesh for each: lightning (strips that cross each other, with a hot core), his bike drawn out into streaks, two rings on the floor and two flashes
    const BN = 38, BS = 5, blinks = [], tint = new THREE.Color();
    function makeBlink() {
      const pos = new Float32Array(BS * (BN + 1) * 4 * 3), uv = new Float32Array(BS * (BN + 1) * 4 * 2), ix = []; for (let s = 0; s < BS; s++) for (let k = 0; k <= BN; k++) for (let q = 0; q < 2; q++) { const o = (s * (BN + 1) * 2 + k * 2 + q) * 2; for (let e = 0; e < 2; e++) { uv[(o + e) * 2] = k / BN; uv[(o + e) * 2 + 1] = e * 2 - 1 + s * 10; } if (k < BN) { const n = o + 4; ix.push(o, o + 1, n, n, o + 1, n + 1); } }
      const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
      const U = { t: { value: 9 }, c: { value: new THREE.Color('#4db8ff') } }, add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: U };
      const bolt = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 u; void main(){ float s = floor((u.y + 1.01) / 10.0), e = abs(u.y - s * 10.0), run = smoothstep(u.x - 0.02, u.x + 0.10, t * 9.0), life = exp(-max(0.0, t - 0.05) * (6.5 + s)) * (0.72 + 0.28 * sin(t * 190.0 + s * 2.0)), core = smoothstep(0.30, 0.0, e), glow = pow(1.0 - e, 2.2); float k = run * life * (s < 1.0 ? 1.0 : 0.62); if (k < 0.01) discard; gl_FragColor = vec4((c * glow * 1.5 + vec3(1.0) * core * 1.6) * k, 1.0); }' }));
      // the streak: a strip as high as the bike
      const st = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0.5, 0.5, 0), new THREE.ShaderMaterial({ ...add, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 u; float h(float n){ return fract(sin(n * 91.7) * 43758.5); } void main(){ float y = floor(u.y * 34.0), r = h(y), head = clamp(t * 7.5, 0.0, 1.0), tail = clamp((t - 0.05 - r * 0.16) * 4.2, 0.0, 1.0), on = step(u.x, head) * smoothstep(tail - 0.18, tail + 0.05, u.x), line = smoothstep(0.5, 0.15, abs(fract(u.y * 34.0) - 0.5)) * step(0.30, r), k = on * line * (0.35 + 0.65 * r) * (1.0 - smoothstep(0.24, 0.46, t)) * smoothstep(0.0, 0.1, u.y) * smoothstep(1.0, 0.82, u.y); gl_FragColor = vec4(mix(c, vec3(1.0), r * r * 0.8) * k * 1.25, 1.0); }' }));
      const ring = (inn) => new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...add, polygonOffset: true, polygonOffsetFactor: -13, polygonOffsetUnits: -13, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float t; uniform vec3 c; varying vec2 p; float h(float n){ return fract(sin(n * 127.1) * 43758.5453); } void main(){ float r = length(p), a = atan(p.y, p.x) * 8.2760, s = ${inn ? 't' : 't - 0.09'}; if (s < 0.0 || r > 1.0) discard; float q = clamp(s * ${inn ? '3.4' : '2.6'}, 0.0, 1.0), R = ${inn ? '1.0 - q * q' : '1.0 - pow(1.0 - q, 3.0)'}, i = floor(a), f = fract(a), jag = 0.075 * (mix(h(i), h(mod(i + 27.0, 52.0) - 26.0), f) - 0.5), edge = exp(-pow((r - R * 0.92 + jag) * 15.0, 2.0)), ray = pow(h(floor(a * 2.0) + 7.0), 3.0) * smoothstep(0.5, 0.1, abs(fract(a * 2.0) - 0.5)) * smoothstep(R, R * 0.35, r) * 0.9, glow = exp(-r * r * 9.0) * 0.9, life = 1.0 - smoothstep(0.45, 1.0, q); float k = (edge * 1.3 + ray + glow) * life; if (k < 0.01) discard; gl_FragColor = vec4(mix(c, vec3(1.0), clamp(edge * 0.75 + glow * 0.5, 0.0, 1.0)) * k, 1.0); }` })), r0 = ring(true), r1 = ring(false);
      const grp = new THREE.Group(); for (const m of [bolt, st, r0, r1]) { m.frustumCulled = false; m.raycast = () => {}; grp.add(m); } bolt.renderOrder = st.renderOrder = 4; r0.renderOrder = r1.renderOrder = -7; grp.visible = false; scene.add(grp);
      const B = { grp, bolt, st, r0, r1, U, pos, pa, t: 9, n: 0, w: null }; blinks.push(B); return B;
    }
    // the way of the lightning, thrown anew a few times while it lasts
    function jag(B) {
      const [x0, y0, z0, x1, y1, z1] = B.w, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L; let o = 0;
      for (let s = 0; s < BS; s++) { let a = 0, b = 0; const amp = s ? 1.0 : 0.55, hw = s ? 0.15 : 0.32, lift = 0.5 + s * 0.28; for (let k = 0; k <= BN; k++) { const u = k / BN, e = Math.sin(Math.min(1, u * 1.02) * Math.PI), q = Math.min(1, e * 2.4); a = a * 0.55 + (Math.random() - 0.5) * amp * 1.5; b = b * 0.55 + (Math.random() - 0.5) * amp; const x = x0 + dx * u + sx * a * q, z = z0 + dz * u + sz * a * q, y = Math.max(0.12, y0 + (y1 - y0) * u + lift + b * q); for (let v = 0; v < 2; v++) for (let g = -1; g < 2; g += 2) { B.pos[o++] = x + (v ? sx * hw * g : 0); B.pos[o++] = y + (v ? 0 : hw * g); B.pos[o++] = z + (v ? sz * hw * g : 0); } } } B.pa.needsUpdate = true;
    }
    // ---------------- lightning from the sky: one thick flash, two thin ones that leave it, a ring and a flash on the floor
    const SN = 34, SS = 4, strikes = [];
    function makeStrike() {
      const pos = new Float32Array(SS * (SN + 1) * 4 * 3), uv = new Float32Array(SS * (SN + 1) * 4 * 2), ix = []; for (let s = 0; s < SS; s++) for (let k = 0; k <= SN; k++) for (let q = 0; q < 2; q++) { const o = (s * (SN + 1) * 2 + k * 2 + q) * 2; for (let e = 0; e < 2; e++) { uv[(o + e) * 2] = k / SN; uv[(o + e) * 2 + 1] = e * 2 - 1 + s * 10; } if (k < SN) { const n = o + 4; ix.push(o, o + 1, n, n, o + 1, n + 1); } }
      const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
      const U = { t: { value: 9 }, c: { value: new THREE.Color('#9fc4ff') } }, add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: U };
      const bolt = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 u; void main(){ float s = floor((u.y + 1.01) / 10.0), e = abs(u.y - s * 10.0), run = smoothstep(u.x - 0.05, u.x + 0.10, t * 22.0), life = exp(-max(0.0, t - 0.04) * 7.0) * (0.55 + 0.45 * step(0.0, sin(t * 62.0 + 0.6))) + 0.22 * exp(-t * 3.0), core = smoothstep(0.42, 0.0, e), glow = pow(1.0 - e, 2.0), thin = s < 1.0 ? 1.0 : (1.0 - u.x) * 0.9; float k = run * life * thin; if (k < 0.01) discard; gl_FragColor = vec4((c * glow * 1.3 + vec3(1.0) * core * 1.8) * k, 1.0); }' }));
      const ring = new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...add, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 p; float h(float n){ return fract(sin(n * 127.1) * 43758.5453); } void main(){ float r = length(p), a = atan(p.y, p.x) * 8.2760, s = t - 0.03; if (s < 0.0 || r > 1.0) discard; float q = clamp(s * 2.0, 0.0, 1.0), R = 1.0 - pow(1.0 - q, 3.0), i = floor(a), f = fract(a), jag = 0.07 * (mix(h(i), h(mod(i + 27.0, 52.0) - 26.0), f) - 0.5), edge = exp(-pow((r - R * 0.94 + jag) * 16.0, 2.0)), ray = pow(h(floor(a * 2.0) + 3.0), 2.5) * smoothstep(0.5, 0.05, abs(fract(a * 2.0) - 0.5)) * smoothstep(R, R * 0.25, r), glow = exp(-r * r * 7.0) * 1.5 * exp(-s * 5.0); float k = (edge * 1.2 + ray * 0.9) * (1.0 - smoothstep(0.4, 1.0, q)) + glow; if (k < 0.01) discard; gl_FragColor = vec4(mix(c, vec3(1.0), clamp(edge * 0.7 + glow * 0.6, 0.0, 1.0)) * k, 1.0); }' }));
      const grp = new THREE.Group(); for (const m of [bolt, ring]) { m.frustumCulled = false; m.raycast = () => {}; grp.add(m); } bolt.renderOrder = 4; ring.renderOrder = 2; grp.visible = false; scene.add(grp); const S = { grp, bolt, ring, U, pos, pa, t: 9, n: 0, w: [0, 0, 0] }; strikes.push(S); return S;
    }
    function fork(S) {                                       // (x and z: the wall it stands in looks two ways, so it is seen from everywhere)
      const [x0, y0, z0] = S.w, top = 92; let o = 0; const main = [];
      for (let s = 0; s < SS; s++) { let a = 0, b = 0; const from = s ? 6 + Math.floor(Math.random() * 16) : 0, hw = s ? 0.28 : 0.85, dirA = (Math.random() - 0.5) * 46, dirB = (Math.random() - 0.5) * 46; for (let k = 0; k <= SN; k++) { const u = k / SN; let x, y, z; if (!s) { const q = Math.min(1, (1 - u) * 5); a = a * 0.72 + (Math.random() - 0.5) * 5.2; b = b * 0.72 + (Math.random() - 0.5) * 5.2; x = x0 + S.lx * (1 - u) + a * q; z = z0 + S.lz * (1 - u) + b * q; y = y0 + top * (1 - u); main.push([x, y, z]); } else { const m = main[from]; a += (Math.random() - 0.5) * 2.2; b += (Math.random() - 0.5) * 2.2; x = m[0] + dirA * u + a; z = m[2] + dirB * u + b; y = m[1] - u * 34; } for (let v = 0; v < 2; v++) for (let g = -1; g < 2; g += 2) { S.pos[o++] = x + (v ? 0 : hw * g); S.pos[o++] = y; S.pos[o++] = z + (v ? hw * g : 0); } } } S.pa.needsUpdate = true;
    }
    makeBlink(); makeBlink(); { const B = blinks[0]; B.w = [0, -60, 0, 30, -60, 0]; jag(B); B.grp.position.y = -60; B.grp.visible = true; B.warm = 3; B.t = 0.12; B.U.t.value = 0.12; }      // (drawn once behind the loading screen)
    return {
      blink(x0, y0, z0, x1, y1, z1, hex) {
        const B = blinks.find(q => q.t > 1) || (blinks.length < 6 ? makeBlink() : blinks.reduce((a, b) => (a.t > b.t ? a : b))); B.warm = 0; B.grp.position.y = 0; B.w = [x0, y0, z0, x1, y1, z1]; B.t = B.U.t.value = 0; B.n = 0; jag(B);
        tint.set(hex); B.U.c.value.set('#4db8ff').lerp(tint, 0.45); const L = Math.hypot(x1 - x0, z1 - z0); B.st.position.set(x0, y0 + 0.05, z0); B.st.rotation.y = -Math.atan2(z1 - z0, x1 - x0); B.st.scale.set(L, 1.75, 1); B.r0.position.set(x0, y0 + 0.1, z0); B.r0.scale.setScalar(7); B.r1.position.set(x1, y1 + 0.1, z1); B.r1.scale.setScalar(13); B.grp.visible = true;
      },
      wideWall,
      strike(x, y, z, hex) { const S = strikes.find(q => q.t > 1.1) || (strikes.length < 5 ? makeStrike() : strikes.reduce((a, b) => (a.t > b.t ? a : b))); S.w = [x, y, z]; S.lx = (Math.random() - 0.5) * 30; S.lz = (Math.random() - 0.5) * 30; S.t = S.U.t.value = 0; S.n = 0; if (hex) S.U.c.value.set(hex); S.ring.position.set(x, y + 0.1, z); S.ring.scale.setScalar(15); fork(S); S.grp.visible = true; },
      storm() { while (strikes.length < 4) makeStrike(); },      // (built before the race: making one in the middle of it stops the picture)
      wave(x, y, z, R) { const w = waves.find(q => q.t >= 1) || (waves.length < 5 ? make() : waves[0]); w.t = 0; w.mesh.position.set(x, y + 0.09, z); w.mesh.scale.setScalar(R); w.mesh.material.uniforms.seed.value = Math.random() * 9; w.mesh.material.uniforms.t.value = 0; w.mesh.visible = true; },
      shell, grow(m, k) { m.visible = k > 0.01; if (m.visible) m.scale.setScalar(0.35 + 0.65 * k); }, wall,
      frame(dt) { for (const S of strikes) { if (S.t > 1.1) continue; S.t += dt; S.U.t.value = S.t; if (S.n < 1 && S.t > 0.1) { S.n++; fork(S); } if (S.t > 1.1) S.grp.visible = false; } for (const B of blinks) { if (B.warm) { if (!--B.warm) { B.grp.visible = false; B.grp.position.y = 0; B.t = 9; } continue; } if (B.t > 1) continue; B.t += dt; B.U.t.value = B.t; if (B.n < 3 && B.t > 0.06 * (B.n + 1)) { B.n++; jag(B); } if (B.t > 1) B.grp.visible = false; } for (const w of waves) if (w.t < 1) { w.t += dt / 1.7; w.mesh.material.uniforms.t.value = Math.min(1, w.t); if (w.t >= 1) w.mesh.visible = false; } },
    };
  }
  window.NRPowersFx = { create };
})();
