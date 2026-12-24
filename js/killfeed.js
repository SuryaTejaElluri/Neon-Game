// =====================================================================
// Kill feed cards: "Blaze [icon] Nova", drawn in the killer's kill feed effect (js/catalog.js feeds).
// Used by the race page (the feed itself) and the lobby inventory (previews).
//   NRKillFeed.html({ fx, killer: { name, color } | null, victim: { name, color }, extra })  -> HTML string
//   NRKillFeed.ICON.kills / .wins  -> small SVG icons for the scoreboard
//   NRKillFeed.pops(THREE, scene)  -> { fire(id, x, y, z, size), move(dt), ready(ids) }: the effect's emblem popping out of an explosion, or its big moment (SHOWS)
// Names are escaped here. Pure CSS animation: cheap, no canvas.
// =====================================================================
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d.startsWith('<') ? d : `<path d="${d}" fill="currentColor"${extra}/>`}</svg>`;
  const ICON = {
    standard: svg('<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/>'),
    inferno: svg('M12 1.5c.8 3.6 5.5 6.2 5.5 11.6A5.6 5.6 0 0 1 12 18.8a5.6 5.6 0 0 1-5.5-5.7c0-3 1.8-4.4 2.4-7 1.7 1.2 2.6 3 2.7 5 1.4-1.6 1.6-4.4.4-9.6zM12 22.5a3.3 3.3 0 0 1-3.2-3.4c0-1.8 1.6-2.7 2-4.4 1.6 1.2 4.4 2.4 4.4 4.4a3.3 3.3 0 0 1-3.2 3.4z'),
    voltage: svg('M13.5 1.5L3.8 13.6h6.4L8.8 22.5l10-12.6h-6.6z'),
    glitch: svg('M12 2.2a8.8 8.8 0 0 0-8.8 8.8c0 2.9 1.4 5 3.3 6.2v3.3h2.9v-2h1.2v2h2.8v-2h1.2v2h2.9v-3.3c1.9-1.2 3.3-3.3 3.3-6.2A8.8 8.8 0 0 0 12 2.2zM8.4 9.8a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zm7.2 0a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2z', ' fill-rule="evenodd"'),
    gold: svg('M12 1.8l3 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.4 5.6 21l1.6-7.1L1.8 9.1 9 8.4z'),
    nebula: svg('M12 .8l2.6 8.6 8.6 2.6-8.6 2.6L12 23.2l-2.6-8.6L.8 12l8.6-2.6z'),
    blossom: svg('<g fill="currentColor"><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(72 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(144 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(216 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(288 12 12)"/><circle cx="12" cy="12" r="1.9" fill="#ffd9e6"/></g>'),
    frost: svg('<path d="M12 1.5v21M2.9 6.8l18.2 10.4M21.1 6.8L2.9 17.2M12 6L9 3.4M12 6l3-2.6M12 18l-3 2.6M12 18l3 2.6M6.8 9l-3.8.9M6.8 9L5.7 5.2M17.2 15l3.8-.9M17.2 15l1.1 3.8M17.2 9l3.8.9M17.2 9l1.1-3.8M6.8 15l-3.8-.9M6.8 15l-1.1 3.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>'),
    toxic: svg('M12 1.2c1.6 4.2 7 7.9 7 13.6a7 7 0 0 1-14 0C5 9.1 10.4 5.400 12 1.200zM9 12.300a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zm6 0a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM9.700 18.200h1.200v1.700H9.700zm3.400 0h1.200v1.700h-1.200z', ' fill-rule="evenodd"'),
    thunder: svg('M15.500.600L4.600 10.800h5.200L6.200 16h4.600l-3.600 7.600L20 12.200h-5.600L18.600 7h-5.400zM1.600 20.600h4v1.900h-4zM17.200 20.600h5.200v1.900h-5.200z'),
    blackhole: svg('<circle cx="12" cy="12" r="4.700" fill="currentColor"/><path d="M12 4.900c4.200 0 7.400 3 7.600 6.600C20.900 9.300 19.700 5.400 16.300 3 11.600-.300 5.200 1 2 5.700c3-2 6.400-1.900 8.200-.6.600-.1 1.200-.2 1.800-.2zM12 19.100c-4.200 0-7.400-3-7.600-6.600C3.100 14.700 4.300 18.600 7.700 21c4.700 3.300 11.100 2 14.300-2.700-3 2-6.400 1.900-8.200.6-.6.100-1.200.2-1.800.2z" fill="currentColor"/>'),
    comic: svg('M12 .8l2.300 4.700 4.600-2.700-.8 5.200 5.300.3-4.100 3.500 4.100 3.700-5.400.2.700 5.300-4.500-2.700L12 23.200l-2.300-4.900-4.500 2.700.7-5.300-5.400-.2 4.100-3.700L.6 8.300l5.300-.3-.8-5.200 4.600 2.700z'),
    meteor: svg('<circle cx="8.200" cy="15.800" r="6.300" fill="currentColor"/><path d="M22.800.900L11.600 7.600c1.900.5 3.600 1.700 4.700 3.400zM16.700.700L9 7.100l2 .300zM23.200 7l-6.500 5.700c.3.700.4 1.400.4 2z" fill="currentColor"/>'),
    phoenix: svg('M12 22.900l-1.700-4.700-2.600 2.700.7-4.200-3.600 1.200 2.500-3.300C3.400 14.100 1 10.400.700 4.700c2 2 3.700 2.900 5.400 3.200C5 6.300 4.500 4.300 4.700 2c2.100 3.300 4.300 4.800 6 5.300-.1-1.500.2-3.600 1.900-5.600l2.100 1.600-1.400.9c-.3 1.100-.2 2.100 0 3.100 1.700-.5 3.900-2 6-5.300.2 2.300-.3 4.300-1.400 5.900 1.700-.3 3.400-1.200 5.400-3.200-.3 5.700-2.700 9.400-6.600 9.900l2.500 3.300-3.600-1.200.7 4.200-2.600-2.700z'),
    reaper: svg('M2.900 3.100L4.700 1.900 20.500 21.500 18.700 22.900zM4 1.400C11.300-.700 20.300 1.200 23.500 10.900 18.700 6.700 12.700 4.900 6.700 5.300z'),
    fireworks: svg('<path d="M12 1.800v5M12 17.200v5M1.800 12h5M17.200 12h5M4.800 4.800l3.500 3.500M15.700 15.700l3.500 3.500M19.200 4.800l-3.500 3.500M8.300 15.700l-3.500 3.500" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="2.500" fill="currentColor"/>'),
    crash: svg('M12 2.5l10 17.5H2zM11 9v6h2V9zm0 7.5v2h2v-2z', ' fill-rule="evenodd"'),
    kills: svg('<circle cx="12" cy="12" r="7.2" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
    wins: svg('M6 2.5h12v2.2h3.3v2.6c0 3-2.2 5.2-4.9 5.6A6 6 0 0 1 13.3 15v3.2h3.4v3.3H7.3v-3.3h3.4V15a6 6 0 0 1-3.1-2.1C4.9 12.5 2.7 10.3 2.7 7.3V4.7H6zm-1 4.7c0 1.3.8 2.4 1.9 2.9-.4-.9-.7-1.9-.8-2.9zm14 0h-1.1c-.1 1-.4 2-.8 2.9 1.1-.5 1.9-1.6 1.9-2.9z'),
  };
  const zap = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 40' preserveAspectRatio='none'><polyline points='0,21 10,9 19,27 31,11 41,31 53,15 64,25 76,6 88,29 99,12 111,26 120,19' fill='none' stroke='#d8f6ff' stroke-width='2.2' stroke-linejoin='bevel'/></svg>`);
  const art = (w, h, d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${d}</svg>`)}")`;
  // petals, ice, slime, a burst of sparks: small tiles that slide or grow
  const PETAL = art(96, 44, [[10, 8, 20, 1], [34, 27, 75, 0.8], [57, 9, -35, 1.05], [80, 30, 120, 0.9], [22, 38, -60, 0.7], [72, 18, 50, 0.65]].map(([x, y, a, k], i) => `<path d='M0-5C4-4 5 1 0 6-5 1-4-4 0-5z' transform='translate(${x} ${y}) rotate(${a}) scale(${k})' fill='${i % 2 ? '#ffe3ee' : '#fff'}' fill-opacity='.92'/>`).join(''));
  const ICE = art(120, 40, "<g fill='#fff' fill-opacity='.5'><path d='M0 0h26L9 13z'/><path d='M0 40h20L6 24z'/><path d='M22 0h20l-7 11z' fill-opacity='.3'/><path d='M120 0H86l22 16z'/><path d='M120 40H94l16-17z'/><path d='M92 40H72l12-11z' fill-opacity='.3'/></g><g stroke='#fff' stroke-opacity='.75' stroke-width='1' fill='none'><path d='M0 0l19 9M0 40l15-9M120 0l-25 9M120 40l-19-9'/></g>");
  const SLIME = art(110, 40, "<path d='M0 0h110v9c-3 0-4 3-4 8s-7 5-7 0-2-7-6-7-4 6-4 14-9 8-9 0 0-13-6-13-5 4-5 7-8 4-8-1-3-6-8-6-5 9-5 19-9 9-9 0-1-17-6-17-5 5-5 9-9 5-9-1-3-5-5-5z' fill='#b9ff2e'/><path d='M36 28c0 5 5 6 6 1M77 22c0 5 5 6 6 1' stroke='#f3ffc4' stroke-width='1.600' fill='none' stroke-linecap='round'/><path d='M0 0h110v3H0z' fill='#e4ff9a'/>");
  const SPARK = c => art(80, 80, Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, p = r => `${(40 + Math.cos(a) * r).toFixed(1)} ${(40 + Math.sin(a) * r).toFixed(1)}`; return `<path d='M${p(13)}L${p(i % 2 ? 25 : 32)}' stroke='${i % 2 ? '#fff' : c}' stroke-width='3' stroke-linecap='round'/><circle cx='${(40 + Math.cos(a + 0.26) * 35).toFixed(1)}' cy='${(40 + Math.sin(a + 0.26) * 35).toFixed(1)}' r='1.800' fill='${c}'/>`; }).join(''));
  const SKULL = art(40, 40, "<path d='M20 4C10 4 5 11 5 18c0 5 3 8 6 10v6h4v-4h2v4h6v-4h2v4h4v-6c3-2 6-5 6-10C35 11 30 4 20 4z' fill='#0b2f3a'/><path d='M9 17l8 3c0 4-7 5-8 1zM31 17l-8 3c0 4 7 5 8 1z' fill='#7df4ff'/><path d='M20 22l2 4h-4z' fill='#7df4ff' fill-opacity='.6'/>");
  const DOTS = art(12, 12, "<circle cx='3' cy='3' r='2.200' fill='#ff2f4e'/><circle cx='9' cy='9' r='2.200' fill='#ff2f4e'/>"), RAYS = art(160, 40, Array.from({ length: 11 }, (_, i) => `<path d='M80 20L${(80 + Math.cos(i * 0.5712) * 130).toFixed(0)} ${(20 + Math.sin(i * 0.5712) * 130).toFixed(0)}L${(80 + Math.cos(i * 0.5712 + 0.27) * 130).toFixed(0)} ${(20 + Math.sin(i * 0.5712 + 0.27) * 130).toFixed(0)}z' fill='#fff' fill-opacity='.55'/>`).join(''));
  const BOLTS = art(150, 40, "<g fill='none' stroke-linejoin='bevel'><path d='M18-2l8 12-9 5 11 12-6 15M96-2l-7 14 10 4-12 10 5 16' stroke='#ffe680' stroke-width='3.400'/><path d='M18-2l8 12-9 5 11 12-6 15M96-2l-7 14 10 4-12 10 5 16' stroke='#fff' stroke-width='1.300'/><path d='M17 15l-9 8M99 16l12 9' stroke='#fff3b0' stroke-width='1.300'/></g>");
  const FEATHER = art(60, 40, [[8, 0], [28, 6], [48, 0]].map(([x, d], i) => `<path d='M${x} ${42 + d}c-9-10-8-24 0-${36 + d} 8 12 9 26 0 ${36 + d}z' fill='${i % 2 ? '#ff8a1f' : '#ffc23a'}' stroke='#7a1204' stroke-width='1.200'/><path d='M${x} ${40 + d}V${14 + d}' stroke='#fff0b0' stroke-width='1.200'/>`).join(''));
  const css = `
.kf{position:relative;display:inline-flex;align-items:center;gap:9px;padding:9px 16px 9px 17px;border-radius:12px;font:800 16px/1.15 "Segoe UI",system-ui,sans-serif;letter-spacing:.02em;color:#fff;
  background:linear-gradient(90deg,rgba(10,18,38,.9),rgba(26,40,74,.8));box-shadow:0 4px 14px rgba(0,0,0,.28),inset 0 0 0 1px rgba(255,255,255,.1);overflow:hidden;isolation:isolate;white-space:nowrap}
.kf::before,.kf::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1}
.kf .bar{position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--kc,#fff);box-shadow:0 0 10px var(--kc,#fff)}
.kf .n{max-width:150px;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.65)}
.kf .ic{width:20px;height:20px;flex:none;color:#fff;filter:drop-shadow(0 0 4px rgba(255,255,255,.45))}
.kf .tag{font-size:12px;letter-spacing:.14em;opacity:.8}
.kf .ex{display:inline-flex;align-items:center;gap:3px;color:#ffd24a;font-size:15px}
.kf .ex svg{width:16px;height:16px}
.kf .fl{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.kf.crash .ic{color:#ff8a8a}
.kf.prem .fl{animation:kfFlash .5s ease-out}
@keyframes kfFlash{0%{opacity:.85}100%{opacity:0}}

/* Inferno */
.kf.fx-inferno{background:linear-gradient(90deg,#2a0500,#86160a 40%,#d9420a 80%,#ff8a1a);box-shadow:0 0 18px rgba(255,90,10,.55),inset 0 0 0 1px rgba(255,190,90,.55)}
.kf.fx-inferno::before{background:radial-gradient(ellipse 11px 20px at 50% 100%,rgba(255,230,120,.95),rgba(255,120,20,.6) 45%,transparent 72%) 0 100%/24px 100% repeat-x;
  animation:kfFlame .42s steps(3) infinite alternate;opacity:.75}
.kf.fx-inferno::after{background:radial-gradient(circle,#ffe08a 0 1.4px,transparent 2.2px) 0 0/23px 31px,radial-gradient(circle,#ffb347 0 1.1px,transparent 1.8px) 11px 7px/29px 23px;animation:kfEmber 1.3s linear infinite}
.kf.fx-inferno .ic{color:#ffe08a;filter:drop-shadow(0 0 6px #ff7a00)}
@keyframes kfFlame{0%{background-position:0 100%;transform:scaleY(.85)}100%{background-position:7px 100%;transform:scaleY(1.08)}}
@keyframes kfEmber{from{background-position:0 31px,11px 30px}to{background-position:4px 0,6px 7px}}

/* Voltage */
.kf.fx-voltage{background:linear-gradient(90deg,#020a22,#0a2a6e 55%,#1b5fd6);box-shadow:0 0 16px rgba(60,170,255,.6),inset 0 0 0 1px rgba(150,225,255,.65);animation:kfCharge 1.6s infinite}
.kf.fx-voltage::before{background:url("data:image/svg+xml,${zap}") 0 50%/110px 100% repeat-x;opacity:0;animation:kfZap 1.6s steps(1) infinite}
.kf.fx-voltage::after{background:linear-gradient(90deg,transparent,rgba(160,230,255,.5),transparent) no-repeat;background-size:35% 100%;animation:kfSweep 1.1s linear infinite}
.kf.fx-voltage .ic{color:#e6fbff;filter:drop-shadow(0 0 6px #3ad1ff)}
@keyframes kfZap{0%{opacity:0}6%{opacity:1;background-position:0 50%}10%{opacity:0}15%{opacity:.85;background-position:-37px 50%}20%{opacity:0}62%{opacity:0}66%{opacity:1;background-position:-71px 50%}70%{opacity:0}}
@keyframes kfCharge{0%,100%{box-shadow:0 0 14px rgba(60,170,255,.5),inset 0 0 0 1px rgba(150,225,255,.6)}7%,66%{box-shadow:0 0 26px rgba(140,220,255,.95),inset 0 0 0 1px #e6fbff}}
@keyframes kfSweep{from{background-position:-60% 0}to{background-position:160% 0}}

/* Glitch */
.kf.fx-glitch{background:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 1px,transparent 1px 3px),linear-gradient(90deg,#08080f,#1c0c30);box-shadow:0 0 0 1px #ff2bd6,3px 0 0 0 rgba(25,255,240,.8),0 0 16px rgba(255,43,214,.45);animation:kfJit 2.4s steps(1) infinite}
.kf.fx-glitch .n,.kf.fx-glitch .ic{text-shadow:-2px 0 #ff2bd6,2px 0 #19fff0;animation:kfRgb 1.2s steps(2) infinite}
.kf.fx-glitch .ic{color:#fff;filter:drop-shadow(-2px 0 #ff2bd6) drop-shadow(2px 0 #19fff0)}
.kf.fx-glitch::before{background:linear-gradient(90deg,#ff2bd6,#19fff0);opacity:0;animation:kfSlice 2.4s steps(1) infinite}
.kf.fx-glitch::after{background:linear-gradient(0deg,transparent 40%,rgba(255,255,255,.18) 50%,transparent 60%) 0 0/100% 300%;animation:kfScan 1.8s linear infinite}
@keyframes kfJit{0%,100%{transform:none}31%{transform:translate(2px,-1px)}33%{transform:translate(-3px,0)}35%{transform:none}77%{transform:translate(3px,1px)}79%{transform:none}}
@keyframes kfRgb{0%{text-shadow:-2px 0 #ff2bd6,2px 0 #19fff0}50%{text-shadow:2px 0 #ff2bd6,-2px 0 #19fff0}}
@keyframes kfSlice{0%{opacity:0}30%{opacity:.5;clip-path:inset(20% 0 62% 0)}33%{opacity:.45;clip-path:inset(64% 0 14% 0)}36%{opacity:0}76%{opacity:.5;clip-path:inset(45% 0 40% 0)}80%{opacity:0}}
@keyframes kfScan{from{background-position:0 0}to{background-position:0 300%}}

/* Gold Rush */
.kf.fx-gold{background:linear-gradient(180deg,#fff3c2,#ffd54f 32%,#e0a516 68%,#a86c00);color:#3a2100;box-shadow:0 0 20px rgba(255,200,60,.7),inset 0 0 0 1px #fff6d2,inset 0 -3px 0 rgba(120,70,0,.45)}
.kf.fx-gold .n{color:#3a2100!important;text-shadow:0 1px 0 rgba(255,255,255,.65);border-bottom:3px solid var(--nc);padding-bottom:1px}
.kf.fx-gold .ic{color:#fff;filter:drop-shadow(0 1px 1px rgba(110,60,0,.9)) drop-shadow(0 0 5px rgba(255,255,255,.8))}
.kf.fx-gold .bar{background:linear-gradient(180deg,#fff,#ffe9a0);box-shadow:none}
.kf.fx-gold .ex{color:#7a3d00}
.kf.fx-gold::before{background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.95) 48%,transparent 64%) no-repeat;background-size:55% 100%;animation:kfShine 2.2s ease-in-out infinite}
.kf.fx-gold::after{background:radial-gradient(circle,#fff 0 1.5px,transparent 2.6px) 3px 4px/37px 23px,radial-gradient(circle,#fff 0 1px,transparent 2px) 19px 13px/29px 19px;animation:kfTwinkle 1.3s ease-in-out infinite alternate}
@keyframes kfShine{0%{background-position:-120% 0}60%,100%{background-position:220% 0}}
@keyframes kfTwinkle{from{opacity:.15}to{opacity:1}}

/* Nebula */
.kf.fx-nebula{background:radial-gradient(ellipse 45% 130% at 20% 50%,rgba(140,60,255,.9),transparent 70%),radial-gradient(ellipse 40% 130% at 62% 40%,rgba(255,60,180,.75),transparent 70%),
  radial-gradient(ellipse 35% 110% at 88% 80%,rgba(40,130,255,.8),transparent 70%),#0a0420;background-size:170% 100%;animation:kfDrift 5s ease-in-out infinite alternate;
  box-shadow:0 0 18px rgba(170,90,255,.6),inset 0 0 0 1px rgba(225,190,255,.5)}
.kf.fx-nebula::before{background:radial-gradient(circle,#fff 0 1px,transparent 1.8px) 2px 3px/31px 17px,radial-gradient(circle,#cfe2ff 0 .8px,transparent 1.5px) 15px 9px/23px 13px;animation:kfTwinkle 1.7s ease-in-out infinite alternate}
.kf.fx-nebula::after{background:linear-gradient(160deg,transparent 47%,rgba(255,255,255,.95) 50%,transparent 53%) no-repeat;background-size:18% 160%;animation:kfComet 3.2s ease-in infinite}
.kf.fx-nebula .ic{color:#fff;filter:drop-shadow(0 0 6px #d58bff)}
@keyframes kfDrift{from{background-position:0 0}to{background-position:100% 0}}
@keyframes kfComet{0%{background-position:-20% -60%;opacity:0}8%{opacity:1}40%{background-position:120% 160%;opacity:0}100%{background-position:120% 160%;opacity:0}}

/* Blossom */
.kf.fx-blossom{background:linear-gradient(90deg,#6d1846,#c93f7e 45%,#ff9dc4);box-shadow:0 0 18px rgba(255,120,175,.6),inset 0 0 0 1px rgba(255,225,238,.7)}
.kf.fx-blossom::before{background:${PETAL} 0 0/96px 44px;animation:kfPetal 2.600s linear infinite}
.kf.fx-blossom::after{background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%) no-repeat;background-size:60% 100%;animation:kfShine 3.400s ease-in-out infinite}
.kf.fx-blossom .ic{color:#fff;filter:drop-shadow(0 0 5px #ff5fa2);animation:kfTurn 5s linear infinite}
@keyframes kfPetal{from{background-position:0 0}to{background-position:-96px 44px}}
@keyframes kfTurn{to{transform:rotate(360deg)}}

/* Frostbite */
.kf.fx-frost{background:linear-gradient(90deg,#08305e,#1f79bd 50%,#8fdcff);box-shadow:0 0 18px rgba(120,210,255,.65),inset 0 0 0 1px #e8fbff,inset 0 0 14px rgba(255,255,255,.35)}
.kf.fx-frost::before{background:${ICE} 0 0/100% 100% no-repeat;animation:kfTwinkle 1.900s ease-in-out infinite alternate}
.kf.fx-frost::after{background:radial-gradient(circle,#fff 0 1.500px,transparent 2.300px) 0 0/27px 26px,radial-gradient(circle,#fff 0 1px,transparent 1.800px) 9px 11px/21px 26px;animation:kfSnow 1.700s linear infinite}
.kf.fx-frost .ic{color:#fff;filter:drop-shadow(0 0 6px #7fe3ff)}
@keyframes kfSnow{from{background-position:0 0,9px 11px}to{background-position:-8px 26px,3px 37px}}

/* Toxic */
.kf.fx-toxic{background:linear-gradient(90deg,#0a2205,#1f5a08 50%,#4f9e12);box-shadow:0 0 18px rgba(150,255,40,.55),inset 0 0 0 1px rgba(210,255,120,.6);padding-top:12px;padding-bottom:7px}
.kf.fx-toxic::before{background:${SLIME} 0 0/110px 100% repeat-x;transform-origin:50% 0;animation:kfDrip 1.500s ease-in-out infinite alternate;opacity:.82}
.kf.fx-toxic::after{background:radial-gradient(circle,transparent 0 1.600px,#dcff8a 1.800px 2.800px,transparent 3.200px) 0 0/31px 34px,radial-gradient(circle,transparent 0 .9px,#c3ff4d 1px 1.900px,transparent 2.200px) 14px 9px/23px 34px;animation:kfBubble 1.800s linear infinite}
.kf.fx-toxic .ic{color:#e9ffb0;filter:drop-shadow(0 0 6px #9dff1f)}
.kf.fx-toxic .n{text-shadow:0 1px 3px #061402,0 0 2px #061402}
@keyframes kfDrip{from{transform:scaleY(.62)}to{transform:scaleY(1)}}
@keyframes kfBubble{from{background-position:0 34px,14px 43px}to{background-position:0 0,14px 9px}}

/* Soul Reaper */
.kf.fx-reaper{background:linear-gradient(90deg,#050507,#10141d 55%,#0a2f3b);box-shadow:0 0 18px rgba(70,225,255,.5),inset 0 0 0 1px rgba(125,240,255,.55)}
.kf.fx-reaper::before{background:${SKULL} 50% 50%/auto 150% no-repeat,radial-gradient(ellipse 46px 26px at 50% 100%,rgba(90,235,255,.42),transparent 72%) 0 0/74px 100% repeat-x;animation:kfHaunt 2.200s ease-in-out infinite alternate}
.kf.fx-reaper::after{background:linear-gradient(118deg,transparent 45%,rgba(190,250,255,.95) 49.500%,#fff 50%,transparent 52%) no-repeat;background-size:70% 100%;animation:kfSlash 2.600s cubic-bezier(.6,0,.2,1) infinite}
.kf.fx-reaper .ic{color:#dffcff;filter:drop-shadow(0 0 7px #35e0ff);animation:kfScythe 2.600s cubic-bezier(.6,0,.2,1) infinite}
@keyframes kfHaunt{from{opacity:.55;background-position:50% 60%,0 0}to{opacity:1;background-position:50% 40%,37px 0}}
@keyframes kfSlash{0%,55%{background-position:-260% 0}80%,100%{background-position:360% 0}}
@keyframes kfScythe{0%,50%{transform:rotate(0)}62%{transform:rotate(-32deg)}76%{transform:rotate(46deg)}100%{transform:rotate(0)}}

/* Fireworks */
.kf.fx-fireworks{background:radial-gradient(circle,#fff 0 .8px,transparent 1.500px) 4px 5px/37px 21px,linear-gradient(90deg,#060922,#1b1250 55%,#3a1260);box-shadow:0 0 18px rgba(150,120,255,.55),inset 0 0 0 1px rgba(255,215,130,.75)}
.kf.fx-fireworks::before,.kf.fx-fireworks::after{inset:auto;top:50%;width:70px;height:70px;margin:-35px;background:${SPARK('#ff4d8d')} 0 0/100% 100%;left:22%;animation:kfBang 1.500s ease-out infinite}
.kf.fx-fireworks::after{background-image:${SPARK('#ffd23b')};left:80%;animation-delay:-.7s}
.kf.fx-fireworks .ic{color:#ffe27a;filter:drop-shadow(0 0 6px #ffb020);animation:kfPop 1.500s ease-out infinite}
@keyframes kfBang{0%{transform:scale(.1);opacity:0}12%{opacity:1}70%{opacity:.85}100%{transform:scale(1.150) rotate(18deg);opacity:0}}
@keyframes kfPop{0%{transform:scale(.7)}18%{transform:scale(1.200)}45%,100%{transform:none}}

/* Thunder God */
.kf.fx-thunder{background:linear-gradient(90deg,#07060f,#1c1838 50%,#3b2f7a);box-shadow:0 0 20px rgba(255,214,70,.5),inset 0 0 0 1px rgba(255,232,140,.75);animation:kfStorm 2.200s steps(1) infinite}
.kf.fx-thunder::before{background:${BOLTS} 0 0/150px 100% repeat-x;opacity:0;animation:kfZap 2.200s steps(1) infinite}
.kf.fx-thunder::after{background:radial-gradient(ellipse 40px 16px at 50% 0,rgba(120,120,190,.75),transparent 72%) 0 0/58px 100% repeat-x;animation:kfRoll 3s linear infinite}
.kf.fx-thunder .ic{color:#ffe36b;filter:drop-shadow(0 0 7px #ffc21a)}
@keyframes kfStorm{0%,8%,14%,62%,100%{filter:none}5%,65%{filter:brightness(1.700)}}
@keyframes kfRoll{from{background-position:0 0}to{background-position:58px 0}}

/* Black Hole */
.kf.fx-blackhole{background:#04020a;box-shadow:0 0 20px rgba(255,140,50,.5),inset 0 0 0 1px rgba(255,180,110,.6)}
.kf.fx-blackhole::before{inset:auto;left:50%;top:50%;width:230px;height:230px;margin:-115px;background:conic-gradient(from 0deg,transparent,#ff7a1a 12%,#ffe0a0 18%,transparent 34%,#a03cff 50%,transparent 62%,#ff4d6a 76%,#ffd08a 82%,transparent);border-radius:50%;-webkit-mask:radial-gradient(circle,transparent 13%,#000 17%,transparent 70%);mask:radial-gradient(circle,transparent 13%,#000 17%,transparent 70%);animation:kfTurn 1.900s linear infinite}
.kf.fx-blackhole::after{inset:auto;left:50%;top:50%;width:38px;height:38px;margin:-19px;border-radius:50%;background:#000;box-shadow:0 0 0 2px #ffd9a0,0 0 14px 3px #ff8a2a}
.kf.fx-blackhole .ic{color:#ffd9a0;filter:drop-shadow(0 0 6px #ff7a1a);animation:kfTurn 2.600s linear infinite}
.kf.fx-blackhole .n{text-shadow:0 0 5px #000,0 1px 3px #000,0 0 2px #000}

/* Comic */
.kf.fx-comic{background:linear-gradient(90deg,#ffe13b,#ffb81f);box-shadow:0 0 0 3px #11131d,0 5px 0 3px #11131d}
.kf.fx-comic::before{background:${DOTS} 0 0/12px 12px;opacity:.36;-webkit-mask:linear-gradient(100deg,#000,transparent 45%,transparent 60%,#000);mask:linear-gradient(100deg,#000,transparent 45%,transparent 60%,#000)}
.kf.fx-comic::after{background:${RAYS} 50% 50%/170% 100% no-repeat;animation:kfTwinkle .9s steps(2) infinite alternate}
.kf.fx-comic .n{color:#11131d!important;font-weight:900;font-style:italic;text-shadow:none;border-bottom:4px solid var(--nc)}
.kf.fx-comic .ic{color:#ff2f4e;width:26px;height:26px;filter:drop-shadow(0 0 0 #11131d) drop-shadow(1px 2px 0 #11131d);animation:kfPow 1s ease-out infinite}
.kf.fx-comic .bar{box-shadow:none}.kf.fx-comic .ex{color:#b3001e}
@keyframes kfPow{0%{transform:scale(.7) rotate(-14deg)}22%{transform:scale(1.350) rotate(9deg)}45%,100%{transform:none}}

/* Meteor */
.kf.fx-meteor{background:radial-gradient(circle,#fff 0 .8px,transparent 1.500px) 5px 6px/33px 19px,linear-gradient(90deg,#0a0716,#331233 50%,#8a2a12);box-shadow:0 0 18px rgba(255,110,40,.55),inset 0 0 0 1px rgba(255,190,120,.65)}
.kf.fx-meteor::before{background:linear-gradient(154deg,transparent 46.500%,#ffe9a8 49%,#ff8a1f 50.500%,transparent 54%) no-repeat;background-size:46% 210%;animation:kfFall 1.500s ease-in infinite}
.kf.fx-meteor::after{background:radial-gradient(ellipse 60px 26px at 78% 110%,rgba(255,200,90,.95),rgba(255,90,20,.65) 45%,transparent 75%);animation:kfGlow 1.500s ease-in infinite}
.kf.fx-meteor .ic{color:#ffd08a;filter:drop-shadow(0 0 7px #ff6a1a)}
@keyframes kfFall{0%{background-position:-40% -90%;opacity:0}15%{opacity:1}55%{background-position:130% 150%;opacity:1}60%,100%{background-position:130% 150%;opacity:0}}
@keyframes kfGlow{0%,48%{opacity:.15}56%{opacity:1}100%{opacity:.15}}

/* Phoenix */
.kf.fx-phoenix{background:linear-gradient(90deg,#3a0408,#b3240a 50%,#ff9a1f);box-shadow:0 0 20px rgba(255,150,40,.65),inset 0 0 0 1px rgba(255,235,160,.8)}
.kf.fx-phoenix::before{background:${FEATHER} 0 6px/60px 40px repeat-x;animation:kfFeather 1.900s ease-in-out infinite alternate;opacity:.72;transform-origin:50% 100%}
.kf.fx-phoenix::after{background:radial-gradient(circle,#ffe08a 0 1.400px,transparent 2.200px) 0 0/23px 31px,radial-gradient(circle,#fff3c0 0 1.100px,transparent 1.800px) 11px 7px/29px 23px;animation:kfEmber 1.500s linear infinite}
.kf.fx-phoenix .ic{color:#fff0b0;width:24px;height:24px;filter:drop-shadow(0 0 7px #ffb020);animation:kfFlap .8s ease-in-out infinite alternate}
.kf.fx-phoenix .n{text-shadow:0 1px 3px #3a0408,0 0 3px #3a0408}
@keyframes kfFeather{from{transform:skewX(-9deg) scaleY(.8)}to{transform:skewX(9deg) scaleY(1.100)}}
@keyframes kfFlap{from{transform:scaleX(.72) translateY(1px)}to{transform:scaleX(1.120) translateY(-1px)}}
@media (prefers-reduced-motion:reduce){.kf::before,.kf::after,.kf .ic{animation-duration:12s!important}}
`;
  const st = document.createElement('style'); st.id = 'nrKillFeedCss'; st.textContent = css; document.head.appendChild(st);

  const FX = ['standard', 'inferno', 'voltage', 'glitch', 'gold', 'nebula', 'blossom', 'frost', 'toxic', 'reaper', 'fireworks', 'thunder', 'blackhole', 'comic', 'meteor', 'phoenix'];
  function html({ fx, killer, victim, extra = '' }) {
    if (!killer) {
      return `<div class="kf crash" style="--kc:${victim.color}"><i class="bar"></i><span class="n" style="color:${victim.color}">${esc(victim.name)}</span>${ICON.crash}<span class="tag">CRASHED</span></div>`;
    }
    const id = FX.includes(fx) ? fx : 'standard', prem = id !== 'standard';
    return `<div class="kf fx-${id}${prem ? ' prem' : ''}" style="--kc:${killer.color}"><i class="bar"></i>`
      + `<span class="n" style="color:${killer.color};--nc:${killer.color}">${esc(killer.name)}</span>${ICON[id]}`
      + `<span class="n" style="color:${victim.color};--nc:${victim.color}">${esc(victim.name)}</span>${extra}<i class="fl"></i></div>`;
  }

  // ---------------- the same effect in the 3D scene (the race, and the shop when you try one on)
  // colours of its sparks; the second one is the ring on the ground
  const COLORS = {
    inferno: ['#ffd24a', '#ff7a1a', '#ff3b10'], voltage: ['#ffffff', '#8fe6ff', '#2f9bff'], glitch: ['#ff2bd6', '#19fff0', '#ffffff'], gold: ['#ffe27a', '#ffb81f', '#fff6d2'],
    nebula: ['#b36bff', '#ff5fc0', '#5fa8ff', '#ffffff'], blossom: ['#ffb3d1', '#ff6fa8', '#ffe3ee'], frost: ['#ffffff', '#a9e6ff', '#4db8ff'], toxic: ['#b6ff2e', '#5fd00a', '#eaffb0'],
    reaper: ['#35e0ff', '#dffcff', '#1f7fd0'], fireworks: ['#ff4d8d', '#ffd23b', '#4dd2ff', '#7dff6a', '#c78bff'],
    thunder: ['#fff7c2', '#ffd23b', '#9a86ff', '#ffffff'], blackhole: ['#ffb057', '#ff7a2a', '#b45bff', '#fff0d0'], comic: ['#ffe13b', '#ff2f4e', '#ffffff', '#2fb8ff'],
    meteor: ['#ffd98a', '#ff7a1f', '#ff3b10', '#8a5a4a'], phoenix: ['#ffd24a', '#ff8a1f', '#fff0b0', '#ff3b10'],
  };
  const FACE = { voltage: '#eafaff', frost: '#eafaff', gold: '#ffd23b', fireworks: '#ffd23b' }, emblems = {};
  // the icon as a picture: in colour, with a thick ink line and a glow. Drawn once; ask for it early, so that it is ready in time
  function emblem(THREE, id) {
    if (emblems[id] || !COLORS[id]) return emblems[id];
    const c = document.createElement('canvas'), tex = emblems[id] = new THREE.CanvasTexture(c), [a, b] = COLORS[id]; c.width = c.height = 256; tex.colorSpace = THREE.SRGBColorSpace;
    const draw = (color, done) => { const im = new Image(); im.onload = () => done(im); im.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[id].replace('<svg class="ic"', `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="176" color="${color}"`)); };
    draw('#0a0c16', ink => draw(FACE[id] || a, im => {
      const g = c.getContext('2d'), f = g.createRadialGradient(128, 128, 20, 128, 128, 126); f.addColorStop(0, b + 'cc'); f.addColorStop(0.55, b + '66'); f.addColorStop(1, b + '00'); g.fillStyle = f; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 16; i++) g.drawImage(ink, 40 + Math.cos(i * 0.3927) * 8, 40 + Math.sin(i * 0.3927) * 8); g.drawImage(im, 40, 40); tex.needsUpdate = true;
    }));
    return tex;
  }
  // Comic: a jagged star with dots and a word, three of them
  const comics = [];
  function comic(THREE) {
    if (!comics.length) for (const [word, a, b, turn] of [['POW!', '#ffe13b', '#ff2f4e', -0.13], ['BAM!', '#ff4d5e', '#ffe13b', 0.1], ['BOOM!', '#39c4ff', '#ff3d7f', -0.08]]) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); c.width = 384; c.height = 384; tex.colorSpace = THREE.SRGBColorSpace; g.translate(192, 192); g.lineJoin = 'round';
      const star = (n, r0, r1, s) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = i / n * Math.PI + s, r = i % 2 ? r0 : r1 * (0.86 + 0.14 * Math.sin(i * 7.3 + s * 9)); g[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r * 1.04, Math.sin(t) * r * 0.92); } g.closePath(); };
      star(13, 118, 182, 0.2); g.fillStyle = '#0a0c16'; g.lineWidth = 16; g.strokeStyle = '#0a0c16'; g.stroke(); g.fillStyle = b; g.fill(); star(12, 98, 148, 0.5); g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff'; g.fill(); star(12, 88, 134, 0.5); g.fillStyle = a; g.fill();
      g.save(); g.clip(); g.fillStyle = b; for (let y = -140, r = 0; y < 150; y += 13, r++) for (let x = -150 + (r % 2) * 6.5; x < 150; x += 13) { const k = (x + y + 210) / 360; if (k > 0.45) { g.beginPath(); g.arc(x, y, Math.min(6.2, (k - 0.45) * 12), 0, 7); g.fill(); } } g.restore();
      g.rotate(turn); g.transform(1, 0, -0.14, 1, 0, 0); g.font = `italic 900 ${word.length > 4 ? 82 : 96}px "Arial Black", Impact, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 26; g.strokeStyle = '#0a0c16'; g.strokeText(word, 6, 9); g.strokeText(word, 0, 2); g.lineWidth = 9; g.strokeStyle = '#fff'; g.strokeText(word, 0, 2); g.fillStyle = b; g.fillText(word, 0, 2);
      comics.push(tex);
    }
    return comics;
  }
  // Big moments: one picture that always looks at the camera, drawn by a small program. p: x -1..1, y 0 (ground) .. 1 (or -1..1 when `free`),
  // t 0..1. w, h: metres, life: seconds, free: not standing on the ground
  const SHOWS = {
    // a bolt out of the sky, striking three times
    thunder: { w: 14, h: 44, life: 0.95, add: true, fs: `
      float k = floor(t * 17.0), on = step(0.28, h1(k + seed)) * step(t, 0.8) + step(t, 0.12), gone = 1.0 - smoothstep(0.35, 1.0, t), y = p.y * 44.0;
      float z = (n1(y * 0.35 + k * 9.0 + seed) - 0.5) * 5.0 + (n1(y * 1.3 + k * 5.0) - 0.5) * 1.8 + (n1(y * 4.0 + k * 3.0) - 0.5) * 0.6; z *= smoothstep(0.0, 5.0, y);
      float x = p.x * 7.0, d = abs(x - z), z2 = z + (n1(y * 0.9 + k * 2.0 + 30.0) - 0.5) * 6.0 * smoothstep(12.0, 30.0, abs(y - 14.0) + 12.0), d2 = abs(x - z2);
      float core = smoothstep(0.42, 0.12, d) + smoothstep(0.2, 0.05, d2) * 0.8, halo = exp(-d * 1.1) * 0.75, foot = exp(-length(vec2(x * 0.7, y * 0.75)) * 0.75) * 1.7;
      vec3 c = vec3(1.0, 0.98, 0.85) * core + vec3(0.95, 0.68, 0.16) * halo + vec3(0.55, 0.4, 1.0) * exp(-d * 0.55) * 0.35; col = vec4((c * min(1.0, on) + vec3(1.0, 0.8, 0.35) * foot * (0.4 + 0.6 * min(1.0, on))) * gone * smoothstep(1.0, 0.82, p.y) * smoothstep(1.0, 0.45, abs(p.x)), 1.0);` },
    // everything falls into it, then it closes
    blackhole: { w: 18, h: 18, y: 3.4, life: 1.5, free: true, fs: `
      float R = 0.3 * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.78, 0.94, t)) + 0.05 * sin(t * 30.0) * smoothstep(0.78, 0.9, t) * step(t, 0.95), r = length(p), a = atan(p.y, p.x), q = r / max(R, 0.001);
      float sw = a * 2.0 + 5.5 / (r + 0.18) - t * 26.0 + seed, arm = pow(0.5 + 0.5 * sin(sw), 2.0) * 0.8 + 0.4 * n1(sw * 1.7 + r * 14.0), disc = smoothstep(1.02, 1.2, q) * smoothstep(3.1, 1.2, q) * arm;
      vec2 e = vec2(p.x, p.y * 3.6 + p.x * 0.75); float er = length(e) / max(R, 0.001), bar = smoothstep(1.15, 1.35, er) * smoothstep(3.3, 1.5, er) * (0.55 + 0.45 * sin(atan(e.y, e.x) * 3.0 - t * 34.0 + er * 3.0)) * step(p.y * 3.6 + p.x * 0.75, 0.0 + 9.0 * step(1.0, q));
      float ring = exp(-abs(q - 1.05) * 16.0), hole = smoothstep(1.03, 0.98, q), end = exp(-r * 9.0) * smoothstep(0.86, 0.93, t) * (1.0 - smoothstep(0.93, 1.0, t)) * 3.0;
      vec3 hot = mix(vec3(0.65, 0.12, 1.0), vec3(1.0, 0.36, 0.06), smoothstep(2.6, 1.5, q)); hot = mix(hot, vec3(1.0, 0.86, 0.55), smoothstep(1.7, 1.05, q));
      float al = clamp(max(max(hole, ring), disc + bar) , 0.0, 1.0) * step(0.004, R); vec3 c = mix(hot * (0.7 + disc), vec3(0.0), hole) + vec3(1.0, 0.85, 0.6) * ring; c = mix(c, vec3(1.0, 0.62, 0.22) * 1.25, clamp(bar, 0.0, 1.0)); col = vec4(c + end, max(al * smoothstep(1.0, 0.8, r), min(1.0, end)));` },
    // a burning rock comes down at an angle, then the ground goes up
    meteor: { w: 30, h: 30, life: 1.35, fs: `
      vec2 q = vec2(p.x * 15.0, p.y * 30.0); float hit = 0.2, f = min(t / hit, 1.0), u = max(0.0, (t - hit) / (1.0 - hit)); vec2 dir = normalize(vec2(-0.42, -1.0)), pos = -dir * (1.0 - f) * 25.0 + vec2(0.0, 0.9), d = q - pos; float al = dot(d, -dir), ac = dot(d, vec2(-dir.y, dir.x)); vec3 c = vec3(0.0); float A = 0.0;
      if (t < hit) { float w = 1.5 * (1.0 - clamp(al / 15.0, 0.0, 1.0)), n = fb(vec2(al * 0.5 - t * 60.0, ac * 1.3)), tail = smoothstep(w, w * 0.3, abs(ac) + n * 0.9) * step(-0.4, al) * smoothstep(15.0, 6.0, al); c = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.8, 0.25), smoothstep(0.75, 0.0, abs(ac) / 1.5 + al * 0.04)); A = tail; float r = length(d) - 1.15 - 0.2 * fb(d * 2.0); float rock = smoothstep(0.08, -0.05, r); c = mix(c, mix(vec3(0.05, 0.015, 0.01), vec3(1.0, 0.32, 0.03), smoothstep(0.52, 0.62, fb(d * 1.6 + 3.0))), rock); A = max(A, max(rock, exp(-max(r, 0.0) * 2.2) * 0.7)); }
      else { float ph = atan(q.y, q.x), R = 13.0 * (1.0 - pow(1.0 - u, 2.6)), r = length(q * vec2(1.0, 1.15)), dome = smoothstep(1.7 * (1.0 - u) + 0.15, 0.0, abs(r - R)) * (1.0 - u); float sp = h1(floor(ph * 7.0) + seed), hgt = (5.0 + 13.0 * sp) * (1.0 - pow(1.0 - min(1.0, u * 2.2), 3.0)) * (1.0 - u * 0.3), jet = smoothstep(0.5, 0.18, abs(fract(ph * 7.0) - 0.5) + r / max(hgt, 0.1) * 0.3) * smoothstep(hgt, hgt * 0.72, r) * (1.0 - smoothstep(0.3, 0.95, u)); float n = fb(q * 0.7 - vec2(0.0, t * 16.0)), ball = smoothstep(0.0, 0.25, (5.2 * (1.0 - pow(1.0 - min(1.0, u * 3.0), 2.0)) - r) * 0.3 + n - 0.45) * (1.0 - smoothstep(0.35, 0.85, u));
        c = mix(vec3(0.9, 0.1, 0.01), vec3(1.0, 0.45, 0.05), n * 1.3); c = mix(c, vec3(1.0, 0.92, 0.6), smoothstep(5.5, 1.0, r + u * 9.0)); c = mix(c, vec3(0.16, 0.06, 0.04), jet * step(ball, 0.3) * 0.75); c = mix(c, vec3(1.0, 0.75, 0.35), dome); A = max(max(ball, jet), dome * 0.85); float fl = exp(-u * 14.0) * exp(-r * 0.4); c = mix(c, vec3(1.0, 0.95, 0.8), fl); A = max(A, fl); }
      col = vec4(c, clamp(A, 0.0, 1.0));` },
    // a bird of fire spreads its wings and rises
    phoenix: { w: 21, h: 17, y: 3.2, rise: 6.5, life: 1.6, free: true, fs: `
      float open = smoothstep(0.02, 0.24, t), flap = sin(t * 15.0) * 0.17 * open, x = abs(p.x) * 10.5, y = p.y * 8.5; vec3 c = vec3(0.0); float A = 0.0;
      for (int k = 0; k < 2; k++) { float fk = float(k); vec2 s = vec2(x - 0.5, y - 0.6 + fk * 0.5); float ang = atan(s.y, s.x), r = length(s), lo = -0.75 - fk * 0.25 - flap, hi = 1.12 + flap * 2.4 - fk * 0.5, u = (ang - lo) / (hi - lo); if (u > 0.0 && u < 1.0) { float n = 9.0 - fk * 2.0, i = floor(u * n), f = abs(fract(u * n) - 0.5) * 2.0, L = (3.2 + 6.4 * pow((i + 0.5) / n, 0.75)) * (0.35 + 0.65 * open) * (1.0 - 0.34 * fk), v = r / L, wide = sqrt(clamp(1.0 - pow(v, 5.0), 0.0, 1.0)) * mix(1.0, 0.72, v), in_ = smoothstep(0.0, 0.12, wide - f) * step(v, 1.0); vec3 g = mix(vec3(1.0, 0.93, 0.6), vec3(1.0, 0.45, 0.04), smoothstep(0.05, 0.6, v)); g = mix(g, vec3(0.85, 0.05, 0.02), smoothstep(0.55, 1.0, v)); g = mix(g, vec3(1.0, 0.85, 0.35), smoothstep(0.22, 0.05, wide - f) * 0.8 + smoothstep(0.12, 0.03, f) * 0.6); g *= 1.0 - fk * 0.25; c = mix(g, c, A); A = max(A, in_); } }
      for (int k = 0; k < 3; k++) { float fk = float(k), z = fk * 0.62 + sin(y * 0.9 + t * 9.0 + fk) * 0.3 * clamp(-y * 0.3, 0.0, 1.0), L = 7.4 - fk * 1.4, v = -y / L, q = abs(x - z * (0.5 + v)), w = 0.42 * sqrt(clamp(v * 6.0, 0.0, 1.0)) * (1.0 - pow(clamp(v, 0.0, 1.0), 3.0)), in_ = smoothstep(0.0, 0.12, w - q) * step(0.0, v) * step(v, 1.0); c = mix(c, mix(vec3(1.0, 0.8, 0.3), vec3(0.95, 0.12, 0.02), v), in_); A = max(A, in_); }
      float sx = p.x * 10.5, xb = sx - 0.6, body = length(vec2(x / 0.8, (y - 0.3) / 1.9)) - 1.0, neck = length(vec2((sx - 0.12) / 0.46, (y - 2.2) / 1.0)) - 1.0, head = length(vec2(sx - 0.15, (y - 3.05) * 1.1)) - 0.62, beak = max(-xb, max(xb - 1.2, abs(y - 3.0 + xb * 0.3) - 0.34 * (1.0 - xb / 1.2))), b = min(min(body * 0.8, neck * 0.5), min(head, beak)), in_ = smoothstep(0.06, -0.06, b);
      vec3 bc = mix(vec3(1.0, 0.55, 0.06), vec3(1.0, 0.95, 0.68), smoothstep(0.75, 0.0, abs(sx + 0.1))); bc = mix(bc, vec3(0.75, 0.1, 0.02), step(beak, 0.0) * step(0.0, xb)); bc = mix(bc, vec3(0.2, 0.0, 0.0), smoothstep(0.16, 0.1, length(vec2(sx - 0.3, y - 3.16)))); c = mix(c, bc, in_); A = max(A, in_);
      for (int k = 0; k < 3; k++) { float fk = float(k), u = (y - 3.35 + fk * 0.16) / (1.9 - fk * 0.35), q = abs(sx + 0.1 + fk * 0.18 + u * (0.35 + fk * 0.5) + u * u * (0.5 + fk * 0.25) - 0.18 * sin(t * 16.0 + u * 3.0) * u), cr = smoothstep(0.0, 0.07, 0.2 * (1.0 - u) + 0.03 - q) * step(0.0, u) * step(u, 1.0); c = mix(c, mix(vec3(1.0, 0.85, 0.35), vec3(1.0, 0.2, 0.03), u), cr * (1.0 - in_)); A = max(A, cr); }
      float burn = fb(vec2(p.x * 7.0, p.y * 5.0 - t * 7.0)); A *= smoothstep(0.0, 0.1, burn - smoothstep(0.62, 1.0, t) * 0.95 + 0.06); float glow = exp(-length(vec2(x * 0.5, y * 0.7)) * 0.6) * 0.5 * (1.0 - t) * smoothstep(1.0, 0.5, max(abs(p.x), abs(p.y))); col = vec4(mix(vec3(1.0, 0.45, 0.08), c, A), max(A, glow));` },
  };
  const showMat = (THREE, id) => { const s = SHOWS[id]; return new THREE.ShaderMaterial({
    uniforms: { at: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2(s.w, s.h) }, t: { value: 0 }, seed: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, ...(s.add ? { blending: THREE.AdditiveBlending } : {}),
    vertexShader: `uniform vec3 at; uniform vec2 size; varying vec2 vP; void main(){ vP = position.xy; vec4 c = viewMatrix * vec4(at, 1.0); vec3 up = ${s.free ? 'vec3(0.0, 1.0, 0.0)' : 'normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)'}, side = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
      gl_Position = projectionMatrix * vec4(c.xyz + side * position.x * size.x * 0.5 + up * ${s.free ? 'position.y * size.y * 0.5' : '(position.y * 0.5 + 0.5) * size.y'}, 1.0); }`,
    fragmentShader: `uniform float t, seed; varying vec2 vP; float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); } float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); } float fb(vec2 q){ return n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.3 + n2(q * 4.3 + 7.0) * 0.15; }
      void main(){ vec2 p = ${s.free ? 'vP' : 'vec2(vP.x, vP.y * 0.5 + 0.5)'}; vec4 col = vec4(0.0); ${s.fs} if (col.a < 0.004) discard; gl_FragColor = col; }` }); };      // (colours are written as they should look: no conversion)
  // emblems popping out of explosions, each with a ring running along the ground: fire(id, x, y, z, size), move(dt) every frame. At most six at once.
  // ready(ids): makes them while the page is loading (hidden) -> the pictures these effects need
  function pops(THREE, scene) {
    const list = [], shows = []; let geo = null, flat = null;
    const stage = id => { let q = shows.find(o => o.id === id && o.t >= 1); if (!q && shows.length < 6) { flat = flat || new THREE.PlaneGeometry(2, 2); q = { id, t: 1, mesh: new THREE.Mesh(flat, showMat(THREE, id)) }; q.mesh.frustumCulled = false; q.mesh.visible = false; q.mesh.renderOrder = 4; q.mesh.raycast = () => {}; scene.add(q.mesh); shows.push(q); } return q; };
    const play = (q, dt) => { const s = SHOWS[q.id], u = q.mesh.material.uniforms; q.t += dt / s.life; u.t.value = Math.min(0.999, q.t); u.at.value.set(q.x, q.y + ((s.y || 0) + (s.rise || 0) * q.t * (2 - q.t)) * q.size, q.z); if (q.t >= 1) q.mesh.visible = false; };
    const move = (p, dt) => {
      p.t += dt / 1.25; const t = Math.min(1, p.t), out = 1 - Math.pow(1 - Math.min(1, t * 2.6), 3), k = 1 + 0.16 * Math.sin(Math.min(1, t * 4) * Math.PI), gone = Math.max(0, (t - 0.62) / 0.38), s = p.size;
      p.face.scale.setScalar((0.8 + 5.4 * out) * k * s); p.face.position.y = p.y + (1.6 + 2.6 * out + 1.6 * t) * s; p.face.material.rotation = 0.22 * (1 - out); p.face.material.opacity = p.face.visible ? 1 - gone * gone : 0;
      p.ring.scale.setScalar((1 + 11 * out + 2 * t) * Math.min(1, s)); p.ring.material.opacity = 0.95 * (1 - t) * (1 - t); if (p.t >= 1) p.face.visible = p.ring.visible = false;
    };
    const make = map => {
      geo = geo || new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
      const p = { t: 1, face: new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })), ring: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true })) };
      p.face.raycast = p.ring.raycast = () => {}; p.face.visible = p.ring.visible = false; scene.add(p.face, p.ring); return p;
    };
    return {
      ready(ids) { for (const id of new Set(ids)) if (SHOWS[id]) stage(id); const maps = [...new Set(ids)].flatMap(id => (id === 'comic' ? comic(THREE) : [emblem(THREE, id)])).filter(Boolean); while (maps.length && list.length < 2) list.push(make(maps[0])); return maps; },
      fire(id, x, y, z, size = 1) {
        const map = id === 'comic' ? comic(THREE)[Math.floor(Math.random() * 3)] : emblem(THREE, id); if (!map) return; let p = list.find(q => q.t >= 1);
        if (!p) {
          if (list.length > 5) return; p = make(map); list.push(p);
        }
        p.t = 0; p.y = y; p.size = id === 'comic' ? size * 1.75 : size; p.face.material.map = map; p.face.material.needsUpdate = true; p.face.position.set(x, y, z); p.ring.position.set(x, Math.max(0.09, y + 0.09), z); p.ring.material.color.set(COLORS[id][1]); p.face.visible = !SHOWS[id]; p.ring.visible = true; move(p, 0);
        if (SHOWS[id]) { const q = stage(id); if (q) { q.t = 0; q.x = x; q.y = Math.max(0, y); q.z = z; q.size = size; q.mesh.material.uniforms.size.value.set(SHOWS[id].w * size, SHOWS[id].h * size); q.mesh.material.uniforms.seed.value = Math.random() * 50; q.mesh.visible = true; play(q, 0); } }
      },
      move(dt) { for (const p of list) if (p.t < 1) move(p, dt); for (const q of shows) if (q.t < 1) play(q, dt); },
    };
  }
  window.NRKillFeed = { html, ICON, FX, COLORS, emblem, pops };
})();
