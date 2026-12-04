// =====================================================================
// Bikes, riders, caps, jackets and maps players can pick (models built by blender/build_models.py).
// Shared by the lobby, the race page and the server (UMD: window.NRCatalog / require()).
// To add an item: add it to build_models.py, rebuild, then list it here.
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRCatalog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const bikes = [
    { id: 'storm',    name: 'STORM',     desc: 'White and teal sport bike with blade fairings.' },
    { id: 'crimson',  name: 'CRIMSON',   desc: 'Red racer with a pointed nose and flame decals.' },
    { id: 'nightfall',name: 'NIGHTFALL', desc: 'Black stealth bike with violet lines and a crescent.' },
    { id: 'sakura',   name: 'SAKURA',    desc: 'White and pink with cherry blossoms.' },
    { id: 'aegis',    name: 'AEGIS',     desc: 'Blue and gold armour with a shield fairing.' },
    { id: 'volt-mk1', name: 'VOLT MK I', desc: 'Sleek hull, hubless glowing wheels.' },
    { id: 'razor',    name: 'RAZOR',     desc: 'Low angular wedge with a rear wing.' },
    { id: 'titan',    name: 'TITAN',     desc: 'Heavy muscle bike, fat tyres, chrome pipes.' },
    { id: 'phantom',  name: 'PHANTOM',   desc: 'Smooth teardrop shell, covered wheels, tail fin.' },
    { id: 'spark',    name: 'SPARK',     desc: 'Light streetfighter with an open chrome frame.' },
    { id: 'hornet',   name: 'HORNET',    desc: 'Striped wasp body, wings and blade wheels.' },
    { id: 'glacier',  name: 'GLACIER',   desc: 'Frosted ice hull with crystal spikes.' },
    { id: 'dragster', name: 'DRAGSTER',  desc: 'Long rail, giant rear slick, exposed engine.' },
    { id: 'orbit',    name: 'ORBIT',     desc: 'Pearl pod with a glass dome and ring wheels.' },
    { id: 'scrapper', name: 'SCRAPPER',  desc: 'Rusty junkyard build, knobby tyres, cargo rack.' },
    { id: 'raptor',   name: 'RAPTOR',    desc: 'Dinosaur bike with a toothy head and a spiky tail.' },
    { id: 'bamboo',   name: 'BAMBOO',    desc: 'Panda bike with round ears and a paw print.' },
    { id: 'finbite',  name: 'FINBITE',   desc: 'Shark bike with a grin, gills and a tall fin.' },
    { id: 'kitsune',  name: 'KITSUNE',   desc: 'Fox bike with pointed ears and a fluffy tail.' },
    { id: 'leaper',   name: 'LEAPER',    desc: 'Frog bike with bulging eyes and spring legs.' },
    { id: 'inferno',  name: 'INFERNO',   desc: 'Fire engine bike with a siren and a ladder.' },
    { id: 'champion', name: 'CHAMPION',  desc: 'Wrestling bike with a mask, a cape and belt plates.' },
    { id: 'scarab',   name: 'SCARAB',    desc: 'White and gold bike with a beetle nose and wings.' },
    { id: 'arcane',   name: 'ARCANE',    desc: 'Starry wizard bike with an orb light and a hat tail.' },
    { id: 'saucer',   name: 'SAUCER',    desc: 'Alien bike with a glass canopy and a saucer ring.' },
  ];
  // One main character; players change his look with caps and jackets (outfits).
  const riders = [
    { id: 'kai',      name: 'Kai',      desc: 'The lead racer: white hair, teal visor band.' },
  ];

  // Map themes (built in js/maps.js). Same arena size and rules on every map: only the look changes.
  const maps = [
    { id: 'stadium', name: 'Sunny Stadium', desc: 'Daytime stadium, green hills and a city skyline.' },
    { id: 'canyon',  name: 'Desert Canyon', desc: 'Sunset over red mesas, cacti and balloons.' },
    { id: 'harbor',  name: 'Frozen Harbor', desc: 'Snowy night, ice floor, aurora and a lighthouse.' },
  ];
  // Caps (worn over the helmet) and jackets. 'none' = nothing. Model files: models/caps/<id>--<rider>.glb.js
  const caps = [
    { id: 'none',     name: 'No Cap',   desc: 'Just the helmet.' },
    { id: 'snapback', name: 'Snapback', desc: 'Red cap with a white brim.' },
    { id: 'beanie',   name: 'Beanie',   desc: 'Knitted teal beanie with a pompom.' },
    { id: 'viking',   name: 'Viking',   desc: 'Steel helm with curved horns.' },
    { id: 'crown',    name: 'Crown',    desc: 'Gold crown set with glowing gems.' },
    { id: 'mohawk',   name: 'Mohawk',   desc: 'Spiky crest that glows in your colour.' },
    { id: 'tophat',   name: 'Top Hat',  desc: 'Tall black silk hat with a red band.' },
    { id: 'cowboy',   name: 'Cowboy',   desc: 'Wide-brim leather hat.' },
    { id: 'propeller',name: 'Propeller',desc: 'Rainbow beanie with a spinning propeller.' },
    { id: 'catears',  name: 'Cat Ears', desc: 'Pink headband with cat ears.' },
    { id: 'pirate',   name: 'Pirate',   desc: 'Gold-trimmed tricorn with a skull.' },
  ];
  const jackets = [
    { id: 'none',    name: 'No Jacket', desc: 'Plain racing suit.' },
    { id: 'bomber',  name: 'Bomber',    desc: 'Brown leather with a fur collar.' },
    { id: 'varsity', name: 'Varsity',   desc: 'Red wool body, cream sleeves.' },
    { id: 'racer',   name: 'Racer',     desc: 'White racing jacket with glow stripes.' },
    { id: 'hoodie',  name: 'Hoodie',    desc: 'Grey hoodie, hood down.' },
    { id: 'puffer',  name: 'Puffer',    desc: 'Big orange quilted puffer.' },
    { id: 'tuxedo',  name: 'Tuxedo',    desc: 'Black tailcoat, white collar and bow tie.' },
    { id: 'hawaiian',name: 'Hawaiian',  desc: 'Short-sleeve teal shirt with flowers.' },
    { id: 'punk',    name: 'Punk',      desc: 'Sleeveless leather vest with spikes and chains.' },
    { id: 'windbreaker', name: 'Windbreaker', desc: 'Colour-block windbreaker with a hood.' },
    { id: 'samurai', name: 'Samurai',   desc: 'Lacquered armour plates with gold cords.' },
  ];
  const has = (list, id) => list.some(x => x.id === id);
  const pick = list => list[Math.floor(Math.random() * list.length)].id;
  return {
    bikes, riders, maps, caps, jackets,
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
