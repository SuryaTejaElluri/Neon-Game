// =====================================================================
// Coupons in the lobby: the golden tile on the left and the window where a code is redeemed. (The server decides: /api/coupon in server/auth.js;
// coupons are made and switched on and off in admin.html.)
// While a coupon is announced in the lobby (`shown`), the tile and the window say what it gives and how many are left. The code itself is never shown in
// the game, and the server doesn't tell it to the page either: the riders find it on Instagram and paste it here.
//   turbotrails.online/?gift=CODE     opens the window with that code: a link to post anywhere
//   NRGift.open(code)
// =====================================================================
(function () {
  'use strict';
  const side = document.getElementById('side'); if (!side) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), num = n => Number(n).toLocaleString('en-US'), INSTA = 'https://www.instagram.com/turbotrails99/';
  const BOX = id => `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#d81f6c"/></linearGradient></defs><g class="lid"><path d="M32 17C25 3 9 6 13 14c2 4 12 4 19 3zM32 17C39 3 55 6 51 14c-2 4-12 4-19 3z" fill="#ffd84a" stroke="#7a3d00" stroke-width="3" stroke-linejoin="round"/><rect x="5" y="16" width="54" height="13" rx="4" fill="url(#${id})" stroke="#6d0b38" stroke-width="3"/><rect x="26" y="16" width="12" height="13" fill="#ffd84a" stroke="#7a3d00" stroke-width="2.500"/></g><path d="M9 29h46v26a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="url(#${id})" stroke="#6d0b38" stroke-width="3"/><path d="M26 29h12v30H26z" fill="#ffd84a" stroke="#7a3d00" stroke-width="2.500"/></svg>`;

  const css = document.createElement('style');
  css.textContent = `
  #giftTile{grid-column:1/-1;width:auto;height:72px;flex-direction:row;justify-content:flex-start;gap:12px;padding:0 14px;text-align:left}
  #giftTile svg{width:44px;height:44px;flex:none;overflow:visible}#giftTile .tx{display:flex;flex-direction:column;min-width:0}#giftTile small{margin:0;white-space:nowrap}
  #giftTile.hot{color:#5a2a00;border-color:#fff3b8;background:linear-gradient(180deg,#ffe67a,#ffb52e);box-shadow:0 5px 0 #c97a08,0 0 26px rgba(255,200,70,.55)}
  #giftTile.hot b{text-shadow:0 1px 0 rgba(255,255,255,.5)}#giftTile.hot small{color:#8a4a00}
  #giftTile.hot::after{content:"";position:absolute;inset:0;border-radius:14px;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.75) 50%,transparent 60%) -160% 0/60% 100% no-repeat;animation:giftGlint 3.4s ease-in-out infinite;pointer-events:none}
  #giftTile.hot svg{animation:giftHop 3.4s ease-in-out infinite}
  @keyframes giftGlint{0%,55%{background-position:-160% 0}85%,100%{background-position:260% 0}}
  @keyframes giftHop{0%,60%,100%{transform:none}68%{transform:translateY(-6px) rotate(-7deg)}76%{transform:none}84%{transform:translateY(-3px) rotate(5deg)}}
  #giftWin .win{width:min(480px,100%);align-items:center;text-align:center;overflow:hidden auto}#giftWin .win .win-head{width:auto;align-self:stretch;position:relative;z-index:1}
  #giftWin .big{width:112px;height:112px;margin:-4px 0 -6px;overflow:visible}
  #giftWin .lead{font:400 24px/1.15 var(--candy);letter-spacing:.03em;color:var(--cInk)}#giftWin .lead em{font-style:normal;color:#d8761a}
  #giftWin .has{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
  #giftWin .has span{padding:9px 16px;border-radius:14px;background:#f2f7fd;border:3px solid var(--cGold);box-shadow:0 4px 0 var(--cEdge);font:400 19px var(--candy);letter-spacing:.03em;color:var(--cInk)}#giftWin .has small{display:block;font:600 12px "Segoe UI",system-ui,sans-serif;letter-spacing:0;color:var(--cMute)}
  #giftWin .left{width:100%}#giftWin .left i{display:block;height:14px;border-radius:8px;background:#dbe7f5;overflow:hidden}#giftWin .left i::before{content:"";display:block;height:100%;width:var(--w);border-radius:8px;background:linear-gradient(180deg,#ffd84a,#ff9a1f)}#giftWin .left b{display:block;margin-top:6px;font:400 16px var(--candy);letter-spacing:.03em;color:#c05d08}
  #giftWin form{display:flex;gap:10px;width:100%}
  #giftWin input{flex:1;min-width:0;height:54px;padding:0 16px;border-radius:16px;border:3px solid var(--cEdge);background:#fff;color:var(--cInk);font:400 24px var(--candy);letter-spacing:.1em;text-transform:uppercase;text-align:center;outline:none}#giftWin input:focus{border-color:var(--cBlue)}#giftWin input::placeholder{color:#b8c6dd;letter-spacing:.05em}
  #giftWin .cb{height:54px;font-size:21px}#giftWin .cb:disabled{filter:grayscale(.6) brightness(.95);cursor:wait}#giftWin .wide{width:100%}
  #giftWin .where{font:600 15px "Segoe UI",system-ui,sans-serif;color:var(--cInk)}#giftWin .where a{color:#c13584;font-weight:700}
  #giftWin .say{min-height:20px;font-size:14px;font-weight:600;color:var(--cMute)}#giftWin .say.bad{color:#d3222e}
  #giftWin .won .lead{font-size:34px}#giftWin .won{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%}#giftWin .won .nth{padding:5px 14px;border-radius:20px;background:var(--cInk);color:#ffe27a;font:400 16px var(--candy);letter-spacing:.06em}
  #giftWin .won .big .lid{animation:giftLid .7s .1s cubic-bezier(.3,1.5,.5,1) both;transform-origin:10% 90%}@keyframes giftLid{to{transform:translate(10px,-26px) rotate(24deg)}}
  #giftWin .won .has span{animation:giftPop .45s cubic-bezier(.3,1.7,.5,1) both;animation-delay:calc(.35s + var(--i)*.14s)}@keyframes giftPop{from{opacity:0;transform:translateY(-40px) scale(.4)}}
  #giftWin .bits{position:absolute;left:50%;top:190px;pointer-events:none}#giftWin .bits i{position:absolute;width:10px;height:16px;border-radius:2px;background:var(--c);animation:giftBit 1.7s cubic-bezier(.15,.7,.4,1) both;animation-delay:.25s}@keyframes giftBit{from{transform:none;opacity:1}70%{opacity:1}to{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}
  @media (max-width:760px) and (min-height:521px), (max-width:1100px) and (orientation:portrait){#giftTile{height:64px}}
  @media (max-height:520px) and (orientation:landscape){#giftTile{height:44px;gap:8px;padding:0 10px}#giftTile svg{width:28px;height:28px}#giftTile small{display:none}#giftWin .big{width:64px;height:64px}}
  @media (prefers-reduced-motion:reduce){#giftTile *,#giftTile::after,#giftWin *{animation:none!important}#giftWin .bits{display:none}#giftWin .won .big .lid{transform:translate(10px,-26px) rotate(24deg)}}`;
  document.head.appendChild(css);

  const tile = document.createElement('button'); tile.type = 'button'; tile.id = 'giftTile'; tile.className = 'tile'; tile.innerHTML = `${BOX('gGift1')}<span class="tx"><b>Redeem Code</b><small>Got a gift code?</small></span>`; side.appendChild(tile);
  const win = document.createElement('div'); win.id = 'giftWin'; win.className = 'modal hidden';
  win.innerHTML = `<div class="win panel" role="dialog" aria-labelledby="giftTitle" style="position:relative"><div class="win-head"><h2 id="giftTitle">REDEEM A CODE</h2><button class="xbtn" type="button" title="Close" aria-label="Close"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="in" style="display:contents"></div></div>`;
  document.body.appendChild(win); const body = win.querySelector('.in');

  let gift = null, signedIn = false, known = false, busy = false, code = '', wants = false;      // wants: a guest who pressed the button. The window comes back once he is signed in
  const fresh = () => gift && !gift.mine && gift.left > 0;
  function paintTile() {
    const on = !!fresh(); tile.classList.toggle('hot', on); tile.querySelector('small').textContent = on ? `Launch gift · ${num(gift.left)} left` : 'Got a gift code?';
  }
  async function refresh() {
    try { const d = await (await fetch('/api/coupon', { credentials: 'same-origin' })).json(); gift = d.gift; signedIn = !!d.signedIn; known = true; } catch (e) { /* (offline: the tile stays as it is) */ }
    paintTile(); return gift;
  }
  // Somebody has copied a whole comment: which word is the code? The one right after "code", with letters and digits in it, in capitals. Not a name (@) or a
  // tag (#), and not our own account, which stands in front of the comment
  function found(t) {
    const own = INSTA.split('/')[3].toUpperCase(); let best = '', most = -1, before = '';
    for (const raw of String(t || '').split(/\s+/)) {
      const w = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''), up = w.toUpperCase(), p = (/^code$/i.test(before) ? 4 : 0) + (/[A-Z]/.test(up) && /\d/.test(up) ? 3 : 0) + (/[A-Z]/.test(w) && w === up ? 2 : 0); before = w || before;
      if (w.length < 3 || w.length > 24 || /^[^A-Za-z0-9]*[@#]/.test(raw) || up === own || /^code$/i.test(w)) continue; if (p > most || (p === most && w.length > best.length)) { best = up; most = p; }
    }
    return best;
  }
  function paint(note = '', bad = false) {
    body.innerHTML = BOX('gGift2').replace('<svg', '<svg class="big"') + (fresh() ? `<div class="lead">The first <em>${num(gift.max)} riders</em> with our code get</div><div class="has">${gift.items ? `<span>EVERY ITEM IN THE SHOP<small>${gift.items} bikes, outfits, companions, trails and kill effects</small></span>` : ''}${gift.volts ? `<span>+${num(gift.volts)} VOLTS<small>straight to your account</small></span>` : ''}</div>
      <div class="left"><i style="--w:${Math.max(2, Math.round(gift.left / gift.max * 100))}%"></i><b>${gift.left === 1 ? 'Only 1 gift is left!' : `Only ${num(gift.left)} gifts are left`}</b></div>` : '<div class="lead">Type your code and get your gift</div>')
      + (signedIn ? `<form><input maxlength="24" placeholder="PASTE CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Your code" value="${esc(code)}"><button class="cb" type="submit"${busy ? ' disabled' : ''}>${busy ? '…' : 'REDEEM'}</button></form>` : `<button class="cb wide sign" type="button">SIGN IN TO REDEEM</button>`)
      + (fresh() ? `<div class="where">The code is on our Instagram: <a href="${INSTA}" target="_blank" rel="noopener">@${INSTA.split('/')[3]}</a></div>` : '')
      + `<div class="say${bad ? ' bad' : ''}" role="status">${esc(note || (signedIn ? '' : 'It is free. The gift goes to your account, so you keep it on every device.'))}</div>`;
    const f = body.querySelector('form'); if (f) { f.onsubmit = e => { e.preventDefault(); redeem(); }; const i = f.querySelector('input'); i.oninput = e => { code = e.target.value; }; i.onpaste = e => { const c = found((e.clipboardData || window.clipboardData).getData('text')); if (c) { e.preventDefault(); i.value = code = c; } }; }
    const s = body.querySelector('.sign'); if (s) s.onclick = () => { wants = true; close(); window.NRAccount && NRAccount.openSignIn(); };
  }
  function won(g) {
    const C = ['#ff4fa3', '#ffd34d', '#3fd6ff', '#62dd7e', '#a35cff', '#ff7a1f'];
    body.innerHTML = `<div class="won">${BOX('gGift3').replace('<svg', '<svg class="big"')}<div class="lead">IT'S ALL YOURS!</div><div class="has">${g.all ? `<span style="--i:0">${g.items ? num(g.items) + ' NEW ITEMS' : 'EVERY ITEM'}<small>everything in the shop belongs to you</small></span>` : ''}${g.volts ? `<span style="--i:1">+${num(g.volts)} VOLTS<small>added to your account</small></span>` : ''}</div><div class="nth">${g.nth <= g.max ? `RIDER ${num(g.nth)} OF ${num(g.max)}` : 'A BONUS GIFT, JUST FOR YOU'}</div><button class="cb wide" type="button">${g.all ? 'OPEN MY INVENTORY' : 'GREAT!'}</button></div>
      <div class="bits">${Array.from({ length: 34 }, (_, i) => { const a = Math.random() * 6.283, r = 120 + Math.random() * 190; return `<i style="--c:${C[i % 6]};--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r * .7 + 60)}px;--r:${Math.round(Math.random() * 900 - 450)}deg"></i>`; }).join('')}</div>`;
    body.querySelector('.cb').onclick = () => { close(); if (g.all) document.getElementById('openInv').click(); }; body.querySelector('.cb').focus({ preventScroll: true });
  }
  async function redeem() {
    if (busy) return; if (!code.trim()) return paint('Type your code first.', true); busy = true; paint(); let r, d;
    try { r = await fetch('/api/coupon', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }); d = await r.json(); } catch (e) { r = null; }
    busy = false; if (!r || !d) return paint('No answer from the server. Please try again: nobody gets charged twice, and your gift is safe.', true);
    if (!r.ok) { if (d.why === 'gone' || d.why === 'used') await refresh(); if (r.status === 401) signedIn = false; return paint(d.error || 'That did not work. Please try again.', true); }
    if (window.NRAccount && NRAccount.apply) NRAccount.apply({ inventory: d.inventory, stats: d.stats });
    if (d.got.items) { localStorage.setItem('nr_new_items', (+localStorage.getItem('nr_new_items') || 0) + d.got.items); dispatchEvent(new Event('nr:newitem')); }
    won(d.got); code = ''; refresh();
  }
  async function open(c) {
    wants = false; win.classList.remove('hidden'); code = c || code || ''; if (known) paint(); else body.innerHTML = '<div class="say">One moment…</div>';
    await refresh(); if (win.classList.contains('hidden') || busy || body.querySelector('.won')) return; paint(); const i = body.querySelector('input'); if (i && !code) i.focus({ preventScroll: true });
  }
  const close = () => { if (!busy) win.classList.add('hidden'); };
  tile.onclick = () => open(); win.querySelector('.xbtn').onclick = close; win.addEventListener('pointerdown', e => { if (e.target === win) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !win.classList.contains('hidden')) close(); });

  // from a link (?gift=CODE), and again once a guest who wanted to redeem has signed in
  let link = new URLSearchParams(location.search).get('gift'); if (link) { link = link.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24); try { const u = new URL(location.href); u.searchParams.delete('gift'); history.replaceState(null, '', u); } catch (e) {} }
  const quiet = () => !document.querySelector('.modal:not(.hidden),#acct.open,#uname.open,#hist.open') && !document.documentElement.matches('.in-room,.inv-open,.leaving') && !(window.NRLoader && NRLoader.active && NRLoader.active());
  function later(f, n = 0) { if (quiet()) return f(); if (n < 240) setTimeout(() => later(f, n + 1), 500); }          // (behind the loading screen, or while he picks his name: a little later)
  addEventListener('nr:account', async e => {
    await refresh(); if (!e.detail) return;
    if (link || wants) { const c = link || code; link = null; later(() => open(c)); }
  });
  refresh().then(() => { if (link && !signedIn) { const c = link; code = c; later(() => { if (!signedIn) { link = null; open(c); } }); } });
  setInterval(() => { if (!document.hidden && quiet()) refresh(); }, 60000);
  window.NRGift = { open, refresh, waiting: () => !!(link || wants) };        // waiting: this window comes first (js/tutorial.js)
})();
