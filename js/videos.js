// =====================================================================
// Free gifts for watching a video ad, in the lobby: the gift of the day (a few videos, and it is yours) and extra spins of the wheel (one video each).
// Only for signed-in riders. The server counts and gives (/api/videos in server/auth.js); who sees all this is switched in admin.html: nobody, only
// the admins, or everybody (and it is the same switch for the banner on the loading screens: js/loader.js, banner.html). It began as a test before Google AdSense (end of 2026). To take it out again: this file and its name in index.html, the "gifts
// for watching a video ad" part of server/auth.js, the Playgama line in ads.txt, and two places in privacy.html. Google's code and line are not part of it.
//   - The ads come from Playgama: https://wiki.playgama.com/playgama-ad/integration/standalone-sdk
//     Their kit is loaded only when a signed-in rider opens one of the two windows. ?pg_devtools in the address shows their test panel.
//   - Their rules: say what there is before he chooses, the gift stays in the game, never a gift for a click on an ad, never keep ads in stock.
//   - Not in Europe: there a visitor has to be asked before an ad partner may store anything (see privacy.html).
//   - On a computer where somebody tries out the game (localhost) a pretend video runs, so that no test ever counts as a view. ?video=none: there is no ad
//     right now, ?video=blocked: the kit can't be loaded
// =====================================================================
(function () {
  'use strict';
  const CLID = 'p_68bf8608-db08-4e65-a03c-55a84cc8cb43', KIT = 'https://playgama.com/ads/v0.3.js?clid=' + CLID;
  const LIVE = /^(www\.)?turbotrails\.online$/.test(location.hostname), TEST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), args = new URLSearchParams(location.search);
  const EUROPE = (() => { try { return /^(Europe|Arctic)\/|^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|^Asia\/(Nicosia|Famagusta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return false; } })();
  const side = document.getElementById('side'); if (!side || EUROPE || !(LIVE || TEST) || !window.NRSpin) return;
  const C = window.NRCatalog, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND = { bike: 'bike', outfit: 'outfit', buddy: 'companion', trail: 'trail', feed: 'kill effect' }, sleep = ms => new Promise(r => setTimeout(r, ms));
  const ICON = id => `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c79bff"/><stop offset="1" stop-color="#7a3cf0"/></linearGradient></defs><rect x="4" y="9" width="56" height="41" rx="10" fill="url(#${id})" stroke="#2c0f6b" stroke-width="3.500"/><path d="M24 19l18 10.500L24 40z" fill="#fff" stroke="#2c0f6b" stroke-width="2.500" stroke-linejoin="round"/><path d="M41 42h20v14a3 3 0 0 1-3 3H44a3 3 0 0 1-3-3z" fill="#ffd84a" stroke="#7a3d00" stroke-width="2.500"/><rect x="39" y="36" width="24" height="8" rx="2.500" fill="#ffe88a" stroke="#7a3d00" stroke-width="2.500"/><path d="M48.500 36h5v23h-5z" fill="#ff4f93" stroke="#7a3d00" stroke-width="1.500"/><path d="M51 36c-3-8-11-6-9-2 1 2 6 2 9 2zM51 36c3-8 11-6 9-2-1 2-6 2-9 2z" fill="#ff4f93" stroke="#7a3d00" stroke-width="1.500"/></svg>`;
  const PLAY = '<svg class="pl" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500l13 7.500-13 7.500z"/></svg>';
  // what the wheel gives, in per cent (its weights in js/catalog.js)
  const ODDS = (() => { const W = C.spinWheel, all = W.reduce((s, x) => s + x.weight, 0), of = f => Math.round(W.filter(f).reduce((s, x) => s + x.weight, 0) / all * 100); return `${of(x => x.type === 'volts')}% Volts, ${of(x => /^trail/.test(x.pool))}% trail, ${of(x => x.pool === 'outfit')}% outfit or companion, ${of(x => /^bike/.test(x.pool))}% bike, ${of(x => x.pool === 'legendary')}% any legendary item`; })();

  const css = document.createElement('style');
  css.textContent = `
  #vidTile{grid-column:1/-1;width:auto;height:72px;flex-direction:row;justify-content:flex-start;gap:12px;padding:0 14px;text-align:left}#vidTile svg{width:46px;height:46px;flex:none}#vidTile .tx{display:flex;flex-direction:column;min-width:0}#vidTile small{margin:0;white-space:nowrap}
  #vidTile.hot{border-color:#d9c2ff;background:linear-gradient(180deg,#a56bff,#6a35e0);box-shadow:0 5px 0 #431a9e,0 0 22px rgba(150,90,255,.4)}#vidTile.hot small{color:#eadfff}
  #vidWin .win{width:min(700px,100%);overflow:hidden auto;gap:14px;padding-bottom:14px;text-align:center}
  #vidWin .lead{font:600 17px/1.35 "Segoe UI",system-ui,sans-serif;color:#4a5b7c}
  #vidWin .two{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  #vidWin section{display:flex;flex-direction:column;align-items:center;gap:7px;padding:0 14px 16px;border-radius:20px;background:#f2f7fd;border:3px solid #dbe7f5;min-width:0}
  #vidWin .k{align-self:stretch;margin:0 -14px 4px;padding:7px 8px 8px;border-radius:16px 16px 0 0;background:linear-gradient(180deg,#a56bff,#7a3cf0);color:#fff;font:400 17px/1 var(--candy);letter-spacing:.06em;text-shadow:0 2px 0 #431a9e}#vidWin .sp .k{background:linear-gradient(180deg,var(--cGoldL),var(--cGold));text-shadow:0 2px 0 var(--cGoldD)}
  #vidWin .pic{width:min(210px,100%);aspect-ratio:16/10;border-radius:14px;overflow:hidden;display:grid;place-items:center;background:#1b2742;flex:none}#vidWin .pic.no{background:none}#vidWin .pic img{width:100%;height:100%;object-fit:cover}#vidWin .pic .sw{width:100%;height:100%}#vidWin .pic .kf{transform:scale(1.2)}#vidWin .pic>svg{width:auto;height:100%;max-width:100%}
  #vidWin b.nm{font:400 24px/1.1 var(--candy);letter-spacing:.03em;color:var(--cInk)}#vidWin .rar{font:400 13px/1 var(--candy);letter-spacing:.07em;color:#fff;background:#5b6b88;border-radius:7px;padding:4px 8px 5px}#vidWin .rar.rare{background:#2f7be0}#vidWin .rar.epic{background:#9b3be0}#vidWin .rar.legendary{background:linear-gradient(90deg,#ff9a1f,#ff3bd4)}
  #vidWin .pips{display:flex;gap:7px;margin:3px 0 1px}#vidWin .pips i{width:30px;height:14px;border-radius:8px;background:#d3dfee;box-shadow:inset 0 2px 0 rgba(30,60,110,.12)}#vidWin .pips i.on{background:linear-gradient(180deg,var(--cGreenL),var(--cGreen));box-shadow:none}#vidWin .pips i.now{animation:vidPip .7s cubic-bezier(.3,1.8,.5,1)}@keyframes vidPip{from{transform:scale(2.2);background:#ffd84a}}
  #vidWin section p{font:600 14.500px/1.35 "Segoe UI",system-ui,sans-serif;color:#4a5b7c;flex:1;text-wrap:balance}#vidWin .odds{font:500 11.500px/1.3 "Segoe UI",system-ui,sans-serif;color:var(--cMute)}
  #vidWin .cb,#spinWin .spin-vid .cb{height:52px;padding:0 10px;font-size:20px;display:flex;align-items:center;justify-content:center;gap:8px;flex:none}#vidWin .cb{width:100%}.pl{width:20px;height:20px;fill:currentColor;flex:none}#vidWin .cb:disabled,#spinWin .spin-vid .cb:disabled{color:#7b8cab;background:#d5e0ee;box-shadow:0 5px 0 #b9cbe3;text-shadow:none;filter:none}
  #spinWin .spin-vid{order:1;display:flex;flex-direction:column;align-items:center;gap:9px;max-width:100%}#spinWin .spin-vid.hidden{display:none}#spinWin .spin-vid .cb{min-width:240px;padding:0 22px}#spinWin .spin-vid small{font:600 14px/1.3 "Segoe UI",system-ui,sans-serif;color:#4a5b7c}#spinWin .spin-vid~.spin-note{order:3}
  /* it takes the place of the big button; when the next free spin comes is a line below it */
  #spinWin .win:has(.spin-vid:not(.hidden)) .spin-go{order:2;min-width:0;width:auto;height:auto;padding:0;margin:-6px 0 0;border:0;background:none!important;box-shadow:none!important;text-shadow:none;transform:none;color:var(--cMute)!important;font:500 13px/1.3 "Segoe UI",system-ui,sans-serif;letter-spacing:0;text-transform:none;opacity:1;filter:none}
  #spinWin .win:has(.spin-vid:not(.hidden)) .wheel-wrap{width:min(380px,78vw,max(150px,100vh - 330px))}
  #vidWin .say{min-height:21px;font:600 14.500px/1.4 "Segoe UI",system-ui,sans-serif;color:#1d7f3a}#vidWin .say.bad{color:#c2410c}#vidWin .foot{font:500 13px/1.35 "Segoe UI",system-ui,sans-serif;color:var(--cMute);text-wrap:balance}
  #vidWin .won{display:flex;flex-direction:column;align-items:center;gap:13px;padding:6px 0 4px}#vidWin .won .lead2{font:400 34px/1.1 var(--candy);letter-spacing:.03em;color:var(--cInk)}#vidWin .won .pic .kf{transform:scale(1.8)}#vidWin .won .pic{width:min(320px,90%);border:4px solid #ffcf4d;box-shadow:0 5px 0 var(--cGoldD);animation:vidWon .5s cubic-bezier(.3,1.7,.5,1) both}@keyframes vidWon{from{opacity:0;transform:scale(.4) rotate(-6deg)}}#vidWin .won .cb{max-width:340px}
  #vidTest{position:fixed;inset:0;z-index:3000;background:#05070f;color:#fff;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;font:600 18px "Segoe UI",system-ui,sans-serif}#vidTest b{font:400 44px var(--candy)}#vidTest button{position:absolute;right:20px;top:20px;width:52px;height:52px;border-radius:50%;border:2px solid #fff;background:none;color:#fff;font-size:24px;cursor:pointer}
  @media (max-width:1300px){#vidTile{height:64px}}@media (min-width:761px) and (max-height:700px) and (min-height:521px){#giftTile,#vidTile{height:54px!important}#vidTile svg,#giftTile svg{width:36px!important;height:36px!important}#side:has(#vidTile){gap:10px;transform:translateY(-57%)}}
  @media (min-width:761px) and (max-width:1210px) and (min-height:521px) and (max-height:700px) and (orientation:landscape){#side:has(#vidTile){top:88px;transform:none}#side:has(#vidTile) .tile{height:88px}#side:has(#vidTile) #giftTile,#side #vidTile{grid-column:span 1;height:54px!important;flex-direction:column;justify-content:center;gap:1px;padding:0;text-align:center}#side:has(#vidTile) #giftTile svg,#vidTile svg{width:26px!important;height:26px!important}#side:has(#vidTile) #giftTile b,#vidTile b{font-size:12px}#side:has(#vidTile) #giftTile small,#vidTile small{display:none}}
  @media (max-width:760px) and (min-height:521px),(max-width:1100px) and (orientation:portrait){#side:has(#vidTile) #giftTile,#vidTile{grid-column:span 2;height:64px;gap:8px;padding:0 9px}#vidTile svg,#side:has(#vidTile) #giftTile svg{width:36px;height:36px}#side:has(#vidTile) #giftTile small,#vidTile small{overflow:hidden;text-overflow:ellipsis}}
  @media (max-height:660px){#vidWin .win{gap:9px;padding-bottom:10px}#vidWin .pic{width:170px}#vidWin .say{min-height:0}}
  /* little room: the picture beside the words */
  @media (max-width:560px),(max-height:520px){#vidWin section{display:grid;grid-template-columns:120px minmax(0,1fr);gap:4px 12px;justify-items:start;text-align:left;padding-bottom:13px}#vidWin .k{grid-column:1/-1;justify-self:stretch;text-align:center}#vidWin .pic{width:120px;grid-row:span 4;align-self:center}#vidWin section b.nm{font-size:21px;align-self:end}#vidWin section .pic .kf{transform:scale(.8)}#vidWin section .rar{font-size:11px;letter-spacing:.04em;padding:4px 6px 5px;white-space:nowrap}#vidWin .pips i{width:22px;height:12px}#vidWin section p{font-size:13.500px}#vidWin .cb,#vidWin .odds{grid-column:1/-1}#vidWin .cb{margin-top:6px}#vidWin .lead{font-size:15px}}
  @media (max-width:560px){#vidWin .two{grid-template-columns:1fr;gap:12px}}
  @media (max-width:385px){#vidWin section{grid-template-columns:100px minmax(0,1fr);padding-left:11px;padding-right:11px}#vidWin .pic,#vidWin section .pic{width:100px}#vidWin section .pic .kf{transform:scale(.66)}#vidWin .k{margin:0 -11px 4px}#vidWin section .rar{font-size:9.500px;padding:3px 5px 4px}#vidWin .pips{gap:5px}#vidWin .pips i{width:19px}#spinWin .spin-vid .cb{font-size:17px;min-width:0}}
  /* a phone on its side */
  @media (max-height:520px) and (orientation:landscape){#side:has(#vidTile) #giftTile,#vidTile{grid-column:span 1;height:48px;flex-direction:column;justify-content:center;gap:1px;padding:0;text-align:center}#side:has(#vidTile) #giftTile svg,#vidTile svg{width:23px;height:23px}#side:has(#vidTile) #giftTile b,#vidTile b{font-size:11px}#vidTile small{display:none}#vidWin .lead,#vidWin .odds{display:none}#vidWin .win{gap:8px}#vidWin .cb{height:42px;font-size:17px}#vidWin section{padding-bottom:10px}#vidWin section b.nm{font-size:18px}#vidWin section p{font-size:12.500px}#vidWin .foot{font-size:12px}}
  #dblBar{position:fixed;z-index:3;top:88px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:13px;max-width:calc(100vw - 20px);padding:8px 9px 9px 12px;border-radius:20px;color:#fff;background:linear-gradient(180deg,#3a2380,#221257);box-shadow:inset 0 0 0 2px #a56bff,0 5px 0 #170b40,0 12px 26px rgba(10,0,50,.4);animation:dblIn .5s cubic-bezier(.2,1.35,.4,1) both;user-select:none;-webkit-user-select:none}
  #dblBar .coin{width:46px;height:46px;flex:none;filter:drop-shadow(0 3px 2px rgba(0,0,0,.35))}#dblBar .t{min-width:0}#dblBar .t b{display:block;font:400 21px/1.1 var(--candy,"Lilita One"),"Segoe UI",sans-serif;letter-spacing:.03em;white-space:nowrap}#dblBar .t b i{font-style:normal;color:#ffd23b}#dblBar .t small{display:block;margin-top:3px;font:600 13.5px/1.25 "Segoe UI",system-ui,sans-serif;color:#d9cbff}
  #dblBar .go{display:flex;align-items:center;gap:9px;border:0;border-radius:14px;padding:10px 13px 11px;cursor:pointer;font:400 18px/1 var(--candy,"Lilita One"),"Segoe UI",sans-serif;letter-spacing:.04em;white-space:nowrap;color:#5a2a00;background:linear-gradient(180deg,#ffe67a,#ffb52e);box-shadow:0 4px 0 #c97a08;transition:transform .08s,box-shadow .08s,filter .15s}#dblBar .go:hover{filter:brightness(1.06)}#dblBar .go:active{transform:translateY(3px);box-shadow:0 1px 0 #c97a08}#dblBar .go:disabled{cursor:default;filter:saturate(.5) brightness(.92)}#dblBar .go em{font-style:normal;padding:4px 7px 5px;border-radius:9px;color:#fff;background:#7a3cf0;box-shadow:inset 0 0 0 1.500px rgba(255,255,255,.5)}#dblBar .go svg{width:17px;height:17px;fill:currentColor}
  #dblBar .x{width:32px;height:32px;flex:none;display:grid;place-items:center;border:0;border-radius:10px;cursor:pointer;color:#cbb8ff;background:rgba(255,255,255,.1);font:700 15px/1 "Segoe UI",sans-serif}#dblBar .x:hover{color:#fff;background:rgba(255,255,255,.2)}#dblBar :is(.go,.x):focus-visible{outline:3px solid #fff;outline-offset:2px}#dblBar.won .coin{animation:dblHop .5s ease-in-out 3}#dblBar.won{box-shadow:inset 0 0 0 2px #ffd23b,0 5px 0 #170b40,0 0 34px rgba(255,200,60,.5)}
  html.in-room #dblBar{top:auto;bottom:60px;left:calc((100% - 382px)/2);animation-name:dblUp}html.inv-open #dblBar,html.leaving #dblBar{display:none}@keyframes dblIn{from{transform:translate(-50%,-140%)}}@keyframes dblUp{from{transform:translate(-50%,240%)}}@keyframes dblHop{50%{transform:translateY(-9px) scale(1.12)}}
  @media (max-height:520px) and (orientation:landscape){#dblBar{top:66px;padding:5px 7px 6px 9px;gap:9px}#dblBar .coin{width:34px;height:34px}#dblBar .t b{font-size:17px}#dblBar .t small{font-size:12px;margin-top:1px}#dblBar .go{padding:8px 10px 9px;font-size:15px}html.in-room #dblBar{top:auto;bottom:40px}html.in-room #dblBar .t small{display:none}}
  @media (max-width:1100px) and (orientation:landscape){html:not(.in-room) #dblBar{left:calc(50% + 44px)}}@media (max-width:900px) and (max-height:520px) and (orientation:landscape){#dblBar .t small,html.in-room #dblBar .t span{display:none}}
  @media (max-width:760px) and (min-height:521px),(max-width:1100px) and (orientation:portrait){#dblBar,html.in-room #dblBar{position:absolute;top:198px;bottom:auto;left:10px;right:10px;animation-name:dblIn;transform:none;max-width:none;justify-content:space-between;gap:9px;padding:7px 8px 8px 9px}#dblBar .coin{width:36px;height:36px}#dblBar .t{flex:1}#dblBar .t b{font-size:16.500px;white-space:normal}#dblBar .t small,#dblBar .t span{display:none}#dblBar .t b{font-size:20px}#dblBar .go{padding:9px 11px 10px;font-size:16px;gap:7px}#dblBar .x{width:28px;height:28px}@keyframes dblIn{from{transform:translateX(-110%)}}}
  @media (prefers-reduced-motion:reduce){#vidWin *,#dblBar,#dblBar *{animation:none!important}}`;
  document.head.appendChild(css);

  const tile = document.createElement('button'); tile.type = 'button'; tile.id = 'vidTile'; tile.className = 'tile'; tile.innerHTML = `${ICON('gVid1')}<span class="tx"><b>Free Gifts</b><small></small></span>`;
  const win = document.createElement('div'); win.id = 'vidWin'; win.className = 'modal hidden';
  win.innerHTML = `<div class="win panel" role="dialog" aria-labelledby="vidTitle"><div class="win-head"><h2 id="vidTitle">FREE GIFTS</h2><button class="xbtn" type="button" title="Close" aria-label="Close"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="in" style="display:contents"></div></div>`;
  document.body.appendChild(win); const body = win.querySelector('.in'), spinWin = document.getElementById('spinWin');
  const extra = document.createElement('div'); extra.className = 'spin-vid hidden'; extra.innerHTML = '<button class="cb gold" type="button"></button><small></small>'; const again = extra.firstChild; spinWin.querySelector('.spin-go').after(extra);

  let s = { on: false }, nextAt = 0, busy = '', wants = false, just = 0, sayT = '', sayBad = false;      // s: what the server says; busy: 'gift' or 'spin' while a video is on its way; just: the step that was made a moment ago
  const isOpen = () => !win.classList.contains('hidden'), any = () => s.on && s.signedIn && (!s.gift.done || s.spins.left > 0);
  const left = () => { const m = Math.max(0, Math.ceil((nextAt - Date.now()) / 60000)), h = Math.floor(m / 60); return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const set = d => { s = d && d.on ? d : { on: false }; nextAt = Date.now() + (s.next || 0); };

  // the same switch is for the banner on the loading screens (js/loader.js): there it has to be known at once, before anything is loaded (2: an admin, who
  // is told when there was no banner)
  const note = () => { try { localStorage.setItem('nr_banner', s.on ? s.admin ? '2' : '1' : '0'); } catch (e) { /* (then there is no banner) */ } };
  async function call(b) {
    const r = await fetch('/api/videos', { credentials: 'same-origin', ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(20000) } : {}), ...(b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {}) }), d = await r.json();
    if (!r.ok) { if (d.videos) set(d.videos); throw Object.assign(new Error(d.error || 'That did not work. Please try again.'), { said: true, status: r.status }); } return d;
  }
  async function refresh() { try { set(await call()); note(); } catch (e) { /* (offline: as it was) */ } paint(); offer(); if (isOpen() && !body.querySelector('.won')) draw(); }

  // ---- the ads
  let kit = null;
  function load() {
    if (TEST) return args.get('video') === 'blocked' ? Promise.reject(new Error('blocked')) : Promise.resolve(pretend);
    return kit || (kit = new Promise((yes, no) => {
      const el = document.createElement('script'); el.src = KIT; el.async = true; setTimeout(() => no(new Error('slow')), 20000); el.onerror = () => no(new Error('blocked'));
      el.onload = () => (window.pgAds ? window.pgAds.init({ gameId: 'turbo-trails' }).then(() => yes(window.pgAds), no) : no(new Error('blocked'))); document.head.appendChild(el);
    }).catch(e => { kit = null; throw e; }));
  }
  // -> an ad that is ready to show, or null: there is none right now (asked three times: the next answer is often a yes)
  async function ask() {
    for (let i = 0; ; i++) { const ad = await askOnce(i ? 5000 : 12000); if (ad || i > 1) return ad; await sleep(900); }
  }
  async function askOnce(patience) {
    const ad = await (await load()).requestOutOfPageAd('rewarded'); if (ad.state === 'ready') return ad; if (ad.state === 'empty') return null;
    return new Promise(r => { ad.addEventListener('ready', () => r(ad)); ad.addEventListener('empty', () => r(null)); setTimeout(() => r(null), patience); });
  }
  // shows it. -> was it watched to the end?
  const show = ad => new Promise(r => {
    let earned = false; const over = async () => { if (!earned) await sleep(350); document.documentElement.classList.remove('watching'); r(earned); };
    ad.addEventListener('rewarded', () => { earned = true; }); ad.addEventListener('closed', over); document.documentElement.classList.add('watching'); try { ad.show(); } catch (e) { over(); }
  });
  const pretend = { async requestOutOfPageAd() {
    const L = {}, fire = e => (L[e] || []).forEach(f => f()), ad = { state: 'loading', addEventListener(e, f) { (L[e] = L[e] || []).push(f); }, show() {
      if (ad.state !== 'ready') throw new Error('not ready'); ad.state = 'showing'; const el = document.createElement('div'); let n = 5; el.id = 'vidTest'; el.innerHTML = '<button type="button" aria-label="Close">&#10005;</button><b>TEST VIDEO</b><span></span><small>Here a real video ad plays on turbotrails.online</small>'; document.body.appendChild(el);
      const tick = () => { el.querySelector('span').textContent = n > 0 ? `Your gift comes in ${n}` : 'Done! Close it now.'; if (n-- === 0) { clearInterval(t); fire('rewarded'); } }, t = setInterval(tick, 1000); tick(); el.querySelector('button').onclick = () => { clearInterval(t); el.remove(); ad.state = 'closed'; fire('closed'); };
    } }; setTimeout(() => { ad.state = args.get('video') === 'none' ? 'empty' : 'ready'; fire(ad.state); }, 500); return ad;
  } };

  // ---- from the button to the gift
  const say = (t, bad = true) => { sayT = t; sayBad = bad; const el = body.querySelector('.say'); if (el) { el.textContent = t; el.classList.toggle('bad', bad); } NRSpin.note(t); };
  async function paid(ticket) {                             // the server gives it. A bad line must not cost a gift: it is tried again
    for (let i = 0; ; i++) try { return await call({ ticket }); } catch (e) { if (e.said && e.status < 500 || i > 3) throw e; await sleep(1200 * (i + 1)); }
  }
  async function watch(kind, from) {
    if (busy || !s.on) return; if (!s.signedIn) { wants = true; close(); window.NRAccount && NRAccount.openSignIn(); return; }
    busy = kind; say('', false); draw(); let d = null;
    try {
      const { ticket } = await call({ start: kind }), t0 = Date.now(), ad = await ask(); if (from.classList.contains('hidden')) return;                  // (he has left meanwhile)
      if (!ad) return say('There is no video right now. Please try again in a few minutes.');
      if (!await show(ad)) return say('The video was closed before its end, so there is no gift for it. Try again!');
      say('One moment, your gift is coming…', false); await sleep(3200 - Date.now() + t0); d = await paid(ticket);              // (the server believes in no video under three seconds)
    } catch (e) { say(e.said ? e.message : e.message === 'blocked' || e.message === 'slow' ? 'The video could not be loaded. If you use an ad blocker, switch it off for this page and try again.' : 'That did not work. Please check your connection and try again.'); return; } finally { busy = ''; draw(); paint(); }
    set(d.videos); if (kind === 'spin') { say('', false); close(); paint(); return NRSpin.turn(d); }
    if (window.NRAccount && NRAccount.apply) NRAccount.apply({ inventory: d.inventory, stats: d.stats });
    if (d.item) { localStorage.setItem('nr_new_items', (+localStorage.getItem('nr_new_items') || 0) + 1); dispatchEvent(new Event('nr:newitem')); won(d.item); }
    else { just = d.seen; draw(); just = 0; say(d.instead ? `+${d.volts + d.instead} Volts! That was today's gift.` : `+${d.volts} Volts! ${d.need - d.seen === 1 ? 'One more video' : d.need - d.seen + ' more videos'} and it is yours.`, false); }
    paint();
  }

  // ---- what one sees
  const label = it => { const x = C[it.kind](it.id); return `<span class="rar ${esc(x.rarity || '')}">${esc((x.rarity || '').toUpperCase())} ${KIND[it.kind].toUpperCase()}</span>`; };
  const WHEEL = () => { const w = document.querySelector('#spinTile svg'); return w ? w.outerHTML : ''; };
  function button(kind, label, open, cls = '') {
    return `<button class="cb ${cls}" type="button" data-w="${kind}"${busy || !open ? ' disabled' : ''}>${!open ? 'COME BACK TOMORROW' : !s.signedIn ? 'SIGN IN TO GET IT' : busy === kind ? 'LOADING…' : PLAY + label}</button>`;
  }
  function draw() {
    if (!isOpen()) return; const g = s.gift, n = s.spins.left; if (!s.on) return close();
    const more = g.done ? 0 : g.need - g.seen, name = g.id ? C[g.kind](g.id).name.toUpperCase() : `${g.volts} VOLTS`;
    body.innerHTML = `<div class="lead">Watch a short video ad and get something for your garage.</div><div class="two">
      <section class="gd"><div class="k">GIFT OF THE DAY</div>${g.done ? `<div class="pic no">${ICON('gVid2')}</div><b class="nm">YOU GOT IT!</b><p>A new gift comes in ${left()}.</p>` : `<div class="pic${g.id ? '' : ' no'}">${g.id ? NRSpin.picture(g.kind, g.id) : ICON('gVid2')}</div><b class="nm">${esc(name)}</b>${g.id ? label(g) : ''}<div class="pips" role="img" aria-label="${g.seen} of ${g.need} videos">${Array.from({ length: g.need }, (_, i) => `<i class="${i < g.seen ? 'on' : ''}${i === just - 1 ? ' now' : ''}"></i>`).join('')}</div><p>${g.seen ? `${more === 1 ? 'One more video' : more + ' more videos'} and it is yours.` : `Watch ${g.need} videos and it is yours.`} Each video also gives ${s.volts} Volts.</p>`}${button('gift', 'WATCH A VIDEO', !g.done)}</section>
      <section class="sp"><div class="k">SPIN AGAIN</div><div class="pic no">${WHEEL()}</div><b class="nm">ONE MORE SPIN</b><p>${n ? `One video, one more spin of the wheel. ${s.signedIn ? n + ' left today.' : s.spins.of + ' every day.'}` : `You had all ${s.spins.of} for today. New ones in ${left()}.`}</p><div class="odds">${ODDS}</div>${button('spin', 'WATCH AND SPIN', n > 0, 'gold')}</section></div>
      <div class="say${sayBad ? ' bad' : ''}" role="status">${esc(sayT)}</div><div class="foot">You choose if you want to see one. The videos are ads from our partner Playgama and help to pay for the game.</div>`;
    for (const b of body.querySelectorAll('[data-w]')) b.onclick = () => watch(b.dataset.w, win);
  }
  function won(it) {
    const x = C[it.kind](it.id); if (!isOpen()) return NRToast(`${x.name} is yours now!`, true);
    body.innerHTML = `<div class="won"><div class="lead2">IT'S YOURS!</div><div class="pic">${NRSpin.picture(it.kind, it.id)}</div><b class="nm">${esc(x.name.toUpperCase())}</b>${label(it)}<button class="cb" type="button">OPEN MY INVENTORY</button></div>`;
    const b = body.querySelector('.cb'); b.onclick = () => { close(); document.getElementById('openInv').click(); }; b.focus({ preventScroll: true });
  }
  function paint() {                                        // the button on the left, and the one below the wheel
    if (!s.on) { if (tile.isConnected) tile.remove(); } else if (!tile.isConnected) side.appendChild(tile);
    if (s.on) { tile.classList.toggle('hot', !s.signedIn || any()); text(tile.querySelector('small'), s.signedIn && !any() ? 'New ones in ' + left() : s.gift.seen ? `${s.gift.seen} of ${s.gift.need} videos` : 'Watch a video'); }
    const can = s.on && s.signedIn && s.spins.left > 0 && NRSpin.waits; extra.classList.toggle('hidden', !can);
    if (can) { const t = busy ? 'LOADING…' : `${PLAY}WATCH AND SPIN AGAIN`; if (extra.dataset.t !== t) again.innerHTML = extra.dataset.t = t; again.disabled = !!busy; text(extra.lastChild, `One short video ad, one more spin. ${s.spins.left} left today.`); if (LIVE && !spinWin.classList.contains('hidden')) load().catch(() => {}); }
  }
  // ---- back from a race: the Volts it paid, once more for an ad. A slim strip below the top bar: it covers nothing one needs and stops nobody. Its cross closes it (three
  // times in a day: then it doesn't come any more that day), and it is gone as soon as the next race starts
  const bar = document.createElement('div'); bar.id = 'dblBar'; bar.setAttribute('role', 'status'); let dbl = '', gain = 0;      // dbl: '' | 'wait' (the ad is on its way) | 'won'
  const today = () => new Date().toDateString(), nos = () => { try { const x = JSON.parse(localStorage.getItem('nr_dbl')) || {}; return x.day === today() ? x : { day: today(), n: 0, key: 0 }; } catch (e) { return { day: today(), n: 0, key: 0 }; } };
  const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#ffc93c" stroke="#8f5a00" stroke-width="1.600"/><circle cx="12" cy="12" r="7.800" fill="none" stroke="#ffe69a" stroke-width="1.200"/><path d="M13.600 4.300L7.300 13.200h4l-1.300 6.500 6.700-9h-4z" fill="#fff" stroke="#8f5a00" stroke-width="1" stroke-linejoin="round"/></svg>';
  function offer(line) {
    const d = s.on && s.signedIn && s.double, no = nos(); if (dbl === 'won') return;
    if (!dbl && (!d || no.key === d.key || no.n >= 3)) { bar.remove(); return; }
    if (!bar.isConnected) { if (window.NRLoader && NRLoader.active && NRLoader.active()) { setTimeout(offer, 400); return; } document.body.appendChild(bar); }      // (the loading screen first)
    const key = [d && d.volts, dbl, line].join(); if (bar.dataset.k === key) return; bar.dataset.k = key; const n = d ? d.volts : gain;
    bar.className = ''; bar.innerHTML = `${COIN}<div class="t"><b><span>YOU EARNED </span><i>${n} VOLTS</i></b><small>${line || `One short ad, and you get ${n} more.`}</small></div><button class="go" type="button"${dbl ? ' disabled' : ''}>${dbl ? 'LOADING…' : `${PLAY.replace(' class="pl"', '')}WATCH AN AD <em>x2</em>`}</button><button class="x" type="button" title="No, thanks" aria-label="No, thanks">&#10005;</button>`;
    const go = bar.querySelector('.go'); go.onclick = double; go.onpointerenter = () => { if (LIVE) load().catch(() => {}); };      // (their kit is only loaded for somebody who is about to press)
    bar.querySelector('.x').onclick = () => { const x = nos(); x.n++; x.key = d ? d.key : 0; try { localStorage.setItem('nr_dbl', JSON.stringify(x)); } catch (e) { /* (then it comes back next time) */ } dbl = ''; bar.remove(); };
  }
  async function double() {
    if (busy || dbl || !s.double) return; busy = 'double'; dbl = 'wait'; gain = s.double.volts; offer(); let d = null, why = '';
    try {
      const { ticket } = await call({ start: 'double' }), t0 = Date.now(), ad = await ask(); if (!bar.isConnected || document.documentElement.classList.contains('leaving')) return;      // (closed, or off to a race)
      if (!ad) why = 'No ad right now. Please try again in a minute.'; else if (!await show(ad)) why = 'The ad was closed before its end. Try again!'; else { await sleep(3200 - Date.now() + t0); d = await paid(ticket); }
    } catch (e) { why = e.said ? e.message : 'The ad could not be loaded. Do you use an ad blocker?'; } finally { busy = ''; dbl = d ? 'won' : ''; }
    if (!d) { bar.dataset.k = ''; if (bar.isConnected) offer(why); paint(); return; }
    set(d.videos); if (window.NRAccount && NRAccount.apply) NRAccount.apply({ inventory: d.inventory, stats: d.stats });
    bar.className = 'won'; bar.dataset.k = ''; bar.innerHTML = `${COIN}<div class="t"><b><i>+${d.doubled} VOLTS!</i></b><small>Now you have ${d.stats.coins} Volts.</small></div>`; if (!bar.isConnected) document.body.appendChild(bar); paint(); setTimeout(() => { dbl = ''; bar.remove(); }, 5000);
  }
  function open() { sayT = ''; win.classList.remove('hidden'); draw(); if (LIVE && any()) load().catch(() => {}); refresh(); }
  function close() { win.classList.add('hidden'); }
  tile.onclick = open; again.onclick = () => watch('spin', spinWin); win.querySelector('.xbtn').onclick = close; win.addEventListener('pointerdown', e => { if (e.target === win) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen() && !document.documentElement.classList.contains('watching')) close(); });
  const quiet = () => !document.querySelector('.modal:not(.hidden),#acct.open,#uname.open,#hist.open') && !document.documentElement.matches('.in-room,.inv-open,.leaving');
  async function back(n = 0) { if (!wants) return; if (quiet()) { wants = false; return open(); } if (n < 120) setTimeout(() => back(n + 1), 500); }                  // signed in for a gift: here it is again
  addEventListener('nr:account', async e => { await refresh(); if (e.detail) back(); });
  setInterval(() => { if (!document.hidden && s.on) { if (nextAt < Date.now()) refresh(); else paint(); } }, 5000);
  setInterval(() => { if (!document.hidden && !s.on) refresh(); }, 60000);                    // (switched on in the admin page while the lobby is open)
  if (LIVE && args.has('pg_devtools')) load().catch(() => {});
  refresh(); window.NRVideos = { open, paint, refresh };
})();
