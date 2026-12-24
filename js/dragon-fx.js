// =====================================================================
// The weapons of the dragon fight and everything that goes off in it: how it looks (the rules: js/dragon.js). Only loaded for such a race.
//   const F = NRDragonFx.create(THREE, scene, { low, glowTex, dust: [light, middle, dark] })
//   F.update(dt)                          every picture, after everything else here (dt smaller: all of it in slow motion)
//   F.hold(id, type, x, y, z, h, lean, yaw, pitch, dt)   the weapon that floats at a rider's shoulder (type null: he has none), pointing where he aims
//   F.kick(id)                            ... it has just been fired
//   F.shot(type, to) -> v, F.fly(v, x, y, z, h, pitch, lit, dt, quiet), F.drop(v)   a shot in the air: made (to: shown with that group), moved (with its smoke), gone
//   F.lay(type, x, y, z, yaw, pitch, size)   a weapon by itself, for this picture (the spots where it lies)
//   F.muzzle(type, x, y, z, h, pitch)     fired: flash, rings, smoke
//   F.blast(kind, x, y, z, R, n)          an explosion. kind: 'fire' | 'plasma' | 'crit' | 'beast' (the dragon's own colours, F.beast(list))
//   F.dust(x, y, z, n, speed, R)          a wave of dust along the floor
//   F.ring, F.star, F.arcs, F.crack       a shock ring, a flash, lightning from there to there, cracks in the floor
//   F.mark(m, y, k)                       the red circle before it dives (m null: none), k: 0..1 how close it is
//   F.dizzy(on, x, y, z)                  stars around its head
//   F.weak(k, x, y, z)                    the light on its weak spot (k 0: off)
// The explosions are made of lumpy balls in hard steps of colour, with an ink line, like everything else in the game: white, yellow, orange,
// red, then smoke that holes eat away. They are solid (nothing to blend or sort), and the graphics card does the lumps.
// =====================================================================
(function () {
  'use strict';
  const R = window.NRDragon, KINDS = ['fire', 'plasma', 'crit', 'beast', 'dust', 'trail'];
  window.NRDragonFx = {
    create(THREE, scene, o) {
      const LOW = !!o.low, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), root = new THREE.Group(); root.name = 'dragonFx'; scene.add(root);
      const T = { value: 0 }, tmp = new THREE.Color(), flat = hex => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };      // (colours for shaders of our own: as they are on the screen)
      const instanced = (geo, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g; };
      const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; if (order) m.renderOrder = order; root.add(m); return m; };
      const canvas = (s, draw) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

      // ---------------------------------------------------------------- lumpy balls: fire, smoke, dust
      const pal = { fire: ['#fffdf0', '#ffdf55', '#ff8a1c', '#e0341a', '#8a7480', '#4a3b4a'], plasma: ['#ffffff', '#c9fdff', '#5ad4ff', '#4a78ff', '#b9c8ff', '#7486d8'], crit: ['#ffffff', '#f0ff9a', '#a8ff34', '#35c840', '#6a8a6e', '#2f4636'],
        beast: ['#fff6c8', '#ffd76a', '#ffae1f', '#ff3510', '#8a7480', '#4a3b4a'], dust: ['#ffffff', '#ffffff', '#ffffff', '#ffffff', o.dust[0], o.dust[2]], trail: ['#fffbe0', '#ffc95a', '#ff8a30', '#d9603a', '#f2eef6', '#a79fb8'] };
      const palU = { value: KINDS.flatMap(k => pal[k].map(flat)) }, CAP = LOW ? 96 : 250;
      const NOISE = `float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
      const ballGeo = instanced(new THREE.IcosahedronGeometry(1, LOW ? 3 : 6), CAP, { iA: 4, iB: 4 }), balls = add(ballGeo, new THREE.ShaderMaterial({ uniforms: { time: T, pal: palU },
        vertexShader: `attribute vec4 iA, iB; varying vec3 vN, vP, vE; varying vec4 vB; varying float vL; uniform float time;
          float lump(vec3 p){ float s = iB.y; vec3 q = p * 2.15 + vec3(s * 9.0, s * 5.0 - time * 0.3, s * 7.0) + 0.55 * sin(p.yzx * 2.7 + s * 11.0); vec3 a = abs(sin(q)); return pow(a.x * a.y * a.z, 0.42); }
          vec3 at(vec3 p){ return p * (0.7 + 0.52 * lump(p)); }
          void main(){ vec3 p = normalize(position), u = normalize(cross(p, vec3(0.31, 0.93, 0.19))), v = cross(p, u), c = at(p); vL = lump(p); vN = normalize(cross(at(normalize(p + u * 0.1)) - c, at(normalize(p + v * 0.1)) - c)); if (dot(vN, p) < 0.0) vN = -vN; vN = normalize(vN + p * 0.7);
            vec3 w = iA.xyz + c * iA.w; vP = p; vB = iB; vE = cameraPosition - w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
        fragmentShader: `uniform vec3 pal[${KINDS.length * 6}]; varying vec3 vN, vP, vE; varying vec4 vB; varying float vL; ${NOISE}
          void main(){ float age = vB.x, far = length(vE); int k = int(vB.z + 0.5) * 6; vec3 N = normalize(vN), q = vP * 2.1 + vB.y * 19.0; float n = 0.62 * vn(q) + 0.38 * ${LOW ? 'vn(q * 1.7)' : 'vn(q * 2.6 + 7.0)'};
            float eat = smoothstep(0.38, 1.0, age), hole = max(eat * 1.06, 1.05 * smoothstep(7.5, 2.5, far)); if (n < hole - 0.04) discard;      // (and right in front of the camera it makes room)
            float heat = 1.05 - age * 2.3 + (n - 0.5) * 1.1 + 0.16 * N.y + vB.w, l = dot(N, normalize(vec3(0.42, 0.8, 0.36))), rim = abs(dot(N, vE / far));
            vec3 smoke = l > 0.34 ? pal[k + 4] : l > -0.18 ? mix(pal[k + 4], pal[k + 5], 0.55) : pal[k + 5];
            vec3 c = heat > 0.86 ? pal[k] : heat > 0.58 ? pal[k + 1] : heat > 0.3 ? pal[k + 2] : heat > 0.1 ? pal[k + 3] : smoke; float line = max(step(rim, 0.26), step(vL, 0.2)); if (heat <= 0.1) c = mix(c, pal[k + 5] * 0.62, line); else if (heat < 0.58) c = mix(c, pal[k + 3], line);
            if (eat > 0.02 && n < hole + 0.05) c = heat > 0.1 ? pal[k + 1] : pal[k + 5] * 0.6; gl_FragColor = vec4(c, 1.0); }` }));
      const live = [], spare = [];
      // q: drag, rise (m/s² upwards), cold (it never burned), cool (0..1: it hardly did), wait (s), grow (how much bigger it gets in the end)
      function puff(kind, x, y, z, vx, vy, vz, r, life, q) {
        if (live.length >= CAP) return null; const p = spare.pop() || {}; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.life = life; p.k = KINDS.indexOf(kind); p.s = Math.random(); p.t = q && q.wait ? -q.wait : 0; p.drag = q && q.drag !== undefined ? q.drag : 3.2; p.rise = q && q.rise !== undefined ? q.rise : 2.5; p.cold = q && q.cold ? -3 : q && q.cool ? -q.cool : 0; p.grow = q && q.grow !== undefined ? q.grow : 0.35; p.floor = q && q.floor; live.push(p); return p;
      }
      function moveBalls(dt) {
        const A = ballGeo.attributes.iA.array, B = ballGeo.attributes.iB.array; let n = 0;
        for (let i = live.length - 1; i >= 0; i--) {
          const p = live[i]; p.t += dt; const u = p.t / p.life; if (u >= 1) { spare.push(p); live[i] = live[live.length - 1]; live.pop(); continue; } if (p.t < 0) continue;
          const e = Math.exp(-p.drag * dt); p.vx *= e; p.vy = p.vy * e + p.rise * dt; p.vz *= e; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) p.y = p.floor;
          const b = 1 - Math.pow(1 - Math.min(1, p.t / Math.min(0.22, p.life * 0.4)), 3), a = n * 4; A[a] = p.x; A[a + 1] = p.y; A[a + 2] = p.z; A[a + 3] = p.r * (0.25 + 0.75 * b + p.grow * u); B[a] = u; B[a + 1] = p.s; B[a + 2] = p.k; B[a + 3] = p.cold; n++;
        }
        ballGeo.instanceCount = n; balls.visible = n > 0; if (n) for (const k of ['iA', 'iB']) { const a = ballGeo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
      }
      function blast(kind, x, y, z, r, n = 8, floor) {
        const m = LOW ? 0.55 : 1, q = { floor }; puff(kind, x, y, z, 0, 0, 0, r, 0.95, q);
        for (let i = 0; i < n * m; i++) { const a = rand(0, 6.283), h = rand(-0.35, 1), w = Math.sqrt(1 - h * h), v = r * rand(2.2, 4.4); puff(kind, x + Math.cos(a) * w * r * 0.35, y + h * r * 0.35, z + Math.sin(a) * w * r * 0.35, Math.cos(a) * w * v, h * v, Math.sin(a) * w * v, r * rand(0.36, 0.66), rand(0.75, 1.35), { floor, wait: rand(0, 0.07) }); }
        for (let i = 0; i < n * 0.8 * m; i++) { const a = rand(0, 6.283), h = rand(0, 1), w = Math.sqrt(1 - h * h), v = r * rand(5, 8.5); puff(kind, x, y, z, Math.cos(a) * w * v, h * v, Math.sin(a) * w * v, r * rand(0.1, 0.2), rand(0.5, 0.95), { floor, drag: 1.6, rise: -16, grow: -0.1 }); }      // splinters, thrown far
      }
      function dust(x, y, z, n, speed, r) {
        const m = LOW ? 0.5 : 1; for (let i = 0; i < n * m; i++) { const a = (i + Math.random()) / (n * m) * 6.283, v = speed * rand(0.7, 1.15); puff('dust', x + Math.cos(a) * r, y + r * 0.4, z + Math.sin(a) * r, Math.cos(a) * v, rand(1, 4), Math.sin(a) * v, r * rand(0.6, 1.25), rand(0.8, 1.5), { cold: true, drag: 2.5, rise: 0.6, floor: y + 0.2, grow: 0.8 }); }
      }

      // ---------------------------------------------------------------- shock rings, any way round
      const RC = LOW ? 24 : 56, ringGeo = instanced(new THREE.RingGeometry(0, 1, 44, 1), RC, { iP: 4, iN: 4, iC: 4 }), rings = add(ringGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec4 iP, iN, iC; varying vec2 vQ; varying vec4 vC; varying float vW; void main(){ vec3 n = normalize(iN.xyz), a = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), b = cross(n, a); vQ = position.xy; vC = iC; vW = iN.w; gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + (a * position.x + b * position.y) * iP.w, 1.0); }`,
        fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vW; void main(){ float r = length(vQ), e = smoothstep(1.0 - vW, 1.0 - vW * 0.35, r) * (1.0 - smoothstep(0.965, 1.0, r)); gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), 0.6 * smoothstep(1.0 - vW * 0.45, 0.97, r)), e * vC.a); }` }), 4), ringL = [];
      // (nx, ny, nz): which way it faces. r0 -> r1 in `life` seconds, w: how thick (0..1)
      function ring(x, y, z, nx, ny, nz, r0, r1, life, hex, a = 1, w = 0.22, wait = 0) { if (ringL.length < RC) ringL.push({ x, y, z, nx, ny, nz, r0, r1, life, c: flat(hex), a, w, t: -wait }); }
      function moveRings(dt) {
        const P = ringGeo.attributes.iP.array, N = ringGeo.attributes.iN.array, C = ringGeo.attributes.iC.array; let n = 0;
        for (let i = ringL.length - 1; i >= 0; i--) { const p = ringL[i]; p.t += dt; const u = p.t / p.life; if (u >= 1) { ringL[i] = ringL[ringL.length - 1]; ringL.pop(); continue; } if (u < 0) continue; const a = n++ * 4, e = 1 - (1 - u) * (1 - u) * (1 - u); P[a] = p.x; P[a + 1] = p.y; P[a + 2] = p.z; P[a + 3] = p.r0 + (p.r1 - p.r0) * e; N[a] = p.nx; N[a + 1] = p.ny; N[a + 2] = p.nz; N[a + 3] = p.w * (1 - 0.6 * u); C[a] = p.c.x; C[a + 1] = p.c.y; C[a + 2] = p.c.z; C[a + 3] = p.a * (1 - u) * (1 - u * 0.4); }
        ringGeo.instanceCount = n; rings.visible = n > 0; if (n) for (const k of ['iP', 'iN', 'iC']) ringGeo.attributes[k].needsUpdate = true;
      }

      // ---------------------------------------------------------------- whatever always faces you: glows, flashes, the stars round its head, the rings on its weak spot.
      // All of them are one draw: squares with one of four pictures. They are said anew for every picture, with face()
      const GLOW = 0, STAR = 1, DIZZY = 2, RINGS = 3, FC = LOW ? 40 : 72, atlas = canvas(512, g => {
        const cell = (k, draw) => { g.save(); g.translate(128 + k % 2 * 256, 128 + (k >> 1) * 256); g.beginPath(); g.rect(-127, -127, 254, 254); g.clip(); draw(); g.restore(); };
        cell(GLOW, () => g.drawImage(o.glowTex.image, -127, -127, 254, 254));
        cell(STAR, () => { const c = 126, gr = g.createRadialGradient(0, 0, 0, 0, 0, c * 0.6); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-c, -c, 2 * c, 2 * c); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const L = c * (i % 2 ? 0.52 : 0.97), w = c * (i % 2 ? 0.06 : 0.085); g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(L, 0); g.lineTo(0, w); g.lineTo(-w, 0); g.lineTo(0, -w); g.closePath(); g.fill(); } });
        cell(DIZZY, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.571, r = i % 2 ? 50 : 112; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 24; g.strokeStyle = '#3a1c04'; g.stroke(); g.fillStyle = '#ffd52e'; g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-22, -30, 15, 0, 7); g.fill(); });
        cell(RINGS, () => { g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 110, 0, 7); g.stroke(); g.lineWidth = 5; g.globalAlpha = 0.7; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke(); });
      }); atlas.colorSpace = THREE.NoColorSpace;
      const faceGeo = instanced(new THREE.PlaneGeometry(1, 1), FC, { iA: 4, iB: 4, iD: 4 }), faces = add(faceGeo, new THREE.ShaderMaterial({ uniforms: { map: { value: atlas } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `attribute vec4 iA, iB, iD; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ float c = cos(iD.y), s = sin(iD.y); vec2 q = position.xy; vec4 mv = viewMatrix * vec4(iA.xyz, 1.0); float k = 1.0 - min(0.5, iD.w / max(-mv.z, 0.1)); mv.xyz *= k; mv.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iA.w * k; gl_Position = projectionMatrix * mv; vQ = (q * 0.98 + 0.5) * 0.5 + vec2(mod(iD.x, 2.0) * 0.5, iD.x > 1.5 ? 0.0 : 0.5); vC = iB; vS = iD.z; }`,
        fragmentShader: 'uniform sampler2D map; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ vec4 t = texture2D(map, vQ); float a = t.a * vC.a; gl_FragColor = vec4(t.rgb * vC.rgb * a, a * vS); }' }), 6); let faceN = 0;
      // pull: so many metres nearer to you than it is (it shines through what is just in front of it); solid: it covers, instead of adding light
      function face(cell, x, y, z, size, c, a, turn = 0, solid = 0, pull = 0) { if (faceN >= FC || a <= 0.004) return; const i = faceN++ * 4, A = faceGeo.attributes.iA.array, B = faceGeo.attributes.iB.array, D = faceGeo.attributes.iD.array; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = size; B[i] = c.x; B[i + 1] = c.y; B[i + 2] = c.z; B[i + 3] = a; D[i] = cell; D[i + 1] = turn; D[i + 2] = solid; D[i + 3] = pull; }
      const flashes = [], WHITE = flat('#ffffff'), CYAN = flat('#3df2ff'), FLAME = flat('#ff8a30'), LIME = flat('#b6ff3a'), LIME2 = flat('#c8ff5a');
      function star(x, y, z, size, hex, life = 0.16) { if (flashes.length < 14) flashes.push({ x, y, z, s: size, c: flat(hex), life, t: 0, r: rand(-0.5, 0.5) }); }
      function moveStars(dt) { for (let i = flashes.length - 1; i >= 0; i--) { const e = flashes[i]; e.t += dt; const u = e.t / e.life; if (u >= 1) { flashes[i] = flashes[flashes.length - 1]; flashes.pop(); continue; } face(STAR, e.x, e.y, e.z, e.s * (0.55 + 0.45 * Math.sqrt(u)), e.c, 1 - u * u, e.r, 0, 999); } }      // (999: halfway to you, so that the floor doesn't cut it)

      // ---------------------------------------------------------------- lightning from A to B
      const AC = 26, SEG = 11, arcBase = new THREE.BufferGeometry(); { const q = [], ix = []; for (let i = 0; i <= SEG; i++) for (const s of [-1, 1]) q.push(i / SEG, s, 0); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); arcBase.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); arcBase.setIndex(ix); }
      const arcGeo = instanced(arcBase, AC, { iF: 4, iT: 4, iC: 4 }), arcM = add(arcGeo, new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec4 iF, iT, iC; varying float vS; varying vec4 vC; uniform float time; float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
          vec3 at(float i){ float u = i / ${SEG.toFixed(1)}, f = floor(time * 24.0 + iF.w * 9.0) * 7.13 + iF.w * 31.0 + i * 3.7, e = sin(3.14159 * u); return mix(iF.xyz, iT.xyz, u) + (vec3(h(f), h(f + 1.7), h(f + 4.1)) * 2.0 - 1.0) * iT.w * e + vec3(0.0, iT.w * 1.6 * e, 0.0); }
          void main(){ float i = floor(position.x * ${SEG.toFixed(1)} + 0.5); vec4 a = viewMatrix * vec4(at(i), 1.0), b = viewMatrix * vec4(at(i + (i > ${(SEG - 0.5).toFixed(1)} ? -1.0 : 1.0)), 1.0); vec2 d = normalize(b.xy - a.xy + 1e-4) * (i > ${(SEG - 0.5).toFixed(1)} ? -1.0 : 1.0); vS = position.y; vC = iC; a.xy += vec2(-d.y, d.x) * position.y * (0.16 + 0.006 * -a.z); gl_Position = projectionMatrix * a; }`,
        fragmentShader: 'varying float vS; varying vec4 vC; void main(){ float e = 1.0 - abs(vS); gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), smoothstep(0.45, 0.8, e)), vC.a * smoothstep(0.0, 0.5, e)); }' }), 6), arcL = [];
      function arc(ax, ay, az, bx, by, bz, hex, life, wild = 1.2, wait = 0) { if (arcL.length < AC) arcL.push({ v: [ax, ay, az, bx, by, bz], c: flat(hex), life, t: -wait, w: wild, s: Math.random() }); }
      function moveArcs(dt) {
        const F = arcGeo.attributes.iF.array, E = arcGeo.attributes.iT.array, C = arcGeo.attributes.iC.array; let n = 0;
        for (let i = arcL.length - 1; i >= 0; i--) { const p = arcL[i]; p.t += dt; if (p.t >= p.life) { arcL[i] = arcL[arcL.length - 1]; arcL.pop(); continue; } if (p.t < 0) continue; const a = n++ * 4, u = p.t / p.life; F[a] = p.v[0]; F[a + 1] = p.v[1]; F[a + 2] = p.v[2]; F[a + 3] = p.s; E[a] = p.v[3]; E[a + 1] = p.v[4]; E[a + 2] = p.v[5]; E[a + 3] = p.w; C[a] = p.c.x; C[a + 1] = p.c.y; C[a + 2] = p.c.z; C[a + 3] = 1 - u * u; }
        arcGeo.instanceCount = n; arcM.visible = n > 0; if (n) for (const k of ['iF', 'iT', 'iC']) arcGeo.attributes[k].needsUpdate = true;
      }

      // ---------------------------------------------------------------- the weapons themselves
      const steps = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
      const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
      toon.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (0.12 + vGlow);'); }; toon.customProgramCacheKey = () => 'dragonGun';
      const ink = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'attribute vec3 away; void main(){ mat4 m = modelViewMatrix * instanceMatrix; vec4 mv = m * vec4(position, 1.0); mv.xyz += normalize(mat3(m) * away) * (0.006 + 0.0034 * max(-mv.z, 1.0)); gl_Position = projectionMatrix * mv; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.02, 0.022, 0.05, 1.0); }' });
      function solid(parts) {                                          // [a shape in its place, its colour, how much it glows]
        const P = [], N = [], C = [], G = [], A = [], I = [], v = V3(), c = V3(), s = V3();
        for (const [g, hex, glow = 0] of parts) {
          const at = P.length / 3, p = g.attributes.position, n = g.attributes.normal; g.computeBoundingBox(); g.boundingBox.getCenter(c); g.boundingBox.getSize(s).multiplyScalar(0.5).max(V3(0.02, 0.02, 0.02)); tmp.set(hex);
          for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(tmp.r, tmp.g, tmp.b); G.push(glow); v.fromBufferAttribute(p, i).sub(c).divide(s).normalize(); A.push(v.x, v.y, v.z); }
          if (g.index) for (let i = 0; i < g.index.count; i++) I.push(at + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(at + i); g.dispose();
        }
        const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['aGlow', G, 1], ['away', A, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(I); return g;
      }
      const tube = (r0, r1, L, x, n = 12, y = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, L, n).rotateZ(-Math.PI / 2).translate(x, y, z), box = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z), disc = (r0, r1, h, x, y, z) => new THREE.CylinderGeometry(r0, r1, h, 14).translate(x, y, z);
      const fin = turn => { const g = new THREE.BoxGeometry(0.36, 0.3, 0.04), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) - 0.2); g.translate(-0.4, 0.28, 0); return g.rotateX(turn); };
      const CY = '#3df2ff', OR = '#ff7a1c', WH = '#f3f5ff', DK = '#2a3050', RD = '#ff3a34';
      const GEO = {
        cannon: solid([[tube(.3, .26, .95, -.12, 8), WH], [tube(.14, .24, .26, -.72, 8), DK], [tube(.12, .12, .05, -.86), CY, 2.4], [tube(.15, .12, 1.05, .78, 10), DK], ...[.44, .72, 1.0].map(x => [tube(.215, .215, .09, x, 16), CY, 1.5]), [tube(.17, .25, .24, 1.36, 10), WH], [tube(.16, .16, .03, 1.48), CY, 2.6],
          [box(.66, .2, .1, -.1, .02, .3), OR, .15], [box(.66, .2, .1, -.1, .02, -.3), OR, .15], [box(.4, .13, .12, -.12, .33, 0), DK], [box(.05, .08, .08, .1, .335, 0), RD, 2], [box(.34, .24, .06, -.42, -.32, 0), WH], [disc(.17, .1, .06, -.05, -.34, 0), CY, 1.8]]),
        rack: solid([[box(1.6, .1, .22, 0, -.3, 0), DK], [box(.34, .3, .36, -.86, -.16, 0), WH], [box(.16, .16, .38, -.9, -.13, 0), OR, .15], ...[-.42, .42].flatMap(x => [[box(.12, .28, .06, x, -.14, .22), WH], [box(.12, .28, .06, x, -.14, -.22), WH]]), [box(.1, .06, .24, .82, -.28, 0), RD, 1.6], [disc(.17, .1, .06, 0, -.4, 0), OR, 1.8]]),
        rocket: solid([[tube(.17, .17, 1.15, 0, 16), WH], [new THREE.SphereGeometry(.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(3, 1, 1).translate(.57, 0, 0), RD, .35], [tube(.18, .18, .1, .36, 16), RD, .2], [tube(.176, .176, .05, -.1, 16), DK], [tube(.176, .176, .05, -.2, 16), DK], [tube(.11, .15, .18, -.65), DK], ...[0, 1, 2, 3].map(k => [fin(k * Math.PI / 2), RD, .2])]),
      };
      // All cannons, racks and rockets of a picture are drawn in one go each (twenty things one by one cost a slow device too much): whoever
      // shows one says so with stamp(), every picture anew, and update() hands them over
      const FLEET = {}, enlist = (k, geo, ...mats) => { const M = mats.map(m => new THREE.InstancedMesh(geo, m, 24)); M[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (const m of M) { m.instanceMatrix = M[0].instanceMatrix; m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); } FLEET[k] = { M, n: 0 }; }; for (const k in GEO) enlist(k, GEO[k], toon, ink);
      const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YZX'), P3 = V3(), S3 = V3();
      // yaw, pitch: which way it points; roll: turned round itself; s: how big
      function stamp(kind, x, y, z, yaw, pitch, roll, s) { const f = FLEET[kind]; if (f.n >= 24) return; f.M[0].setMatrixAt(f.n++, M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(roll, yaw, pitch)), S3.setScalar(s))); }
      function handOver() {
        for (const k in FLEET) { const f = FLEET[k], a = f.M[0].instanceMatrix; for (const m of f.M) { m.count = f.n; m.visible = f.n > 0; } if (f.n) { a.clearUpdateRanges(); a.addUpdateRange(0, f.n * 16); a.needsUpdate = true; } f.n = 0; }
        faceGeo.instanceCount = faceN; faces.visible = faceN > 0; if (faceN) for (const k of ['iA', 'iB', 'iD']) { const a = faceGeo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, faceN * 4); a.needsUpdate = true; } faceN = 0;
      }
      function lay(type, x, y, z, yaw, pitch, s) { if (type === 'cannon') stamp('cannon', x, y, z, yaw, pitch, 0, s); else { stamp('rack', x, y, z, yaw, pitch, 0, s); stamp('rocket', x, y + .03 * s, z, yaw, pitch, 0, s); } }
      const held = new Map();
      function hold(id, type, x, y, z, h, lean, yaw, pitch, dt) {
        let w = held.get(id); if (!w) { if (!type) return; held.set(id, w = { type: null, k: 0, yaw, pitch, kick: 0, late: 0, ph: Math.random() * 6, empty: false }); }
        if (type && (type !== w.type || (w.empty && w.late < .44))) { w.type = type; w.k = 0; w.yaw = yaw; w.pitch = pitch; w.empty = false; } if (!w.type) return;
        if (type) w.late = 0.45; else if ((w.late -= dt) <= 0) { w.k = Math.max(0, w.k - dt * 5); if (w.k <= 0) { w.type = null; return; } }
        if (type) w.k = Math.min(1, w.k + dt * 4.5); const q = 1 - Math.exp(-dt * 16), S = R.SHOULDER, c = Math.cos(lean), s = Math.sin(lean), up = S[1] * c - S[2] * s * 0.6, out = S[2] * c + S[1] * s * 0.6, fx = Math.cos(h), fz = -Math.sin(h);
        w.yaw += R.angle(yaw - w.yaw) * q; w.pitch += (pitch - w.pitch) * q; w.kick *= Math.exp(-dt * 9); const back = w.kick * 0.75, e = w.k < 1 ? 1 + 1.6 * Math.pow(w.k - 1, 3) + 0.6 * Math.pow(w.k - 1, 2) * (type ? 1 : 0) : 1;
        const size = Math.max(0.01, e) * 0.92, px = x + fx * S[0] - fz * out - Math.cos(w.yaw) * back, py = y + up + 0.06 * Math.sin(T.value * 3.1 + w.ph), pz = z + fz * S[0] + fx * out + Math.sin(w.yaw) * back, tip = w.pitch + w.kick * 0.28;
        if (w.type === 'rocket' && w.empty) stamp('rack', px, py, pz, w.yaw, tip, 0, size); else lay(w.type, px, py, pz, w.yaw, tip, size);
      }
      function kick(id) { const w = held.get(id); if (!w || !w.type) return; w.kick = 1; w.empty = w.type === 'rocket'; }

      // ---------------------------------------------------------------- shots in the air
      const flameGeo = new THREE.ConeGeometry(0.24, 2.6, 12, 6, true).rotateZ(Math.PI / 2).translate(-1.95, 0, 0), flame = new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float vX; uniform float time; void main(){ vX = clamp((-0.65 - position.x) / 2.6, 0.0, 1.0); vec3 p = position; p.yz *= 1.0 + 0.28 * sin(time * 71.0 + p.x * 7.0); p.x += -0.5 * vX * (0.5 + 0.5 * sin(time * 47.0)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }',
        fragmentShader: 'varying float vX; void main(){ vec3 c = vX < 0.26 ? vec3(1.0, 0.98, 0.86) : vX < 0.58 ? vec3(1.0, 0.76, 0.26) : vec3(1.0, 0.36, 0.08); gl_FragColor = vec4(c, 1.0 - smoothstep(0.6, 1.0, vX)); }' });
      const boltGeo = (() => { const p = []; for (let i = 0; i <= 14; i++) { const u = i / 14; p.push(new THREE.Vector2(u < 0.12 ? 0.5 * Math.sin(u / 0.12 * Math.PI / 2) + 0.001 : 0.5 * Math.pow(1 - (u - 0.12) / 0.88, 0.8) + 0.001, u)); } return new THREE.LatheGeometry(p, 14).rotateZ(Math.PI / 2).scale(9, 1, 1).translate(1, 0, 0); })();
      const bolt = new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vQ; void main(){ vQ = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vQ; uniform float time; void main(){ float u = clamp((1.0 - vQ.x) / 9.0, 0.0, 1.0), a = atan(vQ.y, vQ.z), s = step(0.1, sin(a * 2.0 + vQ.x * 2.4 + time * 60.0)); vec3 c = u < 0.2 ? vec3(1.0) : mix(vec3(0.62, 0.99, 1.0), vec3(0.12, 0.45, 1.0), smoothstep(0.2, 0.75, u)); gl_FragColor = vec4(c, (1.0 - smoothstep(0.3, 1.0, u)) * (u < 0.2 ? 1.0 : 0.4 + 0.6 * s)); }' });
      enlist('flame', flameGeo, flame); enlist('bolt', boltGeo, bolt); for (const k of ['flame', 'bolt']) FLEET[k].M[0].renderOrder = 4;
      // (v.g: nothing to see by itself. It says whether the shot is shown: in the group it lies in)
      const shot = (type, to = root) => { const v = { type, g: new THREE.Object3D(), way: 0, old: null, lit: false, roll: 0 }; to.add(v.g); return v; }, drop = v => v.g.removeFromParent();
      function fly(v, x, y, z, h, pitch, lit, dt, quiet) {                // (quiet: it leaves no smoke)
        v.g.position.set(x, y, z); v.x = x; v.y = y; v.z = z; const c = Math.cos(pitch), dx = Math.cos(h) * c, dy = Math.sin(pitch), dz = -Math.sin(h) * c, seen = v.g.visible && v.g.parent && v.g.parent.visible;
        if (v.type !== 'rocket') { if (seen) { stamp('bolt', x, y, z, h, pitch, 0, 1); face(GLOW, x, y, z, 4.6 + 1.2 * Math.sin(T.value * 80), CYAN, 1); } return; }
        v.roll += dt * 7; if (seen) { stamp('rocket', x, y, z, h, pitch, v.roll, 1.25); if (lit) { stamp('flame', x, y, z, h, pitch, 0, 1.25); face(GLOW, x - dx * 1.1, y - dy * 1.1, z - dz * 1.1, 4 + 0.7 * Math.sin(T.value * 61), FLAME, 1); } } if (!lit || quiet) { v.old = null; return; }
        const tx = x - dx * 2.4, ty = y - dy * 2.4, tz = z - dz * 2.4, O = v.old, GAP = LOW ? 3.6 : 1.6;      // its smoke: a ball every GAP metres
        if (O) { const L = Math.hypot(tx - O[0], ty - O[1], tz - O[2]); if (L > 60) v.way = 0; else for (v.way += L; v.way >= GAP;) { v.way -= GAP; const f = Math.min(1, v.way / (L || 1)); if (live.length < CAP * 0.72) puff('trail', tx + (O[0] - tx) * f + rand(-.12, .12), ty + (O[1] - ty) * f + rand(-.12, .12), tz + (O[2] - tz) * f + rand(-.12, .12), -dx * 5 + rand(-.8, .8), -dy * 5 + rand(0, 1), -dz * 5 + rand(-.8, .8), rand(.55, .78), rand(.8, 1.3), { drag: 2.2, rise: 1.2, grow: 1.1, cool: .42 }); } }
        v.old = [tx, ty, tz];
      }
      function muzzle(type, x, y, z, h, pitch) {
        const c = Math.cos(pitch), dx = Math.cos(h) * c, dy = Math.sin(pitch), dz = -Math.sin(h) * c;
        if (type === 'cannon') {
          const mx = x + dx * 1.5, my = y + dy * 1.5, mz = z + dz * 1.5; star(mx, my, mz, 6.5, '#aef9ff', 0.13); ring(mx, my, mz, dx, dy, dz, .3, 3.4, .32, CY, 1, .3); for (let k = 1; k < (LOW ? 3 : 7); k++) ring(x + dx * k * 9, y + dy * k * 9, z + dz * k * 9, dx, dy, dz, .35, 2.1 + .2 * k, .5, '#4fd8ff', .75, .3, k * 9 / R.GUNS.cannon.SPEED);
          for (const s of [-1, 1]) for (let i = 0; i < (LOW ? 1 : 2); i++) puff('trail', mx, my, mz, -dz * s * rand(7, 13) + dx * 6, rand(0, 2), dx * s * rand(7, 13) + dz * 6, rand(.16, .26), rand(.22, .36), { drag: 5, cold: true, grow: 1.2 });
        } else { star(x - dx * 1.6, y - dy * 1.6, z - dz * 1.6, 5.5, '#ffd28a', 0.16); ring(x - dx, y - dy, z - dz, dx, dy, dz, .4, 3, .35, '#ffb060', .9, .3); for (let i = 0; i < (LOW ? 3 : 7); i++) { const v = rand(8, 20); puff('trail', x - dx * 1.6, y - dy * 1.6, z - dz * 1.6, -dx * v + rand(-3, 3), -dy * v + rand(-1, 2), -dz * v + rand(-3, 3), rand(.4, .75), rand(.55, .95), { drag: 3.4, rise: 1.5, grow: 1, cool: .2 }); } }
      }

      // ---------------------------------------------------------------- the red circle on the floor, cracks, stars around its head, the light on its weak spot
      const SL = R.AIR.SLAM, markU = { time: T, k: { value: 0 } }, mark3 = add(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: markU, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -18, polygonOffsetUnits: -18,
        vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float time, k; varying vec2 vQ; void main(){ float r = length(vQ), a = atan(vQ.y, vQ.x); if (r > 1.12) discard; float full = step(r, k), edge = smoothstep(0.93, 0.95, r) - smoothstep(0.995, 1.01, r), dash = step(0.35, fract((a + time * 1.6) * 3.8197)) * step(1.03, r) * step(r, 1.1), run = smoothstep(0.4, 0.5, abs(fract(r * 5.0 + time * 1.8) - 0.5));
          vec3 c = mix(vec3(1.0, 0.07, 0.07), vec3(1.0, 0.72, 0.25), max(edge * 0.35, full * run)); gl_FragColor = vec4(c, min(1.0, step(r, 1.0) * (0.26 + 0.34 * full * (0.5 + 0.5 * run)) + edge + dash)); }` }), -5); mark3.visible = false;
      function mark(m, y, k) { mark3.visible = !!m; if (m) { mark3.position.set(m.x, y + 0.1, m.z); mark3.scale.setScalar(SL); markU.k.value = Math.max(0, Math.min(1, k)); } }
      const crackTex = canvas(512, (g, s) => { const c = s / 2; g.translate(c, c); let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647, gr = g.createRadialGradient(0, 0, 0, 0, 0, c); gr.addColorStop(0, 'rgba(18,14,30,.75)'); gr.addColorStop(.3, 'rgba(18,14,30,.42)'); gr.addColorStop(1, 'rgba(18,14,30,0)'); g.fillStyle = gr; g.fillRect(-c, -c, s, s); g.strokeStyle = 'rgba(14,10,26,.92)'; g.lineCap = 'round';
        const go = (x, y, a, L, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { a += (r() - .5) * .75; x += Math.cos(a) * L / 6; y += Math.sin(a) * L / 6; g.lineTo(x, y); if (w > 3 && r() < .45) { const X = x, Y = y; g.stroke(); go(X, Y, a + (r() < .5 ? .8 : -.8), L * .4, w * .5); g.lineWidth = w; g.beginPath(); g.moveTo(X, Y); } } g.stroke(); }; for (let i = 0; i < 11; i++) go(0, 0, i / 11 * 6.283 + r() * .4, c * (.65 + .3 * r()), 9 - r() * 4); });
      const cracks = Array.from({ length: 3 }, () => { const m = add(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 }), -7); m.visible = false; return { m, t: 9 }; });
      function crack(x, y, z, r) { const e = cracks.reduce((a, b) => (b.t > a.t ? b : a)); e.t = 0; e.m.position.set(x, y + 0.07, z); e.m.rotation.y = rand(0, 6.283); e.m.scale.setScalar(r); e.m.visible = true; }
      let dizzyK = 0;
      function dizzy(on, x, y, z, dt) { dizzyK += ((on ? 1 : 0) - dizzyK) * (1 - Math.exp(-dt * 8)); if (dizzyK > .03) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + T.value * 3.2; face(DIZZY, x + Math.cos(a) * 5.2, y + 5.4 + .7 * Math.sin(a * 2 + 1), z + Math.sin(a) * 5.2, 2.1 * dizzyK * (1 + .15 * Math.sin(T.value * 9 + i)), WHITE, 1, .5 * Math.sin(T.value * 5 + i * 2), 1); } }
      function weak(k, x, y, z) { if (k < .01) return; const p = T.value * 1.5 % 1; face(GLOW, x, y, z, k * (10 + 1.6 * Math.sin(T.value * 9)), LIME, .85 * k, 0, 0, 2); face(RINGS, x, y, z, 5 + 9 * (1 - p), LIME2, k * Math.sin(Math.PI * p) * .9, 0, 0, 7); }

      function update(dt) { T.value = (T.value + dt) % 1000; moveBalls(dt); moveRings(dt); moveStars(dt); moveArcs(dt); handOver(); for (const e of cracks) if (e.m.visible) { e.t += dt; e.m.material.opacity = Math.min(1, e.t * 12) * (1 - Math.max(0, e.t - 4) / 2); if (e.t > 6) e.m.visible = false; } }
      function clear() { while (live.length) spare.push(live.pop()); ringL.length = arcL.length = flashes.length = faceN = 0; for (const e of cracks) { e.t = 9; e.m.visible = false; } for (const k in FLEET) FLEET[k].n = 0; dizzyK = 0; mark(null); for (const w of held.values()) { w.type = null; w.k = 0; } update(0); }
      // everything once, for the warm-up behind the loading screen: a thing of every kind far below the floor
      function warm() {
        for (const k in FLEET) stamp(k, 0, -60, 0, 0, 0, 0, 1); face(GLOW, 0, -60, 0, 1, WHITE, 1); puff('fire', 0, -60, 0, 0, 0, 0, 1, 1); ring(0, -60, 0, 0, 1, 0, 1, 2, 1, '#ffffff'); arc(0, -60, 0, 3, -60, 0, '#ffffff', 1); update(.01); return clear;
      }
      return { root, update, clear, warm, hold, kick, shot, drop, fly, lay, muzzle, blast, dust, ring, star, arc, crack, mark, dizzy, weak, puff, beast(list) { [...list].forEach((h, i) => palU.value[KINDS.indexOf('beast') * 6 + i].copy(flat(h))); }, get busy() { return live.length; } };
    },
  };
})();
