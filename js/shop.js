// =====================================================================
// Volts Shop (lobby only): spend Volts on bikes, outfits, companions, trails and kill effects. Full screen like the
// inventory: the goods on the left, your own biker on the right wearing whatever you tap. Trying on is free.
//   const shop = NRShop.create({ el, catalog, profile, esc, onLook, onEquip, onTab, onClose, onSignIn, onEarn })
//   shop.open(kind, id, to) / close() / isOpen() / tab()     to: where BACK leads ('the inventory'; the lobby if left out)
//   shop.trying()       – { kind: id } you are trying on
//   onLook()            – something was put on or taken off: draw the biker again
//   onEquip(kind, id)   – bought, or an owned item to use: goes into the profile
//   onSignIn / onEarn   – the guest / not-enough-Volts buttons
// Prices are in js/catalog.js. The server has the last word and takes the Volts (POST /api/shop).
// =====================================================================
(function () {
  'use strict';
  const TABS = [['bike', 'BIKES'], ['outfit', 'OUTFITS'], ['buddy', 'COMPANIONS'], ['trail', 'TRAILS'], ['feed', 'KILL FX']];
  const num = n => n.toLocaleString('en-US');
  const price = n => `<i class="vc"></i>${num(n)}`;
  window.NRShop = {
    create(opt) {
      const { el, catalog: C, profile, esc } = opt;
      let tab = 'bike', open = false, tryOn = {}, order = [], volts = null;       // volts: null = not signed in
      let asking = 0, busy = false, note = '';                                    // asking: when "are you sure" came up
      el.innerHTML = `
        <div class="inv-panel panel" role="dialog" aria-label="Volts Shop">
          <div class="inv-head"><button type="button" class="mini inv-back" title="Back to the lobby (Esc)">BACK</button><h2>VOLTS SHOP</h2><button type="button" class="mini shop-code">REDEEM CODE</button><div class="shop-cash"></div></div>
          <div class="inv-tabs">${TABS.map(([k, label]) => `<button type="button" class="inv-tab" data-tab="${k}">${label}</button>`).join('')}</div>
          <div class="inv-grid"></div>
          <div class="inv-info shop-bar"><div class="tx" aria-live="polite"></div><div class="acts"></div></div>
        </div>
        <div class="inv-label panel"><div class="inv-line">Tap anything to try it on</div><div class="hint">Drag to rotate</div></div>`;
      const $ = s => el.querySelector(s), theGrid = $('.inv-grid');
      const owns = (kind, id) => (window.NR && NR.owns ? NR.owns(kind, id) : C.free(kind, id));
      const feedCard = id => NRInventory.feedCard(id, profile);

      // not owned yet first, cheapest first (decided when the tab opens, so a card doesn't jump away when you buy it)
      const sort = () => { order = C.LISTS[tab].filter(x => x.price).sort((a, b) => owns(tab, a.id) - owns(tab, b.id) || a.price - b.price); };
      const tag = (kind, it) => (owns(kind, it.id) ? '<span class="price got">OWNED</span>' : `<span class="price${volts !== null && volts < it.price ? ' short' : ''}">${price(it.price)}</span>`);
      const cards = NRInventory.shelf(theGrid, { as: 'button', profile, esc, state: (kind, it) => ({ on: tryOn[kind] === it.id, title: it.desc, tag: tag(kind, it) }) });      // (they stay: js/inventory.js)
      function grid() {
        el.querySelectorAll('.inv-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
        cards.show(tab, order);
      }
      // the bar at the bottom: what you picked and the one thing you can do with it
      function bar() {
        $('.shop-cash').innerHTML = volts === null ? '' : `<i class="vc"></i>${num(volts)}`;
        const it = tryOn[tab] && C.item(tab, tryOn[tab]), tx = $('.tx'), acts = $('.acts');
        const say = (title, text) => { tx.innerHTML = `<b>${esc(title)}</b><span>${text}</span>`; };
        const btn = (act, label, cls = '') => `<button type="button" class="cb ${cls}" data-act="${act}"${busy ? ' disabled' : ''}>${label}</button>`;
        acts.innerHTML = '';
        if (!it) return say('Try it on for free', 'You get Volts from races, daily challenges and the Free Spin.');
        const mine = owns(tab, it.id), left = volts === null ? 0 : volts - it.price;
        if (mine) {
          say(it.name, note || esc(it.desc));
          acts.innerHTML = profile[tab] === it.id ? '<span class="using">IN USE</span>' : btn('use', 'USE IT');
        } else if (asking) {
          say(`Buy ${it.name} for ${num(it.price)} Volts?`, `You will have ${num(left)} Volts left.`);
          acts.innerHTML = btn('no', 'NO', 'soft') + btn('yes', busy ? 'BUYING…' : 'YES, BUY');
        } else {
          const short = volts !== null && left < 0;
          say(it.name, note || (short ? `You need ${num(-left)} more Volts for this one.` : esc(it.desc)));
          acts.innerHTML = volts === null ? btn('sign', 'SIGN IN TO BUY', 'gold') : short ? btn('earn', 'GET VOLTS', 'gold') : btn('buy', 'BUY ' + price(it.price));
        }
        if (tab === 'feed') tx.insertAdjacentHTML('beforeend', `<div class="kfbig">${feedCard(it.id)}</div>`);
      }
      const paint = () => { grid(); bar(); };
      function show(kind) { tab = kind; asking = 0; note = ''; sort(); paint(); theGrid.scrollTop = 0; opt.onTab && opt.onTab(kind); }
      function pick(id) {
        if (busy) return;
        asking = 0; note = ''; tryOn[tab] = id;
        grid(); bar(); NRInventory.waitFor(cards.card(id), opt.onLook(tab));
      }
      async function buy() {
        const kind = tab, it = C.item(kind, tryOn[kind]);
        busy = true; bar();
        let r, d;
        try {
          r = await fetch('/api/shop', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id: it.id, price: it.price }) });
          d = await r.json();
        } catch (e) { r = null; }
        busy = false; asking = 0;
        if (d && d.inventory) NRAccount.apply(d);                                  // the real balance and items, whatever the answer was
        // no answer: it may or may not have gone through. Trying again is safe, nobody pays twice for the same item.
        note = !r ? '<em>No answer from the server. Please try again.</em>' : r.ok ? 'It\'s yours!' : `<em>${esc(d && d.error || 'That did not work. Please try again.')}</em>`;
        if (r && r.ok) { opt.onEquip(kind, it.id); window.NRToast && NRToast(`${it.name} is yours!`, true); }
        if (open) paint();
      }
      const ACTS = {
        buy() { asking = performance.now(); bar(); },
        no() { asking = 0; bar(); },
        yes() { if (performance.now() - asking > 350) buy(); },                      // a double click on BUY is not a yes
        use() { opt.onEquip(tab, tryOn[tab]); note = ''; bar(); },
        sign: () => opt.onSignIn(), earn: () => opt.onEarn(),
      };

      $('.inv-tabs').addEventListener('click', e => { const b = e.target.closest('.inv-tab'); if (b && !busy) show(b.dataset.tab); });
      theGrid.addEventListener('click', e => { const p = e.target.closest('.pick'); if (p) pick(p.dataset.id); });
      $('.acts').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !busy) { ACTS[b.dataset.act](); const n = $('.acts .cb'); if (n) n.focus({ preventScroll: true }); } });
      $('.shop-code').addEventListener('click', () => window.NRGift && NRGift.open());
      $('.inv-back').addEventListener('click', () => api.close());
      addEventListener('keydown', e => {
        if (!open || e.key !== 'Escape' || busy || document.querySelector('.modal:not(.hidden),#acct.open,#uname.open')) return;      // a window on top closes first
        e.stopPropagation(); if (asking) ACTS.no(); else api.close();                  // (this key press is used up: BACK can lead to the inventory, which listens for it too)
      }, true);                                                                    // before that window closes itself
      // signed in / out, or the balance changed somewhere else
      addEventListener('nr:stats', e => { volts = e.detail ? e.detail.coins : null; if (open && !busy) paint(); });
      addEventListener('nr:account', () => { if (open && !busy) { asking = 0; note = ''; paint(); } });

      const api = {
        isOpen: () => open,
        tab: () => tab,
        trying: () => tryOn,
        open(kind, id, to = 'the lobby') {
          open = true; tryOn = {}; $('.inv-back').title = `Back to ${to} (Esc)`;
          el.classList.remove('hidden'); document.documentElement.classList.add('inv-open'); scrollTo(0, 0);
          show(kind || tab);
          if (id) { pick(id); const p = el.querySelector('.pick.on'); if (p) p.scrollIntoView({ block: 'nearest' }); }
        },
        close() {
          if (!open || busy) return;
          open = false; tryOn = {}; asking = 0;
          el.classList.add('hidden'); document.documentElement.classList.remove('inv-open');
          opt.onLook(); opt.onClose && opt.onClose();
        },
      };
      return api;
    },
  };
})();
