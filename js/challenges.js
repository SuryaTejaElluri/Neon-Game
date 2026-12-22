// =====================================================================
// How the daily challenges look: the rows (lobby window and match results) and the lobby's tile and window.
// The challenges themselves are in js/daily.js; how far you are comes from the server (/api/daily, or the
// 'daily' message in an online race).
//   NRChallenges.rows(state)  -> HTML of the three + the bonus.  state: { day, n, done, all } from the server;
//                                { day } alone = a guest (the list, no progress)
//   NRChallenges.reward(state) -> [{ text, volts, bonus }] this state just paid out
//   NRChallenges.news(reward) -> HTML of the "challenge done" card shown during a race
//   NRChallenges.open()       -> lobby: the window
// =====================================================================
(function () {
  'use strict';
  const D = window.NRDaily;
  // one icon per kind of challenge (24 x 24)
  const P = {
    ramp: '<path d="M2 20h20V7z"/><path d="M4 10l6-5m0 0H5.500m4.500 0v4.300" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>',
    portal: '<ellipse cx="12" cy="12" rx="7" ry="10" fill="none" stroke="currentColor" stroke-width="3.200"/><ellipse cx="12" cy="12" rx="2.400" ry="4.600"/>',
    road: '<path fill-rule="evenodd" d="M8 2h8l5 20H3zm3 3v3.500h2V5zm-.300 6v4h2.600v-4zm-.500 6.500V22h3.600v-4.500z"/>',
    shield: '<path d="M12 1.500l9 3.200v6.600c0 5.600-3.800 9.400-9 11.200-5.200-1.800-9-5.600-9-11.200V4.700z"/>',
    bolt: '<path d="M14.500 1L3 13.800h7L7.800 23 21 9.600h-7.600z"/>',
    aim: '<path fill-rule="evenodd" d="M10.600 0h2.800v3.200a9 9 0 0 1 7.400 7.400H24v2.800h-3.200a9 9 0 0 1-7.400 7.400V24h-2.800v-3.200a9 9 0 0 1-7.400-7.400H0v-2.800h3.200a9 9 0 0 1 7.400-7.400zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3.200a2.800 2.800 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600z"/>',
    cup: '<path fill-rule="evenodd" d="M6 2h12v2h4v3.500c0 2.900-2 5-4.600 5.300-.9 1.700-2.300 2.900-4 3.400V19H17v3H7v-3h3.600v-2.800c-1.700-.5-3.100-1.700-4-3.400C4 12.500 2 10.400 2 7.500V4h4zM4.300 6.300v1.200c0 1.300.6 2.300 1.700 2.700V6.300zm15.400 0H18v3.900c1.100-.4 1.700-1.400 1.700-2.700z"/>',
    star: '<path d="M12 1l3.300 7.100 7.700.9-5.700 5.300 1.500 7.700L12 18.200 5.200 22l1.500-7.700L1 9l7.700-.9z"/>',
    check: '<path d="M4 12.500l5.500 5.500L20.500 6.500" fill="none" stroke="currentColor" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  const KIND = { jump: 'ramp', big: 'ramp', portal: 'portal', dist: 'road', near: 'shield', alive: 'shield', power: 'bolt', match: 'cup', win: 'cup', round: 'cup', podium: 'cup' };
  const icon = n => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[n]}</svg>`;
  const iconOf = key => icon(KIND[key] || (key.startsWith('use-') ? 'bolt' : 'aim'));

  const css = document.createElement('style');
  css.textContent = `
  .vc{display:inline-block;flex:none;width:1.15em;height:1.15em;vertical-align:-.24em;background:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%23ffb630'/%3E%3Ccircle cx='16' cy='16' r='11.500' fill='none' stroke='%23b5600a' stroke-opacity='.5' stroke-width='1.500'/%3E%3Cpath d='M18 5 9 18h6l-2 9 9-13h-6z' fill='%23fff' stroke='%23b5600a' stroke-width='1.200' stroke-linejoin='round'/%3E%3C/svg%3E")}
  .dcs{display:flex;flex-direction:column;gap:10px;text-align:left;font-family:var(--candy);font-weight:400}
  .dc{display:flex;align-items:center;gap:12px;padding:11px 14px 11px 11px;border-radius:18px;background:#f2f7fd;color:var(--cInk);box-shadow:0 4px 0 #cfdded}
  .dc .ic{flex:none;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;color:#fff;background:var(--t);box-shadow:inset 0 -4px 0 rgba(0,20,60,.2)}
  .dc .ic svg{width:27px;height:27px}
  .dc.easy{--t:#2ea84d}.dc.medium{--t:#2f7fe6}.dc.hard{--t:#8b46e0}.dc.bonus{--t:#e8890c}
  .dc .tx{flex:1;min-width:0}
  .dc .tx b{display:block;font-weight:400;font-size:18px;line-height:1.2;letter-spacing:.02em}
  .dc .tx small{display:block;font:500 13px/1.3 "Segoe UI",system-ui,sans-serif;color:#5b6f93}
  .dc .pb{display:flex;align-items:center;gap:10px;margin-top:6px;font-size:14px;color:#4a5b7c;white-space:nowrap}
  .dc .pb i{position:relative;flex:1;height:12px;border-radius:6px;background:#d5e2f1;overflow:hidden}
  .dc .pb i::before{content:"";position:absolute;inset:0 auto 0 0;width:var(--p,0%);border-radius:6px;background:var(--t);transition:width .5s}
  .dc .rw{flex:none;display:flex;align-items:center;gap:5px;padding:6px 11px 6px 8px;border-radius:20px;font-size:18px;color:#6b3a00;background:linear-gradient(180deg,#ffe28a,#ffc640)}
  .dc .rw svg{width:17px;height:17px}
  .dc.done{background:#e6f7ea;box-shadow:0 4px 0 #b5e0c0}
  .dc.done .rw{color:#fff;background:#23913d}
  @media (max-width:520px){.dc{gap:10px;padding:10px}.dc .ic{width:40px;height:40px}.dc .tx b{font-size:16px}.dc .rw{font-size:16px;padding:5px 9px 5px 7px}}
  /* on the match results: one line each */
  .dcs.slim{gap:6px}
  .dcs.slim .dc{padding:5px 12px 5px 6px;gap:10px;border-radius:13px;box-shadow:none}
  .dcs.slim .dc .ic{width:30px;height:30px;border-radius:9px}.dcs.slim .dc .ic svg{width:18px;height:18px}
  .dcs.slim .dc .tx{display:flex;align-items:center;gap:12px}
  .dcs.slim .dc .tx b{flex:1;font-size:15px}.dcs.slim .dc .tx small{display:none}
  .dcs.slim .dc .pb{margin:0;width:150px}
  .dcs.slim .dc .rw{font-size:15px;padding:3px 9px 3px 6px}
  #dayWin .win{width:min(520px,100%)}
  #dayWin .when{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font:400 16px var(--candy);color:var(--cMute);letter-spacing:.02em}
  #dayWin .when b{font-weight:400;color:var(--cInk)}
  #dayWin .foot{display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;font:500 14px/1.4 "Segoe UI",system-ui,sans-serif;color:#5b6f93}`;
  document.head.appendChild(css);

  function rows(st, slim) {
    const play = !!st.n, list = D.forDay(st.day);
    const row = (cls, ic, text, hint, p, amount, volts, done) => `<div class="dc ${cls}${done ? ' done' : ''}" style="--p:${Math.round(p * 100)}%"><span class="ic">${ic}</span>
      <div class="tx"><b>${text}</b>${hint && !done ? `<small>${hint}</small>` : ''}${play && !done ? `<div class="pb"><i></i>${amount}</div>` : ''}</div>
      <span class="rw">${done ? icon('check') : '<i class="vc"></i>'}${volts}</span></div>`;
    const n = play ? st.done.filter(Boolean).length : 0;
    return `<div class="dcs${slim ? ' slim' : ''}">` + list.map((c, i) => row(c.tier, iconOf(c.key), c.text, c.hint, play ? Math.min(1, st.n[i] / c.n) : 0, play ? D.amount(c, st.n[i]) : '', c.volts, play && st.done[i])).join('')
      + (slim ? '' : row('bonus', icon('star'), 'Finish all three', '', n / 3, `${n} / 3`, D.BONUS, play && st.all)) + '</div>';
  }
  const reward = st => [...(st.paid || []).map(i => { const c = D.forDay(st.day)[i]; return { text: c.text, volts: c.volts }; }), ...(st.bonus ? [{ text: 'All three challenges', volts: D.BONUS, bonus: true }] : [])];
  const news = r => `<div class="dcs"><div class="dc done ${r.bonus ? 'bonus' : 'easy'}"><span class="ic">${icon(r.bonus ? 'star' : 'check')}</span><div class="tx"><small>${r.bonus ? 'Daily bonus' : 'Challenge done'}</small><b>${r.text}</b></div><span class="rw"><i class="vc"></i>+${r.volts}</span></div></div>`;
  const clock = () => { const m = Math.ceil(D.msLeft() / 60000), h = Math.floor(m / 60); return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const load = () => fetch('/api/daily', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : Promise.reject(new Error('offline')))).then(d => { D.sync(d.now); return d; });
  window.NRChallenges = { rows, reward, news, load, open() {} };

  // ---------------------------------------------------------------- lobby: tile + window
  const tile = document.getElementById('dayTile'); if (!tile) return;
  const badge = document.getElementById('dayBadge'), small = document.getElementById('dayWhen');
  let st = null;                                         // today's state (null: not loaded yet)
  const win = document.createElement('div');
  win.id = 'dayWin'; win.className = 'modal hidden';
  win.innerHTML = `<div class="win panel" role="dialog" aria-labelledby="dayTitle">
      <div class="win-head"><h2 id="dayTitle">DAILY CHALLENGES</h2><button class="xbtn" type="button" title="Close" aria-label="Close"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="when"><span></span><span>New ones in <b></b></span></div>
      <div class="list"></div><div class="foot"></div>
    </div>`;
  document.body.appendChild(win);
  const $ = s => win.querySelector(s), isOpen = () => !win.classList.contains('hidden');
  const seen = () => { try { return +localStorage.getItem('nr_day_seen') === D.today(); } catch (e) { return true; } };
  function paint() {
    const mine = st && st.n, n = mine ? st.done.filter(Boolean).length : 0;
    small.textContent = !st ? '' : !mine ? '3 new today' : st.all ? 'All done!' : n + ' of 3 done';
    badge.classList.toggle('hidden', !mine || st.all || seen());
    $('.when b').textContent = clock();
    if (!isOpen()) return;
    $('.when span').textContent = new Date(D.today() * D.DAY).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
    $('.list').innerHTML = st ? rows(st) : '';
    $('.foot').innerHTML = !st ? 'The challenges could not be loaded. Check your connection and open this again.'
      : mine ? (st.all ? 'All done for today. Come back tomorrow for three new ones!' : 'Quick Play, With Friends and Practice all count. You get the Volts the moment you finish one.')
        : 'Sign in and every race counts towards these. The Volts are yours to spend in the shop.<button type="button" class="cb gold">SIGN IN</button>';
  }
  const refresh = () => load().then(d => {
    st = d;
    if (d.stats && window.NRAccount && NRAccount.apply) NRAccount.apply({ stats: d.stats });
    for (const r of reward(d)) window.NRToast && NRToast(`${r.text}: +${r.volts} Volts`, true);
    paint();
  }).catch(() => paint());
  function open() {
    win.classList.remove('hidden');
    if (st && st.n) try { localStorage.setItem('nr_day_seen', D.today()); } catch (e) {}
    paint(); refresh(); $('.xbtn').focus({ preventScroll: true });
  }
  const close = () => { if (isOpen()) { win.classList.add('hidden'); tile.focus({ preventScroll: true }); } };
  window.NRChallenges.open = open;
  tile.onclick = open;
  $('.xbtn').onclick = close;
  $('.foot').addEventListener('click', e => { if (e.target.closest('.cb')) { win.classList.add('hidden'); window.NRAccount && NRAccount.openSignIn(); } });
  win.addEventListener('pointerdown', e => { if (e.target === win) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  addEventListener('nr:account', refresh);
  setInterval(() => { if (st && st.day !== D.today()) { st = null; refresh(); } else paint(); }, 15000);        // the countdown, and the new set at midnight
  refresh();
})();
