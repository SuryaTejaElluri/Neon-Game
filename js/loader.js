// =====================================================================
// Loading screen (lobby and races): a bike wheel in the rider's colour rolls along a track and lays a
// light trail behind it as things load. Pure CSS + SVG (no pictures to wait for), and every moving part
// is a CSS transform, so it keeps spinning smoothly even while the page is busy building the arena.
//
//   <script src="js/loader.js"></script>                in <head>
//   <script>NRLoader.mount('Loading the arena')</script> first thing in <body>
//   NRLoader.set(0.4, 'Loading riders 2/6')   progress 0..1 (never goes back) + what is happening
//   NRLoader.done()                           fills up, the wheel rides off, the screen fades -> Promise
//   NRLoader.show('Starting the race')        bring it back (the lobby, just before a race page opens)
//   NRLoader.hide()                           gone at once (an error message needs the screen)
// =====================================================================
(function () {
  'use strict';
  let color = '#22d3ff';
  try { const p = JSON.parse(localStorage.getItem('nr_profile') || '{}'); if (/^#[0-9a-f]{6}$/i.test(p.color)) color = p.color; } catch (e) {}

  const TIPS = [
    'Grab <b>JUMP</b> to hop clean over a trail that is about to box you in.',
    '<b>INVINCIBLE</b> lets you ride straight through trails for 4 seconds.',
    '<b>SPEED</b> pushes you to 230 km/h. Use it to cut across a rival.',
    '<b>TRAIL CUTTER</b> holds 3 pulses that erase the trail in front of you. Fire one when you are boxed in.',
    'A <b>DECOY</b> rides off looking just like you, and its trail crashes rivals. You ride through it safely.',
    'The name and power badge above each rider show who they are and what power they just used.',
    'Jump off a fence ramp into a <b>WARP GATE</b> and you fly out of the ring on the opposite fence.',
    '<b>MAGNET</b> pulls nearby riders toward your trail for 3 seconds.',
    '<b>GHOST TRAIL</b> makes your trail invisible to everyone else for 4 seconds. It still crashes them.',
    'Get 3 kills in a row and there\'s a <b>BOUNTY</b> on you: your knockout is worth an extra kill.',
    'Keep a rider in your sights to lock on a <b>HOMING ROCKET</b>, then press E. A sharp turn can shake one off.',
    'One <b>PLASMA CANNON</b> hit knocks a rider out, but a trail it crosses stops the bolt.',
    'A <b>STICKY MINE</b> sticks to whatever it touches, riders included, and blows up anyone who comes close.',
    'Ride through a trail with <b>INVINCIBLE</b> and you burn a hole in it.',
    'Press <b>1</b> to <b>4</b> to send an emote to everyone in the race.',
    'Pick a <b>kill feed effect</b> in the Inventory to make your knockouts stand out.',
    'Ramps throw you high enough to fly over trails.',
    'Riders near the barrier have nowhere to turn. Trap them there.',
    'After a respawn you are shielded for 1.5 seconds.',
    'Brake with <b>S</b> to make a tighter turn.',
    'Your trail is your weapon: ride in front of a rival and let them hit it.',
  ];

  const css = `
#nrLoad{--c:${color};position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(18px,4vh,40px);
  overflow:hidden;color:#fff;font-family:"Lilita One","Segoe UI",system-ui,sans-serif;letter-spacing:.05em;user-select:none;
  background:radial-gradient(120% 85% at 50% 28%,#2f74f5 0%,#1c4cc4 40%,#0d2161 100%);transition:opacity .45s ease}
#nrLoad.out{opacity:0;pointer-events:none}
#nrLoad .nrl-st{position:absolute;left:0;height:3px;border-radius:3px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.22));
  will-change:transform;animation:nrlStreak linear infinite}
@keyframes nrlStreak{from{transform:translateX(110vw)}to{transform:translateX(-60vw)}}
#nrLoad .nrl-logo{width:min(400px,70vw);height:auto;filter:drop-shadow(0 8px 18px rgba(0,10,50,.45));animation:nrlFloat 2.6s ease-in-out infinite alternate}
@keyframes nrlFloat{to{transform:translateY(-6px)}}
#nrLoad .nrl-road{position:relative;width:min(520px,80vw);margin-top:clamp(46px,9vh,80px)}
#nrLoad .nrl-track{height:12px;border-radius:8px;background:rgba(4,14,48,.45);box-shadow:inset 0 2px 4px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.12)}
#nrLoad .nrl-trail{position:absolute;left:0;top:0;width:100%;height:12px;border-radius:8px;transform-origin:0 50%;transform:scaleX(0);
  transition:transform .55s cubic-bezier(.25,.8,.3,1);will-change:transform;
  background:linear-gradient(90deg,transparent,var(--c) 30%,var(--c) 85%,#fff);box-shadow:0 0 14px var(--c),0 0 30px var(--c)}
#nrLoad .nrl-car{position:absolute;left:0;bottom:2px;width:100%;height:0;transform:translateX(0);transition:transform .55s cubic-bezier(.25,.8,.3,1);will-change:transform}
#nrLoad .nrl-wheel{position:absolute;left:0;bottom:0;width:var(--w,96px);height:var(--w,96px);margin-left:calc(var(--w,96px) / -2);transition:transform .55s cubic-bezier(.5,0,.9,.4)}
#nrLoad.go .nrl-wheel{transform:translateX(70vw)}
#nrLoad .nrl-wheel svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#nrLoad .nrl-spin{transform-origin:50% 50%;transform-box:fill-box;animation:nrlSpin .5s linear infinite;will-change:transform}
@keyframes nrlSpin{to{transform:rotate(360deg)}}
#nrLoad .nrl-glow{position:absolute;left:50%;bottom:-10px;width:150%;height:22px;transform:translateX(-50%);border-radius:50%;
  background:radial-gradient(closest-side,var(--c),transparent);opacity:.55}
#nrLoad .nrl-lines{position:absolute;right:62%;bottom:30%;width:70px;height:40px}
#nrLoad .nrl-lines i{position:absolute;right:0;height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.85));animation:nrlLine .42s linear infinite}
#nrLoad .nrl-lines i:nth-child(1){top:0;width:46px}
#nrLoad .nrl-lines i:nth-child(2){top:16px;width:64px;animation-delay:-.14s}
#nrLoad .nrl-lines i:nth-child(3){top:32px;width:38px;animation-delay:-.28s}
@keyframes nrlLine{from{transform:translateX(14px);opacity:0}30%{opacity:1}to{transform:translateX(-26px);opacity:0}}
#nrLoad .nrl-spark{position:absolute;left:-4px;bottom:0;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 8px var(--c),0 0 3px #fff;animation:nrlSpark .5s ease-out infinite}
#nrLoad .nrl-spark:nth-of-type(2){animation-delay:-.17s;--dy:-14px}
#nrLoad .nrl-spark:nth-of-type(3){animation-delay:-.34s;--dy:-6px}
@keyframes nrlSpark{from{transform:translate(0,0);opacity:1}to{transform:translate(-34px,var(--dy,-22px));opacity:0}}
#nrLoad .nrl-info{width:min(520px,80vw);display:flex;justify-content:space-between;align-items:baseline;gap:16px;margin-top:-6px;
  font-size:clamp(17px,2.4vw,22px);text-shadow:0 2px 0 rgba(0,10,50,.45)}
#nrLoad .nrl-txt{text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nrLoad .nrl-pct{font-variant-numeric:tabular-nums;color:var(--c);filter:brightness(1.35)}
#nrLoad .nrl-tip{max-width:min(520px,86vw);min-height:2.8em;text-align:center;font:600 15px/1.4 "Segoe UI",system-ui,sans-serif;letter-spacing:0;
  color:rgba(255,255,255,.88);transition:opacity .35s}
#nrLoad .nrl-tip em{font:400 13px "Lilita One","Segoe UI",sans-serif;letter-spacing:.08em;font-style:normal;padding:2px 9px 1px;margin-right:8px;border-radius:8px;
  background:rgba(255,255,255,.16);color:#fff;vertical-align:1px}
#nrLoad .nrl-tip b{color:#fff}
@media (max-width:600px){#nrLoad{--w:74px}#nrLoad .nrl-road{margin-top:56px}}
@media (prefers-reduced-motion:reduce){#nrLoad .nrl-st,#nrLoad .nrl-lines,#nrLoad .nrl-spark{display:none}#nrLoad .nrl-spin{animation-duration:2s}}`;

  // the wheel: knobbly tyre, neon rim lip, five split spokes, drilled brake disc, hub (all of it spins)
  let spokes = '';
  for (let i = 0; i < 5; i++) spokes += `<g transform="rotate(${i * 72})"><path d="M-1.6 -9 L-6.6 -33.5 L-3 -34 L1.4 -9.4Z"/><path d="M1.6 -9 L6.6 -33.5 L3 -34 L-1.4 -9.4Z"/></g>`;
  const wheel = `<svg viewBox="-50 -50 100 100" aria-hidden="true">
  <g class="nrl-spin">
    <circle r="44" fill="none" stroke="#151b2e" stroke-width="11"/>
    <circle r="46.2" fill="none" stroke="#2c3858" stroke-width="5.5" stroke-dasharray="5.2 4.4"/>
    <circle r="49" fill="none" stroke="#070b16" stroke-width="1.4"/>
    <circle r="38.4" fill="none" stroke="var(--c)" stroke-width="3.6"/>
    <circle r="36.4" fill="#0f1628"/>
    <circle r="20" fill="none" stroke="#7f8ba3" stroke-width="5" stroke-dasharray="2.6 3.2"/>
    <circle r="22.6" fill="none" stroke="#56627a" stroke-width="1.2"/>
    <g fill="#e4ecf7">${spokes}</g>
    <circle r="9" fill="var(--c)"/><circle r="9" fill="none" stroke="#070b16" stroke-width="1.6"/>
    <circle r="3.6" fill="#fff"/>
  </g>
  <path d="M-38 -16 A41 41 0 0 1 -14 -38.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/>
</svg>`;
  // streaks rushing past in the background (a few, each its own speed)
  let streaks = '';
  [[12, 38, 1.6, 0], [24, 22, 2.3, -.8], [41, 30, 1.9, -1.3], [63, 44, 1.4, -.4], [78, 26, 2.6, -1.9], [90, 34, 2.0, -.2]]
    .forEach(([top, w, dur, delay]) => { streaks += `<i class="nrl-st" style="top:${top}%;width:${w}vw;animation-duration:${dur}s;animation-delay:${delay}s"></i>`; });

  let root = null, prog = 0, tipTimer = 0, tipIdx = Math.floor(Math.random() * TIPS.length), closing = null;
  const q = s => root && root.querySelector(s);

  function build(text) {
    if (!document.getElementById('nrLoadCss')) {
      const st = document.createElement('style'); st.id = 'nrLoadCss'; st.textContent = css;
      document.head.appendChild(st);
    }
    root = document.createElement('div'); root.id = 'nrLoad'; root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'polite');
    root.innerHTML = `${streaks}<img class="nrl-logo" src="assets/logo/logo.svg" alt="" draggable="false">
<div class="nrl-road"><div class="nrl-track"></div><div class="nrl-trail"></div>
  <div class="nrl-car"><div class="nrl-wheel"><div class="nrl-glow"></div><div class="nrl-lines"><i></i><i></i><i></i></div><i class="nrl-spark"></i><i class="nrl-spark"></i><i class="nrl-spark"></i>${wheel}</div></div></div>
<div class="nrl-info"><span class="nrl-txt"></span><span class="nrl-pct">0%</span></div>
<div class="nrl-tip"></div>`;
    (document.body || document.documentElement).appendChild(root);
    prog = 0; closing = null;
    paint(0.03, text || 'Loading');
    showTip();
    clearInterval(tipTimer); tipTimer = setInterval(nextTip, 4200);
  }
  function showTip() { const t = q('.nrl-tip'); if (t) t.innerHTML = '<em>TIP</em>' + TIPS[tipIdx % TIPS.length]; }
  function nextTip() {
    const t = q('.nrl-tip'); if (!t) return;
    t.style.opacity = 0;
    setTimeout(() => { tipIdx++; showTip(); t.style.opacity = 1; }, 350);
  }
  function paint(p, text) {
    if (!root) return;
    if (p > prog) prog = Math.min(1, p);
    q('.nrl-trail').style.transform = `scaleX(${prog})`;
    q('.nrl-car').style.transform = `translateX(${(prog * 100).toFixed(2)}%)`;
    q('.nrl-pct').textContent = Math.round(prog * 100) + '%';
    if (text != null) q('.nrl-txt').textContent = text;
  }
  function remove() { clearInterval(tipTimer); if (root) root.remove(); root = null; closing = null; }

  window.NRLoader = {
    mount(text) { if (!root) build(text); },
    show(text) { if (root && !closing) return paint(0, text); remove(); build(text); },
    set(p, text) { if (root && !closing) paint(p, text); },
    text(t) { if (root && !closing) q('.nrl-txt').textContent = t; },
    active() { return !!root && !closing; },
    done(text = 'GO!') {
      if (!root) return Promise.resolve();
      if (closing) return closing;
      paint(1, text);
      const el = root;
      closing = new Promise(res => {
        setTimeout(() => el.classList.add('go'), 260);          // the wheel rides off to the right ...
        setTimeout(() => el.classList.add('out'), 420);         // ... while the screen fades away
        setTimeout(() => { if (root === el) remove(); res(); }, 900);
      });
      return closing;
    },
    hide() { remove(); },
  };
})();
