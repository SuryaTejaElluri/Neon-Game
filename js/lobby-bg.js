// =====================================================================
// Lobby background: a painted image (assets/lobby-bg.jpg) behind the 3D bike
// podium, brought to life with cheap layers:
//   - 3D snowfall around the podium (far fine flakes + big soft flakes close to
//     the camera), drifting with gusts of wind; flakes pass in front of and behind the bike
//   - glints twinkling on the floor around the stage
//   - CSS layers over the picture: drifting clouds, slow sun rays, low mist,
//     and a gentle "breathing" zoom, so the picture never sits still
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
      const css = document.createElement('style');
      css.textContent = `
        #lobbyBg{position:fixed;inset:-3%;z-index:-1;pointer-events:none;overflow:hidden;will-change:transform}
        #lobbyBg .img{position:absolute;inset:0;background:#3b8cf2 url("${IMAGE}") center 62% / cover no-repeat;animation:nrBreath 38s ease-in-out infinite alternate;will-change:transform}
        #lobbyBg .clouds{position:absolute;left:0;top:0;width:200%;height:52%;opacity:.55;filter:blur(10px);
          background:radial-gradient(ellipse 9% 7% at 8% 30%,#fff 0,rgba(255,255,255,0) 70%),radial-gradient(ellipse 13% 6% at 22% 18%,#fff 0,rgba(255,255,255,0) 70%),
            radial-gradient(ellipse 8% 5% at 38% 36%,rgba(255,255,255,.9) 0,rgba(255,255,255,0) 70%),radial-gradient(ellipse 12% 7% at 58% 22%,#fff 0,rgba(255,255,255,0) 70%),
            radial-gradient(ellipse 9% 7% at 58% 30%,#fff 0,rgba(255,255,255,0) 70%),radial-gradient(ellipse 13% 6% at 72% 18%,#fff 0,rgba(255,255,255,0) 70%),
            radial-gradient(ellipse 8% 5% at 88% 36%,rgba(255,255,255,.9) 0,rgba(255,255,255,0) 70%);
          -webkit-mask:linear-gradient(#000 40%,transparent);mask:linear-gradient(#000 40%,transparent);
          animation:nrDrift 150s linear infinite;will-change:transform}
        #lobbyBg .clouds.b{top:6%;opacity:.35;filter:blur(16px);animation-duration:240s;animation-direction:reverse}
        #lobbyBg .rays{position:absolute;inset:-20%;opacity:.0;will-change:transform,opacity;
          background:repeating-conic-gradient(from 200deg at 88% 2%,rgba(255,250,225,.22) 0 2.5deg,rgba(255,250,225,0) 2.5deg 7deg);
          -webkit-mask:radial-gradient(circle at 88% 2%,#000 0,transparent 62%);mask:radial-gradient(circle at 88% 2%,#000 0,transparent 62%);
          animation:nrRays 14s ease-in-out infinite alternate, nrSpin 90s linear infinite;transform-origin:88% 2%}
        #lobbyBg .mist{position:absolute;left:-50%;width:200%;bottom:0;height:46%;opacity:.5;filter:blur(14px);
          background:radial-gradient(ellipse 14% 26% at 10% 70%,rgba(235,245,255,.85) 0,rgba(235,245,255,0) 70%),radial-gradient(ellipse 18% 22% at 32% 80%,rgba(235,245,255,.7) 0,rgba(235,245,255,0) 70%),
            radial-gradient(ellipse 14% 26% at 60% 70%,rgba(235,245,255,.85) 0,rgba(235,245,255,0) 70%),radial-gradient(ellipse 18% 22% at 82% 80%,rgba(235,245,255,.7) 0,rgba(235,245,255,0) 70%);
          animation:nrMist 60s ease-in-out infinite alternate;will-change:transform}
        @keyframes nrBreath{from{transform:scale(1)}to{transform:scale(1.045) translateY(-.6%)}}
        @keyframes nrDrift{from{transform:translateX(0)}to{transform:translateX(-50%)}}
        @keyframes nrMist{from{transform:translateX(0)}to{transform:translateX(20%)}}
        @keyframes nrRays{0%{opacity:.25}50%{opacity:.6}100%{opacity:.35}}
        @keyframes nrSpin{from{rotate:-4deg}to{rotate:4deg}}
        #lobbyBg.low .clouds,#lobbyBg.low .rays,#lobbyBg.low .mist{display:none}
        #lobbyBg.low .img{animation:none}
        @media (prefers-reduced-motion: reduce){#lobbyBg *{animation:none!important}}`;
      document.head.appendChild(css);
      const bg = document.createElement('div');
      bg.id = 'lobbyBg';
      bg.innerHTML = '<div class="img"></div><div class="clouds b"></div><div class="clouds"></div><div class="rays"></div><div class="mist"></div>';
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

      // ---- snowfall: world-space flakes falling through boxes around the podium (all motion in the shader)
      const wind = { value: new THREE.Vector2() }, time = { value: 0 }, pxScale = { value: 1 };
      const snowLayer = (n, box, centre, size, alpha, soft) => {
        const p = new Float32Array(n * 3), seed = new Float32Array(n);
        for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * box[0]; p[i * 3 + 1] = Math.random() * box[1]; p[i * 3 + 2] = Math.random() * box[2]; seed[i] = Math.random(); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false,
          uniforms: { time, wind, pxScale, box: { value: new THREE.Vector3(...box) }, centre: { value: new THREE.Vector3(...centre) },
                      size: { value: size }, alpha: { value: alpha }, soft: { value: soft } },
          vertexShader: `attribute float seed; uniform float time, size, pxScale; uniform vec2 wind; uniform vec3 box, centre; varying float vA;
            void main(){
              float fall = 0.55 + seed * 0.6;
              vec3 p = position + vec3(wind.x * (0.6 + seed * 0.8), -fall * time, wind.y * (0.6 + seed * 0.8));
              p.x += sin(time * (0.6 + seed) + seed * 40.0) * 0.35; p.z += cos(time * (0.5 + seed * 0.7) + seed * 17.0) * 0.25;
              p = mod(p, box) - box * 0.5 + centre;
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              gl_PointSize = min(36.0, size * (0.6 + seed * 0.8) * pxScale / max(0.3, -mv.z));
              vA = smoothstep(0.25, 1.2, -mv.z);                       // fade flakes right in front of the lens
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `uniform float alpha, soft; varying float vA;
            void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
              float a = mix(1.0 - smoothstep(0.55, 1.0, d), 1.0 - d * d, soft);
              gl_FragColor = vec4(mix(vec3(0.82, 0.9, 1.0), vec3(1.0), 1.0 - d), a * alpha * vA); }`,
        });
        const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
        effects.push(pts);
      };
      const effects = [];                     // hidden on low graphics
      snowLayer(700, [44, 16, 34], [0, 7.2, -9], 0.13, 0.95, 0.15);      // far: fine flakes behind and around the stage
      snowLayer(45, [12, 6, 9], [0, 2.6, 2.6], 0.11, 0.8, 1);      // near: big soft flakes drifting past the camera
      // glints on the floor around the stage
      {
        const n = 90, p = new Float32Array(n * 3), seed = new Float32Array(n);
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 3.6 + Math.random() * 9; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = 0.03; p[i * 3 + 2] = Math.sin(a) * r * 0.8 - 1.5; seed[i] = Math.random(); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time, pxScale },
          vertexShader: `attribute float seed; uniform float time, pxScale; varying float vA;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vA = pow(max(0.0, sin(time * (0.8 + seed * 1.6) + seed * 60.0)), 12.0);
              gl_PointSize = 0.09 * pxScale * (0.4 + vA) / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `varying float vA;
            void main(){ vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float star = max(1.0 - q.x * 6.0 * q.y - q.y * q.y, 0.0) * (1.0 - length(q) * 0.7);
              gl_FragColor = vec4(vec3(1.0, 0.98, 0.9), clamp(star, 0.0, 1.0) * vA); }`,
        });
        const g = new THREE.Points(geo, mat); g.frustumCulled = false; scene.add(g); effects.push(g);
      }
      const resize = () => { pxScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y * 0.55; };
      resize(); addEventListener('resize', () => setTimeout(resize, 0));
      let windX = 0;

      // ---- subtle parallax: the picture drifts opposite to the mouse
      let px = 0, py = 0, tx = 0, ty = 0;
      addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
      return {
        // low graphics: no snow, glints or moving sky layers (just the picture)
        setLow(low) { for (const o of effects) o.visible = !low; bg.classList.toggle('low', !!low); },
        update(dt, t) {
          dt = Math.min(dt || 0, 0.1); t = t || 0;
          time.value = t;
          // wind: a steady breeze plus slow gusts (integrated, so flakes never jump)
          windX += (0.5 + 0.9 * Math.max(0, Math.sin(t * 0.21)) ** 3 + 0.25 * Math.sin(t * 0.67)) * dt;
          wind.value.set(windX, Math.sin(t * 0.13) * 1.2);
          const k = 1 - Math.exp(-dt * 3);
          px += (tx - px) * k; py += (ty - py) * k;
          bg.style.transform = `translate(${(px * 14).toFixed(2)}px, ${(py * 8).toFixed(2)}px)`;
        },
      };
    },
  };
})();
