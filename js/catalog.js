// =====================================================================
// Bikes, riders, caps, jackets and maps players can pick.
// Shared by the lobby, the race page and the server (UMD: window.NRCatalog / require()).
// To add an item: draw it in tools/workshop, build it with "node tools/make-models.js <kind>:<id>", then list it here.
// price: what it costs in the Volts Shop. No price = everyone has it from the start, guests too.
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRCatalog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const bikes = [
    { id: 'storm',    name: 'STORM',                  desc: 'White and teal sport bike with blade fairings.' },
    { id: 'crimson',  name: 'CRIMSON',                desc: 'Red racer with a pointed nose and flame decals.' },
    { id: 'nightfall',name: 'NIGHTFALL',              desc: 'Black stealth bike with violet lines and a crescent.' },
    { id: 'sakura',   name: 'SAKURA',                 desc: 'White and pink with cherry blossoms.' },
    { id: 'thunder',  name: 'THUNDER',                desc: 'Black superbike split open by yellow lightning.' },
    { id: 'phoenix',  name: 'PHOENIX',                desc: 'Layers of fire with a tail of golden feathers.' },
    { id: 'aegis',    name: 'AEGIS',     price: 1000, desc: 'Blue and gold armour with a shield fairing.' },
    { id: 'raptor',   name: 'RAPTOR',    price: 800,  desc: 'Dinosaur bike with a toothy head and a spiky tail.' },
    { id: 'bamboo',   name: 'BAMBOO',    price: 700,  desc: 'Panda bike with round ears and a paw print.' },
    { id: 'finbite',  name: 'FINBITE',   price: 750,  desc: 'Shark bike with a grin, gills and a tall fin.' },
    { id: 'kitsune',  name: 'KITSUNE',   price: 900,  desc: 'Fox bike with pointed ears and a fluffy tail.' },
    { id: 'inferno',  name: 'INFERNO',   price: 700,  desc: 'Fire engine bike with a siren and a ladder.' },
    { id: 'scarab',   name: 'SCARAB',    price: 800,  desc: 'White and gold bike with a beetle nose and wings.' },
  ];
  // One main character; players change his look with caps and jackets (outfits).
  const riders = [
    { id: 'kai',      name: 'Kai',      desc: 'White hair, armoured suit. The lines glow in your colour.' },
  ];

  // Map themes (built in js/maps.js). Same arena size and rules on every map: only the look changes.
  const maps = [
    { id: 'harbor',  name: 'Frozen Harbor', desc: 'Snowy night, ice floor, aurora and a lighthouse.' },
  ];
  // Caps (worn instead of the helmet) and jackets (over the suit). 'none' = nothing. Models: models/caps/<id>.glb.js
  const caps = [
    { id: 'none',     name: 'No Cap',                desc: 'Just the helmet.' },
    { id: 'bolt',     name: 'Bolt',                  desc: 'Black cap with a yellow lightning flash.' },
    { id: 'drift',    name: 'Drift',                 desc: 'Knitted beanie and headphones that glow in your colour.' },
    { id: 'ember',    name: 'Ember',    price: 250,  desc: 'Flames all over, worn backwards.' },
    { id: 'ronin',    name: 'Ronin',    price: 300,  desc: 'Wide straw hat of a wandering swordsman.' },
    { id: 'kitsune',  name: 'Kitsune',  price: 400,  desc: 'White cap with a fox mask on the side.' },
  ];
  const jackets = [
    { id: 'none',    name: 'No Jacket',              desc: 'Plain racing suit.' },
    { id: 'volt',    name: 'Volt',                   desc: 'Black leather with a lightning bolt on the back.' },
    { id: 'neon',    name: 'Neon',                   desc: 'Tech jacket with lines that glow in your colour.' },
    { id: 'oni',     name: 'Oni',       price: 350,  desc: 'Red hoodie with a demon mask on the back.' },
    { id: 'dragon',  name: 'Dragon',    price: 450,  desc: 'Navy varsity jacket with a jade dragon.' },
    { id: 'sakura',  name: 'Sakura',    price: 500,  desc: 'White kimono jacket with cherry blossoms and a bow.' },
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
    { id: 'lightning',  name: 'Lightning',    rarity: 'epic',      price: 600, desc: 'Crackling electric arcs with sudden flashes.',
      swatch: 'linear-gradient(115deg,transparent 40%,#fff 44%,#9fe4ff 46%,transparent 50%),linear-gradient(65deg,transparent 52%,#cfefff 55%,transparent 58%),#0b1a44' },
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
    { id: 'magma',      name: 'Magma',        rarity: 'epic',      price: 600, desc: 'Cracked rock with glowing lava flowing through it.',
      swatch: 'linear-gradient(120deg,transparent 45%,#ffb43b 48%,#ff4a0a 50%,transparent 53%),linear-gradient(60deg,transparent 60%,#ff6a1a 62%,transparent 65%),linear-gradient(0deg,#ff5a0a,#2a0f0a 45%,#140806)' },
    { id: 'helix',      name: 'Helix',        rarity: 'epic',      price: 600, desc: 'Two strands of light twisting around each other.',
      swatch: 'radial-gradient(ellipse 18% 9% at 25% 30%,#7fe8ff,transparent),radial-gradient(ellipse 18% 9% at 25% 70%,#ff7ff0,transparent),radial-gradient(ellipse 18% 9% at 75% 70%,#7fe8ff,transparent),radial-gradient(ellipse 18% 9% at 75% 30%,#ff7ff0,transparent),#08102a' },
    { id: 'aurora',     name: 'Aurora',       rarity: 'legendary', price: 1200, desc: 'Shimmering curtains of northern lights.',
      swatch: 'repeating-linear-gradient(90deg,rgba(255,255,255,.18) 0 2px,transparent 2px 9px),linear-gradient(0deg,#39ff9a,#2fd1b0 35%,#8a4bff 75%,#0a0a2a)' },
    { id: 'void',       name: 'Void Rift',    rarity: 'legendary', price: 1200, desc: 'A black tear in space with crackling purple edges.',
      swatch: 'linear-gradient(0deg,#c36bff 0 6%,transparent 18% 82%,#c36bff 94%),radial-gradient(circle at 30% 50%,#fff 0 1px,transparent 1.5px),radial-gradient(circle at 70% 40%,#fff 0 1px,transparent 1.5px),#05000c' },
  ];
  // Kill feed effects (drawn by js/killfeed.js): how your kills look in everyone's kill feed. Cosmetic only.
  const feeds = [
    { id: 'standard', name: 'Standard',  rarity: 'common',    desc: 'Clean glass card with a bar in your colour.' },
    { id: 'inferno',  name: 'Inferno',   rarity: 'epic',      price: 500, desc: 'A card on fire: licking flames and rising embers.' },
    { id: 'voltage',  name: 'Voltage',   rarity: 'epic',      price: 500, desc: 'Crackling electric arcs and a charged blue glow.' },
    { id: 'glitch',   name: 'Glitch',    rarity: 'epic',      price: 500, desc: 'Scanlines, colour split and broken signal slices.' },
    { id: 'gold',     name: 'Gold Rush', rarity: 'legendary', price: 900, desc: 'Polished gold with a light sweep and sparkles.' },
    { id: 'nebula',   name: 'Nebula',    rarity: 'legendary', price: 900, desc: 'Drifting nebula clouds, twinkling stars and a comet.' },
  ];
  // Daily free spin: 8 wheel segments (clockwise from the top). weight = chance out of the total.
  // Item segments give a random item from that pool; an item you already own turns into Volts (DUPE_VOLTS).
  const spinWheel = [
    { id: 'v50',       type: 'volts', amount: 50,  label: '50',        sub: 'VOLTS',      weight: 22, color: '#2d6bff' },
    { id: 'epic',      type: 'item',  pool: 'trail:epic',      label: 'EPIC',      sub: 'TRAIL',      weight: 12, color: '#8b3be0' },
    { id: 'v100',      type: 'volts', amount: 100, label: '100',       sub: 'VOLTS',      weight: 16, color: '#1fa9e6' },
    { id: 'bike',      type: 'item',  pool: 'bike',            label: 'BIKE',      sub: 'ANY BIKE',   weight: 10, color: '#14936a' },
    { id: 'v25',       type: 'volts', amount: 25,  label: '25',        sub: 'VOLTS',      weight: 20, color: '#2d6bff' },
    { id: 'legendary', type: 'item',  pool: 'trail:legendary', label: 'LEGEND',    sub: 'TRAIL',      weight: 4,  color: '#ff7a1f' },
    { id: 'outfit',    type: 'item',  pool: 'outfit',          label: 'OUTFIT',    sub: 'CAP/JACKET', weight: 12, color: '#d43b8a' },
    { id: 'v250',      type: 'volts', amount: 250, label: '250',       sub: 'VOLTS',      weight: 4,  color: '#e0a21a' },
  ];
  const DUPE_VOLTS = { common: 30, rare: 60, epic: 120, legendary: 300, bike: 80, cap: 50, jacket: 50 };
  const SPIN_COOLDOWN_MS = 24 * 3600 * 1000;
  // every item a spin segment can give: [{ kind, id }]  (only things that are also sold: the rest everyone has)
  const spinPool = pool => {
    const sold = kind => LISTS[kind].filter(x => x.locked).map(x => ({ kind, id: x.id }));
    if (pool === 'bike') return sold('bike');
    if (pool === 'outfit') return [...sold('cap'), ...sold('jacket')];
    const [, rarity] = pool.split(':');
    return trails.filter(t => t.rarity === rarity).map(t => ({ kind: 'trail', id: t.id }));
  };
  // ---------------- who may use what
  const LISTS = Object.assign(Object.create(null), { bike: bikes, rider: riders, cap: caps, jacket: jackets, trail: trails, feed: feeds });
  for (const kind in LISTS) for (const it of LISTS[kind]) it.locked = !!it.price;      // locked: has to be bought (or won) first
  const item = (kind, id) => (LISTS[kind] || []).find(x => x.id === id) || null;
  const free = (kind, id) => { const it = item(kind, id); return !!it && !it.locked; };
  // The look nobody can lose. fitLook puts back the standard item for anything in `look` that isn't theirs
  // (owns(kind, id) -> bool) and returns true when it changed something.
  const STANDARD = { bike: 'storm', rider: 'kai', cap: 'none', jacket: 'none', trail: 'classic', feed: 'standard' };
  const fitLook = (look, owns) => {
    let changed = false;
    for (const kind in STANDARD) if (look[kind] !== STANDARD[kind] && !owns(kind, look[kind])) { look[kind] = STANDARD[kind]; changed = true; }
    return changed;
  };
  const has = (list, id) => list.some(x => x.id === id);
  const pick = list => list[Math.floor(Math.random() * list.length)].id;
  return {
    bikes, riders, maps, caps, jackets, trails, feeds,
    spinWheel, spinPool, DUPE_VOLTS, SPIN_COOLDOWN_MS,
    LISTS, STANDARD, item, free, fitLook,
    dupeVolts: (kind, id) => kind === 'trail' ? DUPE_VOLTS[(trails.find(t => t.id === id) || {}).rarity] || 30 : DUPE_VOLTS[kind] || 30,
    trail: id => trails.find(t => t.id === id) || trails[0],
    validTrail: id => (has(trails, id) ? id : 'classic'),
    randomTrail: () => pick(trails),
    feed: id => feeds.find(f => f.id === id) || feeds[0],
    validFeed: id => (has(feeds, id) ? id : 'standard'),
    randomFeed: () => (Math.random() < 0.5 ? 'standard' : pick(feeds)),
    cap: id => caps.find(c => c.id === id) || caps[0],
    jacket: id => jackets.find(j => j.id === id) || jackets[0],
    validCap: id => (has(caps, id) ? id : 'none'),
    validJacket: id => (has(jackets, id) ? id : 'none'),
    randomCap: () => pick(caps),
    randomJacket: () => pick(jackets),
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
