// =====================================================================
// Photographs a bike and its rider, cut out (see-through background), for the loading screens (js/loader.js): your own
// biker, and in a race everyone on the start line. Uses the renderer the page already has: no second graphics context,
// and the same shaders as the game.
//   ctx = { THREE, renderer, scene, key }     key (optional): a light that is moved to the camera's shoulder for the picture
//   NRSnap.shoot(ctx, bike, view, h) -> canvas, h pixels high      bike: from NR.makeBike     view: a name in VIEWS
//   NRSnap.trail(ctx, id, color, h) -> canvas                       a light trail that repeats without a seam
//   NRSnap.album(ctx, bike, look) -> { jobs, save }                 your own biker for the loading screens: run the jobs (one
//                                                                   picture each), then save() keeps them in this browser
//   NRSnap.fresh(look) -> true when the pictures kept in this browser show exactly this look
// It draws on the page's own canvas, so take pictures right before the page draws its next frame.
// =====================================================================
(function () {
  'use strict';
  const LAYER = 9, KEY = 'nr_shots', VERSION = 1;

  // dir: where the camera stands, seen from `at` (metres in the bike's own space: +x forward, +y up, +z its right side),
  // half: half the height of the picture in metres, wide: width / height, fov: the lens, pose: how he sits (js/rider.js),
  // only / skip: 'wheels'. (There is room above his head for the tall hats.)
  const bone = (name, x, y) => (m, v) => { const k = window.NR.Rider.BONES.indexOf(name) * 16, f = m.rider.userData.frames; return v.set(...[0, 1, 2].map(i => f[k + i] * x + f[k + 4 + i] * y + f[k + 12 + i])); };
  const wheel = (m, name) => m.wheels.find(w => w.name === name) || m.wheels[0];
  const VIEWS = {
    side:  { dir: [0, 0.03, 1], at: [0, 1.07, 0], half: 1.13, wide: 1.344, fov: 9, pose: { tuck: 0.7 }, skip: 'wheels' },      // (his wheels are a picture of their own: they turn)
    spin:  { dir: [0, 0, 1], wide: 1, fov: 9, only: 'wheels' },
    chase: { dir: [-1, 0.3, 0.02], at: [0, 1.125, 0], half: 1.075, wide: 0.754, fov: 26, pose: { tuck: 0.8 } },
    full:  { dir: [0.95, 0.1, 0.5], at: [0.05, 1.03, 0], half: 1.13, wide: 0.92, fov: 26, pose: { tuck: 0.5, lean: 0.3 } },
    eyes:  { dir: [1, 0.02, 0.42], at: bone('head', 0.07, 0.1), half: 0.15, wide: 2.1, fov: 26, pose: { tuck: 0.3 } },
    hand:  { dir: [0.55, 0.5, 0.8], at: bone('handR', 0.05, 0), half: 0.2, wide: 1.25, fov: 26 },
    front: { dir: [0.75, 0.12, 0.8], half: 0.5, wide: 1.375, fov: 26 },
    crew:  { dir: [0.8, 0.12, 0.62], at: [0.1, 1.32, 0], half: 0.78, wide: 0.66, fov: 26, pose: { easy: 0.25 } },
    hero:  { dir: [0.95, 0.03, 0.62], at: [0.04, 1.04, 0], half: 1.1, wide: 0.94, fov: 30, pose: { easy: 0.1 } },
  };

  const small = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // Draws what is on our layer twice, on black and on white. Where the two differ, the background shows through:
  // that gives a clean cut-out, soft edges and glow included.
  function cutOut({ THREE, renderer: R, scene }, cam, w, h) {
    const dom = R.domElement, pr = R.getPixelRatio(), k = Math.min(2, dom.width / w, dom.height / h), W = Math.floor(w * k), H = Math.floor(h * k);
    const was = { vp: R.getViewport(new THREE.Vector4()), sc: R.getScissor(new THREE.Vector4()), st: R.getScissorTest(), cc: R.getClearColor(new THREE.Color()), ca: R.getClearAlpha(), bg: scene.background, auto: R.shadowMap.autoUpdate };
    const out = small(w, h), g = out.getContext('2d', { willReadFrequently: true }), got = [];
    scene.background = null; R.shadowMap.autoUpdate = false;
    R.setViewport(0, 0, W / pr, H / pr); R.setScissor(0, 0, W / pr, H / pr); R.setScissorTest(true); g.imageSmoothingQuality = 'high';
    for (const c of [0x000000, 0xffffff]) { R.setClearColor(c, 1); R.render(scene, cam); g.drawImage(dom, 0, dom.height - H, W, H, 0, 0, w, h); got.push(g.getImageData(0, 0, w, h)); }
    R.setViewport(was.vp); R.setScissor(was.sc); R.setScissorTest(was.st); R.setClearColor(was.cc, was.ca); scene.background = was.bg; R.shadowMap.autoUpdate = was.auto;
    const a = got[0].data, b = got[1].data;
    for (let i = 0; i < a.length; i += 4) {
      const o = 255 - (b[i] - a[i] + b[i + 1] - a[i + 1] + b[i + 2] - a[i + 2]) / 3;
      if (o < 3) { a[i] = a[i + 1] = a[i + 2] = a[i + 3] = 0; continue; }
      const f = 255 / o; a[i] = Math.min(255, a[i] * f); a[i + 1] = Math.min(255, a[i + 1] * f); a[i + 2] = Math.min(255, a[i + 2] * f); a[i + 3] = o;
    }
    g.putImageData(got[0], 0, 0); return out;
  }
  const lights = (scene, on) => scene.traverse(o => { if (o.isLight) o.layers[on ? 'enable' : 'disable'](LAYER); });      // the same lights as in the game: the same shaders

  function shoot(ctx, m, view, h) {
    const { THREE, scene, key } = ctx, tall = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y, v = VIEWS[view], w = Math.round(h * v.wide), root = m.root, NR = window.NR, vec = new THREE.Vector3();
    // the scene as it should be for the picture ...
    const was = { scale: root.scale.x, lean: m.lean.rotation.x, line: NR.zoomCap.value, seen: root.visible };
    root.scale.setScalar(1); root.visible = true; m.lean.rotation.x = (v.pose && v.pose.lean) || 0; NR.zoomCap.value = 3.6;      // (bold ink lines, whatever the lens)
    if (m.rider) NR.ride(m.rider, v.pose || {});
    root.updateWorldMatrix(true, true); lights(scene, true);
    m.lean.traverse(o => o.layers[v.only ? 'disable' : 'enable'](LAYER));
    if (v.skip) for (const o of m.wheels) o.traverse(c => c.layers.disable(LAYER));
    if (v.only) wheel(m, 'WheelFront').traverse(c => c.layers.enable(LAYER));
    // ... the camera, in the bike's own space
    const toBike = root.matrixWorld.clone().invert(), here = o => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(toBike);
    const at = v.only ? here(wheel(m, 'WheelFront')) : view === 'front' ? here(wheel(m, 'WheelFront')).add(vec.set(0, 0.08, 0)) : typeof v.at === 'function' ? vec.copy(v.at(m, vec)) : vec.set(...v.at);
    if (typeof v.at === 'function') at.applyMatrix4(m.lean.matrixWorld).applyMatrix4(toBike);
    const cam = new THREE.PerspectiveCamera(v.fov, w / h, 0.05, 60), dir = new THREE.Vector3(...v.dir).normalize(), half = v.half || tall(wheel(m, 'WheelFront')) * 0.51, far = half / Math.tan(v.fov * Math.PI / 360);
    cam.position.copy(at).addScaledVector(dir, far).applyMatrix4(root.matrixWorld); cam.up.set(0, 1, 0).transformDirection(root.matrixWorld); cam.lookAt(at.clone().applyMatrix4(root.matrixWorld));
    cam.layers.set(LAYER); cam.updateMatrixWorld();
    let back; if (key) { back = [key.position.clone(), key.target.position.clone()]; key.position.set(-1.6, 3.4, 1.2).applyMatrix4(cam.matrixWorld); key.target.position.copy(at).applyMatrix4(root.matrixWorld); if (key.parent) key.position.applyMatrix4(key.parent.matrixWorld.clone().invert()); key.updateMatrixWorld(); key.target.updateMatrixWorld(); }
    if (m.rider && m.rider.userData.skeleton) m.rider.userData.skeleton.update();      // (three.js may skip this right after a frame with shadows: he would still sit as before)
    const c = cutOut(ctx, cam, w, h);
    if (v.skip) c.wheels = m.wheels.map(o => {                      // where his wheels belong on the picture: middle (x, y) and height, as parts of its width / height
      const p = o.getWorldPosition(new THREE.Vector3()).project(cam);
      return [(p.x + 1) / 2, (1 - p.y) / 2, tall(o) * 1.02 / 2 / half].map(n => Math.round(n * 1e4) / 1e4);
    });
    // ... and everything back where it was
    if (back) { key.position.copy(back[0]); key.target.position.copy(back[1]); key.updateMatrixWorld(); key.target.updateMatrixWorld(); }
    root.traverse(o => o.layers.disable(LAYER)); lights(scene, false);
    root.scale.setScalar(was.scale); root.visible = was.seen; m.lean.rotation.x = was.lean; NR.zoomCap.value = was.line; root.updateWorldMatrix(true, true);
    return c;
  }

  // A stretch of light trail (LONG metres) whose end runs over into its beginning, so that it can go round for ever
  const LONG = 10, OVER = 1.5, TALL = 1.35;
  function trail(ctx, id, color, h) {
    const { THREE, scene } = ctx, px = h / (TALL + 0.03), w = Math.round(LONG * px), more = Math.round(OVER * px), len = LONG + OVER, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, len, 0, 0, len, TALL, 0, 0, TALL, 0]), 3));
    geo.setAttribute('dist', new THREE.BufferAttribute(new Float32Array([100, 100 + len, 100 + len, 100]), 1)); geo.setAttribute('side', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(geo, window.NRTrails.material(THREE, id, color)), u = mesh.material.uniforms; u.tail.value = 60; u.head.value = 200; u.time.value = 2.35;
    mesh.layers.set(LAYER); mesh.frustumCulled = false; mesh.position.y = 900; scene.add(mesh); lights(scene, true);
    const cam = new THREE.OrthographicCamera(0, len, 900 + TALL + 0.015, 900 - 0.015, -5, 5); cam.layers.set(LAYER); cam.updateMatrixWorld();
    const c = cutOut(ctx, cam, w + more, h); lights(scene, false); mesh.removeFromParent(); geo.dispose(); mesh.material.dispose();
    const g = c.getContext('2d'), a = g.getImageData(0, 0, w + more, h), d = a.data, W = (w + more) * 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < more; x++) {
      const i = y * W + x * 4, j = i + w * 4, k = x / more, p = d[i + 3] * k, q = d[j + 3] * (1 - k), s = p + q || 1;
      for (let n = 0; n < 3; n++) d[i + n] = (d[i + n] * p + d[j + n] * q) / s; d[i + 3] = p + q;
    }
    g.putImageData(a, 0, 0); const out = small(w, h); out.getContext('2d').drawImage(c, 0, 0); return out;
  }

  // ---------------- your own biker, kept in this browser as small pictures
  const SIZES = { side: 484, spin: 210, chase: 645, full: 706, eyes: 400, hand: 400, front: 420 };
  const keyOf = l => [VERSION, l.bike, l.rider, l.cap, l.outfit, l.trail, l.color].join('|');
  const read = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
  const pack = (c, q) => new Promise((ok, no) => c.toBlob(b => {
    if (b && b.type === 'image/webp') return ok(read(b));
    const s = small(Math.round(c.width * 0.55), Math.round(c.height * 0.55)), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height);      // (Safari only writes PNG, which is much bigger)
    s.toBlob(p => (p ? ok(read(p)) : no(new Error('no picture'))), 'image/png');
  }, 'image/webp', q));
  function album(ctx, m, look) {
    const pics = {}, key = keyOf(look), color = look.color; let wheels = null;
    const jobs = Object.keys(SIZES).map(k => () => { const c = shoot(ctx, m, k, SIZES[k]); if (c.wheels) wheels = c.wheels; pics[k] = pack(c, 0.84); });
    jobs.push(() => { pics.trail = pack(trail(ctx, look.trail, color, 120), 0.8); });
    return { jobs, async save() { for (const k in pics) pics[k] = await pics[k]; try { localStorage.setItem(KEY, JSON.stringify({ key, color, wheels, pics })); } catch (e) { localStorage.removeItem(KEY); } } };
  }
  const fresh = look => { try { return (localStorage.getItem(KEY) || '').startsWith('{"key":' + JSON.stringify(keyOf(look)) + ','); } catch (e) { return true; } };

  window.NRSnap = { VIEWS, SIZES, shoot, trail, album, fresh };
})();
