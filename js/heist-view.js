// =====================================================================
// Core Heist: how the bases and the two cores look (rules: js/heist.js). Used by the race page.
//   const V = NRHeistView.create(THREE, scene, { bases: [{x, z}, {x, z}], colors: [hex of team 0, team 1], home: radius, glowTex, low })
//   V.frame(time, dt, cores)    cores: [{ st, x, y, z, left }] where each core is right now (st: 'home' | 'carried' | 'down' | 'off')
//   V.pop(x, y, z, hex)         rings of light where something happened
// =====================================================================
(function () {
  'use strict';
  function create(THREE, scene, o) {
    const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const flat = (hex, more) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, ...more });
    const quiet = m => { m.raycast = () => {}; return m; };
    // the floor of a base: a ring of blocks, a hexagon net, four arrows pointing to its middle
    const floorTex = tex(512, 512, (g, W) => {
      const c = W / 2; g.translate(c, c); const gr = g.createRadialGradient(0, 0, 30, 0, 0, c); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,.34)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, c - 14, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, c - 46, 0, 7); g.clip(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; for (let y = -12; y < 13; y++) for (let x = -9; x < 10; x++) { const X = x * 39 + (y & 1 ? 19.5 : 0), Y = y * 34; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * 21, Y + Math.sin(a) * 21); } g.stroke(); } g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, c - 12, 0, 7); g.stroke(); g.lineWidth = 17; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; g.beginPath(); g.arc(0, 0, c - 33, a, a + 0.16); g.stroke(); }
      g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2); for (const d of [118, 152]) { g.beginPath(); g.moveTo(-24, -d - 22); g.lineTo(0, -d); g.lineTo(24, -d - 22); g.lineTo(24, -d - 6); g.lineTo(0, -d + 16); g.lineTo(-24, -d - 6); g.closePath(); g.fill(); } g.restore(); }
    });
    const beamTex = tex(8, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(255,255,255,.8)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
    const G = {
      floor: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), beam: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0), stand: new THREE.CylinderGeometry(1.5, 2.1, 0.7, 8).translate(0, 0.35, 0), rim: new THREE.TorusGeometry(1.62, 0.11, 6, 32).rotateX(Math.PI / 2).translate(0, 0.72, 0),
      gem: new THREE.IcosahedronGeometry(0.62, 0), shell: new THREE.IcosahedronGeometry(0.98, 1), ring: new THREE.TorusGeometry(1.42, 0.075, 6, 40), timer: new THREE.RingGeometry(1.9, 2.3, 48, 1, 0, Math.PI * 2).rotateX(-Math.PI / 2), wave: new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
    };
    const dark = new THREE.MeshBasicMaterial({ color: '#141a38', toneMapped: false }), white = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const sides = o.bases.map((b, t) => {
      const hex = o.colors[t], c = new THREE.Color(hex), base = new THREE.Group(), core = new THREE.Group(); base.position.set(b.x, 0, b.z);
      const floor = quiet(new THREE.Mesh(G.floor, flat(hex, { map: floorTex, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -11, polygonOffsetUnits: -11 }))); floor.scale.set(o.home, 1, o.home); floor.position.y = 0.05; floor.renderOrder = -7;
      const stand = quiet(new THREE.Mesh(G.stand, dark)), rim = quiet(new THREE.Mesh(G.rim, new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }))), beam = quiet(new THREE.Mesh(G.beam, flat(hex, { map: beamTex, opacity: 0.5, blending: THREE.AdditiveBlending }))); beam.scale.set(1.5, 34, 1.5); beam.renderOrder = 2; base.add(floor, stand, rim, beam);
      const gem = quiet(new THREE.Mesh(G.gem, white)), shell = quiet(new THREE.Mesh(G.shell, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))), lit = new THREE.MeshBasicMaterial({ color: c.clone().lerp(new THREE.Color('#fff'), 0.35), toneMapped: false }), r1 = quiet(new THREE.Mesh(G.ring, lit)), r2 = quiet(new THREE.Mesh(G.ring, lit));
      const glow = quiet(new THREE.Sprite(new THREE.SpriteMaterial({ map: o.glowTex, color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); glow.scale.setScalar(7.5); glow.renderOrder = 3;
      const ray = quiet(new THREE.Mesh(G.beam, flat(hex, { map: beamTex, opacity: 0.6, blending: THREE.AdditiveBlending }))); ray.scale.set(0.45, 40, 0.45); ray.renderOrder = 2;
      const timer = quiet(new THREE.Mesh(G.timer, flat('#ffffff', { opacity: 0.85 }))); timer.renderOrder = -5; core.add(gem, shell, r1, r2, glow, ray, timer); scene.add(base, core);
      return { base, floor, beam, rim, core, gem, shell, r1, r2, glow, ray, timer, x: b.x, y: 2.7, z: b.z, k: 1 };
    });
    const waves = Array.from({ length: 4 }, () => { const m = quiet(new THREE.Mesh(G.wave, flat('#fff', { opacity: 0 }))); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 1 }; });
    return {
      frame(time, dt, cores) {
        cores.forEach((c, t) => {
          const s = sides[t], home = c.st === 'home'; s.core.visible = c.st !== 'off'; s.floor.material.opacity = 0.72 + 0.16 * Math.sin(time * (home ? 1.6 : 7) + t); s.floor.rotation.y = time * 0.12; s.beam.visible = home; s.beam.material.opacity = 0.42 + 0.1 * Math.sin(time * 2);
          if (!s.core.visible) return; const far = Math.hypot(c.x - s.x, c.z - s.z) > 14, e = far || c.st === 'carried' ? 1 : 1 - Math.exp(-dt * 9); s.x += (c.x - s.x) * e; s.z += (c.z - s.z) * e; s.y += (c.y - s.y) * (far ? 1 : 1 - Math.exp(-dt * 12));      // (it glides up to whoever grabs it)
          s.core.position.set(s.x, s.y + 0.16 * Math.sin(time * 2.6 + t), s.z); const q = c.st === 'carried' ? 0.72 : 1; s.k += (q - s.k) * (1 - Math.exp(-dt * 8));
          for (const m of [s.gem, s.shell]) m.scale.setScalar(s.k * (1 + 0.06 * Math.sin(time * 7))); s.r1.scale.setScalar(s.k); s.r2.scale.setScalar(s.k * 0.86); s.gem.rotation.y = time * 1.7; s.shell.rotation.set(time * 0.7, -time, 0); s.r1.rotation.set(time * 1.3, time * 0.9, 0); s.r2.rotation.set(1.4 - time, 0.5, time * 1.6);
          s.glow.material.opacity = 0.75 + 0.2 * Math.sin(time * 5); s.ray.visible = !home; s.ray.material.opacity = 0.5 + 0.25 * Math.sin(time * 8); s.timer.visible = c.st === 'down'; if (s.timer.visible) { s.timer.position.y = 0.12 - s.core.position.y; const k = Math.max(0, Math.min(1, c.left / o.down)); s.timer.scale.setScalar(0.5 + 0.5 * k); s.timer.material.opacity = c.left < 4 ? 0.4 + 0.5 * Math.abs(Math.sin(time * 6)) : 0.85; }
        });
        for (const w of waves) if (w.t < 1) { w.t = Math.min(1, w.t + dt / 0.9); const e = 1 - Math.pow(1 - w.t, 3); w.m.scale.setScalar(1 + w.R * e); w.m.material.opacity = 0.9 * (1 - w.t); if (w.t >= 1) w.m.visible = false; }
      },
      pop(x, y, z, hex, R = 22) { const w = waves.find(q => q.t >= 1) || waves[0]; w.t = 0; w.R = R; w.m.position.set(x, y + 0.14, z); w.m.material.color.set(hex); w.m.visible = true; },
    };
  }
  window.NRHeistView = { create };
})();
