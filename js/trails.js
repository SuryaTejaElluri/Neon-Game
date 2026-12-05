// =====================================================================
// Light-trail looks (the inventory "TRAIL" slot). Shared by the race (game.html) and the lobby preview.
// Every look is the same ribbon geometry (the wall in the game never changes): only the shader differs.
//   NRTrails.material(THREE, id, colorHex) -> ShaderMaterial with uniforms { color, tail, head, time }
//       geometry needs attributes: position, dist (metres along the trail), side (0 bottom edge, 1 top edge)
//       tail / head: dist values of the oldest / newest point (the ends fade out)
//   NRTrails.fx[id] -> particles the trail sheds (or undefined): { rate, col, grav, up, spread, life }
// To add a look: add it to js/catalog.js (trails) and a STYLE branch below.
// =====================================================================
(function () {
  'use strict';
  const IDS = ['classic', 'pulse', 'circuit', 'frost', 'rainbow', 'speedlines', 'blaze', 'lightning', 'glitch', 'galaxy', 'sakura',
               'plasma', 'aurora', 'hex', 'magma', 'prism', 'helix', 'void'];

  const VS = `
    attribute float dist; attribute float side; varying float vD; varying float vY;
    void main(){ vD = dist; vY = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

  const FS = `
    uniform vec3 color; uniform float tail; uniform float head; uniform float time;
    varying float vD; varying float vY;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
    float hexD(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
    vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
    void main(){
      float fade = smoothstep(tail, tail + 10.0, vD) * (1.0 - smoothstep(head - 2.5, head, vD));
      float edge = smoothstep(0.82, 1.0, vY), base = smoothstep(0.12, 0.0, vY);
      vec3 c; float a;
    #if STYLE == 1
      // pulse: comet-like bands running towards the bike
      float q = fract((vD - time * 38.0) / 16.0), band = pow(q, 10.0);
      c = mix(color, vec3(1.0), edge * 0.6 + band * 0.55);
      a = 0.22 + 0.25 * vY + edge * 0.45 + base * 0.3 + band * 0.9;
    #elif STYLE == 2
      // circuit: square cells with traces, nodes and light flowing through them
      vec2 g = vec2(vD, vY * 1.35) / 0.34, ci = floor(g), cf = fract(g);
      float r = h2(ci);
      float hl = step(0.45, r) * smoothstep(0.12, 0.0, abs(cf.y - 0.5));
      float vl = step(0.72, h2(ci + 7.0)) * smoothstep(0.12, 0.0, abs(cf.x - 0.5));
      float node = step(0.8, h2(ci + 3.0)) * smoothstep(0.24, 0.14, length(cf - 0.5));
      float tr = max(max(hl, vl), node);
      float flow = pow(fract(vD * 0.08 - time * 1.6 + r * 0.3), 6.0);
      c = mix(mix(color * 0.6, vec3(1.0), edge * 0.6), mix(color, vec3(1.0), 0.45 + flow * 0.55), tr);
      a = 0.14 + edge * 0.55 + base * 0.3 + tr * (0.5 + flow * 1.1);
    #elif STYLE == 3
      // frost: faceted ice, glints, ragged frosty top
      float top = 1.0 - 0.16 * n2(vec2(vD * 2.5, 1.0));
      vec2 g = vec2(vD, vY * 1.35) / 0.5, ci = floor(g + vec2(0.0, h1(floor(g.x)) * 0.5));
      float f = h2(ci), spark = step(0.985, h2(ci * 1.7 + floor(time * 5.0)));
      float e2 = smoothstep(top - 0.16, top, vY);
      vec3 ice = mix(vec3(0.75, 0.9, 1.0), color, 0.25);
      c = mix(ice * (0.7 + 0.3 * f), vec3(1.0), e2 * 0.8 + spark);
      a = (0.16 + 0.2 * f + 0.22 * vY + e2 * 0.6 + spark * 0.9 + base * 0.25) * smoothstep(top, top - 0.04, vY);
    #elif STYLE == 4
      // rainbow: hue flows along the wall; your colour stays on the bottom strip
      float flow = 0.9 + 0.1 * sin(vD * 0.7 - time * 18.0);
      c = mix(mix(hsv(fract(vD * 0.05 - time * 0.35), 0.85, 1.0), vec3(1.0), edge * 0.6), color, base);
      a = (0.45 + 0.3 * vY + edge * 0.5 + base * 0.3) * flow;
    #elif STYLE == 5
      // speed lines: anime ink streaks on a paper-white wall
      float row = floor(vY * 16.0), rh = h1(row * 13.1 + 1.0);
      float s = fract((vD + time * (40.0 + rh * 40.0)) / (6.0 + rh * 10.0) + rh);
      float line = step(s, 0.3 + rh * 0.3) * step(0.25, rh) * smoothstep(0.5, 0.15, abs(fract(vY * 16.0) - 0.5));
      c = mix(mix(vec3(1.0), color, 0.3), vec3(0.04, 0.05, 0.1), line);
      c = mix(c, color, max(edge, base) * 0.85);
      a = 0.6 + 0.2 * vY + edge * 0.3 + base * 0.2;
    #elif STYLE == 6
      // blaze: noisy flames licking up, white-hot at the base
      float n = fbm(vec2(vD * 1.3, vY * 1.4 - time * 3.0));
      float m = smoothstep(0.0, 0.35, n * 1.3 - vY * 0.95);          // flame density: thick at the base, tongues on top
      vec3 fire = mix(vec3(0.85, 0.08, 0.02), vec3(1.0, 0.45, 0.05), smoothstep(0.0, 0.5, m));
      fire = mix(fire, vec3(1.0, 0.85, 0.25), smoothstep(0.6, 1.0, m));
      c = mix(fire, color, base * 0.7);
      a = smoothstep(0.0, 0.15, m) * 0.9 + base * 0.5;
    #elif STYLE == 7
      // lightning: jagged bolts that jump every few frames, plus random flashes
      float t = floor(time * 14.0);
      float y1 = 0.5 + (n2(vec2(vD * 0.9, t * 3.1)) - 0.5) * 0.85;
      float y2 = 0.5 + (n2(vec2(vD * 1.7 + 40.0, t * 5.3)) - 0.5) * 0.95;
      float b1 = smoothstep(0.07, 0.0, abs(vY - y1)), b2 = smoothstep(0.04, 0.0, abs(vY - y2)) * 0.7;
      float glow = smoothstep(0.3, 0.0, abs(vY - y1)) * 0.35, flash = step(0.86, h1(t));
      c = mix(color, vec3(0.85, 0.95, 1.0), clamp(max(b1, b2) + edge * 0.5 + flash * 0.3, 0.0, 1.0));
      a = 0.12 + 0.2 * vY + edge * 0.45 + base * 0.3 + b1 + b2 + glow + flash * 0.25;
    #elif STYLE == 8
      // glitch: blocks of wrong colour, torn rows, scanlines
      float t = floor(time * 9.0);
      float tear = (h1(floor(vY * 20.0) + t) - 0.5) * step(0.8, h1(t * 3.1));
      float r = h2(floor(vec2((vD + tear * 3.0) / 1.1, vY * 7.0)) + t * 1.7);
      vec3 cc = r > 0.92 ? vec3(1.0, 0.15, 0.85) : r > 0.85 ? vec3(0.1, 1.0, 0.95) : vec3(1.0);
      float blocks = step(0.8, r), scan = 0.82 + 0.18 * sin(vY * 90.0 + time * 30.0);
      c = mix(mix(color, vec3(1.0), edge * 0.5), cc, blocks);
      a = (0.3 + 0.25 * vY + edge * 0.5 + base * 0.3 + blocks * 0.45) * scan;
    #elif STYLE == 9
      // galaxy: dark wall, drifting nebula, twinkling stars
      float n = fbm(vec2(vD * 0.12 - time * 0.05, vY * 0.6) * 3.0);
      vec3 neb = mix(mix(vec3(0.45, 0.1, 0.75), vec3(0.1, 0.35, 0.95), n), color, 0.3);
      vec2 sg = vec2(vD, vY * 1.35) / 0.18, si = floor(sg), sf = fract(sg) - 0.5;
      float st = h2(si), star = step(0.93, st) * smoothstep(0.22, 0.0, length(sf)) * (0.5 + 0.5 * sin(time * (2.0 + st * 6.0) + st * 40.0));
      c = mix(vec3(0.04, 0.02, 0.12), neb, smoothstep(0.3, 0.8, n)) + star + color * edge * 0.8;
      a = 0.62 + 0.25 * vY + edge * 0.3 + star;
    #elif STYLE == 10
      // sakura: soft pink-to-white ribbon with petals tumbling through it
      vec3 g = mix(vec3(1.0, 0.55, 0.75), vec3(1.0, 0.9, 0.95), vY);
      vec2 pg = vec2(vD + time * 1.5, vY * 1.35 - time * 0.4) / 0.5, pi = floor(pg), pf = fract(pg) - 0.5;
      float r = h2(pi), ang = r * 6.28 + time * (1.0 + r);
      vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * pf;
      float petal = step(0.5, r) * smoothstep(0.3, 0.22, length(q * vec2(1.0, 1.7)));
      c = mix(mix(mix(g, color, 0.15 + base * 0.6), vec3(1.0, 0.3, 0.58), petal), vec3(1.0, 0.95, 0.97), edge * 0.6);
      a = 0.4 + 0.25 * vY + edge * 0.45 + base * 0.3 + petal * 0.4;
    #elif STYLE == 11
      // plasma: domain-warped hot plasma (magenta to cyan) with a white-hot filament snaking through it
      vec2 p = vec2(vD * 0.35, vY * 0.5);
      vec2 w = vec2(fbm(p * 2.0 + vec2(time * 0.6, 0.0)), fbm(p * 2.0 + vec2(5.2, time * 0.45)));
      float n = fbm(p * 2.5 + w * 1.8 + vec2(-time * 0.9, 0.0));
      float core = smoothstep(0.12, 0.0, abs(vY - 0.5 - (n - 0.5) * 0.9));
      vec3 pc = mix(vec3(1.0, 0.12, 0.8), vec3(0.1, 0.85, 1.0), smoothstep(0.32, 0.68, n));
      pc = mix(pc, color, 0.25);
      c = pc * (0.35 + 1.3 * n * n) + vec3(1.0, 0.9, 1.0) * core + mix(color, vec3(1.0), 0.5) * edge * 0.6;
      a = 0.5 + 0.45 * n + core * 0.6 + edge * 0.4 + base * 0.3;
    #elif STYLE == 12
      // aurora: curtains of green-to-violet light with shimmering rays and a wavering top
      float top = 0.6 + 0.4 * fbm(vec2(vD * 0.22 - time * 0.3, 2.0));
      float body = smoothstep(top, top - 0.5, vY);
      float rays = 0.5 + 0.5 * sin(vD * 7.0 + fbm(vec2(vD * 0.8, time * 0.4)) * 9.0 - time * 2.0);
      rays = pow(rays, 2.0) * (0.6 + 0.6 * n2(vec2(vD * 1.7, time * 0.7)));
      float shimmer = 0.7 + 0.3 * sin(time * 2.6 + vD * 0.7);
      vec3 g = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.25, 1.0), smoothstep(0.15, 0.85, vY / top));
      g = mix(g, color, 0.18);
      c = g * (0.6 + rays * 1.1) * shimmer + vec3(0.75, 1.0, 0.9) * base * 0.7;
      a = body * (0.62 + rays * 0.38) * (0.65 + 0.35 * shimmer) * (1.0 - 0.3 * vY) + base * 0.45;
    #elif STYLE == 13
      // hex shield: honeycomb force field in your colour, ripples running to the bike, cells flaring up
      vec2 hp = vec2(vD, vY * 1.35) / 0.4;
      vec2 r = vec2(1.0, 1.7320508), hh = r * 0.5;
      vec2 ga = mod(hp, r) - hh, gb = mod(hp - hh, r) - hh;
      vec2 gv = dot(ga, ga) < dot(gb, gb) ? ga : gb, id = floor((hp - gv) * 2.0 + 0.5);
      float line = smoothstep(0.4, 0.49, hexD(gv));
      float ripple = pow(0.5 + 0.5 * sin(id.x * 0.22 - time * 7.0), 10.0);
      float flare = step(0.94, h2(id + floor(time * 3.0))) * (1.0 - hexD(gv) * 1.6);
      c = mix(color * 0.45, mix(color, vec3(1.0), 0.55), line) + color * ripple * 0.9 + mix(color, vec3(1.0), 0.6) * flare * 0.8;
      c = mix(c, vec3(1.0), edge * 0.6);
      a = 0.1 + line * (0.6 + ripple * 0.4) + ripple * 0.3 + flare * 0.5 + edge * 0.55 + base * 0.3;
    #elif STYLE == 14
      // magma: dark cooling rock split by flowing, glowing lava veins; molten at the ground
      float n = fbm(vec2(vD * 0.45 - time * 0.12, vY * 1.1));
      float cr = abs(fbm(vec2(vD * 0.8, vY * 1.8) + vec2(-time * 0.25, time * 0.1)) - 0.5);
      float vein = smoothstep(0.05, 0.0, cr), heat = smoothstep(0.75, 0.0, vY);
      float glow = clamp(max(vein, heat * smoothstep(0.38, 0.7, n) * 1.2), 0.0, 1.0);
      float throb = 0.85 + 0.15 * sin(time * 4.0 + vD * 0.4);
      vec3 rock = vec3(0.07, 0.035, 0.03) + vec3(0.14, 0.06, 0.04) * n;
      vec3 lava = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.85, 0.35), vein * (0.4 + 0.6 * heat));
      c = mix(rock, lava * 1.35 * throb, glow);
      c = mix(c, mix(color, vec3(1.0, 0.6, 0.2), 0.5), edge * 0.7);
      a = 0.72 + glow * 0.28 + edge * 0.2;
    #elif STYLE == 15
      // prism: holographic foil, rainbow sheen that shifts with the angle and bright light sweeps
      float hue = fract(vD * 0.035 + vY * 0.35 + time * 0.12 + 0.08 * sin(vD * 0.6 + time * 2.0));
      vec3 holo = hsv(hue, 0.75, 1.0);
      float sw = fract(vD * 0.06 + vY * 0.5 - time * 0.55);
      float sweep = smoothstep(0.0, 0.05, sw) * smoothstep(0.16, 0.05, sw);
      float lines = 0.86 + 0.14 * sin(vY * 110.0);
      vec2 gq = vec2(vD, vY * 1.35) / 0.22, gi = floor(gq);
      float glint = step(0.96, h2(gi + floor(time * 5.0))) * smoothstep(0.22, 0.0, length(fract(gq) - 0.5));
      c = mix(mix(holo, vec3(1.0), sweep * 0.85 + edge * 0.55 + glint), color, base * 0.7);
      a = (0.55 + 0.15 * vY + sweep * 0.4 + edge * 0.35 + base * 0.3 + glint) * lines;
    #elif STYLE == 16
      // helix: two glowing strands twisting around each other, joined by light rungs
      float ph = vD * 0.9 - time * 6.0, sn = sin(ph), dp = cos(ph);
      float y1 = 0.5 + 0.36 * sn, y2 = 0.5 - 0.36 * sn;
      float s1 = smoothstep(0.075, 0.0, abs(vY - y1)) * (0.6 + 0.4 * dp), s2 = smoothstep(0.075, 0.0, abs(vY - y2)) * (0.6 - 0.4 * dp);
      float g1 = smoothstep(0.32, 0.0, abs(vY - y1)) * 0.35, g2 = smoothstep(0.32, 0.0, abs(vY - y2)) * 0.35;
      float rung = smoothstep(0.1, 0.0, abs(fract(ph / 1.0471976 + 0.5) - 0.5)) * step(min(y1, y2), vY) * step(vY, max(y1, y2)) * 0.55;
      vec3 c2 = mix(vec3(color.b, color.r, color.g), vec3(1.0), 0.15);
      c = color * (s1 * 1.4 + g1) + c2 * (s2 * 1.4 + g2) + mix(color, c2, 0.5) * rung + vec3(1.0) * (s1 + s2) * 0.4 + color * (0.12 + edge * 0.5 + base * 0.3);
      a = 0.18 + s1 + s2 + g1 + g2 + rung + edge * 0.35 + base * 0.3;
    #elif STYLE == 17
      // void rift: a black tear in space, glowing purple rims that crackle, veins of energy and faint stars inside
      float n = fbm(vec2(vD * 0.4 - time * 0.4, vY * 1.3 + time * 0.2));
      float rim = max(smoothstep(0.72, 1.0, vY + (n - 0.5) * 0.35), smoothstep(0.28, 0.0, vY - (n - 0.5) * 0.25));
      float vein = smoothstep(0.035, 0.0, abs(fbm(vec2(vD * 0.7 + time * 0.5, vY * 2.0)) - 0.5)) * 0.8;
      vec2 sq = vec2(vD, vY * 1.35) / 0.14;
      float sp = step(0.95, h2(floor(sq))) * smoothstep(0.2, 0.0, length(fract(sq) - 0.5)) * (0.5 + 0.5 * sin(time * 5.0 + h2(floor(sq)) * 40.0));
      vec3 pur = mix(vec3(0.6, 0.12, 1.0), color, 0.35);
      c = vec3(0.015, 0.0, 0.04) + pur * (0.12 * n + rim * 1.6 + vein) + vec3(1.0) * (pow(rim, 5.0) * 0.6 + sp * 0.8);
      a = 0.82 + rim * 0.18;
    #else
      // classic neon
      float flow = 0.9 + 0.1 * sin(vD * 0.7 - time * 18.0);
      a = (0.42 + 0.3 * vY + edge * 0.5 + base * 0.3) * flow;
      c = mix(color, vec3(1.0), edge * 0.65);
    #endif
      gl_FragColor = vec4(c, clamp(a * fade, 0.0, 1.0));
      #include <colorspace_fragment>
    }`;

  window.NRTrails = {
    IDS,
    material(THREE, id, hex) {
      const style = Math.max(0, IDS.indexOf(id));
      return new THREE.ShaderMaterial({
        defines: { STYLE: style },
        uniforms: { color: { value: new THREE.Color(hex) }, tail: { value: 0 }, head: { value: 0 }, time: { value: 0 } },
        vertexShader: VS, fragmentShader: FS,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
    },
    // particles shed from the bike's tail: per second, colour (null = the rider's colour), gravity (negative = rises),
    // upward speed, sideways speed, life (s)
    fx: {
      blaze:     { rate: 28, col: [1, 0.55, 0.12], grav: -2.5, up: [1.5, 3.5], spread: 1.2, life: [0.5, 0.9] },
      frost:     { rate: 16, col: [0.8, 0.95, 1],  grav: 0.3,  up: [0.2, 1],   spread: 0.6, life: [0.4, 0.8] },
      lightning: { rate: 10, col: [0.7, 0.9, 1],   grav: 14,   up: [2, 5],     spread: 4,   life: [0.25, 0.5] },
      galaxy:    { rate: 12, col: [0.85, 0.6, 1],  grav: -0.4, up: [0.2, 0.8], spread: 0.5, life: [0.8, 1.4] },
      sakura:    { rate: 12, col: [1, 0.5, 0.72],  grav: 1.2,  up: [0.5, 1.5], spread: 1.5, life: [1.2, 2] },
      plasma:    { rate: 16, col: [1, 0.45, 0.95], grav: 7,    up: [1, 3.5],   spread: 3,   life: [0.2, 0.45] },
      aurora:    { rate: 10, col: [0.4, 1, 0.7],   grav: -0.6, up: [0.3, 1],   spread: 0.6, life: [1, 1.8] },
      magma:     { rate: 16, col: [1, 0.45, 0.08], grav: -1.5, up: [0.6, 2.2], spread: 0.8, life: [0.6, 1.1] },
      prism:     { rate: 10, col: [0.92, 0.95, 1], grav: 0,    up: [0.1, 0.5], spread: 0.3, life: [0.3, 0.6] },
      helix:     { rate: 9,  col: null,            grav: -0.3, up: [0.2, 0.7], spread: 0.4, life: [0.6, 1] },
      void:      { rate: 14, col: [0.6, 0.2, 1],   grav: -1.2, up: [0.2, 1],   spread: 0.4, life: [0.8, 1.4] },
    },
  };
})();
