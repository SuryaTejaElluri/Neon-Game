// The pictures of the loading screens (js/loader.js), taken with the game's own camera (js/snap.js): node tools/make-models.js load
//   full eyes hand front                         the biker you see until your own has been photographed in the lobby
//   hero-<outfit>                                the poster's riders (POSTERS in js/loader.js)
//   crew-<outfit>, shades                        the line-up: who will you be, and what they look like in the dark
// (map-<id> are photographs of the maps themselves.)
async function loadingArt(save) {
  const STAR = { bike: 'reaper', outfit: 'bones', color: '#22d3ff', trail: 'soulfire' };
  const HEROES = [['shogun', 'hazard', '#ff3b30'], ['bones', 'reaper', '#22d3ff'], ['shinobi', 'jade', '#2fd158'], ['cosmo', 'phoenix', '#ff9500'], ['street', 'tidal', '#1e8cff'], ['slayer', 'spectra', '#b25cff'], ['mech', 'ion', '#22d3ff'], ['ace', 'jet', '#ffd60a'], ['hazmat', 'mantis', '#2fd158'], ['nomad', 'apex', '#ff3b30']];
  const CREW = [['street', 'tidal', '#1e8cff'], ['bones', 'reaper', '#22d3ff'], ['shinobi', 'jade', '#2fd158'], ['cosmo', 'mirage', '#ff9500'], ['shogun', 'hazard', '#ff3b30'], ['none', 'thunder', '#ffd60a', 'wizard'], ['ace', 'jet', '#ffd60a'], ['hazmat', 'mantis', '#2fd158'], ['nomad', 'apex', '#ff3b30'], ['slayer', 'spectra', '#b25cff'], ['mech', 'ion', '#22d3ff']];
  R.setPixelRatio(1); R.setSize(2400, 2000, false);
  const web = (c, q) => c.toDataURL('image/webp', q), studio = m => ({ THREE, renderer: R, scene: scene([m.root], null) });
  let m = await bike(STAR.bike, STAR), ctx = studio(m);
  for (const k of Object.keys(NRSnap.SIZES)) { const c = NRSnap.shoot(ctx, m, k, Math.round(NRSnap.SIZES[k] * 1.15)); await save(k, web(c, .82)); }
  for (const [outfit, b, color] of HEROES) { m = await bike(b, { outfit, color }); await save('hero-' + outfit, web(NRSnap.shoot(studio(m), m, 'hero', 840), .8)); }
  const sh = document.createElement('canvas'), H = 300, W = Math.round(H * NRSnap.VIEWS.crew.wide); sh.width = W * CREW.length; sh.height = H; const g = sh.getContext('2d'); let i = 0;
  for (const [outfit, b, color, cap] of CREW) { m = await bike(b, { outfit: outfit === 'none' ? null : outfit, cap, color }); const c = NRSnap.shoot(studio(m), m, 'crew', 560); await save('crew-' + outfit, web(c, .8)); g.drawImage(c, W * i++, 0, W, H); }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#04061a'; g.fillRect(0, 0, sh.width, H); await save('shades', web(sh, .5));
}
