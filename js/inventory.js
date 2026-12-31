// =====================================================================
// Inventory screen (lobby only): full screen, item list on the left, the
// player's 3D biker on the right (the lobby page moves its camera).
//   const inv = NRInventory.create({ el, catalog, profile, esc, onPick, onTab, onClose })
//   inv.open() / inv.close() / inv.isOpen()
//   onPick(kind, id)  – player picked an item (kind: bike | rider | outfit | buddy | trail | feed). May return a promise: when the biker wears it
//   onLocked(kind, id) – tapped something they don't own (the page opens it in the Volts Shop)
//   onTab(kind)       – a tab was shown (the page frames the camera for it)
// To add a slot: add a tab here, a list in js/catalog.js and models in tools/workshop.
// =====================================================================
(function () {
  'use strict';
  const TABS = [
    { kind: 'bike',   label: 'BIKE',   list: C => C.bikes },
    { kind: 'outfit', label: 'OUTFIT', list: C => C.outfits },
    { kind: 'buddy',  label: 'COMPANION', list: C => C.buddies },
    { kind: 'trail',  label: 'TRAIL',  list: C => C.trails },
    { kind: 'feed',   label: 'KILL FX', list: C => C.feeds },
    { kind: 'rider',  label: 'RIDER',  list: C => C.riders },
  ];
  const V = '?1';                                              // change it when a picture in models/thumbs/ changes: browsers keep them for a week (server/server.js)
  const src = (kind, id) => {
    const replaced = kind === 'buddy' && ['robo', 'boo', 'hoot', 'koi', 'oni', 'grim', 'ember', 'drake'].includes(id);
    return `models/thumbs/${kind}-${id}.webp${replaced ? '?2' : V}`;
  };
  // a kill feed card in that effect, "you" knocking out a rival (js/killfeed.js)
  const feedCard = (id, profile) => window.NRKillFeed ? NRKillFeed.html({ fx: id, killer: { name: 'YOU', color: profile.color || '#22d3ff' }, victim: { name: 'RIVAL', color: '#ff3b6b' } }) : '';
  // an item's picture. (sync: it is painted together with its card, never a moment later)
  const rar = it => (it.rarity ? `<span class="rar ${it.rarity}">${it.rarity.toUpperCase()}</span>` : '');
  const picture = (kind, it, profile) => it.id === 'none' && kind !== 'outfit' ? '<div class="none">NONE</div>'
    : kind === 'feed' ? `<div class="kfp"><div class="kfs">${feedCard(it.id, profile)}</div></div>${rar(it)}`
    : it.swatch ? `<div class="swatch" style="background:${it.swatch}"></div>${rar(it)}`
    : `<img src="${src(kind, it.id)}" alt="" decoding="sync">${rar(it)}`;

  // ---------------- The cards of a list (here and in the shop). A card is made once and then stays: picking, buying or signing in only
  // changes what is different about it. (Making the list anew took every picture off the screen until the browser had it back, and
  // all kill effects flashed at once.)
  //   const shelf = NRInventory.shelf(grid, { as: 'button', profile, esc, state(kind, item) -> { on, locked, title, tag } })     tag: the HTML of its price
  //   shelf.show(kind, items)      these cards, in this order; what is new about them is painted
  //   shelf.ready(kind, items)     makes them ahead, so that their pictures are there when the tab is opened
  //   shelf.card(id)
  function shelf(grid, { as = 'div', profile, esc, state }) {
    const kept = {}; let color = profile.color;
    function make(kind, it) {
      const el = document.createElement(as); if (as === 'button') el.type = 'button';
      el.className = 'pick'; el.dataset.id = it.id; el.innerHTML = `${picture(kind, it, profile)}${esc(it.name.toUpperCase())}`; return el;
    }
    function paint(el, kind, it) {
      const { on, locked, title, tag = '' } = state(kind, it);
      el.classList.toggle('on', !!on); el.classList.toggle('locked', !!locked); if (el.title !== title) el.title = title;
      if ((el.tag || '') !== tag) { el.tag = tag; const t = el.querySelector('.price'); if (t) t.remove(); el.insertAdjacentHTML('beforeend', tag); }
    }
    function ready(kind, items) {
      if (color !== profile.color) { color = profile.color; delete kept.feed; }          // (those show your colour)
      const by = kept[kind] || (kept[kind] = new Map());
      return items.map(it => { let el = by.get(it.id); if (!el) by.set(it.id, el = make(kind, it)); paint(el, kind, it); return el; });
    }
    return {
      ready,
      show(kind, items) { const els = ready(kind, items); if (els.length !== grid.children.length || els.some((e, i) => e !== grid.children[i])) grid.replaceChildren(...els); },
      card: id => [...grid.children].find(e => e.dataset.id === id) || null,
    };
  }

  // a card waits (a small ring turns on it) while its model is still on the way. job: a promise, or nothing
  function waitFor(card, job) {
    if (!card || !job || !job.then) return;
    const t = setTimeout(() => card.classList.add('wait'), 160), off = () => { clearTimeout(t); card.classList.remove('wait'); }; job.then(off, off);
  }

  window.NRInventory = {
    feedCard, picture, shelf, src, waitFor,
    create(opt) {
      const { el, catalog: C, profile, esc } = opt;
      let tab = 'bike', open = false, was = null; const top = {};      // top: how far each tab was scrolled down; was: what he used when it was closed
      el.innerHTML = `
        <div class="inv-panel panel">
          <div class="inv-head"><button class="mini inv-back" title="Back to the lobby (Esc)">BACK</button><h2>INVENTORY</h2></div>
          <div class="inv-tabs">${TABS.map(t => `<button class="inv-tab" data-tab="${t.kind}">${t.label}</button>`).join('')}</div>
          <div class="inv-grid"></div>
          <div class="inv-info"><b></b><span></span></div>
        </div>
        <div class="inv-label panel"><div class="inv-line"></div><div class="hint">Drag to rotate</div></div>`;
      const $ = s => el.querySelector(s), grid = $('.inv-grid');
      const itemOf = (kind, id) => C[kind](id);
      // the signed-in player's own items (js/account.js sets NR.owns); guests have the free ones
      const owns = (kind, id) => id === 'none' || (window.NR && NR.owns ? NR.owns(kind, id) : C.free(kind, id));
      const cards = shelf(grid, { profile, esc, state(kind, it) {
        const mine = owns(kind, it.id);
        return { on: it.id === profile[kind], locked: !mine, title: mine ? it.desc : 'In the Volts Shop', tag: mine || !it.price ? '' : `<span class="price"><i class="vc"></i>${it.price.toLocaleString('en-US')}</span>` };
      } });
      // yours first, then what the shop has
      const listOf = kind => TABS.find(t => t.kind === kind).list(C).slice().sort((a, b) => owns(kind, b.id) - owns(kind, a.id));

      let told = '';                                            // what the box at the bottom shows (a kill effect plays there: only when it is a new one)
      function render() {
        el.querySelectorAll('.inv-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
        cards.show(tab, listOf(tab));
        const cur = profile[tab], it = itemOf(tab, cur), what = tab + cur + profile.color;
        if (what !== told) {
          told = what; $('.inv-info b').textContent = it.name; $('.inv-info span').textContent = it.desc;
          $('.inv-info span').insertAdjacentHTML('beforeend', tab === 'feed' ? `<div class="kfbig">${feedCard(cur, profile)}</div>` : '');
        }
        $('.inv-line').textContent = [C.bike(profile.bike).name, C.rider(profile.rider).name,
          profile.outfit !== 'none' ? C.outfit(profile.outfit).name : '', profile.buddy !== 'none' ? C.buddy(profile.buddy).name : '', C.trail(profile.trail).name + ' trail'].filter(Boolean).join(' · ');
      }
      function show(kind) {
        tab = kind; render(); grid.scrollTop = top[kind] || 0;
        const c = top[kind] === undefined && cards.card(profile[kind]);                  // the first time: down to the one you use
        if (c) { const low = c.getBoundingClientRect().bottom - grid.getBoundingClientRect().bottom + 8; if (low > 8) grid.scrollTop = low; }
        opt.onTab && opt.onTab(kind);
      }

      el.querySelector('.inv-tabs').addEventListener('click', e => { const b = e.target.closest('.inv-tab'); if (b) { top[tab] = grid.scrollTop; show(b.dataset.tab); } });
      grid.addEventListener('click', e => {
        const p = e.target.closest('.pick'); if (!p || profile[tab] === p.dataset.id) return;
        if (!owns(tab, p.dataset.id)) { opt.onLocked && opt.onLocked(tab, p.dataset.id); return; }
        const job = opt.onPick(tab, p.dataset.id); render(); waitFor(p, job);
      });
      $('.inv-back').addEventListener('click', () => api.close());
      addEventListener('keydown', e => { if (open && e.key === 'Escape') api.close(); });
      for (const what of ['nr:account', 'nr:stats']) addEventListener(what, () => { if (open) render(); });      // signed in or out, something won

      const api = {
        isOpen: () => open,
        tab: () => tab,
        open(kind) {
          if (open) return; open = true; el.classList.remove('hidden'); document.documentElement.classList.add('inv-open'); scrollTo(0, 0);
          if (kind) tab = kind; if (was !== profile[tab]) delete top[tab];                 // (bought in the shop meanwhile: there it is)
          show(tab);
          setTimeout(() => { if (open) for (const t of TABS) if (t.kind !== tab) cards.ready(t.kind, listOf(t.kind)); }, 500);      // the pictures of the other tabs, once these are there
        },
        close() { if (!open) return; top[tab] = grid.scrollTop; was = profile[tab]; open = false; el.classList.add('hidden'); document.documentElement.classList.remove('inv-open'); opt.onClose && opt.onClose(); },
        refresh: render,
      };
      return api;
    },
  };
})();
