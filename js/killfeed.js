// =====================================================================
// Kill feed cards: "Blaze [icon] Nova", drawn in the killer's kill feed effect (js/catalog.js feeds).
// Used by the race page (the feed itself) and the lobby inventory (previews).
//   NRKillFeed.html({ fx, killer: { name, color } | null, victim: { name, color }, extra })  -> HTML string
//   NRKillFeed.ICON.kills / .wins  -> small SVG icons for the scoreboard
//   NRKillFeed.pops(THREE, scene)  -> { fire(id, x, y, z, size), move(dt), ready(ids) }: the effect's emblem popping out of an explosion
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
@media (prefers-reduced-motion:reduce){.kf::before,.kf::after,.kf .ic{animation-duration:12s!important}}
`;
  const st = document.createElement('style'); st.id = 'nrKillFeedCss'; st.textContent = css; document.head.appendChild(st);

  const FX = ['standard', 'inferno', 'voltage', 'glitch', 'gold', 'nebula', 'blossom', 'frost', 'toxic', 'reaper', 'fireworks'];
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
  // emblems popping out of explosions, each with a ring running along the ground: fire(id, x, y, z, size), move(dt) every frame. At most six at once.
  // ready(ids): makes them while the page is loading (hidden) -> the pictures these effects need
  function pops(THREE, scene) {
    const list = []; let geo = null;
    const move = (p, dt) => {
      p.t += dt / 1.25; const t = Math.min(1, p.t), out = 1 - Math.pow(1 - Math.min(1, t * 2.6), 3), k = 1 + 0.16 * Math.sin(Math.min(1, t * 4) * Math.PI), gone = Math.max(0, (t - 0.62) / 0.38), s = p.size;
      p.face.scale.setScalar((0.8 + 5.4 * out) * k * s); p.face.position.y = p.y + (1.6 + 2.6 * out + 1.6 * t) * s; p.face.material.rotation = 0.22 * (1 - out); p.face.material.opacity = 1 - gone * gone;
      p.ring.scale.setScalar((1 + 11 * out + 2 * t) * s); p.ring.material.opacity = 0.95 * (1 - t) * (1 - t); if (p.t >= 1) p.face.visible = p.ring.visible = false;
    };
    const make = map => {
      geo = geo || new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
      const p = { t: 1, face: new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })), ring: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true })) };
      p.face.raycast = p.ring.raycast = () => {}; p.face.visible = p.ring.visible = false; scene.add(p.face, p.ring); return p;
    };
    return {
      ready(ids) { const maps = [...new Set(ids)].map(id => emblem(THREE, id)).filter(Boolean); while (maps.length && list.length < 2) list.push(make(maps[0])); return maps; },
      fire(id, x, y, z, size = 1) {
        const map = emblem(THREE, id); if (!map) return; let p = list.find(q => q.t >= 1);
        if (!p) {
          if (list.length > 5) return; p = make(map); list.push(p);
        }
        p.t = 0; p.y = y; p.size = size; p.face.material.map = map; p.face.material.needsUpdate = true; p.face.position.set(x, y, z); p.ring.position.set(x, Math.max(0.09, y + 0.09), z); p.ring.material.color.set(COLORS[id][1]); p.face.visible = p.ring.visible = true; move(p, 0);
      },
      move(dt) { for (const p of list) if (p.t < 1) move(p, dt); },
    };
  }
  window.NRKillFeed = { html, ICON, FX, COLORS, emblem, pops };
})();
