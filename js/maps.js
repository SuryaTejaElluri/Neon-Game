// =====================================================================
// Turbo Trails map themes. Only the chosen theme is built, so a race never
// pays for scenery it does not show.
//   NRMaps.build(THREE, scene, renderer, { map, HALF, GAME_NAME, low })
//   -> { sky, sun, sunDir, update(dt, timeSec, camera) }
// Performance rules used everywhere here:
//   - repeated things (trees, cacti, rocks, houses, mesas) are InstancedMesh = 1 draw call each
//   - scenery never casts shadows; only bikes do (one shadow map that follows the camera)
//   - snow / sand drift / sky animation run on the GPU (shader uniforms), no per-frame CPU loops
// The arena itself (size, walls, rules) is identical on every map: only the look changes.
// Frozen Harbor is in this file. Every other map has a file of its own (js/map-sakura.js), drawn with js/map-kit.js:
//   NRMaps.themes[id] = c => {...}   its sky, ground and scenery; returns what c.setupSkyAndLights gave it
//   NRMaps.looks[id] = {...}         how its ramps, portals (js/course.js) and the dust behind the wheels look
// To add one: write that file, load it in index.html and game.html, list it in js/catalog.js, add assets/maps/<id>.jpg.
// =====================================================================
(function () {
  'use strict';
  const NRMaps = (window.NRMaps = { themes: {}, looks: { harbor: { dust: '#eaf4ff', spray: 'snow' } } });

  NRMaps.build = function (THREE, scene, renderer, opt) {
    const HALF = opt.HALF, GAME_NAME = opt.GAME_NAME || '';
    const theme = THEMES[opt.map] || NRMaps.themes[opt.map] ? opt.map : 'harbor';
    const rand = (a, b) => a + Math.random() * (b - a);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const UP = new THREE.Vector3(0, 1, 0);
    const updaters = [];
    const weather = [];                         // snow / sand particle layers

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
    // even, fresh snow everywhere: fine grain and tiny sparkles only (no patches), tiled small so it never
    // shows a pattern. One 512px texture, nothing per frame.
    function snowTex() {
      return canvasTex(512, 512, (g, w, h) => {
        g.fillStyle = '#e4ebf4'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 14000; i++) {                      // fine grain: tiny specks a hair lighter / bluer
          const v = Math.random() < .5 ? [255, 255, 255] : [196, 210, 232];
          g.fillStyle = `rgba(${v[0]},${v[1]},${v[2]},${rand(.12, .32)})`;
          g.fillRect(rand(0, w), rand(0, h), rand(1, 2.5), rand(1, 2.5));
        }
        for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(rand(0, w), rand(0, h), 1.2, 1.2); }   // sparkles
      });
    }
    // Flat things that lie on each other: only 1 to 5 cm apart, too little for a graphics chip to tell which is on top 200 m away, so
    // they would flicker there. k: which layer it is (floor 0, higher ones on top, ground under it negative). See-through layers are
    // painted in this order too, and before every other see-through thing (trails, glows).
    // Still things that share a material become one: one thing to draw instead of many. (list: meshes and groups, already in place)
    function fuse(list) {
      const all = new THREE.Group(), by = new Map(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), out = []; all.add(...list); all.updateMatrixWorld(true);
      all.traverse(o => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
      for (const [mat, l] of by) {
        const pos = [], nor = [], uv = [], idx = []; let base = 0;
        for (const o of l) {
          const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, U = o.geometry.attributes.uv, I = o.geometry.index; nm.getNormalMatrix(o.matrixWorld);
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
          for (let i = 0, n = I ? I.count : P.count; i < n; i++) idx.push(base + (I ? I.getX(i) : i)); base += P.count;
        }
        const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); geo.setIndex(idx);
        const m = new THREE.Mesh(geo, mat); m.renderOrder = l[0].renderOrder; m.receiveShadow = l[0].receiveShadow; m.matrixAutoUpdate = false; scene.add(m); out.push(m);
      }
      return out;
    }
    const layer = (mesh, k) => { const m = mesh.material; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * k; if (m.transparent) mesh.renderOrder = k - 20; return mesh; };
    function arena(c) {
      // floor tiles
      const TILE = 6;
      const floorTex = c.floorTex ? c.floorTex : c.snow ? snowTex() : canvasTex(1024, 1024, (g, w, h) => {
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
      const texM = c.texM || (c.snow ? 10 : TILE * 4);                       // metres one copy of the texture covers
      floorTex.repeat.set((HALF * 2) / texM, (HALF * 2) / texM);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: c.rough, metalness: c.metal, envMapIntensity: c.env ?? 1.1, ...(c.floorGlow ? { emissive: 0xffffff, emissiveMap: c.floorGlow, emissiveIntensity: c.glowK ?? 1 } : {}) }));
      if (c.floorGlow) { c.floorGlow.wrapS = c.floorGlow.wrapT = THREE.RepeatWrapping; c.floorGlow.repeat.copy(floorTex.repeat); if (c.pulse) updaters.push((dt, t) => { floor.material.emissiveIntensity = (c.glowK ?? 1) * (1 + 0.16 * Math.sin(t * 1.3)); }); }
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

      if (!c.snow && c.ring !== false) {                      // centre ring (not on snow: the big ramps sit there)
        const ring = new THREE.Mesh(new THREE.RingGeometry(14, 15.2, 96), new THREE.MeshBasicMaterial({ color: c.accent, transparent: true, opacity: .55 }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.material.depthWrite = false; scene.add(layer(ring, 2));
      }
      const stripMat = new THREE.MeshBasicMaterial({ color: c.accent, toneMapped: false }), strips = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 0.6), stripMat);
        m.rotation.x = -Math.PI / 2; m.position.y = 0.02; layer(m, 2);
        const off = HALF - 1.2;
        if (i < 2) m.position.z = i ? off : -off; else { m.rotation.z = Math.PI / 2; m.position.x = i === 2 ? off : -off; }
        strips.push(m);
      }
      fuse(strips);

      if (c.snow) {
        // patches of glossy frozen ice on the snow (one instanced draw call). Flat and opaque: picture only,
        // the floor rides the same. Kept clear of the middle ramps, the power spots and the gates.
        const blob = new THREE.Shape(), NPT = 14;
        for (let i = 0; i <= NPT; i++) { const a = i / NPT * Math.PI * 2, r = 0.75 + 0.25 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7); i ? blob.lineTo(Math.cos(a) * r, Math.sin(a) * r) : blob.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        const iceTex = canvasTex(256, 256, (g, w, h) => {
          const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#e3f3ff'); gr.addColorStop(1, '#bfe0f7');
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5;
          for (let q = 0; q < 14; q++) { let x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-40, 40); y += rand(-40, 40); g.lineTo(x, y); } g.stroke(); }
        });
        const pg = new THREE.ShapeGeometry(blob, 3).rotateX(-Math.PI / 2);
        const uv = pg.attributes.uv, ps = pg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) * 0.5 + 0.5, ps.getZ(i) * 0.5 + 0.5);
        const NI = 16, patches = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ map: iceTex, roughness: .42, metalness: 0, envMapIntensity: .7, emissive: 0x1d3f63, emissiveIntensity: .55 }), NI);
        layer(patches, 1);
        let n = 0;
        for (let tries = 0; n < NI && tries < 400; tries++) {
          const x = rand(-HALF + 30, HALF - 30), z = rand(-HALF + 30, HALF - 30), r = rand(9, 22);
          if (Math.abs(x) < 30 + r && Math.abs(z) < 75 + r) continue;                         // the big ramps and the middle spots
          if (Math.abs(x) < 12 + r && Math.abs(Math.abs(z) - HALF * 0.42) < 12 + r) continue;   // the outer power spots
          if (Math.abs(z) < 25 + r && HALF - Math.abs(x) < 60 + r) continue;                    // the gates and their ramps
          if (Math.abs(Math.abs(x) - HALF * 0.7) < 14 + r && Math.abs(Math.abs(z) - HALF * 0.7) < 14 + r) continue;   // the corner ramps
          q.setFromAxisAngle(UP, rand(0, 6.28)); m4.compose(p.set(x, 0.015, z), q, s.set(r, 1, r * rand(0.6, 1)));
          patches.setMatrixAt(n++, m4);
        }
        patches.count = n; patches.receiveShadow = true; scene.add(patches);
      }
      // ---- edge barrier: a ring of identical blocks, each like the reference: dark glossy body on a base,
      // purple neon frame with a purple bracket at the left end, three glowing orange chevrons in the middle
      // and an orange / purple tip at the right end. Bikes bounce off it (js/sim.js wallBounce).
      // 4-5 instanced draw calls for the whole ring, so it's cheap on low graphics too.
      const PURP = '#b44dff', ORNG = '#ff8a1c';
      const faceTex = canvasTex(512, 128, (g, w, h) => {
        const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#22264a'); bg.addColorStop(.5, '#14172e'); bg.addColorStop(1, '#0d0f20');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 6, w, 18);                      // gloss on the top
        const glow = (col, blur) => { g.shadowColor = col; g.shadowBlur = blur; };
        const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
        // purple neon frame
        glow(PURP, 16); g.strokeStyle = PURP; g.lineWidth = 7; rr(10, 12, w - 20, h - 24, 16); g.stroke();
        g.strokeStyle = '#e6c2ff'; g.lineWidth = 2; rr(10, 12, w - 20, h - 24, 16); g.stroke();        // hot core of the tube
        // purple bracket at the left end
        g.fillStyle = PURP; g.beginPath(); g.moveTo(70, 24); g.lineTo(46, 24); g.lineTo(26, h / 2); g.lineTo(46, h - 24); g.lineTo(70, h - 24); g.lineTo(50, h / 2); g.closePath(); g.fill();
        // three orange chevrons in the middle
        glow(ORNG, 22); g.fillStyle = ORNG;
        const chev = (x, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, 28); g.lineTo(x + 30, 28); g.lineTo(x + 62, h / 2); g.lineTo(x + 30, h - 28); g.lineTo(x, h - 28); g.lineTo(x + 32, h / 2); g.closePath(); g.fill(); };
        for (const x of [168, 236, 304]) chev(x, ORNG);
        g.fillStyle = '#ffd9a8'; g.shadowBlur = 0;                                           // bright centres
        for (const x of [168, 236, 304]) { g.beginPath(); g.moveTo(x + 12, h / 2 - 3); g.lineTo(x + 46, h / 2 - 3); g.lineTo(x + 46, h / 2 + 3); g.lineTo(x + 12, h / 2 + 3); g.fill(); }
        // orange / purple tip at the right end
        glow(ORNG, 18); chev(414, ORNG);
        glow(PURP, 16); g.fillStyle = PURP; g.fillRect(w - 44, 26, 10, h - 52);
        g.shadowBlur = 0;
      });
      const BH = 1.45, BD = 1.0, INNER = HALF - 0.5;                            // block height, depth, inner face line
      const nSeg = Math.max(8, Math.round(HALF * 2 / 4.6)), seg = (HALF * 2) / nSeg, BL = seg - 0.3;
      const total = nSeg * 4;
      const body = new THREE.InstancedMesh(new THREE.BoxGeometry(BL, BH, BD),
        new THREE.MeshStandardMaterial({ color: 0x1c2038, roughness: .28, metalness: .55, envMapIntensity: 1.4 }), total);
      const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
      const face = new THREE.InstancedMesh(new THREE.PlaneGeometry(BL - 0.06, BH - 0.06), faceMat, total);
      const base = new THREE.InstancedMesh(new THREE.BoxGeometry(BL + 0.12, 0.24, BD + 0.36),
        new THREE.MeshStandardMaterial({ color: 0x101219, roughness: .5, metalness: .6 }), total);
      const baseGlow = opt.low ? null : new THREE.InstancedMesh(new THREE.PlaneGeometry(BL - 0.4, 0.07),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(PURP).multiplyScalar(1.3), toneMapped: false }), total);
      const qq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(), off = new THREE.Vector3();
      let k = 0;
      for (let side = 0; side < 4; side++) {
        const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][side];                  // outward direction of this side
        qq.setFromAxisAngle(UP, Math.atan2(-dir[0], -dir[1]));                // local +z faces into the arena
        for (let i = 0; i < nSeg; i++, k++) {
          const along = -HALF + seg * (i + 0.5);
          const ax = dir[1] !== 0 ? along : 0, az = dir[0] !== 0 ? along : 0;
          const put = (mesh, dIn, y) => {                                       // dIn: metres in front of the block centre
            if (!mesh) return;
            off.set(0, 0, dIn).applyQuaternion(qq);
            pp.set(dir[0] * (INNER + BD / 2) + ax + off.x, y, dir[1] * (INNER + BD / 2) + az + off.z);
            m4.compose(pp, qq, one); mesh.setMatrixAt(k, m4);
          };
          put(body, 0, 0.24 + BH / 2); put(face, BD / 2 + 0.03, 0.24 + BH / 2); put(base, 0, 0.12); put(baseGlow, BD / 2 + 0.21, 0.2);
        }
      }
      body.receiveShadow = true; layer(face, 2); if (baseGlow) layer(baseGlow, 2);
      for (const m of [body, face, base, baseGlow]) if (m) { m.instanceMatrix.needsUpdate = true; scene.add(m); }
      // corner posts in the same style (dark body, purple neon bands)
      const postMat = new THREE.MeshStandardMaterial({ color: 0x1c2038, roughness: .28, metalness: .55 });
      const bandMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PURP).multiplyScalar(1.4), toneMapped: false });
      const posts = [];
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 2.0), postMat);
        post.position.set(sx * (INNER + 1.0), 1.2, sz * (INNER + 1.0));
        for (const y of [1.1, -0.6]) { const band = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.14, 2.06), bandMat); band.position.y = y; post.add(band); }
        posts.push(post);
      }
      fuse(posts);

      // light towers (8)
      const poleMat = new THREE.MeshStandardMaterial({ color: c.pole, roughness: .4, metalness: .6 });
      const lampTex = canvasTex(128, 64, (g, w, h) => {
        g.fillStyle = '#39414f'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = c.lamp || '#fffbe8'; g.fillRect(8 + i * 30, 8 + j * 28, 22, 20); }
      });
      const lampMat = new THREE.MeshBasicMaterial({ map: lampTex, toneMapped: false });
      const spots = c.towers === false ? [] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      const glowTex = c.night ? canvasTex(128, 128, g => {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }) : null;
      const still = [], poolMat = glowTex && new THREE.MeshBasicMaterial({ map: glowTex, color: 0x6f86b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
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
        g.lookAt(0, 0, 0); g.updateMatrix();
        for (const o of [...g.children]) if (o.isSprite) { o.position.applyMatrix4(g.matrix); scene.add(o); }
        still.push(g);
        if (glowTex) {                                       // fake pool of light on the floor (no real light = no cost)
          const pool = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), poolMat);
          pool.rotation.x = -Math.PI / 2; pool.position.set(sx * (HALF - 18), 0.03, sz * (HALF - 18)); still.push(layer(pool, 3));
        }
      }
      if (still.length) fuse(still);
      // entrance gate
      const gateMat = new THREE.MeshStandardMaterial({ color: c.gate, roughness: .35, metalness: .4 });
      const gate = new THREE.Group();
      for (const x of [-14, 14]) { const pp = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3), gateMat); pp.position.set(x, 6, 0); gate.add(pp); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(32, 3.2, 3.2), gateMat); beam.position.y = 12.5; gate.add(beam);
      gate.position.set(0, 0, -HALF - 6); if (c.gate !== null) scene.add(gate);
      // ground + apron
      const outTex = c.snow ? snowTex() : null;
      if (outTex) { outTex.wrapS = outTex.wrapT = THREE.RepeatWrapping; outTex.repeat.set(600, 600); }
      if (c.land === false) return;
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: c.ground, map: outTex }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(layer(ground, -4));
      let apronTex = null;
      if (c.snow) { apronTex = snowTex(); apronTex.wrapS = apronTex.wrapT = THREE.RepeatWrapping; apronTex.repeat.set((HALF * 2 + 40) / 10, (HALF * 2 + 40) / 10); }
      const apron = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 40, HALF * 2 + 40), new THREE.MeshLambertMaterial({ color: c.snow ? 0xf2f6fc : c.apron, map: apronTex }));
      apron.rotation.x = -Math.PI / 2; apron.position.y = -0.03; scene.add(layer(apron, -2));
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
      const env = pmrem.fromScene(envScene, 0.02, 0.1, 200); scene.environment = env.texture; scene.userData.env = env;      // (kept, so that the lobby can throw it away when it changes the map)
      pmrem.dispose(); for (const o of envScene.children) { o.geometry.dispose(); o.material.dispose(); }
      scene.fog = new THREE.Fog(c.fog[0], c.fog[1], c.fog[2]);
      renderer.toneMappingExposure = c.exposure ?? 1.05;
      scene.add(new THREE.HemisphereLight(c.hemi[0], c.hemi[1], c.hemi[2]));
      const sun = new THREE.DirectionalLight(c.sunLight[0], c.sunLight[1]);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 });
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
      scene.add(sun, sun.target);
      // Shadows only reach 42 m round the action. They fade out toward that border instead of being cut off by a line that moves along
      // with you. (The one place in three.js where a shadow is looked up; `shadowCoord` is 0 to 1 across that square.)
      { const k = 'shadowmap_pars_fragment', src = THREE.ShaderChunk[k], end = 'return mix( 1.0, shadow, shadowIntensity );';
        if (src.includes(end)) THREE.ShaderChunk[k] = src.replace(end, 'vec2 edgeOf = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.14, min( edgeOf.x, edgeOf.y ) ) );'); }
      // aim(x, z): puts that square round a spot, in steps of whole shadow pixels: the edges of the shadows stay still while it moves
      const across = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), along = sunDir.clone().cross(across), spot = new THREE.Vector3();
      const aim = (x, z) => {
        const px = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x; spot.set(x, 0, z);
        const a = spot.dot(across), b = spot.dot(along); spot.addScaledVector(across, Math.round(a / px) * px - a).addScaledVector(along, Math.round(b / px) * px - b);
        sun.target.position.copy(spot); sun.position.copy(spot).addScaledVector(sunDir, 120);
      };
      if (c.sky.stars || c.sky.aurora) updaters.push((dt, t) => { sky.material.uniforms.time.value = t; });
      return { sky, sun, sunDir, aim };
    }
    function hills(n, rMin, rMax, colors, flatY = [.28, .5]) {
      const geo = new THREE.IcosahedronGeometry(1, 2), mats = colors.map(color => new THREE.MeshLambertMaterial({ color, flatShading: true })), all = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-.1, .1), r = rand(rMin, rMax);
        const m = new THREE.Mesh(geo, mats[i % colors.length]);
        const k = rand(140, 280);
        m.scale.set(k * rand(1.2, 2), k * rand(flatY[0], flatY[1]), k);
        m.position.set(Math.cos(a) * r, -k * .08, Math.sin(a) * r);
        all.push(m);
      }
      fuse(all);
    }
    // instanced pine trees; snow = white caps
    function pines(count, avoid, cols, snow) {
      const DP = Math.max(0, HALF - 200);         // bigger arena: spread the forest further out
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 6).translate(0, 1.5, 0), new THREE.MeshLambertMaterial({ color: 0x7a5232 }), count);
      const low = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 6.5, 8).translate(0, 5, 0), new THREE.MeshLambertMaterial({ color: cols[0], flatShading: true }), count);
      const high = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 5, 8).translate(0, 8.5, 0), new THREE.MeshLambertMaterial({ color: cols[1], flatShading: true }), count);
      const caps = snow ? [
        new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 2.4, 8).translate(0, 7.3, 0), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true }), count),
        new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 2.2, 8).translate(0, 10.0, 0), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true }), count),
      ] : [];
      for (let i = 0; i < count; i++) {
        let x, z;
        do { x = rand(-520 - DP, 520 + DP); z = rand(-520 - DP, 520 + DP); } while (!outside(x, z) || (avoid && avoid(x, z)));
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
      // built on every setting so it can be switched on/off in the race (low graphics hides it)
      const N = o.count, pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = rand(0, o.box[0]); pos[i * 3 + 1] = rand(0, o.box[1]); pos[i * 3 + 2] = rand(0, o.box[2]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { time: { value: 0 }, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...o.box) },
                    vel: { value: new THREE.Vector3(...o.vel) }, size: { value: o.size }, color: { value: new THREE.Color(o.color) }, opacity: { value: o.opacity } },
        // vA: soft at the rim of the box (they don't pop up there) and close to the camera (a flake right in front of it would be a big
        // white flash, there for one picture)
        vertexShader: `uniform float time, size; uniform vec3 center, box, vel; varying float vA;
          void main(){
            vec3 p0 = position + vel * time + vec3(sin(time * 0.7 + position.y) * 1.2, 0.0, cos(time * 0.5 + position.x) * 1.2);
            vec3 p = mod(p0 - center + box * 0.5, box) - box * 0.5 + center;
            vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 off = abs(p - center) / box;
            vA = (1.0 - smoothstep(0.38, 0.5, max(off.x, off.z))) * smoothstep(1.5, 7.0, -mv.z);
            gl_PointSize = size * (300.0 / max(1.0, -mv.z));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 color; uniform float opacity; varying float vA;
          void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(color, opacity * vA * (1.0 - d * 2.0)); }`,
      });
      if (o.petal) {                                          // tumbling petals: a turning leaf shape, pale to deep
        mat.uniforms.color2 = { value: new THREE.Color(o.petal) };
        mat.vertexShader = mat.vertexShader.replace('void main(){', 'varying vec3 vR; void main(){ float s1 = fract(position.x * 7.31), s2 = fract(position.z * 3.77); vR = vec3(s1 * 6.3 + time * (0.8 + s2 * 2.2), s2, s1);');
        mat.fragmentShader = `uniform vec3 color, color2; uniform float opacity; varying vec3 vR; varying float vA;
          void main(){ vec2 p = gl_PointCoord - 0.5; float a = sin(vR.x * 0.6) * 2.6 + vR.y * 6.3, c = cos(a), s = sin(a); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
            p.x *= 1.25 + 1.9 * abs(sin(vR.x)); p.y *= 1.05; float r = length(p) + 0.10 * p.y; if (r > 0.5) discard;
            gl_FragColor = vec4(mix(color, color2, smoothstep(0.1, 0.55, r) * 0.7 + vR.z * 0.3), opacity * vA * smoothstep(0.5, 0.44, r)); }`;
      }
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; pts.visible = !opt.low; scene.add(pts); weather.push(pts);
      updaters.push((dt, t, cam) => {
        mat.uniforms.time.value = t;
        mat.uniforms.center.value.set(cam.position.x, o.groundLevel ? o.box[1] / 2 : cam.position.y, cam.position.z);
      });
    }

    // ================================================================ themes
    const built = theme === 'harbor' ? harbor() : NRMaps.themes[theme]({ THREE, scene, renderer, HALF, D: Math.max(0, HALF - 200), low: !!opt.low, rand, canvasTex, setupSkyAndLights, arena, layer, hills, pines, clouds, driftParticles, updaters, weather, outside, m4, q, p, s, col, UP });
    function update(dt, t, cam) { for (const u of updaters) u(dt, t, cam); }
    function setWeather(on) { for (const p of weather) p.visible = on; }
    return Object.assign(built, { update, theme, setWeather });

    function harbor() {
      // the scenery was laid out around a 200 m arena; D pushes it outward for bigger arenas
      const D = Math.max(0, HALF - 200);
      const L = setupSkyAndLights({
        sunDir: [0.35, 0.45, -0.82],
        sky: { top: 0x040818, mid: 0x0d1c44, low: 0x2a4778, sunCol: 0xcfe0ff, sunSize: 2600, glow: 0.12, stars: 1, aurora: 0.9 },
        envGround: 0x8ea3c4, fog: [0x1b2c50, 260 + D, 1300 + D], hemi: [0x8aa4e0, 0x2a3550, 1.15], sunLight: [0xa9c0ff, 1.15], exposure: 1.1,
      });
      arena({ snow: true, tile: [176, 204, 226], grout: '#6b88a8', inlay: 'rgba(120,230,255,.6)', cracks: 'rgba(255,255,255,.35)', rough: 0.85, metal: 0, env: 0.6,
              accent: 0x5ff0ff, banner: ['#1b5fb8', '#0c2f6b'], wall: 0xc8d4e4, cap: 0x2c4f8f, pole: 0xa9b6c8, gate: 0xdfe7f2,
              ground: 0xe6eef9, apron: 0xc9d6e6, night: true, lamp: '#fff4d6' });
      hills(26, 800, 1350, [0xdfe8f5, 0xcfdcee, 0xeaf1fa, 0xbfcde3]);
      // frozen sea to the north with ice floes
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(3200, 1400), new THREE.MeshStandardMaterial({ color: 0x5f82b0, roughness: .12, metalness: .3 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.02, -1000 - D); scene.add(sea);
      const FN = 90;
      const floes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), new THREE.MeshLambertMaterial({ color: 0xeef5ff, flatShading: true }), FN);
      for (let i = 0; i < FN; i++) {
        q.setFromAxisAngle(UP, rand(0, 6.28));
        const k = rand(8, 30);
        m4.compose(p.set(rand(-900 - D, 900 + D), 0.3, rand(-1500 - D, -340 - D)), q, s.set(k, rand(.6, 1.6), k * rand(.5, 1)));
        floes.setMatrixAt(i, m4);
      }
      scene.add(floes);
      // snowy pine forest (south, east, west)
      pines(420 + Math.round(D * 1.5), (x, z) => z < -300 - D, [0x24553a, 0x2c6544], true);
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
        const x = rand(-420 - D, 420 + D), z = rand(-330 - D, -230 - D), w = rand(10, 18), h = rand(8, 16);
        q.setFromAxisAngle(UP, rand(-.2, .2));
        m4.compose(p.set(x, 0, z), q, s.set(w, h, w * rand(.8, 1.2)));
        houses.setMatrixAt(i, m4); houses.setColorAt(i, col.setHSL(rand(0, 1), .35, rand(.35, .5)));
        roofs.setMatrixAt(i, m4);
      }
      scene.add(houses, roofs);
      // harbour cranes with red lights that swell slowly
      const craneMat = new THREE.MeshLambertMaterial({ color: 0xd9a33a });
      const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }), cranes = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 40, 1.2), craneMat); leg.position.set(dx, 20, dz); g.add(leg); }
        const boom = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 3), craneMat); boom.position.set(14, 42, 0); g.add(boom);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), craneMat); cab.position.set(0, 38, 0); g.add(cab);
        const blink = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), blinkMat); blink.position.set(48, 44, 0); g.add(blink);
        g.position.set((-260 + i * 150) * (1 + D / 260), 0, -360 - D); g.rotation.y = rand(-0.6, 0.6) + Math.PI / 2;
        cranes.push(g);
      }
      fuse(cranes);
      updaters.push((dt, t) => { blinkMat.color.setRGB(0.55 + 0.4 * Math.sin(t * 1.6), 0.05, 0.05); });
      // lighthouse with rotating beams
      const stripeTex = canvasTex(64, 256, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#e23b3b' : '#f6f6f6'; g.fillRect(0, k * h / 8, w, h / 8); } });
      const lh = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 6.5, 48, 16).translate(0, 24, 0), new THREE.MeshLambertMaterial({ map: stripeTex }));
      const room = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 5, 16).translate(0, 50.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false }));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 5, 16).translate(0, 55.5, 0), new THREE.MeshLambertMaterial({ color: 0x2a2f3a }));
      lh.add(tower, room, roof);
      const beams = new THREE.Group(); beams.position.y = 50.5;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      for (const r of [0, Math.PI]) {
        const b = new THREE.Mesh(new THREE.ConeGeometry(22, 300, 20, 1, true).translate(0, -150, 0).rotateX(-Math.PI / 2), beamMat);
        b.rotation.y = r; beams.add(b);
      }
      lh.add(beams); lh.position.set(320 + D, 0, -440 - D); scene.add(lh);
      updaters.push(dt => { beams.rotation.y += dt * 0.25; });
      clouds(10, 0x6c7fa8, 0.35, 220, 420);
      // falling snow around the camera (GPU)
      driftParticles({ count: 2200, box: [140, 60, 140], vel: [1.2, -4.5, 0.6], size: 0.42, color: 0xffffff, opacity: 0.85 });
      return L;
    }
  };

  // id -> builder (resolved inside build so builders can use its closure)
  const THEMES = { harbor: 1 };
})();
