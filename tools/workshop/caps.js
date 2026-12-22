// =====================================================================
// Workshop, part 8: caps. One function per cap; all of them sit on the head of head.js (numbers in the head's own space:
// +x where he looks, +y up, +z right, metres), so they fit whoever wears them. The crown is painted unrolled:
// x 0 front .. +-151 the middle of the back, y 0 rim .. -100 top.
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, P = window.Paint, S = window.Sculpt, B = window.Body, H = window.Head, T = window.Tailor, L = window.Cloth, { clamp, mix } = K, { PI, abs, max, min, sqrt, cos, sin, pow, sign } = Math, D = PI / 180, U = 400;
  const { INK, blend, alpha, trace, shape, within, brush, bolt, disc, ring, dice, fade } = P, { wash, fold, sheen, seam, stitch, panel } = L;
  const head = B.only('head'), RIM = 48;                          // paper units per radian around the crown

  const start = (o = {}) => { const b = new K.Bike({ cloth: true }); b.file = { span: 2.2, glow: 1, width: 1024, height: 512, scale: 4.2, ...o }; return b; };
  const on = (b, m, look, o = {}) => T.put(b, m, look, head, { node: 'Cap', single: true, ...o });
  // the crown: c centre, r half length and width, y height of the rim in front / behind, top, p how boxy
  const dome = c => (u, v) => { const f = (u * 2 - 1) * PI, t = v * PI / 2, k = cos(f), p = mix(c.pBack ?? c.p, c.p, clamp(k * 0.5 + 0.5)), R = pow(max(0, cos(t)), 2 / p), h = pow(sin(t), 2 / p), y = mix(c.front, c.back, (1 - k) / 2), s = c.shape ? c.shape(f, v) : [0, 0, 0]; return [c.x + c.rx * R * k + (c.lean || 0) * h + s[0], y + (c.top - y) * h + s[1], c.rz * R * sin(f) + s[2]]; };
  const domePaper = (u, v) => [(u * 2 - 1) * PI * RIM, -v * 100];
  const crown = (b, c, name, nu = 30, nv = 9) => { on(b, T.weave(dome(c), domePaper, nu, nv, { c: [c.x, (c.front + c.top) / 2, 0] }), name); };
  // a peak: starts on the rim between +-wide degrees. o: len, slope (up per metre), bend (sides hang down), back: worn the wrong way round
  function peak(b, c, name, o) {
    const w = o.back ? -1 : 1, rim = f => { const p = dome(c)(o.back ? (f > 0 ? 0 : 1) + (f / PI) * 0.5 + (f > 0 ? 0 : 0) : 0.5 + f / (2 * PI), 0); return p; };
    const base = u => { const f = u * o.wide * D, k = cos(f); return [c.x + w * c.rx * 0.985 * k, mix(c.front, c.back, o.back ? (1 + k) / 2 : (1 - k) / 2), c.rz * 0.985 * sin(f)]; };
    const mid = (u, v) => { const q = u * 2 - 1, p = base(q), l = o.len * pow(max(0, 1 - pow(abs(q), o.round || 2.6)), 0.52) * v, z = p[2] * (1 + 0.16 * v * (l / o.len)); return [p[0] + w * l, p[1] + o.slope * l - o.bend * (z / 0.1) ** 2 * (l / o.len) - (o.dip || 0) * (l / o.len) ** 2 + (o.lift || 0), z]; };
    const top = T.weave((u, v) => { const p = mid(u, v); return [p[0], p[1] + 0.0036, p[2]]; }, (u, v) => { const p = mid(u, v); return [p[2] * U, v * o.len * U]; }, 16, 4), under = T.weave((u, v) => { const p = mid(u, v); return [p[0], p[1] - 0.0036, p[2]]; }, (u, v) => [mid(u, v)[2] * U, v * o.len * U], 16, 3);
    const up = m => { if (m.N[Math.floor(m.N.length / 2)][1] < 0) { for (const n of m.N) for (let i = 0; i < 3; i++) n[i] *= -1; m.T = m.T.map(t => [t[0], t[2], t[1]]); } return m; }, down = m => { up(m); for (const n of m.N) for (let i = 0; i < 3; i++) n[i] *= -1; m.T = m.T.map(t => [t[0], t[2], t[1]]); return m; };
    on(b, up(top), name); on(b, down(under), o.under || '#101217'); on(b, T.weave((u, v) => { const p = mid(u, 1); return [p[0] + w * 0.0015 * sin(v * PI), p[1] + 0.0036 - 0.0072 * v, p[2]]; }, () => [0, 0], 16, 2, { c: [c.x, c.front, 0] }), o.edge || o.under || '#101217');
  }
  const button = (b, c, col) => on(b, T.weave((u, v) => { const f = u * 2 * PI, t = v * PI / 2; return [c.x + (c.lean || 0) + 0.0125 * cos(t) * cos(f), c.top - 0.003 + 0.0085 * sin(t), 0.0125 * cos(t) * sin(f)]; }, () => [0, 0], 10, 3, { c: [c.x + (c.lean || 0), c.top - 0.01, 0] }), col);
  // six panels: seams, stitches, air holes, sweatband
  const panels = (g, o = {}) => { for (const x of [-151, -100.5, -50, 0, 50, 100.5, 151]) { if (x === 0 && o.plain) continue; seam(g, [[x, 6], [x, -104]], { w: 1.3, dark: o.dark, light: o.light, off: [0.9, 0] }); for (const d of [-2.6, 2.6]) stitch(g, [[x + d, 4], [x + d, -92]], o.stitch); } for (const x of [-125, -75, 75, 125]) { disc(g, x, -56, 2.5, o.dark || INK); ring(g, x, -56, 3.1, 1, o.light || alpha('#a6b4d0', 0.6)); } seam(g, [[-160, -3.4], [160, -3.4]], { w: 0.9, dark: o.dark, light: o.light }); };
  // the opening with the strap, showing his hair. x: middle of it on the paper
  const opening = (g, x, o = {}) => { for (const m of [x, x + 302, x - 302]) { const A = [[m - 31, -9], [m - 29, -26], [m - 19, -41, 's'], [m, -47, 's'], [m + 19, -41, 's'], [m + 29, -26], [m + 31, -9]]; shape(g, A, '#dfe5ef'); within(g, A, () => { for (let i = -5; i <= 5; i++) { brush(g, [[m + i * 5.6, -50], [m + i * 6.2, -28, 's'], [m + i * 5.2, -6]], [0.6, 3, 0.6], i % 2 ? '#aab5c9' : '#ffffff'); } shape(g, [[m - 34, -30], [m, -52, 's'], [m + 34, -30], [m + 34, -60], [m - 34, -60]], alpha('#4a546b', 0.35)); }); trace(g, A, false); g.lineWidth = 2.6; g.strokeStyle = o.ink || INK; g.stroke(); panel(g, [[m - 34, -12], [m + 34, -12], [m + 34, 0], [m - 34, 0]], o.strap || '#23262e', { deep: 3, high: 1.6, ink: 1.3 }); for (let i = -4; i <= 4; i++) disc(g, m + i * 6.4, -6, 1.5, o.ink || INK); } };

  // ---------------------------------------------------------------- BOLT: black flat-peak cap, golden lightning
  function boltCap(o) {
    const b = start(), c = { x: 0.002, rx: 0.139, rz: 0.1135, front: 0.158, back: 0.122, top: 0.29, p: 3.1, pBack: 2.35, lean: -0.004 }, dark = '#1d2027';
    b.sheet('crown', o.grid ? T.GRID() : g => { wash(g, [-160, -110, 160, 12], dark); sheen(g, [[-40, -88], [0, -94, 's'], [40, -88]], 12, 0.34); sheen(g, [[-46, -70], [-44, -40, 's'], [-46, -12]], 8, 0.2); sheen(g, [[64, -80], [84, -88, 's'], [110, -82]], 9, 0.26); sheen(g, [[-64, -80], [-84, -88, 's'], [-110, -82]], 9, 0.26); shape(g, [[-160, -14], [-60, -20, 's'], [0, -14, 's'], [60, -20, 's'], [160, -14], [160, 10], [-160, 10]], alpha('#0a0b0f', 0.55)); panels(g, { plain: true, stitch: alpha('#8e9ab4', 0.55) }); opening(g, 151);
      const Z = [[9, -79], [-13, -44], [-2.5, -45], [-12, -15], [15, -53], [3.6, -51.5], [17, -79]]; shape(g, Z.map(p => [p[0] * 1.17 + 0.3, (p[1] + 47) * 1.12 - 47]), '#7a4a00'); shape(g, Z, '#ffc21a'); within(g, Z, () => { shape(g, [[17, -82], [3, -50], [15, -53], [-14, -10], [20, -10], [30, -82]], '#ff9a00'); }); brush(g, [[10, -76], [-7, -48]], [0.6, 2, 0.6], '#fff3b8'); }, g => { const Z = [[9, -79], [-13, -44], [-2.5, -45], [-12, -15], [15, -53], [3.6, -51.5], [17, -79]]; shape(g, Z, '#ff0000'); });
    b.sheet('peak', o.grid ? T.GRID() : g => { wash(g, [-60, -10, 60, 70], dark); for (let i = 1; i < 6; i++) stitch(g, [[-60, i * 8.5 - 3], [0, i * 8.5 + 3, 's'], [60, i * 8.5 - 3]], alpha('#8e9ab4', 0.4)); sheen(g, [[-40, 14], [0, 24, 's'], [36, 12]], 9, 0.3); });
    crown(b, c, 'crown'); peak(b, c, 'peak', { len: 0.112, wide: 66, slope: -0.05, bend: 0.004, round: 3 }); button(b, c, dark); return b;
  }

  // ---------------------------------------------------------------- EMBER: flames, worn backwards
  const TONGUE = [[-1, -0.1], [-0.98, 0.24, 's'], [-0.5, 0.56, 's'], [0.42, 1], [0.14, 0.62, 's'], [0.42, 0.4, 's'], [0.98, 0.66], [0.94, 0.26, 's'], [1, -0.1]], FLAME = (x, y, h, w, k = 1) => TONGUE.map(p => [x + k * p[0] * w, y - p[1] * h, ...p.slice(2)]);
  function emberCap(o) {
    const b = start(), c = { x: 0, rx: 0.138, rz: 0.1125, front: 0.166, back: 0.112, top: 0.278, p: 2.3 };
    const row = (y0, x0, x1, n, h, w, seed) => { const r = dice(seed); return Array.from({ length: n }, (_, i) => [mix(x0, x1, (i + 0.5) / n) + r(-4, 4), y0, h * r(0.72, 1.12), w * r(0.9, 1.15), r() < 0.5 ? 1 : -1]); };
    const fire = (g, rows) => { for (const [list, rim, body] of rows) for (const [x, y, h, w, k] of list) { shape(g, FLAME(x, y, h, w, k), rim); shape(g, FLAME(x - k * w * 0.06, y + 3, h * 0.84, w * 0.72, k), body); } }, R1 = row(4, -152, 152, 10, 84, 15.5, 5), R2 = row(5, -152, 152, 13, 48, 11.5, 8);
    b.sheet('crown', o.grid ? T.GRID() : g => { g.fillStyle = fade(g, 0, 8, 0, -100, ['#c2260e', '#a01a0a', '#74100a']); g.fillRect(-170, -120, 340, 140); fire(g, [[R1, '#ffc22e', '#f4540c'], [R2, '#ffe27a', '#ff8f17']]); shape(g, [[-170, 12], [-170, -7], [170, -7], [170, 12]], '#ff8f17'); panels(g, { dark: '#5d0d08', light: alpha('#ffd98a', 0.7), stitch: alpha('#ffe2a0', 0.75) }); opening(g, 0, { strap: '#d6420e', ink: '#4a0a06' }); }, g => { for (const [x, y, h, w, k] of R1) if (abs(x) > 42) shape(g, FLAME(x, y, h, w, k), '#7a0000'); });
    b.sheet('peak', o.grid ? T.GRID() : g => { g.fillStyle = fade(g, 0, 0, 0, 52, ['#ff8a14', '#c2260e']); g.fillRect(-70, -10, 140, 90); fire(g, [[row(56, -50, 50, 5, 54, 13, 9), '#ffd34a', '#ff6a10']]); for (let i = 1; i < 5; i++) stitch(g, [[-60, i * 9 - 3], [0, i * 9 + 3, 's'], [60, i * 9 - 3]], alpha('#ffe2a0', 0.7)); });
    crown(b, c, 'crown'); peak(b, c, 'peak', { len: 0.1, wide: 62, slope: -0.42, bend: 0.024, back: true, under: '#7d1509', edge: '#a92410' }); button(b, c, '#ff8a14'); return b;
  }

  // ---------------------------------------------------------------- DRIFT: slouchy beanie, headphones with a light in your colour
  function driftCap(o) {
    const b = start(), c = { x: -0.004, rx: 0.14, rz: 0.1155, front: 0.196, back: 0.142, top: 0.3, p: 2.2, lean: -0.05, shape: (f, v) => { const k = sin(v * PI) * 0.0055; return [cos(f * 3 + 1) * k - v * v * 0.012, sin(f * 2 + v * 5) * k * 0.8, sin(f * 4 + v * 3) * k]; } }, wool = '#3c404a';
    b.sheet('crown', o.grid ? T.GRID() : g => { wash(g, [-160, -110, 160, 12], wool); const r = dice(31); for (let x = -160; x < 160; x += 3.1) brush(g, [[x, 6], [x + 0.6, -50, 's'], [x, -106]], [0.8, 1, 0.5], alpha('#23262d', 0.5)); for (let i = 0; i < 9; i++) { const x = r(-150, 150); fold(g, [[x, -92], [x + r(-16, 16), -60, 's'], [x + r(-26, 26), -24]], 3.4, { dark: '#22252c' }); } for (const x of [-90, -20, 60, 120]) sheen(g, [[x, -86], [x + 14, -56, 's'], [x + 6, -26]], 9, 0.24); shape(g, [[-160, -10], [160, -10], [160, 10], [-160, 10]], alpha('#15171c', 0.7)); });
    const LINE = [[-170, -9.5], [170, -9.5]];
    b.sheet('cuff', o.grid ? T.GRID() : g => { wash(g, [-160, -30, 160, 6], '#2c3039'); for (let x = -160; x < 160; x += 4.4) { brush(g, [[x, 4], [x, -26]], [2, 2.2, 2], '#1b1e25'); brush(g, [[x + 2.2, 3], [x + 2.2, -25]], [0.8, 1, 0.8], alpha('#8492ae', 0.5)); } trace(g, LINE, false); g.lineWidth = 7; g.strokeStyle = '#07080c'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#000'; g.stroke(); g.lineWidth = 0.9; g.strokeStyle = '#a0a0a0'; g.stroke(); }, g => { trace(g, LINE, false); g.shadowColor = '#fff'; g.shadowBlur = 16; g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); });
    crown(b, c, 'crown', 32, 9);
    const rim = f => { const k = cos(f), y = mix(c.front, c.back, (1 - k) / 2); return [k, y]; };
    on(b, T.weave((u, v) => { const f = (u * 2 - 1) * PI, [k, y] = rim(f), out = 0.004 + 0.0075 * sqrt(max(0, sin(v * PI))); return [c.x + (c.rx + out) * k, y - 0.047 + v * 0.058, (c.rz + out) * sin(f)]; }, (u, v) => [(u * 2 - 1) * PI * RIM, -v * 24], 32, 5, { c: [0, 0.17, 0] }), 'cuff');
    // headphones: band over the top, cups on the ears
    const path = u => { const a = (u * 2 - 1) * 1.28, k = min(1, abs(a)), t = k * PI / 2, e = 2 / 2.35; return [0.006 - 0.034 * cos(t) ** 0.8, mix(0.172, c.top + 0.0085, pow(max(0, cos(t)), e)) - max(0, abs(a) - 1) * 0.16, sign(a) * (c.rz + 0.0145) * pow(sin(t), e)]; };
    const band = (u, v) => { const p = path(u), q = path(min(1, u + 0.004)), r = path(max(0, u - 0.004)), t = S.unit(S.sub(q, r)), out = S.unit(S.cross([1, 0, 0], t)), d = (v * 2 - 1) * PI, w = 0.0165 * sign(cos(d)) * pow(abs(cos(d)), 0.55), h = 0.0062 * sin(d); return [p[0] + w, p[1] + out[1] * h, p[2] + out[2] * h]; };
    b.sheet('band', o.grid ? T.GRID() : g => { wash(g, [-90, -12, 90, 12], '#23272f'); for (const y of [-6.4, 6.4]) seam(g, [[-90, y], [90, y]], { w: 1, off: [0, 0.9] }); panel(g, [[-26, -4.6], [26, -4.6], [30, 0], [26, 4.6], [-26, 4.6], [-30, 0]], '#343a46', { deep: 2, high: 1.4, ink: 1.2 }); for (const x of [-64, 64]) panel(g, [[x - 9, -5], [x + 9, -5], [x + 9, 5], [x - 9, 5]], '#8b95a8', { deep: 2, high: 1.2, ink: 1.2 }); });
    on(b, T.weave(band, (u, v) => [(u * 2 - 1) * 88, cos((v * 2 - 1) * PI) * 6.6], 26, 8, { axis: v => [0, 0.2, 0], c: [0, 0.16, 0] }), 'band');
    b.sheet('cup', o.grid ? T.GRID() : g => { disc(g, 0, 0, 60, '#17191f'); disc(g, 0, 0, 22.5, '#3a3f4b'); disc(g, 1, 1.4, 21, '#20232b'); disc(g, 0, 0, 14, '#2b2f39'); brush(g, [[-15, -9], [-6, -16, 's'], [6, -17]], [0.5, 2.4, 0.5], '#8b97ad'); ring(g, 0, 0, 17.6, 4.6, '#000'); ring(g, 0, 0, 17.6, 0.9, '#a0a0a0'); brush(g, [[4, -8], [-4, 1], [1.4, 1], [-3, 9], [6, -1.6], [0.6, -1.6]], 2, '#aeb9cd'); }, g => { g.shadowColor = '#fff'; g.shadowBlur = 12; ring(g, 0, 0, 17.6, 3.4, '#fff'); });
    for (const w of [1, -1]) { const cx = 0.0, cy = 0.108, prof = [[0.034, 0.088], [0.044, 0.094], [0.0475, 0.104], [0.0475, 0.113], [0.0425, 0.12], [0.03, 0.1245], [0, 0.1255]]; on(b, T.weave((u, v) => { const f = u * 2 * PI, q = v * (prof.length - 1), i = min(prof.length - 2, Math.floor(q)), t = q - i, r = mix(prof[i][0], prof[i + 1][0], t), z = mix(prof[i][1], prof[i + 1][1], t); return [cx + r * cos(f), cy + r * 1.12 * sin(f), w * z]; }, (u, v) => { const f = u * 2 * PI, q = v * (prof.length - 1), i = min(prof.length - 2, Math.floor(q)), r = mix(prof[i][0], prof[i + 1][0], q - i) * 560; return [r * cos(f), -r * sin(f)]; }, 22, prof.length - 1, { c: [cx, cy, w * 0.09] }), 'cup'); }
    return b;
  }

  // ---------------------------------------------------------------- KITSUNE: white cap, fox mask pushed to the side
  function kitsuneCap(o) {
    const b = start({ height: 1024, scale: 4 }), c = { x: 0, rx: 0.138, rz: 0.1125, front: 0.162, back: 0.122, top: 0.28, p: 2.35 }, white = '#eceff5';
    const cord = g => { for (const [y, k] of [[-12, 1], [-22, 0]]) { brush(g, [[-160, y], [-60, y - 6 * k, 's'], [0, y - 13 * k, 's'], [60, y - 6 * k, 's'], [160, y]], [3.4, 3.4, 3.4], '#4d0912'); brush(g, [[-160, y - 0.5], [-60, y - 0.5 - 6 * k, 's'], [0, y - 0.5 - 13 * k, 's'], [60, y - 0.5 - 6 * k, 's'], [160, y - 0.5]], [2, 2, 2], '#b81f31'); } };
    b.sheet('crown', o.grid ? T.GRID() : g => { wash(g, [-160, -110, 160, 12], white); for (const x of [-120, -72, -25, 25, 72, 120]) shape(g, [[x - 20, 8], [x + 24, 8], [x + 20, -40, 's'], [x + 6, -96], [x + 8, -40, 's']], alpha('#b3bccd', 0.55)); panels(g, { dark: '#8a94a8', light: '#ffffff', stitch: alpha('#8a94a8', 0.8) }); opening(g, 151, { strap: '#d9dfea', ink: '#5a647a' }); cord(g); });
    b.sheet('peak', o.grid ? T.GRID() : g => { wash(g, [-60, -10, 60, 70], white); shape(g, [[-60, 34], [0, 48, 's'], [60, 34], [60, 80], [-60, 80]], alpha('#b3bccd', 0.6)); for (let i = 1; i < 5; i++) stitch(g, [[-60, i * 9 - 3], [0, i * 9 + 3, 's'], [60, i * 9 - 3]], alpha('#8a94a8', 0.8)); });
    crown(b, c, 'crown'); peak(b, c, 'peak', { len: 0.1, wide: 62, slope: -0.12, bend: 0.026, dip: 0.012, under: '#b3bccd', edge: '#d3d9e4' }); button(b, c, white);
    // the mask: in its own space (x out of its face, y up, z to its left), then hung on the right side of the head, the one the lobby shows
    const face = (() => { const bowl = S.egg([-0.05, 0.004, 0], [0.078, 0.112, 0.082]), snout = S.blend(0.02, S.cone([0.012, -0.03, 0], [0.047, -0.05, 0], 0.028, 0.0125), S.egg([0.05, -0.05, 0], [0.012, 0.01, 0.012])), cheek = H.two(S.egg([0.004, -0.02, 0.036], [0.022, 0.026, 0.026])), brow = H.two(S.egg([0.012, 0.03, 0.028], [0.018, 0.012, 0.024])), ear = H.two(S.blend(0.008, S.cone([-0.014, 0.085, 0.045], [-0.008, 0.158, 0.058], 0.024, 0.0068), S.egg([-0.012, 0.105, 0.048], [0.012, 0.03, 0.02])), 0.002); return S.inside(S.blend(0.02, bowl, snout, cheek, brow, ear), S.plane([-0.026, 0, 0], [-1, 0, 0]), 0.008); })();
    const O = [0.036, 0.19, 0.127], q = S.unit([0.42, 0.06, 1]), up0 = S.unit([-0.3, 1, -0.16]), up = S.unit(S.off(up0, q, -S.dot(up0, q))), sd = S.cross(q, up), k = 0.84, toMask = p => { const d = S.sub(H.into(p), O); return [S.dot(d, q) / k, S.dot(d, up) / k, S.dot(d, sd) / k]; }, mf = (x, y, z) => face(...toMask([x, y, z])) * k * H.SIZE;
    const m = S.carve(mf, { box: [S.sub(H.place(...O), [0.2, 0.2, 0.2]), S.add(H.place(...O), [0.2, 0.2, 0.2])], cell: 0.0052, err: 0.0005, edge: 0.045 }), at = p => { const v = toMask(p); return [v[2] * 620, -v[1] * 620]; };
    b.sheet('mask', o.grid ? T.GRID() : g => foxPaint(g)); on(b, T.dirs(T.flat(m, at), mf), 'mask'); return b;
  }
  // the fox: 620 = 1 metre, x to its left and right, y down
  function foxPaint(g) {
    wash(g, [-80, -110, 80, 90], '#f5f6fa'); const two = f => { f(g); g.save(); g.scale(-1, 1); f(g); g.restore(); }, red = '#c81e2c', deep = '#7e0c18';
    two(() => {
      shape(g, [[60, -60], [40, -10, 's'], [46, 30, 's'], [30, 62], [70, 70], [80, -60]], alpha('#b3bccd', 0.65)); shape(g, [[8, 12], [18, 30, 's'], [12, 46], [0, 50], [0, 10]], alpha('#b3bccd', 0.45));
      shape(g, [[27, -66], [35, -93], [41, -62], [34, -54, 's']], red); shape(g, [[31, -66], [35, -84], [38, -62]], deep);                                                   // ears
      shape(g, [[7, -12], [18, -28, 's'], [34, -33, 's'], [50, -40], [44, -22, 's'], [34, -10, 's'], [18, -5]], red); shape(g, [[11, -12], [22, -22, 's'], [38, -28], [32, -15, 's'], [20, -8]], '#14070a'); shape(g, [[15, -13], [24, -19, 's'], [32, -22], [26, -14, 's']], '#e8b41e');      // eyes
      for (const [p, w] of [[[[8, -40], [16, -52, 's'], [26, -58]], 4], [[[4, -46], [6, -62], [10, -74]], 3], [[[20, 14], [34, 10, 's'], [48, 2]], 3], [[[20, 21], [34, 21, 's'], [46, 16]], 3], [[[18, 28], [30, 31, 's'], [40, 30]], 2.6]]) brush(g, p, [0.4, w, 0.4], red);
      brush(g, [[0, 43], [9, 45, 's'], [17, 39]], [1.6, 1.8, 0.4], deep);
    });
    shape(g, [[-6.5, 25], [6.5, 25], [3, 33, 's'], [0, 35], [-3, 33, 's']], '#15161c'); disc(g, -1.6, 27.6, 1.2, '#8d97ab'); brush(g, [[0, 34], [0, 43]], [1.6, 1.4, 1.6], deep); shape(g, [[-3.4, -30], [0, -48], [3.4, -30], [0, -20]], red);
  }

  // ---------------------------------------------------------------- RONIN: straw hat, red cord with tassels
  function roninCap(o) {
    const b = start({ width: 1024, height: 512, scale: 4 }), top = 0.35, low = 0.186, R = 0.272, at = (r, f, y = 0) => [-0.006 + r * cos(f), y + mix(top, low, r / R) - 0.012 * sin(r / R * PI) - 0.026 * (r / R) * cos(f), r * sin(f)];
    b.sheet('straw', o.grid ? T.GRID() : g => {
      wash(g, [-140, -140, 140, 140], '#26272c'); disc(g, 0, 0, 118, '#4b4c52'); const r = dice(12);
      for (let k = 0; k < 420; k++) { const a = r(0, 2 * PI), q = r(6, 112), l = r(5, 22); brush(g, [[cos(a) * q, sin(a) * q], [cos(a + 0.004) * (q + l), sin(a + 0.004) * (q + l)]], [0.5, r(1, 2.6), 0.4], alpha(['#2c2d32', '#6d6e76', '#3a3b41', '#8a8b94'][k % 4], 0.75)); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; brush(g, [[cos(a) * 5, sin(a) * 5], [cos(a) * 117, sin(a) * 117]], [0.8, 2, 2.6], '#25262b'); } for (let q = 14; q < 117; q += 8.5) { ring(g, 0, 0, q, 1.5, alpha('#1d1e22', 0.85)); ring(g, 0, 0, q + 1.4, 0.7, alpha('#a4a6b0', 0.45)); } ring(g, 0, 0, 114, 6, '#1f2025'); ring(g, 0, 0, 112, 1, '#8a8b94');
      for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI; brush(g, [[cos(a) * 110.6, sin(a) * 110.6], [cos(a + 0.05) * 118, sin(a + 0.05) * 118]], [1, 1.8, 1], '#6d6e76'); } disc(g, 0, 0, 7, '#1f2025');
    });
    const E = 0.62, edge = v => (v < E ? [v / E * R, 0] : v < 0.8 ? [R - 0.007 * (1 - cos((v - E) / (0.8 - E) * PI)) * 0.5 + 0.003 * sin((v - E) / (0.8 - E) * PI), -0.0065 * (1 - cos((v - E) / (0.8 - E) * PI))] : [mix(R - 0.007, 0.07, (v - 0.8) / 0.2), -0.013]);      // top, rounded rim, underside
    on(b, T.weave((u, v) => { const [r, y] = edge(v); return at(r, u * 2 * PI, y); }, (u, v) => { const f = u * 2 * PI, r = v < E ? v / E * 117 : min(132, 117 + (v - E) * 60); return [r * cos(f), r * sin(f)]; }, 34, 13, { c: [0, 0.2, 0] }), 'straw');
    on(b, T.weave((u, v) => { const f = u * 2 * PI, t = v * PI / 2; return [0.002 + 0.02 * cos(t) * cos(f), top - 0.012 + 0.018 * sin(t), 0.02 * cos(t) * sin(f)]; }, () => [0, 0], 10, 3, { c: [0, top - 0.03, 0] }), '#25262b');
    // cord: down in front of the ears, knotted under the chin; tassels behind
    const rope = (pts, r, col, n = 5) => { const m = K.tube(pts.map(p => [p[0] * U, -p[1] * U, p[2]]), r, { n, sub: 4, smooth: true }), V = m.V.map(p => H.place(p[0], p[1], p[2])), N = V.map(() => [0, 0, 0]); for (const t of m.T) { const g = S.cross(S.sub(V[t[1]], V[t[0]]), S.sub(V[t[2]], V[t[0]])); for (const i of t) N[i] = S.add(N[i], g); } on(b, { V: V.map(p => [...p, 0, 0]), T: m.T, N: N.map(S.unit) }, col, { fine: true }); };
    for (const w of [1, -1]) { rope([[0.05, 0.225, 0.104 * w], [0.056, 0.13, 0.1 * w], [0.068, 0.066, 0.076 * w], [0.093, 0.018, 0.031 * w], [0.103, 0.0, 0]], 0.0042, '#b3202f'); rope([[-0.11, 0.2, 0.05 * w], [-0.126, 0.11, 0.026 * w], [-0.134, 0.06, 0]], 0.0042, '#b3202f'); rope([[-0.134, 0.064, 0], [-0.142, 0.01, 0.012 * w], [-0.142, -0.05, 0.016 * w]], [0.004, 0.0045, 0.0085], '#a01a28'); }
    rope([[0.103, 0.006, 0], [0.104, -0.012, 0], [0.103, -0.05, 0.004]], [0.0085, 0.006, 0.0075], '#a01a28'); on(b, T.weave((u, v) => { const f = u * 2 * PI, t = (v - 0.5) * PI; return [-0.134 + 0.011 * cos(t) * cos(f), 0.06 + 0.011 * sin(t), 0.011 * cos(t) * sin(f)]; }, () => [0, 0], 8, 5, { c: [-0.134, 0.06, 0] }), '#c62a3a');
    return b;
  }

  window.Caps = { bolt: (o = {}) => boltCap(o), ember: (o = {}) => emberCap(o), drift: (o = {}) => driftCap(o), kitsune: (o = {}) => kitsuneCap(o), ronin: (o = {}) => roninCap(o) };
})();
