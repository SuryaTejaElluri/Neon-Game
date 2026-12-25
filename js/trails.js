// =====================================================================
// Light-trail looks (the inventory "TRAIL" slot). Shared by the race (game.html) and the lobby preview.
// Every look is the same ribbon geometry (the wall in the game never changes): only the shader differs.
//   NRTrails.material(THREE, id, colorHex, side) -> ShaderMaterial with uniforms { color, tail, head, time }
//     side (team matches): 1 = a friend's, 2 = an enemy's. The pattern stays, but it is painted in colorHex (the colour of that side):
//     a friend's is see-through, because you can ride through it; an enemy's is solid with a hot edge
//       geometry needs attributes: position, dist (metres along the trail), side (0 bottom edge, 1 top edge)
//       tail / head: dist values of the oldest / newest point (the ends fade out)
//   NRTrails.fx[id] -> particles the trail sheds (or undefined): { rate, col, grav, up, spread, life }
// To add a look: add it to js/catalog.js (trails) and a STYLE branch below.
// =====================================================================
(function () {
  'use strict';
  const IDS = ['classic', 'pulse', 'circuit', 'frost', 'rainbow', 'speedlines', 'blaze', 'lightning', 'glitch', 'galaxy', 'sakura',
               'plasma', 'aurora', 'hex', 'magma', 'prism', 'helix', 'void', 'beat', 'tide', 'toxic', 'dragon', 'soulfire',
               'hellfire', 'icespikes', 'storm', 'ink', 'phoenix',
               'blades', 'chompers', 'kraken', 'clockwork', 'butterflies', 'skyline', 'thorns', 'bonedragon', 'koi', 'arcade'];
  // From hellfire on: ragged looks whose tips stand out above the wall. From blades on: whole shapes, standing higher still
  const HELL = IDS.indexOf('hellfire'), BLADES = IDS.indexOf('blades'), LIFT = style => (style >= BLADES ? 0.675 : style >= HELL ? 0.4 : 0);

  // ragged looks are drawn a little higher than the wall (vY 1 = its real top), so that flames, spikes and feathers can stick out.
  // The wall itself stays as it is, and in teams, where every trail has to be easy to read, they keep to it too
  const VS = `
    attribute float dist; attribute float side; varying float vD; varying float vY;
    void main(){ vD = dist; vY = side; vec3 p = position;
    #if STYLE >= 28
      vY *= 1.5;                       // (in teams the whole picture is squeezed into the height of the wall)
    #elif STYLE >= 23 && SIDE == 0
      vY *= 1.3;
    #endif
      p.y += side * LIFT;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;

  // On a bright map (snow) the see-through looks get a pane of dark glass behind them, in the rider's colour: a trail has to be
  // easy to see on every map. How much of it each look needs:
  const GLASS = { frost: 0.85, circuit: 0.55, hex: 0.5, aurora: 0.45, lightning: 0.4, sakura: 0.5, pulse: 0.35, helix: 0.35, glitch: 0.25 }, bright = { value: 0 };

  const FS = `
    uniform vec3 color; uniform float tail; uniform float head; uniform float time; uniform float bright;
    varying float vD; varying float vY;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
    float hexD(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
    vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
  #if STYLE >= 28
    // for looks made of shapes: S(distance in metres) = how much of this pixel is inside; put(colour, how much) paints over what is there
    vec3 C = vec3(0.0); float A = 0.0, px = 0.01;
    float S(float d){ return smoothstep(px, -px, d); }
    void put(vec3 q, float k){ k = clamp(k, 0.0, 1.0); float o = k + A * (1.0 - k); C = mix(C, q, k / max(o, 0.0001)); A = o; }
    mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
  #endif
    void main(){
      float fade = smoothstep(tail, tail + 10.0, vD) * (1.0 - smoothstep(head - 2.5, head, vD));
    #if STYLE >= 28
      float hY = vY / 1.5, X = vD, Y = vY * 1.35, B = smoothstep(0.075, 0.05, Y); px = clamp(0.7 * length(vec2(fwidth(vD), fwidth(vY) * 1.35)), 0.003, 0.14);
    #else
      float hY = vY;
    #endif
      float edge = smoothstep(0.82, 1.0, hY), base = smoothstep(0.12, 0.0, hY);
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
    #elif STYLE == 18
      // beat: an equaliser, one column of lamps after the other jumping to the music
      float cw = vD / 0.44, ci = floor(cw), bar = smoothstep(0.42, 0.36, abs(fract(cw) - 0.5)), ry = vY * 10.0, ri = floor(ry), lamp = bar * smoothstep(0.08, 0.2, fract(ry)) * smoothstep(1.0, 0.9, fract(ry));
      float kick = pow(0.5 + 0.5 * sin(time * 12.6), 3.0), lv = 0.16 + 0.86 * pow(n2(vec2(ci * 3.7, time * 4.6)), 1.25) * (0.72 + 0.4 * kick), on = step((ri + 0.4) / 10.0, lv), peak = on * step(lv, (ri + 1.4) / 10.0);
      vec3 cc = hsv(fract(ci * 0.03 - time * 0.16 + vY * 0.12), 0.86, 1.0);
      c = vec3(0.02, 0.03, 0.1) + cc * lamp * (0.12 + on * 0.95) + vec3(1.0) * lamp * peak * 0.7;
      c = mix(c, mix(color, vec3(1.0), 0.2), max(base * 0.85, edge * 0.7));
      a = 0.5 + lamp * on * 0.5 + max(base, edge) * 0.4;
    #elif STYLE == 19
      // tide: a wave rolling along the wall, bands of light in the water, bubbling foam on its crest
      float top = 0.78 + 0.075 * sin(vD * 1.25 - time * 5.0) + 0.045 * sin(vD * 2.7 + time * 3.3), foam = 0.0;
      for (int k = 0; k < 3; k++) { float w = 0.6 - 0.13 * float(k), x = vD / w + 0.37 * float(k) - time * 0.35, i = floor(x), r = 0.33 + 0.15 * h1(i * 1.7 + float(k) * 9.0); vec2 d = vec2((fract(x) - 0.5) * w, (vY - top + 0.03 + 0.05 * float(k)) * 1.35); foam = max(foam, smoothstep(r * w + 0.012, r * w - 0.02, length(d))); }
      float sub = max(foam, smoothstep(top + 0.02, top - 0.04, vY)), q = vY * 3.4 + 0.3 * sin(vD * 1.15 - time * 3.4) + 0.12 * sin(vD * 2.6 + time * 2.0);
      float line = smoothstep(0.1, 0.02, abs(fract(q) - 0.5)) * smoothstep(0.0, 0.3, vY), spray; { vec2 g = vec2(vD + time * 0.9, vY * 1.35 + time * 0.35) / 0.17, i = floor(g); float r = h2(i); spray = step(0.8, r) * smoothstep(0.32 * r, 0.32 * r - 0.09, length(fract(g) - 0.5)) * smoothstep(top - 0.02, top + 0.06, vY); }
      vec3 sea = mix(vec3(0.0, 0.045, 0.32), mix(vec3(0.0, 0.33, 0.85), vec3(0.16, 0.82, 0.95), smoothstep(0.45, 0.85, vY)), smoothstep(0.0, 0.6, vY));
      sea = mix(sea, color, 0.16 + base * 0.6) + vec3(0.5, 0.85, 1.0) * line * 0.45;
      c = mix(sea, vec3(1.0), max(foam * 0.96, spray)); c = mix(c, vec3(0.62, 0.87, 1.0), foam * smoothstep(top + 0.02, top - 0.14, vY) * 0.55);
      a = sub * (0.72 + 0.2 * vY + line * 0.2 + foam * 0.3) + spray * 0.8;
    #elif STYLE == 20
      // toxic: glowing slime running down from the top, bubbles rising in it
      float slime = 0.0, rim = 0.0;
      for (int k = 0; k < 2; k++) { float w = 0.42 + 0.17 * float(k), x = vD / w + 0.4 * float(k), i = floor(x), f = (fract(x) - 0.5) * 2.0, r = h1(i * 2.3 + float(k) * 5.0), len = 0.2 + 0.55 * r + 0.07 * sin(time * (1.1 + r) + i * 2.0), lo = 1.0 - len + (1.0 - sqrt(max(0.0, 1.0 - f * f * 1.35))) * 0.34; float s = smoothstep(lo - 0.012, lo + 0.012, vY); slime = max(slime, s); rim = max(rim * step(s, 0.5), s * smoothstep(lo + 0.075, lo, vY)); }
      float pool = smoothstep(0.012, -0.012, vY - 0.13 - 0.035 * sin(vD * 2.1 + time * 1.7) - 0.02 * sin(vD * 5.3 - time)); slime = max(slime, pool);
      vec2 bg = vec2(vD, vY * 1.35 - time * 0.32) / 0.33, bi = floor(bg); float br = h2(bi), rad = 0.1 + 0.26 * h2(bi + 3.3), bd = length(fract(bg) - 0.5 - (vec2(br, h2(bi + 8.0)) - 0.5) * 0.3), bub = step(0.52, br) * smoothstep(rad, rad - 0.05, bd), ring = bub * smoothstep(rad - 0.13, rad - 0.03, bd);
      vec3 goo = mix(vec3(0.09, 0.5, 0.0), vec3(0.42, 1.0, 0.015), smoothstep(0.05, 0.95, vY)) * (0.9 + 0.1 * sin(vD * 3.0 + time * 2.0));
      c = mix(mix(vec3(0.004, 0.05, 0.01), color * 0.2, 0.3), goo, slime); c = mix(c, vec3(0.03, 0.2, 0.0), rim * 0.8 * slime); c = mix(c, vec3(0.93, 1.0, 0.7), ring * 0.85 + bub * 0.16);
      c = mix(c, mix(color, vec3(0.8, 1.0, 0.3), 0.35), edge * 0.6);
      a = 0.42 + slime * 0.53 + ring * 0.35 + edge * 0.2;
    #elif STYLE == 21
      // dragon scale: jade scales like roof tiles, golden edges, and a light running over them towards the bike
      vec2 q = vec2(vD / 0.5, vY * 1.35 / 0.215); float r = floor(q.y), fy = q.y - r, odd = mod(r, 2.0) * 0.5, x1 = fract(q.x + 0.5 - odd) - 0.5, x0 = fract(q.x + odd) - 0.5;
      float eB = length(vec2(x0 / 0.5, (2.0 - fy) / 1.2)), eA = length(vec2(x1 / 0.5, (1.0 - fy) / 1.2)), eC = length(vec2(x0 / 0.5, fy / 1.2)) * 0.62, k = eB < 1.0 ? eB : eA < 1.0 ? eA : eC;
      vec2 id = vec2(floor(q.x + (eB < 1.0 || eA >= 1.0 ? odd : 0.5 - odd)), r + (eB < 1.0 ? 2.0 : eA < 1.0 ? 1.0 : 0.0)); float v = h2(id), gold = smoothstep(0.8, 0.9, k), run = pow(0.5 + 0.5 * sin(vD * 0.42 - time * 7.0 + v * 0.8), 9.0);
      vec3 jade = mix(vec3(0.0, 0.035, 0.022), vec3(0.01, 0.42, 0.17), (1.0 - k * 0.8) * (0.55 + 0.6 * v)); jade = mix(jade, color, 0.07) + vec3(0.1, 0.8, 0.4) * smoothstep(0.55, 0.1, k) * 0.2;
      c = mix(jade, vec3(1.0, 0.5, 0.06) * (0.75 + 0.35 * v), gold) + vec3(1.0, 0.8, 0.35) * run * (0.16 + gold * 0.9); c = mix(c, mix(color, vec3(1.0, 0.85, 0.45), 0.4), max(edge * 0.75, base * 0.7));
      a = 0.9 + run * 0.1;
    #elif STYLE == 22
      // soulfire: cold ghost flames, skulls coming and going in them
      float n = fbm(vec2(vD * 2.1, vY * 1.15 - time * 2.4)) * 0.72 + fbm(vec2(vD * 0.7 + 9.0, vY * 0.6 - time * 1.2)) * 0.42, m = smoothstep(0.05, 0.6, n * 1.5 - vY * 0.95);
      vec3 fire = mix(vec3(0.03, 0.02, 0.42), vec3(0.0, 0.3, 1.0), smoothstep(0.05, 0.45, m)); fire = mix(fire, vec3(0.05, 0.85, 1.0), smoothstep(0.4, 0.78, m)); fire = mix(fire, vec3(0.62, 1.0, 1.0), smoothstep(0.86, 1.0, m) * 0.8);
      float si = floor(vD / 2.5), r = h1(si * 3.71 + 1.0); vec2 s = vec2(vD - (si + 0.5 + (r - 0.5) * 0.25) * 2.5 + 0.12 * sin(time * 1.1 + r * 30.0), (vY - 0.53 - 0.1 * sin(time * 1.4 + r * 20.0)) * 1.35);
      float skull = min(length(s * vec2(1.0, 1.08) - vec2(0.0, 0.05)) - 0.225, max(abs(s.x) - 0.125 - s.y * 0.12, abs(s.y + 0.19) - 0.085)), hole = min(length((abs(s.x) - 0.092 > 9.0 ? s : vec2(abs(s.x) - 0.092, s.y - 0.015 - (abs(s.x) - 0.092) * 0.4)) * vec2(1.0, 1.15)) - 0.064, max(abs(s.x) - 0.03 - (s.y + 0.1) * -0.4, abs(s.y + 0.1) - 0.028));
      float gap = step(0.6, abs(fract(s.x * 17.0) - 0.5) * 2.0) * step(s.y, -0.17), bone = smoothstep(0.014, -0.014, skull) * smoothstep(-0.008, 0.014, hole) * (1.0 - gap * 0.75), dark = smoothstep(0.014, -0.014, skull) * (1.0 - bone), vis = smoothstep(-0.25, 0.35, sin(time * 0.8 + r * 40.0)) * step(0.28, r), halo = smoothstep(0.3, 0.0, skull) * vis;
      c = mix(fire, color, base * 0.75) + vec3(0.1, 0.5, 0.7) * halo * 0.35; c = mix(c, vec3(0.9, 1.0, 1.0), bone * vis * 0.92); c = mix(c, vec3(0.0, 0.05, 0.14), dark * vis * 0.9);
      a = smoothstep(0.0, 0.16, m) * 0.88 + base * 0.5 + max(bone, dark) * vis + halo * 0.12;
    #elif STYLE == 23
      // hellfire: drawn flames in three layers, sharp tongues bent back by the wind, black smoke in between
      float x = vD + vY * vY * 0.55, m = -1.0, sm = -1.0;
      for (int k = 0; k < 3; k++) { float fk = float(k), w = 1.25 - 0.36 * fk, q = x / w + fk * 0.37 + 0.16 * sin(vY * 5.0 - time * 7.0 + vD * 0.9 + fk * 2.0) * vY, i = floor(q), f = abs(fract(q) - 0.5) * 2.0;
        float h = (0.62 + 0.62 * n2(vec2(i * 5.3 + fk * 17.0, time * (2.1 + fk)))) * (1.0 - 0.12 * fk); m = max(m, h * (1.0 - pow(f, 0.72) * 0.72) - vY); if (k == 0) sm = h * 1.12 * (1.0 - pow(f, 1.1) * 0.6) - vY; }
      m += (fbm(vec2(vD * 1.9, vY * 2.2 - time * 3.2)) - 0.47) * 0.3;
      float s0 = smoothstep(-0.015, 0.015, m), s1 = smoothstep(0.055, 0.085, m), s2 = smoothstep(0.2, 0.235, m), s3 = smoothstep(0.38, 0.42, m), s4 = smoothstep(0.62, 0.68, m), smoke = smoothstep(0.0, 0.1, sm) * (1.0 - s0);
      c = mix(vec3(0.05, 0.0, 0.01), vec3(0.28, 0.0, 0.015), s0); c = mix(c, vec3(0.95, 0.07, 0.01), s1); c = mix(c, vec3(1.0, 0.36, 0.02), s2); c = mix(c, vec3(1.0, 0.76, 0.12), s3); c = mix(c, vec3(1.0, 0.97, 0.72), s4);
      c = mix(c, color, base * 0.8);
      a = max(max(s0, smoke * 0.4), base * 0.6);
    #elif STYLE == 24
      // ice spikes: a hedge of crystals, light on one side and deep blue on the other, cold mist at its foot
      float hit = 0.0, lit = 0.0, rim = 0.0, id = 0.0;
      for (int k = 0; k < 3; k++) { float fk = float(k), w = 0.95 - 0.24 * fk, q = vD / w + fk * 0.41, i = floor(q), r = h1(i * 3.7 + fk * 11.0), r2 = h1(i * 5.9 + fk * 3.0), h = (0.66 + 0.6 * r) * (1.0 - 0.2 * fk), f = (fract(q) - 0.5) * w + (r2 - 0.42) * 0.55 * vY, half_ = w * 0.56 * (1.0 - vY / h), s = smoothstep(-0.012, 0.012, half_ - abs(f));
        float ridge = (r - 0.5) * 0.3 * half_, l = step(ridge, f); if (s > 0.5) { hit = 1.0; lit = l; rim = max(smoothstep(0.03, 0.008, abs(half_ - abs(f))), smoothstep(0.018, 0.004, abs(f - ridge)) * 0.8); id = r + r2; } }
      float foot = smoothstep(0.34, 0.1, vY + 0.12 * n2(vec2(vD * 1.4 - time * 0.5, 3.0))), mist = foot * (0.45 + 0.55 * fbm(vec2(vD * 0.8 - time * 0.4, vY * 2.0 + time * 0.2)));
      float run = pow(0.5 + 0.5 * sin(vD * 0.5 - time * 5.0 + id * 2.0), 14.0), spark = step(0.975, h2(floor(vec2(vD, vY * 1.35) / 0.2) + floor(time * 6.0))) * smoothstep(0.42, 0.05, length(fract(vec2(vD, vY * 1.35) / 0.2) - 0.5)) * hit;
      vec3 ice = mix(mix(vec3(0.0, 0.05, 0.36), vec3(0.01, 0.24, 0.85), vY), mix(vec3(0.07, 0.5, 0.95), vec3(0.6, 0.92, 1.0), vY), lit);
      c = mix(ice, color, 0.07) + vec3(0.3, 0.4, 0.45) * run; c = mix(c, vec3(1.0), max(rim * 0.85, spark)); c = mix(c, vec3(0.8, 0.94, 1.0), mist * 0.7 * (1.0 - hit * 0.55)); c = mix(c, color, base * 0.75);
      a = max(max(hit * (0.86 + rim * 0.14), mist * 0.85), base * 0.7);
    #elif STYLE == 25
      // thunderstorm: black clouds rolling over each other, lit from inside, bolts shooting out of their tops
      float cl = 0.0, up = 0.0, d0 = 0.0, lay = 0.0;
      for (int k = 0; k < 5; k++) { float fk = float(k), w = 0.98 - 0.1 * fk, x = vD / w + 0.37 * fk - time * (0.1 + 0.07 * fk), i = floor(x), r = h1(i * 2.7 + fk * 13.0), y = 0.9 - 0.19 * fk + 0.2 * (r - 0.5) + 0.02 * sin(time * 1.7 + r * 20.0), rad = w * (0.5 + 0.13 * h1(i * 4.3 + fk)); vec2 q = vec2((fract(x) - 0.5) * w, (vY - y) * 1.35); float d = length(q * vec2(1.0, 1.12)) - rad;
        if (d < 0.0) { cl = 1.0; up = clamp((q.y - q.x * 0.35) / rad, -1.0, 1.0); d0 = -d; lay = fk; } }
      cl = max(cl, step(vY, 0.5)); float t = floor(time * 13.0), cell = floor(vD / 6.0), beat = floor(time * 2.6 + cell * 0.37), on = step(0.45, h2(vec2(cell, beat))), flash = on * (0.35 + 0.65 * h1(t + cell * 3.0));
      float bx = (fract(vD / 6.0) - 0.5) * 6.0 - (h1(cell + beat) - 0.5) * 2.6, zz = (n2(vec2(vY * 6.0, t + cell * 7.0)) - 0.5) * 0.95 + (n2(vec2(vY * 15.0, t * 1.7)) - 0.5) * 0.3, b = abs(bx - zz), fork = abs(bx - zz * 0.6 - (vY - 0.55) * 1.3);
      float bolt = on * max(smoothstep(0.08, 0.03, b), smoothstep(0.055, 0.02, fork) * step(0.55, vY)), halo = on * smoothstep(1.9, 0.0, b); halo *= halo;
      float rim = smoothstep(0.075, 0.045, d0) * smoothstep(0.1, 0.35, up), glow = smoothstep(-0.2, 0.9, up);
      vec3 dark = mix(vec3(0.006, 0.006, 0.02), vec3(0.03, 0.032, 0.085), glow) * (1.15 - lay * 0.13); dark = mix(dark, vec3(0.13, 0.15, 0.36), rim * 0.85);
      c = dark + (vec3(0.11, 0.1, 0.75) + color * 0.16) * (halo * (0.35 + glow * 1.1 + rim) + flash * 0.07 * glow) * cl; c = mix(c, vec3(1.0, 0.93, 0.5), bolt); c = mix(c, color, base * 0.85);
      a = max(max(cl * 0.97, bolt), max(halo * 0.3, base * 0.7));
    #elif STYLE == 26
      // ink: two strokes of a wide brush, your colour below, black on top. Ragged, dry where the brush lifts, drops flying off
      float len = vD * 0.5, wob = fbm(vec2(len, 4.0)), hair_ = n2(vec2(vD * 0.16, vY * 30.0)), fine = n2(vec2(vD * 0.3 + 5.0, vY * 75.0)), tooth = 0.2 * (n2(vec2(vD * 4.0, 9.0)) - 0.5) + 0.12 * (n2(vec2(vD * 11.0, 2.0)) - 0.5);
      float t1 = 0.92 + 0.62 * (wob - 0.47) + tooth, t2 = t1 - 0.1 - 0.42 * n2(vec2(vD * 0.42, 11.0)) - tooth * 1.4, lift = smoothstep(0.38, 0.62, n2(vec2(vD * 0.28 + 3.0, 6.0)));
      float back = smoothstep(-0.01, 0.015, t1 - vY - 0.16 * hair_ * lift), frontK = smoothstep(-0.008, 0.012, t2 - vY) * smoothstep(0.0, 0.05, vY - 0.07 - 0.09 * n2(vec2(vD * 2.0, 21.0))), dry = smoothstep(0.52, 0.66, hair_ * 0.65 + fine * 0.4) * (0.25 + 0.75 * lift) * smoothstep(0.12, 0.4, vY);
      vec2 g = vec2(vD + vY * 0.3, vY * 1.35 - 0.1) / 0.5, i = floor(g); float r = h2(i + 3.0), dr = 0.3 * r * step(0.5, r), dl = length((fract(g) - 0.5 - (vec2(h2(i + 9.0), h2(i + 5.0)) - 0.5) * 0.4) * vec2(0.8, 1.0)), sp = smoothstep(dr, dr - 0.05, dl) * step(0.02, dr) * smoothstep(t1 - 0.05, t1 + 0.1, vY) * step(i.y, 2.5), flow = pow(0.5 + 0.5 * sin(vD * 0.35 - time * 6.0), 6.0);
      vec3 paint = color * (0.62 + 0.38 * hair_) * (0.8 + flow * 0.7) + vec3(1.0) * smoothstep(0.74, 0.9, fine) * 0.22; float blk = frontK * (1.0 - dry);
      c = mix(paint, vec3(0.002, 0.002, 0.005) + color * 0.02 * hair_, blk); c = mix(c, mix(color, vec3(0.0), step(0.75, r)), sp); c = mix(c, color * (1.0 + flow * 0.4), base * 0.9);
      a = max(max(back * (0.9 + 0.1 * blk), blk * 0.98), max(sp * 0.95, base));
    #elif STYLE == 27
      // phoenix: feathers of fire lying over each other, gold on their edges, the long ones reaching out at the top
      vec3 fe = vec3(0.0); float al = 0.0;
      for (int k = 0; k < 4; k++) { float fk = float(k), w = 0.62 - 0.05 * fk, bot = 0.62 - 0.3 * fk, y = vY - bot, x = vD + (0.62 + 0.2 * fk) * y * 1.35 + 0.05 * sin(time * 5.0 + vD * 0.8) * y, q = x / w + fk * 0.5, i = floor(q), r = h1(i * 4.1 + fk * 7.0), len = 0.5 + 0.2 * r - 0.03 * fk, t = y / len, f = (fract(q) - 0.5) * 2.0;
        float wide = sqrt(clamp(t * 5.0, 0.0, 1.0)) * pow(clamp(1.0 - t, 0.0, 1.0), 0.55) * 1.18, s = smoothstep(-0.03, 0.05, wide - abs(f)) * step(0.0, t);
        if (s > 0.02) { float sh = smoothstep(0.1, 0.03, abs(f)), barb = 0.5 + 0.5 * sin((t * 9.0 + abs(f) * 2.2) * 6.2831), ed = smoothstep(0.24, 0.07, wide - abs(f)); vec3 fc = mix(vec3(0.32, 0.002, 0.01), vec3(1.0, 0.13, 0.005), smoothstep(0.05, 0.7, t)); fc = mix(fc, vec3(1.0, 0.55, 0.04), smoothstep(0.6, 1.0, t)); fc *= 0.7 + 0.3 * barb; fc = mix(fc, vec3(1.0, 0.7, 0.14), max(ed * 0.9, sh * 0.75)); fe = mix(fe, fc, s); al = max(al, s); } }
      float run = pow(0.5 + 0.5 * sin(vD * 0.42 - time * 6.5 + vY * 1.6), 10.0), low = smoothstep(0.3, 0.16, vY);
      c = mix(mix(vec3(0.25, 0.003, 0.008), fe, al), color, base * 0.8) + vec3(1.0, 0.6, 0.2) * run * 0.4 * al;
      a = max(max(al * 0.97, low * 0.9), base * 0.7);
    #elif STYLE == 28
      // blade field: swords stuck in the ground, no two alike, rags in your colour in the wind, a gleam running over the steel
      put(color, smoothstep(0.7, 0.0, Y + 0.3 * fbm(vec2(X * 0.7 - time * 0.4, Y * 1.6))) * 0.5);
      for (int k = 0; k < 2; k++) for (int j = -1; j < 2; j++) { float fk = float(k), w = 0.66 - 0.06 * fk, i = floor(X / w + fk * 0.5) + float(j), r = h1(i * 3.7 + fk * 11.0), r2 = h1(i * 5.9 + fk * 3.0), r3 = h1(i * 9.1 + fk * 5.0);
        vec2 q = rot((r - 0.5) * 0.66) * (vec2(X, Y) - vec2((i - fk * 0.5 + 0.5 + (r2 - 0.5) * 0.3) * w, -0.12)); float L = 1.0 + 0.36 * r2 - 0.1 * fk, kat = step(0.62, r3), wide = step(r3, 0.3), bw = kat > 0.5 ? 0.056 : wide > 0.5 ? 0.118 : 0.074, sh = 1.0 - 0.42 * (1.0 - fk);
        if (q.y < -0.1 || q.y > L + 0.5 || abs(q.x) > 0.75) continue;
        float rag = step(0.45, r2), ry = L + 0.03 + q.x * 0.28 + 0.05 * sin(q.x * 11.0 + time * 9.0 + i) * min(1.0, -q.x * 4.0), rd = max(max(abs(q.y - ry) - 0.052 - q.x * 0.03, q.x), -q.x - 0.5 - 0.07 * sin((q.y - ry) * 90.0)); if (rag > 0.5) { put(vec3(0.01), S(rd - 0.02)); put(color * (0.55 + 0.5 * step(ry, q.y)) * sh, S(rd)); }
        float x = q.x - kat * 0.11 * (q.y - 0.55) * (q.y - 0.55), d = max(abs(x) - bw, q.y - L); put(vec3(0.004, 0.005, 0.014), S(d - 0.024));
        vec3 st = mix(vec3(0.09, 0.13, 0.24), vec3(0.42, 0.54, 0.72), step(0.0, -x)); st = mix(st, vec3(0.95, 0.98, 1.0), step(bw - 0.02, -x)); st += vec3(0.8, 0.9, 1.0) * pow(0.5 + 0.5 * sin(q.y * 3.2 - time * 4.5 + X * 0.6), 18.0); st = mix(st, color * 1.5, wide * smoothstep(0.03, 0.018, abs(x)) * (0.7 + 0.3 * sin(time * 5.0 + i))); put(st * sh, S(d));
        float gw = kat > 0.5 ? 0.115 : wide > 0.5 ? 0.25 : 0.17, g = max(abs(q.x) - gw, abs(q.y - L - wide * 0.2 * abs(q.x)) - 0.032), h = max(abs(q.x) - 0.036, abs(q.y - L - 0.17) - 0.17), pm = length(q - vec2(0.0, L + 0.36)) - 0.055; put(vec3(0.004, 0.005, 0.014), S(min(min(g, h), pm) - 0.022));
        put(mix(vec3(0.02, 0.015, 0.02), color * 0.55, step(0.5, fract(q.y * 11.0 + abs(q.x) * 9.0))) * sh, S(h)); put(vec3(0.85, 0.5, 0.1) * (0.6 + 0.6 * step(L, q.y)) * sh, S(min(g, pm))); put(color * 1.4, wide * S(pm + 0.022)); }
      put(vec3(0.016, 0.012, 0.024), S(Y - 0.1 - 0.13 * n2(vec2(X * 2.3, 4.0)) - 0.05 * n2(vec2(X * 9.0, 1.0)))); put(color, B * 0.95);
    #elif STYLE == 29
      // chompers: a row of hungry monster heads, biting one after the other
      put(color, smoothstep(0.5, 0.0, Y) * 0.6);
      { float w = 2.5, i = floor(X / w), f = (fract(X / w) - 0.5) * w, r = h1(i * 3.3 + 1.0), r2 = h1(i * 7.7 + 2.0), bite = abs(sin(time * 3.4 + i * 1.9)), o = 1.0 - pow(1.0 - bite, 2.2), sq = 1.0 - o, top = 1.2 + 0.28 * r + 0.1 * o, kind = floor(r2 * 4.0);
        vec3 skin = kind < 1.0 ? vec3(0.22, 0.02, 0.5) : kind < 2.0 ? vec3(0.0, 0.3, 0.2) : kind < 3.0 ? vec3(0.55, 0.03, 0.05) : vec3(0.0, 0.12, 0.55), ink = vec3(0.006, 0.003, 0.014); float hx = 1.1 + 0.05 * sq;
        float ha = abs(f), hy = Y - top + 0.1; vec2 hq = vec2(ha - 0.74 - hy * hy * 0.75 * (r > 0.5 ? 1.0 : -0.6), hy); float horn = max(abs(hq.x) - 0.17 * (1.0 - hy / 0.62), max(-hy - 0.25, hy - 0.62)); put(ink, S(horn - 0.03)); put(mix(vec3(0.9, 0.75, 0.45), vec3(0.3, 0.12, 0.08), step(0.5, fract(hy * 7.0 + hq.x * 1.5))), S(horn));
        float spk = max(abs(fract(f * 4.6) - 0.5) / 4.6 - 0.1 * (1.0 - (Y - top + 0.02) / 0.24), abs(f) - 0.5); put(ink, S(max(spk - 0.02, top - 0.1 - Y))); put(skin * 0.45, S(max(spk, top - 0.1 - Y)));
        vec2 e = vec2(ha / hx, (Y - 0.42) / (Y > 0.42 ? top - 0.42 : 0.6)); float hd = (pow(pow(e.x, 3.2) + pow(abs(e.y), 3.2), 0.3125) - 1.0) * 0.8; put(ink, S(hd - 0.03));
        vec3 sk = skin * (0.65 + 1.1 * smoothstep(0.3, 1.35, Y - ha * 0.25)); vec2 sg = vec2(f, Y) / 0.27, sc = floor(sg); sk = mix(sk, skin * 0.42, smoothstep(0.03, -0.03, length(fract(sg) - 0.5) - 0.34 * h2(sc + i)) * step(0.45, h2(sc + i + 4.0))); sk += vec3(0.35, 0.4, 0.5) * smoothstep(-0.13, -0.06, hd) * smoothstep(0.45, 1.1, Y) * 0.6; put(sk, S(hd));
        float my = 0.5, mw = 0.92, up = my + (0.1 + 0.38 * o) * sqrt(max(0.0, 1.0 - f * f / (mw * mw))) - 0.03, lo = my - (0.08 + 0.27 * o) * sqrt(max(0.0, 1.0 - f * f / (mw * mw))) + 0.03, md = max(max(Y - up, lo - Y), ha - mw + 0.04); put(ink, S(md - 0.055)); put(skin * 1.9, S(md - 0.032) * 0.75);
        vec3 mo = mix(vec3(0.3, 0.0, 0.03), vec3(0.03, 0.0, 0.01), smoothstep(0.0, 0.35, Y - lo)); float tg = length(vec2(f * 0.62 - 0.05 * sin(time * 5.0 + i), (Y - lo) * 1.6)) - 0.33; mo = mix(mo, vec3(0.95, 0.16, 0.26) * (0.8 + 0.4 * smoothstep(0.01, 0.05, abs(f))), S(tg)); put(mo, S(md));
        float gap = up - lo, u1 = abs(fract(f * 4.4) - 0.5) * 2.0, u2 = abs(fract(f * 4.4 + 0.5) - 0.5) * 2.0, l1 = min((0.2 + 0.12 * o) * (0.75 + 0.5 * h1(floor(f * 4.4) + i)), gap * 1.02), l2 = min((0.2 + 0.1 * o) * (0.7 + 0.5 * h1(floor(f * 4.4 + 0.5) + i + 9.0)), gap * 1.02);
        float a1 = (u1 + (up - Y) / l1 - 1.0) * 0.1, a2 = (u2 + (Y - lo) / l2 - 1.0) * 0.1; vec3 iv = mix(vec3(0.62, 0.48, 0.24), vec3(1.0, 0.96, 0.84), smoothstep(0.0, 0.7, min((up - Y) / l1, (Y - lo) / l2) < 0.0 ? 1.0 : abs(Y - 0.5 * (up + lo)) / max(gap * 0.5, 0.01) * 0.6 + 0.4 - u1 * 0.0)); put(ink, S(max(a2 - 0.016, md))); put(iv * 0.82, S(max(a2, md))); put(ink, S(max(a1 - 0.016, md))); put(iv, S(max(a1, md)));
        float n = r < 0.33 ? 1.0 : 2.0, ex = n < 1.5 ? f : ha - 0.36, ey = top - 0.27, ed = length(vec2(ex, (Y - ey) * 1.12)) - (n < 1.5 ? 0.21 : 0.16), brow = (Y - ey - 0.07) + (n < 1.5 ? 0.0 : -ex * 0.0 - (ha - 0.36) * 0.55); put(ink, S(ed - 0.035)); vec3 eye = mix(vec3(1.0, 0.95, 0.55), color * 1.4, smoothstep(0.02, 0.2, length(vec2(ex, Y - ey)))); eye = mix(eye, ink, S(abs(ex + 0.02 * sin(time * 1.3 + i)) - 0.03 * (1.0 - abs(Y - ey) * 4.0))); put(eye, S(ed) * step(brow, 0.0)); put(skin * 0.35, S(ed) * step(0.0, brow)); }
      put(color, B * 0.95);
    #elif STYLE == 30
      // kraken: tentacles reaching out of black water, curling up, suckers on the inside
      for (int k = 0; k < 2; k++) for (int j = -1; j < 2; j++) { float fk = float(k), w = 1.12 - 0.1 * fk, i = floor(X / w + fk * 0.5) + float(j), r = h1(i * 4.1 + fk * 13.0), r2 = h1(i * 6.7 + fk * 5.0), dir = r > 0.5 ? 1.0 : -1.0, h = 0.92 + 0.5 * r2 - 0.12 * (1.0 - fk), R = 0.17 + 0.07 * r, sw = 0.16 * sin(time * 1.9 + r * 40.0);
        vec2 q = vec2((X - (i - fk * 0.5 + 0.5) * w) * dir, Y); float cy = clamp(q.y / h, 0.0, 1.0), cx = 1.5 * sin(cy * 5.0 + r * 6.0 + time * 1.6) * cy * (1.0 - cy) * (1.0 - cy) * 0.8 + sw * cy * cy * (3.0 - 2.0 * cy) - 0.1, ws = mix(0.21, 0.085, pow(cy, 0.75)), nx = (q.x - cx) / ws, d = max((abs(q.x - cx) - ws) * 0.9, q.y - h);
        vec2 v = q - vec2(sw - 0.1 + R, h); float an = atan(v.y, -v.x); an += step(an, -0.02) * 6.2832; float u = an / 5.2, wd = 0.085 * (1.0 - u * 0.86), rad = R * (1.0 - 0.42 * u), len = length(v), d2 = u < 1.0 && q.y > h - 0.45 ? abs(len - rad) - wd : 9.0; if (d2 < d) { d = d2; nx = -(len - rad) / wd; }
        put(vec3(0.008, 0.002, 0.016), S(d - 0.026)); vec3 body = mix(vec3(0.62, 0.05, 0.5), vec3(0.1, 0.008, 0.24), smoothstep(-0.75, 0.55, nx)); body = mix(body, vec3(1.0, 0.45, 0.8), smoothstep(-0.55, -0.85, nx) * 0.7) * (0.45 + 0.55 * fk); body *= 0.85 + 0.3 * n2(vec2(nx * 3.0, q.y * 14.0 + i)); put(body, S(d));
        float along = d2 < 9.0 && d == d2 ? an * rad / 0.1 : q.y / 0.125, sc = length(vec2((nx - 0.5) * 1.0, (fract(along) - 0.5) * 2.2)); put(mix(vec3(0.95, 0.5, 0.6), vec3(0.25, 0.02, 0.18), smoothstep(0.24, 0.16, sc)) * (0.5 + 0.5 * fk), S((sc - 0.42) * 0.1) * S(d + 0.004)); }
      { float t1 = 0.25 + 0.05 * sin(X * 2.3 - time * 2.4) + 0.03 * sin(X * 5.1 + time * 3.1), t2 = 0.15 + 0.045 * sin(X * 3.1 + time * 2.0 + 2.0); put(vec3(0.0, 0.02, 0.07), S(Y - t1)); put(mix(color, vec3(0.8, 1.0, 1.0), 0.45), S(abs(Y - t1) - 0.018)); put(mix(vec3(0.0, 0.03, 0.1), color, 0.2), S(Y - t2)); put(color, S(abs(Y - t2) - 0.012) * 0.8);
        vec2 g = vec2(X * 1.0 + time * 0.2, Y - time * 0.35) / 0.2; float r = h2(floor(g)); put(vec3(0.6, 0.9, 1.0), S((length(fract(g) - 0.5) - 0.3 * r) * 0.2) * step(0.8, r) * smoothstep(1.0, 0.3, Y) * 0.8); }
      put(color, B * 0.95);
    #elif STYLE == 31
      // clockwork: brass, copper and steel wheels turning into each other, a glowing core in each
      { float w = 1.7, x = fract(X / w) * w, id = floor(X / w); vec4 g[4]; g[0] = vec4(1.3, 1.12, 0.6, 18.0); g[1] = vec4(0.85, 0.3, 0.3, 10.0); g[2] = vec4(0.85, 1.164, 0.42, 14.0); g[3] = vec4(0.0, 0.6, 0.6, 20.0);
        put(vec3(0.02, 0.012, 0.008), 0.55 * S(Y - 0.42 - 0.2 * sin(X * 1.8480 + 1.5708)));
        for (int k = 0; k < 4; k++) { vec2 q = vec2(x - g[k].x, Y - g[k].y); q.x -= w * floor(q.x / w + 0.5); float R = g[k].z, len = length(q), a0 = atan(q.y, q.x), a1 = a0 + (k == 3 || k == 0 ? 1.0 : -1.0) * time * 0.75 / R + (k == 3 ? 0.0 : k == 0 ? 0.8 : 0.157), n = g[k].w, tooth = clamp(sin(a1 * n) * 2.6, -1.0, 1.0) * 0.042, d = len - R - tooth + 0.02;
          float ns = k == 1 ? 4.0 : 5.0, sp = abs(fract(a1 * ns / 6.2832) - 0.5) * 6.2832 / ns * len, hole = max(max(R * 0.36 - len, len - R * 0.72), 0.052 + R * 0.05 - sp), dd = max(d, -hole), hub = len - R * 0.17; float dim = k == 0 ? 0.32 : 1.0;
          vec3 m = k == 3 ? vec3(0.78, 0.42, 0.07) : k == 2 ? vec3(0.62, 0.16, 0.05) : k == 1 ? vec3(0.3, 0.38, 0.5) : vec3(0.35, 0.2, 0.08); float sheen = 0.55 + 0.45 * sin(a0 * 2.0 + 0.9) + 0.35 * pow(0.5 + 0.5 * sin(a0 * 2.0 - time * 1.4), 8.0), ringd = abs(len - R * 0.84) - 0.012;
          put(vec3(0.008, 0.005, 0.004), S(dd - 0.024) * (k == 0 ? 0.75 : 1.0)); vec3 c0 = m * (0.35 + 1.15 * sheen); c0 = mix(c0, m * 0.2, S(ringd) * 0.8); c0 = mix(c0, mix(m, vec3(1.0, 0.95, 0.8), 0.55), smoothstep(-0.045, -0.015, dd) * step(0.0, q.y + q.x * -0.3)); float rv = length(vec2((fract(a1 * ns / 6.2832 + 0.5) - 0.5) * 6.2832 / ns * len, len - R * 0.84)) - 0.028; c0 = mix(c0, vec3(1.0, 0.85, 0.5), S(rv)); put(c0 * dim, S(dd));
          put(vec3(0.008, 0.005, 0.004), S(hub - 0.02)); put(mix(color, vec3(1.0), 0.45 * (0.5 + 0.5 * sin(time * 4.0 + float(k)))) * (dim + 0.2), S(hub)); } }
      { float ty = Y - 0.06; put(vec3(0.1, 0.06, 0.03), S(abs(ty) - 0.06)); put(vec3(0.7, 0.4, 0.1), S(length(vec2((fract(X / 0.28) - 0.5) * 0.28, ty)) - 0.026)); } put(color, B * 0.95);
    #elif STYLE == 32
      // butterflies: a glowing swarm over dark grass
      put(color * 0.6, smoothstep(0.75, 0.0, Y + 0.25 * fbm(vec2(X * 0.8, Y - time * 0.2))) * 0.4);
      for (int k = 0; k < 2; k++) { float fk = float(k), w = 0.105 - 0.02 * fk, x = X / w + fk * 0.4, i = floor(x), r = h1(i * 2.9 + fk * 7.0), hh = 0.2 + 0.4 * r * r + 0.06 * sin(i), f = (fract(x) - 0.5) * w - (0.12 * (h1(i * 5.1) - 0.5) + 0.05 * sin(time * 2.0 + i * 0.3)) * (Y / hh) * (Y / hh) * 0.5; put(mix(vec3(0.0, 0.03, 0.05), mix(vec3(0.0, 0.3, 0.22), color, 0.4), Y / hh * (0.4 + 0.6 * fk)), S(max(abs(f) - w * 0.42 * (1.0 - Y / hh), Y - hh))); }
      for (int k = 0; k < 5; k++) { float fk = float(k), w = 0.92 + 0.07 * mod(fk * 2.0, 5.0), x = X / w + fk * 0.37 - time * 0.05 * (fk - 2.0), i = floor(x), r = h1(i * 3.1 + fk * 17.0), r2 = h1(i * 7.3 + fk * 3.0), s = 0.26 + 0.085 * r2; vec2 q = vec2((fract(x) - 0.5) * w - 0.05 * sin(time * 1.3 + r * 30.0), Y - 0.36 - 0.27 * fk - 0.13 * (r - 0.5) - 0.06 * sin(time * 2.1 + r * 50.0)); q = rot((r - 0.5) * 1.3 + 0.2 * sin(time * 1.7 + r * 9.0)) * q / s;
        float fl = 0.3 + 0.7 * abs(cos(time * 7.5 + r * 40.0)), ax = abs(q.x) / fl; if (ax > 1.35 || abs(q.y) > 1.2) continue; vec2 a1 = rot(-0.62) * vec2(ax - 0.52, q.y - 0.36), a2 = rot(0.5) * vec2(ax - 0.4, q.y + 0.4); float d1 = (length(a1 / vec2(0.62, 0.4)) - 1.0) * 0.4, d2 = min((length(a2 / vec2(0.4, 0.33)) - 1.0) * 0.33, max(abs(ax - 0.42 - 0.1 * (q.y + 0.7)) - 0.06, abs(q.y + 0.78) - 0.2)), d = min(d1, d2);
        vec3 wing = hsv(fract(0.5 + 0.42 * (r2 - 0.5) + 0.33 * floor(r * 3.0)), 0.86, 1.0); wing = mix(wing * wing, color, step(0.6, r2) * 0.85); vec3 in_ = mix(mix(wing, vec3(1.0), 0.6), wing, smoothstep(0.1, 0.65, length(vec2(ax, q.y)))); float vein = smoothstep(0.1, 0.02, abs(fract(atan(q.y + 0.02, ax) * 2.6) - 0.5)) * step(0.22, ax), rim = smoothstep(-0.13, -0.08, d), dots = rim * S((length(vec2(fract(atan(q.y, ax) * 5.0) - 0.5, (d + 0.055) * 9.0)) - 0.24) * 0.1);
        put(wing, exp(-max(d, 0.0) * 5.5) * 0.4 * smoothstep(1.3, 0.8, max(ax, abs(q.y)))); in_ = mix(in_, vec3(0.0, 0.0, 0.02), vein * 0.75); in_ = mix(in_, vec3(0.004, 0.004, 0.02), rim); in_ = mix(in_, vec3(1.0), dots); put(in_, S(d * s)); put(vec3(0.01, 0.005, 0.02), S((length(vec2(q.x / 0.075, (q.y - 0.02) / 0.52)) - 1.0) * 0.05)); }
      put(color, B * 0.95);
    #elif STYLE == 33
      // skyline: a city at night rolling by, lit windows, blinking masts, cars on the road
      put(mix(color, vec3(0.5, 0.2, 1.0), 0.35), smoothstep(1.1, 0.0, Y) * 0.3);
      for (int k = 0; k < 3; k++) { float fk = float(k), w = 0.52 + 0.09 * fk, x = X / w + fk * 0.41, i = floor(x), r = h1(i * 3.9 + fk * 7.0), r2 = h1(i * 8.3 + fk * 2.0), f = (fract(x) - 0.5) * w, hw = w * (0.4 + 0.08 * r2), h = (1.5 - 0.27 * fk) * (0.52 + 0.56 * r), t = floor(r2 * 4.0), hh = h;
        if (t < 1.0) hh += 0.0; else if (t < 2.0) hh += f * 0.62; else if (t < 3.0) hh += 0.17 * step(abs(f), hw * 0.62) + 0.13 * step(abs(f), hw * 0.3); else hh += 0.16 * sqrt(max(0.0, 1.0 - f * f / (hw * hw)));
        float d = max(abs(f) - hw, Y - hh), mast = max(abs(f - hw * 0.2) - 0.01, max(Y - hh - 0.26 * r2 - 0.08, hh - 0.05 - Y)), tip = length(vec2(f - hw * 0.2, Y - h - 0.26 * r2 - 0.09)) - 0.028; vec3 wall = mix(vec3(0.05, 0.06, 0.2), vec3(0.006, 0.008, 0.035), 0.25 + 0.36 * fk) * (0.8 + 0.5 * step(f, -hw * 0.45)); wall = mix(wall, color * 0.4, 0.05 + 0.06 * (2.0 - fk));
        if (t < 1.0) { put(vec3(0.03, 0.04, 0.1), S(mast)); put(vec3(1.0, 0.06, 0.05), S(tip) * step(0.5, fract(time * 0.9 + r))); } vec2 g = vec2(f + hw, hh * 0.0 + Y) / vec2(0.082, 0.115), gi = floor(g), gf = fract(g) - 0.5; float on = step(0.42, h2(gi + i * 3.1 + fk * 31.0)), wv = h2(gi * 1.7 + i + 5.0); vec3 lamp = wv < 0.62 ? vec3(1.0, 0.62, 0.2) : wv < 0.86 ? vec3(0.35, 0.8, 1.0) : mix(color, vec3(1.0), 0.25);
        put(wall, S(d)); put(lamp * (0.55 + 0.25 * fk) * (0.8 + 0.2 * step(0.04, fract(time * 0.13 + wv * 7.0))), on * S(max(max(abs(gf.x) - 0.29, abs(gf.y) - 0.27) * 0.09, d + 0.035))); put(mix(color, vec3(1.0), 0.35) * (0.5 + 0.25 * fk), S(abs(d + 0.012) - 0.011) * step(0.5, r2));
        if (r > 0.6 && k > 0) { float sx = f - hw * 0.72, sy = Y - hh + 0.42; float sb = max(abs(sx) - 0.075, abs(sy) - 0.27), blink = 0.75 + 0.25 * step(0.2, fract(time * 1.1 + r * 5.0)); vec3 sc = r2 > 0.5 ? vec3(1.0, 0.06, 0.45) : vec3(0.05, 0.9, 1.0); put(vec3(0.004, 0.004, 0.02), S(sb - 0.012)); vec2 z = vec2(sx / 0.15 + 0.5, sy / 0.18); float gl = step(0.5, h2(floor(vec2(z.x * 4.0, z.y * 5.0)) + i)) * step(0.14, fract(z.y)) * step(fract(z.y), 0.86) * step(0.12, z.x) * step(z.x, 0.88); put(sc * blink * 1.2, S(abs(sb + 0.008) - 0.009)); put(sc * blink, gl * S(sb + 0.02)); } }
      { put(vec3(0.006, 0.006, 0.02), S(Y - 0.15)); float c1 = fract(X / 2.3 - time * 2.6), c2 = fract(X / 1.9 + time * 2.2 + 0.4); put(vec3(1.0, 0.9, 0.65), pow(c1, 9.0) * S(abs(Y - 0.105) - 0.018)); put(vec3(1.0, 0.05, 0.05), pow(1.0 - c2, 9.0) * S(abs(Y - 0.06) - 0.018)); put(color, S(abs(Y - 0.155) - 0.012)); } put(color, B * 0.8);
    #elif STYLE == 34
      // thorns: black vines winding around each other, long thorns, roses in your colour
      put(color * 0.5, smoothstep(0.8, 0.0, Y + 0.3 * n2(vec2(X, 3.0))) * 0.35);
      for (int k = 0; k < 4; k++) { float fk = float(k), y0 = 0.22 + 0.36 * fk + (0.2 + 0.03 * fk) * sin(X * (1.5 + 0.23 * fk) + fk * 2.3 + 0.1 * sin(time * 1.1)) + 0.05 * sin(X * 4.1 + fk), dy = Y - y0, x = X / 0.27 + fk * 0.3, i = floor(x), sd = h1(i * 3.0 + fk) > 0.5 ? 1.0 : -1.0, th = dy * sd, f = (fract(x) - 0.5) * 0.27 + th * th * 1.4 * (h1(i + fk * 9.0) - 0.5) * 2.0, wd = 0.062 - 0.007 * fk, tn = max(abs(f) - 0.058 * (1.0 - th / (0.2 + 0.09 * h1(i * 7.0))), -th), d = min(abs(dy) * 0.88 - wd, tn);
        put(vec3(0.0, 0.004, 0.004), S(d - 0.02)); vec3 v = mix(vec3(0.0, 0.05, 0.03), vec3(0.03, 0.34, 0.12), smoothstep(-0.05, 0.05, dy + 0.02 * sin(X * 40.0 + dy * 90.0))); v = mix(v, vec3(0.75, 0.95, 0.5), smoothstep(0.09, 0.24, th) * 0.8); put(v, S(d)); }
      for (int k = 0; k < 2; k++) { float fk = float(k), w = 1.22 - 0.2 * fk, x = X / w + fk * 0.5, i = floor(x), r = h1(i * 4.7 + fk * 5.0), r2 = h1(i * 2.1 + fk * 8.0), R = 0.25 + 0.09 * r2; vec2 q = vec2((fract(x) - 0.5) * w - (r - 0.5) * 0.25, Y - 0.58 - 0.62 * r2 * (1.0 - 0.4 * fk) - 0.22 * fk);
        for (int m = 0; m < 3; m++) { float fm = float(m); vec2 l = rot(-0.6 - fm * 2.2 - r * 2.0) * q - vec2(R * 1.25, 0.0); float ld = (length(vec2(l.x / 0.19, l.y / (0.085 * (1.0 - l.x * 2.2)))) - 1.0) * 0.075; put(vec3(0.0, 0.004, 0.004), S(ld - 0.018)); put(mix(vec3(0.0, 0.12, 0.05), vec3(0.06, 0.45, 0.12), step(0.0, l.y)) * (1.0 - 0.6 * S(abs(l.y) - 0.008)), S(ld)); }
        float an = atan(q.y, q.x), rr = length(q) / R, ed = rr - 1.0 - 0.07 * sin(an * 5.0 + r * 9.0) - 0.03 * sin(an * 9.0), s1 = an * 0.4775 + log(rr + 0.06) * 1.55 + r * 3.0, fs = fract(s1), pet = smoothstep(0.0, 0.85, fs), line = smoothstep(0.16, 0.0, fs) * smoothstep(0.03, 0.2, rr); put(vec3(0.02, 0.0, 0.006), S((ed - 0.09) * R));
        vec3 dk = color * color * 0.2, ro = mix(dk, color, pet); ro = mix(ro, mix(color, vec3(1.0), 0.6), smoothstep(0.78, 1.0, fs) * 0.85); ro = mix(ro, dk * 0.5, line * 0.8 + smoothstep(0.3, 0.0, rr) * 0.45); put(ro, S(ed * R)); vec2 gl = q - vec2(-0.3, 0.38) * R; put(vec3(1.0), smoothstep(0.09, 0.0, length(gl)) * 0.6 * (0.5 + 0.5 * sin(time * 3.0 + r * 30.0))); }
      put(vec3(0.0, 0.012, 0.012), S(Y - 0.1 - 0.12 * n2(vec2(X * 6.0, 7.0)))); put(color, B * 0.95);
    #elif STYLE == 35
      // bone dragon: its skeleton lies along the whole trail and swims, fire in its ribs, and its skull snaps at your back wheel
      { float ys = 1.12 + 0.1 * sin(X * 0.75 - time * 2.6), end = smoothstep(tail - 1.0, tail + 9.0, X), sk = head - 4.2; vec3 ink = vec3(0.006, 0.006, 0.016), bone = vec3(0.82, 0.74, 0.55);
        float n = fbm(vec2(X * 1.5 + time * 0.8, Y * 1.7 - time * 2.6)), fi = smoothstep(0.0, 0.5, n * 1.5 - 0.25 - abs(Y - 0.6) * 0.75) * smoothstep(sk + 0.1, sk - 1.0, X); put(mix(color * color * 0.35, mix(color, vec3(1.0), 0.3), smoothstep(0.35, 1.0, fi) * (0.45 + 0.55 * n)), fi * 0.9); float pu = pow(0.5 + 0.5 * sin(X * 0.55 - time * 7.0), 12.0); put(mix(color, vec3(1.0), 0.6), pu * fi * 0.75);
        for (int k = 0; k < 2; k++) for (int j = -1; j < 2; j++) { float fk = float(k), w = 0.42, i = floor(X / w + 0.5 * fk) + float(j), xc = (i + 0.5 - 0.5 * fk) * w, f = X - xc, bh = ys - 0.05, t = (bh - Y) / (bh - 0.05), cx = (-0.34 * sin(clamp(t, 0.0, 1.0) * 2.7) * (0.75 + 0.25 * fk)) , wd = 0.055 * (1.0 - 0.6 * clamp(t, 0.0, 1.0)), d = max(abs(f - cx) * 0.82 - wd, max(-t * 0.4, (t - 1.0) * 0.6)); d = max(d, xc - sk + 0.35); put(ink, S(d - 0.022) * end); put(bone * (0.26 + 0.74 * fk) * (0.72 + 0.4 * step(f, cx)), S(d) * end); }
        { float w = 0.42, i = floor(X / w), f = (fract(X / w) - 0.5) * w, u = (Y - ys) / (0.48 + 0.14 * sin(i * 0.8)), fs = f + 0.16 * u + 0.1 * u * u, sp = max(abs(fs) - 0.062 * (1.0 - u) - 0.008, max(-u, u - 1.0) * 0.5), ce = max(abs(Y - ys) - 0.085 - 0.03 * cos(f * 15.0) * -1.0, abs(f) - 0.185), d = max(min(sp, ce), (i + 0.5) * w - sk + 0.2); put(ink, S(d - 0.024) * end); put(bone * (0.62 + 0.5 * smoothstep(-0.08, 0.06, Y - ys - f * 0.2)), S(d) * end); }
        { vec2 q = vec2(X - sk, Y - ys + 0.08) / 1.3; float jaw = 0.16 + 0.16 * sin(time * 7.0); vec2 jq = rot(jaw) * (q - vec2(-0.05, -0.1)); float cr = (length(q / vec2(0.36, 0.3)) - 1.0) * 0.3, sn = max(abs(q.y - 0.02 - 0.05 * cos(q.x * 5.0)) - mix(0.2, 0.1, clamp(q.x, 0.0, 1.0)), max(-q.x, q.x - 0.98)), lj = max(abs(jq.y + 0.1 - 0.09 * jq.x) - mix(0.085, 0.045, clamp(jq.x, 0.0, 1.0)), max(-jq.x - 0.1, jq.x - 0.86)), hy = q.y - 0.2, h1_ = max(abs(q.x + 0.18 + hy * 1.25 - hy * hy * 0.9) * 0.7 - 0.075 * (1.0 - hy / 0.62), max(-hy, hy - 0.62)), d = min(min(cr, sn), lj);
          float tu = max(abs(fract(q.x * 7.0) - 0.5) / 7.0 - 0.055 * (1.0 + (q.y + 0.13) / 0.14), max(q.y + 0.1, max(0.28 - q.x, q.x - 0.95))), tl = max(abs(fract(jq.x * 7.0 + 0.5) - 0.5) / 7.0 - 0.05 * (1.0 - (jq.y + 0.03) / 0.13), max(-jq.y - 0.03, max(0.25 - jq.x, jq.x - 0.84)));
          put(ink, S(h1_ - 0.024)); put(bone * vec3(0.55, 0.42, 0.35), S(h1_)); put(vec3(1.0, 0.97, 0.85), S(max(min(tu, tl), -0.2))); put(ink, S(d - 0.026)); put(bone * (0.75 + 0.45 * smoothstep(-0.2, 0.25, q.y)), S(d)); vec2 e = q - vec2(0.2, 0.08); float es = (length(vec2(e.x, e.y * 1.4 + e.x * 0.5)) - 0.125); put(ink, S(es)); put(mix(color, vec3(1.0), 0.45) * 1.3, smoothstep(0.11, 0.02, length(e))); put(ink, S(length((q - vec2(0.84, 0.06)) * vec2(1.0, 1.6)) - 0.04)); put(ink, S(abs(q.y + 0.05 - 0.02 * sin(q.x * 9.0)) - 0.007) * step(0.35, q.x) * step(q.x, 0.95) * 0.7); } }
      put(color, B * 0.95);
    #elif STYLE == 36
      // koi: carp leaping over woodblock waves
      for (int k = 0; k < 3; k++) { float fk = float(k), w = 2.5 - 0.2 * fk, x = X / w + fk * 0.37, i = floor(x), r = h1(i * 3.7 + fk * 9.0), r2 = h1(i * 6.1 + fk * 4.0), u = fract(time * (0.3 + 0.05 * fk) + r), hi = 1.26 + 0.3 * r2, py = 0.1 + hi * 4.0 * u * (1.0 - u), pxx = (u - 0.5) * 1.35; vec2 q = vec2((fract(x) - 0.5) * w - pxx, Y - py); float an = atan(hi * 4.0 * (1.0 - 2.0 * u), 1.35), s = 0.66 + 0.14 * r2; q = rot(-an) * q / s;
        if (abs(q.x) < 1.0 && abs(q.y) < 0.62) { q.y += 0.075 * sin(q.x * 5.0 + time * 11.0 + r * 9.0) * smoothstep(0.3, -0.6, q.x); float hw = 0.205 * sqrt(max(0.0, 1.0 - pow(abs((q.x - 0.06) / 0.56), 2.4))), b = max(abs(q.y) - hw, abs(q.x - 0.06) - 0.56) * 0.9, tx = -q.x - 0.4, tf = max(abs(abs(q.y) - tx * 0.42) - 0.05 - tx * 0.2, max(-tx, tx - 0.5 + 0.35 * abs(abs(q.y) - 0.2))), df = max(abs(q.y - 0.24 + 0.1 * (q.x + 0.2)) - 0.09 * smoothstep(0.32, 0.0, abs(q.x + 0.02)), abs(q.x) - 0.32), pf = (length(rot(0.7) * (q - vec2(0.14, -0.24)) / vec2(0.2, 0.08)) - 1.0) * 0.08;
          vec3 pat = r < 0.34 ? vec3(1.0, 0.14, 0.01) : r < 0.67 ? vec3(1.0, 0.45, 0.02) : color; float fin = min(min(tf, df), pf); put(vec3(0.004, 0.004, 0.02), S((fin - 0.022) * s)); put(mix(pat, vec3(1.0, 0.95, 0.9), 0.35) * (0.7 + 0.3 * sin(q.x * 70.0 + q.y * 30.0)), S(fin * s)); put(vec3(0.004, 0.004, 0.02), S((b - 0.028) * s));
          float ma = n2(vec2(q.x * 4.6 + r * 20.0, q.y * 3.4 + r2 * 9.0)), sc = length(vec2(fract(q.x * 13.0 + 0.5 * floor(mod(q.y * 15.0, 2.0))) - 0.2, fract(q.y * 15.0) - 0.5)); vec3 bo = mix(vec3(1.0, 0.95, 0.88), pat, smoothstep(0.44, 0.5, ma)); bo = mix(bo, vec3(0.01, 0.01, 0.03), smoothstep(0.7, 0.75, n2(vec2(q.x * 5.0 + r2 * 40.0, q.y * 4.0 + 3.0)))); bo *= 0.72 + 0.35 * smoothstep(-0.2, 0.15, q.y); bo = mix(bo, bo * 0.6, smoothstep(0.42, 0.5, sc) * step(q.x, 0.3) * 0.5); put(bo, S(b * s)); put(vec3(0.0), S((length(q - vec2(0.45, 0.06)) - 0.04) * s)); put(vec3(1.0), S((length(q - vec2(0.462, 0.072)) - 0.014) * s)); }
        float out_ = min(u, 1.0 - u), dr = smoothstep(0.02, 0.1, out_) * smoothstep(0.26, 0.12, out_); vec2 sp = vec2((fract(x) - 0.5) * w - (u < 0.5 ? -0.62 : 0.62), Y - 0.5), sg = vec2(atan(sp.x, sp.y + 0.2) * 3.2, length(sp) * 4.5 - out_ * 9.0); float sr = h2(floor(sg) + i); put(vec3(0.75, 0.93, 1.0), S((length(fract(sg) - 0.5) - 0.34 * sr) * 0.16) * step(0.4, sr) * dr * step(length(sp), 0.8)); }
      { float sw = 0.1 * sin(X * 1.05 - time * 1.8) + 0.05 * sin(X * 2.4 + time * 1.2), y = Y - sw; for (int k = 3; k >= 0; k--) { float w = 0.6, row = float(k), odd = mod(row, 2.0) * 0.5, x = (X - time * 0.35) / w + odd, i = floor(x); vec2 q = vec2((fract(x) - 0.5) * w, y - 0.02 - row * 0.145); float len = length(q), d = len - 0.31; vec3 sea = mix(vec3(0.0, 0.02, 0.13), vec3(0.0, 0.12, 0.45), row / 3.0); float ln = min(min(abs(len - 0.285), abs(len - 0.2)), abs(len - 0.115)); sea = mix(sea, mix(vec3(0.55, 0.85, 1.0), color, 0.3), S(ln - 0.014)); put(sea, S(max(d, -q.y - 0.32))); if (k == 3) put(vec3(0.92, 0.98, 1.0), S(abs(d + 0.012) - 0.028 - 0.018 * sin(atan(q.x, q.y) * 16.0 + time * 2.0)) * step(0.0, q.y)); } }
      put(color, B * 0.95);
    #elif STYLE == 37
      // arcade: blocks, coins, hearts and little pixel monsters hopping on them
      { float g = 0.09; vec2 P = floor(vec2(X, Y) / g), F = fract(vec2(X, Y) / g); float ci = floor(P.x / 8.0), cx = P.x - ci * 8.0, r = h1(ci * 3.7 + 2.0), hb = 1.0 + floor(r * 2.99), ht = hb * 4.0, kind = floor(h1(ci * 9.1 + 5.0) * 5.0), hop = floor(1.99 * abs(sin(time * 4.0 + ci * 1.3))), aa = smoothstep(0.0, px / g, min(min(F.x, 1.0 - F.x), min(F.y, 1.0 - F.y)) + 0.02);
        if (P.y < ht) { float by = floor(P.y / 4.0), bx = floor(cx / 4.0), ix = cx - bx * 4.0, iy = P.y - by * 4.0, bk = h2(vec2(ci * 2.0 + bx, by)); vec3 q = bk < 0.5 ? color * 0.75 : bk < 0.75 ? vec3(0.95, 0.5, 0.03) : vec3(0.08, 0.13, 0.42); float lit = iy > 2.5 || ix < 0.5 ? 1.7 : iy < 0.5 || ix > 2.5 ? 0.38 : 1.0; q *= lit; if (bk >= 0.5 && bk < 0.75 && ix > 0.5 && ix < 2.5 && iy > 0.5 && iy < 2.5) q = mix(q, vec3(1.0, 0.95, 0.5), step(0.5, fract(time * 1.5 + ci * 0.3))); put(q, 1.0); put(vec3(0.0), (1.0 - aa) * 0.35); }
        float sy = P.y - ht - hop - (kind > 2.5 ? 1.0 : 0.0); if (sy >= 0.0 && sy < 8.0) { int row = int(7.0 - sy), col = int(cx); uvec2 b = kind < 1.0 ? uvec2(0x183C7E66u, 0xFFFFFFBDu) : kind < 2.0 ? uvec2(0x81C3FF99u, 0xFFE77E3Cu) : kind < 3.0 ? uvec2(0x3C7EDBDBu, 0x663C2400u) : kind < 4.0 ? uvec2(0x66FFFFFFu, 0x7E3C1800u) : uvec2(0x003C7E66u, 0x66667E3Cu);
          uint bits = row < 4 ? (b.x >> uint((3 - row) * 8)) : (b.y >> uint((7 - row) * 8)); float on = float((bits >> uint(7 - col)) & 1u); vec3 q = kind < 1.0 ? vec3(0.35, 1.0, 0.1) : kind < 2.0 ? vec3(0.75, 0.2, 1.0) : kind < 3.0 ? vec3(0.95, 0.95, 1.0) : kind < 4.0 ? vec3(1.0, 0.05, 0.16) : vec3(1.0, 0.72, 0.05); q *= 0.7 + 0.45 * step(3.5, sy); if (kind > 2.5 && kind < 4.0 && P.x - ci * 8.0 == 1.0 && row == 1) q = vec3(1.0); put(q, on * (0.65 + 0.35 * aa)); if (kind < 2.0 && on < 0.5 && row > 2 && row < 6 && col > 0 && col < 7) put(vec3(0.0, 0.0, 0.02), 1.0); }
        float t = floor(time * 7.0), fr = h2(vec2(P.x, P.y - t) * 1.13); put(mix(color, vec3(1.0), 0.4), step(0.975, fr) * step(ht, P.y) * smoothstep(1.9, 0.9, Y) * aa); }
      put(color, B * 0.95);
    #else
      // classic neon
      float flow = 0.9 + 0.1 * sin(vD * 0.7 - time * 18.0);
      a = (0.42 + 0.3 * vY + edge * 0.5 + base * 0.3) * flow;
      c = mix(color, vec3(1.0), edge * 0.65);
    #endif
    #if STYLE >= 28
      c = C; a = A;
    #endif
    #if SIDE > 0
      float tmL = clamp(dot(c, vec3(0.34, 0.46, 0.20)), 0.0, 1.0);          // how bright the pattern is here
    #endif
    #if SIDE == 0
      { float k = bright * GLASS * smoothstep(0.02, 0.14, a), o = clamp(a, 0.0, 1.0); a = o + k * (1.0 - o); c = mix(color * 0.2, c, o / max(a, 0.001)); }
    #endif
    #if SIDE == 1
      float tmE = smoothstep(0.93, 1.0, hY);
      c = mix(mix(color * 0.55, color * 1.05, smoothstep(0.02, 0.62, tmL)), vec3(0.62, 0.86, 1.0), smoothstep(0.62, 1.0, tmL) * 0.75);
      c = mix(c, vec3(0.70, 0.90, 1.0), tmE); a = max(a, 0.35) * 0.62 + tmE * 0.5;
    #elif SIDE == 2
      c = mix(mix(color * 0.34, color, smoothstep(0.02, 0.62, tmL)), vec3(1.0, 0.55, 0.48), smoothstep(0.62, 1.0, tmL) * 0.8);
      c = mix(c, vec3(1.0, 0.80, 0.76), edge); a = max(a, 0.80);
    #endif
      gl_FragColor = vec4(c, clamp(a * fade, 0.0, 1.0));
      #include <colorspace_fragment>
    }`;

  window.NRTrails = {
    IDS,
    ground(isBright) { bright.value = isBright ? 1 : 0; },      // the map tells what the trails stand on
    material(THREE, id, hex, side) {
      const style = Math.max(0, IDS.indexOf(id));
      const lift = side ? 0 : LIFT(style), m = new THREE.ShaderMaterial({
        defines: { STYLE: style, SIDE: side || 0, LIFT: lift.toFixed(3), GLASS: (GLASS[id] || 0).toFixed(2) },
        uniforms: { color: { value: new THREE.Color(hex) }, tail: { value: 0 }, head: { value: 0 }, time: { value: 0 }, bright },
        vertexShader: VS, fragmentShader: FS,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      m.userData.lift = lift; return m;      // so much higher than its geometry it is drawn: where there is no wall (a hole), the geometry has to be that much lower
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
      beat:      { rate: 9,  col: null,            grav: -0.8, up: [0.5, 1.6], spread: 0.7, life: [0.5, 0.9] },
      tide:      { rate: 18, col: [0.8, 0.96, 1],  grav: 9,    up: [2, 4.2],   spread: 1.8, life: [0.35, 0.7] },
      toxic:     { rate: 12, col: [0.7, 1, 0.2],   grav: 9,    up: [1, 3],     spread: 1.2, life: [0.4, 0.8] },
      dragon:    { rate: 11, col: [1, 0.8, 0.35],  grav: 0.3,  up: [0.3, 1.3], spread: 0.8, life: [0.6, 1.1] },
      soulfire:  { rate: 20, col: [0.45, 0.92, 1], grav: -2.2, up: [1, 2.6],   spread: 0.8, life: [0.7, 1.2] },
      hellfire:  { rate: 24, col: [1, 0.3, 0.05],  grav: -2.8, up: [1.5, 4],   spread: 1.3, life: [0.5, 1] },
      icespikes: { rate: 14, col: [0.75, 0.93, 1], grav: 3,    up: [0.8, 2.4], spread: 1.2, life: [0.4, 0.8] },
      storm:     { rate: 11, col: [1, 0.95, 0.6],  grav: 12,   up: [2, 5],     spread: 3.6, life: [0.25, 0.5] },
      ink:       { rate: 12, col: null,            grav: 10,   up: [1.2, 3.2], spread: 1.6, life: [0.35, 0.7] },
      blades:      { rate: 9,  col: [0.85, 0.93, 1], grav: 10,  up: [1.5, 4],   spread: 2.2, life: [0.25, 0.5] },
      chompers:    { rate: 8,  col: null,            grav: 6,   up: [1, 3],     spread: 1.4, life: [0.4, 0.8] },
      kraken:      { rate: 14, col: [0.45, 0.8, 1],  grav: 9,   up: [1.6, 4],   spread: 1.8, life: [0.35, 0.7] },
      clockwork:   { rate: 14, col: [1, 0.75, 0.3],  grav: 13,  up: [1.5, 4.5], spread: 3,   life: [0.25, 0.5] },
      butterflies: { rate: 12, col: null,            grav: -0.8, up: [0.3, 1.4], spread: 1.2, life: [0.9, 1.6] },
      skyline:     { rate: 7,  col: [1, 0.85, 0.5],  grav: -0.4, up: [0.3, 1],  spread: 0.6, life: [0.6, 1.1] },
      thorns:      { rate: 11, col: null,            grav: 1,   up: [0.6, 1.8], spread: 1.3, life: [0.9, 1.6] },
      bonedragon:  { rate: 18, col: null,            grav: -2.2, up: [1, 2.8],  spread: 0.9, life: [0.6, 1.1] },
      koi:         { rate: 18, col: [0.8, 0.95, 1],  grav: 9,   up: [2, 4.4],   spread: 1.8, life: [0.35, 0.7] },
      arcade:      { rate: 10, col: [1, 0.8, 0.15],  grav: 14,  up: [3, 5.5],   spread: 1.4, life: [0.4, 0.75] },
      phoenix:   { rate: 20, col: [1, 0.72, 0.2],  grav: -0.9, up: [0.6, 2.2], spread: 1.1, life: [0.8, 1.4] },
    },
  };
})();
