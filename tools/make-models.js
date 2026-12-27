// Builds the painted models:  node tools/make-models.js                          all of them
//                             node tools/make-models.js thunder rider:kai cap:bolt   only these
//                             node tools/make-models.js load                      the pictures of the loading screens, assets/load/
//                             node tools/make-models.js trails                    the tiles of the light trails that are photographs, models/thumbs/trail-<id>.webp
//                             node tools/make-models.js trail:warp                only this one
// Opens tools/workshop/index.html in a hidden Edge or Chrome, which draws and assembles bikes (tools/workshop/bikes.js), the
// rider (kai.js, suit.js), caps (caps.js) and outfits (outfits.js), and saves what it sends back: models/<kind>s/<id>.glb.js
// and the picture for shop and inventory, models/thumbs/<kind>-<id>.webp. Then list the item in js/catalog.js
// (and raise V in js/inventory.js when an old picture has changed: browsers keep them for a week).
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const EXE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (!EXE) { console.error('Needs Edge or Chrome.'); process.exit(1); }
let browser, dir, bad = 0;
const stop = code => { clearTimeout(late); server.close(); if (browser) browser.kill(); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(code); }, 500); };
const late = setTimeout(() => { console.error('No answer from the browser.'); stop(1); }, 110000);
const server = http.createServer((q, a) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') {
    const got = []; q.on('data', c => got.push(c)); q.on('end', () => {
      a.end('ok'); const d = JSON.parse(Buffer.concat(got).toString());
      if (u.pathname === '/done') return stop(bad);
      if (d.error) { bad = 1; return console.error(`${d.id}: ${d.error}`); }
      const [kind, id] = d.id.includes(':') ? d.id.split(':') : ['bike', d.id]; if (!/^(bike|rider|cap|outfit|load|trail)$/.test(kind) || !/^[a-z-]+$/.test(id)) return;
      if (kind === 'load') { const b = Buffer.from(d.thumb.split(',')[1], 'base64'); fs.mkdirSync(path.join(ROOT, 'assets/load'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'assets/load', id + '.webp'), b); return console.log(`${d.id}: ${Math.round(b.length / 1024)} KB`); }
      if (kind === 'trail') { const b = Buffer.from(d.thumb.split(',')[1], 'base64'); fs.writeFileSync(path.join(ROOT, 'models/thumbs', `trail-${id}.webp`), b); return console.log(`${d.id}: ${Math.round(b.length / 1024)} KB`); }
      const f = path.join(ROOT, `models/${kind}s`, id + '.glb.js'), t = `(window.NR_MODELS=window.NR_MODELS||{})["${kind}:${id}"]="${d.model}";\n`;
      if (d.model) fs.writeFileSync(f, t); if (d.thumb) fs.writeFileSync(path.join(ROOT, 'models/thumbs', `${kind}-${id}.webp`), Buffer.from(d.thumb.split(',')[1], 'base64'));
      console.log(d.model ? `${d.id}: ${Math.round(t.length / 1024)} KB, ${d.triangles} triangles` : `${d.id}: picture`);
    });
    return;
  }
  const f = path.join(ROOT, path.normalize(decodeURIComponent(u.pathname))); if (!f.startsWith(ROOT)) { a.writeHead(403); return a.end(); }
  fs.readFile(f, (e, d) => { if (e) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); a.end(d); });
}).listen(0, '127.0.0.1', () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-bikes-')); const ids = process.argv.slice(2).filter(s => /^[a-z:]+$/.test(s));
  browser = spawn(EXE, ['--headless=new', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1000,700', `http://127.0.0.1:${server.address().port}/tools/workshop/index.html?build=${ids.join(',') || 'all'}`], { stdio: 'ignore' });
});
