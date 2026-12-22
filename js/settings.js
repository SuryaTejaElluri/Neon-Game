// =====================================================================
// Player settings, saved in this browser (localStorage) and shared by the lobby and the race page.
//   graphics: 'high' | 'low'
//             high = shadows, sharp resolution, weather, trail effects
//             low  = no shadows, snow / weather particles or trail effects, lower resolution
//   fps     : 30 | 60 | 0      frame-rate limit (0 = as fast as the screen allows)
//   showFps : true | false     FPS counter on screen
//   sound   : true | false     game sound (engine, crashes, countdown)
//   volume  : 0..1
//   killCam : true | false     replay of the last seconds when you crash
//   fpp     : true | false     first-person camera (V switches in a race); false = chase camera
// NRSettings.get() -> copy, NRSettings.set({ ... }) saves + tells listeners, NRSettings.on(fn)
// NRSettings.limiter() -> function(now) that returns false for frames to skip under the FPS limit
// =====================================================================
(function () {
  'use strict';
  const KEY = 'nr_settings_v1';
  const DEFAULTS = { graphics: 'high', fps: 60, showFps: true, sound: true, volume: 0.8, killCam: true, fpp: false };
  let s = { ...DEFAULTS };
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  // clean anything odd that was stored
  if (s.graphics === 'medium') s.graphics = 'low';       // there used to be a Medium: whoever picked it wanted speed
  if (s.graphics !== 'low') s.graphics = 'high';
  if (![0, 30, 60].includes(s.fps)) s.fps = 60;
  s.showFps = s.showFps !== false; s.sound = s.sound !== false; s.killCam = s.killCam !== false; s.fpp = s.fpp === true;
  s.volume = Math.max(0, Math.min(1, +s.volume || 0));
  const fns = [];
  window.NRSettings = {
    get: () => ({ ...s }),
    set(patch) {
      Object.assign(s, patch);
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      for (const f of fns) f({ ...s }, patch);
    },
    on(fn) { fns.push(fn); },
    // frame limiter for requestAnimationFrame loops: call with the rAF timestamp; draw only when it returns true
    limiter() {
      let next = 0;
      return now => {
        if (!s.fps) return true;
        const gap = 1000 / s.fps;
        if (now < next - 1.5) return false;                 // small tolerance so 60 on a 60 Hz screen never drops frames
        next = now - next > gap ? now + gap : next + gap;   // steady cadence; after a stall restart from now (no burst)
        return true;
      };
    },
  };
})();
