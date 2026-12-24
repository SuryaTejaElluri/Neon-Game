// =====================================================================
// Loading screens (lobby and races). There are six, played in shuffled order: every loading shows the next one.
//   ride    your own biker is the progress bar: he rides to the portal and pulls his light trail behind him
//   poster  a rider from the shop, like the title card of an anime (POSTERS)
//   crew    side by side: in a race everyone who rides, lit up as soon as he has loaded; in the lobby the outfits
//   map     where you are going, with petals or snow; lanterns light up one by one
//   portal  you fly down the tunnel behind your own biker
//   manga   your own biker in comic panels that slam in one after the other
// Everything behind them loads in the meantime, and the screen only leaves when the page says it is all there. Whatever
// moves is a CSS transform or opacity: that runs on the graphics card, so it stays smooth while the page is busy.
//
//   <script src="js/loader.js"></script>                in <head>
//   <script>NRLoader.mount('Loading the arena')</script> first thing in <body>
//   NRLoader.run([files], start)     loads the page's scripts, but shows the screen first; start() when they have run
//   NRLoader.set(0.4, 'Loading riders 2/6')   progress 0..1 (never goes back) + what is happening
//   NRLoader.riders([{ name, color, you }])   who is in the race; NRLoader.face(i, canvas): number i has loaded
//   NRLoader.shows                            which screen is up ('crew' wants the faces)
//   NRLoader.done()                           fills up, makes its exit -> Promise
//   NRLoader.show('Starting the race', url)   bring one back; url: this page opens next, and the screen goes on there where it was
//   NRLoader.hide()                           gone at once (an error message needs the screen)
//   NRLoader.warm()                           fetch the next screen's pictures while there is time
//   NRLoader.map                              the map the screen talks about (the lobby builds this one)
//
// Pictures: assets/load/ (node tools/make-models.js load; map-* and night-* are photographs of the maps). Your own biker:
// photographed in the lobby and kept in this browser (js/snap.js). To look at one screen: ?load=manga in the address.
// =====================================================================
(function () {
  'use strict';
  const A = 'assets/load/', V = '?1';                       // V: change it when a picture changes (browsers keep them for a week)
  const PAGE = /game\.html/.test(location.pathname) ? 'race' : /ball\.html/.test(location.pathname) ? 'ball' : 'lobby';
  const KINDS = PAGE === 'ball' ? ['ride', 'poster', 'portal', 'manga'] : ['ride', 'poster', 'crew', 'map', 'portal', 'manga'];
  const keep = (box, k, v) => { try { const s = window[box]; if (v === undefined) return JSON.parse(s.getItem(k)); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch (e) {} return null; };
  const me = keep('localStorage', 'nr_profile') || {}, low = (keep('localStorage', 'nr_settings_v1') || {}).graphics === 'low';
  const COLOR = /^#[0-9a-f]{6}$/i.test(me.color) ? me.color : '#1e8cff';
  let page = PAGE, args = new URLSearchParams(location.search);      // what the screen talks about: this page, or the one that opens next

  // ---------------- what they tell
  const MAPS = {                                              // (a new map in js/catalog.js: add its name, colours, what falls from the sky, and its two pictures)
    harbor: { name: 'FROZEN HARBOR', two: 'FROZEN<br>HARBOR', deep: '#081a44', lite: '#bfe6ff', drop: 'snow', road: ['#3d62b4', '#1d3375', '#0b1440'], wall: ['#2a1064', '#ff4fd8'], hoop: ['#74c6ff', '#5db4f2', '#2d74c6'] },
    sakura: { name: 'SAKURA NIGHT', two: 'SAKURA<br>NIGHT', deep: '#2a0a3e', lite: '#ffd0e4', drop: 'petals', road: ['#8d6ab8', '#4a2f7a', '#1c0c3a'], wall: ['#5a0c22', '#ffc46b'], hoop: ['#ff6a5e', '#d42a2f', '#8f1220'] },
  };
  const any = l => l[Math.floor(Math.random() * l.length)];
  let MAP = MAPS[args.get('map')] ? args.get('map') : page === 'race' ? 'harbor' : MAPS[me.map] ? me.map : me.map === 'random' ? any(Object.keys(MAPS)) : 'harbor';
  const POSTERS = [                                           // c: main colour, second colour, dark, dark on the right
    { id: 'shogun', tag: 'LEGENDARY OUTFIT', bike: 'HAZARD', hue: '#b6ff2e', map: 'sakura', c: ['#ff2b3d', '#ffc53d', '#16051b', '#45071f'], text: 'Red samurai armour, a grinning iron mask and golden horns.' },
    { id: 'bones', tag: 'EPIC OUTFIT', bike: 'REAPER', hue: '#ffffff', map: 'harbor', c: ['#19c8ff', '#b9f6ff', '#050a1f', '#0a2f58'], text: 'A skeleton that glows in the dark, with burning eyes.' },
    { id: 'shinobi', tag: 'EPIC OUTFIT', bike: 'JADE', hue: '#ffc53d', map: 'sakura', c: ['#20c96a', '#ffd76a', '#04120f', '#0b3f34'], text: 'A ninja in indigo: katana on the back, red scarf in the wind.' },
    { id: 'cosmo', tag: 'LEGENDARY OUTFIT', bike: 'PHOENIX', hue: '#ffd76a', map: 'harbor', c: ['#ff7a1a', '#ffe08a', '#190a2c', '#5a1d4a'], text: 'An astronaut with a jet pack, hoses and a big round helmet.' },
    { id: 'street', tag: 'FREE OUTFIT', bike: 'TIDAL', hue: '#7fe3ff', map: 'harbor', c: ['#2f7bff', '#7fe3ff', '#060b24', '#12307a'], text: 'Black techwear: hoodie, chest rig, cargo trousers.' },
  ];
  const CREW = [['street', 'STREET', '#1e8cff'], ['bones', 'BONES', '#19c8ff'], ['shinobi', 'SHINOBI', '#2fd158'], ['cosmo', 'COSMO', '#ff8a1f'], ['shogun', 'SHOGUN', '#ff3b30'], ['none', 'WIZARD', '#ffc400']];
  // who will be on the start line, as far as we know before the race page has asked
  function lineUp() {
    const m = match(), ps = m && m.players || [], mine = m && m.teams && (ps.find(p => p.id === m.you) || {}).team;
    if (m ? m.teams : args.get('teams')) {                     // teams: your side in blue, then the other one in red
      const side = us => { const l = (m ? ps.filter(p => (p.team === mine) === us) : us ? [{ name: me.name }] : []).map(p => ({ name: p.name, color: us ? '#2b9bff' : '#ff2a3c', you: !m || p.id === m.you })); while (l.length < size) l.push({ name: '', color: us ? '#2b9bff' : '#ff2a3c' }); return l; }, size = m ? m.size || 5 : +args.get('teams') || 5;
      return [...side(true), ...side(false)];
    }
    if (m ? m.dragon : args.get('dragon')) { const l = (m ? m.players || [] : [{ name: me.name, color: COLOR }]).map(p => ({ name: p.name, color: p.color, you: !m || p.id === m.you })); while (l.length < 6) l.push({ name: '', color: '#ff9a1c' }); return l; }      // all against the dragon
    const list = m && m.players ? m.players.map(p => ({ name: p.name, color: p.color, you: p.id === m.you })) : args.get('room') ? [] : [{ name: me.name, color: COLOR, you: true }];
    while (list.length < (m && !m.fillAI ? 2 : 6)) list.push({ name: '', color: '#3a4a9a' }); return list;
  }
  const sides = m => { const n = (m ? m.size : +args.get('teams')) || 5; return n + ' against ' + n; };
  const TIPS = [
    'Grab <b>JUMP</b> to hop clean over a trail that is about to box you in.',
    '<b>INVINCIBLE</b> lets you ride straight through trails for 4 seconds.',
    '<b>SPEED</b> pushes you to 230 km/h. Use it to cut across a rival.',
    '<b>TRAIL CUTTER</b> erases the trail in front of you. You get one shot, so save it for when you are boxed in.',
    'A <b>DECOY</b> rides off looking just like you, and its trail crashes rivals. You ride through it safely.',
    'The name and power badge above each rider show who they are and what power they just used.',
    'Jump off a fence ramp into a <b>WARP GATE</b> and you fly out of the ring on the opposite fence.',
    '<b>MAGNET</b> pulls nearby riders toward your trail for 3 seconds.',
    '<b>GHOST TRAIL</b> makes your trail invisible to everyone else for 4 seconds. It still crashes them.',
    'Get 3 kills in a row and there\'s a <b>BOUNTY</b> on you: your knockout is worth an extra kill.',
    'A <b>HOMING ROCKET</b> is rare. Keep a rider in your sights to lock on, then press E. A sharp turn can shake one off.',
    'A <b>STICKY MINE</b> sticks to whatever it touches, riders included, and blows up anyone who comes close.',
    'Ride through a trail with <b>INVINCIBLE</b> and you burn a hole in it.',
    'Press <b>1</b> to <b>4</b> to send an emote to everyone in the race.',
    'Pick a <b>kill feed effect</b> in the Inventory to make your knockouts stand out.',
    'Ramps throw you high enough to fly over trails.',
    'Riders near the barrier have nowhere to turn. Trap them there.',
    'After a respawn you are shielded for 1.5 seconds.',
    'Brake with <b>S</b> to make a tighter turn.',
    'Your trail is your weapon: ride in front of a rival and let them hit it.',
    'In <b>TEAMS</b> blue is safe and red is danger: the trails of your own side can\'t hurt you.',
    'An <b>ICE WAVE</b> (Freeze) makes everyone near you slow and stiff. Jump over it, or be invincible.',
    'Somebody on your heels? A <b>LIGHT WALL</b> shoots out behind you, to both sides.',
    'In <b>CORE HEIST</b> whoever carries a core is slower. Ride beside your thief and keep the others off.',
    'Your core lies on the ground? Touch it and it goes home at once.',
    'In <b>TEAMS</b> two can close a circle faster than one: ride round a rival from both sides.',
    'In the <b>DRAGON FIGHT</b> everyone rides together. Shoot the dragon with cannon and rocket, and cut it off with your trail.',
  ];
  // before a dragon fight: only what helps there
  const DRAGON_TIPS = [
    'The dragon <b>leaps</b> over a trail it sees coming. After that it is tired: cut it off then!',
    'Cross right in front of its nose: a <b>brave cut</b> counts twice.',
    'When it is after you, hold <b>W</b>. At full speed you get away from its bite.',
    'A <b>red fan</b> on the floor shows where its fire will go. Get out of it at once.',
    'A green patch glows on its body? That is its <b>WEAK SPOT</b>. A rocket there does three times the damage.',
    'Ride a ring around the dragon with your trails. When it is <b>boxed in</b>, it is stunned, and the cannon hits three times as hard.',
    'At half its health it <b>takes to the sky</b>. Everybody shoot: if it isn\'t down in time, it dives at one of you.',
    'A <b>red circle</b> on the floor? The dragon comes down right there. Ride out of it!',
    'You aim at what you look at. Turn the camera with the <b>mouse</b> to shoot sideways or back.',
    'Your own trails and those of your team can\'t hurt you. Weave them right across its way.',
    'Your team shares its <b>lives</b>, and every knockout costs one. When they are gone, the dragon wins.',
    'Every hit makes the dragon <b>shorter</b>. Its body is as dangerous as its head.',
  ];
  const tips = () => { const m = match(); return page === 'race' && (m ? m.dragon : args.get('dragon')) ? DRAGON_TIPS : TIPS; };
  const SHOUTS = [['VROOOM!', 'CLICK!'], ['BRAAAP!', 'GRRRIP!'], ['WROOOM!', 'CLACK!']];
  // the line under the map's name
  const match = () => { const m = keep('sessionStorage', 'nr_match'); return m && args.get('room') && m.room === args.get('room') ? m : null; };
  function raceLine() {
    const m = match();
    if (page !== 'race') return 'Light bikes, glowing trails, one winner';
    if (!m) return args.get('room') ? 'Up to six riders, one winner' : args.get('dragon') ? 'Everyone together against a giant dragon' : args.get('survival') ? 'You alone, wave after wave' : args.get('teams') ? sides() + ' · first team to win 5 rounds' : 'You against five computer riders';
    if (m.dragon) return 'Everyone together against a giant dragon';
    if (m.heist) return `Core Heist · ${sides(m)} · ` + (m.mode === 'timer' ? `most cores in ${m.minutes} minutes` : `first team to steal ${m.cores} cores`);
    if (m.teams) return sides(m) + ' · ' + (m.mode === 'timer' ? `the team with most kills in ${m.minutes} minutes` : m.mode === 'score' ? `first team to ${m.target} kills` : 'first team to win 5 rounds');
    const n = m.players ? m.players.length : 0, who = m.quick ? 'Quick Play' : n > 1 ? n + ' friends in the room' : 'Custom room';
    return who + ' · ' + (m.mode === 'timer' ? `most kills in ${m.minutes} minutes` : m.mode === 'score' ? `first to ${m.target} kills` : 'first to win 5 rounds');
  }

  // your own biker, if the lobby has taken his pictures; until then somebody from the shop
  const shots = keep('localStorage', 'nr_shots'), MINE = shots && shots.pics && shots.pics.side ? shots : null;
  const pic = k => (MINE && MINE.pics[k]) || A + k + '.webp' + V, WHEELS = (MINE && MINE.wheels) || [[0.232, 0.7828, 0.3881], [0.7745, 0.7828, 0.3881]], TINT = MINE ? MINE.color || COLOR : '#22d3ff';

  // ---------------- drawing helpers
  // sizes in the CSS below: 10u = 10 pixels on a 1366 x 768 screen (430 x 860 on a phone held upright), 10W / 10H / 10M = 10 % of the
  // width / height / longer side; --n: how many times something 20u big has to grow to fill the screen
  const css = s => s.replace(/(-?\d*\.?\d+)([uWHM])\b/g, 'calc($1*var(--$2))');
  // speed lines around the middle of a square
  function lines(n, r0, seed) {
    let s = seed, o = ''; const R = () => (s = s * 16807 % 2147483647) / 2147483647, P = (a, r) => Math.round(Math.cos(a) * r) + ' ' + Math.round(Math.sin(a) * r);
    for (let i = 0; i < n; i++) { const a = R() * 6.2832, t = 0.004 + R() * 0.014; o += `M${P(a, r0 * (0.8 + R() * 0.8))}L${P(a - t, 1500)}L${P(a + t, 1500)}Z`; }
    return `<svg viewBox="-1000 -1000 2000 2000"><path d="${o}"/></svg>`;
  }
  const burst = (n, r0, cls = '') => `<div class="l-ln ${cls}">${lines(n, r0, 7)}${lines(n, r0, 41)}${low ? '' : lines(n, r0, 97)}</div>`;
  // the whirl inside a portal: arms of light around a bright eye
  function whirl(hex, n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), D = d.data;
    const me = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), dark = me.map(v => v * 0.12 + 5), lite = me.map(v => 255 - (255 - v) * 0.16), k = 1500 / n;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const dx = (x + 0.5 - n / 2) * k, dy = (y + 0.5 - n / 2) * k, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx), l = Math.log(r + 8);
      const v = Math.sin(a * 4 + l * 4.94), u = Math.sin(a * 9 + l * 11.8 + 1.4), h = 0.5 + 0.5 * v, q = u > 0 ? u ** 5 * 0.3 * h : 0, w = v > 0.8 ? (v - 0.8) * 4 : 0, e = Math.min(1, Math.exp(-r / 110) * 1.5), f = 0.35 + 0.65 * Math.min(1, 420 / (r + 60));
      for (let j = 0; j < 3; j++) { let p = dark[j] + (me[j] - dark[j]) * h; p += (lite[j] - p) * w; p += (lite[j] - p) * q; p += (255 - p) * e; D[i + j] = p * f; }
      D[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); return c;
  }
  const WALL = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 32" preserveAspectRatio="none"><path fill="#1a0a44" d="M8 3h196v26H8z"/><path fill="#ff9a2f" d="M40 6l14 10-14 10h14l14-10L54 6zM74 6l14 10-14 10h14l14-10L88 6zM108 6l14 10-14 10h14l14-10L122 6zM142 6l14 10-14 10h14l14-10L156 6z"/><path fill="#5a2aa8" d="M214 3h36v26h-36z"/></svg>';      // the barrier around the arena
  const svgUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  // petals or snow: one tile that repeats, so the whole sky moves as one piece
  function falling(kind, n, seed) {
    let s = seed, o = ''; const R = () => (s = s * 16807 % 2147483647) / 2147483647, S = 640;
    for (let i = 0; i < n; i++) {
      const x = 30 + R() * (S - 60), y = 30 + R() * (S - 60), k = 0.7 + R() * 1.1;
      o += kind === 'petals' ? `<path d="M0-9C7-7 9 2 0 11-9 2-7-7 0-9z" fill="${R() < 0.6 ? '#ffb3d4' : '#ff7fb2'}" transform="translate(${x | 0} ${y | 0}) rotate(${R() * 360 | 0}) scale(${k.toFixed(2)})"/>` : `<circle cx="${x | 0}" cy="${y | 0}" r="${(k * 3).toFixed(1)}" fill="#fff" opacity="${(0.55 + R() * 0.45).toFixed(2)}"/>`;
    }
    return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${o}</svg>`);
  }
  const img = (src, cls = '', more = '') => `<img class="l-pic ${cls}" src="${src}" alt="" draggable="false" decoding="async" fetchpriority="high" ${more}>`;
  const logo = '<img class="l-logo" src="assets/logo/logo.svg" alt="" draggable="false">', tip = '<div class="l-tip"></div>', pct = (cls = '') => `<div class="l-pct ${cls}"><b>0</b><small>%</small></div>`, txt = '<div class="l-txt"></div>';

  const BASE = `
#nrLoad{--c:${COLOR};--t:0s;--p:0;--u:1px;--W:13.66px;--H:7.68px;--M:13.66px;position:fixed;inset:0;z-index:1000;overflow:hidden;color:#fff;background:#0b1236;font-family:"Lilita One","Segoe UI",system-ui,sans-serif;font-size:20u;line-height:1.1;letter-spacing:.02em;user-select:none;-webkit-user-select:none;transition:opacity .36s ease}
#nrLoad.out{opacity:0;pointer-events:none}
#nrLoad :is(div,i,img,svg,canvas){position:absolute;display:block;max-width:none;margin:0;box-sizing:border-box}
#nrLoad :is(b,small,em,span){font-weight:400;font-style:normal}
#nrLoad .l-logo{left:34u;top:24u;width:210u;z-index:9}
#nrLoad .l-txt{text-transform:uppercase;white-space:nowrap;font-size:32u;text-shadow:0 3u 0 rgba(4,8,36,.55)}
#nrLoad .l-pct{white-space:nowrap;font-size:118u;line-height:1;font-variant-numeric:tabular-nums;text-shadow:0 5u 0 rgba(4,8,36,.6)}
#nrLoad .l-pct small{font-size:.54em}
#nrLoad .l-tip{font:600 max(12.5px,19u)/1.35 "Segoe UI",system-ui,sans-serif;letter-spacing:0;color:#e9f0ff;transition:opacity .3s;text-shadow:0 1px 3px rgba(0,0,20,.6)}
#nrLoad .l-tip b{font-weight:800;color:#fff}
#nrLoad .l-tip em{font:400 .84em "Lilita One","Segoe UI",sans-serif;letter-spacing:.06em;background:rgba(255,255,255,.22);border-radius:.45em;padding:.1em .6em .16em;margin-right:.55em;text-shadow:none}
#nrLoad .l-ln{left:50%;top:50%;width:0;height:0}
#nrLoad .l-ln svg{width:230M;height:230M;left:-115M;top:-115M;fill:currentColor;opacity:0;animation:lFlick .27s steps(1) infinite}
#nrLoad .l-ln svg:nth-child(2){animation-delay:.09s}#nrLoad .l-ln svg:nth-child(3){animation-delay:.18s}
@keyframes lFlick{0%{opacity:1}${low ? '50' : '33.4'}%,100%{opacity:0}}
#nrLoad .l-flash{inset:0;opacity:0;background:radial-gradient(circle at 50% 42%,#fff 20%,var(--lite));pointer-events:none;z-index:8}
#nrLoad.on .l-flash{animation:lFlash .42s ease-out both;animation-delay:var(--t)}
@keyframes lFlash{from{opacity:1}to{opacity:0}}
#nrLoad .l-spin{animation:lSpin 9s linear infinite}
@keyframes lSpin{to{transform:rotate(360deg)}}
#nrLoad .l-pic{transition:opacity .22s}#nrLoad .l-pic:not(.ok){opacity:0}
#nrLoad.wait .l-in{visibility:hidden}#nrLoad.wait :is(.l-in,.l-in *){animation-play-state:paused}
@media (prefers-reduced-motion:reduce){#nrLoad *{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}#nrLoad .l-ln svg:first-child{opacity:.6}}`;

  // ---------------- the six screens: css, html() and, if they need them, up() once it stands and paint(progress)
  const SCREENS = {
    ride: {
      css: `
#nrLoad{--g:68H}#nrLoad.tall{--g:62H}
#nrLoad .l-sky{inset:-3%;background:var(--sky) 50% 100%/cover;animation:lPan 24s linear infinite alternate}
@keyframes lPan{from{transform:translateX(1.4%)}to{transform:translateX(-1.4%)}}
#nrLoad .l-dim{inset:0;background:linear-gradient(180deg,rgba(5,9,36,.72),transparent 42%)}
#nrLoad .l-wall{left:0;right:0;top:calc(var(--g) - 62u);height:40u;overflow:hidden;background:var(--w1);border:solid var(--w2);border-width:4u 0;box-shadow:0 0 26u rgba(255,120,190,.42)}
#nrLoad .l-wall i{left:0;top:0;height:100%;width:calc(100W + 260u);animation:lWall .34s linear infinite;background:var(--wall) 0 0/260u 100% repeat-x}
@keyframes lWall{to{transform:translateX(calc(-260*var(--u)))}}
#nrLoad .l-road{left:0;right:0;top:calc(var(--g) - 18u);bottom:0;overflow:hidden;background:linear-gradient(180deg,var(--r1) 0,var(--r2) 26%,var(--r3) 78%)}
#nrLoad .l-road i{left:0;height:7u;width:calc(100W + 420u);top:74u;animation:lRoad .2s linear infinite;background:repeating-linear-gradient(90deg,rgba(255,255,255,.55) 0 200u,transparent 200u 420u)}
#nrLoad .l-road i+i{top:16u;height:4u;opacity:.5;animation-duration:.27s}
@keyframes lRoad{to{transform:translateX(calc(-420*var(--u)))}}
#nrLoad .l-gate{left:84W;top:calc(var(--g) - 352u);width:352u;height:352u;transform:translateX(-50%) scaleX(.56)}
#nrLoad .l-gate .l-foot{left:-6%;right:-6%;bottom:-16u;height:74u;background:linear-gradient(180deg,var(--h1),var(--h3) 34%,var(--r3));clip-path:polygon(9% 0,91% 0,100% 100%,0 100%)}
#nrLoad .l-hoop{inset:0;border-radius:50%;background:conic-gradient(var(--h2) 0 8%,var(--h3) 0 16%,var(--h1) 0 25%,var(--h3) 0 33%,var(--h2) 0 41%,var(--h3) 0 50%,var(--h1) 0 58%,var(--h3) 0 66%,var(--h2) 0 75%,var(--h3) 0 83%,var(--h1) 0 91%,var(--h3) 0);box-shadow:0 0 70u var(--c),0 0 0 4u #0a1540}
#nrLoad .l-eye{inset:34u;border-radius:50%;overflow:hidden;border:7u solid #e9f8ff;box-shadow:0 0 30u var(--c)}
#nrLoad .l-eye canvas{width:150%;height:150%;left:-25%;top:-25%;animation:lSpin 3.2s linear infinite}
#nrLoad .l-run{left:0;top:0;height:100%;width:84W;overflow:hidden}
#nrLoad .l-go{left:0;top:0;width:100%;height:100%;transform:translateX(calc(1W + var(--p)*(83W - 480u)));transition:transform 1.7s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-strip{right:calc(100% - 118u);top:calc(var(--g) - 158u);width:130W;height:150u;overflow:hidden}
#nrLoad .l-strip i{left:0;top:0;height:100%;width:calc(130W + 1087u);background:var(--trail) 0 0/1087u 100% repeat-x;animation:lTrail .95s linear infinite}
@keyframes lTrail{to{transform:translateX(calc(-1087*var(--u)))}}
#nrLoad .l-shine{right:calc(100% - 330u);top:calc(var(--g) - 8u);width:130W;height:58u;background:linear-gradient(180deg,var(--c),transparent);opacity:.34}
#nrLoad .l-bike{left:0;top:calc(var(--g) - 362.1u);width:500u;height:372u;animation:lBump .17s ease-in-out infinite alternate}
@keyframes lBump{from{transform:translateY(calc(1.1*var(--u)))}to{transform:translateY(calc(-1.3*var(--u))) rotate(-.25deg)}}
#nrLoad .l-bike .l-side{left:0;top:0;width:100%;height:100%}
#nrLoad .l-wh{transform:translate(-50%,-50%)}
#nrLoad .l-wh img{width:100%;height:100%;animation:lSpin .5s linear infinite}
#nrLoad .l-shade{left:30u;top:calc(var(--g) - 16u);width:440u;height:34u;border-radius:50%;background:radial-gradient(closest-side,rgba(2,5,24,.8),transparent)}
#nrLoad .l-st{left:0;height:3u;border-radius:3u;background:linear-gradient(90deg,rgba(255,255,255,.75),rgba(255,255,255,0));animation:lStreak 1s linear infinite}
@keyframes lStreak{from{transform:translateX(calc(106*var(--W)))}to{transform:translateX(calc(-60*var(--W)))}}
#nrLoad .l-boom{left:84W;top:calc(var(--g) - 176u);width:40u;height:40u;margin:-20u;border-radius:50%;background:radial-gradient(circle,#fff 40%,var(--c) 75%,transparent);opacity:0;z-index:7}
#nrLoad .l-pct{right:46u;top:36u}
#nrLoad .l-txt{left:52u;top:calc(var(--g) + 74u)}
#nrLoad .l-tip{left:52u;top:calc(var(--g) + 122u);max-width:62W}
#nrLoad.go .l-go{transform:translateX(104W);transition:transform .42s cubic-bezier(.5,0,.8,.5)}
#nrLoad.go .l-boom{animation:lBoom .5s .26s ease-in both}
@keyframes lBoom{from{transform:scale(.2);opacity:0}25%{opacity:1}to{transform:scale(calc(var(--n)*1.4));opacity:1}}
#nrLoad.tall .l-gate{transform:translateX(-50%) scale(.5,.88);transform-origin:50% 100%}
#nrLoad.tall .l-go{transform:translateX(calc(1W + var(--p)*(83W - 252u)))}
#nrLoad.tall .l-size{transform:scale(.54);transform-origin:0 var(--g)}
#nrLoad.tall.go .l-go{transform:translateX(104W)}
#nrLoad.tall .l-pct{right:0;left:0;top:19H;text-align:center;font-size:104u}
#nrLoad.tall .l-txt{left:0;right:0;top:75H;text-align:center;font-size:25u}
#nrLoad.tall .l-tip{left:7W;right:7W;max-width:none;top:81H;text-align:center;font-size:max(13px,16u)}`,
      html: () => `<div class="l-sky"></div><div class="l-dim"></div>${[[14, 26, 1.1, 0], [31, 18, 1.6, -0.7], [44, 34, 0.9, -0.3], [53, 22, 1.3, -1]].map(([t, w, d, o]) => `<i class="l-st" style="top:${t}%;width:${w}%;animation-duration:${d}s;animation-delay:${o}s"></i>`).join('')}
<div class="l-wall"><i></i></div><div class="l-road"><i></i><i></i></div>
<div class="l-gate"><div class="l-hoop"></div><div class="l-eye"></div><div class="l-foot"></div></div>
<div class="l-run"><div class="l-go"><div class="l-size" style="inset:0"><div class="l-shine"></div><div class="l-strip"><i></i></div><div class="l-shade"></div>
<div class="l-bike l-in">${WHEELS.map(([x, y, h]) => `<div class="l-wh" style="left:${x * 100}%;top:${y * 100}%;height:${h * 100}%;width:${h * 100 / 1.344}%">${img(pic('spin'))}</div>`).join('')}${img(pic('side'), 'l-side')}</div></div></div></div>
<div class="l-boom"></div>${logo}${pct()}${txt}${tip}`,
      up(root) { for (const [k, v] of [['--c', TINT], ['--trail', `url("${pic('trail')}")`], ['--wall', svgUrl(WALL)], ['--sky', `url("${A}night-${MAP}.webp${V}")`], ...[['r', 'road'], ['w', 'wall'], ['h', 'hoop']].flatMap(([k, n]) => MAPS[MAP][n].map((c, i) => [`--${k}${i + 1}`, c]))]) root.style.setProperty(k, v); root.querySelector('.l-eye').append(whirl(TINT, 200)); },
      out: 560,
    },

    poster: {
      css: `
#nrLoad{background:var(--k3)}
#nrLoad .l-far{inset:-4%;background:var(--far) 60% 40%/cover;animation:lDrift 14s linear infinite alternate}
@keyframes lDrift{from{transform:scale(1.12) translateX(2.4%)}to{transform:scale(1.12) translateX(-2.4%)}}
#nrLoad .l-tone{inset:0;background:linear-gradient(90deg,var(--k3) 30%,transparent 78%),linear-gradient(0deg,var(--k3),transparent 40%);opacity:.86}
#nrLoad .l-ln{left:71%;top:44%;color:var(--k2);opacity:.38}
#nrLoad .l-who{right:4W;bottom:-13H;height:112H;width:calc(112H*.94);animation:lWho .62s cubic-bezier(.16,1.1,.3,1) both;animation-delay:calc(var(--t) + .08s)}
@keyframes lWho{from{transform:translateX(70%) scale(1.25);opacity:0}30%{opacity:1}to{transform:none}}
#nrLoad .l-who img{height:100%;width:100%;object-fit:contain;object-position:50% 100%;transform-origin:55% 80%;animation:lHover 7s ease-in-out infinite alternate}
@keyframes lHover{from{transform:scale(1)}to{transform:scale(1.045) translateX(-1.2%)}}
#nrLoad .l-slab{left:-16W;top:-4%;height:108%;width:60W;transform:skewX(-11deg);transform-origin:50% 50%}
#nrLoad .l-slab i{inset:0;animation:lSlab .5s cubic-bezier(.2,.9,.25,1) both;animation-delay:var(--t)}
@keyframes lSlab{from{transform:translateX(-110%)}to{transform:none}}
#nrLoad .l-slab i:nth-child(1){background:var(--k1);left:26u;right:-34u;animation-delay:calc(var(--t) + .1s)}
#nrLoad .l-slab i:nth-child(2){background:var(--k2);right:-14u;animation-delay:calc(var(--t) + .05s)}
#nrLoad .l-slab i:nth-child(3){background:linear-gradient(90deg,var(--k3) 48%,var(--k4))}
#nrLoad .l-say{left:46u;top:29H;transform:skewX(-9deg)}
#nrLoad .l-say>*{position:relative}
#nrLoad .l-tag{font-size:29u;letter-spacing:.1em;color:var(--k2);animation:lUp .4s ease-out both;animation-delay:calc(var(--t) + .3s)}
#nrLoad .l-name{display:flex;font-size:158u;line-height:1.02;letter-spacing:0;white-space:nowrap}
#nrLoad .l-name b{display:block;text-shadow:7u 7u 0 var(--k1);-webkit-text-stroke:3u var(--k3);animation:lSlam .34s cubic-bezier(.2,1.5,.4,1) both}
@keyframes lSlam{from{transform:scale(2.6) rotate(-8deg);opacity:0}45%{opacity:1}to{transform:none}}
@keyframes lUp{from{transform:translateY(60%);opacity:0}to{transform:none}}
#nrLoad .l-on{font-size:33u;margin-top:10u;animation:lUp .4s ease-out both;animation-delay:calc(var(--t) + .72s)}
#nrLoad .l-about{font:600 max(12.5px,21u)/1.35 "Segoe UI",system-ui,sans-serif;letter-spacing:0;width:400u;margin-top:14u;opacity:.9;animation:lUp .4s ease-out both;animation-delay:calc(var(--t) + .82s)}
#nrLoad .l-bar{left:46u;right:46u;top:85.5H;height:34u;transform:skewX(-24deg);background:rgba(6,4,20,.8);border:3u solid #fff;overflow:hidden}
#nrLoad .l-bar i{inset:0;background:linear-gradient(90deg,var(--k1),var(--k2));transform-origin:0 0;transform:scaleX(var(--p));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{right:58u;top:calc(85.5H - 82u);font-size:74u}
#nrLoad .l-txt{left:58u;top:calc(85.5H - 40u);font-size:24u}
#nrLoad .l-tip{left:50u;right:50u;top:calc(85.5H + 50u)}
#nrLoad .l-foot{left:0;right:0;bottom:0;height:34H;background:linear-gradient(0deg,var(--k3) 22%,transparent);opacity:.92}
#nrLoad.go .l-who{animation:lRush .52s cubic-bezier(.6,0,.9,.4) both}
@keyframes lRush{to{transform:translateX(-46%) scale(1.9)}}
#nrLoad.go .l-slab{transition:transform .42s cubic-bezier(.6,0,.9,.4);transform:translateX(-105%) skewX(-11deg)}
#nrLoad.go .l-say{transition:transform .36s cubic-bezier(.6,0,.9,.4);transform:translateX(-140%) skewX(-9deg)}
#nrLoad.tall .l-logo{width:150u;left:22u;top:18u}
#nrLoad.tall .l-who{right:auto;left:50%;bottom:36H;height:57H;width:calc(57H*.94);margin-left:calc(-27H*.94)}
#nrLoad.tall .l-ln{left:50%;top:32%}
#nrLoad.tall .l-tone{background:linear-gradient(0deg,var(--k3) 34%,transparent 62%)}
#nrLoad.tall .l-slab{left:-30W;width:160W;top:58%;height:60%;transform:rotate(-7deg)}
#nrLoad.tall .l-slab i:nth-child(1){left:0;right:0;top:-20u}#nrLoad.tall .l-slab i:nth-child(2){right:0;top:-10u}
#nrLoad.tall .l-slab i:nth-child(3){background:linear-gradient(180deg,var(--k4),var(--k3) 60%)}
#nrLoad.tall.go .l-slab{transform:translateY(110%) rotate(-7deg)}
#nrLoad.tall .l-say{left:24u;top:63H}
#nrLoad.tall .l-tag{font-size:19u}#nrLoad.tall .l-name{font-size:92u}#nrLoad.tall .l-on{font-size:22u;margin-top:2u}#nrLoad.tall .l-about{font-size:max(13px,15u);width:370u;margin-top:6u}
#nrLoad.tall .l-bar{left:26u;right:26u;top:87H;height:22u}#nrLoad.tall .l-pct{top:calc(87H - 50u);right:28u;font-size:44u}#nrLoad.tall .l-txt{display:none}#nrLoad.tall .l-tip{left:24u;right:24u;top:calc(87H + 30u);font-size:max(12.5px,14u)}`,
      html(rnd) {
        const s = POSTERS[rnd % POSTERS.length]; let i = 0;
        return `<div class="l-far"></div><div class="l-tone"></div>${burst(70, 210)}<div class="l-who l-in">${img(A + 'hero-' + s.id + '.webp' + V)}</div><div class="l-foot"></div><div class="l-slab"><i></i><i></i><i></i></div>
<div class="l-say"><div class="l-tag">${s.tag}</div><div class="l-name">${[...s.id.toUpperCase()].map(c => `<b style="animation-delay:calc(var(--t) + ${(0.36 + 0.055 * i++).toFixed(3)}s)">${c}</b>`).join('')}</div><div class="l-on">on <span style="color:${s.hue}">${s.bike}</span></div><div class="l-about">${s.text}</div></div>
${logo}${txt}${pct()}<div class="l-bar"><i></i></div>${tip}`;
      },
      up(root, rnd) { const s = POSTERS[rnd % POSTERS.length]; s.c.forEach((c, i) => root.style.setProperty('--k' + (i + 1), c)); root.style.setProperty('--far', `url("${A}map-${s.map}.webp${V}")`); },
      out: 470,
    },

    crew: {
      css: `
#nrLoad{background:#05071a}
#nrLoad .l-row{inset:0 calc(100H*-.0614 - 1u);display:flex;gap:5u}
#nrLoad .l-pn{position:relative;flex:1;overflow:hidden;background:linear-gradient(180deg,#33439a,#1a2354 55%,#0b1032);transform:skewX(-7deg);animation:lDrop .46s cubic-bezier(.2,1.15,.35,1) both;animation-delay:calc(var(--t) + var(--i)*.06s)}
#nrLoad .l-pn:nth-child(even){--y:-104%}
@keyframes lDrop{from{transform:translateY(var(--y,104%)) skewX(-7deg)}to{transform:skewX(-7deg)}}
#nrLoad .l-pn>i{inset:0;opacity:0;background:linear-gradient(180deg,var(--k) 0,#0b1032 92%);transition:opacity .18s}
#nrLoad .l-pn>i+i{background:repeating-linear-gradient(90deg,rgba(255,255,255,.13) 0 12u,transparent 12u 40u);animation:lStripe 1.1s linear infinite}
@keyframes lStripe{from{transform:translateX(calc(-80*var(--u)))}to{transform:none}}
#nrLoad .l-pn>i+i{left:-80u}
#nrLoad .l-up{inset:0;transform:skewX(7deg)}
#nrLoad .l-dark,#nrLoad .l-lit{left:50%;bottom:0;height:calc(100H - 74u);width:calc((100H - 74u)*.66);margin-left:calc((100H - 74u)*-.36)}
#nrLoad .l-dark{background:url(${A}shades.webp${V}) calc(var(--s)*20%) 0/600% 100%;opacity:.86}
#nrLoad .l-lit{transform-origin:50% 60%;opacity:0}
#nrLoad .l-lit>*{width:100%;height:100%}
#nrLoad .l-pn.lit>i{opacity:1}#nrLoad .l-pn.lit .l-dark{opacity:0}
#nrLoad .l-pn.lit .l-lit{opacity:1;animation:lPunch .36s cubic-bezier(.2,1.4,.4,1)}
@keyframes lPunch{from{transform:scale(1.22)}to{transform:none}}
#nrLoad .l-pn::after{content:"";position:absolute;inset:0;background:#fff;opacity:0}
#nrLoad .l-pn.lit::after{animation:lWink .34s ease-out}
@keyframes lWink{from{opacity:.55}to{opacity:0}}
#nrLoad .l-low{left:0;right:0;bottom:0;height:250u;background:linear-gradient(0deg,rgba(5,7,26,.96) 34%,transparent)}
#nrLoad .l-nm{left:8%;right:8%;bottom:88u;text-align:center;font-size:32u;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#8793bd;transition:color .2s}
#nrLoad .l-is{left:0;right:0;bottom:62u;text-align:center;font-size:18u;letter-spacing:.06em;color:#8793bd}
#nrLoad .l-pn.lit .l-nm{color:#fff}#nrLoad .l-pn.lit .l-is{color:#7dff9b}
#nrLoad .l-pn.you .l-nm{color:#ffd23b}
#nrLoad .l-top{left:0;right:0;top:0;height:100u;background:linear-gradient(180deg,rgba(5,7,26,.95),rgba(5,7,26,.6) 70%,transparent);text-align:center;font-size:40u;line-height:84u;text-shadow:0 4u 0 #05071a}
#nrLoad .l-top span{color:#ffc53d}
#nrLoad .l-logo{width:150u;top:18u}
#nrLoad .l-txt{left:0;right:0;top:66u;text-align:center;font-size:18u;color:#c3cff2}
#nrLoad .l-pct{right:36u;top:22u;font-size:44u}
#nrLoad .l-tip{left:40u;right:40u;bottom:22u;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nrLoad .l-line{left:0;right:0;bottom:0;height:10u;background:#1a2350}
#nrLoad .l-line i{inset:0;transform-origin:0 0;transform:scaleX(var(--p));transition:transform 1.4s cubic-bezier(.14,.7,.2,1);background:linear-gradient(90deg,#22d3ff,#fff)}
/* more than six (teams): two rows, your side on top */
#nrLoad .two{flex-wrap:wrap;gap:4u;top:62u}#nrLoad .two .l-pn{flex:0 0 calc(100%/var(--cols) - 5u);height:calc(50% - 2u)}
#nrLoad .two :is(.l-dark,.l-lit){height:calc(50H - 22u);width:calc((50H - 22u)*.66);margin-left:calc((50H - 22u)*-.36);bottom:auto;top:-6u}#nrLoad .two .l-low{height:120u}#nrLoad .two .l-nm{font-size:22u;bottom:30u}#nrLoad .two .l-is{font-size:12u;bottom:14u}#nrLoad .two .l-pn:nth-child(n+7) .l-low,#nrLoad .two .l-low{background:linear-gradient(0deg,rgba(5,7,26,.92) 24%,transparent)}
#nrLoad:has(.two) .l-tip{bottom:14u;text-shadow:0 0 6px #000,0 1px 3px #000}#nrLoad:not(.tall) .two .b2 .l-nm{bottom:62u}#nrLoad:not(.tall) .two .b2 .l-is{bottom:46u}
#nrLoad.tall .two{flex-direction:row}#nrLoad.tall .two .l-pn{flex:0 0 calc(50% - 2u);height:calc(100%/var(--cols) - 3u)}#nrLoad.tall .two :is(.l-dark,.l-lit){height:30H;width:calc(30H*.66);top:-2H;left:70%}
#nrLoad.go{background:transparent}
#nrLoad.go .l-pn{--z:106%;animation:lLift .44s cubic-bezier(.6,0,.85,.4) calc(var(--i)*.03s) both}#nrLoad.go .l-pn:nth-child(even){--z:-106%}
@keyframes lLift{to{transform:translateY(var(--z)) skewX(-7deg)}}
@keyframes lAway{to{transform:translateX(var(--z))}}
#nrLoad.go :is(.l-top,.l-txt,.l-tip,.l-line,.l-logo,.l-pct){opacity:0;transition:opacity .2s}
#nrLoad.tall .l-row{inset:0 0 58u;flex-direction:column;gap:3u}
#nrLoad.tall .l-pn{transform:none;--y:0;animation-name:lSide}
@keyframes lSide{from{transform:translateX(var(--x,104%))}to{transform:none}}
#nrLoad.tall .l-pn:nth-child(even){--x:-104%}
#nrLoad.tall .l-up{transform:none}
#nrLoad.tall :is(.l-dark,.l-lit){height:46H;width:calc(46H*.66);bottom:auto;top:-3.4H;left:66%;margin-left:-15H}
#nrLoad.tall .l-low{height:auto;top:0;width:60%;background:linear-gradient(90deg,rgba(5,7,26,.85) 30%,transparent)}
#nrLoad.tall .l-nm{left:22u;right:44%;bottom:44%;text-align:left;font-size:29u}#nrLoad.tall .l-is{left:22u;text-align:left;bottom:28%;font-size:14u}
#nrLoad.tall .l-pn:first-child .l-nm{bottom:24%}#nrLoad.tall .l-pn:first-child .l-is{bottom:9%}
#nrLoad.tall .l-top{font-size:20u;line-height:44u;height:62u}#nrLoad.tall .l-txt{top:34u;font-size:12.5u}#nrLoad.tall .l-logo{display:none}#nrLoad.tall .l-pct{top:auto;bottom:16u;right:18u;font-size:32u}
#nrLoad.tall .l-tip{bottom:11u;height:45u;left:16u;right:96u;text-align:left;white-space:normal;font-size:max(11.5px,13u);line-height:1.25}
#nrLoad.tall.go .l-pn{animation-name:lAway}`,
      who: () => (page === 'race' ? crew || lineUp() : CREW.map(([id, name, color]) => ({ id, name, color }))),
      cols: (list, row) => { row.classList.toggle('two', list.length > 6); row.style.setProperty('--cols', Math.ceil(list.length / 2)); },
      row: list => list.map((r, i) => `<div class="l-pn${r.you ? ' you' : ''}${list.length > 6 && i >= list.length / 2 ? ' b2' : ''}" style="--i:${i};--s:${i % 6};--k:${r.color}"><i></i><i></i><div class="l-up"><div class="l-dark"></div><div class="l-lit">${r.id ? img(A + 'crew-' + r.id + '.webp' + V) : ''}</div><div class="l-low"></div><div class="l-nm"></div><div class="l-is">${page === 'race' ? 'LOADING …' : ''}</div></div></div>`).join(''),
      html() { const l = this.who(); return `<div class="l-row${l.length > 6 ? ' two' : ''}" style="--cols:${Math.ceil(l.length / 2)}">${this.row(l)}</div>
<div class="l-top">${page === 'race' ? MAPS[MAP].name + ' <span>·</span> THE RIDERS' : 'WHO WILL <span>YOU</span> BE?'}</div>${logo}${txt}${pct()}${tip}<div class="l-line"><i></i></div>`; },
      up(root) { const l = this.who(); root.querySelectorAll('.l-nm').forEach((e, i) => { if (l[i]) e.textContent = l[i].you ? 'YOU' : l[i].name; }); },
      paint(p, root) { if (page !== 'race') root.querySelectorAll('.l-pn').forEach((e, i) => { if (p >= 0.1 + i * 0.145) e.classList.add('lit'); }); },
      full(root) { root.querySelectorAll('.l-pn:not(.lit)').forEach(e => e.classList.add('lit')); },
      out: 480,
    },

    map: {
      css: `
#nrLoad{background:var(--deep)}
#nrLoad .l-view{inset:0;overflow:hidden}
#nrLoad .l-view img{left:50%;top:50%;width:max(100W,177.8H);height:max(100H,56.25W);transform-origin:38.8% 44%;margin:calc(max(100H,56.25W)/-2) 0 0 calc(max(100W,177.8H)/-2);animation:lZoom 16s ease-out both;animation-delay:var(--t)}
@keyframes lZoom{from{transform:scale(1.02)}to{transform:scale(1.2)}}
#nrLoad .l-tone{inset:0;background:linear-gradient(90deg,transparent 42%,var(--deep) 120%),linear-gradient(0deg,var(--deep) 6%,transparent 46%)}
#nrLoad .l-fall{inset:-700u -100u 0;background-size:640u 640u;animation:lFall 7s linear infinite}
#nrLoad .l-fall+.l-fall{background-size:440u 440u;opacity:.75;animation:lFall2 8.5s linear infinite}
@keyframes lFall{to{transform:translate(calc(-640*var(--u)),calc(640*var(--u)))}}
@keyframes lFall2{to{transform:translate(calc(-440*var(--u)),calc(440*var(--u)))}}
#nrLoad .l-fall{right:-760u}
#nrLoad .l-say{right:58u;top:24H;text-align:right}
#nrLoad .l-say>*{position:relative}
#nrLoad .l-tag{font-size:27u;letter-spacing:.14em;color:var(--lite);animation:lUp .4s ease-out both;animation-delay:calc(var(--t) + .2s)}
@keyframes lUp{from{transform:translateY(60%);opacity:0}to{transform:none}}
#nrLoad .l-name{font-size:124u;line-height:.95;letter-spacing:0;text-shadow:0 7u 0 var(--deep),0 0 54u rgba(255,255,255,.35);animation:lStamp .42s cubic-bezier(.2,1.35,.4,1) both;animation-delay:calc(var(--t) + .3s)}
@keyframes lStamp{from{transform:scale(1.7);opacity:0}50%{opacity:1}to{transform:none}}
#nrLoad .l-about{font:600 max(12.5px,21u)/1.35 "Segoe UI",system-ui,sans-serif;letter-spacing:0;margin-top:16u;animation:lUp .4s ease-out both;animation-delay:calc(var(--t) + .55s)}
#nrLoad .l-wire{left:0;right:0;top:calc(80H - 13u);height:3u;background:rgba(6,4,20,.75)}
#nrLoad .l-lamps{left:62u;right:62u;top:80H;height:62u;display:flex;justify-content:space-between}
#nrLoad .l-lamp{position:relative;width:46u;height:62u;border-radius:14u;background:rgba(10,8,34,.72);border:3u solid rgba(255,255,255,.28)}
#nrLoad .l-lamp::before{content:"";position:absolute;left:50%;top:-14u;width:24u;height:9u;margin-left:-12u;border-radius:3u;background:#0c0820}
#nrLoad .l-lamp i{inset:-3u;border-radius:14u;opacity:0;border:3u solid #8a2a10;background:radial-gradient(circle at 50% 60%,#fff6c9,#ffb23b 55%,#f0601a);box-shadow:0 0 34u 8u rgba(255,150,50,.6)}
#nrLoad .l-lamp.lit i{opacity:1;animation:lPop .4s cubic-bezier(.2,1.8,.4,1)}
@keyframes lPop{from{transform:scale(.3)}to{transform:none}}
#nrLoad.snow .l-lamp,#nrLoad.snow .l-lamp i{border-radius:0;border:0;clip-path:polygon(50% 0,96% 26%,82% 100%,18% 100%,4% 26%)}
#nrLoad.snow .l-lamp::before{display:none}
#nrLoad.snow .l-lamp i{inset:0;background:linear-gradient(115deg,#fff 0 22%,#9fe6ff 22% 52%,#38a8ff 52% 78%,#1b6fe0 78%)}
#nrLoad.snow .l-lamps::after{content:"";position:absolute;inset:30u 0;z-index:-1;box-shadow:0 0 50u 16u rgba(80,190,255,.35)}
#nrLoad .l-txt{left:62u;top:calc(80H - 52u);font-size:22u}
#nrLoad .l-pct{right:62u;top:calc(80H + 82u);font-size:44u}
#nrLoad .l-tip{left:62u;right:260u;top:calc(80H + 86u)}
#nrLoad.go .l-view{transition:transform .56s cubic-bezier(.7,0,.9,.4);transform-origin:38.8% 44%;transform:scale(5)}
#nrLoad.go :is(.l-say,.l-lamps,.l-wire,.l-txt,.l-tip,.l-pct,.l-logo,.l-tone){opacity:0;transition:opacity .22s}
#nrLoad.go .l-flash{opacity:1;transition:opacity .3s .26s}
#nrLoad.tall .l-view img{margin-left:calc(max(100W,177.8H)*-.4)}
#nrLoad.tall .l-tone{background:linear-gradient(0deg,var(--deep) 18%,transparent 56%),linear-gradient(180deg,var(--deep),transparent 34%)}
#nrLoad.tall .l-logo{left:50%;margin-left:-75u;width:150u;top:3H}
#nrLoad.tall .l-say{left:0;right:0;top:61H;text-align:center}#nrLoad.tall .l-tag{font-size:18u}#nrLoad.tall .l-name{font-size:68u}#nrLoad.tall .l-about{font-size:max(13px,15u);margin-top:8u}
#nrLoad.tall .l-lamps{left:22u;right:22u;top:84H;height:36u}#nrLoad.tall .l-wire{top:calc(84H - 7u)}#nrLoad.tall .l-lamp{width:25u;height:35u;border-radius:8u;border-width:2u}#nrLoad.tall .l-lamp i{border-radius:8u;inset:-2u;border-width:2u;box-shadow:0 0 16u 4u rgba(255,150,50,.6)}#nrLoad.tall .l-lamp::before{width:14u;height:6u;top:-8u;margin-left:-7u}
#nrLoad.tall .l-txt{left:0;right:0;text-align:center;top:81H;font-size:14u;opacity:.85}#nrLoad.tall .l-pct{top:calc(84H + 50u);right:22u;font-size:34u}#nrLoad.tall .l-tip{top:calc(84H + 48u);left:22u;right:112u;font-size:max(12.5px,14u)}`,
      html: () => `<div class="l-view l-in">${img(A + 'map-' + MAP + '.webp' + V)}</div><div class="l-tone"></div><div class="l-fall"></div><div class="l-fall"></div>${logo}
<div class="l-say"><div class="l-tag">${page === 'race' ? 'NEXT STOP' : 'WELCOME TO'}</div><div class="l-name">${MAPS[MAP].two}</div><div class="l-about">${raceLine()}</div></div>
${txt}<div class="l-wire"></div><div class="l-lamps">${'<div class="l-lamp"><i></i></div>'.repeat(12)}</div>${pct()}${tip}`,
      up(root) {
        const m = MAPS[MAP], [a, b] = root.querySelectorAll('.l-fall'); root.style.setProperty('--deep', m.deep); root.classList.toggle('snow', m.drop === 'snow');
        a.style.backgroundImage = falling(m.drop, low ? 7 : 13, 11); if (low) b.remove(); else b.style.backgroundImage = falling(m.drop, 12, 77);
      },
      paint(p, root) { root.querySelectorAll('.l-lamp').forEach((e, i) => { if (p >= (i + 0.7) / 12) e.classList.add('lit'); }); },
      out: 520,
    },

    portal: {
      css: `
#nrLoad{background:#050a26}
#nrLoad .l-wh{left:50%;top:42%;width:0;height:0}
#nrLoad .l-wh canvas{width:170M;height:170M;left:-85M;top:-85M;animation:lSpin 11s linear infinite}
#nrLoad .l-ln{top:42%;color:#e9f8ff;opacity:.62}
#nrLoad .l-ring{left:50%;top:42%;width:60M;height:60M;margin:-30M;border-radius:50%;border:1.1M solid rgba(255,255,255,.55);box-shadow:0 0 3M var(--c),inset 0 0 3M var(--c);opacity:0;animation:lRing 1.5s cubic-bezier(.5,0,1,.6) infinite}
#nrLoad .l-ring+.l-ring{animation-delay:.5s}#nrLoad .l-ring+.l-ring+.l-ring{animation-delay:1s}
@keyframes lRing{from{transform:scale(.03);opacity:0}30%{opacity:.75}to{transform:scale(3.4);opacity:0}}
#nrLoad .l-edge{inset:0;background:radial-gradient(circle at 50% 42%,transparent 34%,rgba(4,6,32,.78))}
#nrLoad .l-me{left:50%;bottom:-8H;height:94.4H;width:71.1H;margin-left:-35.55H}
#nrLoad .l-sway{inset:0;transform-origin:50% 96%;animation:lSway 2.3s ease-in-out infinite alternate}
@keyframes lSway{from{transform:rotate(-3.6deg) translateX(-1.6%)}to{transform:rotate(3.6deg) translateX(1.6%)}}
#nrLoad .l-me img{width:100%;height:100%;animation:lShake .12s linear infinite alternate}
@keyframes lShake{from{transform:translateY(0)}to{transform:translateY(-.35%)}}
#nrLoad .l-warp{inset:0;animation:lWarp .7s cubic-bezier(.15,.8,.3,1) both;animation-delay:var(--t)}
@keyframes lWarp{from{transform:scale(1.7);opacity:0}to{transform:none}}
#nrLoad .l-pct{left:0;right:0;top:5.4H;text-align:center;font-size:96u}
#nrLoad .l-txt{left:0;right:0;bottom:70u;text-align:center;font-size:29u}
#nrLoad .l-tip{left:10W;right:10W;bottom:28u;text-align:center}
#nrLoad .l-base{left:0;right:0;bottom:0;height:230u;background:linear-gradient(0deg,rgba(4,6,32,.92) 26%,transparent)}
#nrLoad .l-light{left:50%;top:42%;width:40u;height:40u;margin:-20u;border-radius:50%;background:radial-gradient(circle,#fff 45%,rgba(255,255,255,0) 72%);opacity:0;z-index:7}
#nrLoad.go .l-me{transform-origin:50% 40%;transition:transform .46s cubic-bezier(.5,0,.8,.5),opacity .2s .28s;transform:translateY(-6%) scale(.04);opacity:0}
#nrLoad.go .l-light{animation:lLight .56s cubic-bezier(.6,0,.9,.4) both}
@keyframes lLight{from{transform:scale(.5);opacity:0}20%{opacity:1}to{transform:scale(calc(var(--n)*1.9));opacity:1}}
#nrLoad.tall .l-me{height:66.9H;width:50.4H;margin-left:-25.2H;bottom:11H}
#nrLoad.tall :is(.l-wh,.l-ln,.l-ring,.l-light){top:38%}
#nrLoad.tall .l-logo{left:50%;margin-left:-70u;width:140u;top:2.6H}
#nrLoad.tall .l-pct{top:13H;font-size:78u}#nrLoad.tall .l-txt{bottom:12.6H;font-size:23u}#nrLoad.tall .l-tip{left:7W;right:7W;bottom:5H;font-size:max(13px,15u)}#nrLoad.tall .l-base{height:32H}`,
      html: () => `<div class="l-warp"><div class="l-wh"></div>${burst(82, 215)}<div class="l-ring"></div><div class="l-ring"></div><div class="l-ring"></div></div><div class="l-edge"></div><div class="l-me l-in"><div class="l-sway">${img(pic('chase'))}</div></div><div class="l-base"></div><div class="l-light"></div>${logo}${pct()}${txt}${tip}`,
      up(root) { root.style.setProperty('--c', TINT); root.querySelector('.l-wh').append(whirl(TINT, low ? 256 : 384)); },
      out: 540,
    },

    manga: {
      // the panels: corners in % of the page, once for wide and once for tall screens
      wide: ['1.5 2.6,60 2.6,54.2 34.1,1.5 39.1', '61.6 2.6,98.5 2.6,98.5 43,54.5 41.2', '1.5 41.9,53.7 37,46.8 97.4,1.5 97.4', '54.2 44.3,98.5 45.8,98.5 97.4,48.6 97.4'],
      tall: ['3 1.6,97 1.6,97 22.6,3 27.4', '3 29.6,52.6 27,46.4 54.6,3 56.8', '55.6 26.8,97 24.7,97 52,49.4 54.4', '3 59,97 54.2,97 98.4,3 98.4'],
      css: `
#nrLoad{background:#fff}
#nrLoad .l-mp{inset:0;opacity:0;clip-path:var(--w)}
#nrLoad .l-mp.lit{opacity:1;animation:lHit .3s cubic-bezier(.2,1.25,.4,1) both;animation-delay:var(--d,0s)}
@keyframes lHit{from{transform:translate(var(--x),var(--y)) scale(1.3);opacity:0}40%{opacity:1}to{transform:none;opacity:1}}
#nrLoad .l-mp:nth-of-type(1){--x:-30%;--y:-20%}#nrLoad .l-mp:nth-of-type(2){--x:30%;--y:-20%}#nrLoad .l-mp:nth-of-type(3){--x:-30%;--y:20%}#nrLoad .l-mp:nth-of-type(4){--x:20%;--y:30%}
#nrLoad .l-ink{inset:0;width:100%;height:100%;fill:none;stroke:#05060c;stroke-width:11u}
#nrLoad .l-paper .l-ink{stroke:#c3cadb;stroke-width:3u;stroke-dasharray:26u 7u}
#nrLoad .l-ink .n{display:none}
#nrLoad .l-pc{width:0;height:0}
#nrLoad .l-pc img{transform:translate(-50%,-50%)}
#nrLoad .l-bg{inset:0}
#nrLoad .l-b1{background:linear-gradient(180deg,#0a1c58,#0e5fae)}#nrLoad .l-b2{background:radial-gradient(circle at 83% 22%,#ffd23b,#ff7a1a 34%,#c0260a 70%)}
#nrLoad .l-b3{background:radial-gradient(#3a4a78 1.7u,transparent 2.1u) 0 0/11u 11u,linear-gradient(180deg,#eef2fa,#9fb4d8)}#nrLoad .l-b4{background:radial-gradient(circle at 74% 73%,#d6fcff,#22a8ff 34%,#0a2a8a 74%)}
#nrLoad .l-push{animation:lPush 9s ease-out infinite alternate}
@keyframes lPush{from{transform:scale(1)}to{transform:scale(1.13)}}
#nrLoad .l-rev{animation:lRev .11s linear infinite alternate}
@keyframes lRev{from{transform:translate(calc(-1.4*var(--u)),calc(1*var(--u)))}to{transform:translate(calc(1.4*var(--u)),calc(-1.2*var(--u)))}}
#nrLoad .l-twist{animation:lTwist .95s ease-in-out infinite}
@keyframes lTwist{0%,100%{transform:rotate(0)}40%,62%{transform:rotate(-5deg) scale(1.03)}}
#nrLoad .l-full{left:77%;top:72.5%;width:0;height:0;opacity:0}
#nrLoad .l-full.lit{opacity:1;animation:lLeap .46s cubic-bezier(.18,1.3,.35,1) both;animation-delay:var(--d,0s)}
@keyframes lLeap{from{transform:translate(38%,60%) scale(.35);opacity:0}30%{opacity:1}to{transform:none;opacity:1}}
#nrLoad .l-full div{left:0;top:0;width:0;height:0}
#nrLoad .l-full img{width:634u;height:689u;left:-317u;top:-410u}
#nrLoad .l-sfx{white-space:nowrap;letter-spacing:.01em;-webkit-text-stroke:3u #05060c;text-shadow:5u 5u 0 #05060c}
#nrLoad .l-sfx span{display:block;animation:lRev .13s linear infinite alternate}
#nrLoad .l-s2{left:64%;top:5%;font-size:80u;color:#ffe23b;transform:rotate(-7deg) skewX(-10deg)}
#nrLoad .l-s3{left:4%;top:45%;font-size:66u;transform:rotate(-7deg) skewX(-10deg)}
#nrLoad .l-txt{left:36u;top:4.2%;background:#fff;color:#05060c;border:5u solid #05060c;padding:5u 16u 7u;font-size:24u;text-shadow:none;z-index:5;max-width:56%;overflow:hidden;text-overflow:ellipsis}
#nrLoad .l-pct{right:36u;bottom:4.4%;background:#ffe23b;color:#05060c;border:5u solid #05060c;padding:4u 16u 7u;font-size:46u;text-shadow:none;z-index:5}
#nrLoad .l-pct small{font-size:.8em}
#nrLoad .l-tip{left:36u;bottom:4.4%;width:40%;background:#fff;color:#05060c;border:4u solid #05060c;padding:8u 14u 9u;text-shadow:none;z-index:5;font-size:max(12px,17u)}
#nrLoad .l-tip b{color:#05060c}#nrLoad .l-tip em{background:#05060c;color:#fff}
#nrLoad.go{background:transparent}
#nrLoad.go .l-mp{animation:lOff .46s cubic-bezier(.6,0,.85,.4) both}
@keyframes lOff{to{transform:translate(calc(var(--x)*3.4),calc(var(--y)*4.4)) scale(1.2)}}
#nrLoad.go .l-full{animation:lOut .5s cubic-bezier(.6,0,.85,.4) both}
@keyframes lOut{70%{opacity:1}to{transform:translate(-20W,0) scale(3.2);opacity:0}}
#nrLoad.go :is(.l-txt,.l-pct,.l-tip,.l-paper){opacity:0;transition:opacity .18s}
#nrLoad .l-paper{inset:0;background:radial-gradient(#e3e8f3 1.6u,transparent 2u) 0 0/13u 13u,#fff}
#nrLoad.tall .l-mp{clip-path:var(--n)}#nrLoad.tall .l-ink{stroke-width:8u}#nrLoad.tall .l-paper .l-ink{stroke-width:2u}#nrLoad.tall .l-ink .w{display:none}#nrLoad.tall .l-ink .n{display:block}
#nrLoad.tall .l-full{left:52%;top:76%}#nrLoad.tall .l-full img{width:412u;height:447u;left:-206u;top:-263u}
#nrLoad.tall .l-s2{left:6%;top:30.5%;font-size:40u}#nrLoad.tall .l-s3{left:60%;top:48%;font-size:32u}
#nrLoad.tall .l-txt{left:5%;top:2.6%;font-size:15u;border-width:3u;padding:3u 9u 4u;max-width:88%}#nrLoad.tall .l-pct{right:5%;bottom:2.4%;font-size:30u;border-width:3u;padding:2u 9u 4u}#nrLoad.tall .l-tip{left:5%;bottom:2.4%;width:64%;border-width:3u;padding:5u 9u;font-size:max(12px,13u)}`,
      html(rnd) {
        const [a, b] = SHOUTS[rnd % SHOUTS.length], poly = s => `polygon(${s.split(',').map(q => q.split(' ').join('% ') + '%').join(',')})`;
        const ink = i => `<svg class="l-ink" viewBox="0 0 100 100" preserveAspectRatio="none">${[['w', this.wide[i]], ['n', this.tall[i]]].map(([c, s]) => `<polygon class="${c}" points="${s}" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
        const panel = (i, inner) => `<div class="l-mp" style="--w:${poly(this.wide[i])};--n:${poly(this.tall[i])}"><div class="l-bg l-b${i + 1}"></div>${inner}${ink(i)}</div>`;
        // where the pictures sit in their panels: [left %, top %, width in u, height in u], wide and tall
        const put = (i, k, moves, [x, y, w, h], [X, Y, W, H]) => `<style>${css(`#nrLoad .l-q${i}{left:${x}%;top:${y}%}#nrLoad .l-q${i} img{width:${w}u;height:${h}u}#nrLoad.tall .l-q${i}{left:${X}%;top:${Y}%}#nrLoad.tall .l-q${i} img{width:${W}u;height:${H}u}`)}</style><div class="l-pc l-q${i} ${moves}">${img(pic(k))}</div>`;
        return `<div class="l-paper">${[0, 1, 2, 3].map(ink).join('')}</div><section>${panel(0, burst(64, 95, 'l-w1') + put(0, 'eyes', 'l-push', [31, 23, 1130, 538], [50, 14, 560, 267]))}
${panel(1, burst(64, 80, 'l-w2') + put(1, 'front', 'l-rev', [77, 24, 640, 465], [27, 43, 400, 291]) + `<div class="l-sfx l-s2"><span>${a}</span></div>`)}
${panel(2, put(2, 'hand', 'l-twist', [28, 66, 770, 616], [74, 40, 400, 320]) + `<div class="l-sfx l-s3"><span>${b}</span></div>`)}
${panel(3, burst(84, 105, 'l-w4'))}</section><div class="l-full l-in"><div class="l-rev">${img(pic('full'))}</div></div>${txt}${tip}${pct()}`;
      },
      more: `
#nrLoad section{position:absolute;inset:0}
#nrLoad .l-w1{left:34%;top:22%;color:#bdefff;opacity:.6}#nrLoad .l-w2{left:83%;top:22%;color:#fff3c4;opacity:.55}#nrLoad .l-w4{left:75%;top:73%;color:#fff;opacity:.75}
#nrLoad.tall .l-w1{left:50%;top:13%}#nrLoad.tall .l-w2{left:30%;top:43%}#nrLoad.tall .l-w4{left:52%;top:76%}`,
      paint(p, root) { if (root.classList.contains('wait')) return;      // two at once: they still land one after the other
        const at = [0, 0.1, 0.32, 0.56], all = [...root.querySelectorAll('.l-mp'), root.querySelector('.l-full')]; let n = 0;
        all.forEach((e, i) => { if (p >= (i < 4 ? at[i] : 0.72) && !e.classList.contains('lit')) { const now = performance.now(), from = Math.max(now, this.free || 0) + (i ? 0 : 60); this.free = from + 230; e.style.setProperty('--d', Math.round(from - now) + 'ms'); e.classList.add('lit'); n++; } });
      },
      out: 480,
    },
  };

  // ---------------- which one is next: a shuffled pile, so all six come up before one comes back
  function pile() { let l = keep('localStorage', 'nr_load'); l = Array.isArray(l) ? l.filter(k => KINDS.includes(k)) : []; return l.length ? l : shuffle(null); }
  function shuffle(not) { const l = [...KINDS]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (l[0] === not) l.push(l.shift()); return l; }
  function take() { const l = pile(), k = l.shift(); keep('localStorage', 'nr_load', l.length ? l : shuffle(k)); return k; }

  let root = null, kind = null, rnd = 0, prog = 0, shown = 0, tipTimer = 0, tipAt = 0, closing = null, looks = Promise.resolve(), crew = null;
  const q = s => root && root.querySelector(s);
  function fit() {
    if (!root) return; const w = root.offsetWidth || innerWidth, h = root.offsetHeight || innerHeight, tall = h > w * 1.05, s = root.style, u = tall ? Math.min(w / 430, h / 860) : Math.min(w / 1366, h / 768); root.classList.toggle('tall', tall);
    s.setProperty('--u', u.toFixed(4) + 'px'); s.setProperty('--n', (Math.max(w, h) / 20 / u).toFixed(2)); s.setProperty('--W', w / 100 + 'px'); s.setProperty('--H', h / 100 + 'px'); s.setProperty('--M', Math.max(w, h) / 100 + 'px');
  }
  addEventListener('resize', fit);

  function build(text, on) {
    kind = on ? on.kind : SCREENS[args.get('load')] ? args.get('load') : take(); rnd = on ? on.rnd : Math.floor(Math.random() * 1000);
    const S = SCREENS[kind]; S.free = 0;
    let st = document.getElementById('nrLoadCss'); if (!st) { st = document.createElement('style'); st.id = 'nrLoadCss'; document.head.appendChild(st); }
    st.textContent = css(BASE + S.css + (S.more || ''));
    root = document.createElement('div'); root.id = 'nrLoad'; root.className = 'wait'; root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'off'); root.setAttribute('aria-label', 'Loading');
    (document.body || document.documentElement).appendChild(root); fit(); root.style.setProperty('--lite', MAPS[MAP].lite); root.innerHTML = S.html(rnd) + '<div class="l-flash"></div>'; if (S.up) S.up(root, rnd);
    root.style.setProperty('--t', on ? (-(Date.now() - on.at) / 1000).toFixed(2) + 's' : '0s'); if (on) root.classList.add('on');      // going on in the next page: from where it was
    prog = shown = 0; closing = null; tipAt = rnd % tips().length;
    paint(0.03, text || 'Loading'); showTip(); clearInterval(tipTimer); tipTimer = setInterval(nextTip, 4600);
    const el = root, pics = [...root.querySelectorAll('.l-pic')].map(i => i.decode().then(() => i.classList.add('ok'), () => {}));      // (never half a picture)
    looks = Promise.race([Promise.all(pics), new Promise(r => setTimeout(r, 900))]).then(() => { el.classList.remove('wait'); if (root === el) paint(0); });      // his pictures are there: he comes in as one piece
    requestAnimationFrame(count);
  }
  function showTip() { const t = q('.l-tip'); if (t) { const l = tips(); t.innerHTML = '<em>TIP</em>' + l[tipAt % l.length]; } }
  function nextTip() { const t = q('.l-tip'); if (!t || closing) return; t.style.opacity = 0; setTimeout(() => { if (closing) return; tipAt++; showTip(); t.style.opacity = 1; }, 320); }
  function paint(p, text) {
    if (!root) return; if (p > prog) prog = Math.min(1, p);
    root.style.setProperty('--p', Math.min(1, prog + (1 - prog) * 0.05).toFixed(4));                    // (a little ahead: it creeps on while the page is busy)
    if (text != null && q('.l-txt')) q('.l-txt').textContent = text;
    if (SCREENS[kind].paint) SCREENS[kind].paint(prog, root);
  }
  function count() {                                         // the number runs after the progress, and creeps on a little while it waits
    if (!root) return; const d = prog * 100 - shown;
    if (d > 0.05) shown = Math.min(prog * 100, shown + Math.max(0.35, d * 0.14)); else if (!closing && d > -5 && shown < 99) shown += 0.012;
    const b = q('.l-pct b'), n = Math.floor(shown + 0.06); if (b && b.textContent !== String(n)) b.textContent = n;
    requestAnimationFrame(count);
  }
  // who rides is known now: names and colours (the panels stay where they are, unless there are more or fewer of them)
  function names() {
    if (kind !== 'crew' || !root) return; const row = q('.l-row'), all = [...row.children];
    SCREENS.crew.cols(crew, row); if (all.length !== crew.length) row.innerHTML = SCREENS.crew.row(crew); else all.forEach((e, i) => { e.style.setProperty('--k', crew[i].color); e.classList.toggle('you', !!crew[i].you); });
    SCREENS.crew.up(root);
  }
  function remove() { clearInterval(tipTimer); if (root) root.remove(); root = null; closing = null; }
  const wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), wait(250)]);      // (a tab in the background draws no frames)

  window.NRLoader = {
    get map() { return MAP; },
    get shows() { return root ? kind : null; },
    mount(text) {
      if (root) return; const on = keep('sessionStorage', 'nr_load_on'); keep('sessionStorage', 'nr_load_on', null);
      build(text, on && SCREENS[on.kind] && Date.now() - on.at < 20000 ? on : null);
    },
    show(text, url) {
      if (root && !closing) return paint(0, text); remove();
      if (url) { page = /game\.html/.test(url) ? 'race' : 'lobby'; args = new URL(url, location.href).searchParams; if (MAPS[args.get('map')]) MAP = args.get('map'); }
      build(text);
      if (url) { root.classList.add('on'); keep('sessionStorage', 'nr_load_on', { kind, rnd, at: Date.now() }); }
    },
    // The scripts download at once, all together. They run when the screen has been painted, one at a time, so it keeps moving
    run(files, start) {
      let got = 0; for (const f of files) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = f; l.onload = () => { if (++got <= files.length) paint(0.03 + 0.13 * got / files.length); }; document.head.appendChild(l); }
      const add = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => no(new Error(f)); document.body.appendChild(s); });
      return Promise.race([looks, wait(700)]).then(frame).then(frame).then(() => Promise.all(files.map(add))).then(frame).then(start, e => {
        this.hide(); const b = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;z-index:1001;display:grid;place-content:center;justify-items:center;gap:18px;background:#0b1236;color:#fff;font:600 20px "Segoe UI",system-ui,sans-serif;text-align:center;padding:24px';
        b.innerHTML = '<div>The game could not be loaded. Is your internet connection working?</div><button style="font:inherit;padding:12px 26px;border:0;border-radius:12px;background:#ffc53d;color:#231a05;cursor:pointer">Try again</button>'; b.lastChild.onclick = () => location.reload(); document.body.appendChild(b); console.error('could not load ' + e.message);
      });
    },
    set(p, text) { if (root && !closing) paint(p, text); },
    text(t) { if (root && !closing) paint(0, t); },
    riders(list) { crew = list; names(); },
    face(i, canvas) { if (kind !== 'crew' || !root) return; const e = root.querySelectorAll('.l-pn')[i]; if (!e) return; if (canvas) e.querySelector('.l-lit').replaceChildren(canvas); e.querySelector('.l-is').textContent = 'READY'; e.classList.add('lit'); },
    active() { return !!root && !closing; },
    frame,
    done(text) {
      if (!root) return Promise.resolve();
      if (closing) return closing;
      const el = root, S = SCREENS[kind]; paint(1, text); if (S.full) S.full(el); const b = q('.l-pct b'); if (b) b.textContent = 100; shown = 100;
      closing = new Promise(res => {
        setTimeout(() => el.classList.add('go'), 180);                      // its exit ...
        setTimeout(() => el.classList.add('out'), 180 + S.out - 120);       // ... and the game shows through
        setTimeout(() => { if (root === el) remove(); res(); }, 180 + S.out + 250);
      });
      return closing;
    },
    hide() { remove(); },
    warm() {
      const k = pile()[0], list = { ride: ['side', 'spin', 'trail', 'night-harbor', 'night-sakura'], poster: [], crew: ['shades'], map: ['map-harbor', 'map-sakura'], portal: ['chase'], manga: ['eyes', 'front', 'hand', 'full'] }[k] || [];
      for (const n of list) if (!MINE || !MINE.pics[n]) { const i = new Image(); i.fetchPriority = 'low'; i.src = A + n + '.webp' + V; }
    },
  };
})();
