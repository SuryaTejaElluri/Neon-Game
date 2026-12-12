// =====================================================================
// Shared by the lobby (index.html) and the race (game.html):
//  - player profile (saved in the browser)
//  - loading the Blender-made bikes + riders on demand (models/bikes/*.glb.js, models/riders/*.glb.js)
//  - building a coloured bike + rider for a player
// Needs: three.global.js (and js/catalog.js for id checks) loaded first.
// =====================================================================
(function () {
  const NR = (window.NR = window.NR || {});

  NR.PALETTE = ['#1e8cff', '#ff3b30', '#ffd60a', '#2fd158', '#b25cff', '#ff9500'];

  // ---------------- Profile (name, chosen bike/rider for the future inventory)
  const KEY = 'nr_profile';
  NR.loadProfile = function () {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    let changed = false;
    const def = (k, v) => { if (!p[k]) { p[k] = v; changed = true; } };
    def('uid', Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''));
    def('name', 'Rider' + Math.floor(1000 + Math.random() * 9000));
    def('color', NR.PALETTE[0]);
    def('bike', 'storm');
    def('rider', 'kai');
    def('cap', 'none');
    def('jacket', 'none');
    def('trail', 'classic');
    def('feed', 'standard');
    if (changed) NR.saveProfile(p);
    return p;
  };
  NR.saveProfile = function (p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} };

  // ---------------- Minimal GLB reader for our own exported models (no textures needed)
  NR.parseGLB = function (THREE, b64) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const buf = bytes.buffer, dv = new DataView(buf);
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const TYPE = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
    const accessor = i => {
      const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
      const T = TYPE[a.componentType], n = a.count * COMP[a.type];
      const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
      return new T(bin.slice(start, start + n * T.BYTES_PER_ELEMENT));
    };
    const mats = (json.materials || []).map(m => {
      const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1];
      // toned down from the Blender values: the models read better a bit less mirror-like in our bright scenes
      const metal = p.metallicFactor ?? 1, rough = p.roughnessFactor ?? 1;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(c[0], c[1], c[2]),
        metalness: metal * 0.45, roughness: Math.min(1, 0.35 + rough * 0.65), envMapIntensity: 0.75,
      });
      if (m.emissiveFactor && m.emissiveFactor.some(v => v > 0)) {      // e.g. the crown's gems
        mat.emissive.fromArray(m.emissiveFactor);
        mat.emissiveIntensity = (m.extensions && m.extensions.KHR_materials_emissive_strength || {}).emissiveStrength || 1;
      }
      if (c[3] < 1 || m.alphaMode === 'BLEND') {                        // glass domes (Bubble)
        mat.transparent = true; mat.opacity = Math.max(0.12, c[3]); mat.depthWrite = false;
      }
      mat.name = m.name; return mat;
    });
    const meshes = json.meshes.map(m => {
      const g = new THREE.Group();
      for (const pr of m.primitives) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(accessor(pr.attributes.POSITION), 3));
        if (pr.attributes.NORMAL !== undefined) geo.setAttribute('normal', new THREE.BufferAttribute(accessor(pr.attributes.NORMAL), 3));
        if (pr.indices !== undefined) geo.setIndex(new THREE.BufferAttribute(accessor(pr.indices), 1));
        g.add(new THREE.Mesh(geo, mats[pr.material] || new THREE.MeshStandardMaterial()));
      }
      return g;
    });
    const build = i => {
      const n = json.nodes[i];
      const o = n.mesh !== undefined ? meshes[n.mesh].clone() : new THREE.Object3D();
      o.name = n.name || '';
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
      for (const c of n.children || []) o.add(build(c));
      return o;
    };
    const root = new THREE.Group();
    for (const i of json.scenes[json.scene || 0].nodes) root.add(build(i));
    return root;
  };

  // ---------------- Model files, loaded on demand: models/bikes/<id>.glb.js, models/riders/<id>.glb.js
  // (script tags, so it also works when the game is opened by double-click / file://)
  const cache = {};
  NR.loadModel = function (THREE, kind, id) {          // kind: 'bike' | 'rider' | 'cap' | 'jacket' -> Promise<prototype>
    const key = kind + ':' + id;
    if (!cache[key]) cache[key] = new Promise((resolve, reject) => {
      const done = () => {
        const b64 = window.NR_MODELS && window.NR_MODELS[key];
        if (!b64) return reject(new Error('missing model ' + key));
        delete window.NR_MODELS[key];                  // free the text once parsed
        resolve(NR.parseGLB(THREE, b64));
      };
      if (window.NR_MODELS && window.NR_MODELS[key]) return done();
      const s = document.createElement('script');
      s.src = `models/${kind}s/${id}.glb.js`;
      s.onload = done; s.onerror = () => reject(new Error('could not load ' + s.src));
      document.head.appendChild(s);
    });
    return cache[key];
  };
  // Loads a bike + rider pair -> Promise<{bike, rider}> (falls back to the defaults if an id is unknown)
  NR.loadPair = function (THREE, bikeId, riderId) {
    const C = window.NRCatalog;
    const b = C ? C.validBike(bikeId) : bikeId, r = C ? C.validRider(riderId) : riderId;
    return Promise.all([NR.loadModel(THREE, 'bike', b), NR.loadModel(THREE, 'rider', r)]).then(([bike, rider]) => ({ bike, rider }));
  };
  // Full outfit: g = { bike, rider, cap, jacket } ids -> Promise<{bike, rider, cap, jacket}> (cap/jacket null for 'none').
  // Caps and jackets are fitted per rider: models/caps/<cap>--<rider>.glb.js
  NR.loadGear = function (THREE, g) {
    const C = window.NRCatalog;
    const r = C ? C.validRider(g.rider) : g.rider;
    const cap = C ? C.validCap(g.cap) : (g.cap || 'none'), jacket = C ? C.validJacket(g.jacket) : (g.jacket || 'none');
    const opt = (kind, id) => id === 'none' ? Promise.resolve(null) : NR.loadModel(THREE, kind, id + '--' + r).catch(() => null);
    return Promise.all([NR.loadPair(THREE, g.bike, r), opt('cap', cap), opt('jacket', jacket)])
      .then(([pair, capM, jacketM]) => ({ bike: pair.bike, rider: pair.rider, cap: capM, jacket: jacketM }));
  };

  // ---------------- Anime look: cel shading (hard light bands) + dark ink outlines
  // On by default; add ?toon=0 to the page URL to compare with the old smooth look.
  NR.ANIME = !/[?&]toon=0/.test(location.search);
  let toonRamp = null, outlineMats = {};
  function ramp(THREE) {
    if (!toonRamp) {
      toonRamp = new THREE.DataTexture(new Uint8Array([105, 105, 190, 255]), 4, 1, THREE.RedFormat);
      toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
    }
    return toonRamp;
  }
  // Outline = the same mesh drawn again, back faces only, pushed out along its normals (constant width on screen)
  function outlineMat(THREE, color) {
    const key = color.getHexString();
    if (!outlineMats[key]) outlineMats[key] = new THREE.ShaderMaterial({
      uniforms: { col: { value: color } },
      vertexShader: `void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal); mv.xyz += n * 0.0032 * max(-mv.z, 1.0);
        gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 col; void main(){ gl_FragColor = vec4(col, 1.0); }`,
      side: THREE.BackSide,
    });
    return outlineMats[key];
  }
  function animeify(THREE, m) {
    const cache = new Map(), meshes = [];
    m.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
      const src = o.material;
      if (src.isMeshBasicMaterial || src.transparent) continue;      // neon glow + glass stay as they are
      let toon = cache.get(src);
      if (!toon) {
        toon = new THREE.MeshToonMaterial({ color: src.color.clone(), gradientMap: ramp(THREE) });
        if (src.emissive) { toon.emissive.copy(src.emissive); toon.emissiveIntensity = src.emissiveIntensity; }
        toon.name = src.name; cache.set(src, toon);
      }
      o.material = toon;
      if (!o.geometry.attributes.normal) continue;
      const ink = src.color.clone().multiplyScalar(0.22).lerp(new THREE.Color(0x0b0d1a), 0.55);
      const line = new THREE.Mesh(o.geometry, outlineMat(THREE, ink));
      line.raycast = () => {}; line.name = '';
      o.add(line);
    }
  }

  // ---------------- A bike + rider in a player's colour
  // pair = { bike, rider } prototypes from NR.loadPair, or { bike, rider, cap, jacket } from NR.loadGear.
  // Returns { root, lean, wheels, rider }. root is NOT added to any scene.
  NR.makeBike = function (THREE, pair, hex) {
    if (!pair.bike) pair = { bike: pair, rider: null };   // old single-model form
    const proto = new THREE.Group();
    proto.add(pair.bike.clone(true));
    if (pair.rider) proto.add(pair.rider.clone(true));
    const gear = [];
    for (const k of ['cap', 'jacket']) if (pair[k]) { const g = pair[k].clone(true); proto.add(g); gear.push(g); }
    const color = new THREE.Color(hex);
    const glowCol = color.clone().lerp(new THREE.Color(1, 1, 1), 0.25).multiplyScalar(1.6);
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.48, envMapIntensity: 0.75 });
    const glow = new THREE.MeshBasicMaterial({ color: glowCol, toneMapped: false });
    const visor = new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.18), metalness: 0.5, roughness: 0.22, envMapIntensity: 0.8 });
    const root = new THREE.Group(), lean = new THREE.Group();
    root.add(lean);
    const m = proto;
    lean.add(m);
    const wheels = [];
    let rider = null;
    m.traverse(o => {
      if (o.isMesh) {
        if (o.material.name === 'Paint') o.material = paint;
        else if (o.material.name === 'Glow') o.material = glow;
        else if (o.material.name === 'Visor') o.material = visor;
        o.castShadow = true;
      }
      if (o.name === 'WheelFront' || o.name === 'WheelRear') wheels.push(o);
      if (o.name === 'Rider') rider = o;
    });
    if (NR.ANIME) animeify(THREE, m);
    // cap + jacket share the rider's origin (the hip): parent them to the rider so they follow its lean / tuck
    if (rider) for (const g of gear) { const node = g.children[0] || g; rider.attach(node); }
    return { root, lean, wheels, rider };
  };
})();
