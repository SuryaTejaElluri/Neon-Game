// =====================================================================
// How the dragon of the dragon fight looks (its rules: js/dragon.js). Only loaded for such a race.
//   const V = NRDragonView.create(THREE, scene, { low, glowTex, emit, D })
//        low: low graphics; emit(x, y, z, hex, vx, vy, vz, life, gravity): one spark of the race page; D: NRDragon.create(Sim)
//   V.level(lv)                       puts on the colours of dragon 1, 2 or 3
//   V.update(d, alpha, dt, time)      every picture. alpha: how far between the last two steps (practice), 1 online
//   V.show(on)
//   V.mouth                           where its mouth is (Vector3), V.tail: the tip of its tail
//   V.hit(k)                          it was hit (k: how hard, 0..1), V.weak(k, m): its weak spot glows, m metres behind its head
//   V.record(f) / V.replay(a, b, k, time)   the kill cam keeps and replays it (f, a, b: plain objects, record fills them in)
// The whole body is ONE mesh. It lies along the dragon's spine (the way its head took), and the graphics card bends it: every
// picture only sends the 84 points of that line. Scales are a painted texture, everything else has one of a few flat colours, in
// three hard steps of light and with an ink line around it, like bikes and riders.
// =====================================================================
(function () {
  'use strict';
  const R = window.NRDragon, SP = R.SP, MAXN = R.MAXN;
  // its colours: scales (back, side, low), belly (light, dark), the lines on it, then the flat ones: head, brow, mane, horn, mouth, eye; its fire
  const LOOKS = [
    { back: '#ffcf45', side: '#ff9a1c', low: '#ef5f0c', belly: ['#fff3cf', '#ffdf9a'], dark: 'rgba(140,34,6,.85)', lite: 'rgba(255,240,170,.75)', rib: 'rgba(196,110,30,.85)', head: '#ffa424', brow: '#ffbe3a', mane: '#ff4a1c', horn: '#fff0d2', maw: '#8a1014', eye: '#d9fbff', fire: ['#fff6c8', '#ffae1f', '#ff3510'], glow: .4 },
    { back: '#f2fdff', side: '#8adcff', low: '#2f86dd', belly: ['#ffffff', '#cdeeff'], dark: 'rgba(18,62,140,.85)', lite: 'rgba(255,255,255,.85)', rib: 'rgba(70,140,210,.85)', head: '#9fe4ff', brow: '#d8f6ff', mane: '#2f6bff', horn: '#ffffff', maw: '#143a7c', eye: '#ffd84a', fire: ['#ffffff', '#8fe9ff', '#2f7bff'], glow: .3 },
    { back: '#6a45a8', side: '#43297a', low: '#24164a', belly: ['#c79bff', '#8a57dd'], dark: 'rgba(8,2,24,.9)', lite: 'rgba(226,160,255,.6)', rib: 'rgba(70,24,120,.9)', head: '#4a3086', brow: '#7a55c8', mane: '#ff2fd0', horn: '#efe2ff', maw: '#6a0c56', eye: '#ff6cf0', fire: ['#fff2ff', '#ff62d8', '#7434e8'], glow: .55 },
  ];
  const PAL = { head: 0, brow: 1, mane: 2, horn: 3, maw: 4, black: 5, eye: 6 };

  window.NRDragonView = {
    LOOKS,
    create(THREE, scene, o) {
      const LOW = !!o.low, V3 = (x, y, z) => new THREE.Vector3(x, y, z), D = o.D, tmp = new THREE.Color(), root = new THREE.Group(); root.name = 'dragon'; root.visible = false; scene.add(root);

      // ---------------------------------------------------------------- putting shapes together
      const buf = () => ({ P: [], N: [], C: [], I: [] });
      function put(b, geo, pal) {
        const p = geo.attributes.position, n = geo.attributes.normal, at = b.P.length / 3;
        for (let i = 0; i < p.count; i++) { b.P.push(p.getX(i), p.getY(i), p.getZ(i)); b.N.push(n.getX(i), n.getY(i), n.getZ(i)); b.C.push(pal); }
        const x = geo.index; if (x) for (let i = 0; i < x.count; i++) b.I.push(at + x.getX(i)); else for (let i = 0; i < p.count; i++) b.I.push(at + i); geo.dispose();
      }
      // a round body along a line: W, H = half width and half height at 0..1 of it
      function loft(b, P, W, H, pal, q = {}) {
        const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = q.n || 16, m = q.m || 12, up = q.up || V3(0, 1, 0), pos = [], idx = [];
        for (let i = 0; i <= n; i++) {
          const u = i / n, e = c.getPointAt(u), t = c.getTangentAt(u), r = V3(0, 0, 0).crossVectors(t, up).normalize(), v = V3(0, 0, 0).crossVectors(r, t).normalize(), w = W(u), h = H(u);
          for (let k = 0; k <= m; k++) { const a = k / m * Math.PI * 2; pos.push(e.x + (r.x * Math.cos(a) * w + v.x * Math.sin(a) * h), e.y + (r.y * Math.cos(a) * w + v.y * Math.sin(a) * h), e.z + (r.z * Math.cos(a) * w + v.z * Math.sin(a) * h)); }
        }
        for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, d = a + m + 1; idx.push(a, d, a + 1, d, d + 1, a + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const N = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (m + 1), d = a + m, s = V3(N.getX(a) + N.getX(d), N.getY(a) + N.getY(d), N.getZ(a) + N.getZ(d)).normalize(); N.setXYZ(a, s.x, s.y, s.z); N.setXYZ(d, s.x, s.y, s.z); }
        put(b, g, pal);
      }
      const ball = (b, x, y, z, sx, sy, sz, pal, rx = 0, ry = 0, rz = 0) => put(b, new THREE.SphereGeometry(1, 14, 10).applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz))), pal);
      const along = L => u => { const x = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i, s = f * f * (3 - 2 * f); return L[i] + (L[i + 1] - L[i]) * s; };
      const spike = r => u => r * (1 - u) + 0.012;
      function mesh(b, extra) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3)); g.setAttribute('aPal', new THREE.Float32BufferAttribute(b.C, 1)); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k], 1)); g.setIndex(b.I); return g;
      }

      // ---------------------------------------------------------------- the head, looking along +x
      const top = buf(), low = buf(), m = LOW ? 0.7 : 1, S = k => Math.max(6, Math.round(k * m));
      loft(top, [V3(-4, -.5, 0), V3(-1.5, .25, 0), V3(1, .55, 0), V3(3.4, .3, 0), V3(6, .15, 0), V3(7.9, .25, 0), V3(8.7, .05, 0)], along([2.4, 2.6, 2.35, 1.5, 1.3, 1.25, .35]), along([2.3, 2.35, 1.9, 1.05, .85, .95, .3]), PAL.head, { n: S(40), m: S(20) });
      loft(low, [V3(-2, -1.5, 0), V3(1, -2.6, 0), V3(3.8, -3.6, 0), V3(6.4, -4.1, 0)], along([1.9, 1.55, 1.05, .35]), along([1.0, .75, .5, .25]), PAL.head, { n: S(24), m: S(16) });
      loft(top, [V3(-1.5, -.8, 0), V3(1.5, -1.6, 0), V3(5.6, -1.2, 0)], along([1.7, 1.35, .7]), along([1.0, 1.0, .4]), PAL.maw, { n: 12, m: 10 });
      loft(low, [V3(.5, -1.9, 0), V3(3, -2.75, .1), V3(5.2, -2.7, .3), V3(6.8, -2.2, .2)], along([.8, .62, .34, .06]), along([.22, .18, .12, .04]), PAL.mane, { n: 14, m: 8 });
      for (const z of [-1, 1]) {
        for (let k = 0; k < 7; k++) { const x = 2.7 + k * .82, w = [1.42, 1.32, 1.22, 1.16, 1.12, 1.05, .72][k], l = [.55, .6, .7, .7, .85, 1.5, 1.0][k]; loft(top, [V3(x, -.32, z * w * .9), V3(x + .06, -.32 - l * .6, z * w * .92), V3(x - .1, -.32 - l, z * w * .86)], spike(.2), spike(.2), PAL.horn, { n: 4, m: 6, up: V3(1, 0, 0) }); }
        for (let k = 0; k < 6; k++) { const x = 2.2 + k * .74, y = -2.35 - k * .2, w = 1.15 - k * .13, l = [.5, .55, .6, .7, 1.15, .7][k]; loft(low, [V3(x, y, z * w), V3(x + .1, y + l * .6, z * w), V3(x, y + l, z * w * .95)], spike(.18), spike(.18), PAL.horn, { n: 4, m: 6, up: V3(1, 0, 0) }); }
        ball(top, 2.32, 1.28, z * 1.67, 1.08, .58, .26, PAL.black, 0, -z * .38, -.22); ball(top, 2.38, 1.3, z * 1.8, .92, .44, .32, PAL.eye, 0, -z * .38, -.22); ball(top, 2.5, 1.28, z * 2.08, .1, .36, .1, PAL.black);
        loft(top, [V3(4.6, 1.0, z * 1.05), V3(3.2, 1.75, z * 1.75), V3(1.3, 2.25, z * 1.95), V3(-1.4, 3.0, z * 2.6)], along([.16, .5, .55, .04]), along([.14, .34, .4, .04]), PAL.brow, { n: S(16), m: 9 });
        ball(top, 7.4, .82, z * .7, .74, .46, .5, PAL.head, 0, 0, .25); ball(top, 7.86, 1.02, z * .96, .27, .09, .15, PAL.black, 0, -z * .5, .3);
        loft(top, [V3(-.4, 2.0, z * 1.15), V3(-2.4, 4.2, z * 1.9), V3(-5.2, 5.8, z * 2.7), V3(-8.2, 6.0, z * 3.0), V3(-10.4, 7.2, z * 3.2)], along([.62, .52, .4, .26, .04]), along([.62, .52, .4, .26, .04]), PAL.horn, { n: S(28), m: 9 });
        loft(top, [V3(-3.4, 4.9, z * 2.2), V3(-3.9, 6.6, z * 2.9), V3(-5.2, 8.0, z * 3.3)], along([.36, .26, .03]), along([.36, .26, .03]), PAL.horn, { n: 9, m: 8 });
        for (let k = 0; k < 3; k++) loft(top, [V3(-.6 - k * .5, -1.4 + k * .5, z * 2.0), V3(-2.6 - k * .6, -1.9 + k * .9, z * (3.2 + k * .3)), V3(-5.2 - k * .5, -1.4 + k * 1.3, z * (3.8 + k * .5))], along([.62, .5, .03]), along([.3, .22, .02]), PAL.mane, { n: 9, m: 8 });
      }
      { let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
        for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 11; k++) { const a = -.5 + (k + ring * .5) / 10 * (Math.PI + 1), r = 2.0 - ring * .1, x = -1.6 - ring * 1.6, l = 1 + rnd() * .5; loft(top, [V3(x, Math.sin(a) * r, Math.cos(a) * r), V3(x - 2.4 * l, Math.sin(a) * (r + 1.5) + .3, Math.cos(a) * (r + 1.4)), V3(x - 5.4 * l, Math.sin(a) * (r + 2.0) + 1.5, Math.cos(a) * (r + 1.6))], along([.75, .6, .03]), along([.34, .26, .02]), PAL.mane, { n: S(9), m: 8 }); }
        for (let k = -2; k <= 2; k++) loft(low, [V3(4.6 - Math.abs(k) * .7, -3.9, k * .34), V3(4.0 - Math.abs(k) * .7, -5.0, k * .6), V3(2.4 - Math.abs(k) * .5, -6.2 + Math.abs(k) * .5, k * .9)], along([.34, .26, .02]), along([.24, .18, .02]), PAL.mane, { n: 8, m: 7 }); }
      // the two long whiskers: they swing (aM: how far out, 0..1)
      const wBuf = buf(), wOut = []; for (const z of [-1, 1]) { const at = wBuf.P.length / 3; loft(wBuf, [V3(7.4, .1, z * 1.1), V3(8.6, -.4, z * 3.0), V3(6.6, 1.6, z * 5.6), V3(2.4, 2.4, z * 7.2), V3(-2, .8, z * 8.4), V3(-6, 2.0, z * 9.4)], along([.2, .15, .115, .085, .055, .015]), along([.2, .15, .115, .085, .055, .015]), PAL.brow, { n: S(40), m: 7 }); for (let i = at; i < wBuf.P.length / 3; i++) wOut.push(Math.min(1, Math.abs(Math.abs(wBuf.P[i * 3 + 2]) - 1.1) / 8.3)); }
      { const at = top.P.length / 3; top.P.push(...wBuf.P); top.N.push(...wBuf.N); top.C.push(...wBuf.C); for (const i of wBuf.I) top.I.push(at + i); }
      const topM = new Array(top.C.length - wOut.length).fill(0).concat(wOut);

      // ---------------------------------------------------------------- the body: a tube and the fins on its back. x: to the right, y: up, z: towards the
      // tail, all in units of how thick it is there. aS: 0..1 of its length, aM: metres behind the head
      const body = buf(), bS = [], bM = [], bV = [], RINGS = LOW ? 92 : 156, SIDES = LOW ? 12 : 18;
      for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= SIDES; k++) { const a = k / SIDES * Math.PI * 2; body.P.push(Math.cos(a), Math.sin(a), 0); body.N.push(Math.cos(a), Math.sin(a), 0); body.C.push(-1); bS.push(i / RINGS); bM.push(0); bV.push(1 - k / SIDES); }
      for (let i = 0; i < RINGS; i++) for (let k = 0; k < SIDES; k++) { const a = i * (SIDES + 1) + k, d = a + SIDES + 1; body.I.push(a, d, a + 1, d, d + 1, a + 1); }
      { const dia = (y, z, w, l) => [[w, y, z], [0, y + .02, z + l], [-w, y, z], [0, y + .02, z - l]], tri = [];
        const a = dia(.8, 0, .24, .62), b2 = dia(1.42, .5, .13, .36), tip = [0, 1.98, 1.55];
        for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; tri.push([a[k], a[j], b2[k]], [b2[k], a[j], b2[j]], [b2[k], b2[j], tip]); }
        const mid = [0, 1.2, .5];
        for (let f = 0; f < 58; f++) for (const t of tri) {
          const e1 = V3(...t[1]).sub(V3(...t[0])), e2 = V3(...t[2]).sub(V3(...t[0])), n = e1.cross(e2).normalize(), out = n.dot(V3((t[0][0] + t[1][0] + t[2][0]) / 3 - mid[0], (t[0][1] + t[1][1] + t[2][1]) / 3 - mid[1], (t[0][2] + t[1][2] + t[2][2]) / 3 - mid[2])) > 0, l = out ? t : [t[0], t[2], t[1]], s = out ? 1 : -1, at = body.P.length / 3, big = .82 + .3 * (f % 2);
          for (const q of l) { body.P.push(q[0], .8 + (q[1] - .8) * big, q[2]); body.N.push(n.x * s, n.y * s, n.z * s); body.C.push(PAL.mane); bS.push(0); bM.push(4.4 + f * 2.08); bV.push(0); } body.I.push(at, at + 2, at + 1);
        } }

      // ---------------------------------------------------------------- materials
      const steps = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
      const line = new Float32Array(MAXN * 4), lineTex = new THREE.DataTexture(line, MAXN, 1, THREE.RGBAFormat, THREE.FloatType); lineTex.needsUpdate = true;
      const skins = LOOKS.map(L => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const q = c.getContext('2d'), w = 256, h = 512, g = q.createLinearGradient(0, 0, 0, h);
        [[0, L.low], [.12, L.side], [.25, L.back], [.38, L.side], [.5, L.low], [.6, L.belly[1]], [.75, L.belly[0]], [.9, L.belly[1]], [1, L.low]].forEach(([a, e]) => g.addColorStop(a, e)); q.fillStyle = g; q.fillRect(0, 0, w, h);
        for (let r = 0; r < 18; r++) for (let k = -1; k < 5; k++) { const y = r * 16 - 6, x = k * 64 + (r % 2) * 32; if (y > h * .54) continue; q.lineWidth = 5; q.strokeStyle = L.dark; q.beginPath(); q.arc(x + 20, y + 8, 27, -1.25, 1.25); q.stroke(); q.lineWidth = 3; q.strokeStyle = L.lite; q.beginPath(); q.arc(x + 14, y + 8, 27, -.9, .9); q.stroke(); }
        q.strokeStyle = L.rib; q.lineWidth = 6; for (let x = 0; x < w; x += 64) { q.beginPath(); q.moveTo(x, h * .575); q.quadraticCurveTo(x + 18, h * .75, x, h * .925); q.stroke(); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
      const U = { spineT: { value: lineTex }, len: { value: 90 }, last: { value: 60 }, time: { value: 0 }, pal: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, glow: { value: 1 }, skin: { value: .4 }, hot: { value: new THREE.Vector3() }, sway: { value: 0 }, weak: { value: new THREE.Vector2(0, 0) } };
      const BEND = `uniform sampler2D spineT; uniform float len, last, time; attribute float aS, aM;
        vec3 pt(int i){ return texelFetch(spineT, ivec2(clamp(i, 0, ${MAXN - 1}), 0), 0).xyz; }
        vec3 sp(float k){ int i = int(k); float f = k - float(i), g = 1.0 - f, f2 = f * f, f3 = f2 * f; return (pt(i - 1) * g * g * g + pt(i) * (4.0 - 6.0 * f2 + 3.0 * f3) + pt(i + 1) * (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) + pt(i + 2) * f3) / 6.0; }
        float fat(float u){ return u < 0.1 ? 0.74 + 2.6 * u : u < 0.42 ? 1.0 : 0.06 + 0.94 * pow(max(0.0, 1.0 - (u - 0.42) / 0.58), 0.85); }
        void bend(out vec3 P, out vec3 N){
          float m = aS * len + aM, k = min(m / ${SP.toFixed(2)}, last), u = clamp(m / len, 0.0, 1.0); vec3 c = sp(k), t = sp(min(k + 0.7, last)) - sp(max(k - 0.7, 0.0)); t = normalize(t + vec3(1e-5, 0.0, 0.0));
          vec3 r = normalize(cross(t, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-5)), v = cross(r, t);
          float f = ${R.BODY.toFixed(2)} * fat(u) * (1.0 + 0.035 * sin(m * 0.55 - time * 5.0)) * (aM > 0.0 ? smoothstep(len, len - 4.0, m) : 1.0);
          P = c + (r * position.x + v * position.y + t * position.z) * f; N = normalize(r * normal.x + v * normal.y + t * normal.z); }
        `;
      const SWAY = 'uniform float time, sway; attribute float aM;', SWING = 'vec3 swing(vec3 p){ float q = aM * aM; p.y += q * (1.1 * sin(time * 3.1 + p.z * 0.4 - aM * 3.0) - 0.6 * sway); p.x -= q * abs(sway) * 1.6; p.z += q * 0.7 * sin(time * 2.3 + aM * 4.0); return p; }';
      function toon(bent) {
        const M = new THREE.MeshToonMaterial({ gradientMap: steps, map: bent ? skins[0] : null });
        M.onBeforeCompile = s => {
          for (const k in U) s.uniforms[k] = U[k];
          s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aPal; varying vec4 vPal; uniform vec4 pal[7]; uniform float skin; ${bent ? 'attribute float aV; varying float vM; ' + BEND : SWAY + SWING}`)
            .replace('#include <uv_vertex>', `#include <uv_vertex>\nvPal = aPal < -0.5 ? vec4(1.0, 1.0, 1.0, -1.0 - skin) : pal[int(aPal + 0.5)];${bent ? '\nvM = aS * len + aM; vMapUv = vec2(vM / 2.8, aV);' : ''}`)
            .replace('#include <beginnormal_vertex>', bent ? 'vec3 bentP, objectNormal; bend(bentP, objectNormal);' : 'vec3 objectNormal = vec3(normal);').replace('#include <begin_vertex>', bent ? 'vec3 transformed = bentP;' : 'vec3 transformed = swing(position);');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPal; uniform float glow; uniform vec3 hot;${bent ? ' varying float vM; uniform vec2 weak; uniform float time;' : ''}`)
            .replace('#include <map_fragment>', bent ? 'diffuseColor.rgb = vPal.a < -0.5 ? texture2D(map, vMapUv).rgb : vPal.rgb;' : 'diffuseColor.rgb = vPal.rgb;')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (vPal.a < -0.5 ? -1.0 - vPal.a : vPal.a) * glow + hot;' + (bent ? ' { float w = weak.y * (1.0 - smoothstep(3.4, 5.6, abs(vM - weak.x))), q = 0.5 + 0.5 * sin(vM * 2.6 - time * 8.0); vec3 c = mix(vec3(0.22, 0.8, 0.03), vec3(0.86, 1.0, 0.42), q); diffuseColor.rgb = mix(diffuseColor.rgb, c, w * 0.9); totalEmissiveRadiance = mix(totalEmissiveRadiance, c * 1.15, w); }' : ''));
        };
        M.customProgramCacheKey = () => 'dragon' + (bent ? 1 : 0); return M;
      }
      // the ink line: the same shape once more, back faces only, a little thicker
      function ink(bent) {
        return new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, vertexShader: `#include <common>
          ${bent ? BEND : SWAY + SWING} attribute float aPal; void main(){ vec3 P, N; ${bent ? 'bend(P, N);' : 'P = swing(position); N = normal;'} vec4 mv = modelViewMatrix * vec4(P, 1.0); float w = aPal > 3.5 ? 0.0 : 0.035 + 0.0030 * max(-mv.z, 1.0); mv.xyz += normalize(normalMatrix * N) * w; gl_Position = projectionMatrix * mv; }`,
          fragmentShader: 'void main(){ gl_FragColor = vec4(0.045, 0.012, 0.03, 1.0); }' });
      }
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.onBeforeCompile = s => { for (const k in U) s.uniforms[k] = U[k]; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BEND).replace('#include <begin_vertex>', 'vec3 bentP, bentN; bend(bentP, bentN); vec3 transformed = bentP;'); }; depth.customProgramCacheKey = () => 'dragonDepth';

      // ---------------------------------------------------------------- the parts in the scene
      const bodyGeo = mesh(body, { aS: bS, aM: bM, aV: bV }), topGeo = mesh(top, { aM: topM }), lowGeo = mesh(low, { aM: new Array(low.C.length).fill(0) }), mBody = toon(true), mHead = toon(false), iBody = ink(true), iHead = ink(false);
      const add = (to, geo, mat, shadow) => { const e = new THREE.Mesh(geo, mat); e.frustumCulled = false; e.castShadow = !!shadow; to.add(e); return e; };
      const bodyMesh = add(root, bodyGeo, mBody, true); bodyMesh.customDepthMaterial = depth; add(root, bodyGeo, iBody);
      const head = new THREE.Group(), skull = new THREE.Group(), jaw = new THREE.Group(), HS = .82, PIV = V3(-1.6, -1.1, 0); head.rotation.order = 'YZX'; root.add(head); head.add(skull); skull.scale.setScalar(HS); skull.position.set(-1.9, .45, 0); skull.add(jaw); jaw.position.copy(PIV);
      add(skull, topGeo, mHead, true); add(skull, topGeo, iHead); const jawIn = new THREE.Group(); jawIn.position.copy(PIV).multiplyScalar(-1); jaw.add(jawIn); add(jawIn, lowGeo, mHead, true); add(jawIn, lowGeo, iHead);
      const shine = (hex, s) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: o.glowTex, color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); e.scale.setScalar(s); e.renderOrder = 4; return e; };
      const eyes = [-1, 1].map(z => { const e = shine('#fff', 4.4); e.position.set(2.5, 1.3, z * 2.05); skull.add(e); return e; }), throat = shine('#ffa030', 7); throat.position.set(3.2, -1.6, 0); skull.add(throat);

      // ---------------------------------------------------------------- its fire: points that the graphics card moves along the fan, and the red fan on the floor before it
      const FN = LOW ? 130 : 360, seed = new Float32Array(FN * 4); for (let i = 0; i < FN; i++) { seed[i * 4] = Math.random() * 2 - 1; seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random() * 6.283; }
      const FU = { map: { value: o.glowTex }, time: U.time, from: { value: V3(0, 0, 0) }, h: { value: 0 }, reach: { value: 0 }, power: { value: 0 }, scale: { value: 600 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } };
      const fireGeo = new THREE.BufferGeometry(); fireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); fireGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
      const fire = new THREE.Points(fireGeo, new THREE.ShaderMaterial({ uniforms: FU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `attribute vec4 seed; uniform vec3 from; uniform float time, h, reach, power, scale; varying float vP, vA, vR;
          void main(){ float p = fract(time * (1.5 + 0.7 * seed.y) + seed.z), r = reach * pow(p, 0.85), a = h + seed.x * ${R.WIDE.toFixed(3)} * (0.35 + 0.65 * p) + 0.05 * sin(time * 9.0 + seed.w) * p; vec3 q = vec3(from.x + cos(a) * r, mix(from.y, 1.4, min(1.0, p * 1.7)) + 3.4 * p * p * (0.3 + seed.y) + sin(seed.w) * 1.2 * p, from.z - sin(a) * r);
          vec4 mv = modelViewMatrix * vec4(q, 1.0); vP = p; vA = power * smoothstep(0.0, 0.06, p) * (1.0 - smoothstep(0.55, 1.0, p)) * smoothstep(3.0, 9.0, -mv.z); vR = seed.w + time * 3.0; float big = mix(1.6, ${LOW ? '9.0' : '7.0'}, sqrt(p)) * (0.75 + 0.5 * seed.y); gl_PointSize = min(420.0, big * scale / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv;
          vec4 up = projectionMatrix * (mv + vec4(0.0, 0.0, min(big * 0.9, -mv.z * 0.5), 0.0)); gl_Position.z = up.z / up.w * gl_Position.w; }`,      // (in front of the floor: no straight cut through a flame)
        fragmentShader: `uniform vec3 c0, c1, c2; varying float vP, vA, vR; void main(){ vec2 d = gl_PointCoord - 0.5; float a = atan(d.y, d.x), r = length(d) * 2.0 * (1.0 + 0.16 * sin(a * 3.0 + vR) + 0.1 * sin(a * 5.0 - vR * 1.7)); if (r > 1.0) discard; float s = (1.0 - r) * (1.0 - r) * vA;
          vec3 c = mix(mix(c0, c1, smoothstep(0.05, 0.5, vP + r * 0.22)), c2, smoothstep(0.52, 1.05, vP + r * 0.34)); s *= 0.78 + 0.22 * sin(vR * 5.0 + a * 2.0); c = mix(c, vec3(1.0), 0.22 * (1.0 - r) * (1.0 - vP)); gl_FragColor = vec4(c * s * 1.15, s * 0.62); }` }));
      fire.frustumCulled = false; fire.renderOrder = 5; fire.visible = false; root.add(fire);
      const FAN = 40, fanP = [], fanQ = [], fanI = []; for (let i = 0; i <= FAN; i++) for (const r of [0, 1]) { const a = (i / FAN * 2 - 1) * R.WIDE; fanP.push(Math.cos(a) * r * R.FLAME, 0, -Math.sin(a) * r * R.FLAME); fanQ.push(r, i / FAN * 2 - 1); } for (let i = 0; i < FAN; i++) fanI.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      const fanGeo = new THREE.BufferGeometry(); fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(fanP, 3)); fanGeo.setAttribute('q', new THREE.Float32BufferAttribute(fanQ, 2)); fanGeo.setIndex(fanI);
      const fanU = { t: { value: 0 }, a: { value: 0 }, time: U.time }, fan = new THREE.Mesh(fanGeo, new THREE.ShaderMaterial({ uniforms: fanU, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -16, polygonOffsetUnits: -16,
        vertexShader: 'attribute vec2 q; varying vec2 vQ; void main(){ vQ = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float t, a, time; varying vec2 vQ; void main(){ float r = vQ.x, e = abs(vQ.y), on = step(r, t), edge = smoothstep(0.86, 0.97, e) + smoothstep(0.975, 0.99, r), run = smoothstep(0.35, 0.5, abs(fract(r * 7.0 - time * 2.2) - 0.5)); gl_FragColor = vec4(mix(vec3(1.0, 0.09, 0.06), vec3(1.0, 0.62, 0.16), on * run), a * min(1.0, 0.24 + 0.34 * on * run + 0.7 * edge + 0.12 * on) * smoothstep(0.02, 0.1, r)); }` }));
      fan.renderOrder = -5; fan.position.y = .09; fan.frustumCulled = false; fan.visible = false; root.add(fan);

      // ---------------------------------------------------------------- every picture
      let look = LOOKS[0], lv = 0, sparkT = 0, tailT = 0, shake = 0, flash = 0;
      const P = { pitch: 0, roll: 0, jaw: .2, glow: 1, power: 0 }, mouth = V3(0, 0, 0), tail = V3(0, 0, 0), seen = { S: new Float32Array(MAXN * 3), sn: 0, ex: null, exN: 0 }, ease = (k, v, r, dt) => (P[k] += (v - P[k]) * (1 - Math.exp(-dt * r)));
      function level(n) {
        if (n === lv) return; lv = n; look = LOOKS[n - 1] || LOOKS[0]; mBody.map = skins[LOOKS.indexOf(look)]; U.skin.value = look.glow;
        const G = { head: look.glow, brow: look.glow, mane: .8, horn: .22, maw: .5, black: 0, eye: 3 }; for (const k in PAL) { tmp.set(k === 'black' ? '#120608' : look[k]); U.pal.value[PAL[k]].set(tmp.r, tmp.g, tmp.b, G[k]); }
        FU.c0.value.set(look.fire[0]); FU.c1.value.set(look.fire[1]); FU.c2.value.set(look.fire[2]); for (const e of eyes) e.material.color.set(look.eye); throat.material.color.set(look.fire[1]);
      }
      function upload(S, n) { for (let i = 0; i < MAXN; i++) { const a = Math.min(i, n - 1) * 3; line[i * 4] = S[a]; line[i * 4 + 1] = S[a + 1]; line[i * 4 + 2] = S[a + 2]; } lineTex.needsUpdate = true; U.last.value = Math.max(1, n - 2); }
      // stands it there: f = { S, sn, h, len, pitch, roll, jaw, power (its fire), warn (0..1), glow }
      function pose(f, time) {
        U.time.value = time % 1000; U.len.value = f.len; upload(f.S, f.sn); const s = shake > 0.01 ? shake * Math.sin(time * 61) * .5 : 0;
        head.position.set(f.S[0], f.S[1] + s, f.S[2]); head.rotation.set(f.roll, f.h, f.pitch); jaw.rotation.z = .24 - f.jaw * .52; U.sway.value = f.roll * 3; U.glow.value = f.glow;
        throat.material.opacity = Math.min(1, f.power + f.warn) * .9; throat.scale.setScalar(5 + 5 * Math.max(f.power, f.warn)); for (const e of eyes) e.material.opacity = .34 * f.glow;
        head.updateMatrixWorld(true); mouth.set(5.2, -1.7, 0).applyMatrix4(skull.matrixWorld); { const i = Math.min(f.sn - 1, Math.max(0, Math.round(f.len / SP))) * 3; tail.set(f.S[i], f.S[i + 1], f.S[i + 2]); }
        fire.visible = f.power > .01; if (fire.visible) { FU.from.value.copy(mouth); FU.h.value = f.h; FU.power.value = f.power; FU.reach.value = f.reach; }
        fan.visible = f.warn > .01 || f.power > .3; if (fan.visible) { const k = R.NOSE * .7; fan.position.x = f.S[0] + Math.cos(f.h) * k; fan.position.z = f.S[2] - Math.sin(f.h) * k; fan.rotation.y = f.h; fanU.t.value = f.power > .3 ? 1.1 : f.warn; fanU.a.value = f.power > .3 ? .5 * f.power : Math.min(1, f.warn * 5); }
      }
      const past = { S: new Float32Array(MAXN * 3) }, now = { S: seen.S, sn: 0, h: 0, len: 0, pitch: 0, roll: 0, jaw: 0, power: 0, reach: 0, warn: 0, glow: 1 };
      function update(d, alpha, dt, time) {
        level(d.lv); if (d.mode === 'dead') { root.visible = false; return; }
        // where it is between the last two steps
        const k = alpha; seen.x = d.x0 + (d.x - d.x0) * k; seen.y = d.y0 + (d.y - d.y0) * k; seen.z = d.z0 + (d.z - d.z0) * k; seen.h = d.h0 + R.angle(d.h - d.h0) * k;
        seen.px = d.px; seen.py = d.py; seen.pz = d.pz; seen.n = d.n; seen.len = d.len; seen.ex = d.ex; seen.exN = d.exN; D.spine(seen);
        const S = seen.S, M = d.mode, climb = Math.atan2(S[1] - S[10], Math.hypot(S[0] - S[9], S[2] - S[11]) + .3), breath = Math.sin(time * 2.1), tired = M === 'hunt' && d.rest > 0;
        const pitch = M === 'stun' ? -.16 + .05 * Math.sin(time * 5) : M === 'aim' ? -.42 : M === 'fall' ? .3 + .4 * Math.sin(time * 6) : M === 'warn' ? .5 : M === 'fire' ? -.2 : M === 'hurt' ? .62 : M === 'dying' ? .5 + .3 * Math.sin(time * 9) : climb * .85 + (tired ? -.1 : 0) + .04 * breath;
        ease('pitch', pitch, M === 'hurt' ? 14 : 8, dt); ease('roll', M === 'stun' ? .3 + .1 * Math.sin(time * 3.3) : M === 'fall' ? 1.1 * Math.sin(time * 4.2) : Math.max(-.5, Math.min(.5, -(d.tr || 0) * .34)), 5, dt);
        ease('jaw', M === 'fire' ? 1 : M === 'hurt' || M === 'dying' || M === 'dive' || M === 'fall' || M === 'rise' ? 1.05 : M === 'stun' ? .62 + .1 * Math.sin(time * 2.6) : M === 'aim' ? .4 + .5 * d.t : M === 'warn' ? .3 + .6 * d.t : d.dash > 0 ? 1.05 : M === 'leap' ? .6 : M === 'intro' ? .55 + .4 * Math.sin(time * 1.7) : tired ? .5 + .16 * Math.sin(time * 9) : .24 + .1 * breath, 13, dt);
        const angry = d.rage ? .5 + .5 * Math.sin(time * 7) : 0; ease('glow', M === 'stun' ? .28 : M === 'aim' || M === 'dive' ? 1.8 : M === 'warn' ? 1.9 : M === 'fire' ? 1.6 : tired ? .3 : 1.05 + angry * .5, 7, dt); ease('power', M === 'fire' && d.t < R.FIRE - .2 ? 1 : 0, M === 'fire' ? 16 : 7, dt);
        flash = Math.max(0, flash - dt * 2.6); shake *= Math.exp(-dt * 6); const w = M === 'dying' ? .25 + .75 * Math.pow(Math.min(1, d.t / R.DYING), 2) * (.6 + .4 * Math.sin(time * 26)) : flash * flash; tmp.set(look.fire[1]); { const e = w * .75, z = w * w * .35; U.hot.value.set(tmp.r * e + z + angry * .22, tmp.g * e + z, tmp.b * e + z); if (d.ice > 0) { const c = Math.min(1, d.ice / .5); U.hot.value.x += .05 * c; U.hot.value.y += .26 * c; U.hot.value.z += .5 * c; } }
        now.sn = seen.sn; now.h = seen.h; now.len = d.len; now.pitch = P.pitch; now.roll = P.roll; now.jaw = P.jaw; now.power = P.power; now.reach = M === 'fire' ? R.FLAME * Math.min(1, d.t / .35) : now.reach; now.warn = M === 'warn' ? Math.min(1, d.t / R.WARN) : 0; now.glow = P.glow;
        root.visible = true; pose(now, time); effects(d, dt, time);
      }
      // sparks: embers off its mane, steam from its nose when it is tired, and its tail burns off when it was hit
      function effects(d, dt, time) {
        const S = seen.S, n = seen.sn, r = (a, b) => a + Math.random() * (b - a); if (dt <= 0) return;
        if (!LOW && d.mode !== 'intro') for (sparkT += dt * (d.rage ? 60 : 26); sparkT >= 1; sparkT--) { const i = (Math.random() * Math.min(26, n)) * 1 | 0, a = i * 3; o.emit(S[a] + r(-2, 2), S[a + 1] + r(0, 2.6), S[a + 2] + r(-2, 2), Math.random() < .5 ? look.fire[0] : look.fire[1], r(-2, 2), r(1, 5), r(-2, 2), r(.5, 1.2), -1); }
        if (d.mode === 'hunt' && d.rest > 0 && Math.random() < dt * (LOW ? 14 : 34)) { const h = seen.h; o.emit(mouth.x + Math.cos(h) * 1.4, mouth.y + 1.6, mouth.z - Math.sin(h) * 1.4, '#c9d3ea', Math.cos(h) * 6 + r(-3, 3), r(1, 4), -Math.sin(h) * 6 + r(-3, 3), r(.5, .9), -2); }
        const burning = d.len - D.lengthOf(d) > .4 || d.mode === 'dying'; if (burning) for (tailT += dt * (LOW ? 90 : 260); tailT >= 1; tailT--) o.emit(tail.x + r(-1, 1), tail.y + r(-1, 1.4), tail.z + r(-1, 1), look.fire[Math.random() * 3 | 0], r(-9, 9), r(2, 13), r(-9, 9), r(.4, 1.1), 14);
        else tailT = 0;
      }
      level(1);
      return {
        root, mouth, tail, seen, level, update, get look() { return look; }, show(on) { root.visible = on; }, hit(k = 1) { flash = Math.max(flash, k); shake = Math.max(shake, 1.6 * k); }, weak(k, m) { U.weak.value.set(m, k); },
        reset() { flash = shake = 0; U.weak.value.y = 0; P.pitch = P.roll = P.power = 0; P.glow = 1; now.reach = 0; },
        record(f) { f.on = root.visible; if (!f.S) f.S = new Float32Array(MAXN * 3); f.S.set(seen.S); for (const k of ['sn', 'h', 'len', 'pitch', 'roll', 'jaw', 'power', 'reach', 'warn', 'glow']) f[k] = now[k]; const e = U.hot.value, w = U.weak.value; f.hx = e.x; f.hy = e.y; f.hz = e.z; f.wm = w.x; f.wk = w.y; },
        // the kill cam, between two kept pictures a and b (k: 0..1)
        replay(a, b, k, time) {
          root.visible = !!(a && a.on); if (!root.visible) return; if (!b || !b.on || b.sn !== a.sn) b = a; U.hot.value.set(a.hx, a.hy, a.hz); U.weak.value.set(a.wm, a.wk);
          for (const q of ['len', 'pitch', 'roll', 'jaw', 'power', 'reach', 'warn', 'glow']) past[q] = a[q] + (b[q] - a[q]) * k; past.h = a.h + R.angle(b.h - a.h) * k; past.sn = a.sn; for (let i = 0; i < a.sn * 3; i++) past.S[i] = a.S[i] + (b.S[i] - a.S[i]) * k;
          pose(past, time);
        },
        // for warming up: everything it can show, once
        parts: { fire, fan, FU }, setScale(v) { FU.scale.value = v; },
      };
    },
  };
})();
