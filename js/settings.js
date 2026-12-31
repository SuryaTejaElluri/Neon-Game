// =====================================================================
// Player settings, saved in this browser (localStorage) and shared by the lobby and the race page.
//   graphics: 'high' | 'low'
//             high = shadows, sharp resolution, weather, trail effects
//             low  = no shadows, snow / weather particles or trail effects, lower resolution
//   fps     : 30 | 60 | 0      frame-rate limit (0 = as fast as the screen allows), see limiter()
//   showFps : true | false     FPS counter on screen
//   sound   : true | false     game sound (engine, crashes, countdown)
//   volume  : 0..1
//   killCam : true | false     replay of the last seconds when you crash
//   replays : true | false     instant replays of knockouts and close calls (js/highlights.js)
//   fpp     : true | false     first-person camera (V switches in a race); false = chase camera
//   picked  : true | false     graphics were chosen by hand; else the game may turn them to Low on a device that can't keep up: set({ graphics: 'low' }, true)
//   lobby   : 'auto' | 'sakura' | 'harbor'   the lobby's surroundings. auto = by the day (the rule is in js/loader.js: NRLoader.lobby())
// NRSettings.get() -> copy, NRSettings.set({ ... }) saves + tells listeners, NRSettings.on(fn)
// NRSettings.limiter() -> function(now) that returns false for the screen refreshes to skip under the FPS limit;
//                         .rate() pictures per second it aims at, .rest(1) one refresh more in between (0: back to normal),
//                         .rate(1) what that would give
// =====================================================================
(function () {
  'use strict';
  const KEY = 'nr_settings_v1';
  const DEFAULTS = { graphics: 'high', fps: 60, showFps: true, sound: true, volume: 0.8, killCam: true, replays: true, fpp: false, picked: false, lobby: 'auto' };
  let s = { ...DEFAULTS };
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  // clean anything odd that was stored
  if (s.graphics === 'medium') s.graphics = 'low';       // there used to be a Medium: whoever picked it wanted speed
  if (s.graphics !== 'low') s.graphics = 'high';
  if (![0, 30, 60].includes(s.fps)) s.fps = 60;
  s.showFps = s.showFps !== false; s.sound = s.sound !== false; s.killCam = s.killCam !== false; s.replays = s.replays !== false; s.fpp = s.fpp === true; s.picked = s.picked === true;
  s.volume = Math.max(0, Math.min(1, +s.volume || 0));
  if (!['sakura', 'harbor'].includes(s.lobby)) s.lobby = 'auto';
  const fns = []; let now = null;
  window.NRSettings = {
    get: () => now || (now = Object.freeze({ ...s })),        // (asked many times a picture: the same copy until something changes)
    set(patch, auto) {
      Object.assign(s, patch); if (patch.graphics && !auto) s.picked = true; now = null;
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      for (const f of fns) f({ ...s }, patch);
    },
    on(fn) { fns.push(fn); },
    // frame limiter for requestAnimationFrame loops: call with the rAF timestamp; draw only when it returns true.
    // It draws at every screen refresh, or at every 2nd, or every 3rd ...: always the same number, so motion is even. Exactly 60
    // pictures on a 165 Hz screen would stay up for 3, 3, 3, 2 refreshes: that looks jerky however fast the computer is. So a
    // screen that is no multiple of the limit gets a little more: 82 on 165 Hz, 72 on 144 Hz, 75 on 75 Hz.
    limiter() {
      const seen = new Float64Array(48); let n = 0, was = 0, drawn = -1e9, period = 0, more = 0;
      const step = (extra = more) => (s.fps && period ? Math.max(1, Math.floor(1000 / s.fps / period + 0.1)) : 1) + extra;
      function gate(now) {
        const d = now - was; was = now;
        if (d > 1.5 && d < 100) {
          seen[n++ % 48] = d;
          if (n === 12 || !(n % 24)) {                       // how long one refresh is: the usual short gap (the long ones are missed refreshes)
            const l = seen.slice(0, Math.min(n, 48)).sort(), lo = l[l.length >> 2]; let sum = 0, c = 0;
            for (const v of l) if (v > lo * 0.8 && v < lo * 1.2) { sum += v; c++; }
            period = sum / c;
          }
        }
        if (now - drawn < (step() - 0.5) * period) return false;
        drawn = now; return true;
      }
      gate.rate = extra => (period ? 1000 / period / step(extra) : s.fps || 60);
      gate.rest = k => { more = k; };
      return gate;
    },
  };
})();
