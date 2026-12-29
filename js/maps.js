// =====================================================================
// Turbo Trails map themes. Only the chosen theme is built, so a race never
// pays for scenery it does not show.
//   NRMaps.build(THREE, scene, renderer, { map, HALF, low })
//   -> { sky, sun, sunDir, update(dt, timeSec, camera) }
// Performance rules used everywhere here:
//   - repeated things (trees, lamps, houses) are InstancedMesh = 1 draw call each; everything that stands still is one mesh per side
//   - scenery has its light painted on (js/map-kit.js clay): no lights to work out. It never casts shadows; only bikes do
//   - snow / petals / sky animation run on the GPU (shader uniforms), no per-frame CPU loops
//   - the sky is painted last: only where you really see it
// The arena itself (size, walls, rules) is identical on every map: only the look changes.
// This file: what every map shares (light, floor, border, falling snow or petals). Each map has a file of its own, js/map-<id>.js
// (Frozen Harbor: map-harbor.js, Sakura Night: map-sakura.js), drawn with js/map-kit.js:
//   NRMaps.themes[id] = c => {...}   its sky, ground and scenery; returns what c.setupSkyAndLights gave it
//   NRMaps.looks[id] = {...}         how its ramps, portals (js/course.js) and the dust behind the wheels look
// To add one: write that file, load it in index.html, list it in js/catalog.js and js/loader.js, add assets/maps/<id>.jpg.
// =====================================================================
(function () {
  'use strict';
  const NRMaps = (window.NRMaps = { themes: {}, looks: {} });

  NRMaps.build = function (THREE, scene, renderer, opt) {
    const HALF = opt.HALF, theme = NRMaps.themes[opt.map] ? opt.map : 'harbor';
    const rand = (a, b) => a + Math.random() * (b - a);
    const m4 = new THREE.Matrix4();
    const UP = new THREE.Vector3(0, 1, 0);
    const updaters = [];
    const weather = [];                         // snow / petal layers that Low graphics hides
    const dress = [];                           // what else changes when the player switches between Low and High: f(high) -> [[object, its new material], ...]

    function canvasTex(w, h, draw, srgb = true) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    }
    // ---------------------------------------------------------------- sky
    function skyMaterial(c) {
      return new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          top: { value: new THREE.Color(c.top) }, mid: { value: new THREE.Color(c.mid) }, low: { value: new THREE.Color(c.low) },
          sunDir: { value: c.sunDir }, sunCol: { value: new THREE.Color(c.sunCol || 0xfff2d9) },
          sunSize: { value: c.sunSize || 900 }, glow: { value: c.glow ?? 0.18 },
          stars: { value: c.stars || 0 }, time: { value: 0 },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top, mid, low, sunDir, sunCol; uniform float sunSize, glow, stars, time; varying vec3 vDir;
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
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      });
    }

    // ---------------------------------------------------------------- shared arena (identical size everywhere)
    // Flat things that lie on each other: only 1 to 5 cm apart, too little for a graphics chip to tell which is on top 200 m away, so
    // they would flicker there. k: which layer it is (floor 0, higher ones on top, ground under it negative). See-through layers are
    // painted in this order too, and before every other see-through thing (trails, glows).
    const layer = (mesh, k) => { const m = mesh.material; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * k; if (m.transparent) mesh.renderOrder = k - 20; return mesh; };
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
    // c.floor: the map's own floor material, or c.floorTex: a picture that covers c.texM metres. c.accent: the line along the border. Returns the floor
    function arena(c) {
      let mat = c.floor;
      if (!mat) { const t = c.floorTex; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((HALF * 2) / c.texM, (HALF * 2) / c.texM); mat = new THREE.MeshStandardMaterial({ map: t, roughness: c.rough, metalness: c.metal, envMapIntensity: c.env ?? 1.1 }); }
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), mat);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      const stripMat = new THREE.MeshBasicMaterial({ color: c.accent, toneMapped: false }), strips = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 0.6), stripMat);
        m.rotation.x = -Math.PI / 2; m.position.y = 0.02; layer(m, 2);
        const off = HALF - 1.2;
        if (i < 2) m.position.z = i ? off : -off; else { m.rotation.z = Math.PI / 2; m.position.x = i === 2 ? off : -off; }
        strips.push(m);
      }
      fuse(strips);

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
      return floor;
    }

    // ---------------------------------------------------------------- shared scenery helpers
    function setupSkyAndLights(c) {
      const sunDir = new THREE.Vector3(...c.sunDir).normalize();
      const skyCfg = Object.assign({}, c.sky, { sunDir });
      const sky = c.dome || new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMaterial(skyCfg));      // dome: the map's own sky
      sky.renderOrder = 8; scene.add(sky);                  // (after every solid thing)
      // environment reflections from this sky
      const envScene = new THREE.Scene(), g = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: c.envGround })), own = c.dome ? new THREE.Mesh(c.dome.geometry, c.dome.material) : new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial(skyCfg));
      if (c.dome) own.scale.setScalar(50 / 3000);
      g.rotation.x = -Math.PI / 2; g.position.y = -2; envScene.add(own, g);
      const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(envScene, 0.02, 0.1, 200); scene.environment = env.texture; scene.userData.env = env;      // (kept, so that the lobby can throw it away when it changes the map)
      pmrem.dispose(); for (const o of c.dome ? [g] : [own, g]) { o.geometry.dispose(); o.material.dispose(); }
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
      if (!c.dome && c.sky.stars) updaters.push((dt, t) => { sky.material.uniforms.time.value = t; });
      return { sky, sun, sunDir, aim };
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

    // ================================================================ the map
    const built = NRMaps.themes[theme]({ THREE, scene, renderer, HALF, D: Math.max(0, HALF - 200), low: !!opt.low, rand, setupSkyAndLights, arena, layer, driftParticles, updaters, weather, dress });
    function update(dt, t, cam) { for (const u of updaters) u(dt, t, cam); }
    const wear = list => { for (const [o, m] of list) { o.material.dispose(); o.material = m; } };
    function setWeather(on) { for (const p of weather) p.visible = on; for (const f of dress) wear(f(on) || []); }
    // Low <-> High while somebody is watching, without the picture standing still. With or without shadows is another shader for everything in the
    // sunlight, and making those takes the graphics card a second or more the first time; longest on the slow computers that switch by themselves,
    // in the middle of a race. So they are made on the side while the old picture goes on, and the switch comes when they are there. The last call
    // counts. (Only for what takes light: everything else would be used in its new version at once, ready or not.) world: the scene everything is in
    // (the lobby builds a map into a group of its own).
    const inLight = m => m.isMeshStandardMaterial || m.isMeshToonMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isShadowMaterial || (m.isShaderMaterial && m.lights);
    let turn = 0;
    function change(camera, high, shadows, world = scene) {
      const n = ++turn, sun = built.sun, was = sun.castShadow, fresh = [], list = [], late = high ? weather.filter(p => !p.visible) : [];
      for (const f of dress) fresh.push(...(f(high) || [])); if (!high) for (const p of weather) p.visible = false;
      const done = () => { sun.castShadow = shadows; wear(fresh); for (const p of late) p.visible = true; };
      if (was !== shadows) world.traverse(o => { if (o.isMesh && o.material && [].concat(o.material).every(inLight) && !fresh.some(([x]) => x === o)) list.push(o); });
      for (const [o, m] of fresh) list.push(Object.assign(o.clone(false), { material: m })); list.push(...late); if (!list.length) return done();
      sun.castShadow = shadows; try { renderer.compile({ traverse: f => list.forEach(f), traverseVisible() {} }, camera, world); } catch (e) { return done(); } sun.castShadow = was;
      const t0 = performance.now(), look = () => {
        if (n !== turn) { for (const [, m] of fresh) m.dispose(); return; }
        if (performance.now() - t0 < 8000 && renderer.info.programs.some(p => !p.isReady())) setTimeout(look, 50); else done();
      };
      setTimeout(look, 50);
    }
    return Object.assign(built, { update, theme, setWeather, change });

  };
})();
