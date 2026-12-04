// =====================================================================
// Neon Rush map themes. Only the chosen theme is built, so a race never
// pays for scenery it does not show.
//   NRMaps.build(THREE, scene, renderer, { map, HALF, GAME_NAME })
//   -> { sky, sun, sunDir, update(dt, timeSec, camera) }
// Performance rules used everywhere here:
//   - repeated things (trees, cacti, rocks, houses, mesas) are InstancedMesh = 1 draw call each
//   - scenery never casts shadows; only bikes do (one shadow map that follows the camera)
//   - snow / sand drift / sky animation run on the GPU (shader uniforms), no per-frame CPU loops
// The arena itself (size, walls, rules) is identical on every map: only the look changes.
// =====================================================================
(function () {
  'use strict';
  const NRMaps = (window.NRMaps = {});

  NRMaps.build = function (THREE, scene, renderer, opt) {
    const HALF = opt.HALF, GAME_NAME = opt.GAME_NAME || '';
    const theme = THEMES[opt.map] ? opt.map : 'stadium';
    const rand = (a, b) => a + Math.random() * (b - a);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const UP = new THREE.Vector3(0, 1, 0);
    const updaters = [];

    function canvasTex(w, h, draw, srgb = true) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    }
    // outside the arena + a margin (for scattering scenery)
    const outside = (x, z, m = 22) => !(Math.abs(x) < HALF + m && Math.abs(z) < HALF + m);

    // ---------------------------------------------------------------- sky
    function skyMaterial(c) {
      return new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          top: { value: new THREE.Color(c.top) }, mid: { value: new THREE.Color(c.mid) }, low: { value: new THREE.Color(c.low) },
          sunDir: { value: c.sunDir }, sunCol: { value: new THREE.Color(c.sunCol || 0xfff2d9) },
          sunSize: { value: c.sunSize || 900 }, glow: { value: c.glow ?? 0.18 },
          stars: { value: c.stars || 0 }, aurora: { value: c.aurora || 0 }, time: { value: 0 },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top, mid, low, sunDir, sunCol; uniform float sunSize, glow, stars, aurora, time; varying vec3 vDir;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){
            vec3 d = normalize(vDir); float h = d.y;
            vec3 c = mix(low, mid, smoothstep(-0.02, 0.18, h));
            c = mix(c, top, smoothstep(0.18, 0.85, h));
            float s = max(dot(d, sunDir), 0.0);
            c += sunCol * (pow(s, sunSize) * 4.0 + pow(s, 12.0) * glow);
            if (stars > 0.0) {
              vec2 uv = vec2(atan(d.z, d.x) * 90.0, h * 180.0); vec2 id = floor(uv); float r = hash(id);
              float st = step(0.982, r) * smoothstep(0.32, 0.0, length(fract(uv) - 0.5)) * smoothstep(0.02, 0.25, h);
              c += vec3(0.9, 0.95, 1.0) * st * stars * (0.65 + 0.35 * sin(time * 2.0 + r * 60.0));
            }
            if (aurora > 0.0) {
              float a = atan(d.z, d.x);
              float wave = sin(a * 5.0 + time * 0.12 + sin(a * 11.0 - time * 0.2) * 0.6);
              float curtain = pow(max(0.0, 1.0 - abs(wave * 0.18 - (h - 0.33))  * 7.0), 2.0);
              float rays = 0.6 + 0.4 * sin(a * 140.0 + time * 0.8);
              vec3 ac = mix(vec3(0.15, 1.0, 0.55), vec3(0.65, 0.3, 1.0), smoothstep(0.28, 0.55, h));
              c += ac * curtain * rays * aurora * smoothstep(0.08, 0.2, h);
            }
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      });
    }

    // ---------------------------------------------------------------- shared arena (identical size everywhere)
    function arena(c) {
      // floor tiles
      const TILE = 6;
      const floorTex = canvasTex(1024, 1024, (g, w, h) => {
        const n = 4, sz = w / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const v = Math.round(rand(-10, 10));
          g.fillStyle = `rgb(${c.tile[0] + v},${c.tile[1] + v},${c.tile[2] + v})`;
          g.fillRect(i * sz, j * sz, sz, sz);
          const gr = g.createLinearGradient(i * sz, j * sz, i * sz + sz, j * sz + sz);
          gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,.06)');
          g.fillStyle = gr; g.fillRect(i * sz, j * sz, sz, sz);
          if (c.cracks) {                                    // ice cracks / sand grain
            g.strokeStyle = c.cracks; g.lineWidth = 1.5;
            for (let k = 0; k < 3; k++) {
              let x = i * sz + rand(0, sz), y = j * sz + rand(0, sz);
              g.beginPath(); g.moveTo(x, y);
              for (let m = 0; m < 4; m++) { x += rand(-40, 40); y += rand(-40, 40); g.lineTo(x, y); }
              g.stroke();
            }
          }
        }
        g.strokeStyle = c.grout; g.lineWidth = 5;
        for (let i = 0; i <= n; i++) {
          g.beginPath(); g.moveTo(i * sz, 0); g.lineTo(i * sz, h); g.stroke();
          g.beginPath(); g.moveTo(0, i * sz); g.lineTo(w, i * sz); g.stroke();
        }
        g.strokeStyle = c.inlay; g.lineWidth = 3;
        g.beginPath(); g.moveTo(sz * 2, 0); g.lineTo(sz * 2, h); g.stroke();
      });
      floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
      floorTex.repeat.set((HALF * 2) / (TILE * 4), (HALF * 2) / (TILE * 4));
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: c.rough, metalness: c.metal, envMapIntensity: c.env ?? 1.1 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

      const ring = new THREE.Mesh(new THREE.RingGeometry(14, 15.2, 96), new THREE.MeshBasicMaterial({ color: c.accent, transparent: true, opacity: .55 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
      const stripMat = new THREE.MeshBasicMaterial({ color: c.accent, toneMapped: false });
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 0.6), stripMat);
        m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
        const off = HALF - 1.2;
        if (i < 2) m.position.z = i ? off : -off; else { m.rotation.z = Math.PI / 2; m.position.x = i === 2 ? off : -off; }
        scene.add(m);
      }

      // barrier walls with our banner
      const bannerTex = canvasTex(512, 96, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c.banner[0]); gr.addColorStop(1, c.banner[1]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,.95)';
        for (const x of [60, w - 60]) {
          g.beginPath(); g.moveTo(x - 26, 22); g.lineTo(x, 72); g.lineTo(x + 26, 22); g.lineTo(x + 12, 22); g.lineTo(x, 48); g.lineTo(x - 12, 22); g.closePath(); g.fill();
        }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        let size = 44;
        do { g.font = `900 ${size}px Segoe UI, sans-serif`; size -= 2; } while (g.measureText(GAME_NAME.toUpperCase()).width > w - 150 && size > 14);
        g.fillText(GAME_NAME.toUpperCase(), w / 2, h / 2 + 2);
      });
      const wallMat = new THREE.MeshStandardMaterial({ color: c.wall, roughness: .5, metalness: .2 });
      const capMat = new THREE.MeshStandardMaterial({ color: c.cap, roughness: .35, metalness: .3 });
      const bannerMat = c.night ? new THREE.MeshBasicMaterial({ map: bannerTex, toneMapped: false, color: 0xbbbbbb })
                                : new THREE.MeshStandardMaterial({ map: bannerTex, roughness: .4 });
      const W = HALF * 2 + 1.6;
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        const wall = new THREE.Mesh(new THREE.BoxGeometry(W, 1.3, 0.8), wallMat); wall.position.y = 0.65;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(W, 0.18, 1.0), capMat); cap.position.y = 1.36;
        wall.receiveShadow = true; g.add(wall, cap);
        const banners = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 1.0), bannerMat, 18);
        for (let k = 0; k < 18; k++) { m4.makeTranslation(-HALF + 7 + k * (HALF * 2 - 14) / 17, 0.68, 0.41); banners.setMatrixAt(k, m4); }
        g.add(banners);
        const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][i];
        g.position.set(dir[0] * (HALF + 0.4), 0, dir[1] * (HALF + 0.4));
        g.rotation.y = Math.atan2(-dir[0], -dir[1]);
        scene.add(g);
      }

      // light towers (8)
      const poleMat = new THREE.MeshStandardMaterial({ color: c.pole, roughness: .4, metalness: .6 });
      const lampTex = canvasTex(128, 64, (g, w, h) => {
        g.fillStyle = '#39414f'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = c.lamp || '#fffbe8'; g.fillRect(8 + i * 30, 8 + j * 28, 22, 20); }
      });
      const lampMat = new THREE.MeshBasicMaterial({ map: lampTex, toneMapped: false });
      const spots = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      const glowTex = c.night ? canvasTex(128, 128, g => {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }) : null;
      for (const [sx, sz] of spots) {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 34, 10), poleMat); pole.position.y = 17;
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(7, 3.4, 0.6), lampMat); lamp.position.set(0, 35, 0); lamp.rotation.x = -0.25;
        const back = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.8, 0.4), poleMat); back.position.set(0, 35, -0.45); back.rotation.x = -0.25;
        g.add(pole, lamp, back);
        if (glowTex) {                                       // night: lamp halo
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2cc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 }));
          halo.position.set(0, 35, 0.6); halo.scale.set(26, 18, 1); g.add(halo);
        }
        g.position.set(sx * (HALF + 9), 0, sz * (HALF + 9));
        g.lookAt(0, 0, 0);
        scene.add(g);
        if (glowTex) {                                       // fake pool of light on the floor (no real light = no cost)
          const pool = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x6f86b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          pool.rotation.x = -Math.PI / 2; pool.position.set(sx * (HALF - 18), 0.03, sz * (HALF - 18)); scene.add(pool);
        }
      }
      // entrance gate
      const gateMat = new THREE.MeshStandardMaterial({ color: c.gate, roughness: .35, metalness: .4 });
      const gate = new THREE.Group();
      for (const x of [-14, 14]) { const pp = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3), gateMat); pp.position.set(x, 6, 0); gate.add(pp); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(32, 3.2, 3.2), gateMat); beam.position.y = 12.5; gate.add(beam);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.6), new THREE.MeshBasicMaterial({ map: bannerTex, toneMapped: false }));
      sign.position.set(0, 12.5, 1.62); gate.add(sign);
      gate.position.set(0, 0, -HALF - 6); scene.add(gate);
      // ground + apron
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: c.ground }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);
      const apron = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 40, HALF * 2 + 40), new THREE.MeshLambertMaterial({ color: c.apron }));
      apron.rotation.x = -Math.PI / 2; apron.position.y = -0.03; scene.add(apron);
    }

    // ---------------------------------------------------------------- shared scenery helpers
    function setupSkyAndLights(c) {
      const sunDir = new THREE.Vector3(...c.sunDir).normalize();
      const skyCfg = Object.assign({}, c.sky, { sunDir });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMaterial(skyCfg));
      sky.renderOrder = -1; scene.add(sky);
      // environment reflections from this sky
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial(skyCfg)));
      const g = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: c.envGround }));
      g.rotation.x = -Math.PI / 2; g.position.y = -2; envScene.add(g);
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(envScene, 0.02, 0.1, 200).texture;
      pmrem.dispose();
      scene.fog = new THREE.Fog(c.fog[0], c.fog[1], c.fog[2]);
      renderer.toneMappingExposure = c.exposure ?? 1.05;
      scene.add(new THREE.HemisphereLight(c.hemi[0], c.hemi[1], c.hemi[2]));
      const sun = new THREE.DirectionalLight(c.sunLight[0], c.sunLight[1]);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 220 });
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
      scene.add(sun, sun.target);
      if (c.sky.stars || c.sky.aurora) updaters.push((dt, t) => { sky.material.uniforms.time.value = t; });
      return { sky, sun, sunDir };
    }
    function hills(n, rMin, rMax, colors, flatY = [.28, .5]) {
      const geo = new THREE.IcosahedronGeometry(1, 2);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-.1, .1), r = rand(rMin, rMax);
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colors[i % colors.length], flatShading: true }));
        const k = rand(140, 280);
        m.scale.set(k * rand(1.2, 2), k * rand(flatY[0], flatY[1]), k);
        m.position.set(Math.cos(a) * r, -k * .08, Math.sin(a) * r);
        scene.add(m);
      }
    }
    // instanced pine trees; snow = white caps
    function pines(count, avoid, cols, snow) {
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 6).translate(0, 1.5, 0), new THREE.MeshLambertMaterial({ color: 0x7a5232 }), count);
      const low = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 6.5, 8).translate(0, 5, 0), new THREE.MeshLambertMaterial({ color: cols[0], flatShading: true }), count);
      const high = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 5, 8).translate(0, 8.5, 0), new THREE.MeshLambertMaterial({ color: cols[1], flatShading: true }), count);
      const caps = snow ? [
        new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 2.4, 8).translate(0, 7.3, 0), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true }), count),
        new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 2.2, 8).translate(0, 10.0, 0), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true }), count),
      ] : [];
      for (let i = 0; i < count; i++) {
        let x, z;
        do { x = rand(-520, 520); z = rand(-520, 520); } while (!outside(x, z) || (avoid && avoid(x, z)));
        const k = rand(0.8, 1.7);
        q.setFromAxisAngle(UP, rand(0, 6.28));
        m4.compose(p.set(x, 0, z), q, s.set(k, k * rand(.9, 1.25), k));
        for (const im of [trunk, low, high, ...caps]) im.setMatrixAt(i, m4);
      }
      scene.add(trunk, low, high, ...caps);
    }
    function clouds(n, color, opacity, yMin, yMax) {
      const tex = canvasTex(256, 128, (g) => {
        for (let i = 0; i < 14; i++) {
          const x = rand(50, 206), y = rand(50, 88), r = rand(22, 46);
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        }
      });
      const mat = new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, color, opacity, transparent: true });
      for (let i = 0; i < n; i++) {
        const c = new THREE.Sprite(mat);
        const a = rand(0, 6.28), r = rand(700, 1600);
        c.position.set(Math.cos(a) * r, rand(yMin, yMax), Math.sin(a) * r);
        const k = rand(220, 420); c.scale.set(k, k * .45, 1);
        scene.add(c);
      }
    }
    // GPU particles that wrap around the camera (snow, blowing sand). Zero CPU work per frame.
    function driftParticles(o) {
      if (opt.low) return;                       // low graphics: no snow / blowing sand
      const N = o.count, pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = rand(0, o.box[0]); pos[i * 3 + 1] = rand(0, o.box[1]); pos[i * 3 + 2] = rand(0, o.box[2]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { time: { value: 0 }, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...o.box) },
                    vel: { value: new THREE.Vector3(...o.vel) }, size: { value: o.size }, color: { value: new THREE.Color(o.color) }, opacity: { value: o.opacity } },
        vertexShader: `uniform float time, size; uniform vec3 center, box, vel;
          void main(){
            vec3 p0 = position + vel * time + vec3(sin(time * 0.7 + position.y) * 1.2, 0.0, cos(time * 0.5 + position.x) * 1.2);
            vec3 p = mod(p0 - center + box * 0.5, box) - box * 0.5 + center;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = size * (300.0 / max(1.0, -mv.z));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 color; uniform float opacity;
          void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(color, opacity * (1.0 - d * 2.0)); }`,
      });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
      updaters.push((dt, t, cam) => {
        mat.uniforms.time.value = t;
        mat.uniforms.center.value.set(cam.position.x, o.groundLevel ? o.box[1] / 2 : cam.position.y, cam.position.z);
      });
    }

    // ================================================================ themes
    const built = ({ stadium, canyon, harbor })[theme]();
    function update(dt, t, cam) { for (const u of updaters) u(dt, t, cam); }
    return Object.assign(built, { update, theme });

    // ---------------------------------------------------------------- helpers bound to this build
    function blimpObj() {
      const blimp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshStandardMaterial({ color: 0xd7dde6, metalness: .5, roughness: .35 }));
      body.scale.set(26, 7, 7); blimp.add(body);
      const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.01, 24, 12, 0, Math.PI * 2, Math.PI * .45, Math.PI * .1), new THREE.MeshBasicMaterial({ color: 0x2a66d9 }));
      stripe.scale.set(26, 7, 7); blimp.add(stripe);
      const finMat = new THREE.MeshStandardMaterial({ color: 0x2a66d9 });
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 5), finMat);
        f.position.set(-22, 0, 0); f.rotation.x = i * Math.PI / 2; f.translateZ(4); blimp.add(f);
      }
      const gondola = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 2.4), finMat); gondola.position.y = -7.4; blimp.add(gondola);
      scene.add(blimp);
      updaters.push((dt, t) => {
        blimp.position.set(Math.cos(t * 0.03) * 380, 95, Math.sin(t * 0.03) * 380 - 200);
        blimp.rotation.y = -t * 0.03 - Math.PI / 2;
      });
    }

    // ---------------------------------------------------------------- theme table (function declarations are hoisted)
    function stadium() {
      const L = setupSkyAndLights({
        sunDir: [-0.45, 0.62, -0.64],
        sky: { top: 0x2a78dc, mid: 0x8ec6f6, low: 0xe4f2ff },
        envGround: 0x6f8f62, fog: [0xbfdcf5, 350, 1500], hemi: [0xcfe8ff, 0x5c7a4c, 0.9], sunLight: [0xfff1dc, 2.4],
      });
      arena({ tile: [132, 138, 150], grout: '#5d6676', inlay: 'rgba(80,170,255,.55)', rough: 0.28, metal: 0.18, accent: 0x42a8ff,
              banner: ['#2a66d9', '#173f99'], wall: 0x9aa6b8, cap: 0x2f5fbf, pole: 0xc8ced8, gate: 0xdfe5ee, ground: 0x6fb24f, apron: 0xb9c2cc });
      const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x3b8ad6, roughness: .08, metalness: .4 }));
      lake.rotation.x = -Math.PI / 2; lake.scale.set(320, 120, 1); lake.position.set(60, -0.02, -520); scene.add(lake);
      hills(26, 750, 1300, [0x5aa443, 0x4f963d, 0x66b34c, 0x7cbc5a]);
      pines(420, (x, z) => ((x - 60) ** 2 / 340 ** 2 + (z + 520) ** 2 / 140 ** 2) < 1, [0x2f7d3a, 0x3a9447], false);
      const BCOUNT = 70;
      const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .3, metalness: .5 }), BCOUNT);
      for (let i = 0; i < BCOUNT; i++) {
        const x = rand(-260, 320), z = rand(-980, -760), w = rand(18, 40), h = Math.abs(x - 40) < 80 ? rand(80, 240) : rand(30, 110);
        m4.compose(p.set(x, 0, z), q.identity(), s.set(w, h, w));
        city.setMatrixAt(i, m4); city.setColorAt(i, col.setHSL(rand(.55, .62), rand(.15, .45), rand(.55, .8)));
      }
      scene.add(city);
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(1, 6, 320, 8).translate(0, 160, 0), new THREE.MeshStandardMaterial({ color: 0xdfe7f2, metalness: .6, roughness: .3 }));
      needle.position.set(40, 0, -860); scene.add(needle);
      clouds(26, 0xffffff, 1, 160, 380);
      blimpObj();
      return L;
    }

    function canyon() {
      const L = setupSkyAndLights({
        sunDir: [-0.62, 0.16, -0.77],
        sky: { top: 0x27306e, mid: 0xd9714f, low: 0xffc988, sunCol: 0xffd9a0, sunSize: 380, glow: 0.55 },
        envGround: 0xb57447, fog: [0xe7a171, 320, 1500], hemi: [0xffd6b0, 0x8a5636, 0.95], sunLight: [0xffb47a, 2.3], exposure: 1.0,
      });
      arena({ tile: [196, 160, 118], grout: '#8a6440', inlay: 'rgba(255,140,60,.55)', cracks: 'rgba(120,80,40,.18)', rough: 0.45, metal: 0.08, env: 0.8,
              accent: 0xff8a3d, banner: ['#d9622a', '#9c3a14'], wall: 0xb88d68, cap: 0x8c3f1c, pole: 0xb7a28c, gate: 0xd8b48c, ground: 0xd6a066, apron: 0xc7a37a });
      // mesas: flat-topped rock towers (2 instanced draw calls)
      const MN = 34;
      const mesa = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.82, 1, 1, 7).translate(0, .5, 0), new THREE.MeshLambertMaterial({ flatShading: true }), MN);
      const capM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.86, 0.84, 1, 7).translate(0, .5, 0), new THREE.MeshLambertMaterial({ flatShading: true }), MN);
      for (let i = 0; i < MN; i++) {
        const a = rand(0, 6.28), r = rand(420, 1150), w = rand(30, 90), h = rand(40, 150);
        q.setFromAxisAngle(UP, rand(0, 6.28));
        m4.compose(p.set(Math.cos(a) * r, -2, Math.sin(a) * r), q, s.set(w, h, w * rand(.6, 1.4)));
        mesa.setMatrixAt(i, m4); mesa.setColorAt(i, col.setHSL(rand(.02, .06), rand(.5, .65), rand(.38, .5)));
        m4.compose(p.set(Math.cos(a) * r, h - 2, Math.sin(a) * r), q, s.set(w * .83, h * .08, w * rand(.6, 1.4) * .83));
        capM.setMatrixAt(i, m4); capM.setColorAt(i, col.setHSL(rand(.06, .09), .55, rand(.55, .62)));
      }
      scene.add(mesa, capM);
      hills(24, 1300, 1800, [0xa8492a, 0x9a3f24, 0xb85a32, 0x8d3a22], [.35, .7]);
      // cacti (5 instanced meshes for all of them)
      const CN = 260;
      const cMat = new THREE.MeshLambertMaterial({ color: 0x4f8a3a, flatShading: true });
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.48, 5, 8).translate(0, 2.5, 0), cMat, CN);
      const armA = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.3, 2.2, 8).translate(1.15, 3.6, 0), cMat, CN);
      const armAh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.28, 1.0, 8).rotateZ(Math.PI / 2).translate(0.65, 2.6, 0), cMat, CN);
      const armB = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.28, 1.8, 8).translate(-1.05, 3.0, 0), cMat, CN);
      const armBh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 8).rotateZ(Math.PI / 2).translate(-0.6, 2.2, 0), cMat, CN);
      for (let i = 0; i < CN; i++) {
        let x, z; do { x = rand(-560, 560); z = rand(-560, 560); } while (!outside(x, z, 26));
        const k = rand(0.8, 1.6);
        q.setFromAxisAngle(UP, rand(0, 6.28));
        m4.compose(p.set(x, 0, z), q, s.set(k, k * rand(.85, 1.3), k));
        for (const im of [trunk, armA, armAh, armB, armBh]) im.setMatrixAt(i, m4);
      }
      scene.add(trunk, armA, armAh, armB, armBh);
      // boulders
      const RN = 160;
      const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), RN);
      for (let i = 0; i < RN; i++) {
        let x, z; do { x = rand(-600, 600); z = rand(-600, 600); } while (!outside(x, z, 24));
        const k = rand(1, 6);
        q.setFromEuler(new THREE.Euler(rand(0, 3), rand(0, 3), rand(0, 3)));
        m4.compose(p.set(x, k * .3, z), q, s.set(k * rand(1, 1.6), k * rand(.6, 1), k));
        rocks.setMatrixAt(i, m4); rocks.setColorAt(i, col.setHSL(rand(.03, .07), .45, rand(.35, .5)));
      }
      scene.add(rocks);
      // wind turbines on the far ridge, blades turning
      const tMat = new THREE.MeshLambertMaterial({ color: 0xf2ece4 });
      const rotors = [];
      for (let i = 0; i < 7; i++) {
        const a = -0.9 + i * 0.32 + rand(-.05, .05), r = rand(620, 760);
        const g = new THREE.Group();
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 70, 8).translate(0, 35, 0), tMat);
        const nac = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 3), tMat); nac.position.set(0, 71, 0);
        const rotor = new THREE.Group(); rotor.position.set(3.4, 71, 0);
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 26, 1.6).translate(0, 13, 0), tMat);
          blade.rotation.x = b * Math.PI * 2 / 3; rotor.add(blade);
        }
        g.add(tower, nac, rotor);
        g.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r);
        g.rotation.y = rand(-.4, .4) + Math.PI / 2;
        scene.add(g); rotors.push([rotor, rand(.6, 1.1)]);
      }
      updaters.push(dt => { for (const [r, sp] of rotors) r.rotation.x += dt * sp; });
      // hot-air balloons drifting overhead
      const stripeCols = [['#ff5a36', '#ffd23f'], ['#2fb6ff', '#ffffff'], ['#b25cff', '#ffcf5a'], ['#2fd158', '#ff8a3d'], ['#ff3b6b', '#3ad1ff']];
      const balloons = [];
      for (let i = 0; i < 5; i++) {
        const [c1, c2] = stripeCols[i];
        const tex = canvasTex(256, 64, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? c1 : c2; g.fillRect(k * w / 8, 0, w / 8, h); } });
        const g = new THREE.Group();
        const env = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), new THREE.MeshLambertMaterial({ map: tex }));
        env.scale.set(1, 1.18, 1);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 2.2, 6, 16).translate(0, -11.5, 0), new THREE.MeshLambertMaterial({ map: tex }));
        const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 3), new THREE.MeshLambertMaterial({ color: 0x7a5232 })); basket.position.y = -17;
        g.add(env, neck, basket); scene.add(g);
        balloons.push({ g, a: rand(0, 6.28), r: rand(180, 420), y: rand(70, 140), sp: rand(.01, .025), ph: rand(0, 6) });
      }
      updaters.push((dt, t) => {
        for (const b of balloons) b.g.position.set(Math.cos(b.a + t * b.sp) * b.r, b.y + Math.sin(t * 0.4 + b.ph) * 3, Math.sin(b.a + t * b.sp) * b.r - 80);
      });
      clouds(14, 0xffc8a0, 0.85, 120, 300);
      // blowing sand close to the ground (GPU)
      driftParticles({ count: 900, box: [160, 5, 160], vel: [6, 0, 2.5], size: 0.35, color: 0xf3cf9a, opacity: 0.55, groundLevel: true });
      return L;
    }

    function harbor() {
      const L = setupSkyAndLights({
        sunDir: [0.35, 0.45, -0.82],
        sky: { top: 0x040818, mid: 0x0d1c44, low: 0x2a4778, sunCol: 0xcfe0ff, sunSize: 2600, glow: 0.12, stars: 1, aurora: 0.9 },
        envGround: 0x8ea3c4, fog: [0x1b2c50, 260, 1300], hemi: [0x8aa4e0, 0x2a3550, 1.15], sunLight: [0xa9c0ff, 1.15], exposure: 1.1,
      });
      arena({ tile: [176, 204, 226], grout: '#6b88a8', inlay: 'rgba(120,230,255,.6)', cracks: 'rgba(255,255,255,.35)', rough: 0.1, metal: 0.15, env: 1.4,
              accent: 0x5ff0ff, banner: ['#1b5fb8', '#0c2f6b'], wall: 0xc8d4e4, cap: 0x2c4f8f, pole: 0xa9b6c8, gate: 0xdfe7f2,
              ground: 0xe6eef9, apron: 0xc9d6e6, night: true, lamp: '#fff4d6' });
      hills(26, 800, 1350, [0xdfe8f5, 0xcfdcee, 0xeaf1fa, 0xbfcde3]);
      // frozen sea to the north with ice floes
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(3200, 1400), new THREE.MeshStandardMaterial({ color: 0x5f82b0, roughness: .12, metalness: .3 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.02, -1000); scene.add(sea);
      const FN = 90;
      const floes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), new THREE.MeshLambertMaterial({ color: 0xeef5ff, flatShading: true }), FN);
      for (let i = 0; i < FN; i++) {
        q.setFromAxisAngle(UP, rand(0, 6.28));
        const k = rand(8, 30);
        m4.compose(p.set(rand(-900, 900), 0.3, rand(-1500, -340)), q, s.set(k, rand(.6, 1.6), k * rand(.5, 1)));
        floes.setMatrixAt(i, m4);
      }
      scene.add(floes);
      // snowy pine forest (south, east, west)
      pines(420, (x, z) => z < -300, [0x24553a, 0x2c6544], true);
      // harbour houses with lit windows (2 instanced draw calls)
      const winTex = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (Math.random() < .55) { g.fillStyle = Math.random() < .5 ? '#ffd28a' : '#ffe9b8'; g.fillRect(10 + i * 30, 12 + j * 28, 16, 14); }
      });
      const HN = 60;
      const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0),
        new THREE.MeshLambertMaterial({ color: 0x8090a8, emissive: 0xffffff, emissiveMap: winTex }), HN);
      const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.78, 0.5, 4).rotateY(Math.PI / 4).translate(0, 1.25, 0), new THREE.MeshLambertMaterial({ color: 0xf0f5ff, flatShading: true }), HN);
      for (let i = 0; i < HN; i++) {
        const x = rand(-420, 420), z = rand(-330, -230), w = rand(10, 18), h = rand(8, 16);
        q.setFromAxisAngle(UP, rand(-.2, .2));
        m4.compose(p.set(x, 0, z), q, s.set(w, h, w * rand(.8, 1.2)));
        houses.setMatrixAt(i, m4); houses.setColorAt(i, col.setHSL(rand(0, 1), .35, rand(.35, .5)));
        roofs.setMatrixAt(i, m4);
      }
      scene.add(houses, roofs);
      // harbour cranes with blinking red lights
      const craneMat = new THREE.MeshLambertMaterial({ color: 0xd9a33a });
      const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 40, 1.2), craneMat); leg.position.set(dx, 20, dz); g.add(leg); }
        const boom = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 3), craneMat); boom.position.set(14, 42, 0); g.add(boom);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), craneMat); cab.position.set(0, 38, 0); g.add(cab);
        const blink = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), blinkMat); blink.position.set(48, 44, 0); g.add(blink);
        g.position.set(-260 + i * 150, 0, -360); g.rotation.y = rand(-0.6, 0.6) + Math.PI / 2;
        scene.add(g);
      }
      updaters.push((dt, t) => { blinkMat.color.setScalar(0).setRGB(Math.sin(t * 3) > 0.2 ? 1 : 0.15, 0.05, 0.05); });
      // lighthouse with rotating beams
      const stripeTex = canvasTex(64, 256, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#e23b3b' : '#f6f6f6'; g.fillRect(0, k * h / 8, w, h / 8); } });
      const lh = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 6.5, 48, 16).translate(0, 24, 0), new THREE.MeshLambertMaterial({ map: stripeTex }));
      const room = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 5, 16).translate(0, 50.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false }));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 5, 16).translate(0, 55.5, 0), new THREE.MeshLambertMaterial({ color: 0x2a2f3a }));
      lh.add(tower, room, roof);
      const beams = new THREE.Group(); beams.position.y = 50.5;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      for (const r of [0, Math.PI]) {
        const b = new THREE.Mesh(new THREE.ConeGeometry(22, 300, 20, 1, true).translate(0, -150, 0).rotateX(-Math.PI / 2), beamMat);
        b.rotation.y = r; beams.add(b);
      }
      lh.add(beams); lh.position.set(320, 0, -440); scene.add(lh);
      updaters.push(dt => { beams.rotation.y += dt * 0.6; });
      clouds(10, 0x6c7fa8, 0.35, 220, 420);
      // falling snow around the camera (GPU)
      driftParticles({ count: 2200, box: [140, 60, 140], vel: [1.2, -4.5, 0.6], size: 0.42, color: 0xffffff, opacity: 0.85 });
      return L;
    }
  };

  // id -> builder (resolved inside build so builders can use its closure)
  const THEMES = { stadium: 1, canyon: 1, harbor: 1 };
})();
