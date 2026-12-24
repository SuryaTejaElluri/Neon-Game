// =====================================================================
// Inventory screen (lobby only): full screen, item list on the left, the
// player's 3D biker on the right (the lobby page moves its camera).
//   const inv = NRInventory.create({ el, catalog, profile, esc, onPick, onTab, onClose })
//   inv.open() / inv.close() / inv.isOpen()
//   onPick(kind, id)  – player picked an item (kind: bike | rider | cap | outfit | trail | feed)
//   onLocked(kind, id) – tapped something they don't own (the page opens it in the Volts Shop)
//   onTab(kind)       – a tab was shown (the page frames the camera for it)
// To add a slot: add a tab here, a list in js/catalog.js and models in tools/workshop.
// =====================================================================
(function () {
  'use strict';
  const TABS = [
    { kind: 'bike',   label: 'BIKE',   ic: '', list: C => C.bikes },
    { kind: 'outfit', label: 'OUTFIT', ic: '', list: C => C.outfits },
    { kind: 'cap',    label: 'CAP',    ic: '', list: C => C.caps },
    { kind: 'trail',  label: 'TRAIL',  ic: '', list: C => C.trails },
    { kind: 'feed',   label: 'KILL FX', ic: '', list: C => C.feeds },
    { kind: 'rider',  label: 'RIDER',  ic: '', list: C => C.riders },
  ];
  // a kill feed card in that effect, "you" knocking out a rival (js/killfeed.js)
  const feedCard = (id, profile) => window.NRKillFeed ? NRKillFeed.html({ fx: id, killer: { name: 'YOU', color: profile.color || '#22d3ff' }, victim: { name: 'RIVAL', color: '#ff3b6b' } }) : '';
  // an item's picture (also used by the shop, js/shop.js)
  const rar = it => (it.rarity ? `<span class="rar ${it.rarity}">${it.rarity.toUpperCase()}</span>` : '');
  const picture = (kind, it, profile) => it.id === 'none' && kind !== 'outfit' ? '<div class="none">NONE</div>'
    : kind === 'feed' ? `<div class="kfp"><div class="kfs">${feedCard(it.id, profile)}</div></div>${rar(it)}`
    : it.swatch ? `<div class="swatch" style="background:${it.swatch}"></div>${rar(it)}`
    : `<img src="models/thumbs/${kind}-${it.id}.png" alt="" loading="lazy">${rar(it)}`;
  window.NRInventory = {
    feedCard, picture,
    create(opt) {
      const { el, catalog: C, profile, esc } = opt;
      let tab = 'bike', open = false;
      el.innerHTML = `
        <div class="inv-panel panel">
          <div class="inv-head"><button class="mini inv-back" title="Back to the lobby (Esc)">BACK</button><h2>INVENTORY</h2></div>
          <div class="inv-tabs">${TABS.map(t => `<button class="inv-tab" data-tab="${t.kind}">${t.label}</button>`).join('')}</div>
          <div class="inv-grid"></div>
          <div class="inv-info"><b></b><span></span></div>
        </div>
        <div class="inv-label panel"><div class="inv-line"></div><div class="hint">Drag to rotate</div></div>`;
      const $ = s => el.querySelector(s);
      const itemOf = (kind, id) => C[kind](id);
      // the signed-in player's own items (js/account.js sets NR.owns); guests have the free ones
      const owns = (kind, id) => id === 'none' || (window.NR && NR.owns ? NR.owns(kind, id) : C.free(kind, id));

      function render() {
        el.querySelectorAll('.inv-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
        const t = TABS.find(t => t.kind === tab), cur = profile[tab];
        // yours first, then what the shop has
        $('.inv-grid').innerHTML = t.list(C).slice().sort((a, b) => owns(tab, b.id) - owns(tab, a.id)).map(it => `
          <div class="pick${it.id === cur ? ' on' : ''}${owns(tab, it.id) ? '' : ' locked'}" data-id="${it.id}" title="${esc(owns(tab, it.id) ? it.desc : 'In the Volts Shop')}">
            ${picture(tab, it, profile)}${esc(it.name.toUpperCase())}${owns(tab, it.id) ? '' : `<span class="price"><i class="vc"></i>${it.price.toLocaleString('en-US')}</span>`}</div>`).join('');
        const it = itemOf(tab, cur);
        $('.inv-info b').textContent = it.name;
        $('.inv-info span').textContent = it.desc;
        $('.inv-info span').insertAdjacentHTML('beforeend', tab === 'feed' ? `<div class="kfbig">${feedCard(cur, profile)}</div>` : '');
        $('.inv-line').textContent = [C.bike(profile.bike).name, C.rider(profile.rider).name,
          profile.cap !== 'none' ? C.cap(profile.cap).name : '', profile.outfit !== 'none' ? C.outfit(profile.outfit).name : '', C.trail(profile.trail).name + ' trail'].filter(Boolean).join(' · ');
      }
      function show(kind) { tab = kind; render(); opt.onTab && opt.onTab(kind); }

      el.querySelector('.inv-tabs').addEventListener('click', e => { const b = e.target.closest('.inv-tab'); if (b) show(b.dataset.tab); });
      $('.inv-grid').addEventListener('click', e => {
        const p = e.target.closest('.pick'); if (!p || profile[tab] === p.dataset.id) return;
        if (!owns(tab, p.dataset.id)) { opt.onLocked && opt.onLocked(tab, p.dataset.id); return; }
        opt.onPick(tab, p.dataset.id); render();
      });
      $('.inv-back').addEventListener('click', () => api.close());
      addEventListener('keydown', e => { if (open && e.key === 'Escape') api.close(); });

      const api = {
        isOpen: () => open,
        tab: () => tab,
        open() { open = true; el.classList.remove('hidden'); document.documentElement.classList.add('inv-open'); scrollTo(0, 0); show(tab); },
        close() { if (!open) return; open = false; el.classList.add('hidden'); document.documentElement.classList.remove('inv-open'); opt.onClose && opt.onClose(); },
        refresh: render,
      };
      return api;
    },
  };
})();
