// =====================================================================
// The winners' stand: what everybody sees when a match is over (game.html). A chequered flag sweeps over the screen, and behind it the best three
// stand on their steps with their bikes (teams: the side that won). The result comes in from the right, and right below the stand there is a strip
// for an ad: in a place of its own, away from the buttons, never over anything, and never while somebody is riding.
//
//   const S = NRStand.build(THREE, scene, { map, low, glowTex, crown(b, time), burst(x, y, z), ride(b, time, look), aim(x, z) })      once, while the race loads
//   S.show({ riders: [{ b, place, name, color, you }], team: null | 'us' | 'them' | 'all' }, camera)      the best one first; b: a bike of the race (b.model)
//   S.move(dt, time, camera)      every picture while S.on
//   S.hide(camera)                everything back to where the race wants it
//   NRStand.page({ ribbon, title, color, sub, groups, cols, buttons, day }) -> { el, ad(), paid(n), count(n), area(), close() }      what is written over it
//   NRStand.flag(then) -> Promise      the flag; then() runs while it covers the whole screen
// =====================================================================
(function () {
  'use strict';
  const AT = { x: 44, z: 70 };                                 // where it stands: a free place with the best view: temple, pagoda and moon, or the ship and the lighthouse
  const W = 3.1, D = 2.7, TOP = 0.16, MAX = 6, LOWER = 0.5, CALM = matchMedia('(prefers-reduced-motion: reduce)');
  const MEDAL = { 1: ['#fff0a8', '#ffc93c', '#d98d0b', '#5a3300'], 2: ['#ffffff', '#cfdcee', '#8ea3bf', '#2b3850'], 3: ['#ffd6ae', '#f09a55', '#b75f22', '#4a1f00'] };
  const SIDE = { us: ['#a9e2ff', '#3ea6ff', '#1767d1', '#04244f'], them: ['#ffb7b9', '#ff5a64', '#c3222f', '#4d0208'], all: ['#fff0a8', '#ffc93c', '#d98d0b', '#5a3300'] };
  const LOOK = {                                                // the steps in the colours of the map
    sakura: { side: '#a8284c', low: '#3d0b2b', top: '#fff0d6', trim: '#ffd263', base: '#2a0a2e', glow: '#ff6fae', paper: ['#ff8fc0', '#ffd0e4', '#ffd263', '#ffffff', '#ff5d7a'] },
    harbor: { side: '#3b8bee', low: '#0f2f7c', top: '#f7fcff', trim: '#c9f1ff', base: '#0b1f55', glow: '#5fc4ff', paper: ['#8fdcff', '#ffffff', '#ffd263', '#5fa8ff', '#ff7fb0'] },
  };
  const out = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3), soft = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, rand = (a, b) => a + Math.random() * (b - a);

  function build(THREE, scene, o) {
    const K = LOOK[o.map] || LOOK.harbor, root = new THREE.Group(); root.position.set(AT.x, 0, AT.z); root.visible = false; scene.add(root);
    const col = c => new THREE.Color(c);

    // ---- the steps: a rounded block each, a light plate on top, a shining edge below it, and an ink line around everything, like everything else in the arena
    function slab(w, d, h, r, bev) {                            // stands on y = 0
      const a = w / 2 - bev, b = d / 2 - bev, q = Math.min(r, a, b), s = new THREE.Shape();
      s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
      const g = new THREE.ExtrudeGeometry(s, { depth: h - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return g;
    }
    function shade(g, lo, hi) {                                 // darker towards the floor
      const p = g.attributes.position, c = new Float32Array(p.count * 3), a = col(lo), b = col(hi), t = new THREE.Color(); g.computeBoundingBox(); const h = g.boundingBox.max.y;
      for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, Math.pow(Math.max(0, p.getY(i) / h), 0.8)); c.set([t.r, t.g, t.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
    }
    const bodyGeo = shade(slab(W, D, 1, 0.42, 0), K.low, K.side), topGeo = slab(W + 0.14, D + 0.14, TOP, 0.46, 0.05), edgeGeo = slab(W + 0.07, D + 0.07, 0.07, 0.44, 0);
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, emissive: col(K.side), emissiveIntensity: 0.2 }), topMat = new THREE.MeshStandardMaterial({ color: K.top, roughness: 0.34, emissive: col(K.top), emissiveIntensity: 0.1 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: K.trim }), inkMat = new THREE.MeshBasicMaterial({ color: '#0a0d26', side: THREE.BackSide });
    const plateGeo = new THREE.PlaneGeometry(1, 1), steps = [];
    for (let i = 0; i < MAX; i++) {
      const g = new THREE.Group(), body = new THREE.Mesh(bodyGeo, bodyMat), top = new THREE.Mesh(topGeo, topMat), edge = new THREE.Mesh(edgeGeo, edgeMat), ink = new THREE.Mesh(bodyGeo, inkMat), ink2 = new THREE.Mesh(topGeo, inkMat);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      for (const m of [body, top]) { m.castShadow = !o.low; m.receiveShadow = true; }
      ink.scale.set((W + 0.1) / W, 1, (D + 0.1) / D); ink2.scale.set(1.032, 1.35, 1.036); g.add(body, top, edge, ink, ink2, plate); root.add(g); steps.push({ g, body, top, edge, ink, ink2, plate, cv, tex });
    }
    const baseGeo = slab(1, 1, 0.2, 0.06, 0), base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ color: K.base, roughness: 0.3, metalness: 0.25, emissive: col(K.base), emissiveIntensity: 0.4 })), rim = new THREE.Mesh(baseGeo, edgeMat); base.receiveShadow = true; root.add(base, rim);
    const glow = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ map: o.glowTex, color: K.glow, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; root.add(glow);

    // ---- two beams of light that swing slowly, from behind the stand
    const ray = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
    const rays = [-1, 1].map(s => { const g = new THREE.ConeGeometry(2.6, 19, 20, 1, true); g.rotateX(Math.PI); g.translate(0, 9.5, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ray, color: s < 0 ? K.glow : K.trim, transparent: true, opacity: o.low ? 0.14 : 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); m.position.set(s * 6.2, 0.1, -3.4); m.userData.s = s; root.add(m); return m; });

    // ---- confetti: two bangs from the sides, then it keeps falling
    const N = o.low ? 70 : 190, bits = [], paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N); paper.frustumCulled = false; root.add(paper);
    for (let i = 0; i < N; i++) { bits.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, a: rand(0, 6), b: rand(0, 6), sa: rand(3, 9), sb: rand(2, 6), at: 0 }); paper.setColorAt(i, col(K.paper[i % K.paper.length])); }
    const mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    function throwPaper() {
      bits.forEach((q, i) => { const s = i % 2 ? 1 : -1, early = i < N * 0.62; q.at = early ? rand(0.25, 0.4) + (i % 4 > 1 ? 0.35 : 0) : rand(0.6, 5); if (early) { q.x = s * (half + 0.9); q.y = 0.4; q.z = rand(-0.4, 1.2); q.vx = -s * rand(0.6, 6.4); q.vy = rand(7.5, 13); q.vz = rand(-1.6, 1.8); } else rain(q); });
    }
    function rain(q) { q.x = rand(-1.25, 1.25) * half; q.y = rand(6.5, 9); q.z = rand(-3, 3.4); q.vx = rand(-0.3, 0.3); q.vy = -1; q.vz = 0; }

    // ---- what is written on the front of a step
    function sign(st, r, h, team, sx) {
      const { cv, tex, plate } = st, w = W * sx - 0.42, hh = Math.max(0.36, h - 0.2), c = cv.getContext('2d', { willReadFrequently: true }), X = 512, Y = Math.min(320, Math.round(X * hh / w)), m = team ? SIDE[team] : MEDAL[r.place] || MEDAL[3];
      plate.scale.set(w / sx, w * 320 / 512, 1); plate.position.set(0, 0.06 + hh / 2 - (w * 320 / 512 - hh) / 2 + 0.02, D / 2 + 0.03); c.clearRect(0, 0, 512, 320); c.lineJoin = 'round';
      const g = c.createLinearGradient(0, 0, 0, Y); g.addColorStop(0, m[0]); g.addColorStop(0.35, m[1]); g.addColorStop(1, m[2]); const box = (i, rr) => { c.beginPath(); c.roundRect(i, i, X - i * 2, Y - i * 2, rr); };
      box(3, 30); c.fillStyle = m[3]; c.fill(); box(11, 23); c.fillStyle = g; c.fill(); c.save(); box(11, 23); c.clip(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(40, 0); c.lineTo(150, 0); c.lineTo(60, Y); c.lineTo(-50, Y); c.fill(); c.restore();
      const big = team ? '★' : String(r.place), wide = Y < 170, name = String(r.name).toUpperCase(), F = s => `400 ${s}px "Lilita One","Segoe UI",sans-serif`; c.fillStyle = m[3]; c.textBaseline = 'middle';
      const fit = (t, s, room) => { c.font = F(s); while (s > 18 && c.measureText(t).width > room) c.font = F(--s); return s; };
      if (wide) { c.textAlign = 'left'; const s = Math.min(Y * 0.8, 116); let x = 34; if (!team || r.best) { c.font = F(s); c.fillText(big, x, Y / 2 + s * 0.05); x += c.measureText(big).width + 24; } const n = fit(name, Math.min(Y * 0.66, 84), X - x - 30); if (team && !r.best) { c.textAlign = 'center'; c.fillText(name, X / 2, Y / 2 + n * 0.05); } else c.fillText(name, x, Y / 2 + n * 0.05); }
      else { c.textAlign = 'center'; const s = Y * 0.56; c.font = F(s); c.fillText(big, X / 2, Y * 0.34 + s * 0.04); fit(name, Math.min(84, Y * 0.33), X - 56); c.fillText(name, X / 2, Y * 0.78); }
      tex.needsUpdate = true;
    }

    // ---- who stands where
    let list = [], half = 5, t = 0, team = null, on = false, high = 4.2, fired = 0, tight = false;
    const from = new THREE.Vector3(), to = new THREE.Vector3(), look = new THREE.Vector3(), RIDE = {}; let still = null, fovWas = 60;
    function show(d, camera) {
      list = d.riders.slice(0, MAX); team = d.team; t = 0; fired = 0; on = true; root.visible = true; still = null; fovWas = camera.fov;
      const H = team ? [1.2, 0.76, 0.76, 0.42, 0.42, 0.42] : [1.34, 0.9, 0.56], n = list.length, sx = n > 3 ? 0.84 : 1, Q = W * sx + 0.12, X = [0, -Q, Q, -Q * 2, Q * 2, Q * 3], shift = n % 2 ? 0 : n > 5 ? -Q / 2 : Q / 2; tight = n > 3;      // (four or more: narrower steps, and they turn more towards us)
      steps.forEach((s, i) => {
        const r = list[i]; s.g.visible = !!r; if (!r) return; const h = team ? H[i] : H[Math.min(r.place, 3) - 1]; r.x = X[i] + shift; r.y = 0.2 + h + TOP; s.g.position.set(r.x, 0.2, 0); s.g.scale.x = sx; s.body.scale.y = h; s.ink.scale.y = h; s.top.position.y = h; s.ink2.position.y = h - 0.03; s.edge.position.y = h - 0.075; sign(s, r, h, team, sx);
      });
      half = n * Q / 2; high = (list[0] ? list[0].y : 1.8) + (list[0] && list[0].tie ? 2.2 : 2.98); base.scale.set(half * 2 + 0.7, 1, D + 0.8); rim.scale.set(half * 2 + 0.82, 0.55, D + 0.92); glow.scale.set(half * 2 + 9, D + 9, 1); throwPaper();
      for (const r of list) { const m = r.b.model; m.root.visible = true; if (m.bubble) m.bubble.visible = false; if (m.ring) m.ring.visible = false; m.lean.rotation.set(0, 0, 0); m.flip.rotation.set(0, 0, 0); r.b.spin = r.b.pitch = 0; r.py = m.pivY === undefined ? m.flip.position.y : m.pivY; m.flip.position.set(0, r.py, 0); const ws = m.wheels.map(w => w.position.x); r.rear = ws.length ? Math.min(...ws) : -0.8; r.sit = 0.2; }
    }
    function place(r, i, time) {
      const m = r.b.model, inward = i === 0 ? 0 : r.x < 0 ? 1 : -1, sway = CALM.matches ? 0 : Math.sin(time * 0.55) * 0.16;
      m.root.position.set(AT.x + r.x, r.y, AT.z + 0.1); m.root.rotation.y = inward < 0 ? Math.PI + (tight ? 0.98 : 0.62) : (i && tight ? -0.98 : -0.62) + (i ? 0 : sway); m.lean.rotation.x = 0;
      // the winner lifts his front wheel: his bike turns about the rear one, which stays where it stands
      const u = t - 1.25, a = i || CALM.matches || (team && team !== 'all' && i) || u < 0 || u > 2.1 ? 0 : 0.5 * soft(u / 0.55) * (1 - soft((u - 1.15) / 0.6)) + 0.03 * Math.sin(u * 19) * soft(u / 0.5) * (1 - soft((u - 1) / 0.4)), px = r.rear, py = -r.py + 0.45, c = Math.cos(a), s = Math.sin(a);
      m.flip.rotation.z = a; m.flip.position.x = px - (px * c - py * s); m.flip.position.y = r.py + py - (px * s + py * c) - (u > 1.75 && u < 2.1 && !i ? 0.09 * Math.sin((u - 1.75) / 0.35 * Math.PI) : 0);
      if (a > 0.02) for (const w of m.wheels) w.rotation.z -= 0.3;
      if (m.rider) o.ride(r.b, time, i === 0 ? 0 : 0.35 * (r.x < 0 ? -1 : 1), RIDE);
    }
    // the picture is taken so that the stand fills the room that is free (area: in pixels), whatever the size of the window
    function frame(camera, area, time) {
      const w = innerWidth, h = innerHeight, fov = w > h ? 34 : 44, tan = Math.tan(fov * Math.PI / 360), k = Math.max(12, Math.min((area.r - area.l) * 0.85 / (half * 2 + 0.8), (area.b - area.t) * 0.97 / (high + LOWER))), d = Math.min(36, h / (2 * tan * k));
      to.set(CALM.matches ? 0 : Math.sin(time * 0.3) * 0.9, 2.75, d); from.set(-half * 0.95, 0.75, d * 0.55); const u = CALM.matches ? 1 : out(t / 1.9); camera.position.copy(from).lerp(to, u); look.set(-half * 0.2 * (1 - u), (high - LOWER) * 0.5 - 0.5 * (1 - u), 0);
      camera.position.x += AT.x; camera.position.z += AT.z; look.x += AT.x; look.z += AT.z; camera.up.set(0, 1, 0); camera.fov = fov;
      camera.setViewOffset(w, h, w / 2 - (area.l + area.r) / 2, h / 2 - (area.t + area.b) / 2, w, h); camera.lookAt(look); camera.updateProjectionMatrix();
    }
    function move(dt, time, camera, area) {
      t += dt; list.forEach((r, i) => place(r, i, time)); if (list[0]) o.crown(team === 'us' || team === 'them' || !list[0].tie ? list[0].b : null, time);
      for (const m of rays) { m.rotation.z = -m.userData.s * (0.24 + 0.16 * Math.sin(time * 0.7 + m.userData.s)); m.rotation.x = -0.16 + 0.06 * Math.sin(time * 0.5); }
      for (let i = 0; i < N; i++) {
        const q = bits[i]; if (t > q.at) { const drag = Math.exp(-dt * 1.5); q.vx = q.vx * drag + Math.sin(time * 1.7 + i) * 0.02; q.vz *= drag; q.vy = Math.max(-1.35 - (i % 5) * 0.12, q.vy - 13 * dt); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.sa * dt; q.b += q.sb * dt; if (q.y < 0.05) rain(q); }
        eul.set(q.a, q.b, q.a * 0.4); mat.compose(pos.set(q.x, t > q.at ? q.y : -9, q.z), quat.setFromEuler(eul), one); paper.setMatrixAt(i, mat);
      }
      paper.instanceMatrix.needsUpdate = true; if (paper.instanceColor && t < 0.1) paper.instanceColor.needsUpdate = true;
      if (!CALM.matches && t > 0.9 + fired * 0.85 && fired < 9) { fired++; const s = fired % 2 ? -1 : 1; o.burst(AT.x + s * rand(9, 26), rand(9, 17), AT.z - rand(26, 46)); }
      o.aim(AT.x, AT.z); frame(camera, area, time);
    }
    function hide(camera) {
      if (!on) return; on = false; root.visible = false; o.crown(null, 0); for (const r of list) { const m = r.b.model; m.flip.position.set(0, r.py, 0); m.flip.rotation.set(0, 0, 0); if (m.ring) m.ring.visible = true; } list = []; camera.clearViewOffset(); camera.fov = fovWas; camera.updateProjectionMatrix();
    }
    return { get on() { return on; }, get t() { return t; }, show, move, hide, root };
  }

  // ---------------- what is written over it
  const CHECKS = (() => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, 8, 8); x.fillStyle = '#12152f'; x.fillRect(0, 0, 4, 4); x.fillRect(4, 4, 4, 4); return c.toDataURL(); })();
  const STYLE = `#stand{--side:372px;position:fixed;inset:0;z-index:4;pointer-events:none;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;user-select:none;-webkit-user-select:none}#stand>*{position:absolute}#stand *{box-sizing:border-box}
#stand .hd{left:0;right:var(--side);top:clamp(8px,2.2vh,20px);text-align:center;animation:stPop .5s .1s cubic-bezier(.2,1.5,.4,1) both}
#stand .rib{display:inline-flex;align-items:center;gap:12px;padding:6px 30px 7px;font:400 clamp(14px,2.7vh,21px)/1 var(--candy);letter-spacing:.2em;text-indent:.1em;color:#5a3300;background:linear-gradient(180deg,#ffe98f,#ffb92e);clip-path:polygon(0 0,100% 0,calc(100% - 14px) 50%,100% 100%,0 100%,14px 50%)}
#stand .hd h2{margin:.1em 0 0;font:400 clamp(30px,8.4vh,66px)/1.06 var(--candy);letter-spacing:.02em;color:#fff;-webkit-text-stroke:clamp(6px,1.5vh,11px) color-mix(in srgb,var(--k) 62%,#0a0d26);paint-order:stroke;text-shadow:0 5px 0 rgba(6,10,34,.55);padding:0 14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#stand .hd p{margin:.25em 0 0;font:700 clamp(12.5px,2.3vh,17px)/1.2 "Segoe UI",system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.8),0 0 10px rgba(0,0,0,.5)}
#stand .card{right:20px;top:72px;width:332px;max-height:calc(100% - 92px);display:flex;flex-direction:column;padding:0 0 14px;border-radius:22px;background:#fff;color:var(--cInk);box-shadow:0 7px 0 var(--cEdge),0 20px 44px rgba(0,16,50,.42);overflow:hidden;pointer-events:auto;animation:stIn .5s .35s cubic-bezier(.2,1.2,.4,1) both}
#stand .k{display:flex;align-items:center;padding:10px 16px 11px;font:400 21px/1 var(--candy);letter-spacing:.05em;color:#fff;text-shadow:0 2px 0 var(--cBlueD);background:linear-gradient(180deg,var(--cBlueL),var(--cBlue))}#stand .k span{flex:1}#stand .k i,#stand .r i{width:42px;flex:none;display:grid;place-items:center;font-style:normal}#stand .k svg{width:19px;height:19px;display:block}
#stand .rows{padding:7px 9px 2px;overflow-y:auto;min-height:0}#stand .gr{display:flex;align-items:center;margin:5px 2px 3px;padding:4px 10px;border-radius:9px;font:400 15px/1.1 var(--candy);letter-spacing:.05em;color:#fff;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 70%,#fff))}#stand .gr b{margin-left:auto;font-weight:400;font-size:18px}
#stand .r{display:flex;align-items:center;gap:8px;height:var(--rh,35px);padding:0 0 0 7px;border-radius:11px;font-size:15.5px;font-weight:700;animation:stRow .35s calc(.55s + var(--i)*.07s) both}#stand .r.me{background:#e4f0ff;box-shadow:inset 0 0 0 2px #9cc8ff}#stand .r i{font-weight:800;font-variant-numeric:tabular-nums}#stand .r i.lo{color:var(--cMute);font-weight:700}
#stand .r em{width:25px;height:25px;flex:none;display:grid;place-items:center;border-radius:8px;font:400 15px/1 var(--candy);color:#6b7fa3;background:#e8eef8}#stand .r em.p1{color:#5a3300;background:linear-gradient(180deg,#ffe58a,#f0ab1c);box-shadow:0 2px 0 #b97a06}#stand .r em.p2{color:#2b3850;background:linear-gradient(180deg,#f4f8fd,#b3c2d6);box-shadow:0 2px 0 #8496ae}#stand .r em.p3{color:#4a1f00;background:linear-gradient(180deg,#ffc793,#d67f3c);box-shadow:0 2px 0 #9d5420}
#stand .r u{width:6px;height:19px;flex:none;border-radius:3px;background:var(--c)}#stand .r span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#stand .r small{margin-left:6px;padding:1px 6px 2px;border-radius:6px;font:800 10px/1.3 "Segoe UI",sans-serif;letter-spacing:.06em;color:#fff;background:var(--cBlue);vertical-align:2px}
#stand .paid{display:none;align-items:center;justify-content:center;gap:9px;margin:9px 14px 0;padding:8px 10px 9px;border-radius:13px;font:400 20px/1 var(--candy);letter-spacing:.03em;color:#6b3d00;background:linear-gradient(180deg,#fff3c4,#ffdf80);box-shadow:inset 0 0 0 2px #ffcf4d}#stand .paid.on{display:flex;animation:stPop .45s cubic-bezier(.2,1.6,.4,1)}#stand .paid svg{width:25px;height:25px}
#stand .btns{display:flex;flex-direction:column;gap:10px;padding:13px 14px 4px}#stand .btns .btn{width:100%;min-width:0;margin:0;font-size:19px}#stand .btns .btn b{font-weight:400;opacity:.85;margin-left:.35em;font-variant-numeric:tabular-nums}#stand .daybox{width:auto;margin:10px 10px 0;padding:9px 8px 6px;box-shadow:none;background:#eef4fd;border-radius:14px;flex:none}#stand .daybox h3{font-size:14px;margin:0 4px 6px}#stand .daybox .dcs{gap:1px}#stand .daybox .dc{gap:8px;padding:3px 5px 3px 4px;border-radius:9px;background:none;box-shadow:none}#stand .daybox .ic{width:24px;height:24px;border-radius:7px;box-shadow:none}#stand .daybox .ic svg{width:15px;height:15px}#stand .daybox .tx{display:flex;align-items:center;gap:8px}#stand .daybox .tx b{flex:1;min-width:0;font:700 12.500px/1.25 "Segoe UI",system-ui,sans-serif;letter-spacing:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}#stand .daybox .pb{margin:0;flex:none;width:auto;font-size:12.500px}#stand .daybox .pb i{display:none}#stand .daybox .rw{font-size:13px;padding:2px 7px 3px}#stand .daybox .rw i{width:13px;height:13px}
#stand .ad{left:0;right:var(--side);bottom:12px;margin:0 auto;width:752px;height:116px;border-radius:16px;background:rgba(8,14,40,.84);box-shadow:0 8px 24px rgba(0,8,40,.4),inset 0 0 0 1px rgba(255,255,255,.12);overflow:hidden;pointer-events:auto;animation:stUp .4s .15s ease-out both}
#stand .ad small{position:absolute;left:0;right:0;top:4px;text-align:center;font:600 10px/1.2 "Segoe UI",system-ui,sans-serif;letter-spacing:.12em;color:rgba(255,255,255,.55);opacity:0}#stand .ad iframe{position:absolute;left:12px;top:19px;width:728px;height:90px;border:0;color-scheme:light;opacity:0;transition:opacity .25s}
#stand .ad .own{position:absolute;inset:0;display:grid;place-content:center;text-align:center;gap:5px;font:600 15px/1.3 "Segoe UI",system-ui,sans-serif;color:#b9c8f2;transition:opacity .2s}#stand .ad .own b{font:400 25px/1 var(--candy);letter-spacing:.04em;color:#ffd23b}#stand .ad.has .own{opacity:0}#stand .ad.has small,#stand .ad.has iframe{opacity:1}
#stand.lone{--side:0px}#stand.wait{visibility:hidden}#stand.wait *{animation:none!important}
@keyframes stPop{from{transform:scale(.6);opacity:0}}@keyframes stIn{from{transform:translateX(110%)}}@keyframes stUp{from{transform:translateY(130%)}}@keyframes stRow{from{transform:translateX(30px);opacity:0}}
@media (max-width:1150px){#stand.ads:not(.lone) .ad{right:0}#stand.ads .card{max-height:calc(100% - 72px - 142px)}#stand{--side:316px}#stand .card{width:290px;right:14px}}
@media (max-height:620px){#stand{--rh:28px}#stand .card{top:64px;max-height:calc(100% - 78px)}#stand.ads.w .card{max-height:calc(100% - 64px - 138px)}#stand .k{padding:7px 14px 8px;font-size:18px}#stand .r{font-size:14px}#stand .btns{flex-direction:row;gap:8px;padding:9px 11px 3px}#stand .btns .btn{padding:9px 4px;font-size:15px;letter-spacing:.02em;border-radius:12px}#stand .card{padding-bottom:9px}#stand .paid{margin-top:6px;padding:5px 8px 6px;font-size:17px}#stand .daybox{display:none}}
@media (max-width:760px) and (orientation:portrait){#stand{--side:0px;--rh:31px}#stand .hd{top:58px}#stand .card{left:10px;right:10px;width:auto;top:auto;bottom:10px;max-height:52%}#stand .daybox{display:none}@keyframes stIn{from{transform:translateY(110%)}}}
body.onStand :is(#board,#mini,#speedo,#pwr,#tags,#ways,#feed,#respawn,#crownMsg,#near,#rush,#help,#timer,#alive,#emotes,#pullMsg,#ice,#sv,#hs,#dg,#outBar,#lockRet,#threat,#sight,#tEdge,#tArrow,#wban,#rcam,#weak,#dmg,#dayMsg,#kc,#viewMsg){visibility:hidden!important}
#stFlag{position:fixed;inset:-6% -12%;z-index:6;pointer-events:none;background:url(${CHECKS}) 0 0/min(13vw,18vh) min(13vw,18vh);image-rendering:pixelated;transform:translateX(-118%) skewX(-10deg);transition:transform .4s cubic-bezier(.45,.05,.55,.95)}#stFlag.mid{transform:translateX(0) skewX(-10deg)}#stFlag.out{transform:translateX(118%) skewX(-10deg)}
#stand.zoo,#stand.zoo *{animation-iteration-count:infinite!important;animation-direction:alternate!important;animation-delay:0s!important}#stand.zoo .paid{display:flex;animation:stPop .45s}#stFlag.zoo{transition:none;animation:stFly .6s infinite alternate linear}@keyframes stFly{from{transform:translateX(-55%) skewX(-10deg)}to{transform:translateX(55%) skewX(-10deg)}}
@media (prefers-reduced-motion:reduce){#stand *{animation:none!important}#stFlag{transform:none!important;opacity:0;transition:opacity .25s}#stFlag.mid{opacity:1}#stFlag.out{opacity:0}}`;
  function style() { if (document.getElementById('stCss')) return; const s = document.createElement('style'); s.id = 'stCss'; s.textContent = STYLE; document.head.appendChild(s); }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#ffc93c" stroke="#b97a06" stroke-width="1.600"/><path d="M13.500 4.500L7.500 13h4l-1.200 6.500L16.500 11h-4z" fill="#fff" stroke="#b97a06" stroke-width="1" stroke-linejoin="round"/></svg>';

  function html(d) {
    let i = 0;
    const row = r => `<div class="r${r.you ? ' me' : ''}" style="--i:${i++};--c:${r.color}">${r.place ? `<em class="p${r.place}">${r.place}</em>` : ''}<u></u><span>${esc(r.name)}${r.you ? '<small>YOU</small>' : ''}</span>${r.vals.map((v, n) => `<i${n ? ' class="lo"' : ''}>${v}</i>`).join('')}</div>`;
    return d.lone ? '' : `<div class="hd" style="--k:${d.color}"><div class="rib">${d.ribbon}</div><h2>${d.title}</h2>${d.sub ? `<p>${d.sub}</p>` : ''}</div><aside class="card"><div class="k"><span>FINAL RESULT</span>${d.cols.map(c => `<i title="${c.title}">${c.icon}</i>`).join('')}</div><div class="rows">${d.groups.map(g => (g.name ? `<div class="gr" style="--c:${g.color}">${g.name}<b>${g.score}</b></div>` : '') + g.rows.map(row).join('')).join('')}</div><div class="paid" role="status">${COIN}<span></span></div>${d.day || ''}<div class="btns">${d.buttons}</div></aside>`;
  }
  const STRIP = own => `<div class="own"><b>${own[0]}</b>${own[1]}</div><small>ADVERTISEMENT</small>`;
  function page(d) {
    style(); const old = document.getElementById('stand'); if (old) old.remove(); const el = document.createElement('div'); el.id = 'stand'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Final result'); el.innerHTML = html(d);
    if (d.lone) el.className = 'lone'; (document.getElementById('ov') || document.body.lastChild).after(el); let stop = null;
    const q = s => el.querySelector(s), tight = () => { const r = q('.rows'); return r && r.scrollHeight > r.clientHeight + 2; };
    // every rider has to be seen: the daily challenges only show where there is room for both, and with twelve riders the lines get a little lower
    const room = () => { const b = q('.daybox'); el.style.removeProperty('--rh'); if (b) b.style.display = ''; if (b && tight()) b.style.display = 'none'; let h = parseFloat(getComputedStyle(el).getPropertyValue('--rh')) || 35; while (tight() && h > 20) el.style.setProperty('--rh', --h + 'px'); }; room(); addEventListener('resize', room);
    return {
      el,
      // the strip for the ad: a line of our own is in it until one has come (NRLoader.banner says whether this browser may see any)
      ad(own) {
        if (stop || !window.NRLoader || !NRLoader.banner) return; const s = document.createElement('div'); s.className = 'ad'; s.innerHTML = STRIP(own);
        stop = NRLoader.banner(s, (yes, boss) => { s.classList.toggle('has', yes); if (!yes && boss) s.querySelector('.own').innerHTML = '<b>NO BANNER RIGHT NOW</b>Playgama had none to give this time. Only you, the admin, can see this line'; }); if (!stop) return;
        el.classList.add('ads'); if (innerWidth <= 1150) el.classList.add('w'); el.appendChild(s);
      },
      paid(n) { const p = q('.paid'); if (!p || !(n > 0)) return; p.lastChild.textContent = `+${n} VOLTS`; p.classList.add('on'); room(); },
      count(n) { const b = q('.btns [data-n]'); if (b) b.textContent = n > 0 ? n : ''; },
      // the room that is free for the stand, in pixels (without the way in: where everything comes to rest)
      area() {
        const w = innerWidth, h = innerHeight, tall = w <= 760 && h > w, hd = q('.hd'), card = q('.card'), ad = q('.ad'), top = hd ? hd.offsetTop + hd.offsetHeight : 0;
        return { l: 0, t: Math.min(top + 6, h * 0.4), r: tall || !card ? w : card.offsetLeft - 6, b: tall && card ? card.offsetTop - 4 : ad ? ad.offsetTop - 6 : h - 22 };
      },
      close() { removeEventListener('resize', room); if (stop) stop(); stop = null; el.remove(); },
    };
  }

  // Behind the loading screen the browser practises drawing all this (into: a layer nobody can see). It builds a small program for every new kind of thing it draws,
  // and else the picture would stand still for half a second at the end of the first match
  function rehearse(into, icons) {
    style(); const el = document.createElement('div'), row = (n, you) => ({ place: n, name: 'RIDER', color: '#1e8cff', you, vals: [5, 3] }); el.id = 'stand'; el.className = 'ads zoo';
    el.innerHTML = html({ ribbon: 'WINNER', title: 'RIDER', color: '#1e8cff', sub: 'You came 2nd', cols: icons, groups: [{ name: 'YOUR TEAM', color: '#1767d1', score: 5, rows: [1, 2, 3, 4].map(n => row(n, n === 2)) }], buttons: '<button class="btn">PLAY AGAIN</button><button class="btn alt">BACK TO ROOM<b>9</b></button>' }) + `<div class="ad has">${STRIP(['RIDER', 'Fight them together'])}</div><div class="ad" style="bottom:140px">${STRIP(['RIDER', 'Fight them together'])}</div>`;
    const f = document.createElement('div'); f.id = 'stFlag'; f.className = 'zoo'; into.append(el, f);
  }

  // the chequered flag. It is moved by the graphics card, so it runs smoothly even while the arena is being changed behind it
  function flag(then) {
    style(); const f = document.createElement('div'); f.id = 'stFlag'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f); const wait = ms => new Promise(r => setTimeout(r, ms));
    return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(async () => { f.classList.add('mid'); await wait(CALM.matches ? 260 : 420); try { then(); } finally { await wait(90); f.classList.add('out'); done(); await wait(480); f.remove(); } })));
  }

  window.NRStand = { build, page, flag, rehearse, AT };
})();
