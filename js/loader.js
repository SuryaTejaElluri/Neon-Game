// =====================================================================
// Loading screens (lobby and races). There are ten, played in shuffled order: every loading shows the next one.
//   rev     a big rev counter: the needle climbs to the red, the shift lights come on, then: GO
//   poster  a rider from the shop, like the title card of an anime (POSTERS)
//   crew    side by side: in a race everyone who rides, lit up as soon as he has loaded; in the lobby the outfits
//   map     where you are going, with petals or snow; lanterns light up one by one
//   neon    the game's name as a neon sign on a night wall: its letters buzz and light up one after the other
//   manga   your own biker in comic panels that slam in one after the other
//   jump, duel, chase, rift    scenes from the game, each in a style of its own (FILMS): a film, racing on TV, an arcade machine, the display of a space ship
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
  const KINDS = PAGE === 'ball' ? ['rev', 'poster', 'manga'] : ['rev', 'poster', 'crew', 'map', 'manga', 'jump', 'duel', 'chase', 'rift', 'ignite', 'beast', 'print', 'finish', 'shop', 'speed'];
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
    { id: 'bones', tag: 'EPIC OUTFIT', bike: 'REAPER', hue: '#ffffff', map: 'harbor', c: ['#19c8ff', '#b9f6ff', '#050a1f', '#0a2f58'], text: 'A skeleton that glows in the dark, with burning eyes.' },
    { id: 'shinobi', tag: 'EPIC OUTFIT', bike: 'JADE', hue: '#ffc53d', map: 'sakura', c: ['#20c96a', '#ffd76a', '#04120f', '#0b3f34'], text: 'A ninja in indigo: katana on the back, red scarf in the wind.' },
    { id: 'cosmo', tag: 'LEGENDARY OUTFIT', bike: 'PHOENIX', hue: '#ffd76a', map: 'harbor', c: ['#ff7a1a', '#ffe08a', '#190a2c', '#5a1d4a'], text: 'An astronaut with a jet pack, hoses and a big round helmet.' },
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

  // ---------------- four scenes from the game, photographed in layers: whoever rides is cut out, so he moves against what is behind him. Each is told in a way of its own:
  //   jump   a film: black bars, a wide thin title             duel   racing on TV: LIVE, two plates with their speeds, a track that fills up
  //   chase  an arcade machine: giant letters behind the rider, rev lights       rift   the display of a space ship: rings and lines round the rider
  //   ignite a commercial: a dark hall, the lamps go on one after the other, then his headlight       beast  a film poster: a knight, a dragon, the moon
  //   print  a technical drawing that turns into the real bike       finish the photo of a finish, black and white, with the red line that reads the times
  //   shop   a workshop: a clockwork bike is put together, part by part       speed  the same at full speed, on the road, and the rider comes last (the parts: real pieces of the bikes)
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
  const layer = (k, l, more = '') => `<div class="f-l f-${l || 'bg'}">${img(A + 'film-' + k + (l ? '-' + l : '') + '.webp' + V)}${more}</div>`;
  // The parts of a bike, photographed one by one (tools: parts5.js). [its name, its place on the stage in percent: left, top, width, height, from how much progress on it is in
  // its place, before that: so far away (x, y), turned by so much, so big]. From the back to the front
  const SHOP = [['sideB', 32.54, 8.42, 51.15, 78.96, 0.12, -30, 175, 12, 0.84], ['swingB', 16.48, 43.4, 21.67, 18.43, 0.17, -120, 120, -24, 0.9], ['rear', -0.25, 28.74, 33.31, 61.54, 0.24, -95, 70, -70, 0.86], ['tail', 0.93, 1.16, 36.87, 33.82, 0.8, -118, 40, -20, 0.95], ['seat', 23.7, 10.3, 20.39, 14.51, 0.73, -60, -185, 12, 1], ['shock', 23.19, 19.74, 21.16, 29.03, 0.31, -60, -150, 34, 1], ['swing', 11.72, 44.85, 21.67, 19.16, 0.17, -120, 120, -24, 0.9], ['exhaust', 24.89, 55.44, 38.4, 30.33, 0.38, -40, 150, 16, 1], ['engine', 29.4, 11.76, 40.53, 63.28, 0.05, 0, 150, -9, 0.86], ['tank', 38.91, 6.53, 32.63, 15.67, 0.66, -10, -165, -10, 1], ['forkB', 63.64, 7.11, 22.18, 62.84, 0.45, 25, -150, 14, 0.9], ['front', 61.6, 33.09, 38.66, 67.34, 0.52, 25, 95, 70, 0.84], ['fork', 60.58, 7.84, 22.43, 64.44, 0.45, 25, -150, 14, 0.9], ['side', 27.27, 10.16, 53.87, 79.83, 0.88, 60, 150, -10, 0.86], ['fender', 73.24, 31.64, 19.88, 11.03, 0.59, 20, -215, 24, 1], ['head', 62.62, -0.44, 28.55, 33.09, 0.95, -70, -150, -16, 0.95]];
  const SPEED = [['sideB', 43.72, 33.3, 32.04, 20.57, 0.8, -680, -20, -170, 0.13], ['swingB', 18.34, 62.27, 18.47, 12.73, 0.16, -428, -156, 200, 0.14], ['rear', -0.25, 51.25, 33.04, 42.39, 0.22, -397, -220, -220, 0.14], ['swing', 7.79, 62.16, 18.09, 13.07, 0.16, -344, -188, 200, 0.14], ['tail', -0.38, 29.55, 33.67, 22.05, 0.74, -450, 30, 150, 0.13], ['shock', 15.58, 43.98, 29.77, 22.27, 0.29, -461, -54, 240, 0.14], ['seat', 20.6, 37.73, 22.86, 15.11, 0.68, -520, -31, -190, 0.13], ['exhaust', 22.74, 70.57, 43.09, 19.32, 0.35, -525, -230, -170, 0.14], ['engine', 20.73, 31.93, 50.38, 46.25, 0.05, -568, -109, 150, 0.16], ['tank', 39.2, 32.39, 37.94, 7.05, 0.62, -583, 21, 180, 0.13], ['side', 31.66, 32.5, 29.77, 20.91, 0.8, -624, 14, -170, 0.13], ['forkB', 61.68, 31.93, 29.15, 45.34, 0.42, -726, -50, 170, 0.13], ['front', 55.78, 48.75, 44.6, 51.59, 0.49, -787, -218, 260, 0.13], ['fork', 53.52, 31.14, 38.94, 46.36, 0.42, -691, -64, 170, 0.13], ['fender', 66.21, 47.39, 29.27, 8.41, 0.56, -771, -87, -200, 0.13], ['head', 53.52, 25.0, 41.71, 22.61, 0.86, -677, 19, 190, 0.12], ['rider', 15.08, -0.34, 61.06, 68.18, 0.94, -619, 73, -70, 0.12]];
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
    rift: { dx: 0.1, on: ['a'], css: `
#nrLoad .f-bg{transform-origin:20% 50%;animation:fZoom 20s linear infinite alternate}@keyframes fZoom{from{transform:scale(1)}to{transform:scale(1.12)}}
#nrLoad .f-a{animation:fRide 9s ease-in-out infinite alternate}@keyframes fRide{from{transform:translate(-1.4%,.3%)}to{transform:translate(1.6%,-.2%)}}
#nrLoad .f-fl{background:radial-gradient(ellipse 34% 34% at 20% 34%,rgba(90,200,255,.55),transparent 72%),radial-gradient(ellipse 40% 16% at 22% 73%,rgba(120,215,255,.5),transparent 74%);mix-blend-mode:screen;animation:fFl 3.1s linear infinite}
@keyframes fFl{0%,100%{opacity:.2}7%{opacity:.75}10%{opacity:.3}13%{opacity:.95}22%{opacity:.35}48%{opacity:.5}52%{opacity:1}56%{opacity:.25}80%{opacity:.45}}
#nrLoad .s-shade{inset:0;background:linear-gradient(0deg,rgba(2,8,24,.86),transparent 46%),linear-gradient(90deg,rgba(2,8,24,.55),transparent 40%)}
#nrLoad .s-ring{left:42.5%;top:21.5%;width:35%;height:62.2%;overflow:visible;fill:none;stroke:#7fe6ff;animation:fIn .8s ease-out both;animation-delay:calc(var(--t) + .4s)}@keyframes fIn{from{opacity:0}to{opacity:1}}
#nrLoad .s-ring g{transform-origin:200px 200px}#nrLoad .s-ring .r1{animation:lSpin 34s linear infinite}#nrLoad .s-ring .r2{animation:lSpin 21s linear infinite reverse}
#nrLoad .s-ring .pr{stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--p));transition:stroke-dashoffset 1.4s cubic-bezier(.14,.7,.2,1);filter:drop-shadow(0 0 5px #4fd0ff)}
#nrLoad .s-scan{left:0;right:0;top:0;height:22H;background:linear-gradient(0deg,rgba(127,230,255,.22),rgba(127,230,255,.05) 12%,transparent 60%);border-bottom:1px solid rgba(160,240,255,.5);animation:sScan 5.2s linear infinite}@keyframes sScan{from{transform:translateY(-22H)}to{transform:translateY(104H)}}
#nrLoad .s-c{width:46u;height:46u;border:2u solid #7fe6ff;opacity:.75}#nrLoad .s-c1{left:26u;top:26u;border-right:0;border-bottom:0}#nrLoad .s-c2{right:26u;top:26u;border-left:0;border-bottom:0}#nrLoad .s-c3{left:26u;bottom:26u;border-right:0;border-top:0}#nrLoad .s-c4{right:26u;bottom:26u;border-left:0;border-top:0}
#nrLoad :is(.s-m,.l-txt,.l-pct){font-family:Consolas,"SF Mono",Menlo,"Courier New",monospace;color:#c8f4ff;text-shadow:0 0 14u rgba(60,180,255,.8)}
#nrLoad .s-m{white-space:pre;line-height:1.55;text-transform:uppercase;animation:fIn .6s ease-out both;animation-delay:calc(var(--t) + .5s)}
#nrLoad .s-a{right:58u;top:52u;text-align:right;font-size:max(9px,15u);opacity:.85}
#nrLoad .s-b{left:60u;bottom:196u;font-size:17u;letter-spacing:.16em}#nrLoad .s-b b{display:block;font:300 58u/1.2 Consolas,"SF Mono",Menlo,monospace;letter-spacing:.1em;color:#fff}
#nrLoad .l-logo{left:62u;top:50u;width:184u}
#nrLoad .l-txt{left:62u;bottom:150u;font-size:19u;letter-spacing:.1em}#nrLoad .l-txt::before{content:"> "}#nrLoad .l-txt::after{content:"_";animation:tOn 1s steps(2) infinite}@keyframes tOn{0%{opacity:1}50%,100%{opacity:0}}
#nrLoad .s-bar{left:62u;width:520u;bottom:120u;height:12u;border:1px solid #7fe6ff;padding:2u}#nrLoad .s-bar i{position:relative;height:100%;width:100%;background:repeating-linear-gradient(90deg,#7fe6ff 0 9u,transparent 9u 12u);transform-origin:0 0;clip-path:inset(0 calc(100% - var(--p)*100%) 0 0);transition:clip-path 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{left:604u;bottom:103u;font-size:50u;line-height:1}
#nrLoad .l-tip{left:62u;right:62u;bottom:46u;color:#bfe6f5}
#nrLoad.tall .s-a{display:none}#nrLoad.tall .s-b{left:30u;bottom:166u;font-size:max(9px,11u)}#nrLoad.tall .s-b b{font-size:27u;letter-spacing:.04em}#nrLoad.tall .l-txt{left:30u;bottom:136u;font-size:14u}#nrLoad.tall .s-bar{left:30u;width:270u;bottom:112u}#nrLoad.tall .l-pct{left:316u;bottom:100u;font-size:34u}#nrLoad.tall .l-tip{left:30u;right:30u;bottom:38u;font-size:max(12px,13u)}#nrLoad.tall .l-logo{width:136u;left:36u;top:40u}`,
      html: () => { const ring = (r, n, l, w) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), k = i % 5 ? l : l * 1.9; return `M${(200 + c * r).toFixed(1)} ${(200 + s * r).toFixed(1)}L${(200 + c * (r + k)).toFixed(1)} ${(200 + s * (r + k)).toFixed(1)}`; }).join(''); return `<div class="f-cam">${layer('rift')}<div class="f-l f-fl"></div><div class="s-shade"></div><div class="f-l"><svg class="s-ring f-off" viewBox="0 0 400 400"><g class="r1"><path d="${ring(186, 72, 6)}" stroke-width="1.6" opacity=".7"/></g><circle cx="200" cy="200" r="178" opacity=".28"/><g class="r2"><circle cx="200" cy="200" r="166" stroke-width="5" stroke-dasharray="70 22 8 22" opacity=".4"/></g><circle class="pr" cx="200" cy="200" r="178" stroke-width="5" pathLength="1" transform="rotate(-90 200 200)"/><path d="M200 2v26M200 372v26M2 200h26M372 200h26" stroke-width="2"/></svg></div>${layer('rift', 'a')}<div class="s-scan"></div></div>
${[1, 2, 3, 4].map(i => `<div class="s-c s-c${i} f-off"></div>`).join('')}${logo}<div class="s-m s-a f-off">VECTOR 35.02 N / 135.76 E\nVELOCITY 187 KM/H\nTRAIL STABLE\nRIFT OPEN</div><div class="s-m s-b f-off">DESTINATION: ${MAPS[MAP].name}<b>BEYOND THE STARS</b></div><div class="s-bar f-off"><i></i></div>${txt}${tip}${pct('f-off')}`; } },
    ignite: { dx: 0.135, on: ['a', 'b'], css: `
#nrLoad{background:#020308}
#nrLoad .f-bg{animation:fZoom 16s ease-in-out infinite alternate}@keyframes fZoom{from{transform:scale(1)}to{transform:scale(1.06)}}
#nrLoad :is(.f-a,.f-b){transform-origin:63% 88%;animation:iPush 16s ease-in-out infinite alternate}@keyframes iPush{from{transform:scale(1)}to{transform:scale(1.045)}}
#nrLoad .f-b{opacity:calc(var(--p)*var(--p)*1.05);transition:opacity 1.2s}
#nrLoad .i-hall svg{width:100%;height:100%}#nrLoad .i-hall g{opacity:clamp(.05,calc((var(--p) - var(--i))*50),1);transition:opacity .08s}
#nrLoad .i-halo{background:radial-gradient(ellipse 30% 44% at 63.5% 46%,rgba(120,160,255,.55),rgba(90,120,230,.18) 52%,transparent 74%);opacity:calc(.12 + var(--p)*.7);transition:opacity 1.2s}
#nrLoad .i-beam{transform-origin:77.4% 51%;opacity:clamp(0,calc((var(--p) - .78)*6),1);transition:opacity .22s;mix-blend-mode:screen;background:radial-gradient(circle at 77.4% 51%,#fff 0 1%,rgba(255,240,205,.95) 2.1%,rgba(255,214,140,.4) 6.5%,rgba(255,200,120,.12) 15%,transparent 27%),linear-gradient(90deg,transparent 44%,rgba(255,235,200,.75) 77.4%,transparent 99%) 0 51%/100% .45% no-repeat}
#nrLoad .i-shade{inset:0;background:linear-gradient(90deg,rgba(2,3,8,.82),rgba(2,3,8,.3) 42%,transparent 60%),linear-gradient(0deg,rgba(2,3,8,.8),transparent 34%)}
#nrLoad .l-logo{left:60u;top:46u;width:190u}
#nrLoad .i-say{left:64u;top:29H;white-space:nowrap}#nrLoad .i-say>*{position:relative;display:block}
#nrLoad .i-say small{font:600 max(10px,16u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.3em;color:#ff5648;margin:0 0 20u 4u;text-transform:uppercase}
#nrLoad .i-say b{font:800 98u/.98 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.035em;text-transform:uppercase;color:#f4f6ff;animation:iUp .9s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .25s)}#nrLoad .i-say b+b{color:rgba(244,246,255,.42);animation-delay:calc(var(--t) + .4s)}
@keyframes iUp{from{transform:translateY(34px);opacity:0}}
#nrLoad .i-btn{right:58u;bottom:56u;width:178u;height:178u;overflow:visible}#nrLoad .i-btn text{font-family:"Segoe UI","Helvetica Neue",Arial,sans-serif;text-anchor:middle;fill:#fff}
#nrLoad .i-btn .pr{stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--p));transition:stroke-dashoffset 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .l-pct{left:62u;bottom:112u;font:800 92u/1 "Segoe UI","Helvetica Neue",Arial,sans-serif;letter-spacing:-.04em;text-shadow:none}#nrLoad .l-pct :is(b,small){font-weight:inherit}
#nrLoad .l-txt{left:66u;bottom:84u;font:600 max(10px,15u)/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.2em;opacity:.7;text-shadow:none}#nrLoad .l-tip{left:66u;right:280u;bottom:38u;font-size:max(12px,16u);color:#aab4d0}
#nrLoad.go .f-cam{transform:scale(1.2)}#nrLoad.go .i-beam{opacity:1;transform:scale(5);transition:transform .5s cubic-bezier(.6,0,.9,.4)}#nrLoad.go .l-flash{opacity:1;background:#fffaf0;transition:opacity .2s .34s}
#nrLoad.tall .f-l{--w:calc(var(--H)*126);top:57%}#nrLoad.tall .i-shade{background:linear-gradient(0deg,rgba(2,3,8,.92) 14%,transparent 44%),linear-gradient(180deg,rgba(2,3,8,.8),transparent 30%)}
#nrLoad.tall .l-logo{left:20u;top:22u;width:130u}#nrLoad.tall .i-say{left:22u;top:13H}#nrLoad.tall .i-say b{font-size:50u}#nrLoad.tall .i-say small{font-size:max(9px,10.5u);letter-spacing:.2em;margin-bottom:9u}
#nrLoad.tall .i-btn{right:20u;bottom:86u;width:108u;height:108u}#nrLoad.tall .l-pct{left:20u;bottom:112u;font-size:62u}#nrLoad.tall .l-txt{left:22u;bottom:90u}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:20u;font-size:max(12px,13u)}`,
      html: () => { const VX = 1219, VY = 497, at = (s, x, y, z) => `${(VX + s * x / z).toFixed(1)} ${(VY + y / z).toFixed(1)}`, quad = (s, a, b, y, z, e, more) => `<path d="M${at(s, a, y, z)}L${at(s, b, y, z)}L${at(s, b, y, e)}L${at(s, a, y, e)}z" ${more}/>`;
        const lamps = Array.from({ length: 9 }, (_, i) => { const z = 0.56 * Math.pow(1.46, i), e = z * 1.25; return `<g style="--i:${((8 - i) / 9.6 + 0.02).toFixed(3)}">${[-1, 1].map(s => quad(s, 486, 640, -575, z * 0.985, e * 1.012, 'fill="#7fa6ff" opacity=".17"') + quad(s, 530, 596, -575, z, e, 'fill="#eef4ff"') + quad(s, 520, 606, 455, z, e, 'fill="#86a6ee" opacity=".2"')).join('')}</g>`; }).join('');
        return `<div class="f-cam">${layer('ignite')}<div class="f-l i-hall"><svg viewBox="0 0 1920 1080">${lamps}</svg></div><div class="f-l i-halo"></div>${layer('ignite', 'a')}${layer('ignite', 'b')}<div class="f-l i-beam"></div><div class="i-shade"></div></div>${logo}
<div class="i-say f-off"><small>${raceLine()}</small><b>Born in</b><b>the dark</b></div><svg class="i-btn f-off" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="ib" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#3a3f50"/><stop offset=".6" stop-color="#161922"/><stop offset="1" stop-color="#07080d"/></radialGradient></defs><circle cx="50" cy="50" r="47" fill="#0a0b10" stroke="#565d74" stroke-width="1.2"/><circle cx="50" cy="50" r="41.500" fill="none" stroke="#30101a" stroke-width="4.500"/><circle class="pr" cx="50" cy="50" r="41.500" fill="none" stroke="#ff2d2d" stroke-width="4.500" stroke-linecap="round" pathLength="1" transform="rotate(-90 50 50)"/><circle cx="50" cy="50" r="35.500" fill="url(#ib)" stroke="#050609" stroke-width="1.500"/><text x="50" y="43" font-size="7.500" font-weight="600" letter-spacing="1.400">ENGINE</text><text x="50" y="59" font-size="16" font-weight="800">START</text><path d="M43 67.500h14" stroke="#ff4a3a" stroke-width="2" stroke-linecap="round"/></svg>${txt}${tip}${pct('f-off')}`; } },
    beast: { dx: 0.12, on: ['a'], css: `
#nrLoad{background:#050208}
#nrLoad :is(.f-bg,.b-eye,.b-maw){transform-origin:64% 40%;animation:fZoom 22s linear infinite alternate}@keyframes fZoom{from{transform:scale(1)}to{transform:scale(1.1)}}
#nrLoad :is(.b-eye,.b-maw){mix-blend-mode:screen}#nrLoad :is(.b-eye,.b-maw) i{inset:0}
#nrLoad .b-eye i{background:radial-gradient(circle at 60.3% 47.8%,#fff 0 .45%,#ffc0f6 .9%,rgba(255,60,210,.8) 1.9%,rgba(255,40,200,.24) 4.6%,transparent 9%);opacity:clamp(0,calc((var(--p) - .14)*3.4),1);transition:opacity .6s}
#nrLoad .b-maw i{transform-origin:71.5% 65%;background:radial-gradient(ellipse 13% 13% at 71.5% 65%,rgba(255,244,205,.95),rgba(255,150,50,.75) 32%,rgba(255,50,110,.34) 60%,transparent 84%);opacity:clamp(0,calc((var(--p) - .4)*1.75),1);transition:opacity .8s;animation:bGlow .9s ease-in-out infinite alternate}@keyframes bGlow{from{transform:scale(.93)}to{transform:scale(1.07)}}
#nrLoad .f-a{animation:bRide 7s ease-in-out infinite alternate}@keyframes bRide{from{transform:translate(-1.2%,.5%)}to{transform:translate(1.5%,-.3%)}}
#nrLoad .b-ember{left:0;right:0;top:0;bottom:-640px;animation:bUp 12s linear infinite}@keyframes bUp{to{transform:translateY(-640px)}}
#nrLoad .b-low{left:0;right:0;bottom:0;height:46H;background:linear-gradient(0deg,rgba(5,2,8,.96) 16%,rgba(5,2,8,.5) 54%,transparent)}
#nrLoad .l-logo{left:60u;top:42u;width:184u}
#nrLoad .b-say{left:62u;top:18.5H;white-space:nowrap}#nrLoad .b-say>*{position:relative;display:block}
#nrLoad .b-say small{font:italic 400 max(11px,21u)/1 "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;letter-spacing:.09em;color:#e7c9ff;margin:0 0 14u 5u;animation:fIn 1.2s ease-out both;animation-delay:calc(var(--t) + .5s)}@keyframes fIn{from{opacity:0}to{opacity:1}}
#nrLoad .b-say b{font:400 94u/1.02 "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;letter-spacing:.055em;text-transform:uppercase;color:transparent;background:linear-gradient(180deg,#fffbe6 12%,#f3c768 47%,#8f4c14 53%,#ffdf9a 88%);-webkit-background-clip:text;background-clip:text;animation:bName 1.5s cubic-bezier(.16,.8,.24,1) both;animation-delay:calc(var(--t) + .2s)}#nrLoad .b-say b+b{animation-delay:calc(var(--t) + .45s)}@keyframes bName{from{opacity:0;transform:translateY(16px) scale(1.06)}to{opacity:1;transform:none}}
#nrLoad .b-cred{left:0;right:0;bottom:104u;text-align:center;white-space:nowrap;text-transform:uppercase;font:400 16u/1 "Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;letter-spacing:.1em;transform:scaleY(1.75);color:#cbb6e6;opacity:.75}#nrLoad .b-cred i{position:static;display:inline;font-size:.72em;margin:0 .35em 0 1.3em;opacity:.8}
#nrLoad .b-bar{left:21W;right:21W;bottom:74u;height:4u;border-radius:2u;background:rgba(255,255,255,.13)}#nrLoad .b-bar i{inset:0;border-radius:2u;background:linear-gradient(90deg,#6a1400,#ff7a1c 60%,#fff2b8);transform-origin:0 0;transform:scaleX(var(--p));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}
#nrLoad .b-bar em{position:absolute;left:0;top:50%;width:100%;transform:translateX(calc(var(--p)*100%));transition:transform 1.4s cubic-bezier(.14,.7,.2,1)}#nrLoad .b-bar em i{left:-22u;top:-22u;width:44u;height:44u;transform:none;background:radial-gradient(circle,#fff 0 9%,rgba(255,190,90,.95) 20%,rgba(255,110,30,.35) 46%,transparent 70%);animation:bGlow .3s linear infinite alternate}
#nrLoad .l-pct{right:58u;bottom:58u;font:400 58u/1 "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;color:#ffe2a6;text-shadow:none}#nrLoad .l-txt{left:62u;bottom:66u;max-width:17W;overflow:hidden;text-overflow:ellipsis;font:400 max(10px,17u)/1.3 "Palatino Linotype","Book Antiqua",Palatino,Georgia,serif;letter-spacing:.08em;color:#d9c6ee;text-shadow:none}#nrLoad .l-tip{left:14W;right:14W;bottom:22u;text-align:center;font-size:max(12px,15.5u);color:#c3b3d8}
#nrLoad.go .f-cam{transform:scale(1.25);transform-origin:70% 62%}#nrLoad.go .b-maw{animation:none;transform-origin:71.5% 65%;transition:transform .5s cubic-bezier(.6,0,.9,.4);transform:scale(7)}#nrLoad.go .l-flash{opacity:1;background:radial-gradient(circle at 70% 62%,#fffbe8,#ffb457 46%,#b3240f);transition:opacity .22s .32s}
#nrLoad.tall .f-l{top:63%}#nrLoad.tall .f-a{top:69%;margin-left:calc(var(--w)*-.195)}#nrLoad.tall .b-low{height:100%;background:linear-gradient(0deg,rgba(5,2,8,.97) 8%,rgba(5,2,8,.4) 26%,transparent 40%),linear-gradient(180deg,rgba(5,2,8,.94) 12%,transparent 34%)}#nrLoad.tall .l-logo{left:20u;top:20u;width:126u}#nrLoad.tall .b-say{left:0;right:0;top:10.5H;text-align:center}#nrLoad.tall .b-say b{font-size:46u}#nrLoad.tall .b-say small{font-size:max(11px,13u);margin:0 0 7u}
#nrLoad.tall .b-cred{display:none}#nrLoad.tall .b-bar{left:22u;right:22u;bottom:96u}#nrLoad.tall .l-pct{right:22u;bottom:108u;font-size:40u}#nrLoad.tall .l-txt{left:22u;bottom:112u;max-width:62W}#nrLoad.tall .l-tip{left:20u;right:20u;bottom:22u;font-size:max(12px,13u)}`,
      html: () => { let q = 5, o = ''; const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) { const x = R() * 640, y = R() * 640, r = 0.7 + R() * 2.1; o += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r * 3).toFixed(1)}" fill="#ff5a1c" opacity=".16"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${R() < 0.5 ? '#ffd27a' : '#ff8a3a'}" opacity="${(0.5 + R() * 0.5).toFixed(2)}"/>`; }
        return `<div class="f-cam">${layer('beast')}<div class="f-l b-eye"><i></i></div><div class="f-l b-maw"><i></i></div>${low ? '' : `<div class="b-ember" style="background-image:${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">${o}</svg>`)}"></div>`}${layer('beast', 'a')}<div class="b-low"></div></div>${logo}
<div class="b-say f-off"><small>One knight. One dragon.</small><b>The Beast</b><b>awakes</b></div><div class="b-cred f-off">Turbo Trails<i>presents a</i>${MAPS[MAP].name}<i>picture starring</i>The Knight<i>and</i>The Shadow Dragon<i>music by</i>Your Engine</div><div class="b-bar f-off"><i></i><em><i></i></em></div>${txt}${tip}${pct('f-off')}`; } },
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
  };
  for (const k in FILMS) { const F = FILMS[k]; SCREENS[k] = { css: SCENE + F.css, html: F.html, up(root) { root.style.setProperty('--dx', F.dx); if (F.up) F.up(root); }, paint: F.paint, out: 560 }; }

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
    const b = q('.l-pct b'), n = Math.floor(shown + 0.06); if (b && b.textContent !== String(n)) b.textContent = n;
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
      rest(); const el = root, S = SCREENS[kind]; paint(1, text); if (S.full) S.full(el); const b = q('.l-pct b'); if (b) b.textContent = 100; shown = 100;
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
      const S = SCREENS[kind], g = ghost = root.cloneNode(true); g.setAttribute('aria-hidden', 'true'); g.removeAttribute('role'); g.classList.remove('wait'); g.classList.add('on'); g.style.opacity = 0.005; g.style.zIndex = 1002; g.style.pointerEvents = 'none'; document.body.appendChild(g);
      const at = (ms, f) => setTimeout(() => { if (ghost === g) f(); }, ms); at(60, () => { g.style.setProperty('--p', 1); if (S.paint) S.paint(1, g); if (S.full) S.full(g); const b = g.querySelector('.l-pct b'), t = g.querySelector('.l-txt'); if (b) b.textContent = 100; if (t) t.textContent = 'Ready'; });
      at(300, () => g.classList.add('go')); at(180 + S.out, () => { g.classList.add('out'); g.style.opacity = 0.001; }); at(S.out + 900, () => { g.remove(); ghost = null; });
    },
    rest,
    warm() {
      const k = pile()[0], list = { rev: ['map-harbor', 'map-sakura'], poster: [], crew: ['shades'], map: ['map-harbor', 'map-sakura'], manga: ['eyes', 'front', 'hand', 'full'] }[k] || (FILMS[k] ? [...(FILMS[k].bare ? [] : ['film-' + k]), ...FILMS[k].on.map(l => 'film-' + k + '-' + l)] : []);
      for (const n of list) if (!MINE || !MINE.pics[n]) { const i = new Image(); i.fetchPriority = 'low'; i.src = A + n + '.webp' + V; }
    },
  };
})();
