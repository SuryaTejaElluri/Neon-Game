// =====================================================================
// Bikes, riders, caps, outfits, trails, kill effects and maps players can pick.
// Shared by the lobby, the race page and the server (UMD: window.NRCatalog / require()).
// To add an item: draw it in tools/workshop, build it with "node tools/make-models.js <kind>:<id>", then list it here.
// Never reuse the id of an item that left the game: some accounts still have it.
// price: what it costs in the Volts Shop. No price = everyone has it from the start, guests too.
// rarity: common | rare | epic | legendary (the coloured tag on its card; the Free Spin uses it too).
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRCatalog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const bikes = [
    { id: 'storm',    name: 'STORM',     rarity: 'common',                 desc: 'White and teal sport bike with blade fairings.' },
    { id: 'crimson',  name: 'CRIMSON',   rarity: 'common',                 desc: 'Red racer with a pointed nose and flame decals.' },
    { id: 'nightfall',name: 'NIGHTFALL', rarity: 'common',                 desc: 'Black stealth bike with violet lines and a crescent.' },
    { id: 'sakura',   name: 'SAKURA',    rarity: 'common',                 desc: 'White and pink with cherry blossoms.' },
    { id: 'tidal',    name: 'TIDAL',     rarity: 'rare',                   desc: 'Deep blue with a great wave breaking over its side.' },
    { id: 'aegis',    name: 'AEGIS',     rarity: 'rare',      price: 600,  desc: 'Blue and gold armour with a shield fairing.' },
    { id: 'thunder',  name: 'THUNDER',   rarity: 'epic',      price: 900,  desc: 'Black superbike split open by yellow lightning.' },
    { id: 'hazard',   name: 'HAZARD',    rarity: 'epic',      price: 900,  desc: 'Dark armour, acid-green circuits and warning stripes.' },
    { id: 'jade',     name: 'JADE',      rarity: 'epic',      price: 1000, desc: 'Green dragon scales edged with gold.' },
    { id: 'phoenix',  name: 'PHOENIX',   rarity: 'legendary', price: 1500, desc: 'Layers of fire with a tail of golden feathers.' },
    { id: 'mirage',   name: 'MIRAGE',    rarity: 'legendary', price: 1500, desc: 'A shell of holographic pearl on swirling wheels.' },
    { id: 'reaper',   name: 'REAPER',    rarity: 'legendary', price: 1800, desc: 'A skull, a rib cage, and cold fire burning inside.' },
    { id: 'apex',     name: 'APEX',      rarity: 'rare',      price: 700,  desc: 'Grand Prix racer with wings on its nose and a carbon rear wheel.' },
    { id: 'mantis',   name: 'MANTIS',    rarity: 'epic',      price: 1000, desc: 'Naked streetfighter in an orange tube frame, four loud pipes.' },
    { id: 'ion',      name: 'ION',       rarity: 'epic',      price: 1200, desc: 'Electric. Open wheels without hubs and a window right through it.' },
    { id: 'jet',      name: 'WARBIRD',   rarity: 'legendary', price: 1800, desc: 'Half fighter jet: canopy, tail fins, a burner and a shark grin.' },
    { id: 'spectra',  name: 'SPECTRA',   rarity: 'legendary', price: 2000, desc: 'A supercar on two wheels. Its paint turns from violet to teal.' },
    { id: 'gyro',     name: 'GYRO',      rarity: 'legendary', price: 2200, desc: 'Steam and brass: you ride between two giant rings, over a copper boiler.' },
    { id: 'hover',    name: 'ZERO-G',    rarity: 'legendary', price: 2500, desc: 'No wheels at all. Liquid chrome that floats on rings of light, two jets behind.' },
    { id: 'pixel',    name: '8-BIT',     rarity: 'epic',      price: 1200, desc: 'Built from blocks, with a heart on its side and square fire out of its pipe.' },
    { id: 'geode',    name: 'GEODE',     rarity: 'epic',      price: 1400, desc: 'Grown, not built: glowing crystals on black rock, wheels made of shards.' },
    { id: 'bushido',  name: 'BUSHIDO',   rarity: 'legendary', price: 2600, desc: 'Red samurai armour on wheels of sword blades, two swords through its tail.' },
    { id: 'seraph',   name: 'SERAPH',    rarity: 'legendary', price: 3000, desc: 'White and gold with real wings, a halo, and suns for wheels.' },
  ];
  // One main character; players change his look with outfits and caps.
  const riders = [
    { id: 'kai',      name: 'Kai',      desc: 'White hair, armoured suit. The lines glow in your colour.' },
  ];

  // Map themes (built in js/maps.js). Same arena size and rules on every map: only the look changes.
  const maps = [
    { id: 'harbor',  name: 'Frozen Harbor', desc: 'A snowed-in fjord under the northern lights: a tall ship, a village, a glacier.' },
    { id: 'sakura',  name: 'Sakura Night',  desc: 'Temple court under a giant moon: cherry trees, sky lanterns and falling petals.' },
  ];
  // Caps are worn instead of the helmet. Models: models/caps/<id>.glb.js. 'none' = nothing.
  const caps = [
    { id: 'none',     name: 'No Cap',                                      desc: 'Just the helmet.' },
    { id: 'bolt',     name: 'Bolt',      rarity: 'common',                 desc: 'Black cap with a yellow lightning flash.' },
    { id: 'drift',    name: 'Drift',     rarity: 'rare',                   desc: 'Knitted beanie and headphones that glow in your colour.' },
    { id: 'santa',    name: 'Santa',     rarity: 'rare',                   desc: 'Red, fluffy and flying in the wind. A present for everyone!' },
    { id: 'ember',    name: 'Ember',     rarity: 'rare',      price: 250,  desc: 'Flames all over, worn backwards.' },
    { id: 'ronin',    name: 'Ronin',     rarity: 'rare',      price: 300,  desc: 'Wide straw hat of a wandering swordsman.' },
    { id: 'outlaw',   name: 'Outlaw',    rarity: 'rare',      price: 300,  desc: 'Worn leather cowboy hat with a silver buckle.' },
    { id: 'kitsune',  name: 'Kitsune',   rarity: 'epic',      price: 400,  desc: 'White cap with a fox mask on the side.' },
    { id: 'neko',     name: 'Neko',      rarity: 'epic',      price: 500,  desc: 'Headphones with cat ears that glow in your colour.' },
    { id: 'norse',    name: 'Viking',    rarity: 'epic',      price: 500,  desc: 'Riveted steel, thick fur and two big horns.' },
    { id: 'wizard',   name: 'Wizard',    rarity: 'legendary', price: 900,  desc: 'Tall and bent, with stars and a moon that really shine.' },
    { id: 'jack',     name: 'Jack',      rarity: 'rare',                   desc: 'A carved pumpkin with a fire in your colour inside, and a bat on the back.' },
    { id: 'captain',  name: 'Captain',   rarity: 'epic',      price: 500,  desc: 'Pirate hat with skull and bones, and a feather with a burning tip.' },
    { id: 'halo',     name: 'Halo',      rarity: 'epic',      price: 600,  desc: 'A ring of light in your colour over two white wings.' },
    { id: 'pharaoh',  name: 'Pharaoh',   rarity: 'legendary', price: 900,  desc: 'Stripes of gold and deep blue, and a cobra on the brow.' },
    { id: 'king',     name: 'King',      rarity: 'legendary', price: 1200, desc: 'Golden crown, red velvet, white fur, and gems in your colour.' },
  ];
  // Outfits: a whole set of clothes with gloves, boots and a helmet of its own (a cap replaces that helmet). Models: models/outfits/<id>.glb.js.
  const outfits = [
    { id: 'none',     name: 'Racing Suit',                                 desc: 'Leather, steel armour and lines in your colour.' },
    { id: 'street',   name: 'Street',    rarity: 'rare',                   desc: 'Black techwear: hoodie, chest rig, cargo trousers. Its lines glow in your colour.' },
    { id: 'bones',    name: 'Bones',     rarity: 'epic',      price: 600,  desc: 'A skeleton that glows in the dark, with burning eyes.' },
    { id: 'shinobi',  name: 'Shinobi',   rarity: 'epic',      price: 800,  desc: 'Ninja in indigo: katana on the back, red scarf in the wind.' },
    { id: 'cosmo',    name: 'Cosmo',     rarity: 'legendary', price: 1200, desc: 'Astronaut suit with a jet pack, hoses and a big round helmet.' },
    { id: 'shogun',   name: 'Shogun',    rarity: 'legendary', price: 1500, desc: 'Red samurai armour, a grinning iron mask and golden horns.' },
    { id: 'nomad',    name: 'Nomad',     rarity: 'rare',      price: 500,  desc: 'Desert raider: brass goggles, leather straps, a teal scarf in the wind.' },
    { id: 'ace',      name: 'Ace',       rarity: 'epic',      price: 700,  desc: 'Fighter pilot with an oxygen mask, a map on the knee and a parachute.' },
    { id: 'hazmat',   name: 'Hazmat',    rarity: 'epic',      price: 800,  desc: 'Yellow rubber suit, gas mask and two tanks that glow in your colour.' },
    { id: 'mech',     name: 'Mech',      rarity: 'legendary', price: 1500, desc: 'Robot armour: a core in the chest, thrusters and wings on the back.' },
    { id: 'slayer',   name: 'Dragon Slayer', rarity: 'legendary', price: 1800, desc: 'Dark steel over red dragon scales, spikes, horns and a torn cape.' },
  ];
  // Light-trail looks (drawn by js/trails.js). Cosmetic only: every trail is the same wall in the game.
  // swatch: CSS used for the inventory tile.
  const trails = [
    { id: 'classic',    name: 'Classic Neon', rarity: 'common',    desc: 'The original glowing light wall.',
      swatch: 'linear-gradient(180deg,#fff 0 8%,#22e3ff 14%,#0b6f9c 100%)' },
    { id: 'pulse',      name: 'Pulse',        rarity: 'common',    desc: 'Energy pulses race along the wall towards you.',
      swatch: 'repeating-linear-gradient(90deg,#0b3c66 0 22px,#3ad1ff 30px,#fff 33px,#0b3c66 34px)' },
    { id: 'circuit',    name: 'Circuit',      rarity: 'rare',      desc: 'Glowing circuit-board traces flow through the wall.',
      swatch: 'linear-gradient(90deg,transparent 46%,#7dffb0 46% 54%,transparent 54%) 0 0/22px 22px,linear-gradient(0deg,transparent 46%,#7dffb0 46% 54%,transparent 54%) 0 0/34px 22px,#073326' },
    { id: 'frost',      name: 'Frost',        rarity: 'rare',      desc: 'See-through ice with twinkling glints and a frosty edge.',
      swatch: 'radial-gradient(circle at 30% 30%,#fff 0 3px,transparent 4px),radial-gradient(circle at 70% 60%,#fff 0 2px,transparent 3px),linear-gradient(180deg,#f2fbff,#9fdcff 40%,#3a7fc0)' },
    { id: 'rainbow',    name: 'Rainbow',      rarity: 'rare',      desc: 'Every colour flowing down the wall.',
      swatch: 'linear-gradient(90deg,#ff3b3b,#ffb13b,#fff23b,#3bff6e,#3bd5ff,#6a5bff,#ff3bd4)' },
    { id: 'speedlines', name: 'Speed Lines',  rarity: 'rare',      desc: 'Anime speed lines streaking past.',
      swatch: 'repeating-linear-gradient(0deg,#fff 0 7px,#14162a 7px 9px,#fff 9px 15px,#14162a 15px 16px)' },
    { id: 'blaze',      name: 'Blaze',        rarity: 'epic',      price: 600, desc: 'A wall of flickering flames that throws embers.',
      swatch: 'radial-gradient(ellipse 30% 60% at 25% 100%,#fff3b0,transparent),radial-gradient(ellipse 30% 75% at 70% 100%,#ffd23b,transparent),linear-gradient(0deg,#ff6a00,#c4160a 60%,#3a0a05)' },
    { id: 'glitch',     name: 'Glitch',       rarity: 'epic',      price: 600, desc: 'Broken pixels, scanlines and colour tears.',
      swatch: 'linear-gradient(90deg,#ff2bd6 0 20%,transparent 20% 55%,#19fff0 55% 70%,transparent 70%) 0 0/100% 9px,repeating-linear-gradient(0deg,#111 0 2px,#2a2a3a 2px 4px)' },
    { id: 'galaxy',     name: 'Galaxy',       rarity: 'legendary', price: 1200, desc: 'A slice of deep space full of stars and nebula.',
      swatch: 'radial-gradient(circle at 20% 30%,#fff 0 1.5px,transparent 2px),radial-gradient(circle at 75% 65%,#fff 0 1.5px,transparent 2px),radial-gradient(circle at 55% 25%,#fff 0 1px,transparent 1.5px),radial-gradient(ellipse at 60% 60%,#7b2bd6,transparent 60%),radial-gradient(ellipse at 30% 40%,#2b5bff,transparent 55%),#090416' },
    { id: 'sakura',     name: 'Sakura',       rarity: 'legendary', price: 1200, desc: 'Soft pink ribbon shedding cherry petals.',
      swatch: 'radial-gradient(ellipse 7px 4px at 30% 40%,#ff6fa8 98%,transparent),radial-gradient(ellipse 6px 3px at 70% 65%,#ff8fc0 98%,transparent),linear-gradient(0deg,#ffb3d1,#ffe9f2)' },
    { id: 'hex',        name: 'Hex Shield',   rarity: 'rare',      desc: 'A honeycomb force field in your colour, rippling with energy.',
      swatch: 'radial-gradient(circle at 50% 50%,transparent 55%,#5fd0ff 58% 64%,transparent 67%) 0 0/22px 19px,linear-gradient(180deg,#0d2a4a,#1a5f9a)' },
    { id: 'prism',      name: 'Prism',        rarity: 'rare',      desc: 'Holographic foil with a rainbow sheen and bright light sweeps.',
      swatch: 'linear-gradient(115deg,transparent 35%,rgba(255,255,255,.9) 45%,transparent 55%),linear-gradient(135deg,#ffb3f0,#b3d4ff 30%,#b3ffe0 55%,#fff3b3 80%,#ffb3c8)' },
    { id: 'plasma',     name: 'Plasma',       rarity: 'epic',      price: 600, desc: 'Swirling hot plasma with a white-hot core that throws sparks.',
      swatch: 'radial-gradient(ellipse 60% 18% at 50% 50%,#fff,transparent),radial-gradient(ellipse at 25% 40%,#ff1fcf,transparent 60%),radial-gradient(ellipse at 75% 60%,#19d9ff,transparent 60%),#1a0630' },
    { id: 'helix',      name: 'Helix',        rarity: 'epic',      price: 600, desc: 'Two strands of light twisting around each other.',
      swatch: 'radial-gradient(ellipse 18% 9% at 25% 30%,#7fe8ff,transparent),radial-gradient(ellipse 18% 9% at 25% 70%,#ff7ff0,transparent),radial-gradient(ellipse 18% 9% at 75% 70%,#7fe8ff,transparent),radial-gradient(ellipse 18% 9% at 75% 30%,#ff7ff0,transparent),#08102a' },
    { id: 'aurora',     name: 'Aurora',       rarity: 'legendary', price: 1200, desc: 'Shimmering curtains of northern lights.',
      swatch: 'repeating-linear-gradient(90deg,rgba(255,255,255,.18) 0 2px,transparent 2px 9px),linear-gradient(0deg,#39ff9a,#2fd1b0 35%,#8a4bff 75%,#0a0a2a)' },
    { id: 'void',       name: 'Void Rift',    rarity: 'legendary', price: 1200, desc: 'A black tear in space with crackling purple edges.',
      swatch: 'linear-gradient(0deg,#c36bff 0 6%,transparent 18% 82%,#c36bff 94%),radial-gradient(circle at 30% 50%,#fff 0 1px,transparent 1.5px),radial-gradient(circle at 70% 40%,#fff 0 1px,transparent 1.5px),#05000c' },
    { id: 'beat',       name: 'Beat',         rarity: 'rare',      desc: 'Music bars jumping to the beat in every colour.',
      swatch: 'linear-gradient(0deg,#ff2bd6 0 70%,transparent 70%) 0 100%/14px 100%,linear-gradient(0deg,#19d9ff 0 40%,transparent 40%) 7px 100%/14px 100%,repeating-linear-gradient(90deg,#0a0c20 0 2px,transparent 2px 7px),#0a0c20' },
    { id: 'tide',       name: 'Tide',         rarity: 'epic',      price: 600, desc: 'A rolling wave with a crest of white foam.',
      swatch: 'radial-gradient(circle at 12% 26%,#fff 0 9px,transparent 10px) 0 0/34px 100%,radial-gradient(circle at 60% 30%,#e8fbff 0 11px,transparent 12px) 0 0/34px 100%,linear-gradient(180deg,#bff1ff 0 26%,#2aa7e8 40%,#0b3f94)' },
    { id: 'soulfire',   name: 'Soulfire',     rarity: 'legendary', price: 1200, desc: 'Cold ghost flames with skulls drifting through them.',
      swatch: 'radial-gradient(circle at 44% 46%,#04121c 0 2.4px,transparent 3px),radial-gradient(circle at 56% 46%,#04121c 0 2.4px,transparent 3px),radial-gradient(ellipse 11px 12px at 50% 48%,#eafcff 96%,transparent),radial-gradient(ellipse 30% 80% at 22% 100%,#7ff0ff,transparent),radial-gradient(ellipse 30% 90% at 76% 100%,#5a8bff,transparent),linear-gradient(0deg,#1fc8e8,#0a2a5c 55%,#050a1c)' },
    { id: 'ink',        name: 'Ink Brush',    rarity: 'rare',      desc: 'One wild brush stroke, black ink over your colour, drops flying off.',
      swatch: 'radial-gradient(circle at 74% 14%,#0a0a10 0 4px,transparent 5px),radial-gradient(circle at 22% 10%,#3ad1ff 0 3px,transparent 4px),linear-gradient(176deg,transparent 0 20%,#3ad1ff 21% 34%,transparent 35%),repeating-linear-gradient(178deg,#07070c 0 9px,#1b5f8a 9px 10px,#07070c 10px 15px)' },
    { id: 'icespikes',  name: 'Ice Spikes',   rarity: 'epic',      price: 600, desc: 'A hedge of sharp crystals growing out of the ground.',
      swatch: 'linear-gradient(68deg,transparent 49%,#e8fbff 50%,#7fd0ff 62%,transparent 63%) 0 100%/34px 90% repeat-x,linear-gradient(-68deg,transparent 49%,#1f7fe0 50%,#0b4fb0 62%,transparent 63%) 14px 100%/34px 100% repeat-x,linear-gradient(0deg,#5fb8f5,#0a1a3a 60%)' },
    { id: 'hellfire',   name: 'Hellfire',     rarity: 'epic',      price: 700, desc: 'Tall drawn flames with sharp tongues and black smoke.',
      swatch: 'radial-gradient(ellipse 12% 62% at 18% 100%,#fff6c0,transparent),radial-gradient(ellipse 14% 78% at 48% 100%,#ffd23b,transparent),radial-gradient(ellipse 12% 58% at 80% 100%,#fff0a0,transparent),radial-gradient(ellipse 26% 105% at 30% 100%,#ff5a0a,transparent),radial-gradient(ellipse 26% 95% at 72% 100%,#ff3b0a,transparent),linear-gradient(0deg,#a30d02,#12020a 80%)' },
    { id: 'storm',      name: 'Thunderstorm', rarity: 'legendary', price: 1200, desc: 'Black clouds lit from inside, lightning shooting out of them.',
      swatch: 'linear-gradient(112deg,transparent 47%,#fff3b0 49% 51%,transparent 53%),radial-gradient(circle at 48% 55%,rgba(110,110,255,.85),transparent 34%),radial-gradient(circle at 16% 42%,#3a3f66 0 13px,transparent 14px),radial-gradient(circle at 78% 38%,#343a5e 0 15px,transparent 16px),radial-gradient(circle at 50% 30%,#464c78 0 14px,transparent 15px),#0b0c1a' },
    { id: 'phoenix',    name: 'Phoenix Wing', rarity: 'legendary', price: 1200, desc: 'Burning feathers laid over each other, edged with gold.',
      swatch: 'radial-gradient(ellipse 9px 24px at 25% 60%,transparent 78%,#ffd86a 80% 98%,transparent),radial-gradient(ellipse 9px 24px at 62% 48%,transparent 78%,#ffd86a 80% 98%,transparent),radial-gradient(ellipse 9px 24px at 25% 60%,#ff7a1a 80%,transparent),radial-gradient(ellipse 9px 24px at 62% 48%,#ff5a10 80%,transparent),linear-gradient(0deg,#8a0f06,#ff9a1f)' },
    { id: 'skyline',    name: 'Skyline',      rarity: 'rare',      desc: 'A city at night rolls by: lit windows, neon signs, blinking masts.',
      swatch: 'url(models/thumbs/trail-skyline.webp?1) 50% 50%/cover' },
    { id: 'arcade',     name: 'Arcade',       rarity: 'rare',      desc: 'Blocks and coins, with little pixel monsters hopping on top.',
      swatch: 'url(models/thumbs/trail-arcade.webp?1) 50% 50%/cover' },
    { id: 'clockwork',  name: 'Clockwork',    rarity: 'epic',      price: 600, desc: 'Brass and copper wheels turning into each other.',
      swatch: 'url(models/thumbs/trail-clockwork.webp?1) 50% 50%/cover' },
    { id: 'blades',     name: 'Blade Field',  rarity: 'epic',      price: 700, desc: 'A row of swords stuck in the ground, rags in your colour in the wind.',
      swatch: 'url(models/thumbs/trail-blades.webp?1) 50% 50%/cover' },
    { id: 'chompers',   name: 'Chompers',     rarity: 'legendary', price: 1200, desc: 'Hungry monster heads that bite, one after the other.',
      swatch: 'url(models/thumbs/trail-chompers.webp?1) 50% 50%/cover' },
    { id: 'kraken',     name: 'Kraken',       rarity: 'legendary', price: 1200, desc: 'Tentacles reach out of black water and curl.',
      swatch: 'url(models/thumbs/trail-kraken.webp?1) 50% 50%/cover' },
    { id: 'koi',        name: 'Koi Wave',     rarity: 'legendary', price: 1200, desc: 'Carp leap over the waves of an old woodblock print.',
      swatch: 'url(models/thumbs/trail-koi.webp?1) 50% 50%/cover' },
    { id: 'bonedragon', name: 'Bone Dragon',  rarity: 'legendary', price: 1500, desc: 'A dragon’s skeleton swims behind you, and its skull snaps at your back wheel.',
      swatch: 'url(models/thumbs/trail-bonedragon.webp?1) 50% 50%/cover' },
    { id: 'cats',       name: 'Lucky Cats',   rarity: 'rare',      desc: 'A row of lucky cats with gold coins, all waving at you.',
      swatch: 'url(models/thumbs/trail-cats.webp?1) 50% 50%/cover' },
    { id: 'chains',     name: 'Hell Chains',  rarity: 'epic',      price: 600, desc: 'Spiked links as thick as an arm, red hot where you have just been.',
      swatch: 'url(models/thumbs/trail-chains.webp?1) 50% 50%/cover' },
    { id: 'planets',    name: 'Planets',      rarity: 'epic',      price: 700, desc: 'One world after the other turning in the sun, and comets flying past.',
      swatch: 'url(models/thumbs/trail-planets.webp?1) 50% 50%/cover' },
    { id: 'spell',      name: 'Magic Circles', rarity: 'legendary', price: 1200, desc: 'Golden circles full of strange signs, ring turning against ring.',
      swatch: 'url(models/thumbs/trail-spell.webp?1) 50% 50%/cover' },
    { id: 'train',      name: 'Ghost Train',  rarity: 'legendary', price: 1500, desc: 'A steam train runs right behind your back wheel, ghosts at its windows.',
      swatch: 'url(models/thumbs/trail-train.webp?1) 50% 50%/cover' },
    { id: 'splash',    name: 'Paint Splash', rarity: 'epic',      price: 700, desc: 'Thick wet paint shooting up in every colour, drops flying off.',
      swatch: 'url(models/thumbs/trail-splash.webp?1) 50% 50%/cover' },
    { id: 'twister',   name: 'Whirlwind',    rarity: 'epic',      price: 700, desc: 'A row of twisters that rise, sway and sink, and carry everything along.',
      swatch: 'url(models/thumbs/trail-twister.webp?1) 50% 50%/cover' },
    { id: 'aura',      name: 'Power Aura',   rarity: 'legendary', price: 1200, desc: 'Raw power bursts out of the ground in your colour, and stones begin to float.',
      swatch: 'url(models/thumbs/trail-aura.webp?1) 50% 50%/cover' },
    { id: 'solar',     name: 'Solar Flare',  rarity: 'legendary', price: 1300, desc: 'The boiling skin of a sun: loops of fire rise out of it and fall back.',
      swatch: 'url(models/thumbs/trail-solar.webp?1) 50% 50%/cover' },
    { id: 'shadow',    name: 'Black Flame',  rarity: 'legendary', price: 1500, desc: 'Fire that swallows the light. Sometimes something in it opens its eyes.',
      swatch: 'url(models/thumbs/trail-shadow.webp?1) 50% 50%/cover' },
    // the wide ones: bodies of their own, about 1.7 m across (js/trails3d.js)
    { id: 'nitro',     name: 'Nitro Smoke',  rarity: 'epic',      price: 900, desc: 'Extra wide. Blue fire at the exhaust, then thick clouds in your colour, rolling and heaving.',
      swatch: 'url(models/thumbs/trail-nitro.webp?1) 50% 50%/cover' },
    { id: 'crystals',  name: 'Crystal Burst', rarity: 'epic',     price: 1000, desc: 'Extra wide. Crystals as tall as you shoot up out of the ground behind your bike.',
      swatch: 'url(models/thumbs/trail-crystals.webp?1) 50% 50%/cover' },
    { id: 'wildfire',  name: 'Wildfire',     rarity: 'legendary', price: 1600, desc: 'Extra wide. A fire as broad as a road: it leaps up, tears off and lights the ground.',
      swatch: 'url(models/thumbs/trail-wildfire.webp?1) 50% 50%/cover' },
    { id: 'tsunami',   name: 'Tsunami',      rarity: 'legendary', price: 1800, desc: 'Extra wide. A real wave rises behind you, curls over and breaks into foam.',
      swatch: 'url(models/thumbs/trail-tsunami.webp?1) 50% 50%/cover' },
    { id: 'warp',      name: 'Warp Drive',   rarity: 'legendary', price: 1800, desc: 'Extra wide. A tunnel of light: bands spin round a white beam, and rings fly past.',
      swatch: 'url(models/thumbs/trail-warp.webp?1) 50% 50%/cover' },
  ];
  // Kill effects: how your kills look to everyone, on the kill feed card (js/killfeed.js) and in the explosion (KILL_FX in game.html). Cosmetic only.
  const feeds = [
    { id: 'standard', name: 'Standard',  rarity: 'common',    desc: 'Clean glass card with a bar in your colour.' },
    { id: 'inferno',  name: 'Inferno',   rarity: 'epic',      price: 500, desc: 'A card on fire: licking flames and rising embers.' },
    { id: 'voltage',  name: 'Voltage',   rarity: 'epic',      price: 500, desc: 'Crackling electric arcs and a charged blue glow.' },
    { id: 'glitch',   name: 'Glitch',    rarity: 'epic',      price: 500, desc: 'Scanlines, colour split and broken signal slices.' },
    { id: 'blossom',  name: 'Blossom',   rarity: 'epic',      price: 500, desc: 'Cherry petals drifting over soft pink silk.' },
    { id: 'frost',    name: 'Frostbite', rarity: 'epic',      price: 500, desc: 'Ice crystals creep in and snow falls.' },
    { id: 'toxic',    name: 'Toxic',     rarity: 'epic',      price: 500, desc: 'Green slime running down, bubbles popping.' },
    { id: 'gold',     name: 'Gold Rush', rarity: 'legendary', price: 900, desc: 'Polished gold with a light sweep and sparkles.' },
    { id: 'nebula',   name: 'Nebula',    rarity: 'legendary', price: 900, desc: 'Drifting nebula clouds, twinkling stars and a comet.' },
    { id: 'reaper',   name: 'Soul Reaper', rarity: 'legendary', price: 900, desc: 'Black smoke, a swinging scythe and a skull with burning eyes.' },
    { id: 'fireworks',name: 'Fireworks', rarity: 'legendary', price: 900, desc: 'Rockets bursting in every colour over a night sky.' },
    { id: 'comic',    name: 'Comic',     rarity: 'epic',      price: 500, desc: 'POW! BAM! BOOM! A comic page explodes where they stood.' },
    { id: 'thunder',  name: 'Thunder God', rarity: 'epic',    price: 500, desc: 'Lightning strikes them from the sky.' },
    { id: 'meteor',   name: 'Meteor',    rarity: 'legendary', price: 900, desc: 'A burning rock falls on them and the ground goes up.' },
    { id: 'blackhole',name: 'Black Hole', rarity: 'legendary', price: 900, desc: 'A black hole opens, swallows everything and closes.' },
    { id: 'phoenix',  name: 'Phoenix',   rarity: 'legendary', price: 900, desc: 'A bird of fire rises out of the wreck.' },
    { id: 'slash',     name: 'Samurai Cut', rarity: 'epic', price: 500, desc: 'Three cuts through the dark, then one great swing.' },
    { id: 'rune',      name: 'Summoning', rarity: 'epic', price: 500, desc: 'A magic circle opens under them, and something looks out of the light.' },
    { id: 'tornado',   name: 'Twister', rarity: 'epic', price: 500, desc: 'A whirlwind picks up everything that is left.' },
    { id: 'rip',       name: 'Rest in Peace', rarity: 'epic', price: 500, desc: 'A gravestone drops out of the sky, and a small ghost floats away.' },
    { id: 'gameover',  name: 'Game Over', rarity: 'epic', price: 500, desc: 'Eight bits, two words, no more lives.' },
    { id: 'chomp',     name: 'Chomp', rarity: 'legendary', price: 900, desc: 'Something huge comes out of the ground and swallows them.' },
    { id: 'ufo',       name: 'Abduction', rarity: 'legendary', price: 900, desc: 'A flying saucer beams the wreck up and is gone.' },
    { id: 'sword',     name: 'Heaven’s Sword', rarity: 'legendary', price: 900, desc: 'A golden sword as tall as a house falls from the sky.' },
    { id: 'timestop',  name: 'Time Stop', rarity: 'legendary', price: 900, desc: 'A giant clock runs wild, stops, and breaks into pieces.' },
    { id: 'rose',      name: 'Death Rose', rarity: 'legendary', price: 900, desc: 'A giant rose grows out of the wreck, opens, and falls apart.' },
    { id: 'bonk',      name: 'Bonk!', rarity: 'epic', price: 500, desc: 'A toy hammer as big as a truck comes down on them.' },
    { id: 'busted',    name: 'Busted!', rarity: 'epic', price: 500, desc: 'A cage drops on them and the siren goes off.' },
    { id: 'orbital',   name: 'Orbital Strike', rarity: 'legendary', price: 1000, desc: 'A frame closes round them, then a pillar of light comes down from orbit.' },
    { id: 'wyrm',      name: 'Rising Dragon', rarity: 'legendary', price: 1000, desc: 'A jade dragon winds its way up out of the ground and roars.' },
    { id: 'paw',       name: 'Bad Kitty', rarity: 'epic', price: 500, desc: 'A cat’s paw as big as a house pats them flat.' },
    { id: 'jackpot',   name: 'Jackpot', rarity: 'epic', price: 500, desc: 'A slot machine jumps up, three sevens, and it rains gold.' },
    { id: 'breaker',   name: 'Monster Wave', rarity: 'legendary', price: 1000, desc: 'A wave as high as a house rears up, curls over and comes down on them.' },
    { id: 'volcano',   name: 'Volcano', rarity: 'legendary', price: 1000, desc: 'A volcano breaks through the floor right under them.' },
    { id: 'grip',      name: 'Kraken’s Grip', rarity: 'legendary', price: 1000, desc: 'Black water opens, arms come up, take hold and pull everything under.' },
    { id: 'doom',      name: 'Doom Cloud', rarity: 'legendary', price: 1000, desc: 'A mushroom cloud goes up, grows a skull, and laughs at them.' },
  ];
  // Daily free spin: 8 wheel segments (clockwise from the top). weight = chance out of the total.
  // Item segments give a random item from that pool; an item you already own turns into Volts (DUPE_VOLTS).
  const spinWheel = [
    { id: 'v50',       type: 'volts', amount: 50,  label: '50',        sub: 'VOLTS',      weight: 24, color: '#2d6bff' },
    { id: 'epic',      type: 'item',  pool: 'trail:epic',      label: 'EPIC',      sub: 'TRAIL',      weight: 12, color: '#8b3be0' },
    { id: 'v100',      type: 'volts', amount: 100, label: '100',       sub: 'VOLTS',      weight: 17, color: '#1fa9e6' },
    { id: 'bike',      type: 'item',  pool: 'bike:epic',       label: 'BIKE',      sub: 'EPIC',       weight: 7,  color: '#14936a' },
    { id: 'v25',       type: 'volts', amount: 25,  label: '25',        sub: 'VOLTS',      weight: 20, color: '#2d6bff' },
    { id: 'legendary', type: 'item',  pool: 'legendary',       label: 'LEGEND',    sub: 'ANY ITEM',   weight: 4,  color: '#ff7a1f' },
    { id: 'outfit',    type: 'item',  pool: 'outfit',          label: 'OUTFIT',    sub: 'OR CAP',     weight: 12, color: '#d43b8a' },
    { id: 'v250',      type: 'volts', amount: 250, label: '250',       sub: 'VOLTS',      weight: 4,  color: '#e0a21a' },
  ];
  const DUPE_VOLTS = { common: 30, rare: 60, epic: 120, legendary: 300 };
  const SPIN_COOLDOWN_MS = 24 * 3600 * 1000;
  // every item a spin segment can give: [{ kind, id }]  (only things that are also sold: the rest everyone has)
  const spinPool = pool => {
    const sold = (kinds, ok) => kinds.flatMap(kind => LISTS[kind].filter(x => x.locked && ok(x.rarity)).map(x => ({ kind, id: x.id })));
    if (pool === 'legendary') return sold(Object.keys(LISTS), r => r === 'legendary');
    if (pool === 'outfit') return sold(['outfit', 'cap'], r => r !== 'legendary');
    const [kind, rarity] = pool.split(':');
    return sold([kind], r => r === rarity);
  };
  // ---------------- who may use what
  const LISTS = Object.assign(Object.create(null), { bike: bikes, rider: riders, cap: caps, outfit: outfits, trail: trails, feed: feeds });
  for (const kind in LISTS) for (const it of LISTS[kind]) it.locked = !!it.price;      // locked: has to be bought (or won) first
  const item = (kind, id) => (LISTS[kind] || []).find(x => x.id === id) || null;
  const free = (kind, id) => { const it = item(kind, id); return !!it && !it.locked; };
  // The look nobody can lose. fitLook puts back the standard item for anything in `look` that isn't theirs
  // (owns(kind, id) -> bool) and returns true when it changed something.
  const STANDARD = { bike: 'storm', rider: 'kai', cap: 'none', outfit: 'none', trail: 'classic', feed: 'standard' };
  const fitLook = (look, owns) => {
    let changed = false;
    for (const kind in STANDARD) if (look[kind] !== STANDARD[kind] && !owns(kind, look[kind])) { look[kind] = STANDARD[kind]; changed = true; }
    return changed;
  };
  const has = (list, id) => list.some(x => x.id === id);
  const pick = list => list[Math.floor(Math.random() * list.length)].id;
  return {
    bikes, riders, maps, caps, outfits, trails, feeds,
    spinWheel, spinPool, DUPE_VOLTS, SPIN_COOLDOWN_MS,
    LISTS, STANDARD, item, free, fitLook,
    dupeVolts: (kind, id) => DUPE_VOLTS[(item(kind, id) || {}).rarity] || 30,
    trail: id => trails.find(t => t.id === id) || trails[0],
    validTrail: id => (has(trails, id) ? id : 'classic'),
    randomTrail: () => pick(trails),
    feed: id => feeds.find(f => f.id === id) || feeds[0],
    validFeed: id => (has(feeds, id) ? id : 'standard'),
    randomFeed: () => (Math.random() < 0.5 ? 'standard' : pick(feeds)),
    cap: id => caps.find(c => c.id === id) || caps[0],
    outfit: id => outfits.find(o => o.id === id) || outfits[0],
    validCap: id => (has(caps, id) ? id : 'none'),
    validOutfit: id => (has(outfits, id) ? id : 'none'),
    randomCap: () => pick(caps),
    randomOutfit: () => pick(outfits),
    randomClothes: () => { const outfit = pick(outfits); return { outfit, cap: outfit !== 'none' && Math.random() < 0.7 ? 'none' : pick(caps) }; },      // (mostly with the outfit's own helmet)
    map: id => maps.find(m => m.id === id) || maps[0],
    validMap: id => (has(maps, id) ? id : maps[0].id),
    // 'random' or unknown -> pick one (used when a race starts)
    resolveMap: id => (has(maps, id) ? id : maps[Math.floor(Math.random() * maps.length)].id),
    bike: id => bikes.find(b => b.id === id) || bikes[0],
    rider: id => riders.find(r => r.id === id) || riders[0],
    validBike: id => (has(bikes, id) ? id : bikes[0].id),
    validRider: id => (has(riders, id) ? id : riders[0].id),
    randomBike: () => bikes[Math.floor(Math.random() * bikes.length)].id,
    randomRider: () => riders[Math.floor(Math.random() * riders.length)].id,
  };
});
