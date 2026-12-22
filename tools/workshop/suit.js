// =====================================================================
// Workshop, part 7: the paint on Kai's racing suit, boots, gloves and helmet. Black leather, white blades down the sides,
// steel armour, and lines that shine in the player's colour. Drawn on the flat pieces from body.js (400 = 1 metre):
//   trunk    x 0 spine .. 200 breastbone          y 0 neck .. 190 waist .. 290 seat
//   sleeve   x - behind, 0 outside, + in front    y 0 shoulder .. 138 elbow .. 220 cuff
//   leg      x - behind, 0 outside, + in front    y 0 hip .. 178 knee .. 240 boot
//   boot     x -37 back, 0 outside, 37 front      y 0 top .. 111 ankle .. 190 toe
//   glove    x across the hand                    y -45 cuff .. 13 back of the hand .. 60 fingers
//   helmet   seen from its right side; the round edge is the line over the middle
// `...You` is the same sheet for the glow: white there shines in the player's colour.
// =====================================================================
(function () {
  'use strict';
  const P = window.Paint, { INK, blend, alpha, trace, shape, within, crescent, cel, fade, brush, disc, ring, gloss, dice } = P, { PI, cos, sin } = Math;
  const C = { black: '#20242d', deep: '#12141a', soft: '#2b303b', high: '#4a5264', white: '#eceff5', grey: '#b3bccc', pleat: '#8d97aa', steel: '#8b95a6', iron: '#525a69', dark: '#2b303a' };

  const wash = (g, box, c) => { g.fillStyle = c; g.fillRect(box[0] - 30, box[1] - 30, box[2] - box[0] + 60, box[3] - box[1] + 60); };
  // a crease in the leather: a pen stroke with light caught beside it
  const fold = (g, pts, w = 3, o = {}) => { const [dx, dy] = o.off || [0, -w * 0.75]; brush(g, pts.map(p => [p[0] + dx, p[1] + dy, p[2]]), [0.2, w * 0.7, 0.2], o.light || alpha('#8fa0c2', 0.34)); brush(g, pts, [0.2, w, 0.2], o.dark || C.deep); };
  // light lying on the leather
  const sheen = (g, pts, w, a = 0.3, c = '#8ea1c6') => brush(g, pts, [0.3, w, 0.3], alpha(c, a));
  const seam = (g, pts, o = {}) => { trace(g, pts, false); g.strokeStyle = o.dark || '#0c0e13'; g.lineWidth = o.w || 1.8; g.stroke(); g.save(); g.translate(...(o.off || [1.3, 1])); trace(g, pts, false); g.strokeStyle = o.light || alpha('#a6b4d0', 0.35); g.lineWidth = 0.7; g.stroke(); g.restore(); };
  const stitch = (g, pts, c = alpha('#c3cde0', 0.5)) => { g.save(); trace(g, pts, false); g.setLineDash([2.6, 2.2]); g.strokeStyle = c; g.lineWidth = 0.8; g.stroke(); g.restore(); };
  // elastic leather: ribs from side to side. lines(t) -> points, t 0..1
  const ribs = (g, pts, n, line, base = '#191c23') => { shape(g, pts, base); within(g, pts, () => { for (let i = 0; i <= n; i++) { const l = line(i / n); brush(g, l, [1.6, 2.4, 1.6], '#0b0d12'); brush(g, l.map(p => [p[0], p[1] + 2.3, p[2]]), [0.6, 1.1, 0.6], alpha('#8c9cbb', 0.4)); } }); seam(g, pts.concat([pts[0]])); };
  const panel = (g, pts, base, o = {}) => cel(g, pts, { base, bleed: 'rgba(0,0,0,0)', deep: 5, high: 2.4, ink: 1.5, ...o });
  // steel armour with a raised middle
  function armour(g, pts, o = {}) {
    let x = 0, y = 0; for (const p of pts) { x += p[0] / pts.length; y += p[1] / pts.length; } const small = k => pts.map(p => [x + (p[0] - x) * k, y + (p[1] - y) * k, p[2]]), b = o.base || C.steel;
    shape(g, pts.map(p => [x + (p[0] - x) * 1.09, y + (p[1] - y) * 1.09 + 1.5, p[2]]), alpha('#05060a', 0.75));
    panel(g, pts, blend(b, '#1b1f28', 0.42), { deep: 6, high: 2.6, light: blend(b, '#ffffff', 0.25), ink: 1.8 });
    panel(g, small(0.74), b, { deep: 7, high: 3, shade: blend(b, '#20263a', 0.5), light: '#eef3fb', ink: 0.9, edge: '#1b1f28', over: () => { gloss(g, x + 5, y - 26, 56, { w: 4.5, a: 0.4 }); } });
    for (const p of small(0.88)) { if (o.pins === false) break; disc(g, p[0], p[1], 1.35, '#0d0f14'); disc(g, p[0] - 0.35, p[1] - 0.4, 0.6, '#dfe6f2'); }
  }
  // glowing lines: [[points], width]. `lit` cuts their bed into the art (black, with a white-hot middle), `glow` draws them in the glow picture
  const lit = (g, L) => { for (const [p, w] of L) { g.save(); g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const [k, c] of [[w + 3.4, '#07080c'], [w, '#000000'], [w * (w > 5 ? 0.3 : 0.2), w > 5 ? '#e0e0e0' : '#9a9a9a']]) { trace(g, p, false); g.lineWidth = k; g.strokeStyle = c; g.stroke(); } g.restore(); } };
  const glow = L => g => { g.save(); g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const [p, w] of L) { trace(g, p, false); g.shadowColor = 'rgba(255,255,255,0.75)'; g.shadowBlur = 11 * g.getTransform().a; g.lineWidth = w; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.stroke(); } g.restore(); };
  // fine leather grain, so that big areas are not dead flat
  const grain = (g, box, seed, n = 260) => { const r = dice(seed); for (let i = 0; i < n; i++) { const x = r(box[0], box[2]), y = r(box[1], box[3]); brush(g, [[x, y], [x + r(-5, 5), y + r(2, 7)]], [0.1, 0.9, 0.1], r() < 0.5 ? alpha('#0a0c11', 0.35) : alpha('#7484a4', 0.14)); } };

  // ---------------------------------------------------------------- trunk
  const TRUNK = [[[[29, 6], [24, 38], [38, 62], [38, 86], [51, 106], [51, 134], [66, 172]], 4.6], [[[65, 86], [79, 112], [79, 150]], 7], [[[0, 4], [0, 68]], 11], [[[0, 181], [38, 183]], 4], [[[146, 104], [164, 97], [184, 101], [204, 114]], 3.4]];
  function trunk(g, box) {
    wash(g, box, C.black); grain(g, box, 11, 420);
    // the back: elastic panel, blades, hump
    sheen(g, [[14, 96], [20, 128, 's'], [15, 168]], 7, 0.16);
    ribs(g, [[-6, 92], [16, 88], [32, 108], [34, 140], [28, 176], [-6, 178]], 11, t => [[-4, 92 + 84 * t], [18, 90 + 85 * t, 's'], [40, 96 + 80 * t]]);
    // white blade: from the shoulder down the flank, round to the chest
    const W = [[31, 4], [58, -4], [90, -16], [104, 10], [96, 60], [92, 84], [128, 86], [142, 74], [154, 58], [176, 60], [206, 72], [206, 104], [184, 92], [164, 88], [150, 96], [156, 128], [146, 160], [122, 180], [94, 182], [69, 173], [54, 134], [54, 104], [41, 84], [41, 61], [27, 37]];
    panel(g, W, C.white, { shade: C.grey, deep: 6, high: 0, ink: 1.8, art: () => {
      shape(g, [[60, 176], [92, 150, 's'], [124, 146, 's'], [160, 118], [160, 190], [60, 190]], alpha(C.grey, 0.75)); shape(g, [[44, 40], [60, 60, 's'], [92, 72], [92, 96], [70, 84, 's'], [44, 60]], alpha(C.grey, 0.6));
      for (const [p, w] of [[[[92, 92], [98, 122, 's'], [92, 152]], 2.6], [[[108, 96], [118, 124, 's'], [112, 158]], 3], [[[128, 94], [138, 118, 's'], [134, 146]], 2.4], [[[60, 146], [80, 158, 's'], [104, 160]], 2.4], [[[84, 100], [106, 108, 's'], [140, 98]], 2.2], [[[46, 22], [60, 34, 's'], [82, 38]], 2.4], [[[170, 68], [182, 78, 's'], [202, 86]], 2]]) fold(g, p, w, { dark: C.pleat, light: alpha('#ffffff', 0.9) });
    } });
    stitch(g, [[45, 86], [58, 105], [58, 133], [72, 168], [96, 177], [121, 175], [142, 157], [151, 128], [146, 97]], alpha('#7d889c', 0.8));
    // dark insets in the blade
    panel(g, [[56, 82], [70, 76], [88, 110], [88, 156], [78, 164], [70, 144], [70, 114]], C.black, { deep: 3, ink: 1.4 }); panel(g, [[118, 158], [134, 118], [143, 124], [134, 164], [122, 172]], C.black, { deep: 3, ink: 1.4 }); sheen(g, [[127, 152], [136, 128]], 2.6, 0.5);
    // hump: a hard shell between the shoulder blades
    panel(g, [[-8, -8], [13, -4], [20, 24, 's'], [19, 52], [9, 80], [-8, 88]], '#343a47', { deep: 6, high: 0, ink: 2, light: '#8793a9', over: () => { sheen(g, [[13, 6], [15, 32, 's'], [9, 66]], 4.6, 0.75, '#aebad0'); } });
    fold(g, [[24, 52], [34, 74], [36, 92]], 2.2); fold(g, [[10, 88], [22, 92], [30, 104]], 2);
    // front: zip, collar, belly
    for (const y of [122, 140, 158, 176]) fold(g, [[160, y - 4], [180, y + 2, 's'], [198, y]], 2.4); sheen(g, [[172, 116], [180, 150, 's'], [172, 184]], 7, 0.2);
    fold(g, [[146, 40], [164, 34, 's'], [186, 42]], 2.6); fold(g, [[150, 20], [168, 14, 's'], [190, 20]], 2.4); sheen(g, [[150, 30], [172, 24], [192, 32]], 5, 0.26);
    seam(g, [[196.5, -40], [196.5, 220]], { w: 2.6 }); for (let y = -36; y < 215; y += 3.4) { g.fillStyle = '#aab4c6'; g.fillRect(197.6, y, 2.6, 1.6); }
    seam(g, [[-6, -10], [60, -14], [100, -20], [150, -14], [206, -12]], { w: 2 });
    // waist and seat
    panel(g, [[-8, 187], [34, 188], [44, 200], [38, 216], [-8, 220]], C.soft, { deep: 4, ink: 1.5 }); for (const y of [197, 207]) seam(g, [[-6, y + 1], [38, y]]);
    seam(g, [[44, 200], [90, 196], [150, 200], [206, 204]]); stitch(g, [[44, 204], [90, 200], [150, 204], [206, 208]]);
    fold(g, [[24, 226], [50, 236, 's'], [76, 230]], 3); fold(g, [[0, 236], [20, 256, 's'], [48, 268]], 3.4); fold(g, [[60, 206], [84, 216, 's'], [112, 210]], 2.8); fold(g, [[150, 188], [160, 200], [172, 206]], 2.6); sheen(g, [[30, 226], [52, 246, 's'], [60, 270]], 11, 0.22); sheen(g, [[88, 192], [104, 206], [118, 210]], 5, 0.26);
    lit(g, TRUNK);
  }

  // ---------------------------------------------------------------- sleeve
  const SLEEVE = [[[[-38, 38], [-17, 57], [-17, 88], [-2, 101]], 5], [[[27, 42], [14, 58], [14, 84]], 3.6], [[[-22, 178], [-12, 190], [-12, 216]], 3.2]];
  function sleeve(g, box) {
    wash(g, box, C.black); grain(g, box, 23, 340);
    // light along the outside, folds from the armpit and around the elbow
    sheen(g, [[4, 38], [7, 74, 's'], [3, 108]], 10, 0.2); sheen(g, [[2, 168], [6, 196, 's'], [2, 226]], 9, 0.22);
    for (const [p, w] of [[[[70, 12], [48, 32, 's'], [30, 42]], 3], [[[-72, 24], [-50, 40, 's'], [-34, 56]], 3], [[[74, 34], [52, 56, 's'], [28, 66]], 2.8], [[[-76, 52], [-54, 66, 's'], [-28, 74]], 2.8], [[[66, 74], [44, 88, 's'], [22, 92]], 2.6], [[[-70, 82], [-50, 92, 's'], [-28, 96]], 2.6], [[[40, 100], [34, 112], [22, 118]], 2.4], [[[60, 176], [44, 184, 's'], [22, 184]], 2.4], [[[-62, 178], [-46, 188, 's'], [-30, 190]], 2.4], [[[54, 200], [38, 206], [18, 206]], 2.2]]) fold(g, p, w);
    // elastic at the inside of the elbow
    ribs(g, [[46, 104], [92, 98], [92, 178], [48, 166], [40, 136]], 9, t => [[38, 108 + 58 * t], [66, 104 + 68 * t, 's'], [94, 100 + 76 * t]]); ribs(g, [[-46, 104], [-92, 98], [-92, 178], [-48, 166], [-40, 136]], 9, t => [[-94, 100 + 76 * t], [-66, 104 + 68 * t, 's'], [-38, 108 + 58 * t]]);
    // forearm guard
    panel(g, [[-24, 172], [-6, 178], [16, 172], [22, 200], [16, 236], [-14, 236], [-26, 202]], C.soft, { deep: 5, ink: 1.5 }); panel(g, [[-5, 184], [10, 180], [13, 202], [9, 226], [-4, 226]], C.iron, { deep: 4, high: 3, light: '#c9d2e2', ink: 1.2 });
    seam(g, [[-36, 96], [-20, 106], [22, 102], [40, 92]]); stitch(g, [[-36, 100], [-20, 110], [22, 106], [40, 96]]);
    armour(g, [[-29, -8, 5], [-13, -26, 5], [14, -28, 5], [31, -10, 5], [30, 14, 5], [12, 35, 6], [-11, 34, 6], [-28, 14, 5]]);
    armour(g, [[-27, 124, 5], [-12, 108, 6], [11, 110, 6], [23, 130, 5], [17, 158, 5], [-2, 172, 6], [-20, 158, 5]], { base: '#7f899b' });
    lit(g, SLEEVE);
  }

  // ---------------------------------------------------------------- leg
  const LEG = [[[[-44, -24], [-38, 16], [-13, 46], [3, 134]], 5], [[[-16, -34], [-10, 10], [12, 36], [25, 116]], 3.4]];
  function leg(g, box) {
    wash(g, box, C.black); grain(g, box, 37, 420);
    shape(g, [[-62, 250], [-100, 250], [-100, -40], [-74, 0], [-70, 80], [-60, 150]], alpha('#0f1117', 0.6)); shape(g, [[78, -20], [110, -20], [110, 250], [86, 250], [80, 150], [72, 60]], alpha('#0f1117', 0.6));       // the inside of the thigh: suede
    panel(g, [[-44, -30], [-14, -40], [-8, 8], [14, 35], [27, 118], [4, 138], [-15, 47], [-40, 16]], C.soft, { deep: 6, ink: 1.4, over: () => sheen(g, [[-2, 48], [10, 84, 's'], [14, 120]], 7, 0.36) });
    sheen(g, [[48, 24], [56, 70, 's'], [50, 124]], 15, 0.17); sheen(g, [[-36, 60], [-30, 100, 's'], [-34, 140]], 8, 0.14);
    for (const [p, w] of [[[[96, -4], [70, 8, 's'], [40, 6]], 3.4], [[[96, 22], [72, 34, 's'], [46, 28]], 3], [[[92, 50], [74, 56, 's'], [54, 50]], 2.6], [[[-70, 8], [-54, 22, 's'], [-46, 40]], 3], [[[-88, 120], [-66, 134, 's'], [-40, 132]], 3], [[[-90, 144], [-64, 152, 's'], [-34, 150]], 3.2], [[[-90, 200], [-66, 192, 's'], [-36, 196]], 3], [[[-84, 222], [-60, 214, 's'], [-34, 216]], 2.6], [[[90, 128], [76, 134], [62, 128]], 2.4]]) fold(g, p, w);
    ribs(g, [[-96, 160], [-56, 156], [-36, 172], [-56, 190], [-96, 188]], 5, t => [[-98, 160 + 28 * t], [-64, 157 + 32 * t, 's'], [-34, 166 + 12 * t]]);
    ribs(g, [[30, 122], [54, 112], [80, 122], [78, 138], [52, 130], [32, 138]], 4, t => [[28, 124 + 16 * t], [54, 114 + 17 * t, 's'], [84, 122 + 17 * t]]);
    seam(g, [[-44, 236], [-30, 160], [-18, 60], [-42, 18]]); seam(g, [[30, 238], [34, 218], [58, 226], [80, 216], [88, 238]]);
    lit(g, LEG);
  }

  // knee cup, seen from straight ahead: x across (+ to the outside), y down the shin
  const CUP = [[-19, -30, 8], [2, -38, 10], [22, -29, 8], [30, -6, 8], [25, 22, 8], [15, 46, 8], [-8, 50, 8], [-22, 24, 8], [-26, -4, 8]], KNEE = [[[[-13, 36], [2, 42], [14, 33]], 2.6]];
  function knee(g, box) {
    wash(g, box, '#2a2f3a'); panel(g, CUP.map(p => [p[0] * 0.93, p[1] * 0.94, p[2]]), C.iron, { deep: 6, high: 3, light: '#a9b4c8', ink: 1.4 });
    panel(g, [[-14, -24, 6], [2, -31, 7], [17, -23, 6], [22, -5, 6], [16, 10, 6], [1, 16, 7], [-14, 9, 6], [-19, -6, 6]], C.steel, { deep: 8, high: 4, shade: '#5a6478', light: '#f0f4fb', ink: 1.3, over: () => gloss(g, 6, -36, 60, { w: 6, a: 0.45 }) });
    panel(g, [[-15, 18], [1, 24], [17, 18], [13, 31], [1, 38], [-11, 32]], '#6d778a', { deep: 4, high: 2.4, light: '#d5deec', ink: 1.2 });
    for (const p of [[-18, -18], [23, -17], [-19, 14], [21, 14]]) { disc(g, p[0], p[1], 1.7, '#0d0f14'); disc(g, p[0] - 0.4, p[1] - 0.5, 0.75, '#dfe6f2'); } lit(g, KNEE);
  }

  // ---------------------------------------------------------------- boot
  const BOOT = [[[[-17, 6], [-17, 58], [-4, 78]], 4], [[[20, 176], [34, 182], [50, 176]], 2.8]];
  function boot(g, box) {
    wash(g, box, '#1c1f27'); grain(g, box, 51, 200); sheen(g, [[2, 12], [4, 50, 's'], [0, 84]], 6, 0.24); sheen(g, [[8, 128], [14, 152, 's'], [16, 176]], 8, 0.26);
    for (const y of [94, 101, 108, 115, 122]) { fold(g, [[14, y - 2], [38, y + 2, 's'], [64, y - 2]], 2.2); } for (const y of [90, 98, 106]) fold(g, [[-56, y], [-40, y + 4, 's'], [-24, y]], 2);
    armour(g, [[13, 12, 5], [37, 3, 6], [62, 12, 5], [66, 56, 6], [52, 80, 6], [37, 88, 6], [23, 80, 6], [10, 56, 6]], { base: '#788294' });
    armour(g, [[-58, 104, 6], [-38, 96, 6], [-22, 106, 6], [-20, 128, 6], [-38, 140, 6], [-58, 130, 6]], { base: '#5b6474', pins: false });
    // sole, straps, ankle joint
    shape(g, [[-100, 142], [-60, 140], [-30, 134], [-24, 150], [-22, 216], [-100, 216]], '#0c0e12'); for (let y = 146; y < 214; y += 7) shape(g, [[-29, y], [-22, y + 1], [-22, y + 4], [-29, y + 4.4]], '#2f3541'); seam(g, [[-20, 128], [-20, 214]], { light: alpha('#c4cede', 0.6) });
    for (const [y, x] of [[72, -28], [140, -14]]) { panel(g, [[x, y], [72, y - 4], [72, y + 7], [x, y + 11]], C.soft, { deep: 3, ink: 1.4 }); panel(g, [[x + 8, y - 2], [x + 24, y - 3], [x + 24, y + 12], [x + 8, y + 13]], C.steel, { deep: 4, high: 2, ink: 1.3 }); }
    disc(g, -6, 111, 14, '#07080c'); disc(g, -6, 111, 12.2, C.iron); crescent(g, Array.from({ length: 20 }, (_, i) => [-6 + 12 * cos(i * PI / 10), 111 + 12 * sin(i * PI / 10), 's']), -1, -4, '#2a2f39'); disc(g, -6, 111, 6.4, '#1a1d24'); ring(g, -6, 111, 8.4, 1.2, '#c4cede');
    lit(g, BOOT);
  }

  // ---------------------------------------------------------------- glove
  const GLOVE = [[[[-60, -37], [60, -37]], 2.8]];
  function glove(g, box) {
    wash(g, box, '#1d2028'); shape(g, [[-60, -60], [60, -60], [60, -16], [-60, -16]], C.soft); seam(g, [[-60, -18], [60, -18]]); fold(g, [[-24, -26], [0, -23, 's'], [24, -27]], 2);
    panel(g, [[-22, -14], [22, -14], [20, 2], [-20, 2]], '#14161c', { deep: 3, ink: 1.4 }); panel(g, [[-6, -14], [8, -14], [8, 2], [-6, 2]], C.steel, { deep: 4, ink: 1.2 });
    armour(g, [[-19, 8, 4], [18, 8, 4], [21, 24, 4], [12, 32, 4], [-14, 32, 4], [-21, 24, 4]], { base: '#7f899b', pins: false });
    for (const x of [-9.6, -0.2, 9]) { trace(g, [[x, 30], [x, 72]], false); g.strokeStyle = '#07080c'; g.lineWidth = 2; g.stroke(); } for (const x of [-14.4, -4.8, 4.6, 13.8]) { panel(g, [[x - 3, 37], [x + 3, 37], [x + 2.6, 47], [x - 2.6, 47]], C.iron, { deep: 2.4, high: 1.6, light: '#c9d2e2', ink: 1 }); fold(g, [[x - 4, 53], [x, 54.4], [x + 4, 53]], 1.6); }
    lit(g, GLOVE);
  }

  // ---------------------------------------------------------------- helmet
  const arc = (a, b, r) => Array.from({ length: 25 }, (_, i) => { const t = (a + (b - a) * i / 24) * PI / 180; return [cos(t) * r, sin(t) * r]; }), EYE = [[121, -52], [100, -47], [86, -44], [72, -42], [59, -40], [45, -37], [31, -33], [17, -30], [3, -27], [6, -9], [14, 6], [33, 14], [48, 17], [62, 21], [77, 23], [91, 25], [106, 27], [122, 31]];
  const HELMET = [[arc(-37, -166, 124.4), 20], [[[116, -66], [84, -62], [40, -50], [4, -46], [-34, -60], [-78, -56], [-104, -46]], 3.4], [[[-2, 12], [-18, -4], [-58, -10], [-96, -26], [-110, -38]], 3.4], [[[112, 47], [82, 40], [44, 32], [18, 26], [-2, 40], [-24, 58]], 3], [[[-60, 78], [-78, 48], [-112, 22]], 4]];
  function helmet(g, box) {
    wash(g, box, '#1b1e26');
    // shell: big calm shapes with hard-edged light
    shape(g, [[-130, -130], [130, -130], [130, -70], [84, -66], [40, -54], [4, -50], [-36, -64], [-78, -60], [-130, -50]], '#262b36'); shape(g, [[96, -84], [60, -92, 's'], [20, -96], [-16, -90], [14, -76, 's'], [52, -70], [90, -70]], '#5d6a82'); shape(g, [[92, -80], [62, -87, 's'], [28, -90], [54, -80, 's'], [90, -75]], '#d5deee');
    shape(g, [[0, 14], [-20, 0], [-58, -5], [-98, -20], [-130, -40], [-130, 40], [-78, 44], [-56, 80], [-24, 62]], '#232833'); sheen(g, [[-30, 6], [-58, 8, 's'], [-92, 0]], 8, 0.3); sheen(g, [[-34, -36], [-58, -34, 's'], [-88, -38]], 7, 0.36);
    // white blade along the jaw, as on the suit
    panel(g, [[120, 52], [84, 45], [46, 38], [21, 32], [4, 44], [-14, 60], [10, 66], [44, 60], [84, 62], [120, 70]], C.white, { shade: C.grey, deep: 7, high: 0, ink: 1.6 });
    vent(g, [[96, 50], [116, 54], [114, 66], [98, 62]]); vent(g, [[60, 46], [84, 50], [82, 57], [62, 54]]); vent(g, [[70, -84], [92, -78], [88, -72], [66, -76]]); vent(g, [[-52, -72], [-24, -68], [-30, -62], [-54, -64]]);
    // rim of the visor, its hinge
    trace(g, EYE, false); g.strokeStyle = '#06070a'; g.lineWidth = 9; g.stroke(); trace(g, EYE.map(p => [p[0] - 1, p[1] + (p[1] < -8 ? -3.4 : 3.4)]), false); g.strokeStyle = alpha('#93a3c0', 0.75); g.lineWidth = 1.1; g.stroke();
    disc(g, -7, -20, 10, '#06070a'); disc(g, -7, -20, 8.2, C.steel); disc(g, -7, -19, 5.4, C.iron); ring(g, -7, -20, 7, 1, '#e4eaf4'); seam(g, [[-40, 76], [-26, 40], [-24, 8]]);
    lit(g, HELMET);
  }
  // ---------------------------------------------------------------- face, hair, glasses (seen when he wears a cap)
  //   face: x 0 the middle, 126 ear; y -18 chin, -45 mouth, -76 nose, -110 eyes        hair: x 0 front, 69 ear, 138 back; y up
  const SKIN = '#f0c3a0', TAN = '#c98f72';
  function face(g, box) {
    wash(g, box, SKIN);
    shape(g, [[150, -230], [150, 80], [-10, 80], [-10, -11], [24, -12.5], [58, -27], [86, -50], [102, -80], [108, -118], [104, -230]], TAN);                             // neck, behind the ear
    shape(g, [[112, -124], [126, -120, 's'], [129, -98, 's'], [118, -70], [108, -76], [106, -104, 's']], SKIN); shape(g, [[116, -112], [123, -106, 's'], [119, -88], [112, -92]], '#a8674f'); brush(g, [[111, -116], [126, -118, 's'], [128, -98]], [0.6, 1.6, 0.5], '#8b5145');     // ear
    shape(g, [[0, -140], [24, -140], [60, -134], [104, -130], [104, -112], [70, -98, 's'], [44, -83, 's'], [24, -82], [13, -92], [8, -80], [0, -79]], blend(SKIN, TAN, 0.62));      // the shade of the glasses
    shape(g, [[94, -94], [78, -68, 's'], [50, -41], [66, -35], [89, -56, 's']], blend(SKIN, TAN, 0.4));                                                          // hollow of the cheek
    shape(g, [[0, -69], [11, -76], [13, -68], [6, -61], [0, -60]], TAN); brush(g, [[3, -64], [9, -65], [12, -70]], [0.8, 2, 0.4], '#6d3c33');                       // nose
    brush(g, [[-4, -45.6], [8, -46.4, 's'], [18.5, -44]], [2.3, 2.1, 0.5], '#5a2c2a'); shape(g, [[-4, -41], [8, -40.6, 's'], [12, -41], [7, -37.2, 's'], [-4, -36.6]], blend(SKIN, TAN, 0.8)); shape(g, [[-4, -29.5], [7, -29.5, 's'], [3, -26], [-4, -25.4]], blend(SKIN, TAN, 0.4));      // mouth, chin
  }
  // hair: `hair` is the layer on the skull, `lock` three drawings side by side, each 26 wide and 60 long, root at the top
  function hair(g, box) { wash(g, box, '#c3cbdb'); const r = dice(77); for (let i = 0; i < 40; i++) { const x = r(-6, 144), y = r(box[1], box[3] - 8), l = r(16, 38), b = r(-5, 5); brush(g, [[x, y], [x + b, y + l / 2, 's'], [x + b * 0.4, y + l]], [0.3, r(2, 5), 0.2], i % 2 ? '#8e9ab3' : '#eef1f7'); } }
  function lock(g, box) {
    wash(g, box, '#eef1f7'); for (let k = 0; k < 3; k++) { const x = k * 34; g.save(); g.beginPath(); g.rect(x - 17, -10, 34, 90); g.clip();
      shape(g, [[x - 18, -12], [x + 18, -12], [x + 18, 13], [x + 7, 19], [x + 2, 12], [x - 5, 22], [x - 10, 14], [x - 18, 17]], '#9ea9c0'); shape(g, [[x + 5 - k * 3, 14], [x + 14, 18], [x + 12, 40, 's'], [x + 1, 62], [x + 6 - k * 2, 38, 's']], '#c5cddd');
      brush(g, [[x - 6 + k * 3, 16], [x - 5 + k * 3, 36, 's'], [x - 1, 56]], [0.4, 1.5, 0.3], '#8793ab'); brush(g, [[x + 5 - k * 2, 20], [x + 4 - k, 38, 's'], [x + 1, 54]], [0.3, 1.1, 0.3], '#a4afc5'); brush(g, [[x - 9, 26], [x - 7, 40, 's'], [x - 3, 52]], [0.3, 2, 0.3], '#ffffff'); g.restore(); }
  }
  // glasses: one curved pane that shines in the player's colour (dark = pure colour, light = white-hot), black frame and arms
  const PANE = [[-70, -2.6], [-52, -1.6], [-20, -1.6], [-9, -4.5], [0, -8], [9, -4.5], [20, -1.6], [52, -1.6], [70, -2.6], [74, -21], [40, -24], [0, -23.4], [-40, -24], [-74, -21]];
  function lens(g, box) { wash(g, box, '#0c0e13'); shape(g, PANE, '#1a1a1a'); within(g, PANE, () => { shape(g, [[-80, -26], [80, -26], [80, -18], [30, -17, 's'], [-30, -19, 's'], [-80, -17]], '#8a8a8a'); for (const x of [-46, 26]) { shape(g, [[x, -26], [x + 9, -26], [x - 3, 0], [x - 12, 0]], '#d8d8d8'); shape(g, [[x + 13, -26], [x + 16, -26], [x + 4, 0], [x + 1, 0]], '#bdbdbd'); } }); }
  const lensYou = g => shape(g, PANE, '#ffffff');

  const vent = (g, pts) => { shape(g, pts, '#05060a'); trace(g, pts); g.strokeStyle = alpha('#aab7d0', 0.6); g.lineWidth = 0.9; g.stroke(); };

  window.Suit = { trunk, trunkYou: glow(TRUNK), sleeve, sleeveYou: glow(SLEEVE), leg, legYou: glow(LEG), knee, kneeYou: glow(KNEE), CUP, boot, bootYou: glow(BOOT), glove, gloveYou: glow(GLOVE), helmet, helmetYou: glow(HELMET), face, hair, lock, lens, lensYou };
  window.Cloth = { C, wash, fold, sheen, seam, stitch, ribs, panel, armour, lit, glow, grain, vent, arc, EYE };
})();
