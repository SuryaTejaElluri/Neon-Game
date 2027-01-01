// Builds the guide pages (guides.html, power-ups.html, arena.html, game-modes.html, trails-and-crashes.html,
// garage.html, updates.html) from the content below, with the same header, footer and style as the other
// info pages (assets/pages/page.css). Run: node tools/make-pages.js   (then commit the .html files)
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const Cat = require('../js/catalog.js');                       // the items on the garage page: names, rarities and prices come from the game itself
const proper = s => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[^a-z])[a-z]/g, c => c.toUpperCase()) : s), html = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const WHAT = { bike: 'bike', outfit: 'outfit', buddy: 'companion', trail: 'light trail' };
const items = kind => `<div class="items">
${Cat.LISTS[kind].filter(x => x.id !== 'none').map(x => `<figure class="${x.rarity}">${x.swatch ? `<div class="sw" style="background:${html(x.swatch)}"></div>` : `<img src="models/thumbs/${kind}-${x.id}.webp" width="480" height="300" loading="lazy" alt="${html(proper(x.name))}, a ${WHAT[kind]} in Turbo Trails">`}<figcaption><b>${html(proper(x.name))}</b> <span>${x.rarity} &middot; ${x.price ? x.price.toLocaleString('en-US') + ' Volts' : 'free'}</span><br>${html(x.desc)}</figcaption></figure>`).join('\n')}
</div>`;
const prices = kind => { const l = Cat.LISTS[kind].filter(x => x.price).map(x => x.price); return `${Math.min(...l).toLocaleString('en-US')} to ${Math.max(...l).toLocaleString('en-US')} Volts`; }, count = kind => Cat.LISTS[kind].filter(x => x.id !== 'none').length;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], word = n => WORDS[n] || n, free = kind => Cat.LISTS[kind].filter(x => x.id !== 'none' && !x.price);
const names = l => l.map(x => html(proper(x.name))).join(', ').replace(/, ([^,]*)$/, ' and $1');

const YEAR = Object.fromEntries(Object.entries({ bike: 'colossus starfall patrol vice maharaja wyvern cryo chronos', outfit: 'viking maharaja jackal plague interceptor pulse frostking timekeeper ghostcaptain paladin' }).map(([k, l]) => [k, l.split(' ').map(id => Cat.LISTS[k].find(x => x.id === id)).filter(Boolean)]));          // what came on the last day of 2026

// Pictures: photographs of the real game (assets/guide/*.webp, 1120 x 630) and drawings (*.svg). PICS says below which heading each one goes.
const UPDATED = ['2 January 2027', '2027-01-02'], TALL = { 'arena-map': 660, 'cut-off': 575, 'corridor': 505 };
const fig = (name, alt, text) => `<figure class="shot"><img src="assets/guide/${name}.${TALL[name] ? 'svg' : 'webp'}" width="1120" height="${TALL[name] || 630}" loading="lazy" alt="${html(alt)}"><figcaption>${text}</figcaption></figure>`, duo = (...l) => `<div class="duo">\n${l.join('\n')}\n</div>`;
const CUT = fig('cut-off', 'Three drawings: ride alongside a rival, get ahead, then turn across their path so that they hit your trail', 'The cut-off in three steps. You are blue, your rival is red.');
const KNOCKOUT = fig('knockout', 'A green dragon of light winding up out of the ground where a rider was knocked out', 'A knockout on Sakura Night. Rising Dragon is one of the kill effects from the Volts Shop.');
const PICS = {
  'power-ups.html': {
    'Where power-ups appear': fig('spot', 'A rider heading for a yellow Magnet icon that floats in a beam of light', 'A Magnet waiting at one of the spots on Frozen Harbor. The beam of light shows from far away what you will get.'),
    'Speed': fig('speed', 'Speed lines at the edges of the screen and 230 km/h on the display', 'Speed on Sakura Night: 230 km/h on the display, and streaks at the edges of the screen.'),
    'Jump': fig('jump', 'A bike standing on its tail in the air in front of a temple, its blue trail behind it', 'Press Space during a Jump and you do a flip. The trail follows the bike up into the air.'),
    'Invincible': fig('invincible', 'A rider inside a see-through purple bubble', 'The bubble shows everyone that this rider cannot be stopped right now.'),
    'Trail Cutter': fig('cutter', 'A bright strip on the snow in front of a bike', 'The pulse lights up the strip it clears. Every trail inside it is gone.'),
    'Decoy': fig('decoy', 'Two identical bikes riding apart, each with a blue trail', 'Which one is the player? The copy in the back has just peeled off, and its trail is real.'),
    'Magnet': fig('magnet', 'An orange ring on the ground closing in on a rider', 'Orange rings roll in towards the rider for as long as the Magnet pulls.'),
    'Freeze': fig('freeze', 'A ring of ice running over the snow around a bike', 'The ice wave a moment after it was fired. Whoever it reaches is slow and stiff.'),
    'Light Wall': fig('wall', 'A long blue wall of light standing across the path behind a bike', 'The wall stands across the path of everyone who follows.'),
    'Blink': fig('blink', 'A rider shooting ahead in a flash of lightning, a ring of light on the floor where the bike was', 'The moment of the Blink: the ring shows where the rider was, the lightning where they went.'),
    'Homing Rocket': fig('rocket', 'A rocket climbing into the night sky, with a small picture-in-picture view of its flight', 'After the shot a small window follows the rocket all the way to its target.'),
    'Sticky Mine': fig('mine', 'A round black mine with a red glowing light next to a trail', 'A mine just after the throw. The red light means: keep your distance.'),
  },
  'weapons-guide.html': {
    'The Homing Rocket': fig('rocket', 'A rocket climbing into the night sky, with a small picture-in-picture view of its flight', 'The rocket pops up first and then dives at its target. The small window on the right shows the flight.'),
    'The Sticky Mine': fig('mine', 'A round black mine with a red glowing light next to a trail', 'A Sticky Mine on its way to the floor of Sakura Night.'),
  },
  'arena.html': {
    'The two maps': duo(fig('harbor', 'A rider on a green bike in front of snowy chalets and northern lights', 'Frozen Harbor: snow, chalets and northern lights.'), fig('sakura', 'A rider in front of a lit temple, a pagoda and a giant moon', 'Sakura Night: the temple court under the moon.')),
    'How big is it?': fig('arena-map', 'Map of the arena from above with three power-up spots, two big middle ramps, small ramps in the corners and two warp gates', 'The arena from above, drawn to scale for a race with five or six riders. Both maps share this layout.'),
    'The big middle ramps': duo(fig('ramp', 'A bike leaping off the edge of a huge stone ramp, a trail of fire behind it', 'Take-off from one of the middle ramps.'), fig('middle', 'A bike riding between two high red walls towards a power-up in a beam of light', 'Down in the gap between the two ramps, right next to the power-up spot.')),
    'Warp gates': fig('portal', 'A rider in front of a glowing red portal under a wooden gate', 'One of the two portals on Sakura Night, at the end of its ramp.'),
  },
  'game-modes.html': {
    'Quick Play': fig('quick', 'The view of a player: a bike on the snow next to a trail made of brass gear wheels, with the minimap in the corner', 'Quick Play as you see it. The trail of gear wheels on the left belongs to a rival, so stay away from it.'),
    'Teams: five against five': fig('teams', 'An enemy rider with a red outline, a red ring and a red trail', 'An enemy in a team match: red outline, red ring, red trail. Your own side has all of that in blue.'),
    'Dragon Fight: everyone together': duo(fig('dragon', 'A golden dragon breathing a wide stream of fire over the temple court', 'Its fire burns trails away. The red strip on the ground shows where it will go.'), fig('thunder', 'A violet dragon struck by a thick bolt of lightning, the moon behind it', 'The Thunder Spear sticks in the dragon and calls the lightning down on it.')) + '\n' + duo(fig('hole', 'A black hole with a glowing ring around it hanging over the back of the golden dragon', 'A Black Hole has got the dragon. It lies there until the hole falls in on itself.'), fig('dragonhead', 'The golden dragon seen from the front with its mouth wide open', 'The first of the three dragons, a little too close.')) + '\n' + duo(fig('blade', 'A rider swinging a blade of red light as long as a house at a violet dragon', 'The Light Blade: three slashes, and each one sends a wave of light.'), fig('harpoon', 'A rider holding the golden dragon on a long chain of light', 'On the Harpoon the dragon is slow and can\'t leap. Stay near it.')) + '\n' + duo(fig('tesla', 'Blue lightning jumping from a light trail to the golden dragon', 'With a Tesla Trail your own trail strikes the dragon.'), fig('orbit', 'A pillar of golden light from the sky burning a violet dragon on the ice', 'The Orbital Strike follows the dragon wherever it goes.')) + '\n' + fig('ring', 'A rider following a golden ring on the floor around a weapon', 'Ring it: once around the weapon, and you have it twice.'),
    'Core Heist: steal their core': fig('heist', 'A rider high above the snow with team mates in blue and enemies in red below', 'Core Heist from the air: friends in blue, enemies in red, and their core marked in the distance.'),
    'Arena events: storm, moon and lights out': duo(fig('storm', 'Lightning striking the snow in front of a rider in heavy rain', 'Thunderstorm: a moment after the circle appears, lightning strikes there.'), fig('dark', 'A rider with a bright headlight in a pitch-dark arena, a red glowing trail on the left', 'Lights out: headlights and trails are all you see.')) + fig('moon', 'A rider floating high above the snow inside a shield, mountains behind', 'Moon gravity: everybody jumps, high and slowly.'),
    'Survival: how long can you last?': fig('survival', 'A rival with a red outline on Sakura Night', 'In Survival everyone else is against you.'),
  },
  'trails-and-crashes.html': {
    'Your light trail': fig('wolves', 'A rider with a pack of glowing wolves running behind the bike', 'Some trails are fire, some are water, some are alive. They all follow the same rules.'),
    'Kills': KNOCKOUT,
    'Trail fights': CUT,
  },
  'garage.html': {
    'Looks, not power': fig('lobby', 'The lobby: a blue bike parked in front of a portal, with buttons for shop, inventory and game modes', 'The lobby. The Inventory and the Volts Shop are on the left.'),
    'Kill effects': KNOCKOUT,
    'The Volts Shop': fig('shop', 'The shop with a list of bikes on the left and a white winged bike on show', 'In the shop you can try everything on before you spend a single Volt. This is Seraph.'),
  },
  'beginners-guide.html': {
    'Before you start': fig('lobby', 'The lobby with the big Play button and the modes above it', 'The lobby. Choose Practice at the bottom right for your first matches.'),
    'Matches 1 and 2: learn to survive in Practice': fig('corridor', 'Two drawings: a rider caught between two trails, and a rider who leaves in time', 'The most common way to go out, and how to avoid it. You are blue.'),
    'Matches 3 and 4: ramps and portals': fig('flip', 'A bike in the middle of a backflip high above the arena', 'High above the middle ramps nothing on the ground can touch you. There is time for a flip, or even two.'),
    'Matches 5 and 6: power-ups': fig('spot', 'A rider heading for a yellow Magnet icon that floats in a beam of light', 'Ride through the ring on the ground to pick up what floats above it.'),
    'Matches 7 and 8: your first kills': CUT,
  },
  'light-bike-games.html': {
    'What Turbo Trails adds': duo(fig('first-version', 'A black screen with four neon lines that turn at right angles', 'Our own first version, from the start of December 2026: four lines on a flat grid.'), fig('ramp', 'A bike leaping off the edge of a huge stone ramp, a trail of fire behind it', 'The same idea a few weeks later, in 3D.')),
  },
  'updates.html': { 'December 29, 2026': fig('thunder', 'A violet dragon struck by a thick bolt of lightning, the moon behind it', 'The Thunder Spear, one of five new powers in the Dragon Fight.'), 'December 25, 2026': KNOCKOUT, 'December 24, 2026': fig('dragon', 'A golden dragon breathing a wide stream of fire over the temple court', 'The Dragon Fight, new on December 24.') },
};
const FIRST = { 'beginners-guide.html': '2026-12-20', 'weapons-guide.html': '2026-12-20', 'light-bike-games.html': '2026-12-20' };      // when a page came out (the others: December 12)
function withPics(file, body) {
  for (const [head, pic] of Object.entries(PICS[file] || {})) {
    let n = 0; body = body.replace(/<h2>[\s\S]*?<\/h2>\n/g, m => (m.replace(/<[^>]+>/g, '').trim() === head ? (n++, m + pic + '\n') : m)); if (n !== 1) throw new Error(`${file}: heading "${head}" found ${n} times`);
  }
  return body;
}

const NAV = [['/', 'Play'], ['how-to-play.html', 'How to Play'], ['tips.html', 'Tips'], ['guides.html', 'Guides'], ['about.html', 'About'], ['contact.html', 'Contact']];
const FOOT = [['/', 'Play'], ['how-to-play.html', 'How to Play'], ['tips.html', 'Tips'], ['guides.html', 'Guides'], ['updates.html', 'Updates'], ['about.html', 'About'], ['contact.html', 'Contact'], ['privacy.html', 'Privacy Policy']];
const GUIDE_FILES = ['beginners-guide.html', 'power-ups.html', 'weapons-guide.html', 'arena.html', 'game-modes.html', 'trails-and-crashes.html', 'garage.html', 'light-bike-games.html', 'updates.html'];

// what other sites show with a link to the page, and what search engines read about it
const share = (file, title, desc) => `<meta property="og:type" content="article">
<meta property="og:site_name" content="Turbo Trails">
<meta property="og:url" content="https://turbotrails.online/${file}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="https://turbotrails.online/assets/logo/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc, image: 'https://turbotrails.online/assets/logo/share.jpg', datePublished: FIRST[file] || '2026-12-12', dateModified: UPDATED[1], author: { '@type': 'Organization', name: 'Turbo Trails', url: 'https://turbotrails.online/about.html' }, publisher: { '@type': 'Organization', name: 'Turbo Trails', logo: { '@type': 'ImageObject', url: 'https://turbotrails.online/assets/logo/icon-512.png' } }, mainEntityOfPage: 'https://turbotrails.online/' + file })}</script>`;
function page({ file, title, desc, h1, lead, body, navOn = 'guides.html' }) {
  const nav = NAV.map(([h, t]) => `    <a href="${h}"${h === navOn ? ' class="on"' : ''}>${t}</a>`).join('\n');
  const foot = FOOT.map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6292993031372344"
     crossorigin="anonymous"></script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} – Turbo Trails</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://turbotrails.online/${file}">
<link rel="icon" type="image/png" sizes="32x32" href="assets/logo/icon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="assets/logo/icon-192.png">
<link rel="stylesheet" href="assets/pages/page.css">
${share(file, title, desc)}
</head>
<body>
<header>
  <a href="/"><img src="assets/logo/logo.png" alt="Turbo Trails"></a>
  <nav>
${nav}
  </nav>
</header>
<main>
<h1>${h1}</h1>
<p class="lead">${lead}</p>
<p class="by">By the Turbo Trails team &middot; Last updated ${UPDATED[0]}</p>
${withPics(file, body).trim()}
</main>
<footer>
  <span>&copy; 2026 <span class="gname">Turbo Trails</span></span>
  ${foot}
</footer>
<script src="config.js"></script>
<script>
// keep the game name in one place (config.js)
(function(){var n=window.GAME_CONFIG&&GAME_CONFIG.name;if(!n)return;
document.querySelectorAll('.gname').forEach(function(e){e.textContent=n;});
document.title=document.title.replace('Turbo Trails',n);})();
</script>
</body>
</html>
`;
}

const more = (skip) => `<h2>More guides</h2>
<ul>
${GUIDE_FILES.filter(f => f !== skip).map(f => `<li><a href="${f}">${PAGES.find(p => p.file === f).h1}</a></li>`).join('\n')}
<li><a href="tips.html">Tips &amp; Strategy Guide</a></li>
</ul>
<p><a class="play" href="/">Play Turbo Trails now</a></p>`;

const PAGES = [
// ------------------------------------------------------------------ power-ups
{ file: 'power-ups.html', title: 'Power-Ups Guide: Speed, Jump, Invincible, Trail Cutter, Decoy, Magnet, Ghost Trail, Freeze, Light Wall, Blink and Weapons',
  desc: 'Everything about the Turbo Trails power-ups and weapons: where they appear, how long they last, and the best moments to use Speed, Jump, Invincible, Trail Cutter, Decoy, Magnet, Ghost Trail, Freeze, Light Wall, Blink, the Homing Rocket and the Sticky Mine.',
  h1: 'Power-Ups Guide', lead: 'Ten power-ups can turn a race around: <b style="color:#ffd60a">Speed</b>, <b style="color:#39ff88">Jump</b>, <b style="color:#b77bff">Invincible</b>, <b style="color:#ff4d6d">Trail Cutter</b>, <b style="color:#36e3ff">Decoy</b>, <b style="color:#ff9b1c">Magnet</b>, <b style="color:#9b7bff">Ghost Trail</b>, <b style="color:#7fe3ff">Freeze</b>, <b style="color:#ff63d8">Light Wall</b> and <b style="color:#4db8ff">Blink</b>. Two weapons knock riders out directly: the <b style="color:#ff6a2b">Homing Rocket</b> and the <b style="color:#ff2d55">Sticky Mine</b>. This guide explains where they appear, exactly what each one does, and how good riders use them.',
  body: `
<h2>Where power-ups appear</h2>
<div class="card">
<p>Every arena has three power-up spots, all on the long line that runs through the middle of the arena. One sits right in the gap between the two big middle ramps, and the other two sit further out, one on each side. You can see a spot from far away: it is a glowing ring on the floor with a coloured beam of light and a floating icon.</p>
<p>Ride through the ring to collect what it holds. The spot then goes dark and comes back <b>8 seconds</b> later, holding something else. The powers that make your trail stronger (Magnet, Decoy, Ghost Trail and Light Wall), Freeze and Blink come up most often. Every round starts with three different ones. Watching the spots tells you what your rivals could be holding.</p>
<p>The middle spot is the most contested place in the arena. Riders reach it from both ends, and the ramps on either side make it a busy crossing. The two outer spots are quieter and safer, especially early in a round.</p>
</div>

<h2>The rules</h2>
<ul>
<li><b>One at a time.</b> You can hold a single power. Riding through another spot while you already hold one does nothing, so the spot stays for someone else.</li>
<li><b>Use it with <kbd>E</kbd>.</b> The power panel at the bottom of the screen shows what you are holding. Press <kbd>E</kbd> to fire it.</li>
<li><b>Crash and it is gone.</b> A power you have not used is lost when you crash. Holding one forever is a waste.</li>
<li><b>A power ends your spawn shield.</b> At the start of a round, and every time you come back, a shield protects you for 3.5 seconds. Fire a power earlier and you give up the rest of it.</li>
<li><b>Everyone sees it.</b> When another rider uses a power, it shows on your screen at once: a Speed rider pulls away, a Jump rider takes off, an Invincible rider glows inside a purple bubble, a Magnet rider sends orange rings rolling in, a Freeze rider lets a wave of ice roll out.</li>
</ul>

<h2><span style="color:#ffd60a">Speed</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds your bike surges up to 230 km/h, much faster than normal riding (158 km/h cruising, 187 km/h with the accelerator held). A rush of speed lines fills the screen while it lasts.</p>
<p><b>The catch:</b> the faster you go, the wider you turn. At full Speed you need far more room to change direction, so a boosted rider who runs out of open space is in real danger.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>The cut-off.</b> Ride alongside a rival, fire Speed, get a clear bike-length ahead, then turn across their path. Your trail appears right in front of them.</li>
<li><b>The escape.</b> When two trails are closing in on both sides, Speed gets you out of the gap before it shuts.</li>
<li><b>The race to a spot.</b> Two riders heading for the same power-up? The one with Speed gets there first.</li>
</ul>
</div>

<h2><span style="color:#39ff88">Jump</span></h2>
<div class="card">
<p><b>What it does:</b> your bike hops into the air for about a second. While you are high enough, trails and other bikes pass beneath you: you simply fly over them. Your own trail follows you up, and the part laid high in the air floats over other riders too, so it cannot hit them.</p>
<p><b>A useful trick:</b> you can fire Jump while you are already flying off a ramp. The new hop carries on from the height you are at, so it keeps you up longer.</p>
<p><b>With a flip:</b> there is just enough time for one. Press <kbd>Space</kbd> right after you take off.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>The emergency exit.</b> Boxed in with a wall straight ahead? Jump over it. This is the power that saves the most lives, so many good riders keep it for exactly this moment.</li>
<li><b>Crossing a busy area.</b> Hop over a tangle of trails to reach open space on the other side.</li>
</ul>
<p><b>Timing:</b> fire it just before you reach the wall, not too early. The hop is short, so if you jump a long way out, you can come down right on top of the trail you wanted to clear.</p>
</div>

<h2><span style="color:#b77bff">Invincible</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds you are wrapped in a glowing purple bubble and trails cannot stop you. You can ride straight through any wall, and riding into another bike will not crash you either.</p>
<p><b>What it does not do:</b> the arena barrier still bounces you back, and your own trail still counts as a wall for everyone else. When the 4 seconds end, you are as fragile as anyone, so plan where you will be when the bubble fades.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Break out.</b> Trapped in a pocket of trails? Ride straight out through the side.</li>
<li><b>Hunt.</b> Chase a rival without fearing their trail, get in front of them, and cut them off before the bubble ends.</li>
<li><b>Take the middle.</b> The centre spot is dangerous. Invincible lets you cross it while others are cautious.</li>
</ul>
</div>

<h2><span style="color:#ff4d6d">Trail Cutter</span></h2>
<div class="card">
<p><b>What it does:</b> fires a red pulse straight ahead that erases every trail in a strip in front of you, about 34 metres long and 9 metres wide. It works on any trail, rivals' and your own. The erased pieces are gone for good, so the gap stays open for everyone.</p>
<p><b>One shot:</b> each Trail Cutter you pick up fires a single pulse, so don't waste it on open ground. If you crash before using it, it's gone.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Escape a trap.</b> Boxed in with a wall straight ahead? Fire the Cutter just before you reach it and ride through the hole.</li>
<li><b>Open a short cut.</b> Cut through a long wall instead of riding all the way around it.</li>
</ul>
<p><b>Timing:</b> the strip starts at your bike and reaches 34 metres ahead, so you can fire it a little early, but not from far away. Remember your rivals can use the same hole.</p>
</div>

<h2><span style="color:#36e3ff">Decoy</span></h2>
<div class="card">
<p><b>What it does:</b> a copy of your bike peels off to the more open side and rides on its own for 8 seconds, repeating the steering you did in the last few seconds. It looks exactly like you and shows on the minimap.</p>
<p><b>Its trail is real.</b> Any other rider who hits the decoy's trail crashes, and the kill counts for you. You can ride straight through your own decoy's trail, and the decoy rides through yours. It turns away from the barrier and ramps, and vanishes early only if it hits someone else's trail.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Shake a chaser.</b> Fire it when someone is right behind you, then turn hard the other way. They have to guess which one is really you.</li>
<li><b>Bluff.</b> A rider who thinks you are coming at them may turn away and give you room.</li>
<li><b>Build a wall.</b> The decoy's trail kills, so send it across a rival's path and close the gap from the other side.</li>
</ul>
</div>

<h2><span style="color:#ff9b1c">Magnet</span></h2>
<div class="card">
<p><b>What it does:</b> for 3 seconds, every rider within about 65 metres is pulled hard toward the trail right behind you. The pull is strongest close up, and a rider who does not fight it is dragged into your trail in about a second and a half. Their screen flashes MAGNET PULL, and they have to steer against it.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Drag a rival into your trail.</b> Fire it when someone is riding close beside you or just behind you.</li>
<li><b>Break a cut-off.</b> A rival trying to get in front of you gets pulled back toward your tail instead.</li>
</ul>
<p><b>If it is used on you:</b> steer away firmly for the full 3 seconds and do not ride straight. The pull ends as soon as you are out of range, or when you jump or turn invincible.</p>
</div>

<h2><span style="color:#9b7bff">Ghost Trail</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds, the trail you lay is invisible on everyone else's screen. It is still a real wall: anyone who rides into it crashes, and the kill is yours. On your own screen it looks normal, so you know where it is. It isn't on the minimap either.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Lay a trap.</b> Cut across the path a rival is about to take. They see open space.</li>
<li><b>Box someone in.</b> Ride around a rival who thinks the way out is clear.</li>
</ul>
<p><b>If it is used on you:</b> watch where the rider goes while the badge above them shows the ghost. A trail is always right behind a bike, even when you can't see it.</p>
</div>

<h2><span style="color:#7fe3ff">Freeze</span></h2>
<div class="card">
<p><b>What it does:</b> a wave of ice rolls out all around you, 44 metres in every direction. Every rival it reaches is frozen for almost 3 seconds: slow, and hardly able to turn. Ice crusts over the edge of their screen.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Close the box.</b> Freeze a rival, then ride once around them. They can't get out in time.</li>
<li><b>Stop a chase.</b> Someone right behind you? Freeze them and ride away, or turn across their path.</li>
</ul>
<p><b>If it is used on you:</b> the wave rolls along the floor. Be in the air when it arrives (a ramp or Jump will do) or be Invincible, and it does nothing.</p>
</div>

<h2><span style="color:#ff63d8">Light Wall</span></h2>
<div class="card">
<p><b>What it does:</b> a wall of light shoots out behind your back wheel, 26 metres to the left and 26 metres to the right, and stands for 4 and a half seconds. It is a real trail: whoever rides into it is out, and the kill is yours. You ride through it safely.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Shake a chaser.</b> A rival on your heels has a wall in front of them, and it is too wide to steer around at the last moment.</li>
<li><b>Shut a gap.</b> Fire it as you ride through a narrow way out, and nobody follows.</li>
</ul>
<p><b>If it is used on you:</b> keep some distance to the bike you hunt, or jump over the wall.</p>
</div>

<h2><span style="color:#4db8ff">Blink</span></h2>
<div class="card">
<p><b>What it does:</b> you vanish in a flash of lightning and come out 36 metres further on, in the same moment and in the same direction. Whatever stands in between does not matter: you go straight through every trail. Your own trail has a gap there, and for half a second nothing can hurt you where you come out.</p>
<p>The game looks for room. If a trail, a ramp or a portal is right at the end of the jump, you come out a little sooner or a little further on. Right in front of the barrier there is no room at all: then you keep the power.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Walk through a wall.</b> A rival has shut the box around you? Turn towards open ground and blink out of it.</li>
<li><b>Overtake and cut off.</b> You ride beside a rival. Blink, and you are 36 metres ahead: turn across their path.</li>
<li><b>Lose a chaser.</b> Blink through a trail that they have to ride around.</li>
</ul>
<p><b>If it is used on you:</b> the lightning shows exactly where the rider went. Look at its end, not at where they were.</p>
</div>

<h2>Weapons</h2>
<p>Weapons come up in the same spots as the power-ups, but trails decide most races: about one item in nine is a Sticky Mine, and a Homing Rocket is <b>rare</b>. Expect about one in a whole match, and never at the start of a round. They follow the same rules: you hold one at a time, fire it with <kbd>E</kbd>, and lose it if you crash. A weapon kill counts exactly like a trail kill, bounty and crown included. Invincible and the spawn shield protect you from all of them.</p>

<h2><span style="color:#ff6a2b">Homing Rocket</span></h2>
<div class="card">
<p><b>What it does:</b> keep a rider in front of you for a moment and a reticle closes in on them. When it turns red and says LOCKED, press <kbd>E</kbd>. The rocket pops up, chases them above the trails and dives in for the kill. A rocket cam in the corner of your screen follows it all the way.</p>
<p><b>The catch:</b> the rocket turns more slowly than a bike. A sharp turn at the right moment makes it overshoot, and it has to loop around. During the dive, a trail in its way blows it up.</p>
<p><b>If it is used on you:</b> your screen edges glow red, an arrow shows where the rocket is coming from, and the distance counts down. Turn hard just before it reaches you, or use Jump or Invincible.</p>
</div>

<h2><span style="color:#ff2d55">Sticky Mine</span></h2>
<div class="card">
<p><b>What it does:</b> two mines, thrown up and back. A mine sticks to the first thing it touches: the floor, a ramp, the fence, or a rider. On the ground it arms after a moment and blows up when anyone rides close, you included. The blast knocks out everyone nearby and burns holes in the trails around it.</p>
<p><b>Stuck to a rider:</b> it goes off 1.5 seconds later. If it lands on you, your screen counts down. Only Invincible can save you.</p>
</div>

<h2>Quick comparison</h2>
<div class="card">
<table>
<tr><td><b style="color:#ffd60a">Speed</b></td><td>4 seconds · up to 230 km/h · wider turns · best for attacking and racing to spots</td></tr>
<tr><td><b style="color:#39ff88">Jump</b></td><td>About 1 second in the air · fly over trails and bikes · best as an emergency escape</td></tr>
<tr><td><b style="color:#b77bff">Invincible</b></td><td>4 seconds · ride through trails and bikes · barrier still bounces you · best for breaking out and hunting</td></tr>
<tr><td><b style="color:#ff4d6d">Trail Cutter</b></td><td>One use · erases trails in a strip 34 m ahead · best for escaping traps</td></tr>
<tr><td><b style="color:#36e3ff">Decoy</b></td><td>8 seconds · a copy of you rides off · its trail kills rivals (the kill is yours) · you pass through it safely</td></tr>
<tr><td><b style="color:#ff9b1c">Magnet</b></td><td>3 seconds · pulls riders within 65 m hard toward your trail · best for close fights</td></tr>
<tr><td><b style="color:#9b7bff">Ghost Trail</b></td><td>4 seconds · your trail is invisible to everyone else but still kills · best for traps</td></tr>
<tr><td><b style="color:#7fe3ff">Freeze</b></td><td>Reaches 44 m · rivals are slow and stiff for almost 3 seconds · best before you box someone in</td></tr>
<tr><td><b style="color:#ff63d8">Light Wall</b></td><td>26 m to each side behind you · stands 4.5 seconds · kills like a trail · best against chasers</td></tr>
<tr><td><b style="color:#ff6a2b">Homing Rocket</b></td><td>Rare · 1 rocket · lock on, then fire · chases its target and dives in · a sharp turn can shake it</td></tr>
<tr><td><b style="color:#ff2d55">Sticky Mine</b></td><td>2 mines · stick where they land (or to a rider) · big blast when someone comes close</td></tr>
</table>
</div>
` },

// ------------------------------------------------------------------ arena
{ file: 'arena.html', title: 'Arena Guide: Maps, Ramps, Warp Gates and the Barrier',
  desc: 'A tour of the Turbo Trails arena: the two maps, how big it is, the giant middle ramps, the corner ramps, the warp gates, the bouncing barrier and the best routes for every stage of a round.',
  h1: 'Arena Guide', lead: 'Knowing the arena is half the battle. This guide walks through the two maps, the size of the arena, its ramps, its barrier and how riders use each part of it.',
  body: `
<h2>The two maps</h2>
<div class="card">
<p>There are two maps. They look nothing alike, but they play exactly the same: the same square arena, the same ramps and portals in the same places, the same three power-up spots. Whatever you learn on one works on the other.</p>
<ul>
<li><b>Frozen Harbor:</b> a snowed-in fjord at night, with frozen ponds in the snow, high white mountains and curtains of northern lights above. Your back tyre throws up powder as you ride.</li>
<li><b>Sakura Night:</b> the stone court of an old temple under a giant moon. Paper lanterns drift up into the sky, cherry petals whirl up behind your wheels, and each portal stands under a great red gate.</li>
</ul>
<p>Every side of a map has a landmark of its own, so a glance at the horizon tells you which way you're heading.</p>
<ul>
<li><b>On Frozen Harbor</b> the harbor is in the north: a tall ship stuck in the ice under the moon, painted houses and the lighthouse. The village is in the south, with its church and a giant fir full of lights. Behind the west portal a cable car climbs the ski slope, and behind the east portal stands the blue wall of a glacier.</li>
<li><b>On Sakura Night</b> the great temple and the moon are in the north. A path of red gates climbs the hill behind each portal in the west and the east. In the south stands a giant old cherry tree hung with lanterns.</li>
</ul>
<p><b>Choosing a map:</b> in Practice and With Friends you pick it before you start, and the lobby turns into the map you're looking at. The host of a room can switch with the <b>Change</b> button. Quick Play rolls a new map at random for every match. Low graphics shows only a few snowflakes and petals.</p>
</div>

<h2>How big is it?</h2>
<div class="card">
<p>The arena grows with the number of riders, so a small match never feels empty and a full one never feels cramped:</p>
<table>
<tr><td>2 to 3 riders</td><td>424 metres across</td></tr>
<tr><td>4 riders</td><td>492 metres across</td></tr>
<tr><td>5 to 6 riders</td><td>560 metres across</td></tr>
<tr><td>Practice</td><td>680 metres across, extra room to learn in</td></tr>
</table>
<p>At normal cruising speed you cross the smallest arena in about ten seconds. The minimap in the bottom-right corner shows the whole arena, every rider and every power-up spot, so glance at it often.</p>
</div>

<h2>The big middle ramps</h2>
<div class="card">
<p>The centre of the arena is the landmark everyone remembers: two huge ramps facing each other across a 30-metre gap, packed snow at Frozen Harbor and temple stone on Sakura Night. Their high lips stand 9 metres tall with a glowing edge, so you can see exactly where the jump is.</p>
<p>Ride straight up either ramp and the lip kicks you up to at least 137 km/h, then launches you across the gap and over the other ramp. The flight is short and sharp: about a second and a half, peaking around 13 metres above the ground. That is enough for a flip or two. While you are that high, trails and bikes below cannot touch you, which makes the middle ramps the biggest escape route in the arena. Land clean and you get a short burst of speed.</p>
<ul>
<li><b>Go up the slope, not the side.</b> The tall sides and the high front faces of the ramps are solid. Ride into them and you bounce off.</li>
<li><b>Look before you leap.</b> Where you land is decided the moment you leave the lip. A jump into a crowded area can drop you straight into trouble.</li>
<li><b>The gap is a power-up spot.</b> One of the three power-ups sits right between the two lips, so the middle is always busy.</li>
</ul>
</div>

<h2>The corner ramps</h2>
<div class="card">
<p>Each corner has a smaller pair of ramps, facing along the diagonal toward the middle. Their lips are 3 metres high and the hop lasts about a second. They are perfect for slipping over a single trail when a rider is chasing you into a corner, which is exactly where the barrier makes you most vulnerable.</p>
</div>

<h2>Warp gates</h2>
<div class="card">
<p>Two portals face each other across the arena, one against the middle of the west fence and one against the east fence: big rings with a swirling vortex inside, icy blue between crystals at Frozen Harbor, deep pink between red and gold on Sakura Night. Each portal stands on a solid platform, and a ramp runs up to it from the arena. The platform is closed on every side, so you bounce off it like the barrier, and the only way into a ring is the jump off its ramp. Fly through and you come out of the ring on the opposite fence, still in the air, heading back into the arena, and land about 50 metres in.</p>
<p>The ramp lines you up with the ring as you take off, so any jump from it goes through. Your trail breaks at the gate: the trail you left before the ring stays where it was, and a new one starts at the far ring. Nobody can crash on the jump in between. Gates are a great escape when you are boxed in against the fence, and a sneaky way to appear behind a rival.</p>
</div>

<h2>The barrier</h2>
<div class="card">
<p>A glowing barrier runs around the whole arena. It is not deadly: ride into it and you bounce back toward the centre, losing some speed. Right after a hard bounce your own trail is harmless for a moment, so you will not crash into the wall of light you just laid along it.</p>
<p>The danger of the barrier is that it limits where you can turn. A rider who chases you along the edge can trap you between their trail and the barrier. Keep some distance from the edge unless you are using it on purpose.</p>
</div>

<h2>Reading the arena in a round</h2>
<div class="grid">
<div class="card"><b>The start</b><br>Riders spawn spread around the arena, facing in. Most head for the middle. Taking a quieter outer lane first, and grabbing an outer power-up, is usually the safer opening.</div>
<div class="card"><b>The middle game</b><br>Trails fade after a few seconds, so the arena keeps opening up again. Use the minimap to find the emptiest region and move there before it fills.</div>
<div class="card"><b>The final duel</b><br>With two riders left, control the centre: the ramps and the middle power-up give you two ways out, while your rival has to commit to one side.</div>
</div>
` },

// ------------------------------------------------------------------ modes
{ file: 'game-modes.html', title: 'Game Modes: Quick Play, Teams, Dragon Fight, Core Heist and Survival',
  desc: 'How Turbo Trails matches work: Quick Play rounds, Teams with five against five, the Dragon Fight, private rooms with Kills, Timer or Core Heist, the Crown, joining a match in progress, Practice against AI riders and Survival.',
  h1: 'Game Modes', lead: 'Turbo Trails has many ways to play: Quick Play for an instant match, Teams for five against five, the Dragon Fight where everyone rides together, private rooms for playing with friends (Core Heist included), and Practice for learning on your own or for a run in Survival. Here is how each one works.',
  body: `
<h2>Quick Play</h2>
<div class="card">
<p>Choose <b>Quick Play</b> in the lobby, press <b>Play</b>, and you are placed in an open public room. When the race starts, any empty seats are filled with computer-controlled riders, so there are always six bikes in the arena.</p>
<p><b>How a match is won:</b> Quick Play is played in <b>rounds</b>. Everyone starts together after a 3-2-1 countdown. When you crash, you are out for the rest of that round and watch the others. The last rider still riding wins the round. The first rider to win <b>5 rounds</b> wins the match.</p>
<p>Because one crash ends your round, Quick Play rewards careful riding: staying alive matters more than chasing kills.</p>
</div>

<h2>Teams: five against five</h2>
<div class="card">
<p>Choose <b>Teams</b> in the lobby and press <b>Play</b>. Ten riders, two teams of five, and computer riders take the seats that stay empty. The teams line up face to face, and it is played in rounds: the last team with somebody still riding wins the round, and the first team to win <b>5 rounds</b> wins the match.</p>
<p><b>Blue is safe, red is danger.</b> On your screen your own team is always blue and the other team is always red. (They see it the other way round: for them, they are the blue ones.) Every trail keeps its own pattern, only its colour changes, so you never have to guess whose wall is in front of you.</p>
<div class="grid">
<div class="card"><b style="color:#5db4ff">&#9670; Your team</b><br>Blue trails are see-through and harmless: ride right through them, your own trail included. Bumping into a teammate does nothing, and neither do their mines and decoys.</div>
<div class="card"><b style="color:#ff5a68">&#9660; The enemy</b><br>Red trails are solid. Touch one and you are out for the round, and so is any enemy who touches a blue one.</div>
</div>
<ul>
<li><b>Signs over every rider:</b> a blue diamond for a teammate, a red triangle for an enemy. The minimap uses the same two signs.</li>
<li><b>Arrows at the edge of the screen</b> show where your teammates are when you can't see them, and how far away.</li>
<li><b>Powers know the difference:</b> a Homing Rocket only looks for enemies, a Magnet only pulls enemies, and a Trail Cutter leaves your own team's trails standing.</li>
<li><b>If you crash</b> you watch a teammate until the round is decided.</li>
<li><b>If somebody leaves,</b> a computer rider takes over after a few seconds, so the teams stay even. If they come back, they get their seat back.</li>
</ul>
<p>You can play Teams with friends too, or in Practice: pick <i>Teams</i> when you create the room or start the practice match, and choose how many ride on each side: 3, 4, 5 or 6. The arena grows with the number of riders.</p>
</div>

<h2>Dragon Fight: everyone together</h2>
<div class="card">
<p>Choose <b>Dragon</b> in the lobby and press <b>Play</b>. All six riders are on the same side, and your enemy is a giant dragon that comes down from the sky. Computer riders take the seats that stay empty, so you can always start.</p>
<p><b>Eleven weapons, and your trails.</b> Five spots in the arena hand them out. Turn towards the dragon until the sight sits on it, then press <b>E</b>. You aim at what you look at, so with the mouse you can shoot sideways or back as well. Your trails can't hurt you or your friends, but every trail the dragon runs into hurts it, and it gets shorter with its health.</p>
<ul>
<li><b>Cannon:</b> three quick shots, 30 damage each.</li>
<li><b>Homing Rocket:</b> 80 damage, and it finds the dragon by itself.</li>
<li><b>Missile Swarm:</b> eight small missiles with one press. They fan out and strike it from head to tail, 17 damage each.</li>
<li><b>Gatling:</b> two long bursts of twenty shots, 4 damage each. It keeps firing at the spot you aimed at.</li>
<li><b>Thunder Spear:</b> it sticks in the dragon (25 damage) and calls four bolts of lightning down on it, 30 each. Every bolt makes the dragon stumble.</li>
<li><b>Comet:</b> for three seconds you burn, you are faster, and nothing can hurt you. Ride right through the dragon: 150 damage, or twice that through its head, and then its fire goes out too.</li>
<li><b>Light Blade:</b> a sword of light as long as a house. Three slashes, and each one sends a wide wave of light at the dragon: 42 damage, or twice that on its head.</li>
<li><b>Tesla Trail:</b> for seven seconds lightning jumps from your own trail to every part of the dragon that comes near it, about four times a second, 9 damage each. Ride around it, not away from it.</li>
<li><b>Black Hole:</b> a slow dark ball. Where it hits, a black hole opens and holds the dragon for more than three seconds, then it falls in on itself: 30 and 90 damage, and the dragon is stunned while it lasts.</li>
<li><b>Harpoon:</b> a chain of light between you and the dragon. While it holds, the dragon is slow, it can't leap over trails, breathe fire or fly up, and every pull costs it 9. Farther away than 130 metres, the chain snaps.</li>
<li><b>Orbital Strike:</b> you mark the dragon, and a second later a pillar of light comes down from the sky and follows it: 166 damage if you count it all.</li>
</ul>
<p><b>Ring it.</b> Ride once around a weapon without touching it, and you have it <b>twice</b>: six cannon shots instead of three, two black holes instead of one. A golden ring on the floor shows you the way and fills up while you ride. It is as wide as your bike turns at full speed, so you can simply hold the key and follow it. No time? Then ride straight through and take the weapon once. Only the one in the gap between the two big ramps can't be ringed.</p>
<div class="grid">
<div class="card"><b>Your trails hurt it</b><br>120 for every trail it runs into, or 240 for a <b>brave cut</b> right in front of its nose, with a trail less than a second old. Every hit costs it a piece of its tail.</div>
<div class="card"><b>What hurts you</b><br>Its bite, its long body, its fire, and its dive from the sky. A jump off a ramp takes you over its body.</div>
</div>
<ul>
<li><b>It leaps.</b> A trail it sees in time, it leaps over. After that it is <b>tired</b> for a few seconds and can't leap: the bar at the top turns green. That is the moment to cut it off.</li>
<li><b>It breathes fire.</b> First it throws its head up and a red fan lights up on the floor. You have one second to get out. The fire reaches 46 metres and burns trails away too.</li>
<li><b>It shoots forward to bite</b> when it is close behind you. At full speed (hold <b>W</b>) you get away.</li>
<li><b>The Dragon cam,</b> a small picture on the right, shows you what is coming after you, and the flight of your own rocket (with High graphics).</li>
</ul>
<p><b>Three moments that decide the fight:</b></p>
<ul>
<li><b>The weak spot.</b> Now and then a patch on its body glows green for about five seconds. A rocket there does <b>three times</b> the damage. Hold your aim on it until the sight says <i>Weak spot</i>.</li>
<li><b>Trap and blast.</b> Box the dragon in with trails on all sides, or catch it in a Black Hole, and it is <b>stunned</b> for a few seconds. Now cannon and Gatling do <b>three times</b> the damage.</li>
<li><b>The sky.</b> At half its health the dragon flies up and circles over the arena, where no trail reaches it. All weapon spots fill up at once: shoot it down together. If you do, it crashes and lies there stunned. If time runs out, it dives at one of you. The red circle shows where: get out of it. A dragon on the Harpoon can't take off until the chain is gone.</li>
</ul>
<p>The last blow of every fight is shown once more in slow motion, whoever lands it.</p>
<p><b>How a match is won:</b> beat three dragons, one after the other. The <b>Golden Dragon</b> has 2400 health, the <b>Ice Dragon</b> 3200 and the <b>Shadow Dragon</b> 4000, and each one is faster than the last. With fewer than six riders they have less health, so two friends have a fair fight as well. For every dragon your team has <b>10 lives</b>, and 2 more for each further person who rides with you. Every knockout costs one, and whoever is knocked out is back after 4 seconds. When the lives are gone, the dragon wins.</p>
<p>You can fight the dragon with friends, or in Practice: pick <i>Dragon</i> when you create the room or start the practice match. Friends can come in with the code while the fight is on.</p>
</div>

<h2>Private rooms</h2>
<div class="card">
<p>Choose <b>With Friends</b> in the lobby and press <b>Create Room</b> to make your own room. You get a four-letter code. Share it with friends: they choose With Friends too, and type it under <i>Got a friend's code?</i> to join. A room holds up to <b>6 riders</b>, or up to 12 in Teams and Core Heist. </p>
<p><b>Computer riders sit down only where the host puts them.</b> Press <b>+ AI</b> on an empty seat to add one, or <b>Fill empty seats with AI</b> to fill the room. A seat nobody fills stays empty. When a friend comes in and everything is taken, a computer rider makes room.</p>
<p>Want more riders? The host can flip the big switch in the room from <b>Friends only</b> to <b>Open to everyone</b>. Quick Play riders can then drop into the empty seats until you switch it back.</p>
<p>The player who created the room is the <b>host</b>. The host picks the match type, presses Start when everyone is ready, and is in charge during the race too (see below).</p>
<p>Private rooms use <b>respawns</b>: when you crash you come back into the arena about 2.5 seconds later, protected by a shield for 3.5 seconds. Every crash into another rider's trail gives that rider a kill. There are two match types:</p>
<div class="grid">
<div class="card"><b>Kills</b><br>The first rider to reach the kill target wins. The host chooses 5, 10, 15 or 20 kills.</div>
<div class="card"><b>Timer</b><br>Ride for a set time: 3, 5 or 10 minutes. The rider with the most kills when the clock reaches zero wins.</div>
</div>
<p><b>Teams in your room:</b> switch the room to <i>Teams</i>, choose the size (2 to 6 on a side), and everybody gets a side. The sides don't have to be equal: 2 against 3 is fine, and you can give the smaller side a computer rider. Press <b>Join this team</b> to change sides; the host can also move riders, or let two riders change places when a team is full. The kills of all riders of a team count together, for the kill target as well as on the clock.</p>
<p><b>Joining late:</b> a friend who arrives after the race has started can still join a Kills or Timer match with the room code, as long as there is a free seat. They see the arena exactly as it is and ride in a moment later.</p>
</div>

<h2>Core Heist: steal their core</h2>
<div class="card">
<p>Core Heist is played in your own room: choose <b>With Friends</b>, <b>Create Room</b>, then <b>Core Heist</b>. Two teams of up to 6 riders, with as many computer riders as you like. Each team has a base with a glowing core.</p>
<ul>
<li><b>Steal it.</b> Ride into the enemy's base and up to their core. It floats above your bike now, and everybody can see it.</li>
<li><b>Bring it home.</b> Carry it back to your own base and your team has a point. With a core on board you are a little slower.</li>
<li><b>Stop the thief.</b> Knock out whoever carries your core and it falls to the floor. Touch it and it is back home at once; the thief's friends can pick it up again too. If nobody comes, it goes home by itself after 14 seconds.</li>
<li><b>Blue is safe, red is danger,</b> as in Teams. Whoever crashes is back a moment later, near their own base.</li>
</ul>
<p>The host picks the goal: the first team with 2, 3 or 5 cores, or the most cores when the clock runs out.</p>
</div>

<h2>The host is in charge</h2>
<div class="card">
<p>In private rooms and in Quick Play, one rider is the host: whoever opened the room. During a race the host can press <b>Esc</b> (or <b>P</b>) to <b>pause it for everyone</b>. Bikes, trails, rockets, mines, respawns and the match clock all freeze, and every rider sees who paused. When the host resumes, a 3-2-1 countdown runs on every screen and the race goes on exactly where it was.</p>
<ul>
<li><b>Restart match:</b> everyone starts again from zero.</li>
<li><b>End race:</b> everyone goes back to the room.</li>
<li><b>Remove a rider:</b> they go back to the menu and can't come back into that room. This also works in the room list before the race.</li>
</ul>
<p>A pause doesn't last forever: after 10 minutes in a private room, or 2 minutes in Quick Play, the race goes on by itself. It also goes on if the host closes the game. For everyone else, <b>Esc</b> opens a menu while the race keeps going.</p>
</div>

<h2>The Crown</h2>
<div class="card">
<p>In Kills and Timer matches, the rider in the lead wears a glowing gold <b>crown</b>. You can spot them by the crown and its faint beam of light above their bike, by the crown next to their name on the scoreboard, and by the gold ring around their dot on the minimap.</p>
<p>Knocking out the crown holder is worth <b>one extra kill</b>, so 2 instead of 1, and the crown moves to you. Otherwise the crown goes to whoever has the most kills; on a tie, it stays where it is. A banner tells everyone when the crown changes hands.</p>
<p>The crown turns the leader into a target. If you have it, ride carefully: everyone is hunting you. If you are behind, catching the leader is the fastest way back into the match. In Teams the crown is worth 2 kills to the other team, so protect a teammate who wears it.</p>
</div>

<h2>Arena events: storm, moon and lights out</h2>
<div class="card">
<p>Once in every match something happens to everybody at the same time. A banner announces it three seconds before, and a small bar below the clock shows how long it lasts. It is one of three:</p>
<ul>
<li><b>Thunderstorm.</b> It gets dark and it pours. Circles appear on the floor, often right where somebody is heading, and a moment later lightning strikes there. Whoever is still inside is out, and it burns a hole into every trail it hits. Invincible, Blink and the spawn shield protect you.</li>
<li><b>Moon gravity.</b> For 18 seconds everyone can jump: press <kbd>Space</kbd>, as often as you like. You fly high and slowly over every trail. Press it again in the air and you do a flip. Watch where you come down.</li>
<li><b>Lights out.</b> The lights flicker and go out, and the map goes dark with them. You see what your headlight shows, the lamps of the other riders, and the glow of the trails. Computer riders see less as well.</li>
</ul>
<p>Arena events come in Quick Play, Teams, Practice and private rooms with Kills or Timer. The Dragon Fight, Core Heist and Survival have enough going on without them.</p>
</div>

<h2>Practice</h2>
<div class="card">
<p><b>Practice</b> is a private match against five computer riders, right in your browser. It is the best place to learn the controls, try the ramps and test each power-up without pressure.</p>
<ul>
<li>It plays in rounds, like Quick Play: last rider standing wins the round, first to 5 rounds wins.</li>
<li>Or choose <i>Teams</i>: you and your computer teammates against the others, 3 to 6 riders on each side.</li>
<li>Or choose <i>Dragon</i>: you and five computer riders against the three dragons.</li>
<li>The arena is extra large (680 metres across), so there is room to experiment.</li>
<li>If you crash early, the rest of the round plays out faster so you are not left waiting.</li>
<li>Opening the settings pauses a practice match. (Online races keep going, since other people are riding.)</li>
</ul>
</div>

<h2>Survival: how long can you last?</h2>
<div class="card">
<p>You find <b>Survival</b> in Practice. You are alone against wave after wave of computer riders. Knock all of them out with your trail, and the next wave comes with more of them, faster and smarter.</p>
<ul>
<li><b>Three hearts.</b> Every crash costs one. When the last one is gone, the run is over.</li>
<li><b>An upgrade after every wave.</b> Three cards, and you pick one of them: a longer trail, a faster bike, tighter turns, an extra heart, armour, powers that work twice, and more. There are twelve, and good ones can be taken again.</li>
<li><b>A boss every fifth wave,</b> with hearts of its own and one power it uses over and over. The first one is The Hunter, then comes the Ice Queen.</li>
</ul>
<p>Your best wave is kept in your browser. The upgrades count only for this run: outside Survival every bike rides the same.</p>
</div>

<h2>Starting a race</h2>
<div class="card">
<p>When a race starts, a loading screen appears while the game loads every rider's bike and prepares the graphics. The countdown only begins once every player's game is ready, so nobody starts the race still loading. If someone is slow, the ready players see who they are waiting for.</p>
<p>If your connection drops in the middle of a race, the game reconnects by itself and puts you back in the same room. You ride again after the normal respawn wait.</p>
<p><b>Closed the browser by mistake?</b> Open the game again within five minutes and it takes you straight back into your match, on your own seat with your points. Until then a computer rider keeps it warm. If you leave with <i>Quit to lobby</i>, the game doesn't bring you back.</p>
</div>

<h2>Which mode should I play?</h2>
<table>
<tr><td><b>New to the game</b></td><td>Start with Practice, then try Quick Play.</td></tr>
<tr><td><b>Playing with friends</b></td><td>Create a room. Kills for a quick match, Timer for a longer session.</td></tr>
<tr><td><b>Like to win together</b></td><td>Teams: four teammates to rely on, and your own trail can't hurt you.</td></tr>
<tr><td><b>Playing with a big group</b></td><td>Core Heist in your own room, up to six on each side.</td></tr>
<tr><td><b>On your own, up for a challenge</b></td><td>Survival: how many waves can you beat?</td></tr>
<tr><td><b>Want an adventure</b></td><td>Dragon Fight: everyone on the same side against something very big.</td></tr>
<tr><td><b>Want a challenge</b></td><td>Quick Play: one life per round makes every decision count.</td></tr>
</table>
` },

// ------------------------------------------------------------------ trails & crashes
{ file: 'trails-and-crashes.html', title: 'Rules: Light Trails, Crashes and Kills',
  desc: 'The exact rules of Turbo Trails: how long light trails last, what makes you crash, how kills and crown kills are counted, close calls, the kill cam, spawn shields, jumps over trails and fair play online.',
  h1: 'Light Trails, Crashes and Kills', lead: 'The whole game is built on one idea: every bike leaves a wall of light, and walls end runs. This page explains the exact rules, so you always know why a crash happened.',
  body: `
<h2>Your light trail</h2>
<div class="card">
<p>Every bike lays a glowing ribbon of light behind it as it rides. The ribbon is solid: it is a wall for everyone, including you.</p>
<p><b>Trails fade.</b> A piece of trail lasts about <b>5 seconds</b> and then disappears from its far end. So every bike drags a wall roughly as long as the distance it covers in five seconds, and the arena keeps opening up as old trail fades away. Faster riders leave longer walls.</p>
<p><b>Out means out.</b> When a rider is knocked out, the trail goes too: it burns away from its old end to the place of the crash, within one second.</p>
<p>Trails come in many looks (fire, water, rock, liquid metal, a pack of wolves, a dragon and more), but the look is only decoration. Every trail is the same wall in the game, so none gives an advantage: what ends your run is the line in the middle, not the flames or the foam at the edges.</p>
</div>

<h2>What makes you crash</h2>
<ul>
<li><b>Riding into any trail.</b> The front of your bike touching any wall of light ends your run. That includes other riders' trails and your own.</li>
<li><b>Riding into another bike.</b> Two bikes that touch both crash.</li>
</ul>
<p>And what does <i>not</i> crash you:</p>
<ul>
<li><b>The barrier.</b> The arena edge bounces you back. For a short moment after a hard bounce, your own trail is harmless, so you will not hit the trail you laid right along the barrier.</li>
<li><b>Ramp sides.</b> The tall sides and fronts of ramps are solid, but they bounce you off instead of ending your run.</li>
<li><b>Trails below you in the air.</b> While you are high up in a jump, trails and bikes underneath cannot touch you. In the same way, trail laid high up in a jump floats over other riders: they ride underneath it.</li>
<li><b>Your own team, in Teams matches.</b> Every blue trail is harmless to you, your own included, and so are your teammates' bikes, mines and decoys. Only red can knock you out. See <a href="game-modes.html">Game Modes</a>.</li>
<li><b>Any trail at all, in the Dragon Fight.</b> There only the dragon has to be afraid of trails. Its head, its body and its fire are what knocks you out.</li>

<h2>Kills</h2>
<div class="card">
<p>If you crash into another rider's trail, that rider gets the kill. The kill feed in the top-right corner shows it as <i>Killer ✕ Victim</i>. Crashing into your own trail, or into another bike, counts as a crash with no kill for anyone.</p>
<p>In Kills and Timer matches, kills are the score. In Quick Play and Practice, rounds are the score, but kills are still counted and shown on the scoreboard.</p>
<p><b>Crown kills:</b> in Kills and Timer matches, knocking out the rider who wears the crown counts as 2 kills, and the kill feed marks it with a crown and +2. See <a href="game-modes.html">Game Modes</a> for how the crown works.</p>
<p><b>Bounty:</b> knock out 3 riders in a row without crashing and there's a bounty on you. A red +1 appears next to your name, and whoever takes you out gets 1 extra kill, however long your streak is. Any crash resets it. Crown and bounty don't add up: one knockout is never worth more than 2 kills.</p>
</div>

<h2>Trail fights</h2>
<div class="card">
<p>When you ride straight through a trail with Invincible or during your spawn shield, you burn a hole about 5 metres wide in it. The newer trail wins. Anyone can ride through that hole afterwards, so you can open an escape route for yourself or break a wall someone built around you.</p>
</div>

` },

// ------------------------------------------------------------------ garage
{ file: 'garage.html', title: 'Garage Guide: Bikes, Outfits, Trails, Kill Effects and Rewards',
  desc: `All about customising your Turbo Trails rider: ${count('bike')} bikes, ${count('outfit')} complete outfits, ${count('trail')} light-trail styles and ${count('feed')} kill effects, plus the Volts Shop, daily challenges, XP, levels and the Free Spin.`,
  h1: 'Garage Guide', lead: 'Your bike, your outfit and your light trail are yours to choose. This guide covers everything you can ride and wear, and how you earn XP, Volts and new items.',
  body: `
<h2>Looks, not power</h2>
<div class="card">
<p>Everything in the garage is cosmetic. Every bike has the same speed and handling, and every trail style is the same wall in the game. A brand-new player and a level-50 veteran ride with exactly the same abilities, so matches are decided by skill alone. Pick what you like the look of.</p>
<p>Open the <b>Inventory</b> in the lobby to change your gear. Your bike and rider are shown on the stage in the lobby, and other players see your choices in the room and in the race.</p>
</div>

<h2>Bikes</h2>
<div class="card">
<p>There are <b>${count('bike')} bikes</b>. Every rider starts with ${word(free('bike').length)} of them: ${names(free('bike'))}. The others are waiting in the Volts Shop.</p>
</div>
${items('bike')}

<h2>Outfits</h2>
<div class="card">
<p>Your rider is <b>Kai</b>: white hair, an armoured racing suit and a helmet, with lines that glow in your colour. He leans into every turn, drops down behind the windscreen on a boost and stands up on the pegs over a jump. An <b>outfit</b> changes him from head to toe: clothes, gloves, boots, and headgear of its own, from a horned iron helmet to a jewelled turban.</p>
</div>
${items('outfit')}

<h2>Companions</h2>
<div class="card">
<p>A <b>companion</b> flies beside your bike, in the race, in the lobby and on the winners' stand. There are <b>${count('buddy')}</b> of them, and ${names(free('buddy'))} is free for everyone. They wear something in your colour, blink, look back at you now and then, and turn a somersault when you knock somebody out.</p>
<p>They are only for the looks. Nobody can hit your companion, and it can't help you either.</p>
</div>
${items('buddy')}

<div class="card">
<p>You also pick your <b>colour</b>. It tints your bike, your name on the scoreboard, the glowing lines on your clothes and, for most styles, your light trail.</p>
</div>

<h2>Light trails</h2>
<div class="card">
<p>There are <b>${count('trail')} light trails</b>, and every one of them is in 3D: no picture on a wall, but a body of its own. Neon Core and Retro Peaks are free for everyone. The others are in the Volts Shop, and you can win them from the Free Spin too.</p>
<p>They are made to measure for the bikes: as wide as the bike, and a little higher than its seat, so that you see them from far away. They start right at your back wheel.</p>
<p>Many of them live: the wolves of the Wolf Pack really gallop, the cubes of the Nano Swarm fly together behind your wheel, and the head of the Sky Dragon never lets you out of its sight. Others you can look into: Firestorm burns like real fire, and behind the Star Rift lies a whole galaxy.</p>
<p>Only the line in the middle counts in a race, and it is the same for all of them. So no trail gives anybody an advantage.</p>
</div>
${items('trail')}

<h2>Kill effects</h2>
<div class="card">
<p>A <b>kill effect</b> changes how <i>your</i> knockouts look, on every player's screen: the card in the kill feed on the left, and the explosion in the arena. Pick one in the <b>KILL FX</b> tab of the Inventory.</p>
<table>
${Cat.feeds.map(f => `<tr><td><b>${f.name}</b> (${f.rarity}, ${f.price ? f.price + ' Volts' : 'free'})</td><td>${f.desc}</td></tr>`).join('\n')}
</table>
</div>

<h2>XP and levels</h2>
<div class="card">
<p>Signed-in players earn XP for every match they finish, and every <b>100 XP</b> is a new level, shown in the star next to your name.</p>
<table>
<tr><td>Online match</td><td>10 XP, plus 25 more if you win</td></tr>
<tr><td>Practice match</td><td>5 XP, plus 10 more if you win</td></tr>
</table>
<p>Your last ten matches are saved in your match history, so you can see how you have been doing.</p>
</div>

<h2>Volts</h2>
<div class="card">
<p><b>Volts</b> are the game's coins. You earn them by playing while you are signed in:</p>
<table>
<tr><td>Online match</td><td>5 Volts, or 20 if you win</td></tr>
<tr><td>Practice match</td><td>1 Volt, or 5 if you win (up to 50 Volts a day)</td></tr>
<tr><td>Daily challenges</td><td>Up to 200 Volts a day</td></tr>
<tr><td>Free Spin</td><td>Up to 250 Volts, or an item</td></tr>
</table>
</div>

<h2>Daily challenges</h2>
<div class="card">
<p>Every day brings <b>three new challenges</b>, the same three for every player: an easy one for 30 Volts, a medium one for 50 and a hard one for 80. Finish all three and you get 40 more.</p>
<p>They are all things you do while you race: ride off ramps, fly through a portal, get close calls, knock riders out with your trail, survive a full minute, win a match. Quick Play, With Friends and Practice all count, and the Volts are yours the moment you finish one.</p>
<p>Open <b>Challenges</b> in the lobby to see today's three, how far you are, and how long until the next set. You can also check them on the pause menu and after a match.</p>
</div>

<h2>The Volts Shop</h2>
<div class="card">
<p>Open <b>Shop</b> in the lobby to spend your Volts. Tap anything to try it on: your rider changes right away, and trying costs nothing. When you buy something, it is yours for good and goes into your Inventory.</p>
<table>
<tr><td>Bikes</td><td>${prices('bike')}</td></tr>
<tr><td>Outfits</td><td>${prices('outfit')}</td></tr>
<tr><td>Light trails</td><td>${prices('trail')}</td></tr>
<tr><td>Kill effects</td><td>${prices('feed')}</td></tr>
</table>
<p>Everything in the shop is for looks only. Nothing you can buy makes you faster or stronger.</p>
</div>

<h2>The Free Spin</h2>
<div class="card">
<p>Once every 24 hours, signed-in players get a <b>Free Spin</b> of the prize wheel. The wheel has eight segments: 25, 50, 100 or 250 Volts, an epic trail, an epic bike, an outfit, or, with a lot of luck, any legendary item in the game. If you win an item you already own, you get Volts instead, so a spin is never wasted.</p>
</div>

<h2>Accounts</h2>
<p>You can play as a guest with no sign-up at all. Signing in with email or Google saves your profile (colour, bike, outfit, trail), your inventory, XP, Volts, challenges and match history, so they follow you to any computer. See the <a href="privacy.html">Privacy Policy</a> for what is stored.</p>
` },

// ------------------------------------------------------------------ beginner
{ file: 'beginners-guide.html', title: "Beginner's Guide: Your First 10 Matches",
  desc: 'A step-by-step plan for new Turbo Trails riders: what to practise in your first ten matches, the mistakes almost everyone makes, and how to win your first rounds online.',
  h1: "Beginner's Guide: Your First 10 Matches", lead: 'Everyone crashes a lot at first. This guide turns those first matches into a plan: one skill at a time, in the order that makes the biggest difference, so that by match ten you are winning rounds instead of watching them.',
  body: `
<h2>Before you start</h2>
<div class="card">
<p>Turbo Trails has one rule that decides everything: <b>never touch a light wall, and make everyone else touch yours</b>. Every bike lays a glowing trail behind it, and that trail is solid for five seconds before it fades. Ride into anyone's trail, including your own once you've moved on from it, and you're out.</p>
<p>The controls are simple. <b>W</b> speeds you up to 187 km/h, <b>S</b> brakes down to about 86 km/h, and <b>A</b> and <b>D</b> steer. Without touching anything you cruise at 158 km/h. Your bike turns tighter when it's slower, which is the single most useful fact for a new rider: when you're in trouble, brake and turn, don't just turn.</p>
<p>If you haven't already, read <a href="how-to-play.html">How to Play</a> first. It takes two minutes.</p>
</div>

<h2>Matches 1 and 2: learn to survive in Practice</h2>
<div class="card">
<p>Choose <b>Practice</b> in the lobby and press <b>Play</b>. You get five computer riders in the biggest arena in the game, 680 metres across, so there's plenty of room. Your only goal for these two matches is to stay alive as long as you can. Ignore kills completely.</p>
<ul>
<li><b>Stay away from the edge.</b> The barrier isn't deadly (you bounce off it), but riders near it have nowhere to turn, so it's where most beginners get trapped.</li>
<li><b>Watch the minimap.</b> The circle in the bottom-right corner shows every rider and their trail. Glance at it every few seconds, the way you'd check the mirrors in a car.</li>
<li><b>Practise the brake turn.</b> Ride straight at a trail, then hold <b>S</b> and steer away at the last moment. Do it until it feels natural. It will save you dozens of times.</li>
</ul>
</div>

<h2>Matches 3 and 4: ramps and portals</h2>
<div class="card">
<p>The arena's structures are escape routes, and knowing them by heart is a huge advantage.</p>
<ul>
<li><b>The big middle ramps.</b> Two huge ramps face each other in the centre. Ride straight up either one and you're thrown across the gap and over the other ramp, high above every trail below you. Ride up the slope, not into the tall sides: those are solid and bounce you off.</li>
<li><b>The corner ramps.</b> A smaller pair sits in each corner. The hop is short, about a second, but it's exactly enough to clear one trail when someone is chasing you into a corner.</li>
<li><b>The portals.</b> On the west and east fences, a ramp leads up into a portal. Jump into one and you fly out of the other side of the arena, heading back in. It's the best escape in the game when you're boxed in against a fence.</li>
</ul>
<p>Spend these two matches using every ramp and both portals at least twice. Notice where you land.</p>
</div>

<h2>Matches 5 and 6: power-ups</h2>
<div class="card">
<p>Three glowing spots down the middle of the arena hand out power-ups. Ride through one to pick it up and press <b>E</b> to use it. A spot goes dark for eight seconds after someone takes it, then comes back with a different power.</p>
<p>New riders usually make one of two mistakes: they fire a power the moment they get it, or they hold it so long they crash with it unused. Try this instead:</p>
<ul>
<li><b>Jump</b> and <b>Invincible</b> are emergency exits. Keep them until a trail is about to close you in.</li>
<li><b>Speed</b> is for attacking: ride next to a rival, fire it, get a bike-length ahead and turn across their path.</li>
<li><b>Trail Cutter</b> erases the trail right in front of you. You get one use per pick-up, so save it for when you're walled in.</li>
</ul>
<p>The <a href="power-ups.html">Power-Ups Guide</a> covers all ten powers and both weapons in detail.</p>
</div>

<h2>Matches 7 and 8: your first kills</h2>
<div class="card">
<p>Now start hunting. A kill happens when a rival crashes into your trail, so you get kills by putting your trail where they're about to ride, not by chasing them.</p>
<ul>
<li><b>The cut-off.</b> Ride alongside a rival, pull slightly ahead, then turn across in front of them. Your trail appears right where they're going.</li>
<li><b>Use the edge against them.</b> A rival riding along the barrier can only turn one way. Ride parallel to them, a little inside, and they're trapped.</li>
<li><b>Skim for speed.</b> Pass close to a rival's trail without touching it and you get a CLOSE CALL, a short burst of extra speed. Chain them for a combo.</li>
</ul>
</div>

<h2>Matches 9 and 10: go online</h2>
<div class="card">
<p>Choose <b>Quick Play</b> and press <b>Play</b>. You join a public match with other players, and computer riders fill any empty seats. Quick Play is played in rounds: the last rider standing wins the round, and the first to win five rounds wins the match.</p>
<p>Don't want to stand alone against five? Choose <b>Teams</b> instead: five against five, your team is blue and its trails can't hurt you, not even your own. It's the gentlest way into online races.</p>
<p>Or ride with everyone instead of against them: in the <b>Dragon Fight</b> all six riders are on the same side, no trail can hurt you, and after a knockout you are back in 4 seconds.</p>
<p>Real players behave differently from computer riders. They chase, they bait you into corners, and they save their powers. Two habits help straight away:</p>
<ul>
<li><b>Don't fight in the first seconds.</b> Everyone starts spread around a big circle. Spend the opening finding open space and grabbing a power-up instead of charging the nearest rider.</li>
<li><b>When you crash, watch the kill cam.</b> It replays the moment you were caught, from a camera that shows the trail you hit and who laid it. Most crashes repeat the same mistake, and the replay makes it obvious.</li>
</ul>
</div>

<h2>The five mistakes almost everyone makes</h2>
<div class="card">
<ul>
<li><b>Riding along the barrier.</b> It feels safe and it's the most dangerous place in the arena.</li>
<li><b>Forgetting your own trail.</b> After a long loop, your old trail is still a wall for up to five seconds.</li>
<li><b>Turning at full speed.</b> Brake first and you turn much tighter.</li>
<li><b>Landing blind.</b> Where you land from a ramp is decided at the lip. Look before you jump.</li>
<li><b>Hoarding powers.</b> A power you never fire is lost when you crash.</li>
</ul>
<p>Once these feel natural, move on to <a href="tips.html">Tips &amp; Strategy</a> for advanced moves, and the <a href="weapons-guide.html">Weapons Guide</a> for the Homing Rocket and Sticky Mine.</p>
</div>
` },

// ------------------------------------------------------------------ weapons
{ file: 'weapons-guide.html', title: 'Weapons Guide: Homing Rocket and Sticky Mine Tactics',
  desc: 'How the Homing Rocket and the Sticky Mine work in Turbo Trails, with exact numbers, the best ways to use each one, and how to survive when they are used against you.',
  h1: 'Weapons Guide: Homing Rocket and Sticky Mine', lead: 'Most knockouts in Turbo Trails come from light trails, but two weapons can take a rider out directly. Both are powerful and both can be beaten. This guide explains exactly how they work, how to get the most from them, and how to survive them.',
  body: `
<h2>Where weapons come from</h2>
<div class="card">
<p>Weapons appear in the same three power-up spots as the other powers, down the middle line of the arena. Each time a spot comes back after being taken, it offers a different item. About one in six is a Sticky Mine. A Homing Rocket is rare: there is about one in a whole match, never at the start of a round, and never two at the same time. You hold one item at a time, fire it with <b>E</b>, and lose it if you crash.</p>
<p>A weapon kill counts exactly like a trail kill. It earns the same points, collects a bounty if your victim was on a streak, and takes the crown if they were wearing it. Invincible and the spawn shield after a respawn protect you from weapons just as they protect you from trails.</p>
</div>

<h2>The Homing Rocket</h2>
<div class="card">
<p><b>How to fire it.</b> While you hold a rocket, keep a rider roughly in front of you, within about 30 degrees either side of straight ahead and up to 200 metres away. A reticle appears over them and closes in. After 0.7 seconds it turns red and says LOCKED. Press <b>E</b> and the rocket launches. You can fire without a lock, but then the rocket only picks a target once it sees someone ahead of it.</p>
<p><b>How it flies.</b> The rocket pops up, then flies at about 310 km/h, nearly twice cruising speed, about three metres above the ground. That's high enough to pass over every trail. In the last 26 metres it dives at its target. It flies for up to seven seconds. A small rocket cam in the corner of your screen follows it all the way and tells you whether it hit.</p>
<p><b>Its weakness.</b> The rocket is fast, but it turns more slowly than a bike. A rider who turns hard at the right moment makes it overshoot, and it has to loop round for another try. During the dive it's low enough to hit a trail, and a trail in its path blows it up harmlessly.</p>
</div>

<h2>Using the rocket well</h2>
<div class="card">
<ul>
<li><b>Fire at riders who can't turn.</b> A rider running along the barrier, squeezed between two trails, or in the air off a ramp has nowhere to dodge. Those are almost guaranteed hits.</li>
<li><b>Fire from far away.</b> The rocket needs room to line up its dive. Fired from 100 metres or more, it arrives straight on. Fired from close range, it's still climbing as it passes the target.</li>
<li><b>Combine it with your trail.</b> Cut across a rival's path, then fire. They must turn away from your trail, and that turn is predictable.</li>
<li><b>Don't stare at the rocket cam.</b> It's tempting to watch it, but you're still riding. Keep your eyes on your own bike.</li>
</ul>
</div>

<h2>Surviving a rocket</h2>
<div class="card">
<p>You get plenty of warning. When someone is locking on, your screen shows MISSILE LOCK. Once a rocket is on its way, the screen edges glow red, an arrow points to where it's coming from, and the distance counts down.</p>
<ul>
<li><b>Turn hard, late.</b> Wait until the rocket is close, about 30 to 40 metres, then brake and turn as sharply as you can. Turning early just gives it time to correct.</li>
<li><b>Put a trail between you.</b> In its dive the rocket hits trails. Ride past a trail so it's between you and the rocket.</li>
<li><b>Use Invincible.</b> A rocket that reaches an invincible rider explodes harmlessly. Jump won't help: the rocket follows you up.</li>
<li><b>Take a portal.</b> A warp portal puts the whole arena between you and the rocket in an instant, and it has only seven seconds of fuel to come all the way back.</li>
</ul>
</div>

<h2>The Sticky Mine</h2>
<div class="card">
<p><b>How it works.</b> One pick-up gives you two mines. Press <b>E</b> and a mine is thrown up and backwards. Your bike's speed carries it forward, so it lands about ten metres behind you. It sticks to the first thing it touches: the floor, a ramp, the barrier, or another rider.</p>
<p><b>On the ground</b>, a mine arms after 0.7 seconds, blinking red, and stays for 30 seconds. When any rider comes within five metres, including you, it goes off a split second later. The blast knocks out every rider within eight metres and burns a hole in every trail nearby. You can have three mines out at once. Throwing a fourth makes your oldest one disappear.</p>
<p><b>On a rider</b>, a mine goes off 1.5 seconds after it sticks. The rider sees MINE STUCK ON YOU with a countdown, and only Invincible can save them.</p>
</div>

<h2>Using mines well</h2>
<div class="card">
<ul>
<li><b>Mine the chokepoints.</b> The landing zones behind the ramps, the space in front of the portal ramps and the gap between the big middle ramps are where riders go without thinking. A mine there catches people for half a minute.</li>
<li><b>Drop one when you're chased.</b> A rider right behind you rides straight into the spot where your mine lands. If they're close enough, it sticks to them in mid-air.</li>
<li><b>Remember your own mines.</b> They blow you up too. Keep a mental map of where you've thrown them, and use the minimap: mines show there as red dots.</li>
<li><b>Use the blast on trails.</b> A mine burns holes in nearby trails, so one thrown in front of a wall can open an escape route.</li>
</ul>
</div>

<h2>Surviving mines</h2>
<div class="card">
<ul>
<li><b>Look for the red blink.</b> An armed mine blinks red and shows a faint red ring around it on the ground. That ring is the trigger zone.</li>
<li><b>Check the minimap.</b> Every mine in the arena appears as a red dot.</li>
<li><b>Fly over them.</b> A ramp jump or the Jump power carries you over a mine without setting it off.</li>
<li><b>Keep Invincible for emergencies.</b> It's the only answer to a mine stuck to your bike.</li>
</ul>
<p>For the rest of the power-ups, see the <a href="power-ups.html">Power-Ups Guide</a>. For the exact crash and kill rules, see <a href="trails-and-crashes.html">Trails, Crashes &amp; Kills</a>.</p>
</div>
` },

// ------------------------------------------------------------------ history
{ file: 'light-bike-games.html', title: 'A Short History of Light-Bike Games',
  desc: 'From 1970s arcade wall-builders to 3D browser games: a short history of games where players leave trails behind them, and what Turbo Trails adds to the idea.',
  h1: 'A Short History of Light-Bike Games', lead: 'A game where every player leaves a wall behind them, and the last one moving wins, is one of the oldest ideas in video games. Here is where it came from, how it changed over fifty years, and where Turbo Trails fits in.',
  body: `
<h2>The idea: you are your own wall</h2>
<div class="card">
<p>Most action games are about avoiding the world. Trail games are different: the obstacles are made by the players themselves, every second, as they move. Nothing in the arena is fixed. Every turn you take changes the map for everyone else, and every turn they take changes it for you.</p>
<p>That gives the genre its unusual feel. A match starts in a wide-open space and slowly fills up. Good players think less about where they are and more about where they will be, and about the space they're leaving behind. It's closer to a fast game of territory than to a race.</p>
</div>

<h2>The arcade era</h2>
<div class="card">
<p>The idea goes back to the very first years of arcade games. In 1976 an arcade machine called <b>Blockade</b> put two players on a grid. Each controlled a line that grew as it moved and could only turn at right angles, and the first to crash into a wall lost. A year later <b>Surround</b> brought the same idea to home consoles.</p>
<p>Those early versions were slow and blocky, but everything that matters was already there: constant movement, trails that never stop growing, and a win that comes from trapping your opponent rather than outrunning them.</p>
</div>

<h2>The light cycle</h2>
<div class="card">
<p>In the early 1980s the genre got its most famous image: glowing motorcycles racing across a dark grid, leaving walls of light behind them. That picture of a light cycle, a fast bike with a ribbon of light streaming from its back wheel, is how most people still imagine these games today. It turned a simple line on a grid into a high-speed duel, and it's why the whole genre is often just called "light bikes".</p>
</div>

<h2>Curves, computers and the internet</h2>
<div class="card">
<p>Through the 1990s, players on home computers kept reinventing the idea. One popular twist let lines curve freely instead of turning at right angles, and left small gaps in each trail that a brave player could slip through. Free steering changed the game completely: trapping someone stopped being a matter of grid squares and became a matter of angles and timing.</p>
<p>Around the year 2000, fans built free 3D versions that put the camera behind the bike, so you saw the walls rising up around you instead of looking down on a map. They added online play, and for the first time you could fight light-bike battles against people anywhere in the world.</p>
<p>Later, browser games brought the idea to anyone with a web link: no install, just open a page and play against whoever else is there.</p>
</div>

<h2>What Turbo Trails adds</h2>
<div class="card">
<p>Turbo Trails keeps the oldest rule in the genre, that you never touch a wall and make everyone else touch yours, and builds a modern 3D arena game around it:</p>
<ul>
<li><b>Trails that fade.</b> Every light wall disappears after five seconds. The arena never fills up completely, so matches stay fast and nobody wins just by waiting.</li>
<li><b>Real bikes with real handling.</b> Bikes turn tighter at low speed and wider at high speed, so braking is as important as steering.</li>
<li><b>A bouncing barrier.</b> The arena edge throws you back instead of ending your round, so a mistake at the edge is punished by position, not by instant defeat.</li>
<li><b>Height.</b> Ramps throw you into the air over every trail below, and two portals fling you from one side of the arena to the other. The genre has always been flat; Turbo Trails adds a third dimension to the fight.</li>
<li><b>Powers and weapons.</b> Ten power-ups and two weapons, from a decoy that rides off with a real trail to a homing rocket, give each round a new shape.</li>
<li><b>Kill cam replays.</b> When you crash, a cinematic replay shows exactly how you were trapped, which makes it much easier to learn.</li>
<li><b>Instant online play.</b> Quick Play matches, Teams with five against five and a Dragon Fight for six riders together, computer riders filling the empty seats, private rooms with a four-letter code, and practice offline, all in the browser with nothing to install.</li>
</ul>
<p>New to the game? Start with the <a href="beginners-guide.html">Beginner's Guide</a>, or jump straight in.</p>
</div>
` },

// ------------------------------------------------------------------ updates
{ file: 'updates.html', title: 'Update Log', navOn: '',
  desc: 'What is new in Turbo Trails: a log of updates to online play, the arena, power-ups, the garage and the website.',
  h1: 'Update Log', lead: 'Turbo Trails is updated regularly. Here is what has changed recently, newest first.',
  body: `
<h2>January 2, 2027</h2>
<div class="card">
<p><b>Arena events</b></p>
<ul>
<li>Once in every match something happens to everybody at the same time. <b>Thunderstorm:</b> ride out of the circles, lightning strikes there. <b>Moon gravity:</b> press Space and jump over everything, as often as you like. <b>Lights out:</b> only headlights and trails still glow.</li>
<li>They come in Quick Play, Teams, Practice and private rooms. All about them: <a href="game-modes.html">Game Modes</a>.</li>
</ul>
</div>
<div class="card">
<p><b>A new power: Blink</b></p>
<ul>
<li>A flash of lightning, and you are 36 metres further on, straight through every trail. Computer riders can do it as well, so a closed box is not always closed any more. More in the <a href="power-ups.html">Power-Ups Guide</a>.</li>
</ul>
</div>
<div class="card">
<p><b>A fairer start, a fairer end</b></p>
<ul>
<li>At the start of a round, and every time you come back, a shield protects you for <b>3.5 seconds</b>. A dome around your bike shows it, and the display counts down. Fire a power and you give up the rest of it.</li>
<li>Who is out takes the trail along: it burns away within <b>one second</b>.</li>
<li>Knocking out the crown holder or a rider with a bounty is worth <b>one extra kill</b>, no longer three or more.</li>
</ul>
</div>
<div class="card">
<p><b>Eight new loading screens</b></p>
<ul>
<li>Five red start lights that come on one after the other. An engine cut open, with pistons that really run. A steel gate that rises in front of the arena. A tunnel at 300 km/h. A light that draws a whole lap. Ice that breaks. A tyre that writes the percent on the road. And a night that turns into race day.</li>
<li>Each of them shows with its own picture how much is loaded, and each opens in its own way. Five older ones are gone. There are twenty now.</li>
<li>Snow, petals and sparks fall again on the loading screens that should have them.</li>
</ul>
</div>

<h2>January 1, 2027</h2>
<div class="card">
<p><b>Fifteen companions, all in a new look</b></p>
<ul>
<li>All companions have been made anew, and each one moves in its own way: a red panda on a paper plane, a phoenix, a storm dragon around its pearl, a penguin on ice skates. If you own one, you have its new look already.</li>
<li><b>Five are new:</b> Mochi the axolotl, Riff the shark with headphones, Ronin the samurai cat, Yume the moon witch and Raiko, a racing mecha. You find them in the Volts Shop.</li>
</ul>
</div>
<div class="card">
<p><b>Dragon Fight: ring it!</b></p>
<ul>
<li>Ride once around a weapon without touching it, and you have it <b>twice</b>. A golden ring on the floor shows the way and fills up while you ride.</li>
</ul>
</div>
<div class="card">
<p><b>Powers can always be collected</b></p>
<ul>
<li>After a few quick shots it could happen that you got nothing new until you crashed. That is fixed, in every mode.</li>
<li>The rings on the floor are bigger, and touching the edge is enough.</li>
<li>If your hands are still full, the game tells you now. And a new power shows at once, even while another one is still running.</li>
</ul>
</div>
<div class="card">
<p><b>Six more loading screens</b></p>
<ul>
<li>A samurai in a dark hall where the lamps go on one after the other. A knight in front of a dragon that wakes up. A technical drawing that turns into the real bike. And the photo of a finish, with a red line that reads the times.</li>
<li>Two are about real mechanics. In a workshop a clockwork bike is put together part by part: engine, swingarm, wheels, fork, tank, all of them real pieces of the bike in the game. And a police bike is built at full speed, on the road, with the rider jumping on last.</li>
<li>The pink neon sign is gone. There are fifteen loading screens now, and all of them come up before one comes back.</li>
</ul>
</div>
<h2>December 31, 2026</h2>
<div class="card">
<p><b>Dragon Fight: five new powers</b></p>
<ul>
<li><b>Light Blade:</b> a sword of light as long as a house. Three slashes, each sends a wave at the dragon.</li>
<li><b>Tesla Trail:</b> lightning jumps from your own trail to the dragon.</li>
<li><b>Black Hole:</b> it holds the dragon, then it falls in on itself.</li>
<li><b>Harpoon:</b> you have the dragon on a chain. It is slow and can't leap over your trails any more.</li>
<li><b>Orbital Strike:</b> a pillar of light from the sky follows the dragon.</li>
<li>The Dragon Bait is gone.</li>
</ul>
</div>
<div class="card">
<p><b>Two more companions: Kaze and Rivet</b></p>
<ul>
<li><b>Kaze</b> is a fox spirit with a red scarf and three tails that fan out behind you. <b>Rivet</b> is a rabbit racer on a hoverboard with two jets. Both are in the Volts Shop.</li>
<li>A new fanfare when you win.</li>
</ul>
</div>
<div class="card">
<p><b>Much smoother, on every computer</b></p>
<ul>
<li><b>Only what you can see is drawn.</b> Trails behind you cost nothing any more, and trails and bikes far away are drawn with fewer parts. You can't tell the difference, but a laptop can: a picture on the snow map takes less than half the time.</li>
<li><b>A dress rehearsal behind the loading screen:</b> trails, powers, decoys and replays are all played through once before the race opens, so nothing has to be prepared while you ride.</li>
<li>The replay window, the kill cam and the start of a race no longer make the picture stop, on High and on Low.</li>
</ul>
</div>
<div class="card">
<p><b>A new logo and four new loading screens</b></p>
<ul>
<li>A jump in front of the moon like in the cinema, a duel live on racing TV, a hot pursuit like in an arcade, and a flight through the Star Rift on the display of a space ship.</li>
</ul>
</div>
<div class="card">
<p><b>Five light trails like in a film</b></p>
<ul>
<li><b>Star Rift</b> tears space open behind you. Its edges burn in your colour, and through it you look out into another galaxy.</li>
<li><b>Event Horizon</b> is a black hole, drawn out into a line, with burning gas whirling round it. <b>Quasar</b> is the opposite: a beam as bright as a star.</li>
<li><b>Solar Flare</b> throws arcs of glowing plasma into the air, as the sun does. The flames of <b>Black Fire</b> are as dark as the night, and only their edges glow.</li>
<li>All five are in the Volts Shop, and you can win them from the Free Spin.</li>
</ul>
</div>
<div class="card">
<p><b>Flips are yours now</b></p>
<ul>
<li>Your bike no longer flips by itself. Press <kbd>Space</kbd> in the air and <b>you</b> do it: a backflip, a front flip with <kbd>S</kbd>, or a barrel roll with <kbd>A</kbd> or <kbd>D</kbd>.</li>
<li><b>Land it</b> and you get a burst of speed, a longer one for two flips in one jump. <b>Land in the middle of it</b> and you crash. A normal jump stays as safe as before.</li>
<li>Computer riders show off with flips too, and there is a new daily challenge for them.</li>
</ul>
</div>
<div class="card">
<p><b>Closer to your bike</b></p>
<ul>
<li>The camera now rides <b>twice as close</b> behind you, so you see your bike, your outfit and your trail much better. Turn the mouse wheel for more distance.</li>
</ul>
</div>
<div class="card">
<p><b>Companions fly beside you</b></p>
<ul>
<li>${names(Cat.buddies.filter(b => b.id !== 'none'))}: ${word(Cat.buddies.length - 1)} little friends who fly along in the race, in the lobby and on the winners' stand. They blink, flap their wings and look back at you, do a somersault when you knock somebody out, and flip when you flip.</li>
<li><b>${names(Cat.buddies.filter(b => b.id === 'robo'))} is free for everyone.</b> The others are in the Volts Shop, under Companions. They are only for the looks: nobody can hit them, and they give no advantage.</li>
</ul>
</div>
<div class="card">
<p><b>Instant replays, filmed like a movie</b></p>
<ul>
<li><b>Right after your knockout</b> a small window shows it once more in slow motion, while you ride on. A really close call gets one too, with the gap between you and the trail in centimetres.</li>
<li><b>Between two rounds</b> you see the best moment of the round on the whole screen: three cameras, slow motion, and time almost stands still at the impact.</li>
<li><b>The play of the match</b> comes before the winners' stand. Space or a tap skips a film, and you can turn Instant Replays off in the Settings.</li>
</ul>
</div>
<div class="card">
<p><b>Eight new bikes for the new year</b></p>
<ul>
<li>${names(YEAR.bike)}: ${word(YEAR.bike.length)} machines, and not one like the other. A steam giant, a comet, a royal machine with a golden crown, a dragon, a bike made of ice and one full of clockwork, a police bike and a neon racer.</li>
</ul>
</div>
<div class="card">
<p><b>Complete outfits, from boots to headgear</b></p>
<ul>
<li>${names(YEAR.outfit)}: ${word(YEAR.outfit.length)} new outfits, each with a headgear of its own. A horned helmet, a turban with peacock feathers, a jackal's head, a beak mask, a crown of ice, a black mirror for a face, a helmet with a light bar, a brass mask with a clock for an eye, a helmet with wings, and a skull under a pirate hat.</li>
<li><b>Caps have left the garage.</b> Every outfit is complete now, so nobody needs an extra cap. If you had bought caps, their full price is back in your Volts.</li>
</ul>
</div>
<div class="card">
<p><b>Light trails you have never seen before</b></p>
<ul>
<li><b>Firestorm</b> is real fire: a space that burns, and you can look into it.</li>
<li><b>Afterburner</b> and <b>Grave Grip</b> have left the game. If you had bought one of them, its full price is back in your Volts.</li>
<li><b>Absolute Zero</b> freezes everything behind you, <b>Thunderstrike</b> sends giant bolts down from the sky, and the <b>Shield Wall</b> closes behind you shield by shield.</li>
</ul>
</div>

<h2>December 30, 2026</h2>
<div class="card">
<p><b>A winners' stand for every match</b></p>
<ul>
<li>When a match is over, the chequered flag comes, and then <b>the best three stand on the winners' stand</b> with their bikes: confetti, fireworks, a crown for the winner and a small wheelie. In team matches the whole side that won stands there, and after three beaten dragons your whole team.</li>
<li>Beside it you see the final result: everybody's place, rounds won, knockouts, and the Volts you got for the match.</li>
<li><b>Your Volts twice:</b> back in the lobby you can get the Volts of your last race a second time by watching a short ad. Only if you want to, and up to five times a day.</li>
</ul>
</div>
<div class="card">
<p><b>Your lobby, your background</b></p>
<ul>
<li>A small button at the top of the lobby changes the background: the <b>blossom</b> stands for Sakura Night, the <b>snowflake</b> for the snowy Frozen Harbor. A loading screen covers the change, so the new one is complete when you see it.</li>
<li>Your choice is kept for the next visit. Do you want it to change with the day again? Choose Auto in the Settings, under Lobby style.</li>
<li>Fixed: after a spin from the Free Gifts window the wheel could stand still.</li>
</ul>
</div>

<h2>December 29, 2026</h2>
<div class="card">
<p><b>A gift for the first 100 riders</b></p>
<ul>
<li>The first 100 riders who redeem our launch code get <b>every item in the shop</b> and <b>10,000 Volts</b>. You find the code on our Instagram, <a href="https://www.instagram.com/turbotrails99/" rel="noopener" target="_blank">@turbotrails99</a>. Sign in, press <b>Redeem Code</b> in the lobby and paste it.</li>
</ul>
</div>
<div class="card">
<p><b>How to play, in short clips</b></p>
<ul>
<li>New here? The lobby now opens with a few cards that show the game in short clips: your trail, the keys, the ramps and the powers.</li>
<li>Sign in and the cards go away. Signed-in riders also get the rewards: gift codes, the Free Spin, daily challenges and Volts for every race.</li>
</ul>
</div>
<div class="card">
<p><b>Dragon Fight: five new powers</b></p>
<ul>
<li><b>Three to shoot with:</b> the <b>Missile Swarm</b> (eight missiles at once), the <b>Gatling</b> (two long bursts) and the <b>Thunder Spear</b>, which sticks in the dragon and calls lightning down on it.</li>
<li><b>Comet:</b> you burn, nothing can hurt you, and you ride right through the dragon.</li>
<li><b>Dragon Bait:</b> the dragon runs for it, swallows it, and it blows up inside.</li>
<li>Freeze and the Light Wall are gone from this mode. In the races they stay.</li>
<li>With fewer than six riders the dragons have less health.</li>
</ul>
</div>
<div class="card">
<p><b>Your room, your riders</b></p>
<ul>
<li>In your own room there are no computer riders any more, unless you add them: one at a time with <b>+ AI</b>, or all empty seats at once.</li>
<li>Teams can have different sizes: 2 against 3, 1 against 4, whatever you like. New: 2 against 2.</li>
<li>When somebody leaves, the seat stays free until they come back.</li>
</ul>
</div>
<div class="card">
<p><b>All light trails are in 3D now</b></p>
<ul>
<li><b>Five new ones:</b> ${names(['wolves', 'drones', 'quantum', 'nano', 'hoard'].map(id => Cat.LISTS.trail.find(t => t.id === id)))}. A pack of glowing wolves that gallops after you, drones with a laser fence between them, rings that turn round a burning core, metal cubes that fly together into a wall, and a treasure of coins and gems.</li>
<li><b>Easier to see:</b> all trails are a fifth higher than before.</li>
<li>The flat trails have left the game, and so has the Lotus. If you bought one, you get all its Volts back. If you were riding one, you start with Neon Core.</li>
</ul>
</div>

<h2>December 28, 2026</h2>
<div class="card">
<p><b>Ten new light trails in 3D, made to measure</b></p>
<ul>
<li><b>All ten are new:</b> <b>Neon Core</b>, <b>Retro Peaks</b>, <b>Golden Silk</b>, <b>Riptide</b>, <b>Earthbreaker</b>, <b>Afterburner</b>, <b>Quicksilver</b>, <b>Lotus</b>, <b>Steel Serpent</b> and <b>Sky Dragon</b>. Glass with a burning wire inside, mountains that jump to the beat, silk in the wind, water thrown up by your wheel, ground that breaks open, the flame of a jet, liquid metal, flowers that open behind you, a serpent of steel and a dragon with a mane of fire.</li>
<li><b>They fit the bikes.</b> The first 3D trails were more than twice as wide as a bike and taller than its rider. The new ones are as wide as the bike and half as high as bike and rider together, and they start right at the back wheel.</li>
<li>Two of them are free for everyone: Neon Core and Retro Peaks.</li>
<li>The first ten 3D trails, from Nitro Smoke to Sakura, have left the game. If you bought one, you get all its Volts back.</li>
</ul>
</div>

<h2>December 27, 2026</h2>
<div class="card">
<p><b>Light trails as broad as a road, and five new kill effects</b></p>
<ul>
<li><b>Five extra-wide light trails:</b> <b>Nitro Smoke</b>, <b>Crystal Burst</b>, <b>Wildfire</b>, <b>Tsunami</b> and <b>Warp Drive</b>. They are no pictures on a thin wall any more but bodies of their own, almost three times as broad as a bike: clouds of smoke that roll and heave, crystals as tall as a rider, a fire that leaps up and tears off, a wave that curls over and breaks, and a tunnel of light.</li>
<li>Only the look is wider. What ends a run is the line in the middle, as with every other trail, so nobody has an advantage. And your own trail never stands between you and your bike.</li>
<li><b>Five kill effects:</b> ${names(['paw', 'jackpot', 'breaker', 'volcano', 'grip'].map(id => Cat.LISTS.feed.find(f => f.id === id)))}. A cat's paw as big as a house, a slot machine that rains gold, a wave that crashes down, a mountain that breaks out of the floor, and arms that pull everything under water.</li>
<li>Smoother: the picture no longer stops for a moment when a kill card settles in the corner, or when you try something on in the shop that takes a little longer to load.</li>
</ul>
</div>
<div class="card">
<p><b>Guides with pictures</b></p>
<ul>
<li>Every guide now shows what it talks about: all powers and both weapons in action, the modes, the ramps and the portals. The <a href="arena.html">Arena Guide</a> has a map of the arena, drawn to scale.</li>
<li><a href="how-to-play.html">How to Play</a> explains everything you see on the screen during a race, and the <a href="tips.html">Tips</a> have drawings of the cut-off and of the trap most riders fall into.</li>
<li>You can read about the game while it is still loading: just scroll down. And on devices without 3D graphics the page opens with pictures and text instead of a loading screen that never ends.</li>
</ul>
</div>

<h2>December 25, 2026</h2>
<div class="card">
<p><b>Four bikes, five trails and five kill effects nobody has seen before</b></p>
<ul>
<li><b>Four bikes, each an idea of its own.</b> <b>8-Bit</b> is built from blocks, with square fire out of its pipe. <b>Geode</b> has grown out of glowing crystals. <b>Bushido</b> wears samurai armour and rolls on sword blades. <b>Seraph</b> has real wings, a halo, and suns for wheels.</li>
<li><b>Five light trails that never hold still:</b> <b>Solar Flare</b>, <b>Black Flame</b>, <b>Power Aura</b>, <b>Paint Splash</b> and <b>Whirlwind</b>. They leap up, sink and flicker like fire and water do.</li>
<li><b>Five kill effects:</b> ${names(['orbital', 'wyrm', 'doom', 'bonk', 'busted'].map(id => Cat.LISTS.feed.find(f => f.id === id)))}. A pillar of light from orbit, a jade dragon, a cloud that laughs, a toy hammer as big as a truck, and a cage with a siren on top.</li>
<li>Six trails and one bike have left the garage: Butterflies, Toxic, Dragon Scale, Lightning, Magma, Rose Thorns, and the Hellion chopper. If one of them was yours, its full price is back in your Volts.</li>
<li>Fixed: after you had tried on six of the big kill effects, every further one showed only a ring and sparks until you reloaded the page. The same could happen late in a race with many riders.</li>
</ul>
</div>
<div class="card">
<p><b>Two machines, five caps and five trails for your garage</b></p>
<ul>
<li><b>Two bikes that are hardly bikes any more.</b> <b>Gyro</b> is a steam machine of brass and copper: you ride between two giant rings. <b>Zero-G</b> has no wheels at all. It is made of liquid chrome and floats on rings of light.</li>
<li><b>Five caps:</b> Jack, Captain, Halo, Pharaoh and King. Jack, a carved pumpkin with a fire in your colour inside, is free for everyone.</li>
<li><b>Five light trails:</b> Lucky Cats, Hell Chains, Planets, Magic Circles and Ghost Train. The Lucky Cats are free for everyone, and the Ghost Train really runs behind you, wheels turning, smoke and all.</li>
</ul>
</div>
<div class="card">
<p><b>A lobby that changes with the day, and an inventory you can rely on</b></p>
<ul>
<li><b>Sakura Night on odd days, snowy Frozen Harbor on even days.</b> Do you like one of them better? Choose it in the Settings, under Lobby style.</li>
<li>Fixed: pictures in the Inventory and in the Shop could vanish for a moment whenever you picked something. They are also four times smaller now, so they are there sooner.</li>
<li>Fixed: if you left the page right after picking something, your old bike or cap could be back the next time.</li>
<li>Tap something in the Inventory that you don't own yet and the Shop shows it to you. Back leads to the Inventory again, not to the lobby.</li>
</ul>
</div>
<div class="card">
<p><b>Frozen Harbor, built all over again</b></p>
<ul>
<li><b>A real winter world around the arena:</b> a tall ship frozen into the ice under the moon, painted houses, a lighthouse with turning beams, a village with a church and a giant lit-up fir, a ski slope with a cable car, a glacier with a glowing cave, deep forests and high mountains.</li>
<li><b>Proper snow to ride on,</b> with powder blowing over it, glitter, warm light under the lamps and frozen ponds. The northern lights are new as well.</li>
<li><b>Lighter for your device:</b> although there is far more to see, it needs clearly less graphics power than before, on Low and on High.</li>
<li>Pale trails such as Frost stand out from the snow now.</li>
</ul>
</div>
<div class="card">
<p><b>Ten light trails and ten kill effects like nothing before</b></p>
<ul>
<li><b>Trails made of things, not walls:</b> Skyline, Arcade, Clockwork, Butterflies, Blade Field, Rose Thorns, Chompers, Kraken, Koi Wave and Bone Dragon. Skyline and Arcade are free for everyone.</li>
<li><b>Kill effects that tell a little story</b> where your rival went down: Samurai Cut, Summoning, Twister, Rest in Peace, Game Over, Chomp, Abduction, Heaven’s Sword, Time Stop and Death Rose. Each has its own card in the kill feed.</li>
<li>Fixed: with some of the ragged trails a thin strip stayed visible where a Trail Cutter had made a hole, or where a Ghost Trail should be invisible.</li>
</ul>
</div>
<div class="card">
<p><b>Bigger teams, Core Heist and Survival</b></p>
<ul>
<li><b>Teams is five against five now.</b> In your own room and in Practice you choose 3 to 6 riders a side, and the arena grows with you.</li>
<li><b>Core Heist,</b> a new mode for your own room: steal the glowing core from the enemy's base and carry it home, while they try to steal yours.</li>
<li><b>Survival,</b> new in Practice: wave after wave of riders, three hearts, an upgrade to pick after every wave and a boss every fifth one. How far do you get?</li>
<li><b>Closed the browser by mistake?</b> Open the game again within five minutes and you are back in your match, points included.</li>
</ul>
</div>
<div class="card">
<p><b>Two new powers</b></p>
<ul>
<li><b>Freeze:</b> an ice wave rolls out around you, and rivals close by are slow and stiff for almost 3 seconds. Jump over it!</li>
<li><b>Light Wall:</b> a wall of light shoots out behind you to both sides. Bad news for anybody on your heels.</li>
<li>Both work on the dragon as well.</li>
</ul>
</div>
<div class="card">
<p><b>20 new things for your garage</b></p>
<ul>
<li>Five sport bikes that look like nothing before them: <b>Apex</b>, <b>Mantis</b>, <b>Ion</b>, <b>Warbird</b> and <b>Spectra</b>.</li>
<li>Five outfits: <b>Nomad</b>, <b>Ace</b>, <b>Hazmat</b>, <b>Mech</b> and <b>Dragon Slayer</b>.</li>
<li>Five light trails with a ragged top edge instead of a straight one: <b>Ink Brush</b>, <b>Ice Spikes</b>, <b>Hellfire</b>, <b>Thunderstorm</b> and <b>Phoenix Wing</b>.</li>
<li>Five kill effects: <b>${['comic', 'thunder', 'meteor', 'blackhole'].map(id => proper(Cat.LISTS.feed.find(t => t.id === id).name)).join('</b>, <b>')}</b> and <b>${proper(Cat.LISTS.feed.find(t => t.id === 'phoenix').name)}</b>.</li>
</ul>
</div>
<div class="card">
<p><b>Better and smoother</b></p>
<ul>
<li><b>No more hiccups:</b> your first replay, the first big kill message, the upgrade cards of Survival and the start of a Core Heist no longer make the picture stop for a moment. Everything is practised behind the loading screen now.</li>
<li>Changing the look of the lobby took more than a second, and everything stood still. Now the new one is made ready while you still see the old one.</li>
<li><b>Online:</b> if you joined late, or your computer was busy at the start, you could see everybody else a little in the past for half a minute. Now they are in the right place after a second.</li>
<li>The big messages have a dark outline, so you can read them on bright snow too.</li>
<li>On an upright phone the clock, the scoreboard and the little map no longer cover each other.</li>
<li>The replay tells you what got you, a ghost trail, a decoy or a light wall for example, and shows it, even if you could not see it in the race.</li>
<li>Fixed: the Dragon Fight could freeze when one dragon was beaten and the next one came.</li>
<li>Two new loading screens, a rev counter and a neon sign, and the new outfits in the others.</li>
<li>Labels and arrows no longer cause a short hiccup in the middle of a race.</li>
</ul>
</div>
<div class="card">
<p><b>Dragon Fight: cannon, rocket and four new things to do</b></p>
<ul>
<li><b>Two weapons.</b> The Dragon Fight now has a cannon with three shots and a rocket that finds the dragon. The weapon floats beside your rider and points where you aim. Your trails hurt the dragon as before.</li>
<li><b>Weak spot:</b> a patch on its body glows for a few seconds. A rocket there does three times the damage.</li>
<li><b>Trap and blast:</b> box the dragon in with trails and it is stunned. Cannon shots then do three times the damage.</li>
<li><b>Into the sky:</b> at half its health it flies up and circles over you. Shoot it down before it dives at one of you.</li>
<li><b>The last blow</b> is shown once more in slow motion, filmed from beside it.</li>
<li>New explosions, smoke and sounds, and numbers that show how much each hit took.</li>
</ul>
</div>
<h2>December 24, 2026</h2>
<div class="card">
<p><b>New: the Dragon Fight</b></p>
<ul>
<li>A new button in the lobby: <b>Dragon</b>. All six riders are on the same side, against a giant dragon that comes down from the sky.</li>
<li><b>Your trails are the weapon.</b> They can't hurt you or your friends, but every trail the dragon runs into costs it health and a piece of its tail. Cross right in front of its nose and it counts twice.</li>
<li>It leaps over trails it sees coming, breathes fire that burns trails away, and shoots forward to bite. After a leap it is tired: cut it off then!</li>
<li>Three dragons in a row: gold, ice and shadow, each one faster. Your team shares its lives: every knockout costs one, and when they are gone, the dragon wins.</li>
<li>A small Dragon cam shows you what is coming after you.</li>
<li>Play it with friends, with other players in a public room, or in Practice with computer riders.</li>
</ul>
</div>
<div class="card">
<p><b>New: Teams, three against three</b></p>
<ul>
<li>A new button in the lobby: <b>Teams</b>. Three riders against three, and the first team to win 5 rounds wins the match. Computer riders take the empty seats, so you can always start right away.</li>
<li><b>Blue is safe, red is danger.</b> On your screen your team is always blue and the enemy is always red. You ride right through blue trails, your own included; red ones knock you out.</li>
<li>Every rider has a line around them in their team's colour and a sign above: a blue diamond for a teammate, a red triangle for an enemy. Arrows show where your teammates are when you can't see them.</li>
<li>With friends: switch your room to <b>Teams 3v3</b>, pick your side with one press, and the kills of your whole team count together.</li>
<li>Practice has it too: you and two computer riders against three others.</li>
</ul>
</div>
<div class="card">
<p><b>Trails decide the race again</b></p>
<ul>
<li>The <b>Homing Rocket</b> is rare now: about one in a whole match, and never at the start of a round. Before, every round began with three of them.</li>
<li>The powers that make your trail stronger (<b>Magnet</b>, <b>Decoy</b> and <b>Ghost Trail</b>) come up twice as often, and every round starts with three different items.</li>
<li>The daily challenges ask for more trail riding and no longer for rocket knockouts.</li>
</ul>
</div>
<div class="card">
<p><b>Smoother, calmer and fairer races</b></p>
<ul>
<li><b>Online riders move smoothly.</b> You now see everyone where they really are, even on a slow connection. No more shaking or jumping back and forth.</li>
<li><b>Trails are solid everywhere,</b> right up to the back wheel. Nobody slips through a light trail any more, and a hole made by a Trail Cutter is in the same place on every screen.</li>
<li><b>No more flickering.</b> The floor, the neon border, the portals, the shadows and the lights stay steady, also far away and on both maps.</li>
<li><b>Even motion on fast screens</b> (75, 120, 144 or 165 Hz), and a lot less work for older computers and phones.</li>
<li>A race loads only its own map and riders, and everything is ready before the countdown, sound included. After the loading screen nothing is loaded any more.</li>
<li>Six new animated loading screens. You see a different one every time, with your own biker in some of them.</li>
<li>Fixed: the browser's Back button brings you from a race to the lobby again.</li>
</ul>
</div>
<div class="card">
<p><b>Dress up: outfits and 25 new things to ride and wear</b></p>
<ul>
<li>Jackets are gone. In their place come complete <b>outfits</b>, from helmet to boots: <b>Street</b> (free for everyone), <b>Bones</b>, <b>Shinobi</b>, <b>Cosmo</b> and <b>Shogun</b>. If you had bought or won a jacket, its full price is back in your Volts.</li>
<li>Five new hand-painted bikes: <b>Tidal</b> (free for everyone), <b>Hazard</b>, <b>Jade</b>, <b>Mirage</b> and <b>Reaper</b>.</li>
<li>Five new caps: <b>Santa</b> (a present for everyone!), <b>Outlaw</b>, <b>Neko</b>, <b>Viking</b> and <b>Wizard</b>.</li>
<li>Five new light trails: <b>Beat</b> (free), <b>Tide</b>, <b>Toxic</b>, <b>Dragon Scale</b> and <b>Soulfire</b>.</li>
<li>Five new kill effects: <b>Blossom</b>, <b>Frostbite</b>, <b>Toxic</b>, <b>Soul Reaper</b> and <b>Fireworks</b>. And every kill effect now shapes the explosion in the arena, not only the card in the kill feed.</li>
<li>Bikes, outfits and caps have rarities now, just like trails. <b>Thunder</b> is epic and <b>Phoenix</b> is legendary; if you signed in before, you keep both.</li>
<li>The legendary segment of the Free Spin can now give you any legendary item in the game.</li>
</ul>
</div>
<div class="card">
<p><b>A new map: Sakura Night</b></p>
<ul>
<li>Frozen Harbor has company: race in the stone court of an old temple, under a giant moon, among cherry trees, pagodas and hundreds of paper lanterns rising into the sky.</li>
<li>Every side has its own landmark, so you always know where you are: the great temple, two paths of red gates, and a giant old cherry tree.</li>
<li>The ramps are temple stone, the portals are red and gold and stand under great gates, and petals whirl up behind your wheels. Everything is in the same place as before, so both maps play the same.</li>
<li>Pick your map before Practice or in your own room, and the lobby turns into it. Quick Play surprises you with a random map every match.</li>
</ul>
</div>
<div class="card">
<p><b>The host is in charge</b></p>
<ul>
<li>The host of an online race can pause it for everyone with Esc. Everything freezes, and a 3-2-1 countdown brings all riders back at the same moment.</li>
<li>From the pause menu the host can also restart the match, end it, or remove a rider. Riders can be removed in the room before the race, too.</li>
<li>Fixed: when a rider left a Quick Play match, their empty bike kept coming back in the next rounds. Now it stays out.</li>
</ul>
</div>
<h2>December 22, 2026</h2>
<div class="card">
<p><b>A new rider</b></p>
<ul>
<li>Kai has been rebuilt from scratch, with real proportions, an armoured suit and a proper racing posture. He leans into turns, tucks in on a boost, stands up over jumps and looks around while he waits in the lobby.</li>
<li>All the old caps and jackets are gone. In their place are <b>five new caps and five new jackets</b>, and four of the ten are free. If you were wearing an old one, you now ride in your helmet and suit.</li>
<li>Two new bikes in a new hand-painted style, free for everyone: <b>Thunder</b> and <b>Phoenix</b>.</li>
<li>In first-person view you look out from Kai's own seat, so the view moves with him.</li>
</ul>
</div>
<div class="card">
<p><b>Volts Shop and daily challenges</b></p>
<ul>
<li>The new <b>Shop</b> in the lobby sells bikes, trails, caps, jackets and kill effects for Volts. Tap anything to try it on before you buy.</li>
<li><b>Daily challenges:</b> three new ones every day, worth up to 200 Volts. Online and practice races both count.</li>
<li>Hosts open their room to Quick Play riders with a big new switch, and the empty seats show that they are looking for riders.</li>
<li>A Trail Cutter now fires once per pick-up instead of three times.</li>
<li>Graphics is a simple choice now: Low or High.</li>
<li>Twenty older bikes have been retired to make room for new designs. If you were riding one, your bike is now the Storm.</li>
</ul>
</div>
<div class="card">
<p><b>A living lobby</b></p>
<ul>
<li>The lobby is now the real arena: your bike stands on the snow in front of an ice portal, under the northern lights, while computer riders race and jump the ramps behind it.</li>
<li>Press Play and your bike spins round, climbs the ramp and rides into the portal as the race loads.</li>
<li>One big Play button. Choose Quick Play, With Friends or Practice above it, and the game remembers your last choice.</li>
<li>Your name, level and Volts sit together in the top corner, and joining with a friend's code is now part of With Friends.</li>
<li>Low graphics leaves out the background riders and the snowfall, and the lobby simplifies itself on devices that struggle.</li>
</ul>
</div>

<h2>December 18, 2026</h2>
<div class="card">
<p><b>A frozen arena and smoother rematches</b></p>
<ul>
<li>Frozen Harbor is fully snowbound: solid packed-snow ramps (big, corner and gate ramps) with ice faces and icicles, frozen ice patches on the floor, and ice portals with crystal spikes and an icy vortex.</li>
<li>The Plasma Cannon is gone. The Homing Rocket and the Sticky Mine stay.</li>
<li>When an online match ends, everyone goes back to the room together after 5 seconds. The host can't start the rematch until everyone is back (or 15 seconds have passed), and if the host doesn't come back, another rider becomes host.</li>
<li>Smoother on low-end devices: distant riders skip their outline, and the weapon effects are prepared while the race loads so the first explosion doesn't stutter.</li>
</ul>
</div>

<h2>December 14, 2026</h2>
<div class="card">
<p><b>Weapons</b></p>
<ul>
<li>Homing Rocket: lock on to a rider, fire, and watch it chase them down in the rocket cam. A sharp turn can shake it off.</li>
<li>Plasma Cannon: three bolts, and a hit is an instant knockout. A trail it crosses stops it.</li>
<li>Sticky Mine: two mines that stick to the floor, a ramp, the fence or a rider, and blow up anyone who comes close.</li>
<li>Weapons come up in the power spots about half the time. Weapon kills get a big explosion and their own kill cam.</li>
</ul>
</div>

<h2>December 13, 2026</h2>
<div class="card">
<p><b>Bounties, trail fights and Ghost Trail</b></p>
<ul>
<li>Just two warp gates now, on the west and east fences, facing each other. They're rebuilt as stone portals with a swirling vortex.</li>
<li>Bounty: 3 kills in a row puts a price on your head, worth +1 extra kill to whoever stops you (+2 at 6 in a row).</li>
<li>Trail fights: ride through a trail with Invincible or your spawn shield and you burn a hole in it.</li>
<li>New power-up, Ghost Trail: your trail is invisible to everyone else for 4 seconds.</li>
</ul>
<p><b>A deadlier Decoy, name tags and power badges</b></p>
<ul>
<li>The Decoy now rides for 8 seconds, and its trail is real: rivals who hit it crash, and the kill is yours. You ride through your own decoy's trail safely.</li>
<li>Every rider has their name above their bike.</li>
<li>When a rider uses a power, a badge above them shows which one and how long it has left.</li>
<li>Fixed riders getting stuck in the gap between the two halves of a ramp: hitting a ramp's inner wall now slides you out of the open side instead of bouncing you back and forth.</li>
<li>A smaller scoreboard.</li>
</ul>
<p><b>New in the arena: warp gates</b></p>
<ul>
<li>Warp gates hang against the fence: jump off the ramp in front of one, fly through, and come out of the ring on the opposite fence.</li>
<li>Each gate stands on a closed platform at the top of its ramp, so you can't get stuck behind the ramp.</li>
<li>The boost strips and ice pillars are gone, leaving the arena floor clear.</li>
</ul>
<p><b>New scoreboard and kill feed</b></p>
<ul>
<li>The scoreboard shows each rider's place, colour, kills and rounds won in clear columns.</li>
<li>The kill feed moved to the left, under the scoreboard, with bigger cards.</li>
</ul>
<p><b>Kill feed effects</b></p>
<ul>
<li>Choose how your knockouts look in everyone's kill feed: Inferno, Voltage, Glitch, Gold Rush or Nebula. Find them in the new KILL FX tab of the Inventory.</li>
</ul>
<p><b>Power-up changes</b></p>
<ul>
<li>Trail Cutter now reaches 34 metres and holds 3 pulses.</li>
<li>Magnet pulls harder and from further away (65 metres).</li>
</ul>
<p><b>Snow spray</b></p>
<ul>
<li>On High and Medium graphics, the back tyre kicks up powder as you ride on snow, spraying out when you carve a turn.</li>
</ul>
<p><b>Practice</b></p>
<ul>
<li>Out of a round? Press Enter to skip to the end of it, or R to restart the match, instead of watching the computer riders.</li>
</ul>
</div>

<h2>December 12, 2026</h2>
<div class="card">
<p><b>The Crown</b></p>
<ul>
<li>In Kills and Timer matches, the rider in the lead now wears a glowing crown, shown above their bike, on the scoreboard and on the minimap.</li>
<li>Knocking out the crown holder is worth 3 kills, and the crown moves to whoever did it.</li>
</ul>
<p><b>Kill cam</b></p>
<ul>
<li>When you crash, a short widescreen replay shows who got you and how, with a slow-motion view of the impact.</li>
<li>Press Space to skip it, or turn it off in Settings.</li>
</ul>
<p><b>Close calls</b></p>
<ul>
<li>Skim past a rival's trail without touching it for a CLOSE CALL and a short burst of speed. Chain them for a combo.</li>
</ul>
<p><b>Three new power-ups</b></p>
<ul>
<li><b>Trail Cutter</b> fires a pulse that erases a short strip of trail in front of you, to escape a trap.</li>
<li><b>Decoy</b> sends a fake copy of your bike riding off, repeating your last few seconds of steering, to confuse chasers.</li>
<li><b>Magnet</b> pulls nearby riders toward your trail for 3 seconds.</li>
</ul>
<p><b>Emotes</b></p>
<ul>
<li>Press 1 to 4 to show GG, NICE!, OOPS or CATCH ME! above your bike. Everyone in the race sees it.</li>
</ul>
<p><b>Faster ramp jumps</b></p>
<ul>
<li>The big middle ramps now launch you in a short, punchy arc instead of a long floating one, with a quicker flip, chevrons streaming up the ramp, sparks at take-off, a hard landing with a burst of snow, and a speed boost when you land.</li>
</ul>
<p><b>First-person view</b></p>
<ul>
<li>Press V during a race to switch between the chase camera and a first-person view from the rider's seat. Your choice is remembered, and you can also set it under Settings.</li>
</ul>
</div>

<h2>December 10, 2026</h2>
<div class="card">
<p><b>Loading screen and faster loading</b></p>
<ul>
<li>A new loading screen: a spinning bike wheel in your colour rolls along a track and lays a light trail as the game loads, with game tips underneath.</li>
<li>The game now loads every rider's bike and prepares all the graphics before a race, so the first seconds of a race no longer stutter.</li>
<li>The countdown starts only once every player is ready. Players who are ready see who they are waiting for.</li>
<li>Pages and 3D models now download much smaller and are reused by your browser between visits, so the lobby and races open faster.</li>
</ul>
<p><b>Online play</b></p>
<ul>
<li>Other riders are now shown where they really are at this moment, not slightly in the past. Positions on two players' screens now agree to within about half a metre.</li>
<li>The newest piece of a rival's trail now counts on your screen too, and protection after Jump, Invincible and respawns ends exactly when it should.</li>
<li>A rival's Speed boost shows up on your screen instantly.</li>
<li>If your connection drops, the game reconnects by itself and puts you back in the same race.</li>
</ul>
<p><b>Gameplay</b></p>
<ul>
<li>The jump off the big middle ramps is lower: it now peaks around 13 metres instead of 20, while still clearing the far ramp.</li>
<li>The keyboard controls panel now disappears as soon as a match starts.</li>
</ul>
</div>

<h2>December 8–9, 2026</h2>
<div class="card">
<ul>
<li>New free-for-all room modes: <b>Kills</b> (first to a kill target) and <b>Timer</b> (most kills when time runs out).</li>
<li>Friends can join a Kills or Timer match that is already running, using the room code.</li>
<li>New arena: <b>Frozen Harbor</b>, with an ice floor, northern lights, a lighthouse and snowfall.</li>
<li>The arena edge is now a barrier you bounce off instead of a deadly wall.</li>
<li>New ramps: a giant pair in the middle of the arena and a small pair in each corner.</li>
<li>New Tips &amp; Strategy Guide and Contact pages, and a new helmet icon for the browser tab.</li>
</ul>
</div>

<h2>December 6, 2026</h2>
<div class="card">
<ul>
<li>In-game settings: graphics quality (Low, Medium, High), frame-rate limit, FPS counter, sound on/off and volume.</li>
<li>Kill feed and kill counts, including in Practice.</li>
<li>A purple bubble effect for the Invincible power, and a speed-line rush effect for Speed.</li>
<li>A bigger Practice arena.</li>
<li>A new candy cartoon look for the lobby, settings, inventory and Free Spin.</li>
<li>Smoother online riders and fairer trail hits.</li>
</ul>
</div>

<h2>December 4–5, 2026</h2>
<div class="card">
<ul>
<li>The game got its name, <b>Turbo Trails</b>, and its logo.</li>
<li>Accounts: sign in with email or Google to save your profile, inventory, levels and match history.</li>
<li>The daily <b>Free Spin</b> and <b>Volts</b> coins.</li>
<li>18 light-trail styles, from Classic Neon to Void Rift.</li>
<li>Power-ups: Speed, Jump and Invincible.</li>
<li>A recorded engine sound whose pitch follows your speed.</li>
<li>A 1.5-second spawn shield after every respawn.</li>
<li>How to Play, About and Privacy pages.</li>
</ul>
</div>

<p>Have an idea or found a bug? Tell us on the <a href="contact.html">Contact page</a>.</p>
` },
];

// ------------------------------------------------------------------ guides hub
const HUB = { file: 'guides.html', title: 'Game Guides',
  desc: 'All Turbo Trails guides in one place: power-ups, the arena, game modes, trail and crash rules, bikes and rewards, tips and the update log.',
  h1: 'Game Guides', lead: 'Everything you need to know about Turbo Trails, from your first race to winning tight duels. Pick a guide below.',
  body: `
<div class="grid">
<div class="card pic"><a href="how-to-play.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/quick.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="how-to-play.html">How to Play</a></b><br>The controls and the basics of your first race. Start here if you are new.</div></div>
<div class="card pic"><a href="beginners-guide.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/lobby.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="beginners-guide.html">Beginner's Guide</a></b><br>A plan for your first ten matches: one skill at a time, the mistakes everyone makes, and your first online wins.</div></div>
<div class="card pic"><a href="tips.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/flip.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="tips.html">Tips &amp; Strategy</a></b><br>How good riders think: cutting off rivals, avoiding traps and choosing the right moment to strike.</div></div>
<div class="card pic"><a href="power-ups.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/invincible.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="power-ups.html">Power-Ups</a></b><br>Where the power-ups and weapons appear, exactly what each one does and when to use it.</div></div>
<div class="card pic"><a href="weapons-guide.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/rocket.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="weapons-guide.html">Weapons Guide</a></b><br>The Homing Rocket and the Sticky Mine: exact numbers, the best tactics, and how to survive them.</div></div>
<div class="card pic"><a href="arena.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/portal.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="arena.html">The Arena</a></b><br>A tour of both maps: arena sizes, the giant middle ramps, the corner ramps, the portals and the barrier.</div></div>
<div class="card pic"><a href="game-modes.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/dragon.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="game-modes.html">Game Modes</a></b><br>Quick Play rounds, Teams with five against five, the Dragon Fight, private rooms with Kills, Timer or Core Heist, the Crown, Practice and Survival.</div></div>
<div class="card pic"><a href="trails-and-crashes.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/wolves.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="trails-and-crashes.html">Trails, Crashes &amp; Kills</a></b><br>The exact rules: how long trails last, what crashes you, how kills count and how protection works.</div></div>
<div class="card pic"><a href="garage.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/shop.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="garage.html">Garage &amp; Rewards</a></b><br>Bikes, outfits and light-trail styles, plus the Volts Shop, daily challenges, XP, levels and the Free Spin.</div></div>
<div class="card pic"><a href="light-bike-games.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/first-version.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="light-bike-games.html">A Short History of Light-Bike Games</a></b><br>From 1970s arcade wall-builders to 3D browser games, and what Turbo Trails adds to the idea.</div></div>
<div class="card pic"><a href="updates.html" tabindex="-1" aria-hidden="true"><img src="assets/guide/knockout.webp" width="1120" height="630" loading="lazy" alt=""></a><div><b><a href="updates.html">Update Log</a></b><br>What is new in the game, newest first.</div></div>
</div>

<h2>Where to start</h2>
<div class="card">
<p><b>Brand new?</b> Read <a href="how-to-play.html">How to Play</a> and the <a href="beginners-guide.html">Beginner's Guide</a>, then open Practice from the main menu. Five computer riders and an extra-large arena give you room to learn steering, the ramps and the warp portals without any pressure.</p>
<p><b>Losing close fights?</b> The <a href="trails-and-crashes.html">Trails, Crashes &amp; Kills</a> guide explains exactly how long a trail stays solid and when a crash counts as someone's kill, and the <a href="tips.html">Tips &amp; Strategy</a> guide shows how to cut a rival off and how to escape when you are boxed in.</p>
<p><b>Playing with friends?</b> <a href="game-modes.html">Game Modes</a> covers private rooms, playing in teams, fighting the dragon together, the Kills and Timer goals, the crown and joining a match that is already running.</p>
</div>

<h2>What is Turbo Trails?</h2>
<div class="card">
<p>Turbo Trails is a free 3D light-bike battle game that runs in your web browser, with nothing to download or install. Six riders, or up to twelve in team matches, race around a big neon-lit arena, and every bike leaves a glowing wall of light behind it. Ride into any wall and you crash. The goal is to stay alive longer than everyone else, and to steer your rivals into your trail.</p>
<p>Matches are short and fast. You can play a quick public match against other players and computer riders, create a private room for friends with a four-letter code, or practise offline against five AI riders. Power-ups, giant ramps and a bouncing barrier keep every round different.</p>
</div>
<p><a class="play" href="/">Play Turbo Trails now</a></p>
` };

for (const p of PAGES) p.body += '\n' + more(p.file);
for (const p of [HUB, ...PAGES]) fs.writeFileSync(path.join(ROOT, p.file), page(p));
console.log('wrote', [HUB, ...PAGES].map(p => p.file).join(', '));
