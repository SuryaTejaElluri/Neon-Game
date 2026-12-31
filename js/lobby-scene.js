// =====================================================================
// The living arena behind the lobby. Everything is the real game: the map you picked (js/maps.js), its
// ramps and a portal (js/course.js), and computer riders racing with the race's own physics
// (js/sim.js), laying trails, jumping the ramps and crashing.
//
// Your bike stands at the origin of the scene; the arena is shifted so most of it lies in front of the
// camera, with the portal and its ramp straight behind the bike (LAUNCH: the way up it, for the ride-off).
//   const L = NRLobbyScene.build(THREE, scene, renderer, { catalog, color, quality, map })
//   L.setMap(id)           another map around the same bike and riders (takes a moment: cover the picture meanwhile)
//   L.nextMap(id, cam, pause)  makes another map ready behind the one you see -> Promise of show(true or false)
//   L.startRiders(n, o)    fetch the racing riders all at once and add them one after another -> Promise. o: { kinds: how many
//                          different ones to fetch, own: a look that is loaded anyway, pause(): waits for a quiet moment, tell(i, n) }
//   L.setQuality(q, max)   'low': no riders, snowfall or shadows   'noshadows': high without shadows   max: most riders to show
//   L.update(dt, t, cam)   every frame
//   L.ribbon(id, color)    a light trail you can draw with .draw(points, time)
//   L.spray(x, z, n)       snow (or petals) thrown up from the ground
// =====================================================================
(function () {
  'use strict';
  const OFF = 62, HALF = 110;                 // the bike stands OFF m south of the arena's middle; arena half-size
  const TRAIL_H = 1.35;
  window.NRLobbyScene = {
    // the ride-off: from the bike (z = 0) to the foot of the ramp, up it, off the lip and into the ring
    LAUNCH: { foot: -14, lip: -36, h: 5, ring: -46, ringY: 11 },
    build(THREE, scene, renderer, opt) {
      const Sim = window.NRSim, NR = window.NR, C = opt.catalog, T = Sim.C.TICK, S = Sim.STRUCT;
      const rand = (a, b) => a + Math.random() * (b - a);
      let low = opt.quality === 'low', maxRiders = 5;

      const arena = new THREE.Group(); arena.position.z = -OFF; scene.add(arena);   // arena coordinates inside, lobby coordinates outside
      const glowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
      })();

      // ---- the lobby's own layout: one portal facing the bike, a big pair of ramps and two small pairs further back
      const gz = OFF - 46, up = -Math.PI / 2;
      const ramps = [{ x: 46, z: -24, a: 0.08, k: 'big' }, { x: -48, z: 4, a: 0.45, k: 'small' }, { x: -58, z: -62, a: -0.5, k: 'small' }];
      const gate = { x: 0, z: gz, y: S.GATE_Y, nx: 0, nz: 1, pair: 0 };
      const plinth = { x: 0, z: gz + 3, a: Math.PI / 2, hl: 7, hw: S.GATE_R + 1.6, h: Sim.RAMPS.gate.H, gate };
      let land = null, MAP, COURSE, look = {}, mapId = null;                          // the map you see. land: everything that belongs to it
      // builds a map, not shown yet
      function raise(id) { const m = raiseLand(id); raiseCourse(m); return m; }
      function raiseLand(id) {
        const was = renderer.toneMappingExposure, m = { id, land: new THREE.Group(), look: NRMaps.looks[id] || {} };
        m.MAP = NRMaps.build(THREE, m.land, renderer, { map: id, HALF, GAME_NAME: '', low });
        m.MAP.aim(0, OFF);                                                          // the light comes from behind the portal; its shadows fall toward the camera
        m.exposure = renderer.toneMappingExposure; renderer.toneMappingExposure = was; return m;      // (a map sets this itself)
      }
      function raiseCourse(m) {
        m.COURSE = NRCourse.build(THREE, m.land, {
          blocks: [], pillars: [], pads: [], gates: [gate], boxes: [plinth],
          ramps: [...ramps, { x: 0, z: gz + S.GATE_LIP + Sim.RAMPS.gate.LEN / 2, a: up, k: 'gate' }],
        }, { low, glowTex, map: m.id });
      }
      const textures = (o, f) => { for (const m of [].concat(o.material || [])) for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u.value)]) if (v && v.isTexture && v !== glowTex) f(v); };
      function raze(old) {                                                          // throws a map away for good
        old.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          textures(o, t => t.dispose()); for (const m of [].concat(o.material || [])) m.dispose();
          if (o.isInstancedMesh || o.isLight) o.dispose();
        });
        old.userData.env.dispose(); old.removeFromParent();
      }
      function wear(m) {                                                            // and this one is shown from now on
        const old = land; ({ land, MAP, COURSE, look } = m); mapId = m.id; arena.add(land);
        scene.environment = land.environment; scene.fog = land.fog; renderer.toneMappingExposure = m.exposure; NRTrails.ground(look.bright);      // (the map set the first two on what it was given)
        if (old) raze(old);
      }
      function setMap(id) { wear(raise(id)); }
      setMap(opt.map || 'harbor');

      // ---- the riders' world: same ramps, and one invisible box they steer round (your bike, the portal, the camera)
      const world = Sim.createWorld(HALF), keep = { x: 0, z: OFF - 20, a: 0, hl: 12, hw: 39, h: 99 };
      world.layout = { blocks: [], pillars: [], pads: [], gates: [], ramps, boxes: [keep], solids: [keep] };
      const riders = [];

      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      // ---- light trails: rebuilt from their points each frame (a few hundred points: nothing for a PC)
      const CAP = 520;
      const index = (() => { const a = new Uint16Array((CAP - 1) * 6); for (let i = 0; i < CAP - 1; i++) { const v = i * 2; a.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6); } return new THREE.BufferAttribute(a, 1); })();
      const sides = new THREE.BufferAttribute(Float32Array.from({ length: CAP * 2 }, (_, i) => i & 1), 1);
      const ribbons = new Set();
      function ribbon(id, color, parent, height = TRAIL_H) {
        const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(CAP * 6), 3), dist = new THREE.BufferAttribute(new Float32Array(CAP * 2), 1);
        pos.setUsage(THREE.DynamicDrawUsage); dist.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('position', pos); geo.setAttribute('dist', dist); geo.setAttribute('side', sides); geo.setIndex(index); geo.setDrawRange(0, 0);
        const home = parent || scene, mesh = new THREE.Mesh(geo, NRTrails.material(THREE, id, color)); mesh.frustumCulled = false; mesh.renderOrder = 2;
        // the 3D looks are no wall but a body of their own (js/trails3d.js): it takes the place of the wall
        const bodyOf = (id, color) => { const k = height / TRAIL_H, B = NRTrails.body(THREE, id, color, { low, size: k }); B.ends.multiplyScalar(k); return B; };
        let n = 0, turn = 0, last = 0, body = NRTrails.wide(id) ? bodyOf(id, color) : null; home.add(body ? body.mesh : mesh);
        const api = {
          quality(l) { if (body) body.quality(l); },
          get mesh() { return body ? body.mesh : mesh; },
          begin() { n = 0; },
          put(x, y, z, d) { if (n >= CAP) return; if (body) return body.put(n++, x, y + 0.03, z, last = d, false); pos.array.set([x, y + 0.03, z, x, y + height, z], n * 6); dist.array[n * 2] = dist.array[n * 2 + 1] = d; n++; },
          end(tail, head, time) {
            const u = this.mesh.material.uniforms; u.tail.value = tail; u.head.value = body ? Math.min(head, last) : head; if (time !== undefined) u.time.value = time;
            if (body) return body.show(0, n - 1);
            pos.needsUpdate = dist.needsUpdate = true; geo.setDrawRange(0, Math.max(0, n - 1) * 6);
          },
          // another look. Its program is made on the side while you still see the old one, or the picture would stop for that long -> Promise: it is on
          look(id, color) {
            const B = NRTrails.wide(id) ? bodyOf(id, color) : null, m = B ? B.mat : NRTrails.material(THREE, id, color), my = ++turn;
            const on = () => {
              if (my !== turn) return B ? B.dispose() : m.dispose(); const was = this.mesh; for (const k of ['tail', 'head', 'time']) m.uniforms[k].value = was.material.uniforms[k].value;
              if (body) body.dispose(); if (!B) { mesh.material.dispose(); mesh.material = m; } body = B; if (this.mesh !== was) { was.removeFromParent(); this.mesh.visible = was.visible; home.add(this.mesh); }
            };
            const late = new Promise(r => setTimeout(r, 4000)); return Promise.race([renderer.compileAsync(B ? B.mesh : new THREE.Mesh(geo, m), new THREE.Camera(), scene), late]).then(on, on);
          },
          dispose() { ribbons.delete(api); this.mesh.removeFromParent(); if (body) body.dispose(); geo.dispose(); mesh.material.dispose(); },
        };
        ribbons.add(api); return api;
      }

      // ---- a light copy of a bike + rider for the background. The full models have ~30,000 triangles each; from
      // 30 m and more nobody can tell. Points that fall in the same `cell` (metres) become one, and everything
      // of one material becomes one mesh: under a tenth of the triangles, a handful of draw calls.
      function lite(root, cell) {
        root.updateMatrixWorld(true);
        const by = new Map(), v = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
        root.traverse(o => {
          if (!o.isMesh || !o.geometry.attributes.normal || o.material.isShaderMaterial) return;      // (shader material: the ink outline copy)
          const bones = o.isSkinnedMesh;                                                                // the rider: frozen in his riding pose
          let b = by.get(o.material); if (!b) by.set(o.material, b = { ids: new Map(), pos: [], nor: [], uv: [], idx: [] });
          const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, U = o.material.map && o.geometry.attributes.uv, I = o.geometry.index, to = new Int32Array(P.count);
          nm.getNormalMatrix(o.matrixWorld);
          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
            if (bones) { w.copy(n).multiplyScalar(0.01).add(v); o.applyBoneTransform(i, v); o.applyBoneTransform(i, w); n.copy(w).sub(v).normalize(); }
            v.applyMatrix4(o.matrixWorld); n.applyMatrix3(nm);
            const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);                            // which way it faces: hard edges stay hard
            const face = ax > ay && ax > az ? (n.x > 0 ? 0 : 1) : ay > az ? (n.y > 0 ? 2 : 3) : (n.z > 0 ? 4 : 5);
            const key = (((Math.round(v.x / cell) + 512) * 1024 + Math.round(v.y / cell) + 512) * 1024 + Math.round(v.z / cell) + 512) * 6 + face + (U ? (Math.floor(U.getX(i) * 12) * 12 + Math.floor(U.getY(i) * 12) + 1) * 6.5e9 : 0);   // (painted bikes: only points from the same corner of the picture)
            let id = b.ids.get(key);
            if (id === undefined) { id = b.pos.length / 3; b.ids.set(key, id); b.pos.push(v.x, v.y, v.z); b.nor.push(0, 0, 0); if (U) b.uv.push(U.getX(i), U.getY(i)); }
            b.nor[id * 3] += n.x; b.nor[id * 3 + 1] += n.y; b.nor[id * 3 + 2] += n.z; to[i] = id;
          }
          const cnt = I ? I.count : P.count, at = k => to[I ? I.getX(k) : k];
          for (let k = 0; k < cnt; k += 3) { const a = at(k), c = at(k + 1), d = at(k + 2); if (a !== c && c !== d && a !== d) b.idx.push(a, c, d); }
        });
        const g = new THREE.Group();
        for (const [mat, b] of by) {
          if (!b.idx.length) continue;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); geo.setIndex(b.idx);
          if (b.uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
          geo.normalizeNormals(); g.add(new THREE.Mesh(geo, mat));
        }
        return g;
      }

      // ---- snow thrown up by wheels and crashes (one small cloud of points)
      const PN = 260, pp = new Float32Array(PN * 3).fill(-999), pc = new Float32Array(PN * 3), pv = new Float32Array(PN * 3), pl = new Float32Array(PN), pb = new Float32Array(PN * 3);
      const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pgeo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
      const cloud = new THREE.Points(pgeo, new THREE.PointsMaterial({ map: glowTex, size: 0.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      cloud.frustumCulled = false; arena.add(cloud);
      let pi = 0; const col = new THREE.Color();
      function burst(x, y, z, hex, n, speed, rise) {                          // arena coordinates
        col.set(hex);
        for (let k = 0; k < n; k++) {
          const i = pi++ % PN, o = i * 3, a = rand(0, 6.283), v = rand(speed * 0.3, speed);
          pp[o] = x; pp[o + 1] = y; pp[o + 2] = z; pv[o] = Math.cos(a) * v; pv[o + 1] = rand(rise * 0.3, rise); pv[o + 2] = Math.sin(a) * v; pl[i] = rand(0.4, 1);
          pb[o] = col.r; pb[o + 1] = col.g; pb[o + 2] = col.b;
        }
      }
      function moveCloud(dt) {
        for (let i = 0; i < PN; i++) {
          if (pl[i] <= 0) continue;
          const o = i * 3; pl[i] -= dt; pv[o + 1] -= 9 * dt;
          for (let k = 0; k < 3; k++) { pp[o + k] += pv[o + k] * dt; pc[o + k] = pb[o + k] * Math.max(0, Math.min(1, pl[i] * 1.6)); }
          if (pl[i] <= 0) pp[o + 1] = -999; else if (pp[o + 1] < 0.05) { pp[o + 1] = 0.05; pv[o + 1] = 0; }
        }
        pgeo.attributes.position.needsUpdate = pgeo.attributes.color.needsUpdate = true;
      }

      // ---- the riders
      function comeIn(r) {                                  // (back) into the arena, somewhere off to the side or far away
        const b = r.b; let s;
        for (let k = 0; k < 12; k++) { s = Sim.respawnSpot(world, b); if (s && (Math.abs(s.x) > 45 || s.z < -35)) break; }
        if (b.n > 6000) { for (const k of ['px', 'pz', 'pd', 'pt', 'py', 'pj']) b[k].length = 0; b.n = b.tail = b.odo = 0; }   // a long stay in the lobby: start the trail list afresh
        Sim.respawn(world, b, s.x, s.z, s.h, b.n); Sim.compact(world);
        r.out = 0; r.gy = 0; r.root.visible = !low;
      }
      const quiet = () => new Promise(res => (window.requestIdleCallback ? requestIdleCallback(res, { timeout: 1500 }) : setTimeout(res, 120)));
      async function startRiders(n, { kinds = 9, own = null, pause = quiet, tell } = {}) {
        const palette = NR.PALETTE.filter(c => c !== opt.color), from = riders.length, looks = [];
        for (let i = 0; i < n - from; i++) looks.push(i < kinds ? { bike: C.randomBike(), rider: 'kai', outfit: C.randomOutfit() } : i % (kinds + 1) === kinds && own ? own : looks[i % Math.max(1, kinds)] || own);
        const gear = looks.map(l => NR.loadGear(THREE, l).catch(() => null));
        for (let i = from; i < n; i++) {
          const color = palette[i % palette.length], pair = await gear[i - from];
          if (!pair || riders.length >= n) continue;
          await pause();                                    // making the light copy takes a moment: wait for a quiet one
          const full = NR.makeBike(THREE, pair, color, true), body = lite(full.root, 0.09), PIV = 0.85;
          const root = new THREE.Group(), lean = new THREE.Group(), flip = new THREE.Group();
          flip.position.y = PIV; body.position.y = -PIV; flip.add(body); lean.add(flip); root.add(lean); arena.add(root);
          const b = Sim.newBike(world.bikes.length, { color }); b.alive = false; world.bikes.push(b);
          const r = { b, root, lean, flip, trail: ribbon(C.randomTrail(), color, arena), color, out: 0, gy: 0, roll: 0 };
          riders.push(r); comeIn(r);
          show(); if (tell) tell(i + 1 - from, n - from);
        }
      }
      function show() { riders.forEach((r, i) => { r.on = !low && i < maxRiders; r.trail.mesh.visible = r.on; if (!r.on) r.root.visible = false; }); }

      let acc = 0, ticks = 0;
      function tick() {
        Sim.advance(world, T);
        for (const r of riders) {
          const b = r.b; if (!r.on) continue;
          if (!b.alive) { if ((r.out += T) > 2.2) comeIn(r); continue; }
          const hit = Sim.step(world, b, Sim.aiInput(world, b, null)); b.xcuts = b.xres = null;
          if (hit) { b.alive = false; r.root.visible = false; r.out = 0; burst(hit.x, 0.8 + r.gy, hit.z, r.color, 26, 9, 8); burst(hit.x, 0.4, hit.z, look.dust || '#dfeeff', 16, 6, 5); }
        }
        if (++ticks % 600 === 0) Sim.compact(world);
      }
      const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
      function drawRiders(k, dt, time) {
        for (const r of riders) {
          if (!r.on) continue;
          const b = r.b, x = b.px0 + (b.x - b.px0) * k, z = b.pz0 + (b.z - b.pz0) * k, h = lerpA(b.h0, b.h, k);
          if (b.alive) {
            const air = Sim.jumpY(b); r.gy = Sim.groundY(world, b, x, z, h) + air;
            r.root.visible = true; r.root.position.set(x, r.gy, z); r.root.rotation.y = h;
            r.roll += (b.steer * 0.5 - r.roll) * (1 - Math.exp(-dt * 10)); r.lean.rotation.x = r.roll;
            if (b.fx.jump > 0 && !b.isFall) { const q = Math.min(1, Math.max(0, (1 - b.fx.jump / b.jumpDur - 0.05) / 0.6)); r.flip.rotation.z = Math.PI * 2 * q * q * (3 - 2 * q); } else r.flip.rotation.z = 0;
          }
          const t = r.trail; t.begin();
          for (let g = Math.max(b.tail, b.n - CAP + 2); g < b.n; g++) t.put(b.px[g], b.py[g] + b.pj[g], b.pz[g], b.pd[g]);
          let head = b.odo;
          if (b.alive && b.n) { const lx = x - Math.cos(h) * 1.3, lz = z + Math.sin(h) * 1.3; head += Math.hypot(lx - b.px[b.n - 1], lz - b.pz[b.n - 1]); t.put(lx, r.gy, lz, head); }
          t.end(b.pd[Math.min(b.tail, b.n - 1)] || 0, b.alive ? head + 2.5 : head, time);
        }
      }

      let quality = opt.quality, eye = null;                                          // eye: the camera, from the first picture on
      const dress = (map = MAP) => { map.setWeather(!low); map.sun.castShadow = quality === 'high'; };      // what the setting switches on the map itself
      // Makes another map ready while you still see this one: built, its shaders (and everybody else's in its light) made on the side, its
      // pictures sent over in small steps. -> Promise of show(yes): puts it up, or throws it away
      async function nextMap(id, camera, pause) {
        const m = raiseLand(id), q = quality; dress(m.MAP); await pause(); raiseCourse(m); await pause();
        const { environment, fog } = scene; let job; land.removeFromParent(); arena.add(m.land); scene.environment = m.land.environment; scene.fog = m.land.fog;
        try { job = renderer.compileAsync(scene, camera); } finally { m.land.removeFromParent(); arena.add(land); scene.environment = environment; scene.fog = fog; }
        await Promise.race([job.catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
        const pics = new Set(); m.land.traverse(o => textures(o, t => pics.add(t))); let n = 0; for (const t of pics) { try { renderer.initTexture(t); } catch (e) {} if (++n % 4 === 0) await pause(); }
        return yes => { if (!yes) raze(m.land); else { wear(m); if (q !== quality) dress(); } };
      }
      function setQuality(q, max = 5) {
        quality = q; low = q === 'low'; maxRiders = max; if (eye) MAP.change(eye, !low, q === 'high', scene); else dress(); cloud.visible = !low; for (const r of ribbons) r.quality(low);
        for (const r of riders) if (!low && !r.b.alive) r.out = 9;      // back from low graphics: straight in
        show();
      }
      setQuality(opt.quality);

      const local = { position: new THREE.Vector3() };      // the camera in arena coordinates (the snowfall follows it)
      return {
        startRiders, setQuality, ribbon,
        get map() { return mapId; }, get sun() { return MAP.sun; }, setMap(id) { setMap(id); dress(); }, nextMap,
        get riders() { return riders.map(r => ({ alive: r.b.alive, x: r.b.x, z: r.b.z, tris: r.flip.children[0].children.reduce((n, m) => n + m.geometry.index.count / 3, 0) })); },
        sparks(x, y, z, cols) { for (const c of cols) burst(x, y, z + OFF, c, Math.ceil(54 / cols.length), 3.2, 4.2); },
        spray(x, z, n = 3, hex = look.spray === 'petals' ? '#c86a98' : '#7f93b8') { burst(x, 0.1, z + OFF, hex, n, 4.5, 3); },
        update(dt, time, camera) {
          eye = camera;
          if (!low && riders.length) {
            acc = Math.min(acc + dt, T * 4);
            while (acc >= T) { tick(); acc -= T; }
            drawRiders(acc / T, dt, time);
          }
          moveCloud(dt);
          local.position.copy(camera.position); local.position.z += OFF;
          MAP.sky.position.copy(local.position);
          COURSE.update(time); MAP.update(dt, time, local);
        },
      };
    },
  };
})();
