// =====================================================================
// Bikes, riders, outfits, companions, trails, kill effects and maps players can pick.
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
    { id: 'patrol',   name: 'PATROL',    rarity: 'epic',      price: 1500, desc: 'Police interceptor: red and blue lights, a bumper bar, chequered flanks.' },
    { id: 'vice',     name: 'VICE',      rarity: 'epic',      price: 1600, desc: 'Cyberpunk street racer. Circuits glow behind its dark glass, a turbo in the middle.' },
    { id: 'starfall', name: 'STARFALL',  rarity: 'legendary', price: 2400, desc: 'A whole galaxy in its paint, blades of a comet for a tail, planets in its wheels.' },
    { id: 'colossus', name: 'COLOSSUS',  rarity: 'legendary', price: 2800, desc: 'A battle robot on two wheels: glowing eyes, a reactor, four thrusters.' },
    { id: 'maharaja', name: 'MAHARAJA',  rarity: 'legendary', price: 3200, desc: 'Peacock blue and engraved gold, rubies, emeralds and a train of feathers.' },
    { id: 'cryo',     name: 'CRYO',      rarity: 'legendary', price: 3400, desc: 'Cut out of a glacier. A star burns in its frozen heart, icicles hang under it.' },
    { id: 'wyvern',   name: 'WYVERN',    rarity: 'legendary', price: 3600, desc: 'A black dragon: horns, fangs, red wings, and lava between its scales.' },
    { id: 'chronos',  name: 'CHRONOS',   rarity: 'legendary', price: 3800, desc: 'A golden time machine: a clock for an engine, gears all over, an hourglass in its tail.' },
  ];
  // One main character; players change his look with outfits.
  const riders = [
    { id: 'kai',      name: 'Kai',      desc: 'White hair, armoured suit. The lines glow in your colour.' },
  ];

  // Map themes (built in js/maps.js). Same arena size and rules on every map: only the look changes.
  const maps = [
    { id: 'harbor',  name: 'Frozen Harbor', desc: 'A snowed-in fjord under the northern lights: a tall ship, a village, a glacier.' },
    { id: 'sakura',  name: 'Sakura Night',  desc: 'Temple court under a giant moon: cherry trees, sky lanterns and falling petals.' },
  ];
  // Outfits: a whole set of clothes with gloves, boots and headgear of its own. Models: models/outfits/<id>.glb.js. (Caps left the game on 2026-12-31: every outfit is complete now.)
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
    { id: 'interceptor', name: 'Interceptor', rarity: 'legendary', price: 1600, desc: 'Motorcycle police of tomorrow: mirror visor, light bar in red and blue, white armour plates.' },
    { id: 'pulse',    name: 'Pulse',     rarity: 'legendary', price: 1700, desc: 'A DJ with a black mirror for a face: an equalizer on it, big headphones, a neon jacket.' },
    { id: 'plague',   name: 'Plague Doctor', rarity: 'legendary', price: 1900, desc: 'A long beak mask with glowing goggles, a wide leather hat, green vials on his belts.' },
    { id: 'viking',   name: 'Viking Jarl', rarity: 'legendary', price: 2000, desc: 'Horned iron helmet, a veil of chain mail, wolf fur and golden knots.' },
    { id: 'ghostcaptain', name: 'Ghost Captain', rarity: 'legendary', price: 2100, desc: 'Undead pirate: a skull with a braided beard, a three-cornered hat with a red feather, golden epaulettes.' },
    { id: 'jackal',   name: 'Jackal Guard', rarity: 'legendary', price: 2200, desc: 'Guard of a king\u2019s tomb: a jackal\u2019s head, black scales, gold and lapis blue.' },
    { id: 'frostking', name: 'Frost King', rarity: 'legendary', price: 2300, desc: 'A crown of ice on a silver helmet, crystals on shoulders, arms and shins, white fur.' },
    { id: 'maharaja', name: 'Maharaja',  rarity: 'legendary', price: 2400, desc: 'Turban with a ruby and peacock feathers, a golden mask, engraved golden armour.' },
    { id: 'timekeeper', name: 'Timekeeper', rarity: 'legendary', price: 2500, desc: 'One eye is a clock, the other a telescope: a brass mask, a top hat with goggles, gears everywhere.' },
    { id: 'paladin',  name: 'Paladin',   rarity: 'legendary', price: 2600, desc: 'Knight of light: white and golden plates, a winged helmet with a blue plume, a sun on his chest.' },
  ];
  // Companions fly beside you (js/buddies.js: their bodies are code; pictures: node tools/make-buddies.js). Cosmetic only. 'none' = you ride alone.
  const buddies = [
    { id: 'none',     name: 'No Companion',                                desc: 'You ride alone.' },
    { id: 'robo',     name: 'Sprig',     rarity: 'common',                 desc: 'A forest sprite with two spinning leaves. It spirals up, then floats back down.' },
    { id: 'boo',      name: 'Piko',      rarity: 'rare',      price: 500,  desc: 'A red panda courier who banks a paper plane from side to side.' },
    { id: 'mochi',    name: 'Mochi',     rarity: 'rare',      price: 600,  desc: 'A cherry blossom axolotl. Six pink gills fan out with every paddle.' },
    { id: 'hoot',     name: 'Nyx',       rarity: 'epic',      price: 800,  desc: 'A little vampire bat. It beats its wings three times, then glides.' },
    { id: 'ember',    name: 'Homura',    rarity: 'epic',      price: 900,  desc: 'A fire phoenix with five streaming plumes. Each wingbeat lifts it into the air.' },
    { id: 'koi',      name: 'Astra',     rarity: 'epic',      price: 1000, desc: 'A starry manta with rippling fins and a tiny moon in orbit.' },
    { id: 'riff',     name: 'Riff',      rarity: 'epic',      price: 1000, desc: 'A shark that nods to the beat. The bars on its headphones pulse as it swims.' },
    { id: 'ronin',    name: 'Ronin',     rarity: 'epic',      price: 1100, desc: 'A samurai cat in a crescent helmet. It crouches and springs forward, scarf flying.' },
    { id: 'drake',    name: 'Seiryu',    rarity: 'legendary', price: 1500, desc: 'A storm dragon with golden antlers. It winds through the air around a pearl in your colour.' },
    { id: 'oni',      name: 'Yuki',      rarity: 'legendary', price: 1700, desc: 'An ice spirit on crystal skates. It pushes off one foot at a time.' },
    { id: 'grim',     name: 'Ignis',     rarity: 'legendary', price: 1900, desc: 'A fire spirit with two floating fists. It throws a one-two punch and flares up.' },
    { id: 'kaze',     name: 'Kaze',      rarity: 'legendary', price: 1700, desc: 'A fox spirit with a red scarf and three tails that fan out behind you.' },
    { id: 'rivet',    name: 'Rivet',     rarity: 'legendary', price: 1900, desc: 'A rabbit racer who banks through turns on a twin-jet hoverboard.' },
    { id: 'yume',     name: 'Yume',      rarity: 'legendary', price: 1700, desc: 'A moon witch who swoops by on a broom with a star inside its crescent.' },
    { id: 'raiko',    name: 'Raiko',     rarity: 'legendary', price: 1900, desc: 'A racing mecha with twin thrusters. It fires two quick bursts, then glides.' },
  ];
  // Light trails (js/trails3d.js): bodies of their own, as wide as the bike. Cosmetic only: every trail is the same wall in the game.
  // swatch: CSS used for the inventory tile, a photograph of the trail itself (node tools/make-models.js trail:<id>).
  const trails = [
    { id: 'lightcore', name: 'Neon Core',     rarity: 'common',    desc: 'Arrowheads of glass, each one flying out of the next, with a white-hot wire burning inside.',
      swatch: 'url(models/thumbs/trail-lightcore.webp?2) 50% 50%/cover' },
    { id: 'synth',     name: 'Retro Peaks',   rarity: 'rare',      desc: 'Mountains out of an old video game: they jump to the beat, neon on every edge.',
      swatch: 'url(models/thumbs/trail-synth.webp?2) 50% 50%/cover' },
    { id: 'silk',      name: 'Golden Silk',   rarity: 'epic',      price: 800, desc: 'A broad cloth in your colour with a golden hem, and a white one winding round it in the wind.',
      swatch: 'url(models/thumbs/trail-silk.webp?2) 50% 50%/cover' },
    { id: 'riptide',   name: 'Riptide',       rarity: 'epic',      price: 900, desc: 'Your wheel ploughs through water: it shoots up on both sides, curls over and falls back.',
      swatch: 'url(models/thumbs/trail-riptide.webp?2) 50% 50%/cover' },
    { id: 'drones',    name: 'Drone Squad',   rarity: 'epic',      price: 900, desc: 'Drones fly up behind you and hang a fence of laser beams between them.',
      swatch: 'url(models/thumbs/trail-drones.webp?1) 50% 50%/cover' },
    { id: 'quake',     name: 'Earthbreaker',  rarity: 'epic',      price: 1000, desc: 'The ground breaks open: slabs of rock, light in the crack, and stones that hang in the air.',
      swatch: 'url(models/thumbs/trail-quake.webp?2) 50% 50%/cover' },
    { id: 'nano',      name: 'Nano Swarm',    rarity: 'epic',      price: 1100, desc: 'Hundreds of metal cubes come flying in, lock into a wall that ripples, and fall apart again.',
      swatch: 'url(models/thumbs/trail-nano.webp?1) 50% 50%/cover' },
    { id: 'mercury',   name: 'Quicksilver',   rarity: 'legendary', price: 1400, desc: 'Liquid metal that swells and sinks, the whole sky mirrored in it, drops jumping out.',
      swatch: 'url(models/thumbs/trail-mercury.webp?2) 50% 50%/cover' },
    { id: 'phalanx',   name: 'Shield Wall',   rarity: 'legendary', price: 1500, desc: 'Painted Viking shields slam down on both sides, spears between them and a roof of shields on top.',
      swatch: 'url(models/thumbs/trail-phalanx.webp?1) 50% 50%/cover' },
    { id: 'quantum',   name: 'Quantum Rings', rarity: 'legendary', price: 1600, desc: 'Three rings turn round a burning core, each its own way, and lightning jumps from core to core.',
      swatch: 'url(models/thumbs/trail-quantum.webp?1) 50% 50%/cover' },
    { id: 'zero',      name: 'Absolute Zero', rarity: 'legendary', price: 1600, desc: 'Everything freezes behind you: huge ice crystals shoot out of the ground and snow whirls around them.',
      swatch: 'url(models/thumbs/trail-zero.webp?1) 50% 50%/cover' },
    { id: 'firestorm', name: 'Firestorm',     rarity: 'legendary', price: 1700, desc: 'Real fire you can look into: two rows of flames as high as your bike, with sparks flying out.',
      swatch: 'url(models/thumbs/trail-firestorm.webp?1) 50% 50%/cover' },
    { id: 'corona',    name: 'Solar Flare',   rarity: 'legendary', price: 1700, desc: 'The skin of the sun, boiling behind your wheel: arcs of glowing plasma leap out of it and fall back.',
      swatch: 'url(models/thumbs/trail-corona.webp?1) 50% 50%/cover' },
    { id: 'wolves',    name: 'Wolf Pack',     rarity: 'legendary', price: 1700, desc: 'A pack of wolves made of light gallops after you, dust under their paws.',
      swatch: 'url(models/thumbs/trail-wolves.webp?1) 50% 50%/cover' },
    { id: 'blackfire', name: 'Black Fire',    rarity: 'legendary', price: 1800, desc: 'Flames as black as the night. Only their edges glow, in your colour.',
      swatch: 'url(models/thumbs/trail-blackfire.webp?1) 50% 50%/cover' },
    { id: 'strike',    name: 'Thunderstrike', rarity: 'legendary', price: 1800, desc: 'Giant bolts of lightning crash down behind you, stick in the ground, and electricity jumps between them.',
      swatch: 'url(models/thumbs/trail-strike.webp?1) 50% 50%/cover' },
    { id: 'mecha',     name: 'Steel Serpent', rarity: 'legendary', price: 1800, desc: 'Armour plates sliding over each other, fins that snap up in a wave, and its head at your back wheel.',
      swatch: 'url(models/thumbs/trail-mecha.webp?2) 50% 50%/cover' },
    { id: 'quasar',    name: 'Quasar',        rarity: 'legendary', price: 1900, desc: 'A beam as bright as a star shoots out behind you, and threads of energy in your colour race round it.',
      swatch: 'url(models/thumbs/trail-quasar.webp?1) 50% 50%/cover' },
    { id: 'hoard',     name: 'Gold Fever',    rarity: 'legendary', price: 1900, desc: 'A treasure pours out behind you: heaps of gold coins, cut gems and crowns.',
      swatch: 'url(models/thumbs/trail-hoard.webp?1) 50% 50%/cover' },
    { id: 'ryu',       name: 'Sky Dragon',    rarity: 'legendary', price: 2000, desc: 'A dragon swims behind you: scales in your colour, a mane of fire, clouds under its belly.',
      swatch: 'url(models/thumbs/trail-ryu.webp?2) 50% 50%/cover' },
    { id: 'horizon',   name: 'Event Horizon', rarity: 'legendary', price: 2100, desc: 'A black hole, drawn out into a line: nothing comes back out of its core, and burning gas whirls round it.',
      swatch: 'url(models/thumbs/trail-horizon.webp?1) 50% 50%/cover' },
    { id: 'rift',      name: 'Star Rift',     rarity: 'legendary', price: 2300, desc: 'You tear space open: its edges burn in your colour, and behind them lies another galaxy.',
      swatch: 'url(models/thumbs/trail-rift.webp?1) 50% 50%/cover' },
    { id: 'cranes', name: 'Paper Flight', rarity: 'epic', desc: 'Folded cranes flap their gold-edged wings over a row of paper fans in your colour.',
      swatch: 'url(models/thumbs/trail-cranes.webp?1) 50% 50%/cover' },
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
    { id: 'outfit',    type: 'item',  pool: 'outfit',          label: 'OUTFIT',    sub: 'OR BUDDY',   weight: 12, color: '#d43b8a' },
    { id: 'v250',      type: 'volts', amount: 250, label: '250',       sub: 'VOLTS',      weight: 4,  color: '#e0a21a' },
  ];
  const DUPE_VOLTS = { common: 30, rare: 60, epic: 120, legendary: 300 };
  const SPIN_COOLDOWN_MS = 24 * 3600 * 1000;
  // every item a spin segment can give: [{ kind, id }]  (only things that are also sold: the rest everyone has)
  const spinPool = pool => {
    const sold = (kinds, ok) => kinds.flatMap(kind => LISTS[kind].filter(x => x.locked && ok(x.rarity)).map(x => ({ kind, id: x.id })));
    if (pool === 'legendary') return sold(Object.keys(LISTS), r => r === 'legendary');
    if (pool === 'outfit') return sold(['outfit', 'buddy'], r => r !== 'legendary');
    const [kind, rarity] = pool.split(':');
    return sold([kind], r => r === rarity);
  };
  // ---------------- who may use what
  const LISTS = Object.assign(Object.create(null), { bike: bikes, rider: riders, outfit: outfits, buddy: buddies, trail: trails, feed: feeds });
  for (const kind in LISTS) for (const it of LISTS[kind]) it.locked = !!it.price;      // locked: has to be bought (or won) first
  const item = (kind, id) => (LISTS[kind] || []).find(x => x.id === id) || null;
  const free = (kind, id) => { const it = item(kind, id); return !!it && !it.locked; };
  // The look nobody can lose. fitLook puts back the standard item for anything in `look` that isn't theirs
  // (owns(kind, id) -> bool) and returns true when it changed something.
  const STANDARD = { bike: 'storm', rider: 'kai', outfit: 'none', buddy: 'none', trail: 'lightcore', feed: 'standard' };
  const fitLook = (look, owns) => {
    let changed = false;
    for (const kind in STANDARD) if (look[kind] !== STANDARD[kind] && !owns(kind, look[kind])) { look[kind] = STANDARD[kind]; changed = true; }
    return changed;
  };
  const has = (list, id) => list.some(x => x.id === id);
  const pick = list => list[Math.floor(Math.random() * list.length)].id;
  return {
    bikes, riders, maps, outfits, buddies, trails, feeds,
    spinWheel, spinPool, DUPE_VOLTS, SPIN_COOLDOWN_MS,
    LISTS, STANDARD, item, free, fitLook,
    dupeVolts: (kind, id) => DUPE_VOLTS[(item(kind, id) || {}).rarity] || 30,
    trail: id => trails.find(t => t.id === id) || trails[0],
    validTrail: id => (has(trails, id) ? id : 'lightcore'),
    randomTrail: () => pick(trails),
    feed: id => feeds.find(f => f.id === id) || feeds[0],
    validFeed: id => (has(feeds, id) ? id : 'standard'),
    randomFeed: () => (Math.random() < 0.5 ? 'standard' : pick(feeds)),
    outfit: id => outfits.find(o => o.id === id) || outfits[0],
    validOutfit: id => (has(outfits, id) ? id : 'none'),
    randomOutfit: () => pick(outfits),
    buddy: id => buddies.find(b => b.id === id) || buddies[0],
    validBuddy: id => (has(buddies, id) ? id : 'none'),
    randomBuddy: () => (Math.random() < 0.5 ? 'none' : pick(buddies)),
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
