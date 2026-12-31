// =====================================================================
// "How to play": a few cards with short clips of the real game, for riders who are new here.
//   Who sees them: guests, every time they open the game (not when they come back from a race); signed-in riders only until their third match.
//   Signing in makes them go away, and only signed-in riders get rewards: every card says so to a guest.
//   turbotrails.online/?tutorial      shows them to anybody (to have a look at them)
//   NRTutorial.open()
// The clips (assets/tutorial/*.mp4, 800 x 450, no sound) are filmed in the game itself. New ones: raise V, so that nobody keeps the old ones.
// =====================================================================
(function () {
  'use strict';
  if (window.NRTutorial) return;
  const V = '?1', DIR = 'assets/tutorial/', NEW = 3, KEEP = 'nr_tut_off';                                    // NEW: with fewer matches than that somebody is new
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, thrifty = !!(navigator.connection && navigator.connection.saveData), touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
  const key = (k, t = '') => `<span class="k"><kbd data-k="${k}">${k}</kbd>${t ? `<small>${t}</small>` : ''}</span>`;

  // press: [from, to, key] in seconds of the clip: the key on the card lights up while the rider in the clip presses it
  const CARDS = [
    { clip: 'about', h: 'Six riders, one winner', p: 'Race around the arena and be the last one still riding.' },
    { clip: 'trail', h: 'Your trail is a wall', p: 'Your bike leaves a wall of light behind it. Whoever rides into a trail is out. That goes for you too!' },
    { clip: 'steer', h: 'How to ride', p: touch ? 'Racing needs a keyboard. Open the game on a computer to ride!' : 'The arrow keys work too. Your bike never stops, so keep steering!', keys: key('W', 'Faster') + key('A', 'Left') + key('D', 'Right') + key('S', 'Brake'), press: [[0, 9, 'W'], [.43, 1.33, 'A'], [1.53, 2.97, 'D'], [3.1, 3.87, 'A']] },
    { clip: 'win', h: 'Cut them off', p: 'Get ahead of a rival and turn across their path. They hit your trail, and you get the knockout.' },
    { clip: 'jump', h: 'Fly over trails', p: `Ride up a ramp and you jump over everything below. ${key('Space')} does a flip up there: land it for a burst of speed!` },
    { clip: 'power', h: 'Grab a power', p: `Ride through a floating sign, then press ${key('E')} to use it. This one lets you ride straight through a trail.`, press: [[1.55, 2, 'E']] },
    { id: 'modes', h: 'Pick your game' },
    { id: 'sign', h: 'Sign in, get rewards', guest: true },
  ];
  const MODES = [['quick', 'Quick Play', 'Online, everyone for themselves'], ['practice', 'Practice', 'Learn against computer riders'], ['teams', 'Teams', '5 against 5'], ['dragon', 'Dragon', 'All together against a dragon'], ['friends', 'With Friends', 'Your own room with a code']];
  // the pictures on the reward card are the ones of the buttons in the lobby
  const GAINS = [['giftTile', 'Gift codes', 'Bikes, outfits and Volts for free'], ['spinTile', 'Free Spin', 'One spin every day'], ['dayTile', 'Daily challenges', 'Up to 200 Volts a day'], ['openShop', 'Volts for every race', 'Spend them in the shop']];

  const css = document.createElement('style');
  css.textContent = `
  #tutWin .win{--tw:640px;width:min(var(--tw),100%,calc((100vh - 350px) * 1.7));min-width:min(330px,100%);gap:0;padding-bottom:0;overflow:hidden auto;text-align:center}
  #tutWin .win-head{position:relative;z-index:2}#tutWin .win-head span{margin-left:auto;margin-right:6px;font:400 17px var(--candy);letter-spacing:.05em;color:#d8ebff}
  #tutWin .view{margin:-1px -22px 0;overflow:hidden;flex:none}#tutWin .row{display:flex;align-items:stretch;transition:transform .42s cubic-bezier(.25,.9,.3,1)}
  #tutWin .card{flex:0 0 100%;min-width:0;padding:0 22px;display:flex;flex-direction:column;align-items:center;visibility:hidden;transition:visibility 0s .42s}#tutWin .card.on{visibility:visible;transition-delay:0s}
  #tutWin .pic{position:relative;align-self:stretch;margin:0 -22px;aspect-ratio:16/9;background:#1c2f63 center/cover no-repeat;overflow:hidden;flex:none}
  #tutWin .pic video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .18s}#tutWin .pic video.on{opacity:1}
  #tutWin .tx{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:14px 0 10px;min-height:132px}
  #tutWin h3{font:400 30px/1.1 var(--candy);letter-spacing:.03em;color:var(--cInk);margin:0;text-wrap:balance}#tutWin p{max-width:30em;font:600 17px/1.4 "Segoe UI",system-ui,sans-serif;color:#4a5b7c;margin:0;text-wrap:balance}
  #tutWin .keys{display:flex;gap:14px;margin-top:2px}#tutWin .k{display:inline-flex;flex-direction:column;align-items:center;gap:5px;vertical-align:middle}#tutWin .k small{font:600 13px "Segoe UI",system-ui,sans-serif;color:var(--cMute)}
  #tutWin kbd{display:grid;place-items:center;width:46px;height:42px;border-radius:11px;background:#f4f8fd;border:2px solid #c9d8ec;box-shadow:0 4px 0 #b4c7e0;font:400 21px var(--candy);color:var(--cInk);transition:transform .07s,box-shadow .07s,background .07s}
  #tutWin p .k{transform:translateY(-3px)}#tutWin p kbd{width:34px;height:30px;font-size:17px;border-radius:9px;margin:0 3px;box-shadow:0 3px 0 #b4c7e0}#tutWin p kbd[data-k=Space]{width:66px;font-size:15px}
  #tutWin kbd.on{color:#fff;border-color:var(--cGreenD);background:linear-gradient(180deg,var(--cGreenL),var(--cGreen));box-shadow:0 0 0 transparent,0 0 14px rgba(59,201,93,.65);transform:translateY(4px)}
  #tutWin .full{justify-content:center;gap:12px;padding-top:16px;padding-bottom:10px}
  #tutWin .modes{flex:1;align-self:stretch;display:grid;grid-template-columns:repeat(6,1fr);grid-auto-rows:minmax(118px,1fr);gap:10px}
  #tutWin .modes button{position:relative;grid-column:span 2;min-width:0;padding:0;border:4px solid #fff;border-radius:18px;overflow:hidden;cursor:pointer;background:#1c2f63 50% 50%/cover no-repeat;box-shadow:0 0 0 2px #d5e2f2,0 5px 0 var(--cEdge);text-align:left;color:#fff;transition:transform .12s}
  #tutWin .modes button:nth-child(-n+2){grid-column:span 3}#tutWin .modes [data-m=dragon]{background-position:18% 50%}#tutWin .modes button:hover{transform:translateY(-2px)}#tutWin .modes button[aria-pressed=true]{border-color:var(--cGreen);box-shadow:0 5px 0 var(--cGreenD)}
  #tutWin .modes button::before{content:"";position:absolute;inset:30% 0 0;background:linear-gradient(180deg,transparent,rgba(6,14,44,.92))}
  #tutWin .modes button span{position:absolute;left:10px;right:10px;bottom:7px;font:600 12.500px/1.2 "Segoe UI",system-ui,sans-serif;color:#dfe9ff}#tutWin .modes button b{display:block;font:400 20px/1.15 var(--candy);letter-spacing:.03em;color:#fff;text-shadow:0 2px 0 rgba(0,10,40,.6)}
  #tutWin .modes button i{position:absolute;right:8px;top:8px;width:26px;height:26px;border-radius:50%;background:var(--cGreen);display:none;place-items:center}#tutWin .modes button[aria-pressed=true] i{display:grid}#tutWin .modes i svg{width:15px;height:15px;fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
  #tutWin .gains{flex:1;align-self:stretch;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(84px,1fr);gap:10px}
  #tutWin .gains div{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:18px;background:linear-gradient(180deg,#fffaf0,#fff0c9);border:3px solid #ffd76a;text-align:center}#tutWin .gains svg{width:70px;height:70px;flex:none;overflow:visible}
  #tutWin .gains b{display:block;font:400 19px/1.15 var(--candy);letter-spacing:.02em;color:var(--cInk)}#tutWin .gains small{display:block;margin-top:2px;font:600 13px/1.25 "Segoe UI",system-ui,sans-serif;color:#7a5a1c}
  #tutWin .big{width:100%;height:60px;font-size:24px;flex:none}
  #tutWin .nav{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0 18px;flex:none}#tutWin .nav .cb{min-width:128px;height:50px;font-size:20px}
  #tutWin .dots{display:flex;gap:4px}#tutWin .dots button{width:20px;height:26px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}#tutWin .dots button::before{content:"";width:10px;height:10px;border-radius:6px;background:#c6d6ea;transition:width .2s,background .2s}#tutWin .dots button.on::before{width:20px;background:var(--cBlue)}
  #tutWin .foot{display:flex;align-items:center;justify-content:center;gap:12px;min-height:54px;margin:0 -22px;padding:8px 18px 9px;background:linear-gradient(180deg,#fff6d8,#ffe9a8);border-radius:0 0 26px 26px;font:600 14.500px/1.3 "Segoe UI",system-ui,sans-serif;color:#6b4300;text-align:left;flex:none}
  #tutWin .foot.plain{background:#eef4fb;color:#4a5b7c}#tutWin .foot svg{width:32px;height:32px;flex:none;overflow:visible}
  #tutWin .foot button{flex:none;border:0;border-radius:12px;padding:8px 14px;font:400 15px var(--candy);letter-spacing:.04em;white-space:nowrap;cursor:pointer;color:#fff;background:linear-gradient(180deg,var(--cGoldL),var(--cGold));box-shadow:0 4px 0 var(--cGoldD);text-shadow:0 2px 0 var(--cGoldD);transform:translateY(-2px)}#tutWin .foot button:active{transform:translateY(2px);box-shadow:none}
  #tutWin .foot.plain button{color:var(--cInk);background:#d5e2f2;box-shadow:0 4px 0 #b4c7e0;text-shadow:none}
  #tutWin button:focus-visible{outline:3px solid var(--cInk);outline-offset:2px}
  @media (min-height:900px) and (min-width:800px){#tutWin .win{--tw:720px}}@media (min-height:1080px) and (min-width:1100px){#tutWin .win{--tw:800px}#tutWin h3{font-size:34px}#tutWin p{font-size:19px}}
  /* a low window (most laptops): the clip on the left, the words on the right */
  @media (max-height:790px) and (min-width:800px),(max-height:520px) and (orientation:landscape){
    #tutWin .win{--tw:980px;width:min(var(--tw),100%,calc((100vh - 222px) * 3))}#tutWin .card:not(.full){flex-direction:row;padding-right:0}#tutWin .pic{width:59%;margin:0 0 0 -22px}#tutWin .gains div{flex-direction:row;text-align:left;gap:14px;padding:8px 16px}#tutWin .gains svg{width:58px;height:58px}
    #tutWin .tx{min-height:0;padding:10px 24px;gap:14px}#tutWin h3{font-size:33px}#tutWin p{font-size:18px}#tutWin .keys kbd{width:54px;height:50px;font-size:25px}#tutWin .modes{grid-template-columns:repeat(5,1fr)}#tutWin .modes button,#tutWin .modes button:nth-child(-n+2){grid-column:auto}#tutWin .nav{padding-top:14px}#tutWin .win-head{padding-top:8px;padding-bottom:11px}}
  @media (max-height:590px){#tutWin .gains{grid-auto-rows:minmax(56px,1fr)}#tutWin .gains div{padding:3px 14px}#tutWin .gains svg{width:42px;height:42px}#tutWin .big{height:48px;font-size:21px}#tutWin .full{gap:9px;padding-top:10px}#tutWin h3{font-size:28px}}
  @media (max-height:520px) and (max-width:950px){#tutWin.modal{padding:8px}#tutWin .win{width:min(var(--tw),100%,calc((100vh - 160px) * 3.1))}#tutWin h3{font-size:22px}#tutWin p{font-size:14px;line-height:1.3}#tutWin .tx{padding:4px 14px;gap:7px}#tutWin .win-head{padding:4px 10px 7px 18px}#tutWin .win-head h2{font-size:19px}#tutWin .win .xbtn{width:30px;height:30px}
    #tutWin .nav{padding:8px 0 10px}#tutWin .nav .cb{height:38px;font-size:16px;min-width:100px;padding:8px 14px}#tutWin .foot{min-height:36px;padding:4px 14px 5px;font-size:12.500px}#tutWin .foot svg{width:22px;height:22px}#tutWin .foot button{padding:5px 10px;font-size:13px}#tutWin .keys kbd{width:36px;height:33px;font-size:17px}#tutWin .keys{gap:9px}
    #tutWin .full{gap:7px;padding-top:8px;padding-bottom:4px}#tutWin .modes{grid-auto-rows:minmax(92px,1fr)}#tutWin .modes button b{font-size:15px}#tutWin .modes button span{font-size:10.500px}#tutWin .gains{grid-auto-rows:minmax(50px,1fr);gap:6px}#tutWin .gains svg{width:34px;height:34px}#tutWin .gains b{font-size:15px}#tutWin .gains small{font-size:11px}#tutWin .gains div{padding:3px 10px}#tutWin .big{height:40px;font-size:18px}}
  @media (max-width:560px){#tutWin.modal{padding:10px}#tutWin .win{width:100%}#tutWin h3{font-size:26px}#tutWin p{font-size:16px}#tutWin .modes{grid-template-columns:1fr 1fr;grid-auto-rows:minmax(92px,1fr)}#tutWin .modes button,#tutWin .modes button:nth-child(2){grid-column:auto}#tutWin .modes button:first-child{grid-column:1/-1}#tutWin .modes button b{font-size:18px}
    #tutWin .gains{gap:8px}#tutWin .gains div{gap:4px;padding:8px 6px}#tutWin .gains svg{width:46px;height:46px}#tutWin .gains b{font-size:17px}#tutWin .nav .cb{min-width:92px;padding:12px 12px;font-size:18px}#tutWin .dots{gap:0}#tutWin .dots button{width:15px}#tutWin .dots button::before{width:8px;height:8px}#tutWin .dots button.on::before{width:14px}#tutWin .foot{font-size:13.500px;padding:8px 12px 9px;gap:9px}}
  @media (max-width:385px){#tutWin .modes{grid-auto-rows:minmax(82px,1fr)}#tutWin .modes button b{font-size:16px}#tutWin .modes button span{font-size:11.500px}#tutWin .nav .cb{min-width:76px;padding:11px 10px;font-size:17px;height:46px}#tutWin .dots button{width:12px}#tutWin .full{gap:9px;padding-top:12px}#tutWin .big{height:52px;font-size:21px}#tutWin .win-head{padding:8px 12px 11px 18px}#tutWin .nav{padding-bottom:13px}#tutWin .foot{font-size:12.500px;min-height:48px}}
  @media (prefers-reduced-motion:reduce){#tutWin .row,#tutWin .card,#tutWin .pic video{transition:none}}`;
  document.head.appendChild(css);

  const win = document.createElement('div'); win.id = 'tutWin'; win.className = 'modal hidden';
  win.innerHTML = `<div class="win panel" role="dialog" aria-labelledby="tutTitle"><div class="win-head"><h2 id="tutTitle">HOW TO PLAY</h2><span aria-live="polite"></span><button class="xbtn" type="button" title="Close" aria-label="Close"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="view"><div class="row"></div></div><div class="nav"><button class="cb soft back" type="button"></button><div class="dots"></div><button class="cb next" type="button"></button></div><div class="foot"></div></div>`;
  document.body.appendChild(win);
  const $ = s => win.querySelector(s), row = $('.row'), foot = $('.foot'), next = $('.next'), back = $('.back');

  let user = null, matches = 0, checked = false, at = 0, list = [], seen = false, before = null, raf = 0;       // user: signed in as; seen: the cards were open since this page was loaded
  const off = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || []; } catch (e) { return []; } };
  const never = () => { if (user) try { localStorage.setItem(KEEP, JSON.stringify([user.id, ...off().filter(i => i !== user.id)].slice(0, 30))); } catch (e) { /* (then they come once more) */ } };
  const canSign = () => { const b = document.getElementById('acctBtn'); return !!b && b.style.display !== 'none'; };           // (no accounts on a server without them)
  const isOpen = () => !win.classList.contains('hidden');
  const icon = id => { const s = document.querySelector(`#${id} svg`); return s ? s.outerHTML : ''; };

  // ---- the clips: fetched whole, the one on screen and the one after it, and played from memory. Not before the cards are open: the lobby comes first
  function load(c) {
    if (!c || !c.clip || c.want) return; c.want = true; c.pic.style.backgroundImage = `url(${DIR}${c.clip}.webp${V})`; if (thrifty) return;
    fetch(`${DIR}${c.clip}.mp4${V}`).then(r => { if (!r.ok) throw r; return r.blob(); }).then(b => {
      const v = c.v = document.createElement('video'); v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.disablePictureInPicture = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto';
      v.addEventListener('playing', () => v.classList.add('on')); v.src = URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' })); c.pic.appendChild(v);
      if (!isOpen()) return drop(c); if (list[at] === c) play(c); load(list[list.indexOf(c) + 1]);
    }).catch(() => { c.want = false; });                    // (the picture stays; the next look at this card tries again)
  }
  function drop(c) { const v = c.v; c.v = null; c.want = false; if (v) { v.pause(); v.remove(); const u = v.src; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); } }       // (gives the memory back)
  function play(c) {
    for (const o of list) if (o.v && o !== c) o.v.pause(); if (!c.v || calm) return;
    try { c.v.currentTime = 0; } catch (e) { /* (not ready yet: it starts at the front anyway) */ } const p = c.v.play(); if (p) p.catch(() => { /* (the browser saves power: the picture stays) */ });
  }
  function keys() {                                         // the keys on the card go down with the clip
    raf = 0; const c = list[at]; if (!isOpen() || !c.press) return; const t = c.v && !c.v.paused ? c.v.currentTime : -1;
    for (const k of c.el.querySelectorAll('kbd')) k.classList.toggle('on', c.press.some(([a, b, w]) => w === k.dataset.k && t >= a && t < b)); raf = requestAnimationFrame(keys);
  }

  // ---- the cards
  function build() {
    list = CARDS.filter(c => !c.guest || (!user && canSign())); row.innerHTML = ''; $('.dots').innerHTML = '';
    list.forEach((c, i) => {
      const el = c.el = document.createElement('section'); el.className = 'card' + (c.clip ? '' : ' full'); el.setAttribute('aria-label', c.h);
      if (c.clip) { el.innerHTML = `<div class="pic"></div><div class="tx"><h3>${c.h}</h3>${c.keys ? `<div class="keys">${c.keys}</div>` : ''}<p>${c.p}</p></div>`; c.pic = el.querySelector('.pic'); if (c.want) { c.pic.style.backgroundImage = `url(${DIR}${c.clip}.webp${V})`; if (c.v) c.pic.appendChild(c.v); } }      // (built anew while open)
      else if (c.id === 'modes') {
        el.innerHTML = `<h3>${c.h}</h3><div class="modes">${MODES.map(([m, n, t]) => `<button type="button" data-m="${m}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L20 7"/></svg></i><span><b>${n}</b>${t}</span></button>`).join('')}</div>`;
        el.onclick = e => { const b = e.target.closest('button'), t = b && document.querySelector(`#modes [data-mode=${b.dataset.m}]`); if (t) { t.click(); mark(); } };
      } else {
        el.innerHTML = `<h3>${c.h}</h3><div class="gains">${GAINS.map(([id, n, t]) => `<div>${icon(id)}<span><b>${n}</b><small>${t}</small></span></div>`).join('')}</div><button class="cb gold big" type="button">SIGN IN, IT'S FREE</button>`; el.querySelector('.big').onclick = signIn;
      }
      row.appendChild(el); const d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', `Card ${i + 1}: ${c.h}`); d.onclick = () => go(i); $('.dots').appendChild(d);
    });
  }
  const mark = () => { const s = document.querySelector('#modes [aria-selected=true]'); for (const b of win.querySelectorAll('.modes button')) b.setAttribute('aria-pressed', !!s && s.dataset.mode === b.dataset.m); };
  function paintFoot(last) {
    foot.className = 'foot' + (user || !canSign() ? ' plain' : ''); foot.style.display = !user && !canSign() ? 'none' : '';
    foot.innerHTML = user ? `<span>You see these cards until your third match.</span><button type="button">DON'T SHOW AGAIN</button>`
      : `${icon('giftTile')}<span>${last ? 'Guests can play too, but without rewards. Sign in to hide these cards.' : '<b>Only signed-in riders get rewards.</b> Sign in to hide these cards.'}</span>${last ? '' : '<button type="button">SIGN IN</button>'}`;
    const b = foot.querySelector('button'); if (b) b.onclick = user ? () => { never(); close(); if (window.NRToast) NRToast('Done. You find everything again under How to Play.', true); } : signIn;
  }
  function go(i) {
    at = Math.max(0, Math.min(list.length - 1, i)); const c = list[at], last = at === list.length - 1;
    row.style.transform = `translateX(${-100 * at}%)`; list.forEach((o, n) => { o.el.classList.toggle('on', n === at); o.el.inert = n !== at; });
    [...$('.dots').children].forEach((d, n) => { d.classList.toggle('on', n === at); d.setAttribute('aria-current', n === at ? 'step' : 'false'); }); $('.win-head span').textContent = `${at + 1} / ${list.length}`;
    back.textContent = at ? 'BACK' : 'SKIP'; next.textContent = !last ? 'NEXT' : touch ? 'GOT IT' : user || !canSign() ? 'PLAY NOW' : 'PLAY AS GUEST'; next.classList.toggle('soft', last && !user && canSign());
    if (c.id === 'modes') { mark(); for (const b of c.el.querySelectorAll('.modes button')) b.style.backgroundImage = `url(${DIR}mode-${b.dataset.m}.webp${V})`; }
    paintFoot(last && !user); load(c); play(c); if (c.v) load(list[at + 1]); if (c.press && !raf) keys();
  }
  function open(i = 0) {
    seen = true; before = document.activeElement; build(); win.classList.remove('hidden'); row.style.transition = 'none'; go(i); row.offsetWidth; row.style.transition = ''; next.focus({ preventScroll: true });
  }
  function close() { if (!isOpen()) return; win.classList.add('hidden'); list.forEach(drop); if (before && before.focus && document.contains(before)) before.focus({ preventScroll: true }); }
  // to the sign-in window; whoever closes it again without signing in is back on his card
  function signIn() {
    const i = at, box = document.getElementById('acct'); close(); if (window.NRAccount) NRAccount.openSignIn(); if (!box) return;
    const w = new MutationObserver(() => { if (box.classList.contains('open')) return; w.disconnect(); setTimeout(() => { if (!user && quiet()) open(i); }, 60); }); w.observe(box, { attributes: true, attributeFilter: ['class'] });
  }
  function done() { never(); close(); const p = document.getElementById('play'); if (!touch && p && !p.disabled) p.click(); }        // (the big button of the lobby, with the mode he picked)

  next.onclick = () => (at < list.length - 1 ? go(at + 1) : done()); back.onclick = () => (at ? go(at - 1) : close()); $('.xbtn').onclick = close;
  win.addEventListener('pointerdown', e => { if (e.target === win) close(); });
  let x0 = null, y0 = 0; const view = $('.view'); view.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  view.addEventListener('touchend', e => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0; x0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.4) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
  addEventListener('keydown', e => { if (!isOpen()) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1)); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen()) play(list[at]); });

  // into a room or off to a race: the cards are in the way
  new MutationObserver(() => { if (isOpen() && document.documentElement.matches('.in-room,.leaving')) close(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // ---- when: once the lobby stands there, nothing else is open and nobody is in a room or down in the article
  const quiet = () => !document.querySelector('.modal:not(.hidden),#acct.open,#uname.open,#hist.open') && !document.documentElement.matches('.in-room,.inv-open,.leaving') && !(window.NRLoader && NRLoader.active && NRLoader.active()) && !(window.NRGift && NRGift.waiting && NRGift.waiting()) && scrollY < 200;
  const asked = new URLSearchParams(location.search).has('tutorial');
  const fromRace = () => { const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; return /\/game\.html/.test(document.referrer) && !(n && n.type === 'reload'); };
  const wanted = () => checked && !seen && (asked || (!fromRace() && (user ? matches < NEW && !off().includes(user.id) : true)));
  function wait(n = 0) { if (!wanted()) return; if (quiet()) return open(); if (n < 1200) setTimeout(() => wait(n + 1), 500); }
  addEventListener('nr:stats', e => { if (e.detail) matches = e.detail.matches | 0; });
  addEventListener('nr:account', e => {
    const was = user; user = e.detail; if (!checked) return;
    if (user && !was && seen) { never(); if (isOpen()) close(); } else if (isOpen()) { build(); go(Math.min(at, list.length - 1)); }          // signed in: that is what makes them go away
  });
  addEventListener('nr:checked', () => { checked = true; if (!wanted()) return; new Image().src = `${DIR}${CARDS[0].clip}.webp${V}`; wait(); }, { once: true });       // the saved login has been looked at (js/account.js)
  window.NRTutorial = { open, close };
})();
