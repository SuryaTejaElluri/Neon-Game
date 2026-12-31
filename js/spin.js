// =====================================================================
// Volts (in-game coins) counter + the daily Free Spin wheel, in the lobby.
// The server decides every prize (POST /api/spin); this file only shows the wheel
// turning to the segment it picked. Wheel segments live in js/catalog.js (spinWheel).
// =====================================================================
(function () {
  'use strict';
  const C = window.NRCatalog;
  const W = C.spinWheel, N = W.length, STEP = 360 / N;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, info) => (window.NRToast ? NRToast(m, info) : console.log(m));

  // the Volt coin: an amber disc with a lightning bolt
  let coinN = 0;
  const coin = size => {
    const id = 'vc' + (++coinN);
    return `<svg class="volt-ico" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#ff9a1f"/></linearGradient></defs>
      <circle cx="16" cy="16" r="15" fill="url(#${id})"/><circle cx="16" cy="16" r="11.5" fill="none" stroke="#b5600a" stroke-opacity=".45" stroke-width="1.5"/>
      <path d="M18 5 9 18h6l-2 9 9-13h-6z" fill="#fff" stroke="#b5600a" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  };

  const css = document.createElement('style');
  css.textContent = `
  #volts{display:none;align-items:center;gap:8px;height:42px;padding:0 14px 0 10px;font:700 16px var(--font);letter-spacing:.04em}
  #volts.on{display:flex}
  #volts small{font-size:10px;letter-spacing:.18em;color:var(--mute);font-weight:700}
  #volts.bump b{animation:vBump .5s ease}
  @keyframes vBump{40%{color:var(--amber);transform:scale(1.18)}}
  #volts b{display:inline-block}
  .spin .row2{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}
  .spin .when{font-size:12px;color:var(--mute);letter-spacing:.04em}
  .spin .when b{display:inline;font-size:12px;color:var(--text);letter-spacing:.06em}
  .spin .btn{padding:10px 18px;font-size:14px}
  .spin.ready{border-color:rgba(255,178,62,.5)}
  #spinWin .win{width:min(520px,100%);align-items:center;text-align:center}
  #spinWin .win-head{width:100%}
  .wheel-wrap{position:relative;width:min(380px,78vw,58vh);aspect-ratio:1;margin:4px auto 0}
  .wheel{position:absolute;inset:0;border-radius:50%;transition:transform 5.2s cubic-bezier(.1,.72,.08,1);will-change:transform}
  .wheel svg{width:100%;height:100%;display:block}
  .wheel-pin{position:absolute;left:50%;top:-6px;width:28px;height:34px;transform:translateX(-50%);z-index:2;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))}
  .wheel-hub{position:absolute;left:50%;top:50%;width:22%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;
    background:radial-gradient(circle at 50% 35%,#1b2b52,#070c1e);border:3px solid rgba(255,255,255,.85);display:grid;place-items:center;z-index:1}
  .wheel-hub svg{width:56%;height:56%}
  .spin-go{min-width:220px;justify-content:center;text-align:center}
  .spin-note{font-size:13px;color:var(--mute);min-height:18px}
  .prize{width:100%;display:flex;align-items:center;gap:16px;padding:14px;background:var(--ink2);border:1px solid var(--line);border-left:3px solid var(--amber);text-align:left;animation:pIn .35s ease}
  @keyframes pIn{from{opacity:0;transform:translateY(8px)}}
  .prize .pic{width:120px;flex:none;aspect-ratio:16/10;border-radius:2px;overflow:hidden;background:#1b2742;display:grid;place-items:center}
  .prize .pic img{width:100%;height:100%;object-fit:cover}
  .prize .pic .sw{width:100%;height:100%}
  .prize .pic .kf{transform:scale(.66)}
  .prize .k{font-size:11px;letter-spacing:.2em;color:var(--mute);font-weight:700}
  .prize b{display:block;font-size:22px;letter-spacing:.06em;margin:2px 0}
  .prize p{font-size:13px;color:#c6d2ec;line-height:1.4}
  .prize p em{font-style:normal;color:var(--amber);font-weight:700}
  .prize.legendary{border-left-color:#ff7a1f}.prize.epic{border-left-color:#a35cff}.prize.rare{border-left-color:#2f7be0}`;
  document.head.appendChild(css);

  // ---------------------------------------------------------------- wheel picture (SVG)
  function wheelSVG() {
    const R = 100, pt = (a, r) => [(Math.sin(a * Math.PI / 180) * r).toFixed(2), (-Math.cos(a * Math.PI / 180) * r).toFixed(2)];
    let s = `<svg viewBox="-104 -104 208 208"><circle r="103" fill="#070c1e"/><circle r="101" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="2"/>`;
    W.forEach((seg, i) => {
      const a0 = i * STEP, a1 = a0 + STEP, [x0, y0] = pt(a0, R - 4), [x1, y1] = pt(a1, R - 4), mid = a0 + STEP / 2;
      s += `<path d="M0 0L${x0} ${y0}A${R - 4} ${R - 4} 0 0 1 ${x1} ${y1}Z" fill="${seg.color}" stroke="#070c1e" stroke-width="1.5"/>`;
      s += `<path d="M0 0L${x0} ${y0}A${R - 4} ${R - 4} 0 0 1 ${x1} ${y1}Z" fill="url(#shine)" opacity=".5"/>`;
      // labels read outward from the centre
      s += `<g transform="rotate(${mid}) translate(0 ${-(R - 30)})">`
        + (seg.type === 'volts'
          ? `<text y="2" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-weight="700" font-size="17" fill="#fff">${esc(seg.label)}</text>
             <text y="13" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-weight="700" font-size="6.5" letter-spacing="1.2" fill="rgba(255,255,255,.85)">${esc(seg.sub)}</text>`
          : `<text y="1" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-weight="700" font-size="10.5" letter-spacing=".6" fill="#fff">${esc(seg.label)}</text>
             <text y="11" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-weight="700" font-size="6.5" letter-spacing="1" fill="rgba(255,255,255,.85)">${esc(seg.sub)}</text>`)
        + `</g>`;
    });
    for (let i = 0; i < N; i++) { const [x, y] = pt(i * STEP, R - 1); s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff"/>`; }
    s += `<defs><radialGradient id="shine" cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse"><stop offset=".25" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></radialGradient></defs></svg>`;
    return s;
  }

  // ---------------------------------------------------------------- DOM
  const vEl = document.createElement('div');
  vEl.id = 'volts'; vEl.className = 'panel'; vEl.title = 'Volts: earn them in races, daily challenges and the Free Spin';
  vEl.innerHTML = coin(22) + '<b>0</b><small>VOLTS</small><button class="plus" type="button" title="Get Volts" aria-label="Get Volts"></button>';
  const setB = document.getElementById('setBtn'); setB.parentNode.insertBefore(vEl, setB);

  // the Free Spin tile on the left: red "!" when your spin is ready, a countdown when it is not
  const tile = document.getElementById('spinTile'), badge = document.getElementById('spinBadge'), when = document.getElementById('spinWhen');

  const win = document.createElement('div');
  win.id = 'spinWin'; win.className = 'modal hidden';
  win.innerHTML = `<div class="win panel" role="dialog" aria-labelledby="spinTitle">
      <div class="win-head"><h2 id="spinTitle">FREE SPIN</h2><button class="xbtn" type="button" title="Close" aria-label="Close"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="wheel-wrap">
        <svg class="wheel-pin" viewBox="0 0 28 34"><path d="M2 2h24L14 32z" fill="#fff" stroke="#070c1e" stroke-width="2" stroke-linejoin="round"/><path d="M8 6h12l-6 16z" fill="#ff3fa4"/></svg>
        <div class="wheel">${wheelSVG()}</div>
        <div class="wheel-hub">${coin(40)}</div>
      </div>
      <div class="prize-slot" style="width:100%"></div>
      <button class="btn primary hero spin-go" type="button">Spin</button>
      <div class="spin-note"></div>
    </div>`;
  document.body.appendChild(win);
  const wheel = win.querySelector('.wheel'), go = win.querySelector('.spin-go'), note = win.querySelector('.spin-note'), slot = win.querySelector('.prize-slot');

  // ---------------------------------------------------------------- state
  let signedIn = false, ready = false, nextAt = 0, spinning = false, angle = 0, volts = 0;
  const fmt = ms => {
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
  };
  function paint() {
    const left = Math.max(0, nextAt - Date.now());
    if (signedIn && !ready && left === 0 && nextAt) { ready = true; }
    badge.classList.toggle('hidden', !(signedIn && ready));
    when.textContent = !signedIn ? 'Sign in' : ready ? 'Ready!' : fmt(left);
    if (!spinning) {
      go.disabled = !signedIn || !ready;
      go.textContent = !signedIn ? 'Sign in to spin' : ready ? 'Spin' : 'Next spin in ' + fmt(left);
    }
    if (window.NRVideos) NRVideos.paint();                    // (the button for an extra spin, js/videos.js)
  }
  setInterval(paint, 1000);
  function setVolts(n, bump) {
    volts = n | 0; vEl.querySelector('b').textContent = volts.toLocaleString();
    if (bump) { vEl.classList.remove('bump'); void vEl.offsetWidth; vEl.classList.add('bump'); }
  }
  async function refresh() {
    try {
      const r = await fetch('/api/spin', { credentials: 'same-origin' }); const d = await r.json();
      signedIn = !!d.signedIn; ready = !!d.ready; nextAt = Date.now() + (d.nextIn || 0);
      vEl.classList.toggle('on', signedIn);
      if (d.stats) setVolts(d.stats.coins);
    } catch (e) { signedIn = false; }
    paint();
  }
  addEventListener('nr:account', refresh);
  addEventListener('nr:stats', e => { if (e.detail) { const was = volts; setVolts(e.detail.coins, e.detail.coins > was && !spinning); } });
  refresh();

  // ---------------------------------------------------------------- open / spin
  const open = () => { slot.innerHTML = ''; note.textContent = ''; win.classList.remove('hidden'); paint(); };
  const close = () => { if (!spinning) win.classList.add('hidden'); };
  tile.onclick = () => (signedIn ? open() : window.NRAccount && NRAccount.openSignIn());
  vEl.querySelector('.plus').onclick = () => (signedIn && ready ? open() : NRChallenges.open());      // whatever gives Volts right now
  win.querySelector('.xbtn').onclick = close;
  win.addEventListener('pointerdown', e => { if (e.target === win) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !win.classList.contains('hidden')) close(); });

  go.onclick = async () => {
    if (spinning || !ready) return;
    spinning = true; go.disabled = true; go.textContent = 'Spinning...'; slot.innerHTML = ''; note.textContent = '';
    let d;
    try {
      const r = await fetch('/api/spin', { method: 'POST', credentials: 'same-origin', ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(15000) } : {}) });      // (no answer at all: it must not say "Spinning" for ever)
      d = await r.json();
      if (!r.ok) throw Object.assign(new Error(d.error || 'The spin failed. Try again.'), { d });
    } catch (e) {
      spinning = false;
      if (e.d && 'nextIn' in e.d) { ready = !!e.d.ready; nextAt = Date.now() + e.d.nextIn; }
      note.textContent = e.d ? e.message : 'No answer from the server. Please reload the page: if you won something, it is in your account already.'; paint(); return;
    }
    ready = false; nextAt = Date.now() + d.nextIn;
    await turn(d);
  };
  // the wheel turns to the prize the server picked: d = { prize, inventory, stats }
  async function turn(d) {
    if (!d || !d.prize) { spinning = false; return paint(); }
    spinning = true; go.disabled = true; go.textContent = 'Spinning...'; slot.innerHTML = ''; note.textContent = '';
    // land the middle of the winning segment under the pin, a little off-centre so it feels real
    const target = 360 - (d.prize.index * STEP + STEP / 2) + (Math.random() - 0.5) * STEP * 0.6;
    angle += 360 * 6 + ((target - angle) % 360 + 360) % 360;
    wheel.getBoundingClientRect();                      // (the window may have opened this very moment, for a spin from the gifts: without a look at where the wheel stands now, it jumps to its end instead of turning)
    wheel.style.transform = `rotate(${angle}deg)`;
    await new Promise(res => setTimeout(res, 5400));
    spinning = false;
    showPrize(d.prize);
    if (d.prize.type === 'item' && !d.prize.duplicate) {            // badge on the Inventory tile until it is opened
      localStorage.setItem('nr_new_items', (+localStorage.getItem('nr_new_items') || 0) + 1);
      dispatchEvent(new Event('nr:newitem'));
    }
    if (window.NRAccount && NRAccount.apply) NRAccount.apply({ inventory: d.inventory, stats: d.stats });
    setVolts(d.stats.coins, true);
    paint();
  }

  // what an item looks like, for a frame of 16 : 10
  function picture(kind, id) {
    const it = C[kind](id); return it.swatch ? `<div class="sw" style="background:${it.swatch}"></div>` : kind === 'feed' ? NRInventory.feedCard(id, {}) : `<img src="${NRInventory.src(kind, esc(id))}" alt="">`;
  }
  function showPrize(p) {
    let pic, kind, title, text, cls = '';
    if (p.type === 'volts') {
      pic = coin(64); kind = 'VOLTS'; title = '+' + p.volts + ' VOLTS'; text = 'Added to your balance.';
    } else {
      const it = C[p.kind](p.id), label = { bike: 'BIKE', outfit: 'OUTFIT', buddy: 'COMPANION', trail: 'TRAIL', feed: 'KILL EFFECT' }[p.kind];
      pic = picture(p.kind, p.id);
      kind = (it.rarity ? it.rarity.toUpperCase() + ' ' : '') + label; title = it.name.toUpperCase(); cls = it.rarity || '';
      text = p.duplicate ? `You already own this one, so it becomes <em>+${p.volts} Volts</em>.` : 'New! It is in your inventory now.';
    }
    slot.innerHTML = `<div class="prize ${cls}"><div class="pic">${pic}</div><div><div class="k">${esc(kind)}</div><b>${esc(title)}</b><p>${text}</p></div></div>`;
    toast(p.type === 'volts' ? `Free spin: +${p.volts} Volts` : p.duplicate ? `Free spin: duplicate, +${p.volts} Volts` : 'Free spin: you won ' + C[p.kind](p.id).name + '!', true);
  }
  // for the extra spins and gifts (js/videos.js)
  window.NRSpin = { picture, note: t => { note.textContent = t; }, turn: d => { open(); return turn(d); }, get waits() { return signedIn && !ready && !spinning; }, get busy() { return spinning; } };
})();
