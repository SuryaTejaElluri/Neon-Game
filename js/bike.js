// =====================================================================
// Shared by the lobby (index.html) and the race (game.html):
//  - player profile (saved in the browser)
//  - loading the bikes + riders on demand (models/bikes/*.glb.js, models/riders/*.glb.js)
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
    def('outfit', 'none'); def('buddy', 'none');
    for (const k of ['jacket', 'cap']) if (p[k]) { delete p[k]; changed = true; }            // (jackets became outfits, caps left with the year 2026)
    def('trail', 'lightcore');
    def('feed', 'standard');
    if (changed) NR.saveProfile(p);
    return p;
  };
  NR.saveProfile = function (p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} };

  // ---------------- Minimal GLB reader for our own exported models. Two kinds: plain colours (blender/build_models.py)
  // and painted (tools/make-models.js): one picture for the whole bike, a second one for what glows, and small
  // whole numbers instead of decimals (a third of the download). root.userData.ready: the pictures are decoded.
  NR.parseGLB = function (THREE, b64) {
    const text = atob(b64), bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);      // (plain loops here and below: Array.from takes ten times as long, and the picture stands still meanwhile)
    const buf = bytes.buffer, dv = new DataView(buf);
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const TYPE = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array };
    const accessor = (i, plain) => {
      const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
      const T = TYPE[a.componentType], n = a.count * COMP[a.type];
      const start = (bv.byteOffset || 0) + (a.byteOffset || 0), raw = new T(bin.slice(start, start + n * T.BYTES_PER_ELEMENT));
      if (!a.normalized || plain) return raw;                                    // whole numbers standing for -1..1 (or 0..1), times `scale`
      const k = (a.extras && a.extras.scale || 1) / (T === Int16Array ? 32767 : T === Uint16Array ? 65535 : T === Int8Array ? 127 : 255);
      const out = new Float32Array(raw.length); for (let i = 0; i < out.length; i++) out[i] = raw[i] * k; return out;
    };
    const ready = [], textures = (json.textures || []).map(t => {
      const im = json.images[t.source], bv = json.bufferViews[im.bufferView], img = new Image(), tex = new THREE.Texture(img);
      const url = URL.createObjectURL(new Blob([bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)], { type: im.mimeType }));
      tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      img.src = url;
      ready.push(img.decode().then(() => { tex.needsUpdate = true; URL.revokeObjectURL(url); }));
      return tex;
    });
    const mats = (json.materials || []).map(m => {
      const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1];
      if (m.extensions && m.extensions.KHR_materials_unlit) {           // neon in the bike's own colour
        const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false });
        neon.name = m.name; return neon;
      }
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
      if (p.baseColorTexture) mat.map = textures[p.baseColorTexture.index];
      if (m.emissiveTexture) mat.emissiveMap = textures[m.emissiveTexture.index];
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
        if (pr.attributes.TEXCOORD_0 !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(accessor(pr.attributes.TEXCOORD_0), 2));
        if (pr.attributes.JOINTS_0 !== undefined) {                      // which bones carry each point, and how much
          geo.setAttribute('skinIndex', new THREE.BufferAttribute(accessor(pr.attributes.JOINTS_0), 4));
          geo.setAttribute('skinWeight', new THREE.BufferAttribute(accessor(pr.attributes.WEIGHTS_0, true), 4, true));
        }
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
    root.userData.ready = ready.length ? Promise.all(ready) : null;
    if (json.extras && json.extras.bind) root.userData.bind = json.extras.bind;      // a rider: his bones in the pose he was modelled in
    if (json.extras && json.extras.floats) root.userData.floats = true;             // a bike without wheels
    return root;
  };

  // ---------------- Model files, loaded on demand: models/bikes/<id>.glb.js, models/riders/<id>.glb.js
  // (script tags, so it also works when the game is opened by double-click / file://)
  // A file that did not arrive is asked for twice more; if that fails as well, the next time somebody wants it is a fresh start
  // (it used to be remembered as missing, so an outfit could stay invisible until the page was opened again).
  const cache = {};
  NR.loadModel = function (THREE, kind, id) {          // kind: 'bike' | 'rider' | 'outfit' -> Promise<prototype>
    const key = kind + ':' + id, again = ms => e => new Promise(r => setTimeout(r, ms)).then(() => fetchModel(THREE, kind, id));
    if (!cache[key]) { cache[key] = fetchModel(THREE, kind, id).catch(again(500)).catch(again(1500)); cache[key].catch(() => { delete cache[key]; }); }
    return cache[key];
  };
  function fetchModel(THREE, kind, id) {
    const key = kind + ':' + id;
    return new Promise((resolve, reject) => {
      const done = () => {
        const b64 = window.NR_MODELS && window.NR_MODELS[key];
        if (!b64) return reject(new Error('missing model ' + key));
        delete window.NR_MODELS[key];                  // free the text once parsed
        const root = NR.parseGLB(THREE, b64), wait = root.userData.ready;
        delete root.userData.ready;                    // (copies of the model copy its userData)
        resolve(wait ? wait.then(() => root) : root);
      };
      if (window.NR_MODELS && window.NR_MODELS[key]) return done();
      const s = document.createElement('script');
      s.src = `models/${kind}s/${id}.glb.js`;
      s.onload = done; s.onerror = () => { s.remove(); reject(new Error('could not load ' + s.src)); };
      document.head.appendChild(s);
    });
  }
  // Loads a bike + rider pair -> Promise<{bike, rider}> (falls back to the defaults if an id is unknown)
  NR.loadPair = function (THREE, bikeId, riderId) {
    const C = window.NRCatalog;
    const b = C ? C.validBike(bikeId) : bikeId, r = C ? C.validRider(riderId) : riderId;
    return Promise.all([NR.loadModel(THREE, 'bike', b), NR.loadModel(THREE, 'rider', r)]).then(([bike, rider]) => ({ bike, rider }));
  };
  // Everything he wears: g = { bike, rider, outfit } ids -> Promise<{bike, rider, outfit, missing}> (outfit null for 'none';
  // missing: ids of clothes that could not be loaded).
  // One outfit fits every rider (they share a skeleton, js/rider.js): models/outfits/<outfit>.glb.js
  NR.loadGear = function (THREE, g) {
    const C = window.NRCatalog;
    const r = C ? C.validRider(g.rider) : g.rider;
    const outfit = C ? C.validOutfit(g.outfit) : (g.outfit || 'none');
    const missing = [], opt = (kind, id) => id === 'none' ? Promise.resolve(null) : NR.loadModel(THREE, kind, id).catch(() => { missing.push([kind, id]); return null; });
    return Promise.all([NR.loadPair(THREE, g.bike, r), opt('outfit', outfit)])
      .then(([pair, outfitM]) => ({ bike: pair.bike, rider: pair.rider, outfit: outfitM, missing }));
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
  // Outline = the same mesh drawn again, back faces only, pushed out along its normals (constant width on screen).
  // A zoomed-in camera (the crash replay) would blow the line up: beyond `zoomCap` (the lobby's zoom) it stays as it is.
  const zoomCap = NR.zoomCap = { value: 2.4 };
  function outlineMat(THREE, color, round, bones, wide) {           // (no color: each point brings its own, `ink`; bones: a material of its own, or the renderer would switch programs back and forth)
    const key = (color ? color.getHexString() : 'own') + (round ? 'r' : '') + (bones ? 'b' : '') + (wide ? 'w' : '');
    if (!outlineMats[key]) outlineMats[key] = new THREE.ShaderMaterial({
      uniforms: { col: { value: color }, zoomCap },
      vertexShader: `#include <common>
        ${color ? '' : 'attribute vec3 ink; varying vec3 vInk;'}
        uniform float zoomCap;
        #include <skinning_pars_vertex>
        ${round ? 'attribute vec3 away;' : '#define away normal'}
        void main(){ vec3 objectNormal = away, transformed = position;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        vec3 n = normalize(normalMatrix * objectNormal); mv.xyz += n * ${wide ? '(0.035 + 0.0060 * max(-mv.z, 1.0))' : '0.0032 * max(-mv.z, 1.0)'} * min(1.0, zoomCap / projectionMatrix[1][1]);
        ${color ? '' : 'vInk = ink;'}
        gl_Position = projectionMatrix * mv;
        ${wide ? 'vec4 b = projectionMatrix * vec4(mv.xyz * (1.0 + 1.3 / max(-mv.z, 1.0)), 1.0); gl_Position.z = b.z / b.w * gl_Position.w;' : ''} }`,      // (wide: at the same spot of the picture, but behind the whole bike. Only what looks out around it is seen)
      fragmentShader: color ? `uniform vec3 col; void main(){ gl_FragColor = vec4(col, 1.0); }` : `varying vec3 vInk; void main(){ gl_FragColor = vec4(vInk, 1.0); }`,
      side: THREE.BackSide,
    });
    return outlineMats[key];
  }
  // Team matches: a line in the colour of his side runs around bike and rider, so that you see from far away who it is. The bike itself
  // stays as he made it, ink lines and all. (inks: the meshes that draw those; the new line is a copy of each. Returns the copies)
  NR.teamLine = function (THREE, inks, hex) {
    const c = new THREE.Color(hex).convertLinearToSRGB();
    return inks.map(o => {
      const mat = outlineMat(THREE, c, !!o.geometry.attributes.away, !!o.isSkinnedMesh, true), e = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mat) : new THREE.Mesh(o.geometry, mat);
      if (o.isSkinnedMesh) { e.bindMode = o.bindMode; e.bind(o.skeleton, o.bindMatrix); e.boundingSphere = o.boundingSphere; e.boundingBox = o.boundingBox; }
      e.raycast = () => {}; o.parent.add(e); return e;
    });
  };
  // Painted bikes have hard edges, where each side has its own normal: the line would tear open there. So its points
  // move along the average of all normals at that spot instead ("away").
  function awayOf(THREE, geo) {
    const P = geo.attributes.position, N = geo.attributes.normal, id = new Map(), at = new Int32Array(P.count), sum = [], q = v => Math.round(v * 4000) + 8192;
    for (let i = 0; i < P.count; i++) {
      const k = (q(P.getX(i)) * 16384 + q(P.getY(i))) * 16384 + q(P.getZ(i)); let j = id.get(k);
      if (j === undefined) { id.set(k, j = sum.length); sum.push(0, 0, 0); }
      at[i] = j; sum[j] += N.getX(i); sum[j + 1] += N.getY(i); sum[j + 2] += N.getZ(i);
    }
    const out = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const j = at[i], l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]), own = l < 0.05; for (let c = 0; c < 3; c++) out[i * 3 + c] = own ? N.getComponent(i, c) : sum[j + c] / l; }
    geo.setAttribute('away', new THREE.BufferAttribute(out, 3));
  }
  // Painted bikes: the picture is shown as it was drawn, in three flat steps of light that always come from above the
  // camera's shoulder, so they look like the same drawing in the lobby, the garage and on every map. What glows stays bright.
  // `you` (the rider and his outfit): white in the glow picture shines in the player's colour, red in its own; leather
  // gets a sheen, and a thin rim of light sets him off from the background.
  // (Clothes that have nothing that glows get a black glow picture: so all of them share one program, and the first one of them makes nobody wait.)
  let dark = null;
  function paintMat(THREE, src, you) {
    if (you && !dark) { dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.colorSpace = THREE.SRGBColorSpace; dark.needsUpdate = true; }
    const m = new THREE.MeshBasicMaterial({ map: src.map, toneMapped: false }), glow = src.emissiveMap || (you ? dark : null);
    m.onBeforeCompile = s => {
      if (glow) s.uniforms.glowMap = { value: glow };
      if (you) s.uniforms.you = { value: you };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace;').replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_SKINNING
          vFace = transformedNormal;
        #else
          vFace = normalMatrix * normal;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace;' + (glow ? 'uniform sampler2D glowMap;' : '') + (you ? 'uniform vec3 you;' : ''))
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 f = normalize(vFace); float l = dot(f, vec3(-0.30, 0.78, 0.55));
          vec3 step3 = mix(vec3(0.36, 0.38, 0.50), mix(vec3(0.68, 0.71, 0.80), vec3(1.0), smoothstep(0.26, 0.29, l)), smoothstep(-0.20, -0.17, l));
          step3 += smoothstep(0.93, 0.945, l) * 0.16;
          ${glow && !you ? 'vec3 g = texture2D(glowMap, vMapUv).rgb; step3 = mix(step3, vec3(1.0), smoothstep(0.02, 0.3, max(g.r, max(g.g, g.b))));' : ''}
          ${you ? `
          ${glow ? 'vec3 g = texture2D(glowMap, vMapUv).rgb;' : 'vec3 g = vec3(0.0);'} float mine = smoothstep(0.55, 0.85, g.g), own = smoothstep(0.1, 0.5, g.r - g.g), core = diffuseColor.r;
          vec3 cloth = diffuseColor.rgb * step3 + smoothstep(0.90, 0.92, l) * vec3(0.022, 0.026, 0.036)
            + smoothstep(0.58, 0.63, 1.0 - f.z) * smoothstep(-0.15, 0.2, f.y + 0.3 * abs(f.x)) * (vec3(0.035, 0.045, 0.07) + diffuseColor.rgb * 0.45);
          cloth += you * g.g * (1.0 - g.r + g.g) * 0.42;
          diffuseColor.rgb = mix(mix(cloth, diffuseColor.rgb, own), mix(you, vec3(1.0), core * core * 0.85), mine);` : 'diffuseColor.rgb *= step3;'}`);
    };
    m.customProgramCacheKey = () => 'paint' + (glow ? 1 : 0) + (you ? 1 : 0);
    m.name = src.name; return m;
  }
  // the visor: a dark mirror with a drawn sky in it that slides past as he turns, lit in the player's colour
  function mirrorMat(THREE, you) {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false }); m.name = 'Mirror';
    m.onBeforeCompile = s => {
      s.uniforms.you = { value: you };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace, vEye;').replace('#include <project_vertex>', `#include <project_vertex>
        vEye = mvPosition.xyz;
        #ifdef USE_SKINNING
          vFace = transformedNormal;
        #else
          vFace = normalMatrix * normal;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace, vEye; uniform vec3 you;').replace('#include <map_fragment>', `
        vec3 n = normalize(vFace), e = normalize(vEye), r = reflect(e, n); float h = r.y + 0.10, w = r.x * 0.75 + h * 0.55;
        vec3 c = h < 0.0 ? mix(vec3(0.004, 0.005, 0.010), you * 0.05, smoothstep(-0.7, 0.0, h)) : mix(you * 0.20 + 0.012, vec3(0.008, 0.012, 0.028), smoothstep(0.0, 0.55, h));
        c = mix(c, mix(you, vec3(1.0), 0.35), smoothstep(0.03, 0.008, abs(h - 0.012)) * 0.85);
        c += step(0.0, h) * (smoothstep(0.075, 0.06, abs(w - 0.62)) * 0.30 + smoothstep(0.02, 0.012, abs(w - 0.76)) * 0.22) * mix(you, vec3(1.0), 0.75);
        c += pow(1.0 - clamp(-dot(e, n), 0.0, 1.0), 3.0) * 0.22 * mix(you, vec3(1.0), 0.4);
        diffuseColor.rgb = c;`);
    };
    m.customProgramCacheKey = () => 'mirror'; return m;
  }
  let SKIN_SHADOW = null;      // draws the shadows of everything that hangs on bones. (Shared with the bikes it would be set up anew for every rider in every picture)
  // ---------------- The rider (js/rider.js has his bones). He and his outfit hang on one skeleton; everything
  // painted from the same picture is drawn in one go.
  const joined = new WeakMap();                          // model -> { which pieces: [{ geo, mat }] }, shared by all riders who look alike
  function pieces(THREE, model, names) {
    let of = joined.get(model); if (!of) joined.set(model, of = {}); const key = names ? names.join() : '*'; if (of[key]) return of[key];
    const by = new Map(); for (const node of model.children) if (!names || names.includes(node.name)) node.traverse(o => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o.geometry); } });
    return of[key] = [...by].map(([mat, gs]) => {
      const geo = new THREE.BufferGeometry(), n = gs.reduce((a, g) => a + g.attributes.position.count, 0);
      for (const k of Object.keys(gs[0].attributes)) { const a = gs[0].attributes[k], out = new a.array.constructor(n * a.itemSize); let p = 0; for (const g of gs) { out.set(g.attributes[k].array, p); p += g.attributes[k].array.length; } geo.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); }
      const idx = new Uint16Array(gs.reduce((a, g) => a + g.index.count, 0)); let p = 0, base = 0; for (const g of gs) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[p++] = I[i] + base; base += g.attributes.position.count; }
      geo.setIndex(new THREE.BufferAttribute(idx, 1)); if (mat.name === 'Suit') awayOf(THREE, geo); return { geo, mat };
    });
  }
  function dressRider(THREE, pair, hex) {
    const R = NR.Rider, node = new THREE.Group(), inv = R.BONES.map((_, i) => new THREE.Matrix4().fromArray(pair.rider.userData.bind, i * 16).invert());
    const bones = R.BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }), skeleton = new THREE.Skeleton(bones, inv);      // (not part of the scene: they live in the rider's own space)
    const you = new THREE.Color(hex).lerp(new THREE.Color(1, 1, 1), 0.1).multiplyScalar(1.3), still = new THREE.Matrix4(), size = new THREE.Sphere(new THREE.Vector3(-0.05, 1.25, 0), 1.2), box = new THREE.Box3(new THREE.Vector3(-0.8, 0.45, -0.62), new THREE.Vector3(0.6, 2.05, 0.62));
    const add = (geo, mat) => { const o = new THREE.SkinnedMesh(geo, mat); o.customDepthMaterial = SKIN_SHADOW || (SKIN_SHADOW = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); o.bindMode = THREE.DetachedBindMode; o.bind(skeleton, still); o.boundingSphere = size; o.boundingBox = box; o.raycast = () => {}; o.castShadow = !mat.isShaderMaterial; node.add(o); };
    // an outfit replaces his whole suit, and brings headgear of its own
    const own = pair.outfit && pair.outfit.children.some(n => n.name === 'Helmet'), hat = ['Helmet', 'Visor'];
    const wear = [[pair.rider, [...(pair.outfit ? [] : ['Body', 'Top']), ...(own ? [] : hat)]], [pair.outfit, ['Outfit', ...hat]]];
    for (const [model, names] of wear) if (model && !(names && !names.length)) for (const { geo, mat } of pieces(THREE, model, names)) {
      if (mat.name === 'Mirror') { add(geo, mirrorMat(THREE, you)); continue; }
      add(geo, mat.map ? paintMat(THREE, mat, you) : mat); if (NR.ANIME && mat.name === 'Suit') add(geo, outlineMat(THREE, new THREE.Color(0x05060c), true, true));
    }
    node.name = 'Rider'; node.userData = { skeleton, bones, frames: new Float32Array(R.BONES.length * 16), fit: pair.bike.userData.fit || null, floats: pair.bike.userData.floats && !CALM ? 1 + Math.random() * 6 : 0 };
    NR.ride(node, {}); return node;
  }
  // puts him into a pose (see js/rider.js). Costs next to nothing: 17 small matrices. noHead: you look out of his eyes.
  // A bike that floats goes up and down a little under him, never two of them together.
  const CALM = !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, HEAD = NR.Rider ? NR.Rider.BONES.indexOf('head') * 16 : 0;
  NR.ride = function (rider, o) {
    const d = rider && rider.userData; if (!d || !d.bones) return; NR.Rider.pose(d.fit, o, d.frames);
    if (o.noHead) { d.headAt = d.headAt || new Float32Array(16); d.headAt.set(d.frames.subarray(HEAD, HEAD + 16)); d.frames.fill(0, HEAD, HEAD + 12); }
    for (let i = 0; i < d.bones.length; i++) d.bones[i].matrixWorld.fromArray(d.frames, i * 16);
    if (d.floats && rider.parent) { const t = performance.now() * 0.001 + d.floats, b = rider.parent; b.position.y = 0.03 * Math.sin(t * 2.3); b.rotation.z = 0.009 * Math.sin(t * 1.7 + 1); }
  };
  // where his eyes are, in the leaning bike's own space (after NR.ride)
  NR.eyesOf = function (rider, v) {
    const d = rider.userData, f = d.frames, src = f[HEAD] || f[HEAD + 1] ? f.subarray(HEAD, HEAD + 16) : d.headAt || f; const x = 0.07, y = 0.105;
    return v.set(src[0] * x + src[4] * y + src[12], src[1] * x + src[5] * y + src[13], src[2] * x + src[6] * y + src[14]);
  };
  function animeify(THREE, m) {
    const cache = new Map(), meshes = [];
    m.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
      const src = o.material;
      if (src.isMeshBasicMaterial || src.transparent) continue;      // neon glow + glass stay as they are
      let toon = cache.get(src);
      if (!toon) {
        if (src.map) toon = paintMat(THREE, src);
        else {
          toon = new THREE.MeshToonMaterial({ color: src.color.clone(), gradientMap: ramp(THREE) });
          if (src.emissive) { toon.emissive.copy(src.emissive); toon.emissiveIntensity = src.emissiveIntensity; }
          toon.name = src.name;
        }
        cache.set(src, toon);
      }
      o.material = toon;
      if (!o.geometry.attributes.normal || src.name === 'ArtFine') continue;      // (ArtFine: small parts, an outline would swallow them)
      const painted = !!src.map; if (painted && !o.geometry.attributes.away) awayOf(THREE, o.geometry);
      const ink = painted ? new THREE.Color(0x05060c) : src.color.clone().multiplyScalar(0.22).lerp(new THREE.Color(0x0b0d1a), 0.55);
      const line = new THREE.Mesh(o.geometry, outlineMat(THREE, ink, painted));
      line.raycast = () => {}; line.name = '';
      o.add(line);
    }
  }

  // ---------------- One bike, few pieces. A bike is modelled in up to 17 parts, one for every colour on it, each drawn a second time for
  // the ink line and a third time for the shadow: over 50 things to draw for one bike. Every one of them costs the processor time, so
  // with six riders that was most of the work of a picture. Here the parts that move together become one piece each (frame, front
  // wheel, back wheel) and every point carries its colour. It looks exactly the same. Bikes that look alike share all of it.
  const joinedBikes = new WeakMap(); let plainMat = null, neonMat = null;
  function joinBike(THREE, proto, root, hex) {
    const wheels = []; root.traverse(o => { if (o.name === 'WheelFront' || o.name === 'WheelRear') wheels.push(o); });
    let of = joinedBikes.get(proto); if (!of) joinedBikes.set(proto, of = {});
    const parts = [root, ...wheels], own = o => { for (let p = o; p; p = p.parent) if (p !== root && wheels.includes(p)) return p; return root; };
    const all = []; root.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial) all.push(o); });
    if (!of[hex] && !of['*']) {
      root.updateMatrixWorld(true);
      const mine = all.some(o => ['Paint', 'Glow', 'Visor'].includes(o.material.name));          // in the player's colour?
      of[mine ? hex : '*'] = parts.map(part => {
        const by = new Map(), inv = new THREE.Matrix4().copy(part.matrixWorld).invert();
        for (const o of all) if (own(o) === part) {
          const m = o.material, line = o.children.find(c => c.isMesh && c.material.isShaderMaterial), solid = !m.transparent && !m.isMeshBasicMaterial || !!m.map;
          const key = m.map ? 'map' + m.map.uuid : m.transparent || m.emissive && m.emissive.getHex() ? m.uuid : m.isMeshBasicMaterial ? 'neon' + m.toneMapped : 'plain';
          if (!by.has(key)) by.set(key, { key, mat: m, solid, list: [] }); by.get(key).list.push({ o, line });
        }
        return [...by.values()].map(({ key, mat, solid, list }) => {
          list.sort((a, b) => !!b.line - !!a.line);                                               // (what gets a line comes first)
          const tint = key === 'plain' || key.startsWith('neon'), N = list.reduce((a, e) => a + e.o.geometry.attributes.position.count, 0), T = list.reduce((a, e) => a + (e.o.geometry.index || e.o.geometry.attributes.position).count, 0);
          const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = mat.map ? new Float32Array(N * 2) : null, col = tint ? new Float32Array(N * 3) : null;
          const round = !!mat.map, extra = list[0].line ? new Float32Array(N * 3) : null, idx = N > 65535 ? new Uint32Array(T) : new Uint16Array(T); let v = 0, t = 0, lines = 0;
          const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), a = new THREE.Vector3();
          for (const { o, line } of list) {
            const g = o.geometry, P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv, W = g.attributes.away, I = g.index, c = o.material.color, ink = line && line.material.uniforms.col.value;
            M.multiplyMatrices(inv, o.matrixWorld); NM.getNormalMatrix(M); const flip = M.determinant() < 0, n = I ? I.count : P.count;
            for (let i = 0; i < P.count; i++) {
              const k = (v + i) * 3; a.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, k);
              if (Q) a.fromBufferAttribute(Q, i).applyMatrix3(NM).normalize().toArray(nor, k);
              if (uv && U) { uv[(v + i) * 2] = U.getX(i); uv[(v + i) * 2 + 1] = U.getY(i); }
              if (col) c.toArray(col, k);
              if (line) { if (round) a.fromBufferAttribute(W, i).applyMatrix3(NM).normalize().toArray(extra, k); else ink.toArray(extra, k); }
            }
            for (let i = 0; i < n; i++) { const j = flip ? i - i % 3 + 2 - i % 3 : i; idx[t + i] = v + (I ? I.getX(j) : j); }
            v += P.count; t += n; if (line) lines = t;
          }
          const geo = new THREE.BufferGeometry(), attr = (k, arr, size = 3) => arr && geo.setAttribute(k, new THREE.BufferAttribute(arr, size));
          attr('position', pos); attr('normal', nor); attr('uv', uv, 2); attr('color', col); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
          const out = { geo, solid, mat: key === 'plain' ? plainMat || (plainMat = Object.assign(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp(THREE) }), { name: 'Plain' }))
            : key === 'neonfalse' ? neonMat || (neonMat = Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { name: 'Neon' })) : mat };
          if (key === 'neontrue') { out.mat = new THREE.MeshBasicMaterial({ vertexColors: true }); out.mat.name = 'Neon'; }
          if (lines) {                                                                            // the line: the same points, drawn as far as they have one
            const L = new THREE.BufferGeometry(); L.setAttribute('position', geo.attributes.position); L.setAttribute('normal', geo.attributes.normal); L.setAttribute(round ? 'away' : 'ink', new THREE.BufferAttribute(extra, 3));
            L.setIndex(geo.index); L.setDrawRange(0, lines); L.boundingSphere = geo.boundingSphere; out.line = L; out.lineMat = outlineMat(THREE, round ? new THREE.Color(0x05060c) : null, round);
          }
          return out;
        });
      });
    }
    for (const o of all) o.removeFromParent();
    (of[hex] || of['*']).forEach((list, i) => {
      for (const p of list) {
        const o = new THREE.Mesh(p.geo, p.mat); o.name = i ? '' : 'Frame'; o.castShadow = p.solid; parts[i].add(o);      // (neon and glass throw no shadow)
        if (p.line) { const l = new THREE.Mesh(p.line, p.lineMat); l.raycast = () => {}; o.add(l); }
      }
    });
  }

  // ---------------- A bike + rider in a player's colour
  // pair = { bike, rider } prototypes from NR.loadPair, or { bike, rider, outfit } from NR.loadGear.
  // Returns { root, lean, wheels, rider }. root is NOT added to any scene. asParts: every part by itself (see joinBike)
  NR.makeBike = function (THREE, pair, hex, asParts) {
    if (!pair.bike) pair = { bike: pair, rider: null };   // old single-model form
    const proto = new THREE.Group();
    proto.add(pair.bike.clone(true));
    const modern = pair.rider && pair.rider.userData.bind;                              // (a rider with bones)
    if (pair.rider && !modern) proto.add(pair.rider.clone(true));
    const gear = [];
    if (!modern && pair.outfit) { const g = pair.outfit.clone(true); proto.add(g); gear.push(g); }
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
    if (NR.ANIME) { animeify(THREE, m); if (modern && !asParts) joinBike(THREE, pair.bike, m.children[0], hex); }
    if (modern) { rider = dressRider(THREE, pair, hex); m.add(rider); }
    // the outfit shares the rider's origin (the hip): parent it to the rider so that it follows his lean / tuck
    if (rider && !modern) for (const g of gear) { const node = g.children[0] || g; rider.attach(node); }
    return { root, lean, wheels, rider };
  };
  // Everything a scene can show goes to the graphics card now, behind the loading screen: shaders compiled, pictures sent over,
  // all of it drawn once. Otherwise each thing does that the first time it comes into view, which is a stutter. In small
  // steps (pause: () -> Promise), so the loading screen keeps moving. more: pictures that are not on anything yet.
  NR.warmUp = async function (THREE, renderer, scene, camera, pause, more = []) {
    await pause(); await pause();
    const shown = [], far = [], none = [], show = [], tex = new Set(more), add = v => { if (v && v.isTexture) tex.add(v); };
    scene.traverse(o => {
      if (!o.visible) { o.visible = true; shown.push(o); }              // hidden for now (ghost bubbles, power icons ...): in for the warm-up
      if (o.frustumCulled) { o.frustumCulled = false; far.push(o); }    // and what the camera doesn't see from here, shadows included
      if (o.userData.warmUp) show.push(o.userData.warmUp);              // a trail has nothing to draw yet: it shows a piece of itself (js/trails3d.js)
      const g = o.geometry, own = o.parent && o.parent.userData.warmUp;  // empty for now (sparks ...): one of them, or the card would meet it in the race
      if (o.isInstancedMesh && !o.count) { o.count = 1; none.push(() => { o.count = 0; }); } else if (g && !own && g.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; none.push(() => { g.instanceCount = 0; }); } else if (g && !own && g.drawRange.count === 0) { const s = g.drawRange.start; g.setDrawRange(0, 3); none.push(() => g.setDrawRange(s, 0)); }
      for (const m of [].concat(o.material || [])) { if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;      // (three.js draws these twice, and looks up their shader again twice a picture)
        for (const k in m) add(m[k]); if (m.uniforms) for (const k in m.uniforms) add(m.uniforms[k] && m.uniforms[k].value); }
    });
    try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) {}
    let n = 0; for (const t of tex) { try { renderer.initTexture(t); } catch (e) {} if (++n % 6 === 0) await pause(); }
    await pause(); for (const f of show) f(true); try { renderer.render(scene, camera); } catch (e) { console.warn('warm-up', e); }      // one real frame: the shadow pass and anything left over
    for (const f of show) f(false); for (const f of none) f();
    for (const o of shown) o.visible = false; for (const o of far) o.frustumCulled = true;
  };
  // A shape with fewer corners: corners closer together than `cell` metres become one (those with other paint stay apart). Good for things so far away that
  // a cell is no bigger than a dot. to: a matrix that moves it. line: an ink outline. A corner goes to the middle of everything in its cell, whatever its paint: so the
  // outline of a shape and the shape itself still lie on the same points. The two sides of a thin plate stay two (they look different ways), or the outline would cover the paint
  function lighter(THREE, geo, cell, to, line) {
    const A = geo.attributes, P = A.position, U = line ? null : A.uv, C = line ? null : A.color, Q = A.normal, mid = new Map(), n = P.count, I = geo.index, m = I ? I.count : n, key = new Map(), as = new Int32Array(n), first = [], sum = [], v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const c = ((Math.round(P.getX(i) / cell) + 512) * 1024 + Math.round(P.getY(i) / cell) + 512) * 1024 + Math.round(P.getZ(i) / cell) + 512 + (Q ? (Q.getX(i) > 0 ? 1 : 0) + (Q.getY(i) > 0 ? 2 : 0) + (Q.getZ(i) > 0 ? 4 : 0) : 0) * 1073741824, k = c * 256 + (U ? (Math.floor(U.getX(i) * 14) & 15) * 16 + (Math.floor(U.getY(i) * 14) & 15) : C ? Math.round(C.getX(i) * 5) * 36 + Math.round(C.getY(i) * 5) * 6 + Math.round(C.getZ(i) * 5) : 0);
      let q = key.get(k); if (q === undefined) { key.set(k, q = first.length); first.push(i); let s = mid.get(c); if (!s) mid.set(c, s = [0, 0, 0, 0]); sum.push(s); } as[i] = q; const s = sum[q]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++;
    }
    const out = new THREE.BufferGeometry(), idx = [], seen = new Set(), N = first.length; for (let i = 0; i < m; i += 3) { const a = as[I ? I.getX(i) : i], b = as[I ? I.getX(i + 1) : i + 1], c = as[I ? I.getX(i + 2) : i + 2]; if (a === b || b === c || a === c) continue; const k = Math.min(a, b, c) * N * N + Math.max(a, b, c) * N + a + b + c; if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c); }
    for (const k in A) { const a = A[k], s = a.itemSize, d = new a.array.constructor(N * s), T = a.array; for (let i = 0; i < N; i++) for (let j = 0; j < s; j++) d[i * s + j] = a.isInterleavedBufferAttribute ? a.getComponent(first[i], j) : T[first[i] * s + j]; out.setAttribute(k, new THREE.BufferAttribute(d, s, a.normalized)); }
    const o = out.attributes.position; for (let i = 0; i < N; i++) o.setXYZ(i, sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]);
    for (const k of ['ink', 'away']) { const a = A[k], b = out.attributes[k]; if (!a || a.itemSize !== 3) continue; const t = new Float32Array(N * 4); for (let i = 0; i < n; i++) { const q = as[i] * 4, x = a.getX(i), y = a.getY(i), z = a.getZ(i); t[q] += x; t[q + 1] += y; t[q + 2] += z; t[q + 3]++; } for (let i = 0; i < N; i++) { const c = t[i * 4 + 3]; b.setXYZ(i, t[i * 4] / c, t[i * 4 + 1] / c, t[i * 4 + 2] / c); } }          // (which way an outline goes: on average)
    if (to) { o.applyMatrix4(to); const q = new THREE.Matrix3().getNormalMatrix(to); for (const k of ['normal', 'ink', 'away']) { const a = out.attributes[k]; if (a && a.itemSize === 3) for (let i = 0; i < N; i++) { v.fromBufferAttribute(a, i); const l = v.length(); if (l > 1e-6) { v.applyMatrix3(q).setLength(l); a.setXYZ(i, v.x, v.y, v.z); } } } }
    out.setIndex(idx); return out;
  }
  function together(THREE, list) {                                   // several shapes with the same paint: one
    if (list.length === 1) return list[0]; const out = new THREE.BufferGeometry(), idx = []; let at = 0; for (const g of list) { const I = g.index; for (let i = 0; i < I.count; i++) idx.push(I.getX(i) + at); at += g.attributes.position.count; }
    for (const k in list[0].attributes) { const a = list[0].attributes[k], d = new a.array.constructor(at * a.itemSize); let o = 0; for (const g of list) { d.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize, a.normalized)); }
    out.setIndex(idx); return out;
  }
  // The same bike with its rider for far away (50 m and more): a tenth of the corners, and one piece per paint instead of a dozen. A rider on the horizon is
  // 40 dots high, but he used to cost as much as you do. lines: the ink outlines among its parts
  // -> { near: the parts it stands in for, far: its own, farLines: those of them that are outlines, dispose() }. All of them hang in `lean`, so they move with the bike
  NR.farBike = function (THREE, lean, lines) {
    lean.updateWorldMatrix(true, true); const inv = lean.matrixWorld.clone().invert(), by = new Map(), near = [], far = [], farLines = [], CELL = 0.06;
    const add = (o, m, line) => { o.castShadow = o.receiveShadow = false; o.visible = false; o.raycast = () => {}; o.renderOrder = m.renderOrder; o.frustumCulled = m.frustumCulled; far.push(o); if (line) farLines.push(o); };
    const skins = []; lean.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry.attributes.position) return; near.push(o); if (o.isSkinnedMesh) { skins.push(o); return; }
      const k = o.material.uuid + Object.keys(o.geometry.attributes).sort().join(), g = by.get(k) || by.set(k, []).get(k); g.push(o);
    });
    for (const l of by.values()) { const g = together(THREE, l.map(o => lighter(THREE, o.geometry, CELL, inv.clone().multiply(o.matrixWorld), lines.includes(o)))), m = new THREE.Mesh(g, l[0].material); add(m, l[0], lines.includes(l[0])); lean.add(m); }
    for (const o of skins) { const s = new THREE.SkinnedMesh(lighter(THREE, o.geometry, CELL, null, lines.includes(o)), o.material); s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); s.bindMode = o.bindMode; s.bind(o.skeleton, o.bindMatrix); add(s, o, lines.includes(o)); o.parent.add(s); }
    return { near, far, farLines, dispose() { for (const o of far) o.geometry.dispose(); } };
  };
  // takes a bike away for good (another one was picked) and frees the little table its rider's bones live in
  NR.dropBike = function (m) {
    if (m.away) m.away.dispose();
    m.root.removeFromParent();
    if (m.rider && m.rider.userData.skeleton) m.rider.userData.skeleton.dispose();
  };
})();
