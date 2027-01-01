// =====================================================================
// Loading screens (lobby and races). There are twenty (KINDS), played in shuffled order: every loading shows the next one.
//   rev     a big rev counter: the needle climbs to the red, the shift lights come on, then: GO
//   poster  a rider from the shop, like the title card of an anime (POSTERS)
//   crew    side by side: in a race everyone who rides, lit up as soon as he has loaded; in the lobby the outfits
//   map     where you are going, with petals or snow; lanterns light up one by one
//   manga   your own biker in comic panels that slam in one after the other
//   jump, duel, chase, print, finish, shop, speed, lights, engine, gate, tunnel, lap, ice, burn, dawn    each in a style of its own (FILMS; told further down)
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
//   NRLoader.show('...', null, 'sakura')      the lobby changes its theme: the screen talks about the new one. Without an ad (it is short, and may be pressed often)
//   NRLoader.hide()                           gone at once (an error message needs the screen)
//   NRLoader.banner(into, tell)               the ad banner in another place (js/stand.js)
//   NRLoader.rehearse(html)                   lets the browser practise drawing, below the screen, until rest() or done()
//   NRLoader.warm()                           fetch the next screen's pictures while there is time
//   NRLoader.map                              the map the screen talks about (the lobby builds this one)
//   NRLoader.lobby()                          the map the lobby stands on: chosen in Settings, else Sakura on odd days and snow on even ones
//
// Pictures: assets/load/ (node tools/make-models.js load; map-* are photographs of the maps). Your own biker:
// photographed in the lobby and kept in this browser (js/snap.js). To look at one screen: ?load=manga in the address.
// =====================================================================
(function () {
  'use strict';
  const A = 'assets/load/', V = '?3';                       // V: change it when a picture changes (browsers keep them for a week)
  const PAGE = /game\.html/.test(location.pathname) ? 'race' : /ball\.html/.test(location.pathname) ? 'ball' : 'lobby';
  const KINDS = PAGE === 'ball' ? ['rev', 'poster', 'manga'] : ['rev', 'poster', 'crew', 'map', 'manga', 'jump', 'duel', 'chase', 'print', 'finish', 'shop', 'speed', 'lights', 'engine', 'gate', 'tunnel', 'lap', 'ice', 'burn', 'dawn'];
  const keep = (box, k, v) => { try { const s = window[box]; if (v === undefined) return JSON.parse(s.getItem(k)); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch (e) {} return null; };
  const me = keep('localStorage', 'nr_profile') || {}, low = (keep('localStorage', 'nr_settings_v1') || {}).graphics === 'low';
  const COLOR = /^#[0-9a-f]{6}$/i.test(me.color) ? me.color : '#1e8cff';
  let page = PAGE, args = new URLSearchParams(location.search);      // what the screen talks about: this page, or the one that opens next

  // ---------------- what they tell
  const MAPS = {                                              // (a new map in js/catalog.js: add its name, colours, what falls from the sky, and its two pictures)
    harbor: { name: 'FROZEN HARBOR', two: 'FROZEN<br>HARBOR', deep: '#081a44', lite: '#bfe6ff', drop: 'snow', road: ['#3d62b4', '#1d3375', '#0b1440'], wall: ['#2a1064', '#ff4fd8'], hoop: ['#74c6ff', '#5db4f2', '#2d74c6'] },
    sakura: { name: 'SAKURA NIGHT', two: 'SAKURA<br>NIGHT', deep: '#2a0a3e', lite: '#ffd0e4', drop: 'petals', road: ['#8d6ab8', '#4a2f7a', '#1c0c3a'], wall: ['#5a0c22', '#ffc46b'], hoop: ['#ff6a5e', '#d42a2f', '#8f1220'] },
  };
  const lobbyMap = () => { const own = (keep('localStorage', 'nr_settings_v1') || {}).lobby; return MAPS[own] ? own : new Date().getDate() % 2 ? 'sakura' : 'harbor'; };
  let MAP = page === 'lobby' ? lobbyMap() : MAPS[args.get('map')] ? args.get('map') : 'harbor';
  const POSTERS = [                                           // c: main colour, second colour, dark, dark on the right
    { id: 'shogun', tag: 'LEGENDARY OUTFIT', bike: 'HAZARD', hue: '#b6ff2e', map: 'sakura', c: ['#ff2b3d', '#ffc53d', '#16051b', '#45071f'], text: 'Red samurai armour, a grinning iron mask and golden horns.' },
    { id: 'shinobi', tag: 'EPIC OUTFIT', bike: 'JADE', hue: '#ffc53d', map: 'sakura', c: ['#20c96a', '#ffd76a', '#04120f', '#0b3f34'], text: 'A ninja in indigo: katana on the back, red scarf in the wind.' },
    { id: 'slayer', tag: 'NEW · LEGENDARY OUTFIT', bike: 'SPECTRA', hue: '#7d6bff', map: 'sakura', c: ['#e0202c', '#ffb14a', '#12040c', '#4a0a1c'], text: 'Dark steel over red dragon scales, spikes, horns and a torn cape.' },
    { id: 'mech', tag: 'NEW · LEGENDARY OUTFIT', bike: 'ION', hue: '#9fe8ff', map: 'harbor', c: ['#2160e6', '#8fe6ff', '#050b24', '#133a86'], text: 'Robot armour: a core in the chest, thrusters and wings on the back.' },
    { id: 'ace', tag: 'NEW · EPIC OUTFIT', bike: 'WARBIRD', hue: '#ffc414', map: 'harbor', c: ['#6f8a2f', '#ffd76a', '#0b1206', '#2c3d1a'], text: 'Fighter pilot with an oxygen mask, a map on the knee and a parachute.' },
    { id: 'hazmat', tag: 'NEW · EPIC OUTFIT', bike: 'MANTIS', hue: '#ff8a3a', map: 'sakura', c: ['#f0b400', '#b6ff4a', '#0f0c02', '#4a3a04'], text: 'Yellow rubber suit, gas mask and two tanks that glow in your colour.' },
    { id: 'nomad', tag: 'NEW · RARE OUTFIT', bike: 'APEX', hue: '#ff5a5a', map: 'sakura', c: ['#12908f', '#ffce7a', '#0c0a08', '#4a3216'], text: 'Desert raider: brass goggles, leather straps, a teal scarf in the wind.' },
    { id: 'street', tag: 'FREE OUTFIT', bike: 'TIDAL', hue: '#7fe3ff', map: 'harbor', c: ['#2f7bff', '#7fe3ff', '#060b24', '#12307a'], text: 'Black techwear: hoodie, chest rig, cargo trousers.' },
  ];
  // (as they stand in shades.webp, see tools/workshop/loading.js). Six of them are shown, other ones every time
  const ALL = [['street', 'STREET', '#1e8cff'], ['bones', 'BONES', '#19c8ff'], ['shinobi', 'SHINOBI', '#2fd158'], ['cosmo', 'COSMO', '#ff8a1f'], ['shogun', 'SHOGUN', '#ff3b30'], ['none', 'WIZARD', '#ffc400'], ['ace', 'ACE', '#7fa03a'], ['hazmat', 'HAZMAT', '#f7c61e'], ['nomad', 'NOMAD', '#12908f'], ['slayer', 'SLAYER', '#e0202c'], ['mech', 'MECH', '#2160e6']];
  const CREW = ALL.map((c, i) => [Math.random(), c, i]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(q => [...q[1], q[2]]);
  // who will be on the start line, as far as we know before the race page has asked
  function lineUp() {
    const m = match(), ps = m && m.players || [], mine = m && m.teams && (ps.find(p => p.id === m.you) || {}).team;
    if (m ? m.teams : args.get('teams')) {                     // teams: your side in blue, then the other one in red
      const side = us => { const l = (m ? ps.filter(p => (p.team === mine) === us) : us ? [{ name: me.name }] : []).map(p => ({ name: p.name, color: us ? '#2b9bff' : '#ff2a3c', you: !m || p.id === m.you })); while (l.length < seats(us)) l.push({ name: '', color: us ? '#2b9bff' : '#ff2a3c' }); return l; }, seats = us => (m && !m.fillAI ? ps.filter(p => (p.team === mine) === us).length + ((m.bots || [])[us ? mine : 1 - mine] || 0) : m ? m.size || 5 : +args.get('teams') || 5);
      return [...side(true), ...side(false)];
    }
    if (m ? m.dragon : args.get('dragon')) { const l = (m ? m.players || [] : [{ name: me.name, color: COLOR }]).map(p => ({ name: p.name, color: p.color, you: !m || p.id === m.you })); const want = m && !m.fillAI ? l.length + ((m.bots || [])[0] || 0) : 6; while (l.length < want) l.push({ name: '', color: '#ff9a1c' }); return l; }      // all against the dragon
    const list = m && m.players ? m.players.map(p => ({ name: p.name, color: p.color, you: p.id === m.you })) : args.get('room') ? [] : [{ name: me.name, color: COLOR, you: true }];
    const want = m && !m.fillAI ? Math.max(2, list.length + ((m.bots || [])[0] || 0)) : 6; while (list.length < want) list.push({ name: '', color: '#3a4a9a' }); return list;
  }
  const sides = m => { const n = (m ? m.size : +args.get('teams')) || 5; if (m && !m.fillAI && m.players) { const at = t => m.players.filter(p => p.team === t).length + ((m.bots || [])[t] || 0), us = (m.players.find(p => p.id === m.you) || {}).team || 0; return at(us) + ' against ' + at(1 - us); } return n + ' against ' + n; };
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
    'When you start or come back, a <b>shield</b> protects you for 3.5 seconds. Firing a power ends it.',
    '<b>BLINK</b> takes you 36 metres further in a flash, straight through every trail on the way.',
    'A <b>THUNDERSTORM</b>? Ride out of the circles on the floor: lightning strikes there a moment later.',
    '<b>MOON GRAVITY</b>? Press <b>SPACE</b> to jump over every trail, as often as you like.',
    '<b>LIGHTS OUT</b>? Your headlight shows the way, and trails still glow in the dark.',
    'A rider who is out takes his trail with him: it burns away within a second.',
    'Brake with <b>S</b> to make a tighter turn.',
    'Your trail is your weapon: ride in front of a rival and let them hit it.',
    'In <b>TEAMS</b> blue is safe and red is danger: the trails of your own side can\'t hurt you.',
    'An <b>ICE WAVE</b> (Freeze) makes everyone near you slow and stiff. Jump over it, or be invincible.',
    'Somebody on your heels? A <b>LIGHT WALL</b> shoots out behind you, to both sides.',
    'In <b>CORE HEIST</b> whoever carries a core is slower. Ride beside your thief and keep the others off.',
    'Your core lies on the ground? Touch it and it goes home at once.',
    'In <b>TEAMS</b> two can close a circle faster than one: ride round a rival from both sides.',
    'In the <b>DRAGON FIGHT</b> everyone rides together. Shoot the dragon with cannon and rocket, and cut it off with your trail.',
    'In the <b>DRAGON FIGHT</b> ride once around a weapon without touching it: then you have it <b>twice</b>.',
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
  const shots = keep('localStorage', 'nr_shots'), MINE = shots && shots.pics && shots.pics.eyes ? shots : null;
  const pic = k => (MINE && MINE.pics[k]) || A + k + '.webp' + V, TINT = MINE ? MINE.color || COLOR : COLOR;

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
  const svgUrl = s => `url('data:image/svg+xml,${encodeURIComponent(s).replace(/'/g, '%27')}')`;      // (single quotes: it also stands in style="...")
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
  const logo = '<img class="l-logo" src="assets/logo/logo.svg?2" alt="" draggable="false">', tip = '<div class="l-tip"></div>', pct = (cls = '') => `<div class="l-pct ${cls}"><b>0</b><small>%</small></div>`, txt = '<div class="l-txt"></div>';

  const BASE = `
#nrLoad{--c:${COLOR};--t:0s;--p:0;--u:1px;--W:13.66px;--H:7.68px;--M:13.66px;position:fixed;inset:0;z-index:1000;overflow:hidden;color:#fff;background:#0b1236;font-family:"Lilita One","Segoe UI",system-ui,sans-serif;font-size:20u;line-height:1.1;letter-spacing:.02em;user-select:none;-webkit-user-select:none;transition:opacity .36s ease}
#nrLoad.out{opacity:0;pointer-events:none}
#nrLoad.first{position:absolute;bottom:auto;height:min(100vh,260vw)}      /* the lobby while it loads: only the first screen, the text below it can be read already (a search engine's window is as tall as the page) */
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
    rev: {
      css: `
#nrLoad{background:radial-gradient(ellipse 90% 80% at 50% 46%,#1b2c6e,#0a1138 58%,#040717)}
#nrLoad .l-back{inset:-6%;background:var(--sky) 50% 60%/cover;opacity:.32;animation:lSway 9s ease-in-out infinite alternate}
@keyframes lSway{from{transform:translateX(1.6%) scale(1.03)}to{transform:translateX(-1.6%) scale(1.03)}}
#nrLoad .l-ln{left:50%;top:51%;color:var(--c);opacity:calc(var(--p)*.5)}
#nrLoad .l-gg{left:50%;top:51%;width:82H;height:82H;margin:-41H 0 0 -41H;animation:lIn .5s cubic-bezier(.2,1.3,.35,1) both;animation-delay:var(--t)}
@keyframes lIn{from{transform:scale(.55);opacity:0}}
#nrLoad .l-gg>*{inset:0;width:100%;height:100%}
#nrLoad .l-dial{border-radius:50%;background:radial-gradient(circle,rgba(8,13,44,.92) 57%,rgba(20,32,92,.95) 70%,rgba(8,13,44,.96));box-shadow:0 0 0 6u #0b1236,0 0 0 9u color-mix(in srgb,var(--c) 70%,#fff),0 0 90u color-mix(in srgb,var(--c) 60%,transparent)}
#nrLoad .l-gg svg{overflow:visible}
#nrLoad .l-gg .tk{stroke:#cfe0ff;stroke-width:5}#nrLoad .l-gg .tk.big{stroke:#fff;stroke-width:10}#nrLoad .l-gg .tk.red{stroke:#ff3b4a}
#nrLoad .l-gg text{fill:#fff;font:400 62px "Lilita One","Segoe UI",sans-serif;text-anchor:middle;dominant-baseline:central}#nrLoad .l-gg text.red{fill:#ff5a66}
#nrLoad .l-gg .arc{fill:none;stroke-width:26;stroke:rgba(255,255,255,.1)}#nrLoad .l-gg .zone{fill:none;stroke-width:26;stroke:#ff2a3c;opacity:.75}
#nrLoad .l-turn{transform:rotate(calc(-135deg + var(--p)*270deg));transition:transform 1.5s cubic-bezier(.16,.9,.25,1.02)}
#nrLoad .l-turn i{left:50%;top:7%;width:22u;height:47%;margin-left:-11u;border-radius:9u 9u 3u 3u;background:linear-gradient(180deg,#fff,#ff4d5e 22%,#d3142c);box-shadow:0 0 24u #ff3b4a;clip-path:polygon(38% 0,62% 0,100% 100%,0 100%)}
#nrLoad .l-shake{animation:lJit .09s steps(2) infinite}@keyframes lJit{0%{transform:rotate(.5deg)}100%{transform:rotate(-.6deg)}}
#nrLoad .l-hub{left:50%!important;top:50%!important;width:44%!important;height:44%!important;margin:-22% 0 0 -22%;border-radius:50%;background:radial-gradient(circle at 50% 34%,#26367e,#0b1236 72%);box-shadow:0 0 0 5u #04071d,inset 0 0 0 3u rgba(255,255,255,.22)}
#nrLoad .l-pct{position:absolute;left:0;right:0;top:27%;text-align:center;font-size:13.5H}
#nrLoad .l-gear{left:0;right:0;top:67%;text-align:center;font-size:2.7H;letter-spacing:.12em;color:#a9bdf5}#nrLoad .l-gear b{color:#ffd24a;font-size:1.35em}
#nrLoad .l-leds{left:50%;top:3.4H;display:flex;gap:9u;transform:translateX(-50%)}
#nrLoad .l-leds i{position:relative;width:46u;height:17u;border-radius:6u;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 2u rgba(255,255,255,.12)}
#nrLoad .l-leds i::after{content:"";position:absolute;inset:0;border-radius:6u;background:var(--l);box-shadow:0 0 22u var(--l);opacity:0;transition:opacity .16s}#nrLoad .l-leds i.lit::after{opacity:1}
#nrLoad .l-leds.max i::after{animation:lBlink .16s steps(2) infinite}@keyframes lBlink{50%{opacity:.2}}
#nrLoad .l-txt{left:44u;bottom:74u;font-size:27u}#nrLoad .l-tip{left:46u;bottom:30u;right:46u;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nrLoad .l-fog{left:0;right:0;bottom:0;height:22H;background:linear-gradient(0deg,#040717 34%,transparent)}
#nrLoad .l-goo{left:0;right:0;top:32H;text-align:center;font-size:30H;line-height:1;opacity:0;color:#fff;text-shadow:0 1.4H 0 #ff2a3c,0 0 9H #ff5a3c;z-index:7}
#nrLoad.go .l-goo{animation:lGo .5s cubic-bezier(.2,1.5,.4,1) both}@keyframes lGo{from{transform:scale(3) rotate(-7deg);opacity:0}35%{opacity:1}75%{transform:none;opacity:1}to{transform:scale(1.5);opacity:0}}
#nrLoad.go .l-gg{transition:transform .5s cubic-bezier(.6,0,.8,.3),opacity .5s;transform:scale(2.6);opacity:0;animation:none}#nrLoad.go :is(.l-leds,.l-txt,.l-tip,.l-logo){opacity:0;transition:opacity .2s}
#nrLoad.tall .l-gg{top:44%;width:92W;height:92W;margin:-46W 0 0 -46W}#nrLoad.tall .l-ln{top:44%}#nrLoad.tall .l-pct{font-size:14W}#nrLoad.tall .l-gear{font-size:3W}#nrLoad.tall .l-leds{top:15H;gap:5u}#nrLoad.tall .l-leds i{width:24u;height:12u}
#nrLoad.tall .l-logo{left:50%;margin-left:-105u;top:5H}#nrLoad.tall .l-txt{left:0;right:0;bottom:17H;text-align:center;font-size:22u}#nrLoad.tall .l-tip{left:7W;right:7W;bottom:7H;text-align:center;white-space:normal;font-size:max(13px,16u)}#nrLoad.tall .l-goo{font-size:46W;top:34H}`,
      html() {
        const P = (a, r) => { const t = (a - 90) * Math.PI / 180; return [(Math.cos(t) * r).toFixed(1), (Math.sin(t) * r).toFixed(1)]; }, at = v => -135 + v * 27, arc = (a, b, r) => `M${P(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(b, r)}`; let o = '';
        for (let k = 0; k <= 50; k++) { const big = k % 5 === 0, a = at(k / 5), red = k >= 41 ? ' red' : ''; o += `<path class="tk${big ? ' big' : ''}${red}" d="M${P(a, 446)}L${P(a, big ? 392 : 418)}"/>`; if (big) { const q = P(a, 336); o += `<text class="${red}" x="${q[0]}" y="${q[1]}">${k / 5}</text>`; } }
        return `<div class="l-back"></div>${burst(70, 330)}<div class="l-fog"></div><div class="l-leds">${Array.from({ length: 12 }, (_, i) => `<i style="--l:${i < 5 ? '#3dff7a' : i < 9 ? '#ffd23b' : '#ff3346'}"></i>`).join('')}</div>
<div class="l-gg"><div class="l-dial"></div><svg viewBox="-500 -500 1000 1000"><path class="arc" d="${arc(-135, 135, 468)}"/><path class="zone" d="${arc(at(8.2), 135, 468)}"/>${o}</svg><div class="l-turn"><div class="l-shake" style="inset:0"><i></i></div></div><div class="l-hub">${pct()}<div class="l-gear">GEAR <b>1</b></div></div></div>
<div class="l-goo">GO!</div>${logo}${txt}${tip}`;
      },
      up(root) { root.style.setProperty('--sky', `url("${A}map-${MAP}.webp${V}")`); },
      paint(p, root) { const n = Math.floor(p * 12.99); root.querySelectorAll('.l-leds i').forEach((e, i) => e.classList.toggle('lit', i < n)); root.querySelector('.l-leds').classList.toggle('max', p >= 0.97); const g = root.querySelector('.l-gear b'), k = String(Math.min(6, 1 + Math.floor(p * 6))); if (g.textContent !== k) g.textContent = k; },
      out: 520,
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
#nrLoad .l-dark{background:url(${A}shades.webp${V}) calc(var(--s)*10%) 0/1100% 100%;opacity:.86}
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
      who: () => (page === 'race' ? crew || lineUp() : CREW.map(([id, name, color, at]) => ({ id, name, color, at }))),
      cols: (list, row) => { row.classList.toggle('two', list.length > 6); row.style.setProperty('--cols', Math.ceil(list.length / 2)); },
      row: list => list.map((r, i) => `<div class="l-pn${r.you ? ' you' : ''}${list.length > 6 && i >= list.length / 2 ? ' b2' : ''}" style="--i:${i};--s:${r.at === undefined ? (i * 7) % 11 : r.at};--k:${r.color}"><i></i><i></i><div class="l-up"><div class="l-dark"></div><div class="l-lit">${r.id ? img(A + 'crew-' + r.id + '.webp' + V) : ''}</div><div class="l-low"></div><div class="l-nm"></div><div class="l-is">${page === 'race' ? 'LOADING …' : ''}</div></div></div>`).join(''),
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

  // ---------------- scenes from the game, photographed in layers: whoever rides is cut out, so he moves against what is behind him. Each is told in a way of its own:
  //   jump   a film: black bars, a wide thin title             duel   racing on TV: LIVE, two plates with their speeds, a track that fills up
  //   chase  an arcade machine: giant letters behind the rider, rev lights
  //   print  a technical drawing that turns into the real bike       finish the photo of a finish, black and white, with the red line that reads the times
  //   shop   a workshop: a clockwork bike is put together, part by part       speed  the same at full speed, on the road, and the rider comes last (the parts: real pieces of the bikes)
  //   lights five red start lights, one after the other; then they go out       engine an engine cut open (a short film: it turns faster the more is loaded)
  //   gate   a steel gate rises, behind it the arena       tunnel  through a tunnel at full speed (film)       lap   a light draws one lap (film: it follows what is loaded)
  //   ice    a frozen sheet that breaks, piece by piece       burn   a spinning tyre writes the percent on the road       dawn   a night passes, and the sun comes up
  // dx: how far beside the middle the rider is (a phone held upright shows only a part of the picture)
  const SCENE = `
#nrLoad{background:#04020c}
#nrLoad .f-cam{inset:0;overflow:hidden;animation:fCam 1.3s cubic-bezier(.16,.8,.24,1) both;animation-delay:var(--t)}
@keyframes fCam{from{transform:scale(1.18)}to{transform:none}}
#nrLoad .f-l{--w:max(calc(var(--W)*108),calc(var(--H)*192));left:50%;top:48.5%;width:var(--w);height:calc(var(--w)*.5625);margin:calc(var(--w)*-.28125) 0 0 calc(var(--w)*-.5)}
#nrLoad .f-l>img{width:100%;height:100%}
#nrLoad.tall .f-l{margin-left:calc(var(--w)*(-.5 - var(--dx)))}
#nrLoad.go .f-cam{animation:none;transition:transform .52s cubic-bezier(.6,0,.9,.4);transform:scale(1.5)}
#nrLoad .f-off{transition:opacity .22s}#nrLoad.go .f-off{opacity:0}
@keyframes fShake{0%{transform:translate(0,.07%)}25%{transform:translate(.05%,-.05%)}50%{transform:translate(-.04%,.05%)}75%{transform:translate(.03%,-.08%)}100%{transform:translate(-.05%,0)}}`;
  const streaks = () => { let s = 11, o = ''; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const w = 90 + R() * 420, y = 20 + R() * 760, x = R() * (1390 - w); o += `<rect x="${x | 0}" y="${y | 0}" width="${w | 0}" height="${(0.8 + R() * 2.2).toFixed(1)}" rx="1.5" fill="${R() < 0.3 ? '#ffc27a' : '#fff'}" opacity="${(0.1 + R() * 0.42).toFixed(2)}"/>`; } return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="800">${o}</svg>`); };
  // glowing ash that rises: one tile, like the snow
  function embers(n, seed) { let s = seed, o = ''; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const x = R() * 640 | 0, y = R() * 640 | 0, r = .7 + R() * 2.1; o += `<ellipse cx="${x}" cy="${y}" rx="${r.toFixed(1)}" ry="${(r * (1 + R() * 1.6)).toFixed(1)}" fill="${['#ffe2a8', '#ffae4a', '#ff6a22'][i % 3]}" opacity="${(.35 + R() * .65).toFixed(2)}"/>`; } return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">${o}</svg>`); }
  // A short film instead of a picture (assets/load/film-<k>.mp4; its first picture is film-<k>.webp). Video runs beside the page: it stays smooth while the
  // page is busy loading. It comes as one piece (a blob), so it can start again at once. On the low setting the still picture has to do
  const movie = k => `<div class="f-l f-bg">${img(A + 'film-' + k + '.webp' + V)}${low ? '' : '<video class="f-v" muted playsinline loop disablepictureinpicture tabindex="-1" aria-hidden="true"></video>'}</div>`;
  const slow = () => { const c = navigator.connection; return !!c && (c.saveData || c.downlink < 2 || /2g|3g/.test(c.effectiveType)); };      // (a slow line: what the race needs comes first)
  function roll(root, k) {
    const v = root.querySelector('.f-v'); if (!v || slow()) return; v.muted = true; v.addEventListener('playing', () => v.classList.add('ok'), { once: true });
    fetch(A + 'film-' + k + '.mp4' + V).then(r => (r.ok ? r.blob() : Promise.reject())).then(b => { if (!v.isConnected) return; const u = v.src = URL.createObjectURL(b); const p = v.play(); if (p) p.catch(() => {}); }).catch(() => {});
  }
  // The screen closes: a picture of this moment takes the film's place. Growing and ending a video makes the browser stop for a tenth of a second, just when the
  // game shows; so it is taken away before that, and the page lets go of it only when it is left
  const ENDED = [];
  function still(root) { root.querySelectorAll('video').forEach(v => { if (v.classList.contains('ok') && v.videoWidth) { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.style.cssText = 'left:0;top:0;width:100%;height:100%'; c.getContext('2d').drawImage(v, 0, 0); v.after(c); } v.pause(); ENDED.push(v); v.remove(); }); }
  const layer = (k, l, more = '') => `<div class="f-l f-${l || 'bg'}">${img(A + 'film-' + k + (l ? '-' + l : '') + '.webp' + V)}${more}</div>`;
  // The parts of a bike, photographed one by one (tools: parts5.js). [its name, its place on the stage in percent: left, top, width, height, from how much progress on it is in
  // its place, before that: so far away (x, y), turned by so much, so big]. From the back to the front
  const SHOP = [['sideB', 32.54, 8.42, 51.15, 78.96, 0.12, -30, 175, 12, 0.84], ['swingB', 16.48, 43.4, 21.67, 18.43, 0.17, -120, 120, -24, 0.9], ['rear', -0.25, 28.74, 33.31, 61.54, 0.24, -95, 70, -70, 0.86], ['tail', 0.93, 1.16, 36.87, 33.82, 0.8, -118, 40, -20, 0.95], ['seat', 23.7, 10.3, 20.39, 14.51, 0.73, -60, -185, 12, 1], ['shock', 23.19, 19.74, 21.16, 29.03, 0.31, -60, -150, 34, 1], ['swing', 11.72, 44.85, 21.67, 19.16, 0.17, -120, 120, -24, 0.9], ['exhaust', 24.89, 55.44, 38.4, 30.33, 0.38, -40, 150, 16, 1], ['engine', 29.4, 11.76, 40.53, 63.28, 0.05, 0, 150, -9, 0.86], ['tank', 38.91, 6.53, 32.63, 15.67, 0.66, -10, -165, -10, 1], ['forkB', 63.64, 7.11, 22.18, 62.84, 0.45, 25, -150, 14, 0.9], ['front', 61.6, 33.09, 38.66, 67.34, 0.52, 25, 95, 70, 0.84], ['fork', 60.58, 7.84, 22.43, 64.44, 0.45, 25, -150, 14, 0.9], ['side', 27.27, 10.16, 53.87, 79.83, 0.88, 60, 150, -10, 0.86], ['fender', 73.24, 31.64, 19.88, 11.03, 0.59, 20, -215, 24, 1], ['head', 62.62, -0.44, 28.55, 33.09, 0.95, -70, -150, -16, 0.95]];
  const SPEED = [['sideB', 43.72, 33.3, 32.04, 20.57, 0.8, -680, -20, -170, 0.13], ['swingB', 18.34, 62.27, 18.47, 12.73, 0.16, -428, -156, 200, 0.14], ['rear', -0.25, 51.25, 33.04, 42.39, 0.22, -397, -220, -220, 0.14], ['swing', 7.79, 62.16, 18.09, 13.07, 0.16, -344, -188, 200, 0.14], ['tail', -0.38, 29.55, 33.67, 22.05, 0.74, -450, 30, 150, 0.13], ['shock', 15.58, 43.98, 29.77, 22.27, 0.29, -461, -54, 240, 0.14], ['seat', 20.6, 37.73, 22.86, 15.11, 0.68, -520, -31, -190, 0.13], ['exhaust', 22.74, 70.57, 43.09, 19.32, 0.35, -525, -230, -170, 0.14], ['engine', 20.73, 31.93, 50.38, 46.25, 0.05, -568, -109, 150, 0.16], ['tank', 39.2, 32.39, 37.94, 7.05, 0.62, -583, 21, 180, 0.13], ['side', 31.66, 32.5, 29.77, 20.91, 0.8, -624, 14, -170, 0.13], ['forkB', 61.68, 31.93, 29.15, 45.34, 0.42, -726, -50, 170, 0.13], ['front', 55.78, 48.75, 44.6, 51.59, 0.49, -787, -218, 260, 0.13], ['fork', 53.52, 31.14, 38.94, 46.36, 0.42, -691, -64, 170, 0.13], ['fender', 66.21, 47.39, 29.27, 8.41, 0.56, -771, -87, -200, 0.13], ['head', 53.52, 25.0, 41.71, 22.61, 0.86, -677, 19, 190, 0.12], ['rider', 15.08, -0.34, 61.06, 68.18, 0.94, -619, 73, -70, 0.12]];
  // The start lights: what each lamp changes in the picture (its place in percent: left, top, width, height), and where its two lights are
  const LAMPS = [[8.07, 0, 53.75, 73.98, 23.5, 22.2, 21.5, 49.4], [14.32, 0, 59.9, 78.06, 41.8, 30.2, 40.8, 55], [18.12, 0, 66.61, 80.09, 56.9, 36.7, 56.5, 59.5], [38.44, 1.11, 51.67, 79.54, 69.5, 42.1, 69.7, 63.2], [53.44, 7.78, 44.38, 72.96, 80.3, 46.8, 80.8, 66.4]];
  // The pieces of the ice (from load2/ice.py): left, top, width, height in percent of the picture, how far from where it is hit, in which direction, its corners in percent
  const ICE = [[53.83,40.84,3.64,5.92,0,0.0,"7 9 65 0 95 19 100 86 44 100 0 56"],[50.93,44.13,4.5,7.2,56,2.32,"64 0 100 37 80 100 0 48"],[57.3,39.58,4.11,8.68,63,-0.08,"0 28 57 0 62 1 100 63 43 100 4 73"],[54.53,45.93,4.54,7.13,63,1.35,"20 12 65 0 100 33 99 47 9 100 0 76"],[52.87,34.44,3.72,6.96,68,-1.72,"0 53 100 0 90 92 33 100 0 62"],[50.12,38.76,3.97,8.81,71,-2.97,"0 32 69 0 100 30 93 61 20 100 15 100"],[56.21,32.14,3.45,9.83,71,-1.04,"11 23 37 0 100 76 32 100 0 88"],[51.42,29.45,6.09,8.69,114,-1.87,"85 0 100 24 99 31 85 57 24 100 0 44"],[54.64,49.3,5.78,11.66,115,1.23,"5 32 76 0 100 42 45 100 28 93 0 70"],[49.15,47.56,5.78,9.97,117,2.21,"0 23 27 0 31 0 93 38 100 55 95 99 48 100"],[48.26,32.46,4.62,9.12,122,-2.57,"46 0 68 9 100 62 100 69 40 100 0 78"],[59.86,35.42,5.18,10.08,127,-0.28,"0 42 79 0 100 94 90 100 30 96"],[57.47,30.41,7.17,9.29,131,-0.77,"0 19 1 12 95 0 100 7 91 54 33 100 30 99"],[59.04,45.08,5.46,9.37,132,0.5,"0 45 1 34 43 0 100 5 80 100 25 98"],[46.73,39.61,3.98,10.56,139,3.14,"25 1 38 0 85 19 100 75 61 97 0 100"],[40.34,37.08,7.4,14.31,183,-3.1,"0 37 41 0 100 19 86 91 62 100"],[43.38,29.24,7.0,10.51,183,-2.6,"13 10 82 0 100 31 70 99 62 100 0 75"],[49.11,18.38,7.49,14.93,183,-1.91,"40 0 91 35 100 74 31 100 17 94 0 73"],[43.96,49.88,7.95,12.25,192,2.36,"12 12 35 2 65 0 100 62 63 100 0 86"],[57.22,54.22,7.55,13.98,209,0.98,"42 0 82 2 100 20 55 100 30 100 0 48"],[63.41,44.85,5.67,12.49,218,0.38,"19 5 29 0 100 6 63 100 24 98 0 77"],[55.89,19.38,8.36,12.14,222,-1.17,"0 34 80 0 100 91 19 100 8 83"],[63.97,31.01,6.38,14.61,222,-0.24,"0 30 11 0 83 0 100 95 80 100 17 95"],[48.99,57.43,7.27,10.72,232,1.87,"40 1 78 0 100 25 27 100 0 44"],[50.95,60.15,8.57,13.56,266,1.7,"62 0 73 6 100 59 70 100 0 60 0 59"],[66.98,44.85,7.45,16.26,289,0.36,"28 5 45 0 100 16 96 84 39 100 0 77"],[41.57,10.25,10.55,20.06,289,-2.23,"85 0 100 41 71 95 26 100 0 63"],[61.37,57.05,8.53,16.53,295,0.83,"40 0 66 2 100 25 70 100 0 67"],[35.0,42.44,9.93,18.55,316,2.82,"37 0 54 0 100 48 90 97 86 100 0 69 1 65"],[41.35,60.37,9.61,15.75,321,2.11,"23 4 27 0 80 11 100 49 100 51 63 100 0 93"],[50.5,9.26,13.39,14.28,321,-1.42,"0 7 1 0 100 31 90 71 40 100 12 64"],[62.62,12.34,9.18,18.69,324,-0.81,"0 38 14 7 24 0 100 72 79 95 72 100 22 100 18 97"],[36.05,22.59,8.26,19.92,334,-2.74,"60 0 67 1 100 39 89 73 52 100 32 100 0 79"],[69.24,30.18,9.26,17.21,336,-0.21,"0 5 7 0 100 73 56 100 12 85"],[47.45,68.33,9.53,16.51,361,1.79,"0 47 37 0 100 33 91 78 57 100"],[69.89,22.71,11.65,19.97,379,-0.3,"0 37 16 16 54 0 100 29 88 95 74 100"],[33.96,17.65,7.06,20.7,398,-2.72,"0 1 32 0 100 24 30 100 13 96"],[33.73,55.18,9.83,23.51,407,2.59,"0 10 13 0 100 25 78 84 48 100"],[56.16,68.16,11.94,20.78,408,1.27,"7 27 28 0 44 0 94 26 100 38 94 89 78 100 0 63"],[67.37,58.45,11.77,17.7,424,0.67,"22 15 57 0 82 24 100 72 6 100 0 85"],[64.81,2.67,11.39,23.17,428,-0.79,"0 42 6 31 77 0 90 1 100 87 61 100"],[50.4,-1.12,15.07,14.85,437,-1.41,"0 60 68 0 100 74 96 91 90 100 1 70"],[27.48,37.43,11.22,17.16,438,3.09,"0 9 66 0 76 5 100 30 68 100"],[36.19,-0.91,14.38,23.71,443,-2.24,"53 0 82 11 99 37 100 43 100 47 37 100 34 99 0 78"],[74.12,41.61,10.75,21.17,460,0.24,"3 27 41 5 55 0 100 36 27 100 0 80"],[21.82,13.86,13.03,25.11,486,-2.82,"46 0 93 16 100 94 43 100 14 97 0 83"],[23.68,38.18,11.39,22.57,487,3.01,"0 0 33 3 100 73 99 75 88 85 14 100"],[36.5,75.0,16.37,23.98,505,1.95,"0 36 12 15 30 0 67 5 100 41 92 70 36 100"],[25.21,57.42,13.27,26.43,517,2.63,"0 13 1 13 64 0 100 80 85 99 50 100 7 57"],[76.98,49.28,12.44,25.44,536,0.33,"0 53 64 0 72 3 100 68 100 96 41 100 17 86"],[67.36,71.2,14.74,21.14,555,0.83,"5 23 80 0 100 17 60 100 0 73"],[51.55,81.19,13.92,21.07,556,1.49,"9 17 33 0 100 37 79 100 40 95 0 50"],[47.99,-3.7,12.86,11.48,563,-1.56,"15 0 100 0 98 23 19 100 0 47"],[60.65,-3.7,12.98,13.57,567,-1.21,"2 0 75 0 100 47 37 100 0 19"],[27.03,-3.7,16.76,21.48,575,-2.3,"46 0 90 0 100 13 55 99 41 100 5 82 0 62 4 55"],[75.11,0.74,11.79,27.85,591,-0.57,"0 8 17 0 100 59 87 89 54 100 9 79"],[80.08,25.48,14.27,24.55,603,-0.1,"10 13 37 0 91 33 100 58 41 100 34 97 0 66"],[42.16,-3.7,7.76,5.38,695,-1.82,"100 0 75 100 21 52 0 0"],[42.18,91.74,14.9,11.97,700,1.7,"0 100 1 61 63 0 100 79 92 100"],[62.62,86.59,16.34,17.11,710,1.13,"17 14 29 0 83 34 100 100 2 100 0 92"],[85.9,39.83,14.39,26.79,714,0.13,"0 38 59 0 100 22 24 100"],[77.14,-3.7,15.08,20.87,717,-0.61,"0 21 13 0 14 0 100 63 65 100"],[9.07,34.71,16.21,26.77,720,3.01,"38 1 79 0 90 13 100 97 100 98 33 100 0 53"],[70.36,-3.7,8.75,6.58,728,-1.1,"0 0 100 0 77 68 54 100 37 97"],[85.34,4.45,16.73,29.14,749,-0.33,"41 17 82 0 100 18 47 100 0 72 9 44"],[76.19,73.76,15.41,29.94,751,0.75,"38 3 85 0 100 11 98 32 82 100 18 100 0 62"],[11.64,60.97,14.46,22.99,773,2.76,"19 2 94 0 100 50 0 100"],[7.49,-3.1,20.34,38.05,786,-2.76,"1 49 0 46 26 0 96 34 100 45 70 99 38 100"],[27.42,-3.7,7.37,11.75,790,-2.31,"0 0 100 0 3 100"],[55.86,101.23,7.17,2.47,794,1.54,"0 100 17 0 94 42 100 100"],[8.41,72.53,23.41,25.24,795,2.55,"14 45 76 0 100 45 70 100 0 77"],[79.25,-3.7,19.84,13.09,795,-0.66,"95 0 100 62 65 100 0 0"],[24.9,83.69,17.47,20.01,797,2.19,"40 1 66 0 100 76 99 100 6 100 0 70"],[89.37,45.75,12.72,31.34,815,0.22,"86 0 100 2 100 79 79 95 18 100 0 89 0 67"],[12.79,-3.7,14.86,13.39,841,-2.38,"0 0 98 0 100 88 96 100 0 5"],[93.12,9.72,8.96,36.51,856,-0.17,"100 0 100 0 100 100 80 99 14 82 0 65"],[4.12,49.02,10.24,43.72,948,2.88,"14 3 48 0 100 29 73 80 42 98 34 100 0 90"],[0.03,15.38,15.28,34.73,981,-3.03,"50 0 100 56 59 97 36 100 0 95"],[88.75,83.44,13.33,20.27,999,0.61,"0 100 19 0 100 80 100 100"],[91.32,75.67,10.77,23.88,1001,0.56,"100 100 0 33 3 6 75 0 100 26"],[-2.08,14.51,9.82,33.76,1033,-3.01,"0 6 97 0 100 3 22 100 0 100"],[6.72,92.07,19.31,11.64,1035,2.35,"0 100 5 6 9 0 94 49 100 100"],[-2.08,48.11,7.62,40.2,1069,2.92,"0 0 28 0 100 5 81 100 0 90"],[99.36,70.52,2.72,11.44,1089,0.36,"100 100 0 45 100 0"],[-2.08,-3.7,14.94,20.26,1181,-2.72,"0 0 100 0 100 3 64 90 0 100"],[98.13,-3.7,3.95,13.43,1185,-0.5,"0 0 100 0 100 100 100 100 24 61"],[-2.08,84.11,9.69,19.6,1376,2.65,"0 100 0 0 64 21 100 44 91 100"]];
  const spark = () => { let o = ''; for (let i = 0; i < 26; i++) { const a = i * 2.399, r = 30 + i * 37 % 64, q = 12 + i * 13 % 26; o += `<path d="M${(100 + Math.cos(a) * q).toFixed(0)} ${(100 + Math.sin(a) * q).toFixed(0)}L${(100 + Math.cos(a) * (q + r * .8)).toFixed(0)} ${(100 + Math.sin(a) * (q + r * .8)).toFixed(0)}" stroke="${['#fff', '#ffe08a', '#ffa53a'][i % 3]}" stroke-width="${2.6 - i % 3 * .6}" stroke-linecap="round"/>`; } return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffd98a" stop-opacity=".8"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="100" r="46" fill="url(#g)"/>${o}</svg>`); };
  const partsHtml = (k, L) => L.map(([n, l, t, w, h, a, x, y, r, z], i) => `<div class="w-p" data-a="${a}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;--x:calc(var(--u)*${x});--y:calc(var(--u)*${y});--r:${r}deg;--s:${z};--n:${i}">${img(A + 'film-' + k + '-' + n + '.webp' + V)}<i class="w-k" style="background-image:${spark()}"></i></div>`).join('');
  const partsIn = (p, root) => root.querySelectorAll('[data-a]').forEach(e => { if (p >= +e.dataset.a) e.classList.add('in'); });
  const PARTS = `
#nrLoad .w-p{--k:1;transform:translate(calc(var(--x)*var(--k)),calc(var(--y)*var(--k))) rotate(var(--r)) scale(var(--s));transition:transform .46s cubic-bezier(.5,-.12,.25,1)}
#nrLoad .w-p>img{left:0;top:0;width:100%;height:100%;animation:wBob 2.6s ease-in-out infinite alternate;animation-delay:calc(var(--n)*-.41s)}@keyframes wBob{from{transform:translateY(-4%) rotate(-1.6deg)}to{transform:translateY(4%) rotate(1.6deg)}}
#nrLoad .w-p.in{transform:none}#nrLoad .w-p.in>img{animation:none}
#nrLoad .w-k{left:50%;top:50%;width:210u;height:210u;margin:-105u 0 0 -105u;opacity:0;background:center/contain no-repeat}#nrLoad .w-p.in .w-k{animation:wK .44s .36s ease-out both}@keyframes wK{0%{opacity:0;transform:scale(.3)}18%{opacity:1}100%{opacity:0;transform:scale(1.5) rotate(18deg)}}`;
  const FILMS = {
    jump: { dx: 0.07, on: ['a'], css: `
#nrLoad .f-bg{animation:fZoom 24s linear infinite alternate}@keyframes fZoom{from{transform:scale(1)}to{transform:scale(1.09) translateY(.8%)}}
#nrLoad .f-a{transform-origin:58% 45%;animation:fFly 8s ease-in-out infinite alternate}@keyframes fFly{from{transform:translate(-1.6%,2%) rotate(-7deg)}to{transform:translate(1.9%,-2.2%) rotate(5deg)}}
#nrLoad .f-fall{left:-30%;right:0;top:-640px;bottom:0;opacity:.75;animation:fFall 15s linear infinite}@keyframes fFall{to{transform:translate(320px,640px)}}
#nrLoad .f-low{left:0;right:0;bottom:0;height:62H;background:linear-gradient(0deg,rgba(4,2,12,.92) 20%,rgba(4,2,12,.45) 52%,transparent)}
#nrLoad .f-k{left:0;right:0;background:#000;transition:transform .42s cubic-bezier(.6,0,.9,.4)}
#nrLoad .f-kt{top:0;height:8.5H;animation:fTop .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--t)}#nrLoad .f-kb{bottom:0;height:14H;animation:fBot .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--t)}
@keyframes fTop{from{transform:translateY(-100%)}to{transform:none}}@keyframes fBot{from{transform:translateY(100%)}to{transform:none}}
#nrLoad.go .f-k{animation:none}#nrLoad.go .f-kt{transform:translateY(-100%)}#nrLoad.go .f-kb{transform:translateY(100%)}
#nrLoad .f-say{left:0;right:0;bottom:18.5H;text-align:center;text-transform:uppercase;white-space:nowrap}
#nrLoad .f-say>*{position:relative}
#nrLoad .f-pre{font:600 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.46em;margin:0 -.46em 15u 0;color:#ffd98a;text-shadow:0 1u 10u #04020c;animation:fIn 1s ease-out both;animation-delay:calc(var(--t) + .5s)}
#nrLoad .f-name{font:200 84u/1.12 "Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:.3em;margin-right:-.3em;text-shadow:0 0 34u rgba(255,190,120,.55),0 2u 18u rgba(4,2,12,.8);animation:fName 1.7s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .35s)}
@keyframes fIn{from{opacity:0}to{opacity:1}}@keyframes fName{from{opacity:0;transform:scale(1.2)}to{opacity:1;transform:none}}
#nrLoad .l-logo{left:40u;top:calc(8.5H + 22u);width:176u}
#nrLoad .f-bar{left:0;right:0;bottom:14H;height:3u;background:rgba(255,255,255,.16)}
#nrLoad .f-bar i{inset:0;background:linear-gradient(90deg,rgba(255,255,255,.12),#ffd98a 82%,#fff);box-shadow:0 0 16u #ffd98a;transform-origin:0 0;transform:scaleX(var(--p));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-txt{left:40u;bottom:6.1H;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;opacity:.78;text-shadow:none;max-width:27W;overflow:hidden;text-overflow:ellipsis}
#nrLoad .l-pct{right:40u;bottom:4H;font:200 52u/1 "Segoe UI Light","Segoe UI",Arial,sans-serif;text-shadow:none}
#nrLoad .l-tip{left:30W;right:18W;bottom:7H;transform:translateY(50%);text-align:center;font-size:max(12px,16u);color:#c9c4de}
#nrLoad.tall .f-name{font-size:33u}#nrLoad.tall .f-pre{font-size:max(9px,10u);letter-spacing:.24em;margin-right:-.24em}#nrLoad.tall .l-logo{width:130u;left:20u}
#nrLoad.tall .l-tip{left:20u;right:20u;bottom:4.6H;font-size:max(12px,13u)}#nrLoad.tall .l-txt{bottom:10.6H;left:20u;max-width:60W}#nrLoad.tall .l-pct{bottom:9.4H;right:20u;font-size:36u}`,
      html: () => `<div class="f-cam">${layer('jump')}${layer('jump', 'a')}${low ? '' : `<div class="f-fall" style="background-image:${falling('petals', 15, 5)}"></div>`}<div class="f-low"></div></div><div class="f-k f-kt"></div><div class="f-k f-kb"></div>
<div class="f-say f-off"><div class="f-pre">${raceLine()}</div><div class="f-name">Defy gravity</div></div>${logo}<div class="f-bar f-off"><i></i></div>${txt}${tip}${pct()}` },
    duel: { dx: 0.15, on: ['b', 'a'], css: `
#nrLoad .f-bg{animation:fDrift 9s ease-in-out infinite alternate}@keyframes fDrift{from{transform:scale(1.05) translateX(1.8%)}to{transform:scale(1.05) translateX(-1.8%)}}
#nrLoad .f-a{animation:fA 4.6s ease-in-out infinite alternate}@keyframes fA{from{transform:translate(-1.6%,-3%)}to{transform:translate(4%,-3%)}}
#nrLoad .f-b{animation:fB 4.6s ease-in-out infinite alternate}@keyframes fB{from{transform:translate(5.6%,-3%)}to{transform:translate(-1.6%,-3%)}}
#nrLoad .f-a img,#nrLoad .f-b img{animation:fShake .16s linear infinite}#nrLoad .f-b img{animation-delay:-.07s}
#nrLoad .f-st{left:0;top:0;width:calc(100% + 1400px);height:100%;animation:fSt .62s linear infinite}@keyframes fSt{to{transform:translateX(-1400px)}}
#nrLoad .t-shade{left:0;right:0;bottom:0;height:50H;background:linear-gradient(0deg,rgba(6,4,16,.9),rgba(6,4,16,.5) 45%,transparent)}
#nrLoad .l-logo{left:38u;top:26u;width:190u}
#nrLoad .t-top{right:40u;top:34u;height:44u;display:flex;transform:skewX(-14deg);white-space:nowrap;animation:tR .5s cubic-bezier(.2,.9,.25,1) both;animation-delay:calc(var(--t) + .15s)}
@keyframes tR{from{transform:translateX(120%) skewX(-14deg)}to{transform:skewX(-14deg)}}@keyframes tL{from{transform:translateX(-120%) skewX(-14deg)}to{transform:skewX(-14deg)}}
#nrLoad .t-top>*{position:relative;display:grid;place-items:center;padding:0 20u;height:100%;font-size:22u;letter-spacing:.06em;text-transform:uppercase;background:rgba(8,6,22,.86)}
#nrLoad .t-top>b{background:#e5142e;padding:0 18u 0 40u}#nrLoad .t-top>b::before{content:"";position:absolute;left:18u;top:50%;width:12u;height:12u;margin-top:-6u;border-radius:50%;background:#fff;animation:tOn 1.1s steps(2) infinite}@keyframes tOn{0%{opacity:1}50%,100%{opacity:.15}}
#nrLoad .t-top>em{background:#ffe11e;color:#120c04}
#nrLoad .t-p{left:52u;width:470u;height:52u;transform:skewX(-14deg);background:linear-gradient(90deg,rgba(8,6,22,.94) 60%,rgba(8,6,22,.72));display:flex;align-items:center;animation:tL .5s cubic-bezier(.2,.9,.25,1) both;border-right:8u solid var(--pc)}
#nrLoad .t-p>*{position:relative;transform:skewX(14deg)}
#nrLoad .t-1{bottom:206u;animation-delay:calc(var(--t) + .35s)}#nrLoad .t-2{bottom:148u;animation-delay:calc(var(--t) + .45s)}
#nrLoad .t-p em{width:54u;text-align:center;font-size:32u;color:#ffe11e}#nrLoad .t-p b{flex:1;font-size:31u;letter-spacing:.03em}#nrLoad .t-p span{font-size:31u;font-variant-numeric:tabular-nums;min-width:62u;text-align:right}#nrLoad .t-p small{font-size:15u;margin:9u 22u 0 7u;opacity:.7}
#nrLoad .t-gap{left:548u;bottom:148u;height:110u;padding:0 26u;transform:skewX(-14deg);background:#ffe11e;color:#120c04;display:grid;place-content:center;text-align:center;animation:tL .55s cubic-bezier(.2,.9,.25,1) both;animation-delay:calc(var(--t) + .6s)}
#nrLoad .t-gap>*{position:relative;transform:skewX(14deg);display:block}#nrLoad .t-gap small{font-size:17u;letter-spacing:.12em}#nrLoad .t-gap b{font-size:42u;font-variant-numeric:tabular-nums;min-width:150u}
#nrLoad .t-road{left:44u;right:44u;bottom:92u;height:16u;border-radius:9u;background:rgba(255,255,255,.2)}
#nrLoad .t-road::after{content:"";position:absolute;right:0;top:-7u;width:20u;height:30u;background:repeating-conic-gradient(#fff 0 25%,#111 0 50%) 0 0/10u 10u;border-radius:3u}
#nrLoad .t-road i{left:0;top:0;bottom:0;width:100%;border-radius:9u;background:linear-gradient(90deg,#ff3a2c,#ffe11e);transform-origin:0 0;transform:scaleX(var(--p));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .t-dot{left:44u;bottom:80u;width:40u;height:40u;margin-left:-20u;transform:translateX(calc(var(--p)*(var(--W)*100 - var(--u)*98)));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}#nrLoad .t-dot i{inset:0;border-radius:50%;background:#fff;border:9u solid #e5142e;box-shadow:0 0 18u rgba(255,60,40,.9)}
#nrLoad .l-pct{right:44u;bottom:128u;font-size:128u;transform:skewX(-9deg)}#nrLoad .l-txt{right:48u;bottom:264u;font-size:24u}#nrLoad .l-tip{left:46u;right:46u;bottom:26u}
#nrLoad.tall .t-top{right:16u;top:84u;height:30u}#nrLoad.tall .t-top>*{font-size:10.5u;padding:0 8u}#nrLoad.tall .t-top>b{padding-left:26u}#nrLoad.tall .t-p{left:24u;width:320u;height:42u}#nrLoad.tall .t-p b,#nrLoad.tall .t-p span,#nrLoad.tall .t-p em{font-size:23u}#nrLoad.tall .t-p em{width:40u}#nrLoad.tall .t-gap{display:none}
#nrLoad.tall .t-1{bottom:236u}#nrLoad.tall .t-2{bottom:188u}#nrLoad.tall .l-pct{font-size:62u;bottom:112u;right:24u}#nrLoad.tall .l-txt{left:24u;right:auto;bottom:128u;font-size:17u}#nrLoad.tall .l-logo{width:140u;left:18u;top:18u}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:14u;font-size:max(12px,13.5u)}`,
      html: () => `<div class="f-cam">${layer('duel')}<div class="f-st" style="background-image:${streaks()}"></div>${layer('duel', 'b')}${layer('duel', 'a')}<div class="t-shade"></div></div>${logo}
<div class="t-top f-off"><b>Live</b><span>${MAPS[MAP].name}</span><em>${raceLine().split(' · ')[0]}</em></div><div class="t-p t-1 f-off" style="--pc:#ff7a1e"><em>1</em><b>SLAYER</b><span data-v="189">189</span><small>km/h</small></div><div class="t-p t-2 f-off" style="--pc:#8a4dff"><em>2</em><b>INTERCEPTOR</b><span data-v="187">187</span><small>km/h</small></div>
<div class="t-gap f-off"><small>GAP</small><b>+0.012</b></div><div class="t-road f-off"><i></i></div><div class="t-dot f-off"><i></i></div>${txt}${tip}${pct('f-off')}`,
      up(root) { const v = [...root.querySelectorAll('.t-p span')], g = root.querySelector('.t-gap b'); let k = 0; const t = setInterval(() => { if (!root.isConnected) return clearInterval(t); k++; const a = 188 + 3 * Math.sin(k * 0.7), b = 188 + 3 * Math.sin(k * 0.7 + 2.4); v[0].textContent = Math.round(a); v[1].textContent = Math.round(b); g.textContent = '+0.0' + String(Math.round(18 + 14 * Math.sin(k * 0.45))).padStart(2, '0'); }, 260); } },
    chase: { dx: 0.015, on: ['a'], css: `
#nrLoad .f-bg{animation:fZoom 7s ease-in-out infinite alternate}@keyframes fZoom{from{transform:scale(1)}to{transform:scale(1.13)}}
#nrLoad .f-a{transform-origin:42% 60%;animation:fCome 5.4s ease-in-out infinite alternate}@keyframes fCome{from{transform:translate(8.2%,-1.6%) scale(.96) rotate(-1.2deg)}to{transform:translate(9.6%,.4%) scale(1.12) rotate(1.4deg)}}
#nrLoad .f-a img{animation:fShake .14s linear infinite}
#nrLoad .f-ln{left:50%;top:47%;color:#fff;opacity:.17}
#nrLoad .a-tone{inset:0;background:radial-gradient(ellipse at 50% 46%,transparent 34%,rgba(20,4,40,.72) 100%)}
#nrLoad .a-big{left:0;right:0;top:15.5H;text-align:center;transform:rotate(-5deg) skewX(-12deg);line-height:.86;white-space:nowrap}
#nrLoad .a-big b{position:relative;display:block;font-size:236u;letter-spacing:.01em;color:#ffe11e;-webkit-text-stroke:9u #1a0730;paint-order:stroke fill;text-shadow:9u 11u 0 #ff2b7a,0 0 60u rgba(255,60,140,.55);animation:aSlam .42s cubic-bezier(.2,1.5,.4,1) both}
#nrLoad .a-big b:nth-child(1){left:-15W;animation-delay:calc(var(--t) + .15s)}#nrLoad .a-big b:nth-child(2){left:3W;animation-delay:calc(var(--t) + .32s)}
@keyframes aSlam{from{transform:scale(2.4);opacity:0}45%{opacity:1}to{transform:none}}
#nrLoad .a-flag{left:-5%;width:110%;height:40u;background:repeating-conic-gradient(#fff 0 25%,#120718 0 50%) 0 0/40u 40u;animation:aRun .9s linear infinite;box-shadow:0 0 0 5u #ffe11e}
@keyframes aRun{to{background-position:-40u 0}}
#nrLoad .a-f1{top:-16u;transform:rotate(-1.6deg)}#nrLoad .a-f2{bottom:104u;transform:rotate(-1.6deg)}
#nrLoad .a-under{left:-5%;width:110%;bottom:-60u;height:172u;background:#120718;transform:rotate(-1.6deg)}
#nrLoad .a-rev{left:50%;top:54u;width:620u;margin-left:-310u;height:34u;display:flex;gap:7u}#nrLoad .a-rev i{position:relative;flex:1;height:100%;border-radius:6u;background:rgba(18,7,24,.72);border:2u solid rgba(255,255,255,.25);transform:skewX(-14deg)}
#nrLoad .a-rev i::after{content:"";position:absolute;inset:3u;border-radius:3u;background:var(--l);box-shadow:0 0 18u var(--l);opacity:clamp(0,calc((var(--p) - var(--i))*60),1);transition:opacity .2s}
#nrLoad .l-logo{left:36u;top:44u;width:180u}
#nrLoad .l-pct{right:44u;bottom:136u;font-size:150u;color:#fff;transform:rotate(-1.6deg) skewX(-12deg);-webkit-text-stroke:4u #1a0730;paint-order:stroke fill;text-shadow:6u 8u 0 #ff2b7a}
#nrLoad .l-txt{left:52u;bottom:166u;font-size:34u;transform:rotate(-1.6deg) skewX(-12deg);text-shadow:4u 4u 0 #1a0730}#nrLoad .a-mode{left:52u;bottom:210u;font-size:22u;color:#ffe11e;transform:rotate(-1.6deg) skewX(-12deg);text-shadow:3u 3u 0 #1a0730;white-space:nowrap}
#nrLoad .l-tip{left:52u;right:52u;bottom:34u;transform:rotate(-1.6deg);text-align:center}
#nrLoad.tall .a-big{top:19H}#nrLoad.tall .a-big b{font-size:88u;-webkit-text-stroke-width:5u}#nrLoad.tall .a-big b:nth-child(1){left:-16W}#nrLoad.tall .a-big b:nth-child(2){left:0}#nrLoad.tall .a-rev{width:330u;margin-left:-165u;top:74u;height:20u;gap:3u}#nrLoad.tall .l-pct{font-size:74u;right:22u;bottom:134u}#nrLoad.tall .l-txt{left:22u;font-size:20u;bottom:150u}#nrLoad.tall .a-mode{left:22u;font-size:14u;bottom:182u}#nrLoad.tall .l-tip{left:18u;right:18u;bottom:14u;font-size:max(12px,13.5u)}#nrLoad.tall .l-logo{width:130u;left:18u;top:32u}#nrLoad.tall .a-flag{height:24u;background-size:24u 24u}#nrLoad.tall .a-f2{bottom:98u}`,
      html: () => `<div class="f-cam">${layer('chase')}${burst(34, 330, 'f-ln')}<div class="a-tone"></div><div class="a-big"><b>HOT</b><b>PURSUIT</b></div>${layer('chase', 'a')}</div><div class="a-under f-off"></div><div class="a-flag a-f1 f-off"></div><div class="a-flag a-f2 f-off"></div>
<div class="a-rev f-off">${Array.from({ length: 15 }, (_, i) => `<i style="--i:${(i / 15).toFixed(3)};--l:${i < 7 ? '#3dff6e' : i < 11 ? '#ffd21e' : '#ff2b3d'}"></i>`).join('')}</div>${logo}<div class="a-mode f-off">${raceLine()}</div>${txt}${tip}${pct('f-off')}` },
    print: { dx: 0, bare: true, on: ['b', 'a'], css: `
#nrLoad{background:#0a3377}
#nrLoad .p-grid{inset:0;background:linear-gradient(rgba(255,255,255,.13) 1px,transparent 1px) 0 0/100% 96u,linear-gradient(90deg,rgba(255,255,255,.13) 1px,transparent 1px) 0 0/96u 100%,linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px) 0 0/100% 19.2u,linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px) 0 0/19.2u 100%,radial-gradient(ellipse at 50% 45%,#1759b8,#0a3377 68%,#062252)}
#nrLoad .f-l{left:47%;top:47%}
#nrLoad .f-a{clip-path:inset(0 calc(80.6% - var(--p)*61.2%) 0 0);transition:clip-path 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .p-scan{opacity:clamp(0,calc((1.004 - var(--p))*60),1);overflow:hidden}#nrLoad .p-scan i{left:19.4%;top:12%;width:100%;height:77%;border-left:3u solid #f2fbff;background:linear-gradient(90deg,rgba(150,225,255,.5),transparent 4.5%);transform:translateX(calc(var(--p)*61.2%));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}#nrLoad .p-scan i::before{content:"";position:absolute;right:100%;top:0;bottom:0;width:4.5%;background:linear-gradient(270deg,rgba(150,225,255,.5),transparent)}
#nrLoad .p-dim svg{width:100%;height:100%;fill:none;stroke:#c4e2ff;stroke-width:2.4}#nrLoad .p-dim path{stroke-dasharray:1;animation:pDraw 1.5s cubic-bezier(.3,.6,.3,1) both;animation-delay:calc(var(--t) + .35s)}@keyframes pDraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
#nrLoad .p-dim text{fill:#eaf5ff;stroke:none;font:600 24px Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:2px;animation:fIn .5s ease-out both;animation-delay:calc(var(--t) + 1.1s)}@keyframes fIn{from{opacity:0}to{opacity:1}}
#nrLoad .p-frame{inset:18u;border:2u solid rgba(207,230,255,.55)}
#nrLoad .l-logo{left:52u;top:44u;width:176u}
#nrLoad .p-head{right:56u;top:46u;text-align:right;white-space:nowrap}#nrLoad .p-head>*{position:relative;display:block}#nrLoad .p-head b{font:700 66u/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:-.03em;text-transform:uppercase;color:rgba(234,245,255,.1);-webkit-text-stroke:1.6u #eaf5ff}#nrLoad .p-head small{font:600 max(9px,15u)/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:.18em;margin-top:11u;color:#bcdcff;text-transform:uppercase}
#nrLoad .p-block{right:18u;bottom:18u;width:384u;border:2u solid #cfe6ff;background:#0a3a88;display:grid;grid-template-columns:1fr 1fr;text-transform:uppercase}#nrLoad .p-block>div{position:relative;padding:7u 13u 8u;border:1u solid rgba(207,230,255,.5);font:600 max(8px,11.5u)/1.35 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:.1em;color:#a9d0ff}#nrLoad .p-block>div:first-child{grid-column:1/3;color:#eaf5ff;font-size:max(9px,14u)}#nrLoad .p-block>div>b{position:relative;display:block;font:700 21u/1.2 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:.02em;color:#fff}
#nrLoad .p-block .l-pct{position:relative;font:700 38u/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:-.04em;color:#ffb03a;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}
#nrLoad .l-txt{left:52u;bottom:78u;font:700 23u/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:.04em;text-shadow:none}#nrLoad .l-tip{left:52u;right:450u;bottom:34u;font-size:max(12px,16u);color:#cfe4ff;text-shadow:none}
#nrLoad.go .f-cam{transform:none}#nrLoad.go .f-a{clip-path:none;transition:transform .5s cubic-bezier(.6,0,.9,.4);transform:translateX(82%)}#nrLoad.go :is(.f-b,.p-dim,.p-scan){opacity:0;animation:none;transition:opacity .2s}
#nrLoad.tall .f-l{--w:calc(var(--W)*154);left:50%;top:43%}#nrLoad.tall .p-dim .x{display:none}#nrLoad.tall .p-dim text{font-size:27px}#nrLoad.tall .l-logo{left:32u;top:32u;width:120u}#nrLoad.tall .p-head{left:32u;right:auto;text-align:left;top:14H}#nrLoad.tall .p-head b{font-size:39u;-webkit-text-stroke-width:1.1u}#nrLoad.tall .p-head small{margin-top:7u;font-size:max(9px,10.5u)}
#nrLoad.tall .p-block{left:18u;right:18u;width:auto;bottom:70u}#nrLoad.tall .p-block>div>b{font-size:17u}#nrLoad.tall .p-block .l-pct{font-size:31u}#nrLoad.tall .l-txt{left:30u;bottom:236u;font-size:17u}#nrLoad.tall .l-tip{left:28u;right:28u;bottom:26u;font-size:max(12px,12.5u)}`,
      html: () => `<div class="f-cam"><div class="p-grid"></div><div class="f-l p-dim"><svg viewBox="0 0 1920 1080">${[['M592 416a244 244 0 1 0 .1 0M1340 416a244 244 0 1 0 .1 0'], ['M592 396v556M1340 396v556M328 660h528M1076 660h528'], ['M592 930h748M604 922l-12 8 12 8M1328 922l12 8-12 8', 966, 918, '1480', 0, 1], ['M1600 276h70M1650 276v564M1642 288l8-12 8 12', 1666, 566, '1210', 1], ['M1016 562L930 204H690', 692, 190, 'REACTOR CORE'], ['M1392 356L1470 306h226', 1500, 292, 'LED EYES', 1], ['M500 384L436 292H190', 192, 278, 'TWIN EXHAUST', 1], ['M592 660L392 776H172', 174, 762, 'TRAIL EMITTER', 1]].map(([d, x, y, t, side, mid]) => `<g${side ? ' class="x"' : ''}><path pathLength="1" d="${d}"/>${t ? `<text x="${x}" y="${y}"${mid ? ' text-anchor="middle"' : ''}>${t}</text>` : ''}</g>`).join('')}</svg></div>${layer('print', 'b')}${layer('print', 'a')}<div class="f-l p-scan"><i></i></div></div><div class="p-frame f-off"></div>${logo}
<div class="p-head f-off"><b>Built for speed</b><small>${raceLine()}</small></div><div class="p-block f-off"><div>Turbo Trails design office</div><div>Model<b>Colossus</b></div><div>Track<b>${MAPS[MAP].name}</b></div><div>Sheet<b>14 / 14</b></div><div>Finished${pct()}</div></div>${txt}${tip}` },
    finish: { dx: 0.215, on: ['c', 'b', 'a'], css: `
#nrLoad{background:#cdcdc8}
#nrLoad .f-a{animation:nIn .7s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .1s)}#nrLoad .f-b{animation:nIn .7s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .2s)}#nrLoad .f-c{animation:nIn .7s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .3s)}@keyframes nIn{from{transform:translateX(-26%);opacity:0}to{transform:none;opacity:1}}
#nrLoad :is(.f-a,.f-b,.f-c,.n-cur){--w:max(calc(var(--W)*99),calc(var(--H)*176))}#nrLoad .n-cur{overflow:hidden}#nrLoad .n-cur i{left:97.6%;top:0;width:100%;height:100%;border-left:3u solid #e5142e;transform:translateX(calc(var(--p)*-66%));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .n-top{left:0;right:0;top:0;height:104u;background:#0c0c0e}#nrLoad .n-low{left:0;right:0;bottom:0;height:128u;background:#0c0c0e}
#nrLoad .n-rule{left:0;right:0;bottom:128u;height:24u;background:repeating-linear-gradient(90deg,#0c0c0e 0 2u,transparent 2u 68.3u),repeating-linear-gradient(90deg,#0c0c0e 0 1.4u,transparent 1.4u 13.66u) 0 100%/100% 52% no-repeat}
#nrLoad .l-logo{left:36u;top:12u;width:176u}
#nrLoad .n-t{left:246u;top:17u;font:400 72u/1 Impact,Haettenschweiler,"Arial Narrow Bold","Segoe UI Black",sans-serif;letter-spacing:.015em;text-transform:uppercase;white-space:nowrap}#nrLoad .n-t i{position:static;display:inline;font-style:normal;color:#e5142e}
#nrLoad .n-m{left:690u;top:31u;font:600 max(9px,16u)/1.6 "Segoe UI",system-ui,sans-serif;letter-spacing:.12em;color:#9c9ca4;text-transform:uppercase;white-space:nowrap;max-width:385u;overflow:hidden;text-overflow:ellipsis}#nrLoad .n-m b{position:relative;display:block;color:#fff;font-weight:700}
#nrLoad .n-time{right:40u;top:25u;font:700 58u/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;letter-spacing:-.03em;color:#ff3b3b;font-variant-numeric:tabular-nums}
#nrLoad .n-tab{left:40u;top:124u;width:440u}#nrLoad .n-tab>div{position:relative;height:40u;margin-bottom:4u;display:flex;align-items:center;background:#0c0c0e;font:400 25u/1 Impact,Haettenschweiler,"Arial Narrow Bold","Segoe UI Black",sans-serif;letter-spacing:.03em;opacity:clamp(0,calc((var(--p) - var(--i))*40),1);transform:translateX(calc((1 - clamp(0,(var(--p) - var(--i))*40,1))*-40px));transition:opacity .12s,transform .2s}#nrLoad .n-tab>div>*{position:relative}#nrLoad .n-tab em{width:46u;height:100%;display:grid;place-items:center;background:#fff;color:#0c0c0e;font-style:normal}#nrLoad .n-tab>div:first-child em{background:#e5142e;color:#fff}#nrLoad .n-tab b{flex:1;padding-left:15u}#nrLoad .n-tab span{font:700 22u/1 Consolas,"SF Mono",Menlo,"Courier New",monospace;padding-right:15u}
#nrLoad .n-stamp{right:12W;top:20.5H;padding:7u 24u 9u;border:7u solid #e5142e;border-radius:9u;color:#e5142e;font:400 62u/1 Impact,Haettenschweiler,"Arial Narrow Bold","Segoe UI Black",sans-serif;letter-spacing:.05em;opacity:0;transform:rotate(-10deg)}#nrLoad .n-stamp.in{animation:nStamp .24s cubic-bezier(.2,1.3,.4,1) both}@keyframes nStamp{from{opacity:0;transform:rotate(-16deg) scale(2.3)}to{opacity:.92;transform:rotate(-10deg)}}
#nrLoad .l-pct{right:40u;bottom:20u;font:400 92u/1 Impact,Haettenschweiler,"Arial Narrow Bold","Segoe UI Black",sans-serif;text-shadow:none}#nrLoad .l-txt{left:40u;bottom:72u;font:400 34u/1 Impact,Haettenschweiler,"Arial Narrow Bold","Segoe UI Black",sans-serif;letter-spacing:.03em;text-shadow:none}#nrLoad .l-tip{left:40u;right:290u;bottom:26u;font-size:max(12px,16.5u);color:#c9c9d0}
#nrLoad.go .f-cam{transform:scale(1.14)}#nrLoad.go .l-flash{opacity:1;background:#fff;transition:opacity .13s}
#nrLoad.tall :is(.f-a,.f-b,.f-c,.n-cur){--w:calc(var(--W)*205);top:50%}#nrLoad.tall .n-top{height:112u}#nrLoad.tall .l-logo{left:18u;top:13u;width:108u}#nrLoad.tall .n-t{left:18u;top:66u;font-size:38u}#nrLoad.tall .n-m{display:none}#nrLoad.tall .n-time{right:16u;top:66u;font-size:35u}
#nrLoad.tall .n-tab{left:16u;top:128u;width:300u}#nrLoad.tall .n-tab>div{height:32u;font-size:19u}#nrLoad.tall .n-tab em{width:34u}#nrLoad.tall .n-tab span{font-size:16u}#nrLoad.tall .n-stamp{right:9W;top:61H;font-size:42u;border-width:5u}#nrLoad.tall .l-pct{font-size:58u;right:18u;bottom:52u}#nrLoad.tall .l-txt{left:18u;bottom:74u;font-size:21u}#nrLoad.tall .l-tip{left:18u;right:18u;bottom:14u;font-size:max(12px,12.5u)}`,
      html: () => `<div class="f-cam">${layer('finish')}${layer('finish', 'c')}${layer('finish', 'b')}${layer('finish', 'a')}<div class="f-l n-cur"><i></i></div></div><div class="n-rule f-off"></div><div class="n-low f-off"></div><div class="n-top f-off"></div>${logo.replace('l-logo', 'l-logo f-off')}<div class="n-t f-off">Photo <i>finish</i></div><div class="n-m f-off">${raceLine()}<b>${MAPS[MAP].name}</b></div><div class="n-time f-off">0:00.000</div>
<div class="n-tab f-off"><div style="--i:.05"><em>1</em><b>PALADIN</b><span>1:24.318</span></div><div style="--i:.5"><em>2</em><b>DRAGON SLAYER</b><span>+0.012</span></div><div style="--i:.93"><em>3</em><b>FROST KING</b><span>+0.031</span></div></div><div class="n-stamp f-off">OFFICIAL</div>${txt}${tip}${pct('f-off')}`,
      paint(p, root) { const t = 84.318 * p, e = root.querySelector('.n-time'); e.textContent = Math.floor(t / 60) + ':' + (t % 60).toFixed(3).padStart(6, '0'); if (p >= 0.96) root.querySelector('.n-stamp').classList.add('in'); } },
    shop: { dx: 0, on: SHOP.map(e => e[0]), css: PARTS + `
#nrLoad{background:#0a0705}
#nrLoad .w-st{width:800u;height:468u;left:44%;top:48.5%;margin:-234u 0 0 -400u}
#nrLoad .w-g{fill:#23160b;stroke:#7a4c22;stroke-width:3;overflow:visible;opacity:.85;filter:drop-shadow(0 0 0 transparent)}#nrLoad .w-g g{transform-origin:0 0}
#nrLoad .w-g1{left:120u;top:310u;width:1u;height:1u}#nrLoad .w-g2{left:329u;top:178u;width:1u;height:1u}#nrLoad .w-g3{left:478u;top:112u;width:1u;height:1u}
#nrLoad .w-g1 g{animation:lSpin 32s linear infinite}#nrLoad .w-g2 g{animation:lSpin 20s linear infinite reverse}#nrLoad .w-g3 g{animation:lSpin 14s linear infinite}
#nrLoad .w-glow{left:45.5%;top:47%;width:900u;height:620u;margin:-310u 0 0 -450u;background:radial-gradient(ellipse,rgba(255,170,70,.34),rgba(255,130,40,.1) 48%,transparent 70%);opacity:calc(.35 + var(--p)*.65);transition:opacity 1s}
#nrLoad .w-shade{inset:0;background:linear-gradient(0deg,rgba(8,5,3,.94) 5%,rgba(8,5,3,.45) 24%,transparent 40%),linear-gradient(270deg,rgba(8,5,3,.8),transparent 34%)}
#nrLoad .l-logo{left:46u;top:32u;width:184u}
#nrLoad .w-t{left:50u;bottom:88u;white-space:nowrap;font:700 74u/1.3 Rockwell,"Bookman Old Style","Roboto Slab",Georgia,serif;letter-spacing:.01em;color:transparent;background:linear-gradient(180deg,#fff1c4 10%,#e8b04a 46%,#8a5216 54%,#ffd98c 92%);-webkit-background-clip:text;background-clip:text}#nrLoad .w-m{left:54u;bottom:184u;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#d99a4a;white-space:nowrap}
#nrLoad .w-l{right:40u;top:92u;width:252u}#nrLoad .w-l>div{position:relative;display:flex;align-items:center;gap:11u;height:36u;border-bottom:1px solid rgba(217,154,74,.26);font:600 max(9px,15.5u)/1 Consolas,"SF Mono",Menlo,monospace;letter-spacing:.05em;color:#8d7459;text-transform:uppercase;transition:color .2s}#nrLoad .w-l>div>*{position:relative}#nrLoad .w-l em{width:17u;height:17u;border:2u solid #8d7459;border-radius:4u}#nrLoad .w-l span{margin-left:auto;opacity:0}
#nrLoad .w-l .in{color:#ffe2ad;transition:color .2s .4s}#nrLoad .w-l .in em{background:#ffb23a;border-color:#ffb23a;transition:background .15s .4s}#nrLoad .w-l .in em::after{content:"";position:absolute;left:4u;top:0;width:4u;height:9u;border:solid #2a1505;border-width:0 2.6u 2.6u 0;transform:rotate(42deg)}#nrLoad .w-l .in span{opacity:.75;transition:opacity .2s .4s}
#nrLoad .w-bar{left:50u;right:50u;bottom:66u;height:16u;background:repeating-linear-gradient(90deg,rgba(255,190,90,.17) 0 9u,transparent 9u 16u)}#nrLoad .w-bar i{inset:0;background:repeating-linear-gradient(90deg,#ffbf52 0 9u,transparent 9u 16u);clip-path:inset(0 calc(100% - var(--p)*100%) 0 0);transition:clip-path 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{right:48u;bottom:98u;font:700 84u/1 Rockwell,"Bookman Old Style","Roboto Slab",Georgia,serif;color:#ffd894;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:52u;bottom:190u;font:600 max(10px,14u)/1 Consolas,"SF Mono",Menlo,monospace;letter-spacing:.08em;color:#d99a4a;text-shadow:none}#nrLoad .l-tip{left:50u;right:50u;bottom:24u;font-size:max(12px,16u);color:#cbb596}
#nrLoad.go .f-cam{transform:scale(1.06)}#nrLoad.go .w-st{transition:transform .5s cubic-bezier(.6,0,.85,.35);transform:translateX(105W) rotate(-3deg)}#nrLoad.go .l-flash{opacity:1;background:#ffe9c2;transition:opacity .2s .34s}
#nrLoad.tall .w-st{width:402u;height:235u;left:50%;top:37%;margin:-118u 0 0 -201u}#nrLoad.tall .w-p{--k:.36}#nrLoad.tall .w-glow{left:50%;top:36%;width:560u;height:420u;margin:-210u 0 0 -280u}#nrLoad.tall .l-logo{left:20u;top:20u;width:126u}#nrLoad.tall .w-m{left:22u;bottom:auto;top:12.4H;font-size:max(9px,10u);letter-spacing:.14em}#nrLoad.tall .w-t{left:22u;bottom:auto;top:14.6H;font-size:43u}
#nrLoad.tall .w-l{left:22u;right:22u;top:58H;width:auto;display:grid;grid-template-columns:1fr 1fr;gap:0 18u}#nrLoad.tall .w-l>div{height:25u;font-size:max(9px,10.5u);gap:8u}#nrLoad.tall .w-l em{width:12u;height:12u}#nrLoad.tall .w-l .in em::after{left:2.4u;top:-.6u;width:3u;height:6u}#nrLoad.tall .w-l span{display:none}
#nrLoad.tall .w-bar{left:22u;right:22u;bottom:78u;height:12u}#nrLoad.tall .l-pct{right:20u;bottom:98u;font-size:50u}#nrLoad.tall .l-txt{right:auto;left:22u;bottom:102u}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:20u;font-size:max(12px,13u)}`,
      html: () => { const gear = (n, r) => { let d = ''; for (let i = 0; i < n; i++) for (const [q, k] of [[0, r - 7], [.18, r + 7], [.42, r + 7], [.6, r - 7]]) { const a = (i + q) / n * 6.2832; d += (d ? 'L' : 'M') + (Math.cos(a) * k).toFixed(1) + ' ' + (Math.sin(a) * k).toFixed(1); } d += 'z'; const h = (a, b) => `M${a} 0a${a} ${a} 0 1 0 ${-2 * a} 0a${a} ${a} 0 1 0 ${2 * a} 0`; let o = h(r * .2); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832, x = Math.cos(a) * r * .56, y = Math.sin(a) * r * .56, q = r * .2; o += `M${(x + q).toFixed(1)} ${y.toFixed(1)}a${q} ${q} 0 1 0 ${-2 * q} 0a${q} ${q} 0 1 0 ${2 * q} 0`; } return `<g><path fill-rule="evenodd" d="${d}${o}"/></g>`; };
        const NAMES = [['Engine', .05, 95], ['Swingarm', .17, 110], ['Rear wheel', .24, 128], ['Shock', .31, 44], ['Exhaust', .38, 22], ['Fork', .45, 35], ['Front wheel', .52, 65], ['Fender', .59, 9], ['Tank', .66, 18], ['Seat', .73, 12], ['Tail', .80, 14], ['Panels', .88, 8], ['Headlight', .95, 11]];
        return `<div class="f-cam">${layer('shop')}${[[32, 144, 1], [20, 90, 2], [14, 63, 3]].map(([n, r, k]) => `<svg class="w-g w-g${k}" viewBox="0 0 1 1">${gear(n, r)}</svg>`).join('')}<div class="w-glow"></div><div class="w-st">${partsHtml('shop', SHOP)}</div><div class="w-shade"></div></div>${logo}<div class="w-m f-off">${raceLine()}</div><div class="w-t f-off">Piece by piece</div><div class="w-l f-off">${NAMES.map(([n, a, t]) => `<div data-a="${a}"><em></em><b>${n}</b><span>${t} Nm</span></div>`).join('')}</div><div class="w-bar f-off"><i></i></div>${txt}${tip}${pct('f-off')}`; }, paint: partsIn },
    speed: { dx: -0.02, on: SPEED.map(e => e[0]), css: PARTS + `
#nrLoad{background:#050a1c}
#nrLoad .f-bg{transform-origin:17% 44%;animation:fZoom .9s linear infinite alternate}@keyframes fZoom{from{transform:scale(1.02)}to{transform:scale(1.05)}}
#nrLoad .f-ln{left:16%;top:43%;color:#bfe2ff;opacity:.34}
#nrLoad .w-st{height:640u;width:579u;left:59%;top:47.5%;margin:-320u 0 0 -289u}#nrLoad .v-sh{inset:0;animation:fShake .13s linear infinite}
#nrLoad .v-pol{inset:0;mix-blend-mode:screen;animation:vA .62s steps(1) infinite}#nrLoad .v-p1{background:radial-gradient(ellipse 46% 80% at 100% 30%,rgba(40,110,255,.55),transparent 70%)}#nrLoad .v-p2{background:radial-gradient(ellipse 46% 80% at 0 36%,rgba(255,30,50,.45),transparent 70%);animation-delay:-.31s}@keyframes vA{0%{opacity:1}22%{opacity:.25}30%{opacity:.9}46%,100%{opacity:.08}}
#nrLoad .v-shade{inset:0;background:linear-gradient(0deg,rgba(4,8,24,.94) 4%,rgba(4,8,24,.4) 28%,transparent 46%),linear-gradient(90deg,rgba(4,8,24,.7),transparent 46%)}
#nrLoad .l-logo{left:46u;top:52u;width:184u}
#nrLoad .v-seg{left:46u;right:46u;top:22u;height:12u;display:flex;gap:7u}#nrLoad .v-seg i{position:relative;flex:1;height:100%;transform:skewX(-24deg);background:rgba(190,225,255,.16)}#nrLoad .v-seg i.in{background:#48b4ff;box-shadow:0 0 16u #2f8cff;transition:background .1s .4s,box-shadow .1s .4s}#nrLoad .v-seg i:nth-child(n+11).in{background:#ff4050;box-shadow:0 0 16u #ff2438}
#nrLoad .v-t{left:46u;top:26H;text-transform:uppercase;white-space:nowrap;font:italic 900 92u/.94 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.035em}#nrLoad .v-t>*{position:relative;display:block}#nrLoad .v-t small{font:700 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;color:#7cc6ff;margin:0 0 16u 5u}#nrLoad .v-t b{font-weight:900;animation:vIn .6s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .15s)}#nrLoad .v-t b+b{color:#48b4ff;animation-delay:calc(var(--t) + .3s)}@keyframes vIn{from{transform:translateX(-60px) skewX(-18deg);opacity:0}}
#nrLoad .v-now{left:50u;bottom:214u;font:800 max(11px,23u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}#nrLoad .v-now::before{content:"+ ";color:#48b4ff}
#nrLoad .v-km{left:44u;bottom:84u;white-space:nowrap;font:italic 900 122u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.05em;font-variant-numeric:tabular-nums}#nrLoad .v-km>*{position:relative;font-weight:inherit}#nrLoad .v-km small{font-size:.24em;letter-spacing:.02em;margin-left:.35em;color:#7cc6ff}
#nrLoad .l-pct{right:46u;bottom:76u;font:italic 900 62u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.04em;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:48u;bottom:146u;font:700 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#a9cdf2;text-shadow:none}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#b6c9e6}
#nrLoad.go .f-cam{transform:scale(1.18)}#nrLoad.go .w-st{transition:transform .5s cubic-bezier(.6,0,.85,.35),opacity .16s .36s;transform:translate(26%,22%) scale(3.1);opacity:0}#nrLoad.go .l-flash{opacity:1;background:#e6f3ff;transition:opacity .18s .34s}
#nrLoad.tall .w-st{height:474u;width:429u;left:50%;top:53%;margin:-237u 0 0 -214u}#nrLoad.tall .l-logo{left:20u;top:34u;width:126u}#nrLoad.tall .v-seg{left:20u;right:20u;top:14u;height:8u;gap:4u}#nrLoad.tall .v-t{left:22u;top:12.5H;font-size:50u}#nrLoad.tall .v-t small{font-size:max(9px,10u);letter-spacing:.12em;margin-bottom:8u}#nrLoad.tall .v-now{left:22u;bottom:150u;font-size:15u}#nrLoad.tall .v-km{left:20u;bottom:74u;font-size:70u}#nrLoad.tall .l-pct{right:20u;bottom:78u;font-size:40u}#nrLoad.tall .l-txt{right:22u;bottom:126u;font-size:max(9px,10u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:20u;font-size:max(12px,13u)}`,
      html: () => `<div class="f-cam">${layer('speed')}<div class="v-pol v-p1"></div><div class="v-pol v-p2"></div>${burst(30, 210, 'f-ln')}<div class="v-shade"></div><div class="w-st"><div class="v-sh">${partsHtml('speed', SPEED)}</div></div></div>${logo}<div class="v-seg f-off">${[.05, .16, .22, .29, .35, .42, .49, .56, .62, .68, .74, .80, .86, .94].map(a => `<i data-a="${a}"></i>`).join('')}</div><div class="v-t f-off"><small>${raceLine()}</small><b>Built at</b><b>full speed</b></div><div class="v-now f-off">Engine</div><div class="v-km f-off"><b>0</b><small>KM/H</small></div>${txt}${tip}${pct('f-off')}`,
      paint(p, root) { partsIn(p, root); root.querySelector('.v-km b').textContent = Math.round(312 * p); const L = [['Engine', .05], ['Swingarm', .16], ['Rear wheel', .22], ['Shock', .29], ['Exhaust', .35], ['Fork', .42], ['Front wheel', .49], ['Fender', .56], ['Tank', .62], ['Seat', .68], ['Tail', .74], ['Panels', .80], ['Light bar', .86], ['Rider', .94]].filter(e => p >= e[1]); root.querySelector('.v-now').textContent = L.length ? L[L.length - 1][0] : 'Engine'; } },
    lights: { dx: 0, on: ['l1', 'l2', 'l3', 'l4', 'l5'], css: `
#nrLoad{background:#03050e}
#nrLoad :is(.g-lev,.g-tr,.g-sh,.g-pu,.g-hot){inset:0}#nrLoad .g-tr{--aw:max(calc(var(--W)*108),calc(var(--H)*192));transition:transform .7s cubic-bezier(.2,.8,.2,1);transform:translateX(calc(var(--aw)*var(--gx,0)))}
#nrLoad .g-sh{animation:gHand 6.5s ease-in-out infinite alternate}@keyframes gHand{0%{transform:scale(1.03) translate(-.6%,.4%) rotate(-.3deg)}50%{transform:scale(1.045) translate(.4%,-.35%) rotate(.22deg)}100%{transform:scale(1.03) translate(.1%,.5%) rotate(-.12deg)}}
#nrLoad .g-pu.a{animation:gPa .5s cubic-bezier(.15,.75,.3,1)}#nrLoad .g-pu.b{animation:gPb .5s cubic-bezier(.15,.75,.3,1)}@keyframes gPa{0%{transform:scale(1.05) rotate(.45deg)}100%{transform:none}}@keyframes gPb{0%{transform:scale(1.05) rotate(-.45deg)}100%{transform:none}}
#nrLoad .g-hot.in{animation:fShake .12s linear infinite}
#nrLoad .g-l{opacity:0;transition:opacity .05s linear}#nrLoad .g-l.in{opacity:1}#nrLoad .g-l>img{width:100%;height:100%}#nrLoad .g-l.in>img{animation:gHum 2.1s ease-in-out infinite}@keyframes gHum{0%,100%{opacity:1}46%{opacity:.93}50%{opacity:.99}54%{opacity:.9}}
#nrLoad .g-f{width:34%;height:60%;margin:-16.9% 0 0 -17%;opacity:0;background:radial-gradient(closest-side,rgba(255,240,230,.95),rgba(255,70,50,.6) 22%,rgba(255,20,30,.2) 55%,transparent)}#nrLoad .g-f.in{animation:gF .62s cubic-bezier(.1,.7,.3,1) both}@keyframes gF{0%{opacity:0;transform:scale(.35)}14%{opacity:1}100%{opacity:0;transform:scale(1.75)}}
#nrLoad .g-s{width:110%;height:1.1%;margin:-.31% 0 0 -55%;opacity:0;background:linear-gradient(90deg,transparent,rgba(255,90,70,.75) 35%,#ffe9e0 50%,rgba(255,90,70,.75) 65%,transparent)}#nrLoad .g-s.in{animation:gS .7s ease-out both}@keyframes gS{0%{opacity:0;transform:scaleX(.1)}16%{opacity:.95}100%{opacity:0;transform:scaleX(1.25)}}
#nrLoad .g-sn{left:-40%;right:-10%;top:-640px;bottom:-10%;opacity:.5;animation:gFall 7s linear infinite}#nrLoad .g-sn.n{opacity:.8;animation-duration:2.3s;transform-origin:0 0}#nrLoad .g-zo{inset:0;transform:scale(2.3);transform-origin:50% 40%}@keyframes gFall{to{transform:translate(320px,640px)}}
#nrLoad .g-red{inset:0;background:radial-gradient(ellipse 70% 70% at 32% 40%,rgba(255,24,34,.34),transparent 75%),linear-gradient(0deg,rgba(150,6,18,.4),transparent 42%);opacity:calc(var(--gk,0)*.2);transition:opacity .12s}
#nrLoad .g-low{inset:0;background:linear-gradient(0deg,rgba(3,5,14,.9) 6%,rgba(3,5,14,.25) 34%,transparent 52%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .g-t{left:46u;bottom:82u;white-space:nowrap;text-transform:uppercase;font:italic 900 112u/.86 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.045em}#nrLoad .g-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .g-t small{font:700 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;color:#ff9a8f;margin:0 0 18u 6u}#nrLoad .g-t b{animation:gT .6s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .1s)}#nrLoad .g-t b+b{animation-delay:calc(var(--t) + .24s)}@keyframes gT{from{transform:translateX(-70px) skewX(-16deg);opacity:0}}
#nrLoad .g-go{left:0;right:0;top:50%;margin-top:-190u;text-align:center;font:italic 900 380u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.06em;opacity:0}
#nrLoad .l-pct{right:48u;bottom:74u;font:italic 900 82u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.05em;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:50u;bottom:166u;font:700 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#e9c9c6;text-shadow:none}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#d5cfdd}
#nrLoad.go :is(.g-l,.g-f,.g-s,.g-red){opacity:0;transition:none;animation:none}#nrLoad.go .g-go{animation:gGo .56s cubic-bezier(.2,.9,.3,1) both}@keyframes gGo{0%{opacity:0;transform:scale(.55)}12%{opacity:1}55%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}
#nrLoad.go .f-cam{transition:transform .5s cubic-bezier(.7,0,.9,.5);transform:translateY(-46%) scale(2)}#nrLoad.go .l-flash{opacity:1;background:#f2fff0;transition:opacity .16s .38s}
#nrLoad.tall .g-tr{--aw:calc(var(--H)*192)}#nrLoad.tall .g-lev{transform-origin:50% 0;transform:scale(.68)}#nrLoad.tall .g-low{background:linear-gradient(0deg,#03050e 26%,rgba(3,5,14,.5) 42%,transparent 56%)}
#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .g-t{left:22u;bottom:150u;font-size:66u}#nrLoad.tall .g-t small{font-size:max(9px,10u);letter-spacing:.12em;margin:0 0 10u 3u}#nrLoad.tall .g-go{font-size:190u;margin-top:-95u}#nrLoad.tall .l-pct{right:20u;bottom:64u;font-size:52u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:78u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:20u;font-size:max(12px,13u)}`,
      html: () => `<div class="f-cam"><div class="g-lev"><div class="g-tr"><div class="g-sh"><div class="g-pu"><div class="g-hot"><div class="f-l f-bg">${img(A + 'film-lights.webp' + V)}${LAMPS.map(([l, t, w, h], i) => `<div class="g-l" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%">${img(A + `film-lights-l${i + 1}.webp` + V)}</div>`).join('')}${low ? '' : LAMPS.map(q => [[q[4], q[5]], [q[6], q[7]]].map(([x, y]) => `<div class="g-f" style="left:${x}%;top:${y}%"></div>`).join('') + `<div class="g-s" style="left:${q[4]}%;top:${q[5]}%"></div>`).join('')}</div></div></div></div></div></div>
<div class="g-sn" style="background-image:${falling('snow', 15, 5)}"></div>${low ? '' : `<div class="g-zo"><div class="g-sn n" style="background-image:${falling('snow', 7, 31)}"></div></div>`}<div class="g-red"></div><div class="g-low"></div></div>
${logo}<div class="g-t f-off"><small>${raceLine()}</small><b>Wait</b><b>for it</b></div><div class="g-go">GO!</div>${txt}${tip}${pct('f-off')}`,
      // one more lamp at every fifth of the way: it hits the camera, and the camera goes to it
      paint(p, root) {
        const k = [.08, .28, .48, .68, .88].filter(a => p >= a).length; if (+root.dataset.k === k) return; const was = +root.dataset.k || 0; root.dataset.k = k; root.style.setProperty('--gk', k); if (!k) return;
        root.querySelectorAll('.g-l').forEach((e, i) => e.classList.toggle('in', i < k)); root.querySelectorAll('.g-f').forEach((e, i) => e.classList.toggle('in', i >> 1 >= was && i >> 1 < k)); root.querySelectorAll('.g-s').forEach((e, i) => e.classList.toggle('in', i >= was && i < k));
        root.style.setProperty('--gx', root.classList.contains('tall') ? ((50 - LAMPS[k - 1][4]) / 100 * .66 - .01).toFixed(3) : ((3 - k) * .012).toFixed(3)); root.querySelector('.g-pu').className = 'g-pu ' + (k % 2 ? 'a' : 'b'); root.querySelector('.g-hot').classList.toggle('in', k > 3);
      } },
    engine: { dx: -0.04, on: [], film: true, css: `
#nrLoad{background:#07080c}
#nrLoad :is(.e-zm,.e-v1,.e-v2,.e-lev){inset:0}#nrLoad .e-zm{transform-origin:38% 42%;transform:scale(calc(1 + var(--p)*.13));transition:transform 1.6s cubic-bezier(.14,.7,.2,1)}
#nrLoad .e-v1.in{animation:fShake .12s linear infinite}#nrLoad .e-v2.in{animation:eSh .17s linear infinite}@keyframes eSh{0%{transform:translate(-.1%,.12%)}25%{transform:translate(.12%,-.08%) rotate(.05deg)}50%{transform:translate(.06%,.1%)}75%{transform:translate(-.12%,-.1%) rotate(-.05deg)}100%{transform:translate(-.1%,.12%)}}
#nrLoad .f-v{width:100%;height:100%;object-fit:cover;opacity:0}#nrLoad .f-v.ok{opacity:1;transition:opacity .2s}#nrLoad video{position:absolute;display:block;left:0;top:0}
#nrLoad .e-gl{left:0;top:0;width:76%;height:100%;background:radial-gradient(ellipse 50% 46% at 46% 42%,rgba(255,120,30,.5),transparent 72%);opacity:calc(.12 + var(--p)*.5);transition:opacity .6s}#nrLoad .e-gl>i{inset:0;background:inherit;animation:ePu .31s steps(3) infinite alternate}@keyframes ePu{from{opacity:.1}to{opacity:.95}}
#nrLoad .e-em{left:-10%;right:-10%;top:0;bottom:-640px;animation:eUp 4.6s linear infinite;opacity:calc(.25 + var(--p)*.75)}#nrLoad .e-em.n{animation-duration:2.5s}@keyframes eUp{to{transform:translate(60px,-640px)}}
#nrLoad .e-sh{inset:0;background:linear-gradient(270deg,rgba(7,8,12,.94) 12%,rgba(7,8,12,.5) 32%,transparent 50%),linear-gradient(0deg,rgba(7,8,12,.85) 3%,transparent 26%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .e-t{right:50u;top:44u;text-align:right;text-transform:uppercase;white-space:nowrap;font:300 66u/.98 Bahnschrift,"DIN Alternate","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:.005em}#nrLoad .e-t>*{position:relative;display:block}#nrLoad .e-t b{font-weight:700;color:#ff3a3f}#nrLoad .e-t small{font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.18em;color:#ffb89a;margin-top:16u}
#nrLoad .e-o{right:50u;top:236u;display:flex;gap:11u}#nrLoad .e-o i{position:relative;width:42u;height:42u;border-radius:50%;border:2u solid #5a6070;color:#aab0c0;font:700 19u/38u Bahnschrift,"Segoe UI",Arial,sans-serif;text-align:center}#nrLoad .e-o i.in{background:#ff7a1e;border-color:#ffd9a0;color:#fff;box-shadow:0 0 26u #ff7a1e}
#nrLoad .e-n{right:48u;bottom:112u;text-align:right;white-space:nowrap;font:700 138u/.9 Bahnschrift,"DIN Alternate","Segoe UI",Arial,sans-serif;letter-spacing:-.035em;font-variant-numeric:tabular-nums}#nrLoad .e-n>*{position:relative;font-weight:inherit}#nrLoad .e-n small{font-size:.17em;letter-spacing:.16em;color:#ffb62e;margin-left:.6em}#nrLoad .e-n.in b{color:#ff4a3a;animation:eLim .09s steps(2) infinite}@keyframes eLim{50%{opacity:.72}}
#nrLoad .e-b{right:50u;bottom:86u;width:430u;height:9u;border-radius:5u;background:linear-gradient(90deg,rgba(255,255,255,.17) 82%,rgba(255,60,60,.5) 82%);overflow:hidden}#nrLoad .e-b i{inset:0;overflow:hidden;transition:transform .9s cubic-bezier(.14,.7,.2,1);transform:translateX(calc(-100% + var(--p)*100%))}#nrLoad .e-b i i{background:linear-gradient(90deg,#ffb62e 82%,#ff3a3f 82%);transform:translateX(calc(100% - var(--p)*100%))}
#nrLoad .l-pct{right:50u;bottom:28u;font:700 30u/1 Bahnschrift,"Segoe UI",Arial,sans-serif;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-pct small{font-size:.7em}#nrLoad .l-txt{right:130u;bottom:33u;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#c8ccd8;text-shadow:none}#nrLoad .l-tip{left:50u;right:38W;bottom:28u;font-size:max(12px,16u);color:#c9cdda}
#nrLoad .e-x{left:37%;top:36%;width:60u;height:60u;margin:-30u 0 0 -30u;border-radius:50%;opacity:0;background:radial-gradient(closest-side,#fff,#ffe29a 30%,#ff8a1e 62%,rgba(255,60,0,0))}#nrLoad.go .e-x{animation:eX .5s cubic-bezier(.5,0,.9,.6) both}@keyframes eX{0%{opacity:0;transform:scale(1)}18%{opacity:1}100%{opacity:1;transform:scale(72)}}
#nrLoad.go .f-cam{transform:scale(1.7);transform-origin:37% 36%}#nrLoad.go .l-flash{opacity:1;background:#fff3dc;transition:opacity .14s .4s}
#nrLoad .e-lev{transform:translateX(-3.5%)}#nrLoad.tall .e-lev{transform-origin:50% 0;transform:translate(6%,1.5%) scale(.66)}#nrLoad.tall .e-sh{background:linear-gradient(0deg,#07080c 20%,rgba(7,8,12,.5) 34%,transparent 46%)}#nrLoad.tall .e-gl{width:100%}
#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .e-t{left:22u;right:auto;top:auto;bottom:214u;text-align:left;font-size:42u}#nrLoad.tall .e-t small{font-size:max(9px,10u);letter-spacing:.1em;margin-top:9u}#nrLoad.tall .e-o{right:20u;top:auto;bottom:232u;gap:6u}#nrLoad.tall .e-o i{width:27u;height:27u;font-size:12u;line-height:23u}#nrLoad.tall .e-n{left:20u;right:auto;bottom:112u;text-align:left;font-size:88u}#nrLoad.tall .e-b{left:22u;right:22u;width:auto;bottom:92u;height:7u}#nrLoad.tall .l-pct{right:20u;bottom:58u;font-size:24u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:62u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:16u;font-size:max(12px,13u)}#nrLoad.tall :is(.e-x){top:31%}`,
      html: () => `<div class="f-cam"><div class="e-lev"><div class="e-v1"><div class="e-v2"><div class="e-zm">${movie('engine')}</div></div></div></div><div class="e-gl"><i></i></div><div class="e-sh"></div>${low ? '' : `<div class="e-em" style="background-image:${embers(26, 5)}"></div><div class="e-em n" style="background-image:${embers(12, 77)}"></div>`}</div>
${logo}<div class="e-t f-off"><span>Under</span><b>pressure</b><small>${raceLine()}</small></div><div class="e-o f-off">${[1, 3, 4, 2].map(n => `<i>${n}</i>`).join('')}</div><div class="e-n f-off"><b>900</b><small>RPM</small></div><div class="e-b f-off"><i><i></i></i></div>${txt}${tip}${pct('f-off')}<div class="e-x"></div>`,
      up(root) { this.now = null; roll(root, 'engine'); },
      paint(p, root) { root.querySelector('.e-v1').classList.toggle('in', p > .3); root.querySelector('.e-v2').classList.toggle('in', p > .66); },
      // the more is loaded, the faster it turns. The four numbers light up in the order in which the cylinders fire
      tick(root, p, now) {
        const S = this.now || (this.now = { r: 900 }), want = 900 + 10900 * Math.pow(p, .8); S.r += (want - S.r) * .045; if (p >= 1) S.r = Math.max(S.r, 11600); const n = S.r + Math.sin(now * .031) * S.r * .008, v = root.querySelector('.f-v'), b = root.querySelector('.e-n b'), t = (Math.round(n / 20) * 20).toLocaleString('en-US'); if (b.textContent !== t) b.textContent = t;
        root.querySelector('.e-n').classList.toggle('in', n > 9840); if (v) { v.playbackRate = Math.min(3.2, .5 + S.r / 4200); S.ph = v.currentTime % 1; } else S.ph = ((S.ph || 0) + S.r / 540000) % 1; const k = Math.floor(S.ph * 4) % 4; if (k !== S.k) { S.k = k; root.querySelectorAll('.e-o i').forEach((e, i) => e.classList.toggle('in', i === k)); }
      } },
    gate: { dx: 0, on: ['door', 'rays', 'dark', 'lit'], css: `
#nrLoad{background:#07050b}
#nrLoad :is(.h-lev,.h-in,.h-v,.h-fr,.h-b){inset:0}#nrLoad .h-in{transform-origin:50% 58%;transform:scale(calc(1 + var(--p)*.16));transition:transform 1.8s cubic-bezier(.3,.3,.3,1)}#nrLoad .h-b{transform-origin:50% 61%}#nrLoad .h-v.in{animation:fShake .1s linear infinite}
#nrLoad .h-id{inset:0;animation:hId 5.5s ease-in-out infinite alternate}@keyframes hId{from{transform:translate(-.3%,.15%)}to{transform:translate(.3%,-.2%) scale(1.01)}}
#nrLoad .h-d{left:25.31%;top:12.59%;width:49.38%;height:60.37%;transform:translateY(calc(var(--hp,0)*-90%));transition:transform 1s cubic-bezier(.35,.1,.3,1)}#nrLoad .h-d>img{width:100%;height:100%}
#nrLoad .h-sp{left:28%;top:8%;width:44%;height:74%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 45%,#fff) 0,color-mix(in srgb,var(--c) 70%,#fff) 16%,transparent 74%);opacity:.5;animation:hJit .14s linear infinite}@keyframes hJit{0%{transform:translate(0,0)}50%{transform:translate(.4%,-.5%)}100%{transform:translate(-.3%,.3%)}}
#nrLoad .f-lit{opacity:calc(var(--hp,0)*1.25);transition:opacity 1s}#nrLoad .f-rays{opacity:calc(var(--hp,0)*1.1);transition:opacity 1s;transform-origin:50% 58%}#nrLoad .f-rays>img{transform-origin:50% 60%;animation:hRay 3.4s ease-in-out infinite alternate}@keyframes hRay{from{transform:scale(1) rotate(-.7deg);opacity:.75}to{transform:scale(1.09) rotate(.7deg);opacity:1}}
#nrLoad .h-be{width:26%;height:46%;margin:-12.94% 0 0 -13%;transform-origin:50% 50%}#nrLoad .h-be>i{inset:0;border-radius:50%;background:radial-gradient(closest-side,rgba(255,216,150,.95),rgba(255,138,30,.5) 16%,rgba(255,110,10,.16) 46%,transparent 72%);animation:hBe .82s ease-in-out infinite}#nrLoad .h-be+.h-be>i{animation-delay:-.41s}@keyframes hBe{0%,100%{opacity:.12;transform:scale(.7)}50%{opacity:1;transform:scale(1.08)}}
#nrLoad .h-r{border-radius:50%;background:radial-gradient(closest-side,#fff,color-mix(in srgb,var(--c) 75%,#fff) 34%,color-mix(in srgb,var(--c) 60%,transparent) 55%,transparent);opacity:.12;animation:hRun 1.05s linear infinite}@keyframes hRun{0%{opacity:.1}12%{opacity:1}55%,100%{opacity:.1}}
#nrLoad .h-pe{left:-40%;right:-20%;top:-640px;bottom:-10%;opacity:calc(var(--hp,0)*1.1 - .1);transition:opacity 1s;animation:gFall 6.5s linear infinite}@keyframes gFall{to{transform:translate(320px,640px)}}
#nrLoad .h-low{inset:0;background:linear-gradient(0deg,rgba(7,5,11,.92) 4%,rgba(7,5,11,.45) 20%,transparent 36%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .h-t{left:0;right:0;bottom:122u;text-align:center;text-transform:uppercase;white-space:nowrap}#nrLoad .h-t>*{position:relative;display:block}#nrLoad .h-r1{left:0;right:0;top:44u;text-align:center;text-transform:uppercase;font:600 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.3em;text-indent:.3em;color:#ffd3e4;text-shadow:0 1u 8u #07050b}#nrLoad .h-t b{font:200 74u/1.1 "Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:.34em;margin-right:-.34em;text-shadow:0 2u 26u rgba(20,4,20,.9);animation:hT 1.6s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .15s)}@keyframes hT{from{opacity:0;transform:scale(1.16)}}
#nrLoad .h-bar{left:50%;bottom:98u;width:720u;margin-left:-360u;height:3u;background:rgba(255,255,255,.2);overflow:hidden}#nrLoad .h-bar i{inset:0;background:linear-gradient(90deg,rgba(255,184,216,.3),#ffb8d8 70%,#fff);transform:translateX(calc(-100% + var(--p)*100%));transition:transform 1.2s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{right:48u;bottom:28u;font:700 40u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{left:0;right:0;bottom:66u;text-align:center;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;color:#e6d4e2;text-shadow:none}#nrLoad .l-tip{left:50u;right:190u;bottom:28u;font-size:max(12px,16u);color:#d8cfdf}
#nrLoad.go .f-cam{transition:none;transform:none}#nrLoad.go .h-fr{transition:transform .5s cubic-bezier(.6,0,.9,.45);transform-origin:50% 62%;transform:scale(4.4)}#nrLoad.go .h-b{transition:transform .5s cubic-bezier(.6,0,.9,.45);transform:scale(1.6)}#nrLoad.go .h-d{transition:transform .24s ease-in;transform:translateY(-100%)}#nrLoad.go .l-flash{opacity:1;background:#fff0f8;transition:opacity .16s .36s}
#nrLoad.tall .h-lev{transform-origin:50% 0;transform:scale(.74)}#nrLoad.tall .h-low{background:linear-gradient(0deg,#07050b 21%,rgba(7,5,11,.6) 36%,transparent 50%)}
#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .h-t{bottom:150u}#nrLoad.tall .h-t b{font-size:27u}#nrLoad.tall .h-r1{top:auto;bottom:196u;font-size:max(9px,9u);letter-spacing:.12em;text-indent:0}#nrLoad.tall .h-bar{left:24u;right:24u;width:auto;margin:0;bottom:130u}#nrLoad.tall .l-txt{left:22u;right:auto;text-align:left;bottom:84u;font-size:max(9px,11u);letter-spacing:.12em}#nrLoad.tall .l-pct{right:20u;bottom:76u;font-size:36u}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:22u;font-size:max(12px,13u)}`,
      html: () => { const dots = []; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const f = 1 / (1 + i * .62), x = 50 + s * (16.5 + 45 * f), y = 73.5 + 39 * f, w = 1 + 3.4 * f; dots.push(`<div class="h-r" style="left:${(x - w / 2).toFixed(2)}%;top:${(y - w * .5).toFixed(2)}%;width:${w.toFixed(2)}%;height:${(w * .8).toFixed(2)}%;animation-delay:${(i * .11 - 1.05).toFixed(2)}s"></div>`); }
        return `<div class="f-cam"><div class="h-lev"><div class="h-in"><div class="h-id"><div class="h-b">${layer('gate')}</div><div class="h-v"><div class="h-fr"><div class="f-l"><div class="h-d">${img(A + 'film-gate-door.webp' + V)}<div class="h-sp" style="left:14%;top:6%;width:72%;height:92%"></div></div></div>${layer('gate', 'rays')}${layer('gate', 'dark')}${layer('gate', 'lit')}<div class="f-l">${dots.join('')}<div class="h-be" style="left:22.21%;top:46.47%"><i></i></div><div class="h-be" style="left:77.79%;top:46.47%"><i></i></div></div></div></div></div></div></div>${low ? '' : `<div class="h-pe" style="background-image:${falling('petals', 11, 5)}"></div>`}<div class="h-low"></div></div>
${logo}<div class="h-r1 f-off">${raceLine()}</div><div class="h-t f-off"><b>The gate opens</b></div><div class="h-bar f-off"><i></i></div>${txt}${tip}${pct('f-off')}`; },
      // the gate rises with what is loaded, and everything trembles while it moves
      paint(p, root) { const h = Math.max(0, (p - .06) / .94), was = +root.dataset.h || 0; if (h - was < .004) return; root.dataset.h = h; root.style.setProperty('--hp', h.toFixed(3)); const v = root.querySelector('.h-v'); v.classList.add('in'); clearTimeout(this.still); this.still = setTimeout(() => v.classList.remove('in'), 800); } },
    tunnel: { dx: 0, on: [], film: true, css: `
#nrLoad{background:#0a0604}
#nrLoad :is(.t-v1,.t-v2,.t-zm,.t-lev){inset:0}#nrLoad .t-zm{transform-origin:50% 50%;transform:scale(calc(1.02 + var(--p)*.2));transition:transform 1.8s cubic-bezier(.14,.7,.2,1)}
#nrLoad .t-v1{animation:fShake .13s linear infinite}#nrLoad .t-v2.in{animation:tSh .16s linear infinite}@keyframes tSh{0%{transform:translate(-.12%,.14%)}25%{transform:translate(.14%,-.1%) rotate(.06deg)}50%{transform:translate(.07%,.12%)}75%{transform:translate(-.14%,-.12%) rotate(-.06deg)}100%{transform:translate(-.12%,.14%)}}
#nrLoad .f-v{width:100%;height:100%;object-fit:cover;opacity:0}#nrLoad .f-v.ok{opacity:1;transition:opacity .12s}#nrLoad video{position:absolute;display:block;left:0;top:0}
#nrLoad .t-lo>.f-bg{animation:tLo .9s linear infinite;transform-origin:50% 51%}#nrLoad .t-lo>.f-bg+.f-bg{animation-delay:-.45s}@keyframes tLo{0%{transform:scale(1);opacity:0}30%,70%{opacity:1}100%{transform:scale(1.9);opacity:0}}
#nrLoad .f-ln{left:50%;top:50%;color:#ffe2bd;opacity:calc(var(--p)*.3)}
#nrLoad .t-sh{inset:0;background:radial-gradient(ellipse 75% 75% at 50% 46%,transparent 52%,rgba(6,3,2,.72)),linear-gradient(0deg,rgba(6,3,2,.9) 3%,transparent 32%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .t-k{left:42u;bottom:80u;white-space:nowrap;font:italic 900 168u/.9 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.055em;font-variant-numeric:tabular-nums;text-shadow:0 3u 26u rgba(6,3,2,.8)}#nrLoad .t-k>*{position:relative;font-weight:inherit}#nrLoad .t-k small{font-size:.25em;letter-spacing:0;color:#ffc46b;margin-left:.3em}
#nrLoad .l-txt{left:50u;bottom:248u;font:700 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;color:#ffe6c8;text-shadow:0 1u 8u #0a0604}
#nrLoad .t-t{right:48u;bottom:104u;text-align:right;text-transform:uppercase;white-space:nowrap;font:italic 900 72u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.035em;text-shadow:0 3u 22u rgba(6,3,2,.9)}#nrLoad .t-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .t-t small{font:700 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.16em;color:#ffc46b;margin-bottom:14u}#nrLoad .t-t b{animation:tT .55s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .15s)}@keyframes tT{from{transform:translateX(90px) skewX(-18deg);opacity:0}}
#nrLoad .t-b{right:52u;bottom:80u;width:380u;height:10u;transform:skewX(-24deg);background:rgba(255,255,255,.2);overflow:hidden}#nrLoad .t-b i{inset:0;background:linear-gradient(90deg,#ff7a1e,#ffc46b 70%,#fff);transform:translateX(calc(-100% + var(--p)*100%));transition:transform .9s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{right:50u;bottom:28u;font:italic 900 34u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-tip{left:50u;right:180u;bottom:28u;font-size:max(12px,16u);color:#e2d4c8}
#nrLoad .t-x{left:50%;top:50%;width:80u;height:60u;margin:-30u 0 0 -40u;border-radius:50%;opacity:0;background:radial-gradient(closest-side,#fff 40%,#fff6e6 62%,rgba(255,236,206,0))}#nrLoad.go .t-x{animation:tX .5s cubic-bezier(.55,0,.9,.5) both}@keyframes tX{0%{opacity:0;transform:scale(.4)}20%{opacity:1}100%{opacity:1;transform:scale(54)}}
#nrLoad.go .f-cam{transform:scale(1.9)}#nrLoad.go .l-flash{opacity:1;background:#fff;transition:opacity .12s .42s}
#nrLoad.tall .t-lev{transform-origin:50% 0;transform:translateY(3H) scale(.8)}#nrLoad.tall .t-sh{background:linear-gradient(0deg,#0a0604 12%,rgba(10,6,4,.5) 30%,transparent 46%),linear-gradient(180deg,#0a0604,transparent 16%)}
#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .t-k{left:18u;bottom:106u;font-size:108u}#nrLoad.tall .l-txt{left:22u;bottom:214u;font-size:max(9px,11u);letter-spacing:.14em}#nrLoad.tall .t-t{left:20u;right:auto;bottom:250u;text-align:left;font-size:48u}#nrLoad.tall .t-t small{font-size:max(9px,10u);letter-spacing:.1em;margin-bottom:9u}#nrLoad.tall .t-b{left:26u;right:26u;width:auto;bottom:84u;height:8u}#nrLoad.tall .l-pct{right:22u;bottom:212u;font-size:26u}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:22u;font-size:max(12px,13u)}`,
      html: () => `<div class="f-cam"><div class="t-lev"><div class="t-v1"><div class="t-v2"><div class="t-zm${low ? ' t-lo' : ''}">${low ? layer('tunnel') + layer('tunnel') : movie('tunnel')}</div></div></div></div>${burst(16, 420, 'f-ln')}<div class="t-sh"></div></div>
${logo}<div class="t-k f-off"><b>60</b><small>KM/H</small></div><div class="t-t f-off"><small>${raceLine()}</small><b>Flat out</b></div><div class="t-b f-off"><i></i></div>${txt}${tip}${pct('f-off')}<div class="t-x"></div>`,
      up(root) { this.v = 60; roll(root, 'tunnel'); },
      paint(p, root) { root.querySelector('.t-v2').classList.toggle('in', p > .5); },
      tick(root, p, now) { const want = 60 + 264 * Math.pow(p, .75); this.v = (this.v || 60) + (want - (this.v || 60)) * .05; const b = root.querySelector('.t-k b'), t = String(Math.round(this.v + Math.sin(now * .011) * 1.6)), v = root.querySelector('.f-v'); if (b.textContent !== t) b.textContent = t; if (v) v.playbackRate = Math.min(2.2, .35 + this.v / 190); } },
    lap: { dx: 0, on: ['a'], film: true, css: `
#nrLoad{background:#05070b}
#nrLoad .p-dr{inset:0;animation:pDr 7s ease-in-out infinite alternate}@keyframes pDr{from{transform:scale(1.02) translate(-.3%,.2%)}to{transform:scale(1.035) translate(.3%,-.3%)}}#nrLoad .p-lev{inset:0}
#nrLoad .f-v{width:100%;height:100%;object-fit:cover;opacity:0}#nrLoad .f-v.ok{opacity:1;transition:opacity .15s}#nrLoad video{position:absolute;display:block;left:0;top:0}
#nrLoad .p-sh{inset:0;background:linear-gradient(0deg,rgba(5,7,11,.92) 4%,rgba(5,7,11,.3) 24%,transparent 38%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .p-t{right:48u;top:38u;text-align:right;text-transform:uppercase;white-space:nowrap;font:700 92u/.88 Bahnschrift,"DIN Alternate","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.02em}#nrLoad .p-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .p-t b{animation:pT .6s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .1s)}#nrLoad .p-t b+b{animation-delay:calc(var(--t) + .22s)}@keyframes pT{from{transform:translateY(-40%);opacity:0}}#nrLoad .p-t small{font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.16em;color:#c9ff63;margin-top:18u}
#nrLoad .p-s{left:50u;bottom:82u;display:flex;gap:26u}#nrLoad .p-s>div{position:relative;width:150u;padding-top:13u;font:400 max(10px,15u)/1 Bahnschrift,"Segoe UI",Arial,sans-serif;letter-spacing:.12em;color:#aeb8c6}#nrLoad .p-s>div::before{content:"";position:absolute;left:0;right:0;top:0;height:4u;background:rgba(255,255,255,.22)}#nrLoad .p-s>div::after{content:"";position:absolute;left:0;right:0;top:0;height:4u;background:#b4ff1e;box-shadow:0 0 14u #8fe000;transform:scaleX(0);transform-origin:0 0}#nrLoad .p-s>div.in::after{transform:none;transition:transform .35s ease-out}
#nrLoad .p-s b{position:relative;display:block;margin-top:9u;font-size:38u;letter-spacing:0;color:#fff;font-variant-numeric:tabular-nums;opacity:.4}#nrLoad .p-s .on b,#nrLoad .p-s .in b{opacity:1}
#nrLoad .l-pct{right:48u;bottom:72u;font:700 92u/1 Bahnschrift,"DIN Alternate","Segoe UI",Arial,sans-serif;letter-spacing:-.03em;color:#b4ff1e;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:50u;bottom:172u;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#d2dae4;text-shadow:none}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#c6cfdb}
#nrLoad .p-x{left:50%;top:50%;width:100u;height:100u;margin:-50u 0 0 -50u;border-radius:50%;opacity:0;background:radial-gradient(closest-side,transparent 58%,rgba(180,255,30,.55) 78%,#efffc8 86%,rgba(180,255,30,.45) 91%,transparent)}#nrLoad.go .p-x{animation:pX .5s cubic-bezier(.4,0,.8,.6) both}@keyframes pX{0%{opacity:0;transform:scale(.3)}14%{opacity:1}70%{opacity:.8}100%{opacity:0;transform:scale(11)}}
#nrLoad.go .f-cam{transform:scale(2.1)}#nrLoad.go .l-flash{opacity:1;background:#f0ffd6;transition:opacity .16s .36s}
#nrLoad.tall .p-lev{transform-origin:50% 0;transform:translateY(8H) scale(.52)}#nrLoad.tall .p-sh{background:linear-gradient(0deg,#05070b 30%,rgba(5,7,11,.4) 44%,transparent 54%),linear-gradient(180deg,#05070b 7%,transparent 18%)}
#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .p-t{left:22u;right:auto;top:auto;bottom:226u;text-align:left;font-size:62u}#nrLoad.tall .p-t small{font-size:max(9px,10u);letter-spacing:.1em;margin-top:12u}#nrLoad.tall .p-s{left:22u;right:22u;bottom:134u;gap:10u}#nrLoad.tall .p-s>div{flex:1;width:auto;font-size:max(9px,10u);padding-top:9u}#nrLoad.tall .p-s b{font-size:24u;margin-top:6u}#nrLoad.tall .l-pct{right:20u;bottom:66u;font-size:52u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:80u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:18u;font-size:max(12px,13u)}`,
      html: () => `<div class="f-cam"><div class="p-lev"><div class="p-dr">${low ? layer('lap', 'a') : movie('lap').replace(' loop ', ' ')}</div></div><div class="p-sh"></div></div>
${logo}<div class="p-t f-off"><b>One</b><b>lap</b><small>${raceLine()}</small></div><div class="p-s f-off">${[1, 2, 3].map(n => `<div>SECTOR ${n}<b>0.000</b></div>`).join('')}</div>${txt}${tip}${pct('f-off')}<div class="p-x"></div>`,
      up(root) { this.now = null; roll(root, 'lap'); }, paint() {},
      // the film is six and a half seconds long: it runs after what is loaded, faster when it is behind, in slow motion when there is nothing new
      tick(root, p, now) {
        const S = this.now || (this.now = { t0: now, last: [0, 0, 0] }), v = root.querySelector('.f-v'), want = Math.min(6.45, p * 5.9 + (p >= 1 ? .5 : 0)); if (v && v.readyState > 1) { const d = want - v.currentTime; if (v.currentTime > 6.4) { if (!v.paused) v.pause(); } else v.playbackRate = Math.max(.08, Math.min(3.4, d * 2.2)); }
        const done = v && v.readyState > 1 ? Math.min(1, v.currentTime / 5.83) : p, k = done >= .995 ? 3 : done > .67 ? 2 : done > .34 ? 1 : 0, L = root.querySelectorAll('.p-s>div'); for (let i = 0; i < 3; i++) { L[i].classList.toggle('in', i < k); L[i].classList.toggle('on', i === k); if (i === k && k < 3) { const t = (now - S.t0) / 1000 * 5 + done * 21 - S.last.slice(0, i).reduce((a, b) => a + b, 0), s = Math.max(0, t); S.last[i] = s; const b = L[i].lastChild, q = s.toFixed(3); if (b.textContent !== q) b.textContent = q; } }
      } },
    ice: { dx: 0.055, on: ['a', 'b'], css: `
#nrLoad{background:#0a1c3c}
#nrLoad :is(.i-sh,.i-pu,.i-lev){inset:0}#nrLoad .i-sh{animation:iHa 6s ease-in-out infinite alternate}@keyframes iHa{from{transform:scale(1.02) translate(-.3%,.2%)}to{transform:scale(1.04) translate(.3%,-.25%)}}
#nrLoad .i-pu.a{animation:iPa .46s cubic-bezier(.15,.75,.3,1)}#nrLoad .i-pu.b{animation:iPb .46s cubic-bezier(.15,.75,.3,1)}@keyframes iPa{0%{transform:scale(1.06) translate(.5%,-.4%) rotate(.5deg)}30%{transform:scale(1.02) translate(-.3%,.3%) rotate(-.25deg)}100%{transform:none}}@keyframes iPb{0%{transform:scale(1.06) translate(-.5%,.4%) rotate(-.5deg)}30%{transform:scale(1.02) translate(.3%,-.3%) rotate(.25deg)}100%{transform:none}}
#nrLoad .f-bg{transform-origin:55.7% 44%;transform:scale(calc(1.16 - var(--p)*.12));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .i-pc{perspective:1100u;perspective-origin:55.7% 44%}#nrLoad .i-c{clip-path:polygon(var(--g));will-change:transform}
#nrLoad .i-c>i{inset:0;background:url("${A}film-ice-b.webp${V}"),linear-gradient(var(--d),rgba(255,255,255,var(--l)),rgba(20,70,130,var(--k))),url("${A}film-ice-a.webp${V}");background-size:var(--z),100% 100%,var(--z);background-position:var(--o),0 0,var(--q)}
#nrLoad .i-c.out{transition:transform .62s cubic-bezier(.3,.05,.8,.6) var(--w),opacity .2s linear calc(var(--w) + .4s);transform:translate3d(var(--x),var(--y),var(--zz)) rotate3d(var(--r));opacity:0}
#nrLoad .i-wh>img{left:0;top:0;width:100%;height:100%}#nrLoad .i-wh{transition:opacity .07s linear}#nrLoad .i-wh.out{opacity:0}#nrLoad .i-cr{opacity:0;transition:opacity .05s linear}#nrLoad .i-cr>img{width:100%;height:100%}#nrLoad .i-cr.in{opacity:1}#nrLoad .i-cr.c1{clip-path:circle(9% at 55.7% 44%)}#nrLoad .i-cr.c2{clip-path:circle(21% at 55.7% 44%)}
#nrLoad .i-fl{left:55.7%;top:44%;width:44%;height:78%;margin:-22% 0 0 -22%;border-radius:50%;opacity:0;background:radial-gradient(closest-side,#fff,rgba(190,236,255,.75) 18%,rgba(90,190,255,.25) 48%,transparent)}#nrLoad .i-pu.a .i-fl{animation:iFa .5s cubic-bezier(.1,.7,.3,1) both}#nrLoad .i-pu.b .i-fl{animation:iFb .5s cubic-bezier(.1,.7,.3,1) both}@keyframes iFa{0%{opacity:0;transform:scale(.3)}12%{opacity:1}100%{opacity:0;transform:scale(1.8)}}@keyframes iFb{0%{opacity:0;transform:scale(.3)}12%{opacity:1}100%{opacity:0;transform:scale(1.8)}}
#nrLoad .i-st{left:-60%;top:26%;width:60%;height:17%;opacity:.6;background:radial-gradient(closest-side,rgba(255,255,255,.95),var(--sc) 30%,transparent);transform:rotate(-7deg)}#nrLoad .i-pu.a .i-st{animation:iSa .42s linear both}#nrLoad .i-pu.b .i-st{animation:iSb .42s linear both}@keyframes iSa{to{transform:translateX(300%) rotate(-7deg)}}@keyframes iSb{to{transform:translateX(300%) rotate(-7deg)}}
#nrLoad .i-du{left:-40%;right:-10%;top:-640px;bottom:-10%;opacity:.55;animation:gFall 5s linear infinite}@keyframes gFall{to{transform:translate(320px,640px)}}
#nrLoad .i-low{inset:0;background:linear-gradient(0deg,rgba(4,20,48,.86) 4%,rgba(4,20,48,.3) 30%,transparent 48%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .i-t{left:46u;bottom:78u;white-space:nowrap;font:900 118u/.84 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.055em;text-shadow:0 3u 26u rgba(0,30,70,.65)}#nrLoad .i-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .i-t small{font:700 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#c9ecff;margin:0 0 20u 6u}#nrLoad .i-t b{animation:iT .5s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .1s)}#nrLoad .i-t b+b{animation-delay:calc(var(--t) + .22s)}@keyframes iT{from{transform:translateY(40%) scale(1.1);opacity:0}}
#nrLoad .l-pct{right:48u;bottom:72u;font:900 88u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.05em;text-shadow:0 2u 18u rgba(0,30,70,.7)}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:50u;bottom:170u;font:700 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.12em;color:#e4f5ff;text-shadow:0 1u 10u rgba(0,30,70,.9)}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#dcebfa}
#nrLoad.go .f-cam{transform:scale(1.55);transform-origin:55.7% 44%}#nrLoad.go .l-flash{opacity:1;background:#eefaff;transition:opacity .16s .36s}
#nrLoad.tall .i-low{background:linear-gradient(0deg,rgba(4,20,48,.94) 12%,rgba(4,20,48,.4) 32%,transparent 48%)}#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .i-t{left:20u;bottom:128u;font-size:78u}#nrLoad.tall .i-t small{font-size:max(9px,10u);letter-spacing:.1em;margin:0 0 12u 3u}#nrLoad.tall .l-pct{right:20u;bottom:62u;font-size:52u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:78u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:18u;font-size:max(12px,13u)}`,
      html: () => { let s = 17; const R = () => (s = s * 16807 % 2147483647) / 2147483647, f = v => +v.toFixed(2);
        return `<div class="f-cam"><div class="i-lev"><div class="i-sh"><div class="i-pu">${layer('ice')}<div class="f-l i-pc">${ICE.map(([l, t, w, h, d, a, g]) => { const e = 1 + d / 420, jx = (R() - .5) * 26, jy = (R() - .5) * 20, px = -l / w * 100, py = -t / h * 100; return `<div class="i-c" data-d="${d}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;--g:${g.split(' ').map((v, i) => v + (i % 2 ? '%,' : '% ')).join('').slice(0, -1)};--z:${f(1e4 / w)}% ${f(1e4 / h)}%;--o:${f(l / (100 - w) * 100)}% ${f(t / (100 - h) * 100)}%;--q:${f((l + jx / 10) / (100 - w) * 100)}% ${f((t + jy / 10) / (100 - h) * 100)}%;--d:${R() * 360 | 0}deg;--l:${f(R() * .26)};--k:${f(R() * .24)};--x:${Math.round(Math.cos(a) * 300 * e + (R() - .5) * 90)}%;--y:${Math.round(Math.sin(a) * 260 * e + 60 + R() * 90)}%;--zz:calc(var(--u)*${Math.round(280 + R() * 520)});--r:${f(R() - .5)},${f(R() - .5)},${f(R() * .6)},${Math.round((R() - .5) * 300)}deg;--w:${f(R() * .12 + .03)}s"><i></i></div>`; }).join('')}</div><div class="f-l i-wh">${img(A + 'film-ice-a.webp' + V)}</div><div class="f-l i-cr c1">${img(A + 'film-ice-b.webp' + V)}</div><div class="f-l i-cr c2">${img(A + 'film-ice-b.webp' + V)}</div>${low ? '' : '<div class="f-l"><div class="i-st" style="--sc:#ff3d7a"></div></div>'}<div class="f-l"><div class="i-fl"></div></div></div></div></div>${low ? '' : `<div class="i-du" style="background-image:${falling('snow', 13, 9)}"></div>`}<div class="i-low"></div></div>
${logo}<div class="i-t f-off"><small>${raceLine()}</small><b>Break</b><b>the ice</b></div>${txt}${tip}${pct('f-off')}`; },
      // somebody rams it from the other side: first it only cracks, then pieces fly, every time some more. (At the end the camera goes through the hole: what is left at the edge stays)
      paint(p, root) {
        const k = [.06, .16, .28, .42, .56, .7, .84, 1].filter(a => p >= a).length, was = +root.dataset.k || 0; if (k === was) return; root.dataset.k = k; const R = [0, 0, 0, 120, 240, 380, 560, 800, 800][k];
        root.querySelector('.c1').classList.toggle('in', k > 0 && k < 3); root.querySelector('.c2').classList.toggle('in', k === 2); root.querySelector('.i-wh').classList.toggle('out', k > 2);
        for (const e of root.querySelectorAll('.i-c')) if (+e.dataset.d < R) e.classList.add('out'); const st = root.querySelector('.i-st'); if (st) st.style.setProperty('--sc', ['#ff3d7a', '#22c8ff', '#ffb020', '#7dff5a'][k % 4]); root.querySelector('.i-pu').className = 'i-pu ' + (k % 2 ? 'a' : 'b');
      } },
    burn: { dx: 0, bare: true, on: ['a', 'b', 'c', 'd'], css: `
#nrLoad{background:#39393c}
#nrLoad :is(.k-tu,.k-pu,.k-lev){inset:0}#nrLoad .k-rd{inset:-25%;background:url("${A}film-burn.webp${V}") 0 0/420u 420u}#nrLoad .k-tu{animation:kTu 16s ease-in-out infinite alternate}@keyframes kTu{from{transform:rotate(-3.2deg) scale(1.06)}to{transform:rotate(3deg) scale(1.12)}}
#nrLoad .k-pu.a{animation:kPa .3s ease-out}#nrLoad .k-pu.b{animation:kPb .3s ease-out}@keyframes kPa{0%{transform:scale(1.018) rotate(.25deg)}100%{transform:none}}@keyframes kPb{0%{transform:scale(1.018) rotate(-.25deg)}100%{transform:none}}
#nrLoad .k-lt{inset:0;background:radial-gradient(ellipse 90% 80% at 22% 8%,rgba(255,206,150,.42),transparent 62%),radial-gradient(ellipse 75% 75% at 46% 46%,transparent 40%,rgba(6,7,14,.78))}
#nrLoad .k-st{left:44%;top:47%;width:620u;height:620u;margin:-310u 0 0 -310u}#nrLoad .k-h{top:0;bottom:0;width:50%;overflow:hidden}#nrLoad .k-h.r{left:50%}#nrLoad .k-h.l{left:0}#nrLoad .k-h>i{top:0;width:200%;height:100%;transition:transform 1s linear}#nrLoad .k-h.r>i{left:-100%;transform:rotate(calc(min(1,var(--p)*2)*180deg))}#nrLoad .k-h.l>i{left:0;transform:rotate(calc(max(0,var(--p)*2 - 1)*180deg))}#nrLoad .k-h img{width:100%;height:100%}#nrLoad .k-h.r img{clip-path:inset(0 50% 0 0)}#nrLoad .k-h.l img{clip-path:inset(0 0 0 50%)}
#nrLoad .k-g{inset:0;opacity:.13}#nrLoad .k-g>img{width:100%;height:100%}
#nrLoad .k-hd{inset:0;transform:rotate(calc(var(--p)*360deg));transition:transform 1s linear}#nrLoad .k-em{left:50%;top:4.5%;width:0;height:0}
#nrLoad .k-s{left:0;top:0;width:190u;height:190u;margin:-95u 0 0 -95u;background:url("${A}film-burn-d.webp${V}") 0 0/200% 100%;opacity:0;animation:kS 1.5s linear infinite}#nrLoad .k-s.o{background-position:100% 0}@keyframes kS{0%{opacity:0;transform:scale(.25) rotate(0)}12%{opacity:.95}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(2.1) rotate(var(--r))}}
#nrLoad .k-bit{left:0;top:0;width:7u;height:4u;border-radius:40%;background:#08080a;opacity:0;animation:kB .7s ease-out infinite}@keyframes kB{0%{opacity:1;transform:none}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(400deg)}}
#nrLoad .k-n{left:50%;top:50%;height:290u;margin-top:-148u;display:flex;justify-content:center;width:560u;margin-left:-280u;gap:2u}#nrLoad .k-n>div{position:relative;width:189u;height:290u}#nrLoad .k-n.three>div{width:150u;height:230u;margin-top:30u}#nrLoad .k-m{inset:0;overflow:hidden}#nrLoad .k-m>i{inset:0;background:url("${A}film-burn-b.webp${V}") calc(var(--d)*100%/9) 0/1000% 100%}#nrLoad .k-m.in{animation:kMa .34s cubic-bezier(.3,.1,.6,1) both}#nrLoad .k-m.in>i{animation:kMb .34s cubic-bezier(.3,.1,.6,1) both}@keyframes kMa{from{transform:translateY(-100%)}to{transform:none}}@keyframes kMb{from{transform:translateY(100%)}to{transform:none}}#nrLoad .k-m.old{opacity:0;transition:opacity .22s}
#nrLoad .k-pf{left:50%;top:0;width:150u;height:150u;margin:-75u 0 0 -75u;background:url("${A}film-burn-d.webp${V}") 0 0/200% 100%;animation:kP .62s ease-out both}#nrLoad .k-pf+.k-pf{background-position:100% 0;animation-delay:.07s}@keyframes kP{0%{opacity:0;transform:translateY(0) scale(.5)}20%{opacity:.95}55%{opacity:.8;transform:translateY(270u) scale(1.1)}100%{opacity:0;transform:translate(60u,300u) scale(1.9) rotate(50deg)}}
#nrLoad .k-low{inset:0;background:linear-gradient(0deg,rgba(8,8,12,.88) 3%,rgba(8,8,12,.2) 18%,transparent 30%),linear-gradient(180deg,rgba(8,8,12,.55),transparent 22%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .k-t{right:48u;top:40u;text-align:right;text-transform:uppercase;white-space:nowrap;font:900 84u/.9 Impact,"Haettenschweiler","Arial Narrow","Segoe UI",sans-serif;letter-spacing:.01em;text-shadow:0 3u 24u rgba(0,0,0,.6)}#nrLoad .k-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .k-t small{font:700 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#ffcf6a;margin-top:18u}#nrLoad .k-t b{animation:kT .5s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .1s)}#nrLoad .k-t b+b{animation-delay:calc(var(--t) + .22s)}@keyframes kT{from{transform:translateX(80px) skewX(-14deg);opacity:0}}
#nrLoad .l-txt{right:50u;bottom:66u;font:700 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#f2ede6;text-shadow:0 1u 10u #000}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#e4e2e6;text-shadow:0 1px 6px #000}
#nrLoad .k-w{left:50%;top:50%;width:300u;height:300u;margin:-150u 0 0 -150u;background:url("${A}film-burn-d.webp${V}") 0 0/200% 100%;opacity:0}#nrLoad.go .k-w{animation:kW .54s cubic-bezier(.3,.3,.7,1) both;animation-delay:var(--y)}@keyframes kW{0%{opacity:0;transform:translate(var(--x),var(--z)) scale(.6)}35%{opacity:1}100%{opacity:1;transform:translate(var(--x),var(--z)) scale(6.4) rotate(var(--r))}}
#nrLoad.go .f-cam{transform:scale(1.25) rotate(4deg)}#nrLoad.go .l-flash{opacity:1;background:#f1eff0;transition:opacity .22s .32s}
#nrLoad.tall .k-st{left:50%;top:41%;width:400u;height:400u;margin:-200u 0 0 -200u}#nrLoad.tall .k-n{transform:scale(.645)}#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .k-t{left:22u;right:auto;top:auto;bottom:104u;text-align:left;font-size:60u}#nrLoad.tall .k-t small{font-size:max(9px,10u);letter-spacing:.1em;margin-top:11u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:76u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:18u;font-size:max(12px,13u)}`,
      html: () => { let s = 23; const R = () => (s = s * 16807 % 2147483647) / 2147483647, a = low ? 6 : 12, ring = img(A + 'film-burn-c.webp' + V);
        return `<div class="f-cam"><div class="k-pu"><div class="k-tu"><div class="k-rd"></div><div class="f-l">${img(A + 'film-burn-a.webp' + V)}</div><div class="k-lt"></div><div class="k-st"><div class="k-h r"><i>${ring}</i></div><div class="k-h l"><i>${ring}</i></div><div class="k-n"><div></div><div></div></div><div class="k-hd"><div class="k-em">${Array.from({ length: a }, (_, i) => `<i class="k-s${i % 2 ? ' o' : ''}" style="--x:${Math.round(-60 - R() * 190)}%;--y:${Math.round(-50 + R() * 110)}%;--r:${Math.round(R() * 200 - 100)}deg;animation-delay:${(-1.5 * i / a).toFixed(2)}s"></i>`).join('')}${low ? '' : Array.from({ length: 10 }, (_, i) => `<i class="k-bit" style="--x:calc(var(--u)*${Math.round(-40 - R() * 150)});--y:calc(var(--u)*${Math.round(R() * 130 - 65)});animation-delay:${(-.7 * i / 10).toFixed(2)}s"></i>`).join('')}</div></div></div></div></div><div class="k-low"></div></div>
${logo}<div class="k-t f-off"><b>Leave</b><b>a mark</b><small>${raceLine()}</small></div>${txt}${tip}${Array.from({ length: 9 }, (_, i) => `<i class="k-w" style="--x:${Math.round((i % 3 - 1) * 150 + R() * 40 - 20)}%;--z:${Math.round(((i / 3 | 0) - 1) * 95 + R() * 30)}%;--r:${Math.round(R() * 120 - 60)}deg;--y:${(R() * .1).toFixed(2)}s"></i>`).join('')}`; },
      // the tyre writes how much is there: a number that changes is burnt in anew, two times a second at most
      paint() {},
      tick(root, p, now) {
        const box = root.querySelector('.k-n'), S = this.now && this.now.box === box ? this.now : (this.now = { box, at: 0, n: '' }), n = String(p >= 1 ? 100 : Math.max(1, Math.floor(p * 100))).padStart(2, '0'); if (n === S.n || now - S.at < (p >= 1 ? 0 : 520)) return; S.at = now; if (n.length !== S.n.length) { box.innerHTML = '<div></div>'.repeat(n.length); box.classList.toggle('three', n.length > 2); S.n = ''; }
        [...n].forEach((c, i) => { if (c === S.n[i]) return; const d = box.children[i]; for (const o of [...d.children]) { if (o.classList.contains('k-m') && !o.classList.contains('old')) { o.classList.add('old'); setTimeout(() => o.remove(), 260); } else if (o.classList.contains('k-pf')) o.remove(); } d.insertAdjacentHTML('beforeend', `<div class="k-m in" style="--d:${c}"><i></i></div>${low ? '' : '<i class="k-pf"></i><i class="k-pf"></i>'}`); }); S.n = n; S.k = !S.k; root.querySelector('.k-pu').className = 'k-pu ' + (S.k ? 'a' : 'b');
      } },
    dawn: { dx: 0.03, bare: true, on: ['a'], css: `
#nrLoad{background:#080b26}
#nrLoad :is(.d-in,.d-sky,.d-wo){inset:0}#nrLoad .d-in{animation:dIn 12s ease-in-out infinite alternate}@keyframes dIn{from{transform:scale(1.01) translateX(-.5%)}to{transform:scale(1.04) translateX(.5%)}}
#nrLoad .d-half{left:0;right:0;top:0;height:66.9%;overflow:hidden}#nrLoad .d-wo.re{top:66.9%;height:66.9%;bottom:auto;transform:scaleY(-1);opacity:.62}#nrLoad .d-wo.re .d-half{height:100%}#nrLoad .d-wo.re .d-h2{height:149.48%}#nrLoad .d-h2{left:0;right:0;top:0;height:149.48%}
#nrLoad .d-n{inset:0;background:linear-gradient(180deg,#050822 0,#0d1444 30%,#23245e 52%,#3a2f6a 67%)}
#nrLoad .d-d{inset:0;background:radial-gradient(ellipse 62% 66% at 55% 62%,rgba(255,226,160,.95),rgba(255,172,96,.6) 22%,rgba(255,104,96,.3) 52%,transparent 78%),linear-gradient(180deg,#26245f 0,#6b3580 26%,#c84a7c 42%,#ff8a4c 56%,#ffd488 67%);opacity:calc(var(--p)*var(--p)*1.06);transition:opacity 1.4s linear}
#nrLoad .d-st{left:30%;top:16%;width:190%;aspect-ratio:1;margin:-95% 0 0 -95%;animation:dSt 170s linear infinite;opacity:calc(1.05 - var(--p)*var(--p)*1.05);transition:opacity 1.4s}#nrLoad .d-st>i{inset:0;background:center/100% 100% no-repeat;transform:rotate(calc(var(--p)*58deg));transition:transform 2s cubic-bezier(.2,.6,.2,1)}@keyframes dSt{to{transform:rotate(360deg)}}
#nrLoad .d-su{left:55%;top:57%;width:12.4%;aspect-ratio:1;margin:-6.2% 0 0 -6.2%;transform:translateY(calc((1 - var(--p))*175% - 42%));transition:transform 1.8s cubic-bezier(.2,.5,.3,1)}#nrLoad .d-su>i{inset:0;border-radius:50%;background:radial-gradient(closest-side,#fffdf2 82%,#ffe7a0 96%,#ffcf70)}#nrLoad .d-su>div{inset:-170%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,232,170,.7),rgba(255,186,110,.26) 38%,transparent);animation:dGl 3.6s ease-in-out infinite alternate}@keyframes dGl{from{transform:scale(.94);opacity:.8}to{transform:scale(1.06);opacity:1}}
#nrLoad .d-cl{border-radius:50%;opacity:calc(.25 + var(--p)*.55);animation:dCl 26s linear infinite alternate}@keyframes dCl{from{transform:translateX(-7%)}to{transform:translateX(9%)}}
#nrLoad .d-si{left:0;top:.56%;width:100%;height:71.3%}#nrLoad .d-si>img{width:100%;height:100%}
#nrLoad .d-wa{left:0;right:0;top:66.9%;bottom:0;background:linear-gradient(0deg,rgba(8,5,24,.86),rgba(18,8,40,.3) 70%,rgba(18,8,40,.1))}#nrLoad .d-rp{left:-10%;right:-10%;top:67.4%;bottom:0;background:repeating-linear-gradient(0deg,rgba(12,6,30,.34) 0,rgba(12,6,30,0) 5u,rgba(255,206,160,.05) 9u,rgba(12,6,30,.28) 14u);animation:dRp 2.6s linear infinite}@keyframes dRp{to{transform:translate(1.2%,14u)}}
#nrLoad .d-gt{left:55%;top:67.6%;width:20%;height:26%;margin-left:-10%;opacity:calc(var(--p)*1.1 - .2);transition:opacity 1.4s}#nrLoad .d-gt i{left:50%;height:5%;border-radius:50%;background:linear-gradient(90deg,transparent,#ffe9b0 30%,#fff6da 50%,#ffe9b0 70%,transparent);animation:dGt 1.1s ease-in-out infinite alternate}@keyframes dGt{from{transform:scaleX(.55);opacity:.35}to{transform:scaleX(1.1);opacity:.95}}
#nrLoad .d-go{left:-46%;top:66.1%;width:46%;height:.95%;border-radius:50%;background:linear-gradient(90deg,transparent,var(--sc) 62%,#fff 97%);opacity:0;animation:dGo 3.4s linear infinite}#nrLoad .d-go.b{left:auto;right:-46%;background:linear-gradient(270deg,transparent,var(--sc) 62%,#fff 97%);animation-name:dGb}#nrLoad .d-go::after{content:"";position:absolute;left:0;right:0;top:180%;height:320%;background:inherit;opacity:.28;border-radius:50%}@keyframes dGo{0%{opacity:1;transform:none}27%{opacity:1;transform:translateX(326%)}27.1%,100%{opacity:0;transform:translateX(326%)}}@keyframes dGb{0%{opacity:1;transform:none}27%{opacity:1;transform:translateX(-326%)}27.1%,100%{opacity:0;transform:translateX(-326%)}}
#nrLoad .d-low{inset:0;background:linear-gradient(0deg,rgba(8,5,24,.72) 3%,rgba(8,5,24,.2) 24%,transparent 36%)}
#nrLoad .l-logo{left:46u;top:34u;width:170u}
#nrLoad .d-t{left:50u;bottom:78u;white-space:nowrap;font:200 148u/.86 "Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.045em;font-variant-numeric:tabular-nums;text-shadow:0 2u 26u rgba(16,6,40,.7)}#nrLoad .d-t>*{position:relative;display:block;font-weight:inherit}#nrLoad .d-t small{font:600 31u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:.5em;text-transform:uppercase;margin:20u 0 0 8u}#nrLoad .d-t em{display:block;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#ffd9a8;margin:0 0 20u 8u}
#nrLoad .l-pct{right:48u;bottom:74u;font:200 88u/1 "Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.04em;text-shadow:0 2u 20u rgba(16,6,40,.8)}#nrLoad .l-pct :is(b,small){font-weight:inherit}#nrLoad .l-txt{right:50u;bottom:172u;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;color:#f6e6ea;text-shadow:0 1u 10u rgba(16,6,40,.9)}#nrLoad .l-tip{left:50u;right:50u;bottom:28u;font-size:max(12px,16u);color:#ece2f0;text-shadow:0 1px 6px rgba(16,6,40,.9)}
#nrLoad .d-x{left:55%;top:56%;width:60u;height:60u;margin:-30u 0 0 -30u;border-radius:50%;opacity:0;background:radial-gradient(closest-side,#fff,#fff3cc 48%,rgba(255,214,130,.6) 72%,transparent)}#nrLoad.go .d-x{animation:dX .5s cubic-bezier(.5,0,.9,.55) both}@keyframes dX{0%{opacity:0;transform:scale(1)}15%{opacity:1}100%{opacity:1;transform:scale(70)}}
#nrLoad.go .f-cam{transform:scale(1.5);transform-origin:55% 60%}#nrLoad.go .l-flash{opacity:1;background:#fff8e2;transition:opacity .14s .4s}
#nrLoad.tall .d-in{transform-origin:50% 0;animation:none}#nrLoad.tall .d-t{left:22u;bottom:134u;font-size:96u}#nrLoad.tall .d-t small{font-size:20u;margin:12u 0 0 5u}#nrLoad.tall .d-t em{font-size:max(9px,10u);letter-spacing:.08em;margin:0 0 12u 5u}#nrLoad.tall .l-logo{left:20u;top:18u;width:118u}#nrLoad.tall .l-pct{right:20u;bottom:62u;font-size:54u}#nrLoad.tall .l-txt{left:22u;right:auto;bottom:80u;font-size:max(9px,11u)}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:18u;font-size:max(12px,13u)}#nrLoad.tall .d-x{left:50%;top:58%}`,
      html: () => { let s = 6; const R = () => (s = s * 16807 % 2147483647) / 2147483647; let o = ''; for (let i = 0; i < (low ? 150 : 330); i++) { const d = 8 + Math.sqrt(R()) * 480, a = R() * 6.283, l = .2 + R() * .2, x = v => (500 + Math.cos(v) * d).toFixed(1) + ' ' + (500 + Math.sin(v) * d).toFixed(1); o += `<path d="M${x(a)}A${d.toFixed(1)} ${d.toFixed(1)} 0 0 1 ${x(a + l)}" stroke="${R() < .2 ? '#ffdab2' : '#d6e4ff'}" stroke-opacity="${(.2 + R() * .7).toFixed(2)}" stroke-width="${(.5 + R() * .9).toFixed(2)}"/>`; } const stars = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" fill="none" stroke-linecap="round">${o}</svg>`);
        const clouds = [[8, 41, 46, 2.2], [48, 45, 40, 1.7], [22, 50, 52, 2], [66, 52, 36, 1.6], [40, 56, 44, 1.5]].map(([l, t, w, h], i) => `<div class="d-cl" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;background:radial-gradient(closest-side,${i < 2 ? 'rgba(150,64,128,.7)' : 'rgba(255,166,124,.75)'},transparent);animation-delay:${-i * 7}s"></div>`).join(''), sky = re => `<div class="d-half"><div class="d-h2"><div class="d-n"></div>${re && low ? '' : `<div class="d-st"><i style="background-image:${stars}"></i></div>`}<div class="d-d"></div>${clouds}<div class="d-su"><div></div><i></i></div><div class="d-si">${img(A + 'film-dawn-a.webp' + V)}</div></div></div>`;
        return `<div class="f-cam"><div class="d-in"><div class="f-l"><div class="d-wo">${sky(0)}</div><div class="d-wo re">${sky(1)}</div><div class="d-wa"></div><div class="d-rp"></div><div class="d-gt">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i style="top:${i * 14}%;width:${62 - i * 5}%;margin-left:${-31 + i * 2.5}%;animation-delay:${-i * .37}s"></i>`).join('')}</div>${[['#22c8ff', 0, ''], ['#ff3d7a', -.5, ''], ['#ffb020', -1.9, 'b'], ['#7dff5a', -2.5, 'b']].slice(0, low ? 2 : 4).map(([c, d, k]) => `<div class="d-go ${k}" style="--sc:${c};animation-delay:${d}s"></div>`).join('')}</div></div><div class="d-low"></div></div>
${logo}<div class="d-t f-off"><em>${raceLine()}</em><b>23:10</b><small>Race day</small></div>${txt}${tip}${pct('f-off')}<div class="d-x"></div>`; },
      paint() {}, tick(root, p) { const m = (23 * 60 + 10 + Math.round(p * 410)) % 1440, b = root.querySelector('.d-t b'), t = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); if (b.textContent !== t) b.textContent = t; } },
  };
  for (const k in FILMS) { const F = FILMS[k]; SCREENS[k] = { css: SCENE + F.css, html: F.html, up(root) { root.style.setProperty('--dx', F.dx); if (F.up) F.up(root); }, paint: F.paint && F.paint.bind(F), tick: F.tick && F.tick.bind(F), out: 560 }; }

  // ---------------- the ad: a banner of 728 x 90 in a strip of its own below the picture, so that it covers nothing. Only on this screen, only on
  // computers, and it is gone before the game shows. It comes from Playgama (banner.html), in a frame from the site's other address (www. or without): there it
  // doesn't slow the loading down (on our own address its kit would stop a slow computer for a second), can't reach the game or the login, nor send the
  // page away. Until there is an ad, or if none comes, the strip has a line of our own. On a computer where somebody tries out the game, 'localhost' and
  // '127.0.0.1' are two such addresses. The switch is in admin.html, the same as for the video gifts: js/videos.js notes in the lobby whether this browser may
  // see it ('nr_banner': 0 no, 1 yes, 2 an admin). Somebody who is here for the first time has no note yet: then the server is asked. While it is off, it hands
  // out an empty page
  const AD = 'banner.html', STRIP = 106, OTHER = { 'turbotrails.online': 'www.turbotrails.online', 'www.turbotrails.online': 'turbotrails.online', localhost: '127.0.0.1', '127.0.0.1': 'localhost' };
  // (not in Europe: there a visitor has to be asked before an ad partner may store anything. See privacy.html)
  const EUROPE = (() => { try { return /^(Europe|Arctic)\/|^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|^Asia\/(Nicosia|Famagusta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return false; } })();
  const adFits = () => !!OTHER[location.hostname] && !EUROPE && PAGE !== 'ball' && innerWidth >= 740 && innerHeight >= 440 && matchMedia('(hover:hover) and (pointer:fine)').matches;
  const OWN = [['PLAY WITH FRIENDS', 'Create a room, send them the code, and add computer riders if you like'], ['THREE GIANT DRAGONS', 'Fight them together: choose Dragon in the lobby'], ['NEW EVERY DAY', 'Three challenges wait for you in the lobby']];
  const STYLE = `#nrAd{position:fixed;left:0;right:0;bottom:0;height:${STRIP}px;z-index:1000;overflow:hidden;background:linear-gradient(180deg,#0b1236,#060918);color:#fff;user-select:none;-webkit-user-select:none;transition:opacity .24s}
#nrAd.out{opacity:0;pointer-events:none}#nrAd.first{position:absolute;bottom:auto;top:calc(100vh - ${STRIP}px)}
#nrLoad.ad{bottom:${STRIP}px}#nrLoad.first.ad{bottom:auto;height:calc(min(100vh,260vw) - ${STRIP}px)}
#nrAd iframe{position:absolute;left:50%;top:8px;width:728px;height:90px;margin-left:-364px;border:0;color-scheme:light}
#nrAd .own{position:absolute;inset:0;display:grid;place-content:center;text-align:center;gap:5px;font:600 15px/1.3 "Segoe UI",system-ui,sans-serif;color:#b9c8f2;transition:opacity .2s}#nrAd .own b{font:400 25px/1 "Lilita One","Segoe UI",system-ui,sans-serif;letter-spacing:.04em;color:#ffd23b}
#nrAd small{position:absolute;right:calc(50% + 376px);bottom:9px;font:600 10px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;color:rgba(255,255,255,.5);opacity:0}#nrAd.has .own{opacity:0}#nrAd.has small{opacity:1}`;
  let ad = null, adT = 0, adAt = 0, adGot = 0, boss = false;           // adAt: when it was asked for; adGot: when it showed (-1: there is none this time)
  // live: this page shows the ad. Else only the place for it: another page is about to open, and shows it there
  function adStrip(live, may = keep('localStorage', 'nr_banner')) {
    adAt = adGot = 0; if (!adFits()) return; const here = root;
    if (may === null) { if (live) fetch('/api/videos', { credentials: 'same-origin' }).then(r => r.json()).then(d => { const yes = d.on ? d.admin ? 2 : 1 : 0; keep('localStorage', 'nr_banner', yes); if (yes && root === here && !closing && !ad) { adStrip(true, yes); if (ad) ad.classList.toggle('first', PAGE === 'lobby'); fit(); } }).catch(() => {}); return; }
    if (!may) return; boss = may === 2; const o = OWN[rnd % OWN.length], el = ad = document.createElement('div'); el.id = 'nrAd'; el.innerHTML = `<div class="own"><b>${o[0]}</b>${o[1]}</div><small>AD</small>`; root.classList.add('ad'); document.body.appendChild(el); if (!live) return;
    adT = setTimeout(() => {                                    // (at once: their kit needs a second and a half before it even asks, and a second visit loads in three)
      if (ad !== el || closing) return; adAt = performance.now(); el.insertBefore(adFrame(), el.lastChild);
    }, 40);
  }
  function adFrame() {
    const f = document.createElement('iframe'), away = OTHER[location.hostname]; f.title = 'Advertisement'; f.width = 728; f.height = 90; f.scrolling = 'no'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    f.src = location.protocol + '//' + away + (location.port ? ':' + location.port : '') + '/' + AD; return f;
  }
  addEventListener('message', e => {
    const f = ad && ad.querySelector('iframe'); if (!f || e.source !== f.contentWindow) return;
    if (e.data === 'nrAd') { adGot = performance.now(); ad.classList.add('has'); }
    if (e.data === 'nrAd:none') { adGot = -1; if (boss) ad.querySelector('.own').innerHTML = '<b>NO BANNER RIGHT NOW</b>Playgama had none to give this time. Only you, the admin, can see this line'; }
  });
  function adEnd() { clearTimeout(adT); const f = ad && ad.querySelector('iframe'); if (f) f.remove(); if (ad) ad.classList.remove('has'); }      // the ad itself: gone at once
  function adGone() { adEnd(); if (ad) ad.remove(); ad = null; }

  // ---------------- which one is next: a shuffled pile, so all of them come up before one comes back
  function pile() { let l = keep('localStorage', 'nr_load2'); l = Array.isArray(l) ? l.filter(k => KINDS.includes(k)) : []; return l.length ? l : shuffle(null); }
  function shuffle(not) { const l = [...KINDS]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (l[0] === not) l.push(l.shift()); return l; }
  function take() { const l = pile(), k = l.shift(); keep('localStorage', 'nr_load2', l.length ? l : shuffle(k)); return k; }

  // The rehearsal. The browser builds a small drawing program the first time it meets a new kind of thing on the page: plain colour,
  // picture or group, square or round, solid or see-through, still or moving, with something to scroll in it, mixed colours. The
  // picture waits for that, up to a tenth of a second, and it would happen in the middle of a race. So one of each kind plays below
  // the loading screen while everything loads. (What is fully covered is not drawn at all: for that time the screen lets a
  // thousandth of the light through. And they keep away from the window's edge, where things are drawn in another way again.)
  const ZOO = `@keyframes zooA{from{opacity:.35}to{opacity:.9}}@keyframes zooM{from{transform:translate(.4px,.3px)}to{transform:translate(3.3px,1.7px) scale(1.13)}}
.zoo{position:fixed;left:40px;bottom:40px;width:620px;display:flex;flex-wrap:wrap;gap:4px;pointer-events:none}.zoo .z{position:relative;width:72px;height:34px;will-change:transform,opacity}.zoo .c{background:#123}.zoo .p{background:linear-gradient(90deg,#123,#345)}.zoo .r{border-radius:9px;overflow:hidden}
.zoo .a{animation:zooA .7s infinite alternate linear}.zoo .m{animation:zooM .9s infinite alternate linear}.zoo .a.m{animation:zooA .7s infinite alternate linear,zooM .9s infinite alternate linear}.zoo .f{will-change:auto;filter:grayscale(.4) brightness(.9)}.zoo .f+.f{filter:brightness(1.06)}.zoo .f+.f+.f{filter:saturate(.7);opacity:.5}.zoo .f+.f+.f+.f{filter:drop-shadow(0 3px 3px rgba(0,0,0,.4));opacity:1}.zoo .x{will-change:auto;border-radius:9px;background:linear-gradient(90deg,color-mix(in srgb,#234 60%,#000),#345)}.zoo .x+.x{background:radial-gradient(circle at 40% 30%,#456 8%,#345 52%,color-mix(in srgb,#234 60%,#000))}.zoo .s{will-change:auto;width:150px;height:90px;border-radius:26px;box-shadow:0 4px 9px rgba(0,0,0,.3)}.zoo .s :is(em,u,b){display:block;position:relative;height:20px;background:#234}.zoo .s u{height:50px;overflow-y:auto;scrollbar-width:none;background:#234;will-change:transform}.zoo .s em+u+em{will-change:transform}.zoo .s b{height:300px;background:linear-gradient(#456 50%,#123 50%)}@keyframes zooT{to{transform:translate(7.6px,3.3px)}}.zoo .t{animation:zooT .8s infinite alternate linear}.zoo .z i{position:absolute;inset:4px 20px 4px 4px;background:linear-gradient(#456,#234);will-change:transform;animation:zooM .5s infinite alternate linear}.zoo .z i+i{inset:9px 4px 2px 30px}.zoo .z i.q{inset:8px;animation:none}.zoo .z i.q.a{animation:zooA .7s infinite alternate linear}`;
  let zoo = null, ghost = null;

  let root = null, kind = null, rnd = 0, prog = 0, shown = 0, tipTimer = 0, tipAt = 0, closing = null, looks = Promise.resolve(), crew = null, themed = false;      // (themed: this one belongs to a change of theme)
  const q = s => root && root.querySelector(s);
  function fit() {
    if (!root) return; const w = root.offsetWidth || innerWidth, h = root.offsetHeight || innerHeight, tall = h > w * 1.05, s = root.style, u = tall ? Math.min(w / 430, h / 860) : Math.min(w / 1366, h / 768); root.classList.toggle('tall', tall);
    s.setProperty('--u', u.toFixed(4) + 'px'); s.setProperty('--n', (Math.max(w, h) / 20 / u).toFixed(2)); s.setProperty('--W', w / 100 + 'px'); s.setProperty('--H', h / 100 + 'px'); s.setProperty('--M', Math.max(w, h) / 100 + 'px');
  }
  addEventListener('resize', fit);

  function build(text, on, leaving) {
    kind = on ? on.kind : SCREENS[args.get('load')] ? args.get('load') : take(); rnd = on ? on.rnd : Math.floor(Math.random() * 1000);
    const S = SCREENS[kind]; S.free = 0;
    let st = document.getElementById('nrLoadCss'); if (!st) { st = document.createElement('style'); st.id = 'nrLoadCss'; document.head.appendChild(st); }
    st.textContent = css(BASE + S.css + (S.more || '')) + ZOO + STYLE;
    root = document.createElement('div'); root.id = 'nrLoad'; root.className = 'wait'; root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'off'); root.setAttribute('aria-label', 'Loading');
    (document.body || document.documentElement).appendChild(root); if (leaving !== 'theme') adStrip(!leaving); fit(); root.style.setProperty('--lite', MAPS[MAP].lite); root.innerHTML = S.html(rnd) + '<div class="l-flash"></div>'; if (S.up) S.up(root, rnd);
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
    const b = q('.l-pct b'), n = Math.floor(shown + 0.06); if (b && b.textContent !== String(n)) b.textContent = n; if (SCREENS[kind].tick) SCREENS[kind].tick(root, Math.max(prog, shown / 100), performance.now());
    requestAnimationFrame(count);
  }
  // who rides is known now: names and colours (the panels stay where they are, unless there are more or fewer of them)
  function names() {
    if (kind !== 'crew' || !root) return; const row = q('.l-row'), all = [...row.children];
    SCREENS.crew.cols(crew, row); if (all.length !== crew.length) row.innerHTML = SCREENS.crew.row(crew); else all.forEach((e, i) => { e.style.setProperty('--k', crew[i].color); e.classList.toggle('you', !!crew[i].you); });
    SCREENS.crew.up(root);
  }
  function remove() { clearInterval(tipTimer); rest(); adGone(); if (root) root.remove(); root = null; closing = null; }
  function rest() { if (zoo) zoo.remove(); zoo = null; if (ghost) ghost.remove(); ghost = null; if (ad) ad.style.opacity = ''; }      // (the screen itself stays at 0.999: it leaves the way it was rehearsed)
  const wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), wait(250)]);      // (a tab in the background draws no frames)

  window.NRLoader = {
    get map() { return MAP; },
    lobby: lobbyMap,
    get shows() { return root ? kind : null; },
    mount(text) {
      if (root) return; const on = keep('sessionStorage', 'nr_load_on'); keep('sessionStorage', 'nr_load_on', null);
      build(text, on && SCREENS[on.kind] && Date.now() - on.at < 20000 ? on : null); root.classList.toggle('first', PAGE === 'lobby'); if (ad) ad.classList.toggle('first', PAGE === 'lobby'); fit();
    },
    show(text, url, theme) {
      if (root && !closing && !(url && themed)) return paint(0, text); remove(); themed = !!theme; if (MAPS[theme]) MAP = theme;      // (a race that starts meanwhile gets a screen of its own: it goes on over there)
      if (url) { page = /game\.html/.test(url) ? 'race' : 'lobby'; args = new URL(url, location.href).searchParams; if (page === 'lobby') MAP = lobbyMap(); else if (MAPS[args.get('map')]) MAP = args.get('map'); }
      build(text, null, theme ? 'theme' : !!url);
      if (url) { root.classList.add('on'); keep('sessionStorage', 'nr_load_on', { kind, rnd, at: Date.now() }); }
    },
    // The scripts download at once, all together. They run when the screen has been painted, one at a time, so it keeps moving
    run(files, start) {
      let got = 0; for (const f of files) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = f; l.onload = () => { if (++got <= files.length) paint(0.03 + 0.13 * got / files.length); }; document.head.appendChild(l); }
      const add = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => no(new Error(f)); document.body.appendChild(s); });
      return Promise.race([looks, wait(700)]).then(frame).then(frame).then(() => Promise.all(files.map(add))).then(frame).then(start, e => {
        this.hide(); const b = document.createElement('div'); b.style.cssText = (PAGE === 'lobby' ? 'position:absolute;top:0;left:0;right:0;height:min(100vh,260vw)' : 'position:fixed;inset:0') + ';z-index:1001;display:grid;place-content:center;justify-items:center;gap:18px;background:#0b1236;color:#fff;font:600 20px "Segoe UI",system-ui,sans-serif;text-align:center;padding:24px';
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
      rest(); const el = root, S = SCREENS[kind]; paint(1, text); if (S.full) S.full(el); setTimeout(() => still(el), 90); const b = q('.l-pct b'); if (b) b.textContent = 100; shown = 100;
      closing = new Promise(res => {
        setTimeout(() => { el.classList.add('go'); adEnd(); }, 180);                      // its exit ...
        setTimeout(() => { el.style.opacity = ''; el.classList.add('out'); if (ad) ad.classList.add('out'); }, 180 + S.out - 120);       // ... and the game shows through
        setTimeout(() => { if (root === el) remove(); res(); }, 180 + S.out + 250);
      });
      return closing;
    },
    // A banner that came may be looked at for a moment: two seconds from when it showed. Is its answer still on the way, a little patience: 2.6 seconds
    // after it was asked for, at most. No banner, no waiting. Called before done(), and never where others wait for this rider (online races)
    async stay() {
      while (ad && adAt && !adGot && performance.now() < adAt + 2600) await wait(50);
      if (ad && adGot > 0) { paint(1, 'Ready'); await wait(Math.max(0, adGot + 2000 - performance.now())); }
    },
    hide() { remove(); },
    // The same banner in another place: below the winners' stand, when a match is over (js/stand.js). into: where its frame goes; tell(yes, admin): one has come, or
    // there is none this time. -> takes it away again; or null: this browser sees no banners (switched off, a small window, a phone, Europe)
    banner(into, tell) {
      const may = keep('localStorage', 'nr_banner'); if (!may || !adFits()) return null; const f = adFrame(), hear = e => { if (e.source === f.contentWindow && (e.data === 'nrAd' || e.data === 'nrAd:none')) tell(e.data === 'nrAd', may === 2); };
      addEventListener('message', hear); into.appendChild(f); return () => { removeEventListener('message', hear); f.remove(); };
    },
    rehearse(more = '') {
      if (!root || closing || zoo) return; zoo = document.createElement('div'); zoo.className = 'zoo'; zoo.setAttribute('aria-hidden', 'true');
      zoo.innerHTML = ['c', 'p', 'g'].flatMap(k => ['', ' r'].flatMap(r => ['', ' a'].flatMap(a => ['', ' m'].map(m => `<div class="z ${k}${r}${a}${m}">${k === 'g' ? '<i></i><i></i>' : ''}</div>`)))).join('') + '<div class="z p f"></div>'.repeat(4) + '<div class="z x"></div>'.repeat(2) + ['q', 'q a', 'q r', 'q r a'].map((k, i) => `<div class="z c r"><i class="${k}">${i > 1 ? '<i></i><i></i>' : ''}</i></div>`).join('') + ['', ' a', ' t'].map(c => `<div class="z c r s${c}"><em>1</em><u><b>2</b></u><em>3</em></div>`).join('') + more;
      document.body.appendChild(zoo); root.style.opacity = 0.999; if (ad) ad.style.opacity = 0.999;
      // ... and its own exit. A copy of this screen that nobody can see goes through it beforehand: for every new mix of growing, cutting and lighting up the
      // browser builds a drawing program first, and that used to stop the picture for up to a second, just when the screen opens
      const S = SCREENS[kind], g = ghost = root.cloneNode(true); g.querySelectorAll('video').forEach(v => v.remove()); g.setAttribute('aria-hidden', 'true'); g.removeAttribute('role'); g.classList.remove('wait'); g.classList.add('on'); g.style.opacity = 0.005; g.style.zIndex = 1002; g.style.pointerEvents = 'none'; document.body.appendChild(g);
      const at = (ms, f) => setTimeout(() => { if (ghost === g) f(); }, ms); at(60, () => { g.style.setProperty('--p', 1); if (S.paint) S.paint(1, g); if (S.full) S.full(g); const b = g.querySelector('.l-pct b'), t = g.querySelector('.l-txt'); if (b) b.textContent = 100; if (t) t.textContent = 'Ready'; });
      at(300, () => g.classList.add('go')); at(180 + S.out, () => { g.classList.add('out'); g.style.opacity = 0.001; }); at(S.out + 900, () => { g.remove(); ghost = null; });
    },
    rest,
    warm() {
      const k = pile()[0], list = { rev: ['map-harbor', 'map-sakura'], poster: [], crew: ['shades'], map: ['map-harbor', 'map-sakura'], manga: ['eyes', 'front', 'hand', 'full'] }[k] || (FILMS[k] ? [...(FILMS[k].bare ? [] : ['film-' + k]), ...FILMS[k].on.map(l => 'film-' + k + '-' + l)] : []);
      if (FILMS[k] && FILMS[k].film && !low && !slow()) fetch(A + 'film-' + k + '.mp4' + V, { priority: 'low' }).catch(() => {});
      for (const n of list) if (!MINE || !MINE.pics[n]) { const i = new Image(); i.fetchPriority = 'low'; i.src = A + n + '.webp' + V; }
    },
  };
})();
