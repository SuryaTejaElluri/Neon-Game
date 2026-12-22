// =====================================================================
// Bike workshop, part 2: anime paint. Everything is drawn in paper units (see kit.js) on a canvas.
//   cel(...)    a panel: base colour, a hard-edged shadow along its lower side, a hard highlight along the top, ink edge
//   brush(...)  an ink line that swells and tapers like a pen stroke
//   bolt, neon, gloss, vent, bolts ... the small stuff
// =====================================================================
(function () {
  'use strict';
  const K = window.Kit, { TAU, clamp, mix } = K;
  const INK = '#090b11';
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const blend = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => mix(v, y[i], t))); };
  const alpha = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

  // path of an outline (points like K.line, or an already smooth list)
  function trace(g, pts, closed = true, raw = false) { const p = raw ? pts : K.line(pts, closed); g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); return p; }
  const shape = (g, pts, fill, raw) => { trace(g, pts, true, raw); g.fillStyle = fill; g.fill(); };
  // everything drawn in f stays inside the outline
  function within(g, pts, f) { g.save(); trace(g, pts); g.clip(); f(g); g.restore(); }
  // the part of an outline that a shifted copy of it doesn't cover: a crescent along one side
  function crescent(g, pts, dx, dy, fill) {
    const p = K.line(pts); g.save(); trace(g, p, true, true); g.clip(); g.beginPath(); g.rect(-4000, -4000, 8000, 8000);
    p.forEach((q, i) => (i ? g.lineTo(q[0] + dx, q[1] + dy) : g.moveTo(q[0] + dx, q[1] + dy))); g.closePath(); g.fillStyle = fill; g.fill('evenodd'); g.restore();
  }
  // an anime panel. o: base, shade, light (colours), deep / high (how wide the shadow and the highlight are), ink (edge line width), art(g)
  function cel(g, pts, o) {
    const p = K.line(pts), base = o.base, shade = o.shade || blend(base, '#0b0d22', 0.42), light = o.light || blend(base, '#ffffff', 0.35);
    g.save(); g.lineJoin = 'round'; trace(g, p, true, true); g.strokeStyle = o.bleed || base; g.lineWidth = 22; g.stroke(); g.fillStyle = base; g.fill();
    g.save(); g.clip(); if (o.art) o.art(g);
    if (o.deep !== 0) crescent(g, pts, o.sx ?? -3, -(o.deep ?? 9), alpha(shade, o.shadeA ?? 0.8));
    if (o.high !== 0) crescent(g, pts, o.hx ?? 2, o.high ?? 4, alpha(light, o.lightA ?? 0.85));
    if (o.over) o.over(g); g.restore();
    if (o.ink !== 0) { trace(g, p, true, true); g.strokeStyle = o.edge || INK; g.lineWidth = (o.ink ?? 2) * 2; g.stroke(); }
    g.restore();
  }
  // colours running from one spot to another; { steps: n } in hard anime steps
  function fade(g, x0, y0, x1, y1, cols, o = {}) { const f = g.createLinearGradient(x0, y0, x1, y1), n = cols.length; cols.forEach((c, i) => { if (o.steps) { f.addColorStop(i / n, c); f.addColorStop(Math.min(1, (i + 1) / n - 0.002), c); } else f.addColorStop(i / (n - 1), c); }); return f; }
  // a hot spot: white in the middle, running out into the colour
  function flare(g, x, y, r, col, o = {}) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, o.core || '#ffffff'); f.addColorStop(0.18, blend(col, '#ffffff', 0.6)); f.addColorStop(0.45, alpha(col, 0.75)); f.addColorStop(1, alpha(col, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); if (o.rays) for (let i = 0; i < o.rays; i++) { const a = TAU * i / o.rays + (o.turn || 0), l = r * (i % 2 ? 0.8 : 1.5); shape(g, [[x + Math.cos(a) * l, y + Math.sin(a) * l], [x + Math.cos(a + 1.57) * r * 0.07, y + Math.sin(a + 1.57) * r * 0.07], [x - Math.cos(a + 1.57) * r * 0.07, y - Math.sin(a + 1.57) * r * 0.07]], blend(col, '#ffffff', 0.7), true); } }
  // a line with a changing width: w = [start, middle, end] or one number (tapers to points)
  function brush(g, pts, w, fill, o = {}) {
    const p = o.raw ? pts : K.line(pts, false), W = Array.isArray(w) ? w : [0.2, w, 0.2], n = p.length; if (n < 2) return; const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const wide = t => (t < 0.5 ? mix(W[0], W[1], K.ease(t * 2)) : mix(W[1], W[2], K.ease(t * 2 - 1))) / 2, a = [], b = [];
    p.forEach((q, i) => { const u = p[Math.max(0, i - 1)], v = p[Math.min(n - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, k = wide(L[i] / L[n - 1]), x = -(v[1] - u[1]) / l * k, y = (v[0] - u[0]) / l * k; a.push([q[0] + x, q[1] + y]); b.push([q[0] - x, q[1] - y]); });
    shape(g, a.concat(b.reverse()), fill, true);
  }
  // lightning / cracks: a crooked line, thick at the start, a point at the end. Same line in the glow picture = it shines.
  function bolt(g, pts, w, fill) { const p = pts.slice(), n = p.length, a = [], b = []; p.forEach((q, i) => { const u = p[Math.max(0, i - 1)], v = p[Math.min(n - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, k = w / 2 * (i === n - 1 ? 0 : 1 - 0.75 * i / (n - 1)) * (i % 2 ? 0.8 : 1.1), x = -(v[1] - u[1]) / l * k, y = (v[0] - u[0]) / l * k; a.push([q[0] + x, q[1] + y]); b.push([q[0] - x, q[1] - y]); }); shape(g, a.concat(b.reverse()), fill, true); }
  function neon(g, pts, w, col, o = {}) {
    const p = o.raw ? pts : K.line(pts, !!o.closed); g.save(); g.lineJoin = o.join || 'round'; g.lineCap = o.cap || 'round';
    const s = (k, c) => { trace(g, p, !!o.closed, true); g.lineWidth = w * k; g.strokeStyle = c; g.stroke(); };
    if (o.halo !== 0) { g.shadowColor = col; g.shadowBlur = (o.halo || 9) * Math.abs(g.getTransform().a); s(1, col); g.shadowBlur = 0; }
    s(1, col); if (o.core !== 0) s(o.core || 0.4, o.white || blend(col, '#ffffff', 0.75)); g.restore();
  }
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const ring = (g, x, y, r, w, col) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  const slab = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  // hard anime reflection: slanted streaks across a panel
  function gloss(g, x, y, l, o = {}) { const a = o.a ?? 0.55, w = o.w ?? 7, s = o.slant ?? 0.45, c = o.col || '#ffffff'; for (const [d, k, q] of o.set || [[0, 1, 1], [w * 1.7, 0.4, 0.75]]) shape(g, [[x + d, y], [x + d + w * k, y], [x + d + w * k - l * s, y + l], [x + d - l * s, y + l]], alpha(c, a * q)); }
  function screw(g, x, y, r = 2.6) { disc(g, x, y, r, INK); disc(g, x - 0.5, y - 0.5, r * 0.6, '#aab4c4'); }
  function vent(g, pts, o = {}) { const p = K.line(pts), b = o.base || '#0b0d13'; g.save(); shape(g, p, b, true); trace(g, p, true, true); g.clip(); if (o.mesh) { g.strokeStyle = o.mesh; g.lineWidth = 1.1; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } const s = o.step || 5; for (let d = x0 - (y1 - y0); d < x1 + (y1 - y0); d += s) { g.beginPath(); g.moveTo(d, y0); g.lineTo(d + (y1 - y0), y1); g.moveTo(d, y1); g.lineTo(d + (y1 - y0), y0); g.stroke(); } } g.restore(); g.save(); trace(g, p, true, true); g.strokeStyle = o.rim || INK; g.lineWidth = o.w || 2; g.stroke(); g.restore(); }
  // little random numbers that are the same every time (so a rebuilt bike looks the same)
  function dice(seed) { let s = seed; return (a = 1, b) => { s = (s * 16807) % 2147483647; const t = (s - 1) / 2147483646; return b === undefined ? t * a : a + t * (b - a); }; }

  window.Paint = { INK, rgb, hex, blend, alpha, trace, shape, within, crescent, cel, fade, flare, brush, bolt, neon, disc, ring, slab, gloss, screw, vent, dice };
})();
