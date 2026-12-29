// =====================================================================
// The weapons of the dragon fight and everything that goes off in it: how it looks (the rules: js/dragon.js). Only loaded for such a race.
//   const F = NRDragonFx.create(THREE, scene, { low, glowTex, dust: [light, middle, dark] })
//   F.update(dt)                          every picture, after everything else here (dt smaller: all of it in slow motion)
//   F.hold(id, type, x, y, z, h, lean, yaw, pitch, dt)   the weapon that floats at a rider's shoulder (type null: he has none), pointing where he aims
//   F.kick(id, s)                         ... it has just been fired (s: a burst that goes on for so long, in seconds)
//   F.shot(type, to) -> v, F.fly(v, x, y, z, h, pitch, lit, dt, quiet), F.drop(v)   a shot in the air: made (to: shown with that group), moved (with its smoke), gone
//   F.lay(type, x, y, z, yaw, pitch, size)   a weapon by itself, for this picture (the spots where it lies)
//   F.muzzle(type, x, y, z, h, pitch)     fired: flash, rings, smoke
//   F.thunder(x, y, z)                    a lightning from the sky down to there
//   F.stuck(q, x, y, z, yaw, pitch, dt)   a spear that sticks in the dragon (q: an object of its own for every spear)
//   F.comet(v, x, y, z, h, k, dt)         a burning rider (v: an object of its own for every rider), k: 0..1 how much
//   F.bait(x, y, z, turn, k, floor)       a bait lying there or flying (k: 0..1 how much it glows), F.belly(k, x, y, z): it glows in the dragon's belly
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
  const R = window.NRDragon, KINDS = ['fire', 'plasma', 'crit', 'beast', 'dust', 'trail', 'pink', 'volt'];
  window.NRDragonFx = {
    create(THREE, scene, o) {
      const LOW = !!o.low, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), root = new THREE.Group(); root.name = 'dragonFx'; scene.add(root);
      const T = { value: 0 }, tmp = new THREE.Color(), flat = hex => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };      // (colours for shaders of our own: as they are on the screen)
      const instanced = (geo, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g; };
      const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; if (order) m.renderOrder = order; root.add(m); return m; };
      const canvas = (s, draw) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

      // ---------------------------------------------------------------- lumpy balls: fire, smoke, dust
      const pal = { fire: ['#fffdf0', '#ffdf55', '#ff8a1c', '#e0341a', '#8a7480', '#4a3b4a'], plasma: ['#ffffff', '#c9fdff', '#5ad4ff', '#4a78ff', '#b9c8ff', '#7486d8'], crit: ['#ffffff', '#f0ff9a', '#a8ff34', '#35c840', '#6a8a6e', '#2f4636'],
        beast: ['#fff6c8', '#ffd76a', '#ffae1f', '#ff3510', '#8a7480', '#4a3b4a'], dust: ['#ffffff', '#ffffff', '#ffffff', '#ffffff', o.dust[0], o.dust[2]], trail: ['#fffbe0', '#ffc95a', '#ff8a30', '#d9603a', '#f2eef6', '#a79fb8'],
        pink: ['#ffffff', '#ffd9f4', '#ff7ad9', '#e03cb4', '#f3dcee', '#b48fb4'], volt: ['#ffffff', '#efe4ff', '#c3a8ff', '#7a55ff', '#e6e0ff', '#9f94e4'] };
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
      const GLOW = 0, STAR = 1, DIZZY = 2, RINGS = 3, FC = LOW ? 60 : 110, atlas = canvas(512, g => {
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
      const flashes = [], WHITE = flat('#ffffff'), CYAN = flat('#3df2ff'), FLAME = flat('#ff8a30'), LIME = flat('#b6ff3a'), LIME2 = flat('#c8ff5a'), PINK = flat('#ff7ad9'), VOLT = flat('#b99bff'), GOLD = flat('#ffb030'), REDC = flat('#ff3a34'), GREEN = flat('#7dff6a'), MUZZLE = flat('#ffe9a0');
      function star(x, y, z, size, hex, life = 0.16) { if (flashes.length < 14) flashes.push({ x, y, z, s: size, c: flat(hex), life, t: 0, r: rand(-0.5, 0.5) }); }
      function moveStars(dt) { for (let i = flashes.length - 1; i >= 0; i--) { const e = flashes[i]; e.t += dt; const u = e.t / e.life; if (u >= 1) { flashes[i] = flashes[flashes.length - 1]; flashes.pop(); continue; } face(STAR, e.x, e.y, e.z, e.s * (0.55 + 0.45 * Math.sqrt(u)), e.c, 1 - u * u, e.r, 0, 999); } }      // (999: halfway to you, so that the floor doesn't cut it)

      // ---------------------------------------------------------------- lightning from A to B
      const AC = 40, SEG = 11, arcBase = new THREE.BufferGeometry(); { const q = [], ix = []; for (let i = 0; i <= SEG; i++) for (const s of [-1, 1]) q.push(i / SEG, s, 0); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); arcBase.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); arcBase.setIndex(ix); }
      const arcGeo = instanced(arcBase, AC, { iF: 4, iT: 4, iC: 4, iW: 1 }), arcM = add(arcGeo, new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec4 iF, iT, iC; attribute float iW; varying float vS; varying vec4 vC; uniform float time; float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
          vec3 at(float i){ float u = i / ${SEG.toFixed(1)}, f = floor(time * 24.0 + iF.w * 9.0) * 7.13 + iF.w * 31.0 + i * 3.7, e = sin(3.14159 * u); return mix(iF.xyz, iT.xyz, u) + (vec3(h(f), h(f + 1.7), h(f + 4.1)) * 2.0 - 1.0) * iT.w * e + vec3(0.0, iT.w * 1.6 * e, 0.0); }
          void main(){ float i = floor(position.x * ${SEG.toFixed(1)} + 0.5); vec4 a = viewMatrix * vec4(at(i), 1.0), b = viewMatrix * vec4(at(i + (i > ${(SEG - 0.5).toFixed(1)} ? -1.0 : 1.0)), 1.0); vec2 d = normalize(b.xy - a.xy + 1e-4) * (i > ${(SEG - 0.5).toFixed(1)} ? -1.0 : 1.0); vS = position.y; vC = iC; a.xy += vec2(-d.y, d.x) * position.y * (0.16 + 0.006 * -a.z) * iW; gl_Position = projectionMatrix * a; }`,
        fragmentShader: 'varying float vS; varying vec4 vC; void main(){ float e = 1.0 - abs(vS); gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), smoothstep(0.45, 0.8, e)), vC.a * smoothstep(0.0, 0.5, e)); }' }), 6), arcL = [];
      function arc(ax, ay, az, bx, by, bz, hex, life, wild = 1.2, wait = 0, wide = 1) { if (arcL.length < AC) arcL.push({ v: [ax, ay, az, bx, by, bz], c: flat(hex), life, t: -wait, w: wild, s: Math.random(), b: wide }); }
      function moveArcs(dt) {
        const F = arcGeo.attributes.iF.array, E = arcGeo.attributes.iT.array, C = arcGeo.attributes.iC.array, W = arcGeo.attributes.iW.array; let n = 0;
        for (let i = arcL.length - 1; i >= 0; i--) { const p = arcL[i]; p.t += dt; if (p.t >= p.life) { arcL[i] = arcL[arcL.length - 1]; arcL.pop(); continue; } if (p.t < 0) continue; const a = n++ * 4, u = p.t / p.life; F[a] = p.v[0]; F[a + 1] = p.v[1]; F[a + 2] = p.v[2]; F[a + 3] = p.s; E[a] = p.v[3]; E[a + 1] = p.v[4]; E[a + 2] = p.v[5]; E[a + 3] = p.w; C[a] = p.c.x; C[a + 1] = p.c.y; C[a + 2] = p.c.z; C[a + 3] = 1 - u * u; W[n - 1] = p.b * (1 - 0.5 * u); }
        arcGeo.instanceCount = n; arcM.visible = n > 0; if (n) for (const k of ['iF', 'iT', 'iC', 'iW']) arcGeo.attributes[k].needsUpdate = true;
      }

      // ---------------------------------------------------------------- thin lines of smoke behind the small missiles: one strip each, all of them one draw
      const LC = LOW ? 14 : 30, LN = LOW ? 14 : 24, LIFE = 0.85, lineGeo = new THREE.BufferGeometry(), lineL = []; {
        const n = LC * LN * 2, ix = [], side = new Float32Array(n); for (let i = 0; i < n; i++) side[i] = i % 2 ? 1 : -1; for (let l = 0; l < LC; l++) for (let j = 0; j < LN - 1; j++) { const a = (l * LN + j) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
        for (const [k, z] of [['position', 3], ['aDir', 3], ['aK', 2]]) { const a = new THREE.BufferAttribute(new Float32Array(n * z), z); a.setUsage(THREE.DynamicDrawUsage); lineGeo.setAttribute(k, a); } lineGeo.setAttribute('aS', new THREE.BufferAttribute(side, 1)); lineGeo.setIndex(ix); lineGeo.setDrawRange(0, 0); }
      const lines = add(lineGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'attribute vec3 aDir; attribute vec2 aK; attribute float aS; varying float vS, vA, vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec2 d = (mat3(viewMatrix) * aDir).xy; d /= max(length(d), 1e-4); vS = aS; vA = aK.x; mv.xy += vec2(-d.y, d.x) * aS * (0.07 + 0.2 * aK.x + 0.0026 * -mv.z); vF = smoothstep(4.0, 20.0, -mv.z); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying float vS, vA, vF; void main(){ float e = vF * (1.0 - smoothstep(0.45, 1.0, abs(vS))); vec3 c = mix(vec3(1.0, 0.62, 0.9), mix(vec3(0.97, 0.93, 1.0), vec3(0.72, 0.68, 0.84), step(0.25, vS)), smoothstep(0.02, 0.22, vA)); gl_FragColor = vec4(c, e * (1.0 - vA) * (1.0 - vA) * 0.95); }' }), 3);
      function line() { let l = lineL.length < LC ? null : lineL.find(q => q.off && q.t - q.last > LIFE); if (!l) { if (lineL.length >= LC) return null; l = { P: new Float32Array(LN * 4) }; lineL.push(l); } l.n = 0; l.t = 0; l.last = 0; l.off = false; return l; }
      // (its last point goes along with the missile; every few metres it leaves one behind)
      const LGAP = LOW ? 5 : 3; function lineTo(l, x, y, z) {
        const P = l.P, set = j => { const q = j * 4; P[q] = x; P[q + 1] = y; P[q + 2] = z; P[q + 3] = l.t; }; l.last = l.t; if (l.n < 2) { while (l.n < 2) set(l.n++); return; }
        const a = (l.n - 2) * 4; if (Math.hypot(x - P[a], y - P[a + 1], z - P[a + 2]) < LGAP) return set(l.n - 1); if (l.n >= LN) { P.copyWithin(0, 4); l.n--; } set(l.n++);
      }
      function moveLines(dt) {
        let any = 0; const A = lineGeo.attributes.position.array, D = lineGeo.attributes.aDir.array, K = lineGeo.attributes.aK.array;
        for (let i = 0; i < lineL.length; i++) {
          const l = lineL[i], P = l.P; l.t += dt; const dead = l.off && l.t - l.last > LIFE; if (!dead) any = i + 1; const base = i * LN * 2;
          for (let j = 0; j < LN; j++) { const q = Math.min(j, l.n - 1) * 4, a = Math.max(0, q - 4), b = Math.min((l.n - 1) * 4, q + 4), age = dead || l.n < 2 || j >= l.n ? 1 : Math.min(1, (l.t - P[q + 3]) / LIFE); for (let s = 0; s < 2; s++) { const v = (base + j * 2 + s); A[v * 3] = P[q]; A[v * 3 + 1] = P[q + 1]; A[v * 3 + 2] = P[q + 2]; D[v * 3] = P[b] - P[a]; D[v * 3 + 1] = P[b + 1] - P[a + 1]; D[v * 3 + 2] = P[b + 2] - P[a + 2]; K[v * 2] = age; K[v * 2 + 1] = 0; } }
        }
        lines.visible = any > 0; lineGeo.setDrawRange(0, any * (LN - 1) * 6); if (any) for (const k of ['position', 'aDir', 'aK']) lineGeo.attributes[k].needsUpdate = true;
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
      const CY = '#3df2ff', OR = '#ff7a1c', WH = '#f3f5ff', DK = '#2a3050', RD = '#ff3a34', PK = '#ff5fd2', YE = '#ffd21e', VI = '#a98bff', GO = '#ffc23a';
      const cone = (r, L, x, y = 0, z = 0, n = 12) => new THREE.ConeGeometry(r, L, n).rotateZ(-Math.PI / 2).translate(x, y, z), ball = (r, x, y, z, a = 1, b = 1, c = 1, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, n * .7 | 0)).scale(a, b, c).translate(x, y, z), HOLES = [[-.2, -.2], [-.2, 0], [-.2, .2], [0, -.2], [0, .2], [.2, -.2], [.2, 0], [.2, .2]];
      const GEO = {
        cannon: solid([[tube(.3, .26, .95, -.12, 8), WH], [tube(.14, .24, .26, -.72, 8), DK], [tube(.12, .12, .05, -.86), CY, 2.4], [tube(.15, .12, 1.05, .78, 10), DK], ...[.44, .72, 1.0].map(x => [tube(.215, .215, .09, x, 16), CY, 1.5]), [tube(.17, .25, .24, 1.36, 10), WH], [tube(.16, .16, .03, 1.48), CY, 2.6],
          [box(.66, .2, .1, -.1, .02, .3), OR, .15], [box(.66, .2, .1, -.1, .02, -.3), OR, .15], [box(.4, .13, .12, -.12, .33, 0), DK], [box(.05, .08, .08, .1, .335, 0), RD, 2], [box(.34, .24, .06, -.42, -.32, 0), WH], [disc(.17, .1, .06, -.05, -.34, 0), CY, 1.8]]),
        rack: solid([[box(1.6, .1, .22, 0, -.3, 0), DK], [box(.34, .3, .36, -.86, -.16, 0), WH], [box(.16, .16, .38, -.9, -.13, 0), OR, .15], ...[-.42, .42].flatMap(x => [[box(.12, .28, .06, x, -.14, .22), WH], [box(.12, .28, .06, x, -.14, -.22), WH]]), [box(.1, .06, .24, .82, -.28, 0), RD, 1.6], [disc(.17, .1, .06, 0, -.4, 0), OR, 1.8]]),
        rocket: solid([[tube(.17, .17, 1.15, 0, 16), WH], [new THREE.SphereGeometry(.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(3, 1, 1).translate(.57, 0, 0), RD, .35], [tube(.18, .18, .1, .36, 16), RD, .2], [tube(.176, .176, .05, -.1, 16), DK], [tube(.176, .176, .05, -.2, 16), DK], [tube(.11, .15, .18, -.65), DK], ...[0, 1, 2, 3].map(k => [fin(k * Math.PI / 2), RD, .2])]),
        pod: solid([[box(1.1, .64, .64, -.02, 0, 0), WH], [box(.3, .72, .72, -.46, 0, 0), WH], [box(.05, .56, .56, -.62, 0, 0), DK], ...[[-.15, -.15], [-.15, .15], [.15, -.15], [.15, .15]].map(([y, z]) => [tube(.1, .1, .04, -.65, 10, y, z), PK, 1.3]), [box(.1, .76, .1, -.46, 0, .34), PK, .2], [box(.1, .76, .1, -.46, 0, -.34), PK, .2], [box(.1, .74, .74, .34, 0, 0), PK, .2], [box(.09, .7, .7, .56, 0, 0), DK], ...HOLES.map(([y, z]) => [tube(.092, .092, .06, .6, 10, y, z), PK, 1.5]), [box(.5, .1, .3, -.08, .37, 0), DK], [box(.06, .07, .08, .18, .38, 0), RD, 2], [box(.5, .34, .05, -.02, 0, .35), PK, .15], [box(.5, .34, .05, -.02, 0, -.35), PK, .15], [disc(.17, .1, .06, 0, -.4, 0), PK, 1.8]]),
        micro: solid([[tube(.105, .105, .6, 0, 10), WH], [cone(.105, .3, .45, 0, 0, 10), PK, .7], [tube(.112, .112, .07, .14, 10), PK, .3], [tube(.075, .1, .1, -.34, 10), DK], [box(.2, .34, .03, -.24, 0, 0), PK, .3], [box(.2, .03, .34, -.24, 0, 0), PK, .3]]),
        gat: solid([[box(.62, .36, .42, -.36, 0, 0), WH], [box(.34, .44, .5, -.66, 0, 0), YE, .12], [box(.04, .3, .34, -.85, 0, 0), DK], [disc(.09, .09, .04, 0, 0, 0).rotateZ(Math.PI / 2).translate(-.88, 0, 0), RD, 1.6], [tube(.27, .27, .16, .02, 14), DK], [tube(.29, .29, .05, .02, 14), YE, .9], [new THREE.CylinderGeometry(.3, .3, .46, 16).rotateX(Math.PI / 2).translate(-.34, -.36, 0), DK], [new THREE.CylinderGeometry(.31, .31, .07, 16).rotateX(Math.PI / 2).translate(-.34, -.36, .13), YE, .3], [new THREE.CylinderGeometry(.31, .31, .07, 16).rotateX(Math.PI / 2).translate(-.34, -.36, -.13), YE, .3], [box(.36, .12, .12, -.4, .27, 0), DK], [box(.05, .08, .08, -.2, .275, 0), RD, 2], [disc(.17, .1, .06, 0, -.5, 0), YE, 1.8]]),
        barrels: solid([...[0, 1, 2, 3, 4, 5].flatMap(k => { const y = Math.cos(k * 1.0472) * .15, z = Math.sin(k * 1.0472) * .15; return [[tube(.05, .05, 1.2, .68, 8, y, z), DK], [tube(.056, .056, .09, 1.26, 8, y, z), WH]]; }), [tube(.235, .235, .07, .52, 14), WH], [tube(.235, .235, .07, 1.08, 14), YE, .5], [tube(.06, .06, 1.1, .62, 8), DK]]),
        spear: solid([[tube(.075, .075, 2.3, -.42, 10), GO, .35], [cone(.34, 1.35, 1.5, 0, 0, 4).scale(1, 1, .34), '#f4eeff', 1.6], [new THREE.ConeGeometry(.34, .34, 4).rotateZ(Math.PI / 2).scale(1, 1, .34).translate(.66, 0, 0), VI, 1.2], [box(.12, .9, .12, .6, 0, 0), GO, .5], [box(.36, .13, .11, .78, .42, 0), GO, .5], [box(.36, .13, .11, .78, -.42, 0), GO, .5], [tube(.14, .14, .14, .3, 10), DK], [tube(.14, .14, .14, -.8, 10), DK], [tube(.11, .11, .5, -.25, 10), VI, 2], [cone(.16, .4, -1.72, 0, 0, 6).scale(1, 1, .5), VI, 1.4]]),
        meat: solid([[ball(.62, 0, 0, 0, 1.25, 1, 1, 18), '#c2532c', .1], [ball(.5, .34, .06, .05, 1.1, 1, 1, 16), '#d96a35', .12], [tube(.17, .17, 1.5, -.85, 10), '#fff1d6', .15], [ball(.21, -1.62, .13, 0), '#fff1d6', .15], [ball(.21, -1.62, -.13, 0), '#fff1d6', .15], [tube(.15, .12, .4, .92, 10), '#fff1d6', .15], [ball(.17, 1.12, .1, 0), '#fff1d6', .15], [ball(.17, 1.12, -.1, 0), '#fff1d6', .15], [tube(.655, .655, .1, .3, 18), DK], [tube(.665, .665, .1, -.22, 18), DK], ...[-.2, .02, .24].map(z => [tube(.115, .115, .8, .04, 10, .66 - Math.abs(z - .02) * .28, z), RD, .25]), [box(.3, .12, .5, .04, .8, .02), DK], [ball(.1, .04, .9, .02), RD, 2.2]]),
        orb: solid([[new THREE.IcosahedronGeometry(.4, 1), '#4a2318', .1], ...[[.3, .2, .1], [-.2, .3, .2], [.05, -.3, .25], [-.28, -.1, -.24], [.15, .1, -.36], [.36, -.14, 0]].map(([x, y, z]) => [new THREE.IcosahedronGeometry(.17, 0).translate(x, y, z), '#ffb030', 1.7])]),
      };
      // All cannons, racks and rockets of a picture are drawn in one go each (twenty things one by one cost a slow device too much): whoever
      // shows one says so with stamp(), every picture anew, and update() hands them over
      const FLEET = {}, CAPS = { micro: 72, tracer: 130 }, enlist = (k, geo, ...mats) => { const cap = CAPS[k] || 24, M = mats.map(m => new THREE.InstancedMesh(geo, m, cap)); M[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (const m of M) { m.instanceMatrix = M[0].instanceMatrix; m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); } FLEET[k] = { M, n: 0, cap }; }; for (const k in GEO) enlist(k, GEO[k], toon, ink);
      const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YZX'), P3 = V3(), S3 = V3();
      // yaw, pitch: which way it points; roll: turned round itself; s: how big
      function stamp(kind, x, y, z, yaw, pitch, roll, s) { const f = FLEET[kind]; if (f.n >= f.cap) return; f.M[0].setMatrixAt(f.n++, M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(roll, yaw, pitch)), S3.setScalar(s))); }
      function handOver() {
        for (const k in FLEET) { const f = FLEET[k], a = f.M[0].instanceMatrix; for (const m of f.M) { m.count = f.n; m.visible = f.n > 0; } if (f.n) { a.clearUpdateRanges(); a.addUpdateRange(0, f.n * 16); a.needsUpdate = true; } f.n = 0; }
        faceGeo.instanceCount = faceN; faces.visible = faceN > 0; if (faceN) for (const k of ['iA', 'iB', 'iD']) { const a = faceGeo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, faceN * 4); a.needsUpdate = true; } faceN = 0;
      }
      // (spin: how far its barrels have turned)
      function lay(type, x, y, z, yaw, pitch, s, spin = 0) {
        if (type === 'cannon') stamp(type, x, y, z, yaw, pitch, 0, s); else if (type === 'spear') stamp(type, x, y, z, yaw, pitch + .34, 0, s * 1.15);      // (held up, ready to be thrown)
        else if (type === 'swarm') stamp('pod', x, y, z, yaw, pitch, 0, s); else if (type === 'gatling') { stamp('gat', x, y, z, yaw, pitch, 0, s); stamp('barrels', x, y, z, yaw, pitch, spin, s); }
        else if (type === 'bait') { stamp('meat', x, y, z, yaw, pitch, 0, s * .62); face(GLOW, x, y + .56 * s, z, s * (Math.sin(T.value * 9) > 0 ? 1.1 : .4), REDC, .9); } else if (type === 'comet') { stamp('orb', x, y, z, yaw + T.value * 2, T.value * 1.4, 0, s * .8); face(GLOW, x, y, z, s * (2.5 + .3 * Math.sin(T.value * 31)), FLAME, .9); face(GLOW, x, y, z, s * 1.4, GOLD, .8); if (s < 1.2) { stamp('flame', x, y, z, yaw, pitch, 0, .62 * s); face(GLOW, x - Math.cos(yaw) * .8 * s, y, z + Math.sin(yaw) * .8 * s, 1.5 * s, FLAME, .8); } else if (Math.random() < .3 && live.length < CAP * .7) puff('fire', x + rand(-.2, .2) * s, y + .2 * s, z + rand(-.2, .2) * s, rand(-.4, .4), rand(1.4, 2.6), rand(-.4, .4), s * rand(.16, .26), rand(.35, .55), { drag: 1, rise: 1 }); }
        else { stamp('rack', x, y, z, yaw, pitch, 0, s); stamp('rocket', x, y + .03 * s, z, yaw, pitch, 0, s); } if (type === 'spear') { const c = Math.cos(pitch + .34) * 1.7 * s, q = y + Math.sin(pitch + .34) * 1.7 * s, X = x + Math.cos(yaw) * c, Z = z - Math.sin(yaw) * c; face(GLOW, X, q, Z, s * (2.3 + .6 * Math.sin(T.value * 43)), VOLT, .9); if (Math.random() < .07) arc(X, q, Z, x + rand(-1, 1) * s, y + rand(-.6, .6) * s, z + rand(-1, 1) * s, '#d9c8ff', .1, .35, 0, .45); }
      }
      const held = new Map();
      function hold(id, type, x, y, z, h, lean, yaw, pitch, dt) {
        let w = held.get(id); if (!w) { if (!type) return; held.set(id, w = { type: null, k: 0, yaw, pitch, kick: 0, late: 0, ph: Math.random() * 6, empty: false, spin: 0, turn: 0, burst: 0 }); }
        if (type && (type !== w.type || (w.empty && w.late < .44))) { w.type = type; w.k = 0; w.yaw = yaw; w.pitch = pitch; w.empty = false; w.burst = 0; } if (!w.type) return;
        w.burst = Math.max(0, w.burst - dt); w.turn += ((w.burst > 0 ? 34 : 1.5) - w.turn) * (1 - Math.exp(-dt * (w.burst > 0 ? 14 : 2.4))); w.spin = (w.spin + w.turn * dt) % 6.2832; if (w.burst > 0) w.kick = Math.max(w.kick, .16 + .12 * Math.random());
        if (type || w.burst > 0) w.late = 0.45; else if ((w.late -= dt) <= 0) { w.k = Math.max(0, w.k - dt * 5); if (w.k <= 0) { w.type = null; return; } }
        if (type) w.k = Math.min(1, w.k + dt * 4.5); const q = 1 - Math.exp(-dt * 16), S = R.SHOULDER, c = Math.cos(lean), s = Math.sin(lean), up = S[1] * c - S[2] * s * 0.6, out = S[2] * c + S[1] * s * 0.6, fx = Math.cos(h), fz = -Math.sin(h);
        w.yaw += R.angle(yaw - w.yaw) * q; w.pitch += (pitch - w.pitch) * q; w.kick *= Math.exp(-dt * 9); const back = w.kick * 0.75, e = w.k < 1 ? 1 + 1.6 * Math.pow(w.k - 1, 3) + 0.6 * Math.pow(w.k - 1, 2) * (type ? 1 : 0) : 1;
        const size = Math.max(0.01, e) * 0.92, px = x + fx * S[0] - fz * out - Math.cos(w.yaw) * back, py = y + up + 0.06 * Math.sin(T.value * 3.1 + w.ph), pz = z + fz * S[0] + fx * out + Math.sin(w.yaw) * back, tip = w.pitch + w.kick * 0.28;
        if (w.burst > 0 && w.type === 'gatling') { const c = Math.cos(tip) * 1.5 * size, fx = px + Math.cos(w.yaw) * c, fy = py + Math.sin(tip) * 1.5 * size, fz = pz - Math.sin(w.yaw) * c; face(STAR, fx, fy, fz, rand(1.5, 2.9), MUZZLE, 1, rand(0, 6), 0, .6); face(GLOW, fx, fy, fz, rand(2.4, 3.6), GOLD, .8, 0, 0, .6); }
        if (w.empty && (w.type === 'spear' || w.type === 'bait' || w.type === 'comet')) return;      // (it is on its way)
        if (w.type === 'rocket' && w.empty) stamp('rack', px, py, pz, w.yaw, tip, 0, size); else lay(w.type, px, py, pz, w.yaw, tip, size, w.spin);
      }
      function kick(id, burst = 0) { const w = held.get(id); if (!w || !w.type) return; w.kick = burst ? .4 : 1; w.burst = burst; w.empty = w.type !== 'cannon' && w.type !== 'gatling'; }

      // ---------------------------------------------------------------- shots in the air
      const flameGeo = new THREE.ConeGeometry(0.24, 2.6, 12, 6, true).rotateZ(Math.PI / 2).translate(-1.95, 0, 0), flame = new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float vX; uniform float time; void main(){ vX = clamp((-0.65 - position.x) / 2.6, 0.0, 1.0); vec3 p = position; p.yz *= 1.0 + 0.28 * sin(time * 71.0 + p.x * 7.0); p.x += -0.5 * vX * (0.5 + 0.5 * sin(time * 47.0)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }',
        fragmentShader: 'varying float vX; void main(){ vec3 c = vX < 0.26 ? vec3(1.0, 0.98, 0.86) : vX < 0.58 ? vec3(1.0, 0.76, 0.26) : vec3(1.0, 0.36, 0.08); gl_FragColor = vec4(c, 1.0 - smoothstep(0.6, 1.0, vX)); }' });
      const boltGeo = (() => { const p = []; for (let i = 0; i <= 14; i++) { const u = i / 14; p.push(new THREE.Vector2(u < 0.12 ? 0.5 * Math.sin(u / 0.12 * Math.PI / 2) + 0.001 : 0.5 * Math.pow(1 - (u - 0.12) / 0.88, 0.8) + 0.001, u)); } return new THREE.LatheGeometry(p, 14).rotateZ(Math.PI / 2).scale(9, 1, 1).translate(1, 0, 0); })();
      const bolt = new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vQ; void main(){ vQ = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vQ; uniform float time; void main(){ float u = clamp((1.0 - vQ.x) / 9.0, 0.0, 1.0), a = atan(vQ.y, vQ.z), s = step(0.1, sin(a * 2.0 + vQ.x * 2.4 + time * 60.0)); vec3 c = u < 0.2 ? vec3(1.0) : mix(vec3(0.62, 0.99, 1.0), vec3(0.12, 0.45, 1.0), smoothstep(0.2, 0.75, u)); gl_FragColor = vec4(c, (1.0 - smoothstep(0.3, 1.0, u)) * (u < 0.2 ? 1.0 : 0.4 + 0.6 * s)); }' });
      // the gatling's tracers, and the flames around a burning rider: a drop of fire, its round end in front
      const drop3 = (r, L, nose, n) => { const p = []; for (let i = 0; i <= 18; i++) { const u = i / 18; p.push(new THREE.Vector2((u < nose ? r * Math.sin(u / nose * Math.PI / 2) : r * Math.pow(1 - (u - nose) / (1 - nose), 0.75)) + 0.001, u)); } return new THREE.LatheGeometry(p, n).rotateZ(Math.PI / 2).scale(L, 1, 1); };
      const tracer = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vX; void main(){ vX = -position.x / 6.5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vX; void main(){ gl_FragColor = vec4(mix(vec3(1.0, 1.0, 0.86), mix(vec3(1.0, 0.86, 0.2), vec3(1.0, 0.42, 0.05), smoothstep(0.3, 0.9, vX)), smoothstep(0.08, 0.3, vX)), 1.0 - smoothstep(0.4, 1.0, vX)); }' });
      const shell = new THREE.ShaderMaterial({ uniforms: { time: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,      // (half solid: on snow, light alone would only be white)
        vertexShader: `varying vec3 vN, vE; varying float vU, vA; uniform float time; void main(){ vU = -position.x / 13.0; vA = atan(position.y, position.z); vec3 p = position; float w = smoothstep(0.1, 0.7, vU); p.yz *= 1.0 + 0.09 * sin(vA * 6.0 - time * 27.0) + 0.16 * w * sin(vA * 3.0 + vU * 16.0 - time * 31.0) + 0.1 * w * sin(vA * 5.0 - vU * 23.0 + time * 23.0); p.y += w * 0.5; vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0.25, normalize(position.yz + 1e-4))); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 vN, vE; varying float vU, vA; uniform float time; void main(){ float n = 0.5 + 0.25 * sin(vA * 4.0 + vU * 19.0 - time * 37.0) + 0.25 * sin(vA * 7.0 - vU * 29.0 - time * 29.0), rim = 1.0 - abs(dot(normalize(vN), vE)), e = vU + 0.34 * n; float hot = 1.0 - smoothstep(0.05, 0.75, e);
          vec3 c = mix(vec3(1.0, 0.18, 0.04), vec3(1.0, 0.62, 0.12), smoothstep(0.1, 0.5, hot)); c = mix(c, vec3(1.0, 0.9, 0.52), smoothstep(0.8, 1.1, hot * (0.55 + 0.55 * n))); float a = (1.0 - smoothstep(0.55, 1.05, e)) * (0.2 + 0.62 * pow(rim, 1.6)) * (0.35 + 0.65 * step(0.42, n)); a *= smoothstep(0.0, 0.05, vU + 0.03); gl_FragColor = vec4(c * a, a * 0.82); }` });
      enlist('flame', flameGeo, flame); enlist('bolt', boltGeo, bolt); enlist('tracer', drop3(0.13, 6.5, 0.08, 8), tracer); enlist('shell', drop3(1.75, 13, 0.16, LOW ? 16 : 28).translate(2, 0, 0), shell); for (const k of ['flame', 'bolt', 'tracer', 'shell']) FLEET[k].M[0].renderOrder = 4;
      // (v.g: nothing to see by itself. It says whether the shot is shown: in the group it lies in)
      const shot = (type, to = root) => { const v = { type, g: new THREE.Object3D(), way: 0, old: null, lit: false, roll: 0 }; to.add(v.g); return v; }, drop = v => { if (v.line) { v.line.off = true; v.line = null; } v.g.removeFromParent(); };
      function fly(v, x, y, z, h, pitch, lit, dt, quiet) {                // (quiet: it leaves no smoke)
        v.g.position.set(x, y, z); v.x = x; v.y = y; v.z = z; const c = Math.cos(pitch), dx = Math.cos(h) * c, dy = Math.sin(pitch), dz = -Math.sin(h) * c, seen = v.g.visible && v.g.parent && v.g.parent.visible;
        if (v.type === 'gatling') { if (seen) stamp('tracer', x, y, z, h, pitch, 0, 1); return; }
        if (v.type === 'spear') { if (seen) { stamp('spear', x, y, z, h, pitch, T.value * 9, 2.1); face(GLOW, x + dx * 3, y + dy * 3, z + dz * 3, 7.5 + 1.5 * Math.sin(T.value * 70), VOLT, 1); face(GLOW, x - dx * 2, y - dy * 2, z - dz * 2, 4.5, VOLT, .7); v.way += dt; if (v.way > .035 && !quiet) { v.way = 0; arc(x + dx * 2, y + dy * 2, z + dz * 2, x - dx * rand(4, 11) + rand(-2, 2), y - dy * 6 + rand(-1.4, 1.8), z - dz * rand(4, 11) + rand(-2, 2), '#c3a8ff', .2, .8, 0, 1.6); } } return; }
        if (v.type === 'swarm') { v.roll += dt * 9; if (seen) { stamp('micro', x, y, z, h, pitch, v.roll, 1.5); stamp('flame', x, y, z, h, pitch, 0, .62); face(GLOW, x - dx * .7, y - dy * .7, z - dz * .7, 2.2, PINK, 1); } if (!v.line && dt) v.line = line(); if (v.line && dt) lineTo(v.line, x - dx * .8, y - dy * .8, z - dz * .8); return; }
        if (v.type !== 'rocket') { if (seen) { stamp('bolt', x, y, z, h, pitch, 0, 1); face(GLOW, x, y, z, 4.6 + 1.2 * Math.sin(T.value * 80), CYAN, 1); } return; }
        v.roll += dt * 7; if (seen) { stamp('rocket', x, y, z, h, pitch, v.roll, 1.25); if (lit) { stamp('flame', x, y, z, h, pitch, 0, 1.25); face(GLOW, x - dx * 1.1, y - dy * 1.1, z - dz * 1.1, 4 + 0.7 * Math.sin(T.value * 61), FLAME, 1); } } if (!lit || quiet) { v.old = null; return; }
        const tx = x - dx * 2.4, ty = y - dy * 2.4, tz = z - dz * 2.4, O = v.old, GAP = LOW ? 3.6 : 1.6;      // its smoke: a ball every GAP metres
        if (O) { const L = Math.hypot(tx - O[0], ty - O[1], tz - O[2]); if (L > 60) v.way = 0; else for (v.way += L; v.way >= GAP;) { v.way -= GAP; const f = Math.min(1, v.way / (L || 1)); if (live.length < CAP * 0.72) puff('trail', tx + (O[0] - tx) * f + rand(-.12, .12), ty + (O[1] - ty) * f + rand(-.12, .12), tz + (O[2] - tz) * f + rand(-.12, .12), -dx * 5 + rand(-.8, .8), -dy * 5 + rand(0, 1), -dz * 5 + rand(-.8, .8), rand(.55, .78), rand(.8, 1.3), { drag: 2.2, rise: 1.2, grow: 1.1, cool: .42 }); } }
        v.old = [tx, ty, tz];
      }
      function muzzle(type, x, y, z, h, pitch) {
        const c = Math.cos(pitch), dx = Math.cos(h) * c, dy = Math.sin(pitch), dz = -Math.sin(h) * c;
        if (type === 'gatling') { const mx = x + dx * 1.5, my = y + dy * 1.5, mz = z + dz * 1.5; ring(mx + dx * 2, my + dy * 2, mz + dz * 2, dx, dy, dz, .15, 1, .1, '#ffe58a', .8, .4); return; }
        if (type === 'spear') { star(x + dx, y + dy, z + dz, 8, '#e4d8ff', .16); ring(x + dx, y, z + dz, dx, dy, dz, .4, 4.2, .4, VI, 1, .26); for (let i = 0; i < 4; i++) arc(x, y, z, x + rand(-3, 3), y + rand(-1, 3), z + rand(-3, 3), '#d6c4ff', .2, .7); return; }
        if (type === 'swarm') { star(x + dx * 2.4, y + dy * 2.4, z + dz * 2.4, 1.5, '#ffd0f0', .06); ring(x + dx, y + dy, z + dz, dx, dy, dz, .2, 1.5, .16, PK, .8, .3); return; }
        if (type === 'cannon') {
          const mx = x + dx * 1.5, my = y + dy * 1.5, mz = z + dz * 1.5; star(mx, my, mz, 6.5, '#aef9ff', 0.13); ring(mx, my, mz, dx, dy, dz, .3, 3.4, .32, CY, 1, .3); for (let k = 1; k < (LOW ? 3 : 7); k++) ring(x + dx * k * 9, y + dy * k * 9, z + dz * k * 9, dx, dy, dz, .35, 2.1 + .2 * k, .5, '#4fd8ff', .75, .3, k * 9 / R.GUNS.cannon.SPEED);
          for (const s of [-1, 1]) for (let i = 0; i < (LOW ? 1 : 2); i++) puff('trail', mx, my, mz, -dz * s * rand(7, 13) + dx * 6, rand(0, 2), dx * s * rand(7, 13) + dz * 6, rand(.16, .26), rand(.22, .36), { drag: 5, cold: true, grow: 1.2 });
        } else { star(x - dx * 1.6, y - dy * 1.6, z - dz * 1.6, 5.5, '#ffd28a', 0.16); ring(x - dx, y - dy, z - dz, dx, dy, dz, .4, 3, .35, '#ffb060', .9, .3); for (let i = 0; i < (LOW ? 3 : 7); i++) { const v = rand(8, 20); puff('trail', x - dx * 1.6, y - dy * 1.6, z - dz * 1.6, -dx * v + rand(-3, 3), -dy * v + rand(-1, 2), -dz * v + rand(-3, 3), rand(.4, .75), rand(.55, .95), { drag: 3.4, rise: 1.5, grow: 1, cool: .2 }); } }
      }

      // ---------------------------------------------------------------- lightning from the sky, the spear in its side, a burning rider, the bait
      function thunder(x, y, z) {
        const a = rand(0, 6.283), r = rand(8, 20), X = x + Math.cos(a) * r, Y = y + 66, Z = z + Math.sin(a) * r; arc(X, Y, Z, x, y, z, '#8a5cff', .42, 3.4, 0, 9); arc(X, Y, Z, x, y, z, '#e2d6ff', .3, 3.4, 0, 3.4); arc(X + rand(-5, 5), Y, Z + rand(-5, 5), x, y, z, '#d9c8ff', .3, 4.6, .05, 2.4);
        for (let i = 0; i < (LOW ? 2 : 4); i++) { const f = rand(.25, .75), bx = x + (X - x) * f, by = y + 66 * f, bz = z + (Z - z) * f, q = rand(0, 6.283); arc(bx, by, bz, bx + Math.cos(q) * rand(9, 17), by - rand(8, 18), bz + Math.sin(q) * rand(9, 17), '#a98bff', .26, 1.8, rand(0, .06), 1.6); }
        star(x, y + .6, z, 30, '#d9c8ff', .22); ring(x, y, z, 0, 1, 0, 1, 19, .55, '#8a5cff', 1, .2); ring(x, y, z, 0, 1, 0, 1, 11, .4, '#ffffff', 1, .16); for (let i = 1; i < 4; i++) ring(x + (X - x) * i * .13, y + 8.6 * i, z + (Z - z) * i * .13, 0, 1, 0, .5, 7 - i, .34, VI, .9, .24, i * .02); blast('volt', x, y, z, 2.3, 6); for (let i = 0; i < 4; i++) arc(x, y, z, x + rand(-8, 8), y + rand(-2, 4), z + rand(-8, 8), '#cbb6ff', rand(.25, .45), 1.3, rand(0, .12));
      }
      function stuck(q, x, y, z, yaw, pitch, dt) { stamp('spear', x, y, z, yaw, pitch, 0, 2.7); face(GLOW, x, y + 2.6, z, 10 + 2 * Math.sin(T.value * 21), VOLT, .9, 0, 0, 3.5); face(STAR, x, y + 3.4, z, 5 + 2 * Math.sin(T.value * 33), WHITE, .55, T.value, 0, 3.5); if ((q.zap = (q.zap || 0) - dt) < 0) { q.zap = rand(.05, .12); arc(x, y + 3, z, x + rand(-6, 6), y + rand(-2, 5), z + rand(-6, 6), '#cbb6ff', .2, 1.1, 0, 1.7); } }
      function comet(v, x, y, z, h, k, dt) {
        const dx = Math.cos(h), dz = -Math.sin(h), Y = y + 1.05; stamp('shell', x, Y, z, h, 0, 0, .35 + .65 * k); face(GLOW, x + dx * 1.4, Y, z + dz * 1.4, 6.5 * k + .8 * Math.sin(T.value * 47), FLAME, .55 * k); if (!dt) return;
        const O = v.old, L = O ? Math.hypot(x - O[0], z - O[2]) : 0; v.way = (v.way || 0) + (L < 30 ? L : 0); v.ring = (v.ring || 0) + (L < 30 ? L : 0); const GAP = LOW ? 5 : 2.9; while (v.way >= GAP) { v.way -= GAP; if (live.length < CAP * .8) puff('fire', x - dx * rand(2, 4) + rand(-.6, .6), Y + rand(-.6, .5), z - dz * rand(2, 4) + rand(-.6, .6), dx * 12 + rand(-2, 2), rand(1, 3.4), dz * 12 + rand(-2, 2), rand(.42, .8) * k, rand(.4, .7), { drag: 2.6, rise: 3, floor: y + .2 }); }
        if (v.ring > 15) { v.ring = 0; ring(x + dx * 2, Y, z + dz * 2, dx, 0, dz, 1.6, 4.4, .42, '#ffb054', .8 * k, .2); } v.old = [x, y, z];
      }
      function bait(x, y, z, turn, k, floor) {
        stamp('meat', x, y, z, turn, .28 + .12 * Math.sin(T.value * 5), 0, 1.45); const on = Math.sin(T.value * 11) > -.2; face(GLOW, x, y + 1.35, z, on ? 2.6 : .9, REDC, 1); if (k <= 0) return; const p = T.value * .9 % 1, q = (p + .5) % 1;
        face(GLOW, x, y, z, 8 * k, GOLD, .4 * k); for (const u of [p, q]) face(RINGS, x, y + .2, z, 3 + 15 * u, GREEN, k * Math.sin(Math.PI * u) * .7, 0, 0, 4); if (k >= 1 && Math.random() < .03) ring(x, floor + .3, z, 0, 1, 0, 1, 12, 1.1, '#7dff6a', .8, .1);
      }
      function belly(k, x, y, z) { const f = .5 + .5 * Math.sin(T.value * (12 + 34 * k)); face(GLOW, x, y, z, 6 + 6 * k + 3 * f, k > .6 && f > .5 ? WHITE : FLAME, .95, 0, 0, 5); face(RINGS, x, y, z, 9 - 5 * k + 2 * f, GOLD, .8, 0, 0, 6); }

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

      function update(dt) { T.value = (T.value + dt) % 1000; moveBalls(dt); moveRings(dt); moveStars(dt); moveArcs(dt); moveLines(dt); handOver(); for (const e of cracks) if (e.m.visible) { e.t += dt; e.m.material.opacity = Math.min(1, e.t * 12) * (1 - Math.max(0, e.t - 4) / 2); if (e.t > 6) e.m.visible = false; } }
      function clear() { while (live.length) spare.push(live.pop()); ringL.length = arcL.length = flashes.length = faceN = 0; for (const l of lineL) { l.off = true; l.last = -9; } for (const e of cracks) { e.t = 9; e.m.visible = false; } for (const k in FLEET) FLEET[k].n = 0; dizzyK = 0; mark(null); for (const w of held.values()) { w.type = null; w.k = 0; } update(0); }
      // everything once, for the warm-up behind the loading screen: a thing of every kind far below the floor
      function warm() {
        for (const k in FLEET) stamp(k, 0, -60, 0, 0, 0, 0, 1); face(GLOW, 0, -60, 0, 1, WHITE, 1); puff('fire', 0, -60, 0, 0, 0, 0, 1, 1); ring(0, -60, 0, 0, 1, 0, 1, 2, 1, '#ffffff'); arc(0, -60, 0, 3, -60, 0, '#ffffff', 1); { const l = line(); if (l) { lineTo(l, 0, -60, 0); lineTo(l, 5, -60, 0); l.off = true; } } update(.01); return clear;
      }
      return { root, update, clear, warm, hold, kick, shot, drop, fly, lay, muzzle, blast, dust, ring, star, arc, crack, mark, dizzy, weak, puff, thunder, stuck, comet, bait, belly, beast(list) { [...list].forEach((h, i) => palU.value[KINDS.indexOf('beast') * 6 + i].copy(flat(h))); }, get busy() { return live.length; } };
    },
  };
})();
