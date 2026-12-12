// =====================================================================
// Kill feed cards: "Blaze [icon] Nova", drawn in the killer's kill feed effect (js/catalog.js feeds).
// Used by the race page (the feed itself) and the lobby inventory (previews).
//   NRKillFeed.html({ fx, killer: { name, color } | null, victim: { name, color }, extra })  -> HTML string
//   NRKillFeed.ICON.kills / .wins  -> small SVG icons for the scoreboard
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
    crash: svg('M12 2.5l10 17.5H2zM11 9v6h2V9zm0 7.5v2h2v-2z', ' fill-rule="evenodd"'),
    kills: svg('<circle cx="12" cy="12" r="7.2" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
    wins: svg('M6 2.5h12v2.2h3.3v2.6c0 3-2.2 5.2-4.9 5.6A6 6 0 0 1 13.3 15v3.2h3.4v3.3H7.3v-3.3h3.4V15a6 6 0 0 1-3.1-2.1C4.9 12.5 2.7 10.3 2.7 7.3V4.7H6zm-1 4.7c0 1.3.8 2.4 1.9 2.9-.4-.9-.7-1.9-.8-2.9zm14 0h-1.1c-.1 1-.4 2-.8 2.9 1.1-.5 1.9-1.6 1.9-2.9z'),
  };
  const zap = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 40' preserveAspectRatio='none'><polyline points='0,21 10,9 19,27 31,11 41,31 53,15 64,25 76,6 88,29 99,12 111,26 120,19' fill='none' stroke='#d8f6ff' stroke-width='2.2' stroke-linejoin='bevel'/></svg>`);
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
`;
  const st = document.createElement('style'); st.id = 'nrKillFeedCss'; st.textContent = css; document.head.appendChild(st);

  const FX = ['standard', 'inferno', 'voltage', 'glitch', 'gold', 'nebula'];
  function html({ fx, killer, victim, extra = '' }) {
    if (!killer) {
      return `<div class="kf crash" style="--kc:${victim.color}"><i class="bar"></i><span class="n" style="color:${victim.color}">${esc(victim.name)}</span>${ICON.crash}<span class="tag">CRASHED</span></div>`;
    }
    const id = FX.includes(fx) ? fx : 'standard', prem = id !== 'standard';
    return `<div class="kf fx-${id}${prem ? ' prem' : ''}" style="--kc:${killer.color}"><i class="bar"></i>`
      + `<span class="n" style="color:${killer.color};--nc:${killer.color}">${esc(killer.name)}</span>${ICON[id]}`
      + `<span class="n" style="color:${victim.color};--nc:${victim.color}">${esc(victim.name)}</span>${extra}<i class="fl"></i></div>`;
  }
  window.NRKillFeed = { html, ICON, FX };
})();
