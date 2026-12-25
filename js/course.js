// =====================================================================
// The things you ride on: snow ramps and ice warp portals (plus blocks, pillars and boost strips, which no
// layout uses at the moment). Shared by the race (game.html) and the lobby (js/lobby-scene.js), so both show
// exactly the same arena. The land, sky and border around it: js/maps.js. Where things stand: js/sim.js layout().
//   const course = NRCourse.build(THREE, scene, layout, { low, glowTex })
//   course.update(time)      every frame, time in seconds (streaming arrows, swirling portals)
// =====================================================================
(function () {
  'use strict';
  window.NRCourse = {
    build(THREE, scene, layout, opt) {
      const Sim = window.NRSim, LOW = !!opt.low, glowTex = opt.glowTex, K = (window.NRMaps && NRMaps.looks && NRMaps.looks[opt.map]) || {};      // K: the map's own look; what it doesn't say is snow and ice
      const PORTAL = Object.assign({ arm: '#36c4ff', core: '#f0fcff', rune: '#c6f4ff', spark: '#ffffff', deep: [0.02, 0.07, 0.17], rim: [0.85, 0.97, 1.0], hole: 0 }, K.portal);   // the warp gates' colours (ice)
      const DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });      // for the shadows of the big ramps: one shared with the bikes would be set up anew several times a picture
      const structAnim = { pads: [], portals: [], rings: [], vortex: [], runes: [] };
      function animateStructs(time) {
        for (const m of structAnim.pads) m.map.offset.x = -((time * 1.6) % 1);
        for (const p of structAnim.portals) { p.rotation.z = -time * 1.8 * p.userData.dir; p.material.opacity = 0.62 + 0.05 * Math.sin(time * 2 + p.userData.ph); }
        for (const r of structAnim.rings) r.material.color.copy(r.userData.base).multiplyScalar(1.25 + 0.08 * Math.sin(time * 2 + r.userData.ph));
        for (const m of structAnim.vortex) m.uniforms.time.value = time;
        structAnim.runes.forEach((m, i) => { m.opacity = 0.75 + 0.12 * Math.sin(time * 1.6 + i * 1.6); });
      }
      const rampDecks = [];
      function animateRamps(time) {
        for (const m of rampDecks) { m.emissiveMap.offset.x = -((time * 0.9) % 1); m.emissiveIntensity = (m.userData.glow || 1.05) * (1 + 0.06 * Math.sin(time * 2.4)); }
      }
      function buildStructs(L, toon, neon, outline, tex, merge) {
        const S = Sim.STRUCT;
        // ice pillars: a pale icy column with frost bands, a darker foot and a glowing cap ring
        const iceTex = tex(64, 256, (c, w, h) => {
          const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f4fbff'); gr.addColorStop(1, '#9fd3f5');
          c.fillStyle = gr; c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 18; y < h; y += 46) c.fillRect(0, y, w, 6);
          c.fillStyle = 'rgba(80,150,210,.35)'; for (let x = 6; x < w; x += 16) c.fillRect(x, 0, 3, h);
        });
        const iceMat = toon(0xffffff, iceTex), footMat = toon(0x34507a), capMat = neon(0x6fe6ff);
        const colGeo = new THREE.CylinderGeometry(S.PILLAR_R * 0.92, S.PILLAR_R, S.PILLAR_H, 12);
        const footGeo = new THREE.CylinderGeometry(S.PILLAR_R * 1.18, S.PILLAR_R * 1.3, 0.9, 12);
        const capGeo = new THREE.TorusGeometry(S.PILLAR_R * 0.96, 0.22, 6, 24);
        for (const p of L.pillars) {
          if (p.foot) continue;
          const m = new THREE.Mesh(colGeo, iceMat); m.position.set(p.x, S.PILLAR_H / 2, p.z); m.castShadow = !LOW; m.receiveShadow = true;
          outline(colGeo, m, 0.08); scene.add(m);
          const f = new THREE.Mesh(footGeo, footMat); f.position.set(p.x, 0.45, p.z); f.receiveShadow = true; scene.add(f);
          const cap = new THREE.Mesh(capGeo, capMat); cap.rotation.x = Math.PI / 2; cap.position.set(p.x, S.PILLAR_H - 0.6, p.z); scene.add(cap);
        }
        // warp gates: a ring of frozen ice blocks with glowing frost runes and crystal spikes, round an icy vortex
        // (a shader: twisting arms that spiral into a bright core), snowflakes drawn into it, held by two ice
        // columns with crystal tips, on a plinth of packed ice under a snow cap. Everything that doesn't move is
        // merged into one mesh per material (a handful of draw calls for both gates).
        const iceBlockTex = tex(256, 256, K.block || ((c, w, h) => {
          const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#effaff'); gr.addColorStop(.5, '#acdcf6'); gr.addColorStop(1, '#6db3e2');
          c.fillStyle = gr; c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(255,255,255,.22)'; for (let x = -h; x < w; x += 26) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 8, h); c.lineTo(x + 8 + h, 0); c.lineTo(x + h, 0); c.fill(); }   // light streaks
          c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2;                       // cracks
          for (let q = 0; q < 7; q++) { let x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (Math.random() - .5) * 46; y += (Math.random() - .5) * 46; c.lineTo(x, y); } c.stroke(); }
          c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 0, 7); c.fill(); }   // bubbles
        }));
        const blockGlow = K.blockGlow ? { emissive: 0xffffff, emissiveMap: tex(256, 256, K.blockGlow), emissiveIntensity: 1 } : null;
        const ringIce = new THREE.MeshStandardMaterial({ map: iceBlockTex, roughness: .1, metalness: .2, emissive: 0x0d4466, emissiveIntensity: .85, ...K.ringMat, ...blockGlow });
        const deepIce = new THREE.MeshStandardMaterial({ map: iceBlockTex, color: 0x9fcdee, roughness: .14, metalness: .25, emissive: 0x082f4c, emissiveIntensity: .8, ...K.deepMat, ...blockGlow });
        const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf3f7fd, roughness: .95, ...K.capMat });
        const crystalMat = new THREE.MeshStandardMaterial({ color: 0xd2f4ff, roughness: .05, metalness: .3, emissive: 0x2a90d2, emissiveIntensity: .55, flatShading: true, ...K.crystalMat });
        const RUNES = [[[0.2, 0.15, 0.2, 0.85], [0.2, 0.5, 0.75, 0.2], [0.2, 0.5, 0.75, 0.8]], [[0.5, 0.1, 0.5, 0.9], [0.2, 0.3, 0.8, 0.6], [0.8, 0.3, 0.2, 0.6]],
                       [[0.25, 0.15, 0.75, 0.85], [0.75, 0.15, 0.25, 0.85], [0.5, 0.1, 0.5, 0.35]], [[0.3, 0.1, 0.3, 0.9], [0.7, 0.1, 0.7, 0.9], [0.3, 0.5, 0.7, 0.3]]];
        const runeTex = tex(256, 256, (c, w) => {                 // all four in one picture
          c.clearRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 11; c.lineCap = 'round'; c.shadowColor = '#fff'; c.shadowBlur = 10; const h = w / 2;
          RUNES.forEach((r, i) => { const ox = i % 2 * h, oy = (i >> 1) * h; c.beginPath(); for (const [x1, y1, x2, y2] of r) { c.moveTo(ox + x1 * h, oy + y1 * h); c.lineTo(ox + x2 * h, oy + y2 * h); } c.stroke(); });
        });
        const vortexMat = () => new THREE.ShaderMaterial({
          uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(PORTAL.arm) }, c2: { value: new THREE.Color(PORTAL.core) }, deep: { value: new THREE.Vector3(...PORTAL.deep) }, rim: { value: new THREE.Vector3(...PORTAL.rim) }, hole: { value: PORTAL.hole }, dir: { value: 1 } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `
            uniform float time, dir, hole; uniform vec3 c1, c2, deep, rim; varying vec2 vUv;
            float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
            float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * ns(p); p *= 2.03; a *= 0.5; } return s; }
            void main(){
              vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
              float a = atan(p.y, p.x) * dir;
              float tw = a + 2.4 / (r + 0.2) - time * 1.6;                 // twists harder toward the middle
              float f = fbm(vec2(cos(tw), sin(tw)) * 2.0 + vec2(r * 3.0 - time * 0.7, time * 0.15));
              float arms = smoothstep(0.25, 0.95, sin(tw * 3.0 + f * 6.0) * 0.5 + 0.5);
                            vec3 col = mix(deep, c1, arms * (0.35 + f));
              col = mix(col, c2, smoothstep(0.6, 0.05, r) * (0.55 + 0.45 * f));
              col += vec3(1.0) * smoothstep(0.2, 0.0, r) * 0.85;
              if (hole > 0.0) { float ring = exp(-pow((r - 0.47) / 0.045, 2.0)); col = mix(deep, c1, arms * (0.25 + f) * smoothstep(1.0, 0.45, r)) + c2 * ring * 1.5 + c1 * exp(-pow((r - 0.5) / 0.14, 2.0)) * 0.9; col *= smoothstep(0.40, 0.45, r); }      // a black hole: nothing comes out of its middle
              col += rim * smoothstep(0.8, 0.98, r) * 0.9;                    // a bright rim where it meets the ring
              gl_FragColor = vec4(col, smoothstep(1.0, 0.93, r));
            }`,
          transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const NB = 14, RB = S.GATE_R + 0.75, blockGeo = new THREE.BoxGeometry(2 * Math.PI * RB / NB * 0.92, 1.5, 1.9), plateGeos = RUNES.map((_, i) => { const g = new THREE.PlaneGeometry(0.95, 0.95), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (u.getX(k) + i % 2) / 2, (u.getY(k) + 1 - (i >> 1)) / 2); return g; });
        const discGeo = new THREE.CircleGeometry(S.GATE_R - 0.02, 64), bandGeo = new THREE.TorusGeometry(S.GATE_R + 0.02, 0.18, 8, 64);
        const runeMat = new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(PORTAL.rune), transparent: true, depthWrite: false, toneMapped: false });
        structAnim.runes = [runeMat];
        const snowCapGeo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
        const spikeGeo = new THREE.ConeGeometry(1, 1, 6);
        const still = new THREE.Group();                         // everything that doesn't move: merged at the end
        const spike = (parent, x, y, z, len, r, dx, dy, dz) => {  // an ice crystal from (x,y,z) pointing along d
          const m = new THREE.Mesh(spikeGeo, crystalMat); m.scale.set(r, len, r);
          const d = new THREE.Vector3(dx, dy, dz).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
          m.position.set(x + d.x * len / 2, y + d.y * len / 2, z + d.z * len / 2); parent.add(m); return m;
        };
        // the plinth each ring stands on: from its ramp's lip back to the fence, as high as the lip (packed ice blocks, snow on top)
        const plinthTex = tex(256, 128, (c, w, h) => {
          c.drawImage(iceBlockTex.image, 0, 0, w, h); if (K.plinth) return K.plinth(c, w, h);
          c.strokeStyle = 'rgba(235,248,255,.85)'; c.lineWidth = 3;
          for (let y = 0; y <= h; y += h / 3) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
          for (let r = 0; r < 3; r++) for (let x = (r % 2) * 42; x < w; x += 84) { c.beginPath(); c.moveTo(x, r * h / 3); c.lineTo(x, (r + 1) * h / 3); c.stroke(); }
        });
        plinthTex.wrapS = plinthTex.wrapT = THREE.RepeatWrapping;
        const plinthMat = new THREE.MeshStandardMaterial({ map: plinthTex, roughness: .12, metalness: .2, emissive: 0x0a3858, emissiveIntensity: .7, ...K.plinthMat });
        for (const o of L.boxes || []) {
          const geo = new THREE.BoxGeometry(o.hl * 2, o.h, o.hw * 2); plinthTex.repeat.set(Math.max(1, Math.round(o.hw * 2 / 5)), 1);
          const m = new THREE.Mesh(geo, plinthMat);
          m.position.set(o.x, o.h / 2, o.z); m.rotation.y = -o.a; outline(geo, m, 0.06); still.add(m);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(o.hl * 2 + 0.6, 0.55, o.hw * 2 + 0.6), snowCapMat);   // a snow cap with a soft overhang
          cap.position.set(o.x, o.h + 0.2, o.z); cap.rotation.y = -o.a; still.add(cap);
        }
        const baseY = L.boxes && L.boxes.length ? L.boxes[0].h : 0;
        const colH = S.GATE_Y - baseY, colGeo2 = new THREE.CylinderGeometry(0.95, 1.15, colH, 6), beamGeo = new THREE.BoxGeometry(1.1, 1.1, S.GATE_SET + 1);
        L.gates.forEach((e, k) => {
          const grp = new THREE.Group();                         // the ring (static): merged below
          grp.position.set(e.x, e.y, e.z); grp.rotation.y = Math.atan2(e.nx, e.nz); still.add(grp);
          const live = new THREE.Group();                        // the vortex, its snowflakes and light
          live.position.copy(grp.position); live.rotation.copy(grp.rotation); scene.add(live);
          for (let q = 0; q < NB; q++) {                            // the ice ring
            const an = (q + 0.5) / NB * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
            const blk = new THREE.Mesh(blockGeo, q % 3 ? ringIce : deepIce);
            blk.position.set(ca * RB, sa * RB, 0); blk.rotation.z = an + Math.PI / 2;
            blk.scale.set(1, 0.92 + ((q * 7) % 5) * 0.05, 1 + ((q * 3) % 4) * 0.04);
            outline(blockGeo, blk, 0.04); grp.add(blk);
            for (const sd of [-1, 1]) {                              // a frost rune on each face
              const pl = new THREE.Mesh(plateGeos[(q + k) % plateGeos.length], runeMat);
              pl.position.set(ca * RB, sa * RB, sd * (0.95 * blk.scale.z + 0.04)); pl.rotation.set(0, sd < 0 ? Math.PI : 0, an - Math.PI / 2); grp.add(pl);
            }
            if (sa > 0.5 && K.caps !== false) {                      // snow resting on the upper blocks
              const c = new THREE.Mesh(snowCapGeo, snowCapMat); c.scale.set(1.25, 0.42, 1.05);
              c.position.set(ca * (RB + 0.72), sa * (RB + 0.72), 0); c.rotation.z = an - Math.PI / 2; grp.add(c);
            }
          }
          // crystal spikes bursting out of the ring (none at the bottom, where it meets the plinth)
          for (let q = 0; q < (K.spikes === false ? 0 : 11); q++) {
            const an = 0.15 + q / 10 * (Math.PI - 0.3) + (q % 2 ? 0.12 : -0.08), len = 1.6 + ((q * 5) % 7) * 0.45;
            spike(grp, Math.cos(an) * (RB + 0.6), Math.sin(an) * (RB + 0.6), ((q % 3) - 1) * 0.35, len, 0.32 + (q % 3) * 0.1, Math.cos(an), Math.sin(an), ((q % 3) - 1) * 0.25);
          }
          if (K.spikes !== false) { spike(grp, -0.7, RB + 0.9, 0, 3.6, 0.55, -0.25, 1, 0); spike(grp, 0.8, RB + 0.85, 0.2, 2.8, 0.45, 0.3, 1, 0.1); }   // the crown on top
          grp.add(new THREE.Mesh(bandGeo, snowCapMat));            // frost lining inside the blocks
          if (K.gate) K.gate({ THREE, still, grp, live, e, S, RB, neon, tex, spike, glowTex, LOW, baseY, anim: structAnim });
          const vm = vortexMat(); vm.uniforms.dir.value = k % 2 ? -1 : 1;
          const disc = new THREE.Mesh(discGeo, vm); disc.renderOrder = -4; live.add(disc); structAnim.vortex.push(vm);      // (always before the trails: they never change places)
          // snowflakes spiralling into the vortex
          const NP = LOW ? 24 : 70, sg4 = new Float32Array(NP * 4);      // each: angle, how far in it starts, how fast, how far in front
          for (let i = 0; i < NP; i++) sg4.set([Math.random() * 7, Math.random(), 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 1.6], i * 4);
          const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); pgeo.setAttribute('seed', new THREE.BufferAttribute(sg4, 4));
          // they spiral in, speed up, vanish in the core and start again at the rim
          const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, dir: vm.uniforms.dir, map: { value: glowTex }, color: { value: new THREE.Color(PORTAL.spark) } },
            vertexShader: `attribute vec4 seed; uniform float time, dir; void main(){ float r = 1. - fract(seed.y + time * seed.z), a = seed.x + dir * (time * 1.2 + 2.2 / (r + .25)); vec4 q = modelViewMatrix * vec4(cos(a) * r * ${(S.GATE_R - 0.3).toFixed(2)}, sin(a) * r * ${(S.GATE_R - 0.3).toFixed(2)}, seed.w * r, 1.); gl_PointSize = 200. / max(1., -q.z); gl_Position = projectionMatrix * q; }`,
            fragmentShader: 'uniform sampler2D map; uniform vec3 color; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color * t.rgb, t.a);\n#include <colorspace_fragment>\n}' });
          const pts = new THREE.Points(pgeo, pm); pts.frustumCulled = false; pts.renderOrder = -3; live.add(pts); structAnim.vortex.push(pm);
          if (!LOW && K.light !== false) { const lt = new THREE.PointLight(new THREE.Color(PORTAL.arm), 3, 26, 1.6); lt.position.set(0, 0, 2.5); live.add(lt); }   // it lights the ice and the ramp
          for (const sg of [-1, 1]) {                                // ice columns either side, braced to the fence
            const px = e.x - e.nz * sg * (S.GATE_R + 1.2), pz = e.z + e.nx * sg * (S.GATE_R + 1.2);
            const col = new THREE.Mesh(colGeo2, ringIce); col.position.set(px, baseY + colH / 2, pz); outline(colGeo2, col, 0.05); still.add(col);
            spike(still, px, S.GATE_Y - 0.2, pz, 2.6, 0.9, 0, 1, 0);
            spike(still, px + 0.5, S.GATE_Y - 0.6, pz + 0.3, 1.5, 0.45, 0.4, 1, 0.2);
            const ring = new THREE.Mesh(snowCapGeo, snowCapMat); ring.scale.set(1.6, 0.5, 1.6); ring.position.set(px, baseY + 0.25, pz); still.add(ring);   // snow piled at its foot
            const beam = new THREE.Mesh(beamGeo, deepIce);
            beam.position.set(px - e.nx * (S.GATE_SET / 2), S.GATE_Y - 1.5, pz - e.nz * (S.GATE_SET / 2)); beam.rotation.y = Math.atan2(e.nx, e.nz); still.add(beam);
            const bc = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, S.GATE_SET + 1.1), snowCapMat);
            bc.position.copy(beam.position); bc.position.y += 0.65; bc.rotation.y = beam.rotation.y; still.add(bc);
          }
        });
        for (const { geo, mat } of merge(still)) {
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = !LOW && !mat.transparent && mat !== snowCapMat; m.receiveShadow = !mat.transparent;
          scene.add(m);
        }
        // boost strips: dark plate with bright green chevrons streaming the way they push you
        const chev = tex(256, 64, (c, w, h) => {
          c.fillStyle = '#0c2a22'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#3dff9a';
          for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x + 8, 6); c.lineTo(x + 34, h / 2); c.lineTo(x + 8, h - 6); c.lineTo(x + 26, h - 6); c.lineTo(x + 52, h / 2); c.lineTo(x + 26, 6); c.closePath(); c.fill(); }
          c.fillStyle = '#8affc8'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3);
        });
        chev.wrapS = THREE.RepeatWrapping; chev.repeat.set(S.PAD_LEN / S.PAD_WID / 1.2, 1);
        const padMat = new THREE.MeshBasicMaterial({ map: chev, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
        structAnim.pads.push(padMat);
        const padGeo = new THREE.PlaneGeometry(S.PAD_LEN, S.PAD_WID);
        for (const p of L.pads) {
          const m = new THREE.Mesh(padGeo, padMat);
          m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(-p.dz, p.dx); m.rotation.x = -Math.PI / 2;
          m.position.set(p.x, 0.04, p.z); m.receiveShadow = false; scene.add(m);
        }
      }
      function buildCourse(L) {
        const ramp = new Uint8Array([70, 150, 255]), grad = new THREE.DataTexture(ramp, 3, 1, THREE.RedFormat);
        grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
        const toon = (color, map) => new THREE.MeshToonMaterial({ color, gradientMap: grad, map: map || null });
        const ink = new THREE.MeshBasicMaterial({ color: 0x0b0d1a, side: THREE.BackSide });
        const neon = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.4), toneMapped: false });
        const outline = (geo, m, k = 0.06) => {             // inverted hull a little bigger than the mesh
          const o = new THREE.Mesh(geo, ink); geo.computeBoundingBox();
          const sz = geo.boundingBox.getSize(new THREE.Vector3());
          o.scale.set(1 + k * 2 / Math.max(sz.x, .1), 1 + k * 2 / Math.max(sz.y, .1), 1 + k * 2 / Math.max(sz.z, .1)); m.add(o);
        };
        const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
          const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
        // blocks: dark navy body, neon band on top, light stripes down the corners (pillars)
        const bodyTex = tex(64, 256, (g, w, h) => { g.fillStyle = '#2a3158'; g.fillRect(0, 0, w, h); g.fillStyle = '#353e70';
          for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 14); });
        const blockMat = toon(0xffffff, bodyTex), trims = [neon(0x22e3ff), neon(0xff3bd4)];
        L.blocks.forEach((o, k) => {
          const geo = new THREE.BoxGeometry(o.hl * 2, o.h, o.hw * 2);
          const m = new THREE.Mesh(geo, blockMat); m.position.set(o.x, o.h / 2, o.z); m.rotation.y = -o.a;
          m.castShadow = m.receiveShadow = true; outline(geo, m);
          const band = new THREE.Mesh(new THREE.BoxGeometry(o.hl * 2 + .12, .35, o.hw * 2 + .12), trims[k % 2]);
          band.position.y = o.h / 2 - .45; m.add(band);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(o.hl * 2 + .14, .2, o.hw * 2 + .14), trims[k % 2]);
          foot.position.y = -o.h / 2 + .25; m.add(foot);
          scene.add(m);
        });
        function drawChev(g, w, h, col) {                      // arrows pointing up the slope (+u)
          g.fillStyle = col;
          for (let x = 40; x < w - 60; x += 150) {
            g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 46, 34); g.lineTo(x + 110, h / 2); g.lineTo(x + 46, h - 34);
            g.lineTo(x, h - 34); g.lineTo(x + 64, h / 2); g.closePath(); g.fill();
          }
        }
        // Ramps: a huge pair in the middle, a small pair in each corner and one in front of each warp gate.
        // Each is a solid wedge of packed snow: groomed corduroy up the slope with faint ice-blue arrows that
        // stream toward the lip, soft rounded snow edges, snow drifts along its foot (it sits in the snow, no gap),
        // a glassy blue ice face under the lip with icicles, and a glowing ice edge along the lip so you can see
        // where the jump is. All of them are merged into one mesh per material (4 or 5 draw calls), so it is cheap
        // on low graphics too.
        const snowDeckTex = tex(512, 256, K.deck || ((g, w, h) => {        // u: up the slope, v: across
          g.fillStyle = '#edf2f9'; g.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 8) { g.fillStyle = (y / 8) % 2 ? 'rgba(160,184,222,.20)' : 'rgba(255,255,255,.45)'; g.fillRect(0, y, w, 4); }   // corduroy
          for (let i = 0; i < 3000; i++) { g.fillStyle = Math.random() < .55 ? 'rgba(255,255,255,.6)' : 'rgba(170,192,228,.28)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
          g.fillStyle = 'rgba(140,182,232,.38)'; g.fillRect(0, 6, w, 7); g.fillRect(0, h - 13, w, 7);     // packed edges
        }));
        const snowGlowTex = tex(512, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); drawChev(g, w, h, '#fff'); });
        const snowSideTex = tex(256, 256, K.side || ((g, w, h) => {        // a cut through packed snow: soft blue layers
          g.fillStyle = '#e6eef8'; g.fillRect(0, 0, w, h);
          for (let y = 10; y < h; y += 34 + Math.random() * 30) {               // soft wavy layers in the snow
            g.strokeStyle = `rgba(150,180,222,${0.08 + Math.random() * 0.08})`; g.lineWidth = 3 + Math.random() * 5; g.beginPath();
            for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 40 + y) * 4);
            g.stroke();
          }
          for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < .6 ? 'rgba(255,255,255,.55)' : 'rgba(160,186,226,.25)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        }));
        snowSideTex.wrapS = snowSideTex.wrapT = THREE.RepeatWrapping;
        const iceFaceTex = tex(256, 256, K.face || ((g, w, h) => {         // glassy blue ice, lighter at the top, white cracks
          const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e4f7ff'); gr.addColorStop(.45, '#9ed6f6'); gr.addColorStop(1, '#4f9ed8');
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2;
          for (let q = 0; q < 9; q++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - .5) * 50; y += (Math.random() - .5) * 50; g.lineTo(x, y); } g.stroke(); }
          g.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 0; x < w; x += 22) g.fillRect(x + Math.random() * 8, 0, 3, h);   // streaks
        }));
        iceFaceTex.wrapS = iceFaceTex.wrapT = THREE.RepeatWrapping;
        const glowOf = f => { if (!f) return null; const t = tex(256, 256, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1 }; };
        const snowSide = new THREE.MeshStandardMaterial({ map: snowSideTex, roughness: .95, metalness: 0, ...K.sideMat, ...glowOf(K.sideGlow) }), drift = K.drift ? new THREE.MeshStandardMaterial({ roughness: .95, ...(K.driftTex ? { map: (t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(tex(256, 256, K.driftTex)) } : {}), ...K.drift }) : snowSide;
        const rampIce = new THREE.MeshStandardMaterial({ map: iceFaceTex, roughness: .12, metalness: .18, emissive: 0x0b3a5a, emissiveIntensity: .75, ...K.faceMat, ...(K.faceShines ? { emissive: 0xffffff, emissiveMap: iceFaceTex, emissiveIntensity: K.faceShines } : {}) });
        const iceEdge = neon(K.edge || 0x8fe8ff);
        for (const t of [snowDeckTex, snowGlowTex]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        const deckMat = new THREE.MeshStandardMaterial({ map: snowDeckTex, emissiveMap: snowGlowTex, emissive: K.arrow || 0x4ab8ff, emissiveIntensity: .42, roughness: .9, metalness: 0, ...K.deckMat });
        deckMat.userData.glow = K.arrowGlow || 0.42; rampDecks.push(deckMat);      // its arrows stream up the deck (animateRamps)
        // a quad (p1..p4 in order round its edge) as two triangles facing `out`, with uvs
        function quad(pos, uv, p, t, out) {
          const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2];
          const bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1], bz = p[2][2] - p[0][2];
          const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0;
          const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
          for (const i of order) { pos.push(...p[i]); uv.push(...t[i]); }
        }
        function geoOf(pos, uv) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
          g.computeVertexNormals(); return g;
        }
        // one ramp of size P, built along +X: low end at x=-a, lip (height hgt) at x=+a, width along Z
        function buildRamp(P) {
          const a = P.LEN / 2, b = P.WID / 2, hgt = P.H, k = Math.max(1, P.H / 3);    // k: detail scale for the big one
          const th = Math.atan2(hgt, P.LEN), S = Math.hypot(P.LEN, hgt);
          const bi = b - Math.min(0.7, 0.08 * hgt);                 // the top edge sits a little in: the sides lean out like a snow bank
          const sets = Math.max(1, Math.round(S / 12));             // arrow sets along the deck
          const g = new THREE.Group();
          // the deck
          { const pos = [], uv = [];
            quad(pos, uv, [[-a, 0, -bi], [a, hgt, -bi], [a, hgt, bi], [-a, 0, bi]], [[0, 0], [sets, 0], [sets, 1], [0, 1]], [-Math.sin(th), Math.cos(th), 0]);
            g.add(new THREE.Mesh(geoOf(pos, uv), deckMat)); }
          // the two sides (packed snow layers) and the ice face under the lip
          { const pos = [], uv = [];
            for (const sz of [-1, 1]) quad(pos, uv, [[-a, 0, sz * b], [a, 0, sz * b], [a, hgt, sz * bi], [-a, 0, sz * bi]], [[-a / 6, 0], [a / 6, 0], [a / 6, hgt / 6], [-a / 6, 0]], [0, 0, sz]);
            g.add(new THREE.Mesh(geoOf(pos, uv), snowSide)); }
          { const pos = [], uv = [], r = Math.max(1, Math.round(b / 4));
            quad(pos, uv, [[a, 0, -b], [a, 0, b], [a, hgt, bi], [a, hgt, -bi]], [[0, 0], [r, 0], [r, hgt / 5], [0, hgt / 5]], [1, 0, 0]);
            g.add(new THREE.Mesh(geoOf(pos, uv), rampIce)); }
          // soft rounded snow along both deck edges
          const rc = 0.22 + 0.1 * k;
          for (const sz of [-1, 1]) {
            const c = new THREE.Mesh(new THREE.CylinderGeometry(rc, rc * 1.2, S, 10).rotateZ(Math.PI / 2), drift);
            c.position.set(0, hgt / 2 + rc * 0.25, sz * bi); c.rotation.z = th; g.add(c);
          }
          // snow drifts along the foot of each side and the lip face: the ramp sits in the snow with no gap
          const rd = 0.45 + 0.25 * k, half = (r, len) => new THREE.CylinderGeometry(r, r, len, 12, 1, false, 0, Math.PI);
          for (const sz of [-1, 1]) {
            const d = new THREE.Mesh(half(rd, P.LEN * 0.92).rotateZ(Math.PI / 2), drift);
            d.scale.set(1, 0.55, 1); d.position.set(0.04 * P.LEN, 0, sz * (b - rd * 0.15)); g.add(d);
          }
          { const d = new THREE.Mesh(half(rd * 1.1, P.WID + 0.4).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), drift);
            d.scale.set(1, 0.6, 1); d.position.set(a + rd * 0.1, 0, 0); g.add(d); }
          // the lip: a glowing edge of ice, icicles hanging under it
          const re = 0.16 + 0.07 * k;
          { const e = new THREE.Mesh(new THREE.CylinderGeometry(re, re, bi * 2 + 0.3, 10).rotateX(Math.PI / 2), iceEdge); e.position.set(a - re * 0.4, hgt + re * 0.2, 0); g.add(e); }
          const step = 0.55 + 0.25 * k;
          if (K.hang !== false) for (let z = -bi + step / 2; z < bi; z += step + Math.random() * step * 0.6) {
            const len = Math.min(hgt * 0.45, (0.35 + Math.random() * 1.1) * k * 0.8), r = 0.05 + 0.05 * k * (0.6 + Math.random() * 0.6);
            const ic = new THREE.Mesh(new THREE.ConeGeometry(r, len, 5).rotateX(Math.PI), rampIce);
            ic.position.set(a + r * 0.6, hgt - len / 2 - re * 0.3, z); g.add(ic);
          }
          return g;
        }
        // merge a group's meshes into one geometry per material (world transforms baked in)
        function mergeByMaterial(group) {
          group.updateMatrixWorld(true);
          const buckets = new Map();
          group.traverse(o => {
            if (!o.isMesh) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
            const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : [{ start: 0, count: geo.attributes.position.count, materialIndex: 0 }];
            for (const gr of groups) {
              const m = mats[gr.materialIndex]; if (!m) continue;
              if (!buckets.has(m)) buckets.set(m, []);
              buckets.get(m).push({ geo, start: gr.start, count: Math.min(gr.count, geo.attributes.position.count - gr.start) });
            }
          });
          const out = [];
          for (const [mat, list] of buckets) {
            let n = 0; for (const it of list) n += it.count;
            const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
            let v = 0;
            for (const it of list) {
              const P = it.geo.attributes.position, N = it.geo.attributes.normal, U = it.geo.attributes.uv;
              for (let i = it.start; i < it.start + it.count; i++, v++) {
                pos[v * 3] = P.getX(i); pos[v * 3 + 1] = P.getY(i); pos[v * 3 + 2] = P.getZ(i);
                if (N) { nor[v * 3] = N.getX(i); nor[v * 3 + 1] = N.getY(i); nor[v * 3 + 2] = N.getZ(i); }
                if (U) { uv[v * 2] = U.getX(i); uv[v * 2 + 1] = U.getY(i); }
              }
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
            geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
            geo.computeBoundingSphere();
            out.push({ geo, mat });
          }
          return out;
        }
        const bySize = new Map();                                  // ramp size -> its wedges
        for (const r of L.ramps) for (const e of Sim.wedges(r)) { if (!bySize.has(e.p)) bySize.set(e.p, []); bySize.get(e.p).push(e); }
        // everything is put in its place and merged: one thing to draw per material (on High the big pair by itself: only that casts a shadow)
        const parts = { big: new THREE.Group(), rest: new THREE.Group() };
        for (const [P, list] of bySize) for (const e of list) { const g = buildRamp(P); g.position.set(e.x, 0.01, e.z); g.rotation.y = -Math.atan2(e.uz, e.ux); parts[!LOW && P.H > 5 ? 'big' : 'rest'].add(g); }
        for (const k in parts) for (const { geo, mat } of mergeByMaterial(parts[k])) { const m = new THREE.Mesh(geo, mat); m.castShadow = k === 'big'; m.receiveShadow = true; if (m.castShadow) m.customDepthMaterial = DEPTH; m.matrixAutoUpdate = false; scene.add(m); }
        buildStructs(L, toon, neon, outline, tex, mergeByMaterial);
      }
      buildCourse(layout);
      return { update(time) { animateRamps(time); animateStructs(time); } };
    },
  };
})();
