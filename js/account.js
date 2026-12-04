// =====================================================================
// Lobby sign-in: email + password, or "Sign in with Google" (Google Identity Services).
// Talks to /api/* (server/auth.js). Playing as a guest still works; signing in saves the
// profile (name, colour, bike, rider, cap, jacket, map) to the account, so it follows the player.
//   NRAccount.init({ profile, mount, onProfile(profile), toast(msg, info) })
// =====================================================================
(function () {
  'use strict';
  const CSS = `
  #acctBtn{border:0;cursor:pointer;font:800 12px "Segoe UI",sans-serif;letter-spacing:.06em;color:#fff;background:#1e8cff;border-radius:8px;padding:7px 11px}
  #acctBtn:hover{filter:brightness(1.12)}
  #acctBtn.in{background:rgba(255,255,255,.12)}
  #acctMenu{position:fixed;z-index:60;min-width:220px;padding:12px;display:none}
  #acctMenu .who{font-size:13px;opacity:.8;margin-bottom:10px;word-break:break-all}
  #acctMenu button{width:100%;border:0;border-radius:9px;padding:9px;font:700 14px "Segoe UI",sans-serif;color:#fff;background:#ff3b30;cursor:pointer}
  #acct{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(6,10,24,.55);backdrop-filter:blur(3px)}
  #acct.open{display:flex}
  #acct .box{width:min(380px,92vw);padding:22px 22px 18px;position:relative;user-select:text}
  #acct h2{font:900 22px "Segoe UI",sans-serif;letter-spacing:.04em;margin-bottom:4px}
  #acct .sub{font-size:13px;opacity:.75;margin-bottom:16px}
  #acct .x{position:absolute;top:10px;right:12px;border:0;background:none;color:#fff;font-size:22px;cursor:pointer;opacity:.7}
  #acct .gwrap{display:flex;justify-content:center;min-height:44px}
  #acct .or{display:flex;align-items:center;gap:10px;font-size:12px;opacity:.6;margin:14px 0}
  #acct .or:before,#acct .or:after{content:"";flex:1;height:1px;background:rgba(255,255,255,.3)}
  #acct .tabs{display:flex;gap:6px;margin-bottom:12px}
  #acct .tabs button{flex:1;border:0;border-radius:9px;padding:8px;font:800 13px "Segoe UI",sans-serif;color:#fff;background:rgba(255,255,255,.08);cursor:pointer}
  #acct .tabs button.on{background:#1e8cff}
  #acct input{display:block;width:100%;margin-bottom:9px;padding:11px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.28);color:#fff;font:600 15px "Segoe UI",sans-serif;outline:none}
  #acct input:focus{border-color:#5fb2ff}
  #acct .go{width:100%;border:0;border-radius:10px;padding:12px;margin-top:4px;font:900 15px "Segoe UI",sans-serif;letter-spacing:.06em;color:#fff;background:linear-gradient(90deg,#1e8cff,#5a5cff);cursor:pointer}
  #acct .go:disabled{opacity:.5;cursor:wait}
  #acct .err{min-height:18px;margin-top:8px;font-size:13px;color:#ff8a80}
  #acct .note{font-size:12px;opacity:.6;margin-top:6px}`;

  async function api(method, url, body) {
    const r = await fetch(url, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    let data = {}; try { data = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: r.status });
    return data;
  }

  window.NRAccount = {
    init(opt) {
      const { profile, mount, onProfile, toast } = opt;
      let user = null, cfg = {}, gReady = null, pushTimer = 0, mode = 'login';
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

      // ---- top-bar button + signed-in menu
      const btn = document.createElement('button'); btn.id = 'acctBtn'; btn.textContent = 'SIGN IN'; mount.appendChild(btn);
      const menu = document.createElement('div'); menu.id = 'acctMenu'; menu.className = 'panel';
      menu.innerHTML = '<div class="who"></div><button type="button">Sign out</button>'; document.body.appendChild(menu);

      // ---- sign-in window
      const box = document.createElement('div'); box.id = 'acct';
      box.innerHTML = `<div class="box panel" role="dialog" aria-modal="true" aria-labelledby="acctTitle">
        <button class="x" type="button" aria-label="Close">×</button>
        <h2 id="acctTitle">SIGN IN</h2><div class="sub">Save your rider, bikes and gear to your account.</div>
        <div class="gwrap" id="gBtn"></div>
        <div class="or">or use email</div>
        <div class="tabs"><button type="button" data-m="login" class="on">Sign in</button><button type="button" data-m="signup">Create account</button></div>
        <form novalidate>
          <input name="name" placeholder="Rider name" maxlength="16" autocomplete="nickname" style="display:none">
          <input name="email" type="email" placeholder="Email" autocomplete="email" required>
          <input name="password" type="password" placeholder="Password" autocomplete="current-password" minlength="8" required>
          <button class="go" type="submit">SIGN IN</button>
          <div class="err" aria-live="polite"></div>
        </form></div>`;
      document.body.appendChild(box);
      const q = s => box.querySelector(s), form = q('form'), err = q('.err');

      function setMode(m) {
        mode = m;
        box.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
        form.name.style.display = m === 'signup' ? 'block' : 'none';
        form.password.autocomplete = m === 'signup' ? 'new-password' : 'current-password';
        form.password.placeholder = m === 'signup' ? 'Password (8+ characters)' : 'Password';
        q('.go').textContent = m === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN';
        err.textContent = '';
      }
      function open() {
        if (user) return;
        box.classList.add('open'); err.textContent = '';
        if (mode === 'signup' && !form.name.value) form.name.value = profile.name;
        renderGoogle();
        setTimeout(() => form.email.focus(), 50);
      }
      const close = () => box.classList.remove('open');

      // ---- state
      const localProfile = () => ({ name: profile.name, color: profile.color, bike: profile.bike, rider: profile.rider, cap: profile.cap, jacket: profile.jacket, map: profile.map });
      function signedIn(data, quiet) {
        user = data.user;
        for (const k of ['name', 'color', 'bike', 'rider', 'cap', 'jacket', 'map']) if (data.profile && data.profile[k]) profile[k] = data.profile[k];
        save.call(NR, profile);
        btn.textContent = 'ACCOUNT'; btn.classList.add('in'); btn.title = user.email;
        menu.querySelector('.who').textContent = 'Signed in as ' + user.email;
        const av = document.querySelector('#me .av');
        if (av && user.avatar) { av.style.backgroundImage = `url("${user.avatar.replace(/["\\]/g, '')}")`; av.style.backgroundSize = 'cover'; av.style.color = 'transparent'; }
        close(); onProfile(profile);
        if (!quiet) toast('Signed in as ' + user.name, true);
      }
      function signedOut() {
        user = null; btn.textContent = 'SIGN IN'; btn.classList.remove('in'); btn.title = ''; menu.style.display = 'none';
        const av = document.querySelector('#me .av'); if (av) { av.style.backgroundImage = ''; av.style.color = ''; }
        onProfile(profile);
      }

      // every local save also goes to the account (batched)
      const save = NR.saveProfile;
      NR.saveProfile = function (p) {
        save.call(NR, p);
        if (!user) return;
        clearTimeout(pushTimer);
        pushTimer = setTimeout(() => api('PUT', '/api/profile', localProfile()).catch(e => { if (e.status === 401) signedOut(); }), 600);
      };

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
      menu.querySelector('button').onclick = () => api('POST', '/api/logout').finally(() => { signedOut(); toast('Signed out. Playing as a guest.', true); });
      q('.x').onclick = close;
      box.addEventListener('mousedown', e => { if (e.target === box) close(); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) close(); });
      box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setMode(b.dataset.m));
      form.onsubmit = async e => {
        e.preventDefault(); err.textContent = '';
        const body = { email: form.email.value, password: form.password.value, profile: localProfile() };
        if (mode === 'signup') body.name = form.name.value || profile.name;
        const go = q('.go'); go.disabled = true;
        try { signedIn(await api('POST', mode === 'signup' ? '/api/signup' : '/api/login', body)); form.password.value = ''; }
        catch (x) { err.textContent = x.message; }
        finally { go.disabled = false; }
      };

      // ---- start: read server settings, restore a saved login
      api('GET', '/api/config').then(c => { cfg = c; }).catch(() => { btn.style.display = 'none'; })   // static hosting: no accounts
        .then(() => api('GET', '/api/me')).then(d => { if (d.user) signedIn(d, true); }).catch(() => {});
      return { user: () => user, open };
    },
  };
})();
