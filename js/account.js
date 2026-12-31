// =====================================================================
// Lobby sign-in: email + password, or "Sign in with Google" (Google Identity Services).
// Talks to /api/* (server/auth.js). Playing as a guest still works; signing in saves the
// profile (colour, bike, rider, outfit, companion, trail, map) to the account, so it follows the player.
// Every account has a 5-digit player ID and a unique username; a pop-up asks for the username after
// the first sign-in (and whenever the player clicks their name in the top bar).
//   NRAccount.init({ profile, mount, onProfile(profile), toast(msg, info), onReady() })   onReady: the saved login has been checked
// =====================================================================
(function () {
  'use strict';
  const CSS = `
  #acctBtn{border:0;cursor:pointer;font:700 12px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.12em;color:#04121f;background:#2fd7ff;border-radius:2px;padding:8px 12px}
  #acctBtn:hover{filter:brightness(1.12)}
  #acctBtn.in{background:none;color:#eef3ff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
  #acctMenu{position:fixed;z-index:60;min-width:220px;padding:12px;display:none}
  #acctMenu .who{font-size:13px;opacity:.8;margin-bottom:10px;word-break:break-all}
  #acctMenu button{width:100%;border:0;border-radius:2px;padding:9px;font:700 14px "Bahnschrift","Segoe UI",sans-serif;color:#fff;background:#ff3b30;cursor:pointer}
  #acct{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(4,8,22,.62)}
  #acct.open{display:flex}
  #acct .box{width:min(380px,92vw);padding:22px 22px 18px;position:relative;user-select:text}
  #acct h2{font:900 22px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.04em;margin-bottom:4px}
  #acct .sub{font-size:13px;opacity:.75;margin-bottom:16px}
  #acct .x{position:absolute;top:12px;right:12px;border:0;background:none;color:#fff;cursor:pointer;opacity:.6;padding:6px;line-height:0}
  #acct .gwrap{display:flex;justify-content:center;min-height:44px}
  #acct .or{display:flex;align-items:center;gap:10px;font-size:12px;opacity:.6;margin:14px 0}
  #acct .or:before,#acct .or:after{content:"";flex:1;height:1px;background:rgba(255,255,255,.3)}
  #acct .tabs{display:flex;gap:6px;margin-bottom:12px}
  #acct .tabs button{flex:1;border:0;border-radius:2px;padding:8px;font:800 13px "Bahnschrift","Segoe UI",sans-serif;color:#fff;background:rgba(255,255,255,.08);cursor:pointer}
  #acct .tabs button.on{background:#2fd7ff;color:#04121f}
  #acct input{display:block;width:100%;margin-bottom:9px;padding:11px 12px;border-radius:2px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.28);color:#fff;font:600 15px "Bahnschrift","Segoe UI",sans-serif;outline:none}
  #acct input:focus{border-color:#2fd7ff}
  #acct .go{width:100%;border:0;border-radius:2px;padding:12px;margin-top:4px;font:900 15px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.06em;color:#fff;background:linear-gradient(100deg,#1fc4ff,#2d6bff 70%,#5b4dff);cursor:pointer}
  #acct .go:disabled{opacity:.5;cursor:wait}
  #acct .err{min-height:18px;margin-top:8px;font-size:13px;color:#ff8a80}
  #acct .note{font-size:12px;opacity:.6;margin-top:6px}
  #acctMenu .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;text-align:center}
  #acctMenu .stats div{background:rgba(255,255,255,.07);border-radius:2px;padding:6px 2px;font:900 16px "Bahnschrift","Segoe UI",sans-serif}
  #acctMenu .stats small{display:block;font-size:10px;font-weight:700;opacity:.65;letter-spacing:.06em}
  #acctMenu .hist{background:rgba(255,255,255,.08);margin-bottom:8px}
  #hist{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(4,8,22,.62)}
  #hist.open{display:flex}
  #hist .box{width:min(560px,94vw);max-height:84vh;overflow:auto;padding:20px;position:relative}
  #hist h2{font:900 22px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.04em;margin-bottom:12px}
  #hist .x{position:absolute;top:12px;right:12px;border:0;background:none;color:#fff;cursor:pointer;opacity:.6;padding:6px;line-height:0}
  #hist .row{display:grid;grid-template-columns:64px 1fr auto;gap:10px;align-items:center;padding:9px 10px;border-radius:2px;background:rgba(255,255,255,.06);margin-bottom:6px;font-size:13px}
  #hist .res{font:900 13px "Bahnschrift","Segoe UI",sans-serif;text-align:center;border-radius:2px;padding:4px 0}
  #hist .win{background:#2fd158;color:#06210f}#hist .loss{background:#ff3b30}#hist .draw{background:#8e8e93}
  #hist .meta{opacity:.7;font-size:12px}
  #hist .empty{opacity:.7;padding:18px 0;text-align:center}
  #acctMenu .pid{display:inline-block;font:900 12px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.08em;background:rgba(255,255,255,.1);border-radius:6px;padding:3px 7px;margin-bottom:8px}
  #uname{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(4,8,22,.66)}
  #uname.open{display:flex}
  #uname .box{width:min(380px,92vw);padding:22px;position:relative;user-select:text}
  #uname h2{font:900 22px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.04em;margin-bottom:4px}
  #uname .sub{font-size:13px;opacity:.75;margin-bottom:14px}
  #uname .pidbig{font:900 15px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.1em;background:rgba(255,255,255,.08);border-radius:2px;padding:9px 12px;margin-bottom:12px;display:flex;justify-content:space-between}
  #uname .pidbig b{color:#ffd60a}
  #uname input{display:block;width:100%;margin-bottom:6px;padding:12px;border-radius:2px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.28);color:#fff;font:700 17px "Bahnschrift","Segoe UI",sans-serif;outline:none}
  #uname input:focus{border-color:#2fd7ff}
  #uname .hint{font-size:12px;opacity:.6;margin-bottom:10px}
  #uname .go{width:100%;border:0;border-radius:2px;padding:12px;font:900 15px "Bahnschrift","Segoe UI",sans-serif;letter-spacing:.06em;color:#fff;background:linear-gradient(100deg,#1fc4ff,#2d6bff 70%,#5b4dff);cursor:pointer}
  #uname .go:disabled{opacity:.5;cursor:wait}
  #uname .err{min-height:18px;margin-top:8px;font-size:13px;color:#ff8a80}
  #uname .x{position:absolute;top:12px;right:12px;border:0;background:none;color:#fff;cursor:pointer;opacity:.6;padding:6px;line-height:0}`;

  async function api(method, url, body, last) {              // last: it has to get through even if the page is closed now
    const r = await fetch(url, { method, keepalive: !!last, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    let data = {}; try { data = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: r.status });
    return data;
  }

  window.NRAccount = {
    init(opt) {
      const { profile, mount, onProfile, toast, onReady } = opt;
      let user = null, cfg = {}, gReady = null, pushTimer = 0, mode = 'login';
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

      // ---- top-bar button + signed-in menu
      const btn = document.createElement('button'); btn.id = 'acctBtn'; btn.textContent = 'SIGN IN'; mount.appendChild(btn);
      const menu = document.createElement('div'); menu.id = 'acctMenu'; menu.className = 'panel';
      menu.innerHTML = '<div class="pid"></div><div class="who"></div><div class="stats"></div><button type="button" class="hist">Match history</button><button type="button" class="adm" style="display:none">Admin dashboard</button><button type="button" class="out">Sign out</button>';
      document.body.appendChild(menu);
      const hist = document.createElement('div'); hist.id = 'hist';
      hist.innerHTML = '<div class="box panel" role="dialog" aria-modal="true" aria-label="Match history"><button class="x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h2>LAST 10 MATCHES</h2><div class="list"></div></div>';
      document.body.appendChild(hist);

      // ---- sign-in window
      const box = document.createElement('div'); box.id = 'acct';
      box.innerHTML = `<div class="box panel" role="dialog" aria-modal="true" aria-labelledby="acctTitle">
        <button class="x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <h2 id="acctTitle">SIGN IN</h2><div class="sub">Save your rider, bikes and gear to your account.</div>
        <div class="gwrap" id="gBtn"></div>
        <div class="or">or use email</div>
        <div class="tabs"><button type="button" data-m="login" class="on">Sign in</button><button type="button" data-m="signup">Create account</button></div>
        <form novalidate>
          <input name="email" type="email" placeholder="Email" autocomplete="email" required>
          <input name="password" type="password" placeholder="Password" autocomplete="current-password" minlength="8" required>
          <button class="go" type="submit">SIGN IN</button>
          <div class="err" aria-live="polite"></div>
        </form></div>`;
      document.body.appendChild(box);
      const q = s => box.querySelector(s), form = q('form'), err = q('.err');

      // ---- username pop-up (first sign-in: must pick one; later: click your name to change it)
      const un = document.createElement('div'); un.id = 'uname';
      un.innerHTML = `<div class="box panel" role="dialog" aria-modal="true" aria-labelledby="unTitle">
        <button class="x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <h2 id="unTitle">CHOOSE YOUR USERNAME</h2><div class="sub">This is the name other riders see. It has to be unique.</div>
        <div class="pidbig"><span>YOUR PLAYER ID</span><b></b></div>
        <form novalidate><input name="u" maxlength="16" autocomplete="username" spellcheck="false" placeholder="Username">
        <div class="hint">3 to 16 letters, numbers or _ (no spaces)</div>
        <button class="go" type="submit">SAVE USERNAME</button><div class="err" aria-live="polite"></div></form></div>`;
      document.body.appendChild(un);
      const unForm = un.querySelector('form'), unErr = un.querySelector('.err');
      function openUsername(first) {
        if (!user) return;
        un.querySelector('h2').textContent = first ? 'CHOOSE YOUR USERNAME' : 'CHANGE USERNAME';
        un.querySelector('.x').style.display = first ? 'none' : '';      // the first time it can't be skipped
        un.dataset.first = first ? '1' : '';
        un.querySelector('.pidbig b').textContent = user.pid ? '#' + user.pid : '-';
        unForm.u.value = first ? String(user.name || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) : user.name;
        unErr.textContent = ''; un.classList.add('open');
        setTimeout(() => { unForm.u.focus(); unForm.u.select(); }, 50);
      }
      const closeUsername = () => { if (!un.dataset.first) un.classList.remove('open'); };
      un.querySelector('.x').onclick = closeUsername;
      un.addEventListener('mousedown', e => { if (e.target === un) closeUsername(); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && un.classList.contains('open')) closeUsername(); });
      unForm.u.addEventListener('input', () => { unErr.textContent = /^[A-Za-z0-9_]*$/.test(unForm.u.value) ? '' : 'Only letters, numbers and _'; });
      unForm.onsubmit = async e => {
        e.preventDefault();
        const name = unForm.u.value.trim();
        if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) { unErr.textContent = 'Use 3 to 16 letters, numbers or _ (no spaces).'; return; }
        const go = unForm.querySelector('.go'); go.disabled = true;
        try {
          const d = await api('POST', '/api/username', { name });
          un.dataset.first = ''; un.classList.remove('open');
          signedIn(d, true); toast('Username saved: ' + d.user.name, true);
        } catch (x) { unErr.textContent = x.message; if (x.status === 401) { un.dataset.first = ''; un.classList.remove('open'); signedOut(); } }
        finally { go.disabled = false; }
      };
      // the top-bar name box: guests type a name there; signed-in players change it through the pop-up
      const nameBox = mount.querySelector('input');
      if (nameBox) nameBox.addEventListener('mousedown', e => { if (user) { e.preventDefault(); openUsername(false); } });

      function setMode(m) {
        mode = m;
        box.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
        form.password.autocomplete = m === 'signup' ? 'new-password' : 'current-password';
        form.password.placeholder = m === 'signup' ? 'Password (8+ characters)' : 'Password';
        q('.go').textContent = m === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN';
        err.textContent = '';
      }
      function open() {
        if (user) return;
        box.classList.add('open'); err.textContent = '';
        renderGoogle();
        setTimeout(() => form.email.focus(), 50);
      }
      const close = () => box.classList.remove('open');

      // ---- state
      const localProfile = () => ({ name: profile.name, color: profile.color, bike: profile.bike, rider: profile.rider, outfit: profile.outfit, buddy: profile.buddy, trail: profile.trail, feed: profile.feed, map: profile.map, uid: profile.uid });
      // ---- inventory + level
      let owned = null;
      function setStats(st) {
        const lv = document.querySelector('#me .lv'); if (lv) lv.textContent = st ? st.level : 1;
        menu.querySelector('.stats').innerHTML = st ? `<div>${st.level}<small>LEVEL</small></div><div>${st.coins | 0}<small>VOLTS</small></div><div>${st.wins}<small>WINS</small></div>` : '';
        dispatchEvent(new CustomEvent('nr:stats', { detail: st || null }));        // the Volts counter and the free spin listen
      }
      function setInventory(list) {
        owned = list ? new Set(list.map(x => x.kind + ':' + x.id)) : null;
        NR.owns = owned ? (kind, id) => owned.has(kind + ':' + id) : null;
      }
      // used by the free spin (js/spin.js) after the server hands out a prize
      NRAccount.apply = d => { if (d.inventory) setInventory(d.inventory); if (d.stats) setStats(d.stats); };
      NRAccount.signedIn = () => !!user;
      NRAccount.openSignIn = () => open();
      const MODE = { quick: 'Quick Play', teams: 'Teams', 'team-score': 'Teams · kills', 'team-timer': 'Teams · timed', 'team-rounds': 'Teams · rounds', 'heist-score': 'Core Heist', 'heist-timer': 'Core Heist · timed', 'room-score': 'Friends · kills', 'room-timer': 'Friends · timed', practice: 'Practice', dragon: 'Dragon Fight' };
      const RES = { win: 'WIN', loss: 'LOSS', draw: 'DRAW' };
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      async function openHistory() {
        menu.style.display = 'none'; hist.classList.add('open');
        const list = hist.querySelector('.list'); list.innerHTML = '<div class="empty">Loading…</div>';
        try {
          const d = await api('GET', '/api/history'); setStats(d.stats);
          const C = window.NRCatalog;
          list.innerHTML = d.matches.length ? d.matches.map(m => {
            const when = new Date(m.played_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            const map = C && m.map ? C.map(m.map).name : '';
            const bike = C && m.details && m.details.bike === C.validBike(m.details.bike) ? C.bike(m.details.bike).name : '';      // nothing for a bike that is no longer in the game
            const place = m.mode === 'dragon' ? `${m.score | 0} of 3 dragons` : /^(team|heist)/.test(m.mode) ? `${Math.round(m.players / 2)} against ${Math.round(m.players / 2)}` : m.place ? `#${m.place} of ${m.players}` : `${m.players} riders`;
            return `<div class="row"><div class="res ${esc(m.result)}">${RES[m.result] || esc(m.result)}</div>
              <div><b>${esc(MODE[m.mode] || m.mode)}</b>${map ? ' · ' + esc(map) : ''}<div class="meta">${esc(when)}${bike ? ' · ' + esc(bike) : ''}</div></div>
              <div class="meta" style="text-align:right">${esc(place)}<br>${m.mode === 'dragon' ? `hits ${m.kills | 0}` : `score ${m.score | 0} · kills ${m.kills | 0}`}</div></div>`;
          }).join('') : '<div class="empty">No matches yet. Play a race and it will show up here.</div>';
        } catch (e) { list.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
      }

      function signedIn(data, quiet) {
        user = data.user;
        setInventory(data.inventory); setStats(data.stats);
        const newer = keptBack(user.id);                         // (picked here, but it never reached the account: then this is the right one)
        for (const k of ['name', 'color', 'bike', 'rider', 'outfit', 'buddy', 'trail', 'feed', 'map']) if (data.profile && data.profile[k] && (k === 'name' || !newer)) profile[k] = data.profile[k];
        save.call(NR, profile);
        btn.textContent = 'ACCOUNT'; btn.classList.add('in'); btn.title = user.email;
        menu.querySelector('.pid').textContent = user.pid ? 'ID #' + user.pid : '';
        menu.querySelector('.who').textContent = user.name + ' · ' + user.email;
        if (nameBox) { nameBox.readOnly = true; nameBox.title = 'Click to change your username'; }
        menu.querySelector('.adm').style.display = user.admin ? '' : 'none';     // the server decides who is an admin
        const av = document.querySelector('#me .av');
        if (av && user.avatar) { av.style.backgroundImage = `url("${user.avatar.replace(/["\\]/g, '')}")`; av.style.backgroundSize = 'cover'; av.style.color = 'transparent'; }
        close(); onProfile(profile); if (newer) push();
        dispatchEvent(new CustomEvent('nr:account', { detail: user }));
        if (user.needsName) openUsername(true);
        else if (!quiet) toast('Signed in as ' + user.name, true);
      }
      function signedOut() {
        if (nameBox) { nameBox.readOnly = false; nameBox.title = 'Click to change your name'; }
        user = null; setInventory(null); setStats(null); btn.textContent = 'SIGN IN'; btn.classList.remove('in'); btn.title = ''; menu.style.display = 'none';
        const av = document.querySelector('#me .av'); if (av) { av.style.backgroundImage = ''; av.style.color = ''; }
        onProfile(profile);
        dispatchEvent(new CustomEvent('nr:account', { detail: null }));
      }

      // Every local save also goes to the account, a moment later and several in one. Until it is there, this browser remembers whose newer
      // look it holds: leaving the page right after picking something (or a failed connection) must not bring the old look back.
      const save = NR.saveProfile, KEPT = 'nr_unsaved'; let pushes = 0;
      const keptBack = id => { try { return localStorage.getItem(KEPT) === id; } catch (e) { return false; } };
      function push() {
        clearTimeout(pushTimer); pushTimer = 0; const n = ++pushes;
        return api('PUT', '/api/profile', localProfile(), true).then(() => { if (n === pushes && !pushTimer) localStorage.removeItem(KEPT); }).catch(e => { if (e.status === 401) signedOut(); });
      }
      NR.saveProfile = function (p) {
        save.call(NR, p);
        if (!user) return;
        try { localStorage.setItem(KEPT, user.id); } catch (e) {}
        clearTimeout(pushTimer); pushTimer = setTimeout(push, 600);
      };
      addEventListener('pagehide', () => { if (pushTimer) push(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && pushTimer) push(); });      // (a phone may never come back from there)

      // ---- Google button
      function loadGoogle() {
        if (!cfg.googleClientId) return Promise.reject(new Error('off'));
        return gReady || (gReady = new Promise((resolve, reject) => {
          const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
          s.onload = () => {
            google.accounts.id.initialize({
              client_id: cfg.googleClientId, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true,
              callback: r => api('POST', '/api/google', { credential: r.credential, profile: localProfile() }).then(d => signedIn(d), e => { err.textContent = e.message; }),
            });
            resolve();
          };
          s.onerror = () => { gReady = null; reject(new Error('Could not load Google sign-in.')); };
          document.head.appendChild(s);
        }));
      }
      function renderGoogle() {
        const el = q('#gBtn');
        if (!cfg.googleClientId) { el.style.display = 'none'; q('.or').style.display = 'none'; return; }
        loadGoogle().then(() => {
          el.innerHTML = '';
          google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(320, el.clientWidth || 320) });
        }, e => { el.textContent = e.message; });
      }

      // ---- events
      btn.onclick = e => {
        e.stopPropagation();
        if (!user) return open();
        const r = btn.getBoundingClientRect();
        menu.style.top = (r.bottom + 8) + 'px'; menu.style.right = (innerWidth - r.right) + 'px';
        menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
      };
      addEventListener('click', e => { if (!menu.contains(e.target)) menu.style.display = 'none'; });
      menu.querySelector('.hist').onclick = openHistory;
      menu.querySelector('.adm').onclick = () => { location.href = 'admin.html'; };
      hist.querySelector('.x').onclick = () => hist.classList.remove('open');
      hist.addEventListener('mousedown', e => { if (e.target === hist) hist.classList.remove('open'); });
      addEventListener('keydown', e => { if (e.key === 'Escape') hist.classList.remove('open'); });
      menu.querySelector('.out').onclick = () => (pushTimer ? push() : Promise.resolve()).then(() => api('POST', '/api/logout', { uid: profile.uid })).finally(() => { signedOut(); toast('Signed out. Playing as a guest.', true); });
      q('.x').onclick = close;
      box.addEventListener('mousedown', e => { if (e.target === box) close(); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) close(); });
      box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setMode(b.dataset.m));
      form.onsubmit = async e => {
        e.preventDefault(); err.textContent = '';
        const body = { email: form.email.value, password: form.password.value, profile: localProfile() };
        const go = q('.go'); go.disabled = true;
        try { signedIn(await api('POST', mode === 'signup' ? '/api/signup' : '/api/login', body)); form.password.value = ''; }
        catch (x) { err.textContent = x.message; }
        finally { go.disabled = false; }
      };

      // ---- start: read server settings, restore a saved login
      api('GET', '/api/config').then(c => { cfg = c; }).catch(() => { btn.style.display = 'none'; })   // static hosting: no accounts
        .then(() => api('GET', '/api/me')).then(d => { if (d.user) signedIn(d, true); }).catch(() => {})
        .then(() => { if (onReady) onReady(); dispatchEvent(new Event('nr:checked')); });          // (js/tutorial.js waits for this: guest or not?)
      return { user: () => user, open, history: openHistory, username: () => openUsername(false) };
    },
  };
})();
