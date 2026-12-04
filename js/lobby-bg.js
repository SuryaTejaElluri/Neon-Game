// =====================================================================
// Lobby background: a flat painted image (assets/lobby-bg.jpg) behind the
// 3D bike podium. No 3D scenery, so the lobby costs almost nothing to draw.
// The renderer must be created with { alpha: true } so the image shows through.
//   NRLobbyBG.build(THREE, scene, renderer, opt) -> { update(dt, t) }
// To change the look, just replace assets/lobby-bg.jpg (16:9, ~1920x1080 or larger).
// =====================================================================
(function () {
  'use strict';
  const IMAGE = 'assets/lobby-bg.jpg';
  window.NRLobbyBG = {
    build(THREE, scene, renderer, opt) {
      // ---- the image, as a fixed full-screen layer behind the WebGL canvas
      const bg = document.createElement('div');
      bg.id = 'lobbyBg';
      bg.style.cssText = 'position:fixed;inset:-2%;z-index:-1;pointer-events:none;' +
        `background:#3b8cf2 url("${IMAGE}") center 62% / cover no-repeat;will-change:transform`;
      document.body.prepend(bg);
      document.body.style.background = 'transparent';   // body's own fill would paint over a z-index:-1 layer
      renderer.setClearColor(0x000000, 0);

      // ---- lighting for the bike: sky-blue environment + sun, matching the picture
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { top: { value: new THREE.Color(0x0f58d8) }, mid: { value: new THREE.Color(0x3b8cf2) }, low: { value: new THREE.Color(0xbfe4ff) } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top, mid, low; varying vec3 vP;
          void main(){ float h = vP.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.12, h)); c = mix(c, top, smoothstep(0.12, 0.6, h));
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      });
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), skyMat));
      const g = new THREE.Mesh(new THREE.CircleGeometry(19, 24), new THREE.MeshBasicMaterial({ color: 0x5f86d8 }));
      g.rotation.x = -Math.PI / 2; g.position.y = -1; envScene.add(g);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(envScene, 0.04, 0.1, 100).texture; pm.dispose();
      scene.add(new THREE.HemisphereLight(0xdcefff, 0x5e78b0, 1.15));
      const sun = new THREE.DirectionalLight(0xfff4e0, 2.0); sun.position.set(40, 60, 50); scene.add(sun);

      // ---- subtle parallax: the picture drifts opposite to the mouse
      let px = 0, py = 0, tx = 0, ty = 0;
      addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
      return {
        update(dt) {
          const k = 1 - Math.exp(-dt * 3);
          px += (tx - px) * k; py += (ty - py) * k;
          bg.style.transform = `translate(${(px * 14).toFixed(2)}px, ${(py * 8).toFixed(2)}px)`;
        },
      };
    },
  };
})();
