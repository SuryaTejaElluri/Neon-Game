// Photographs the companions (js/buddies.js) for the shop, the inventory and the wheel: node tools/make-buddies.js -> models/thumbs/buddy-<id>.webp
// Runs in a hidden Edge or Chrome, like tools/make-models.js. The pictures are see-through around the figure.
const { spawn } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path'), os = require('os'), ROOT = path.join(__dirname, '..');
const EXE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f)), only = process.argv.slice(2), W = 480, H = 300;
const page = `<!doctype html><script src="/three.global.js"></script><script src="/js/bike.js"></script><script src="/js/buddies.js"></script><script>
window.shoot = id => { const T = THREE, R = window.R || (window.R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })); R.setPixelRatio(2); R.setSize(${W}, ${H}); R.setClearColor(0, 0);
  const S = new T.Scene(), b = NRBuddies.create(T, id, '#1e8cff', true), H = new T.Group(); S.add(H); H.add(b.group); b.update(3.1, { still: true }); b.group.position.set(0, 0, 0); b.body.rotation.set(0, 0, 0); H.rotation.y = -Math.PI / 2 + 0.62; NR.zoomCap.value = 9;
  // Long silhouettes need a more side-on pose and room for the nearer ear and paws.
  const framing = {
    robo: [-1.218, 1.26, 3.174], boo: [-.879, 1.435, 3.588, .318], hoot: [-1.18, 1.32, 3.45, .152], koi: [-1.021, 1.388, 3.326, .396],
    oni: [-1.129, 1.26, 3.61], grim: [-1.27, 1.34, 2.76],
    kaze: [-.74, 1.29], rivet: [-.48, 1.37], ember: [-1.31, 1.24, 3.36], drake: [-.564, 1.434],
    mochi: [-1.02, 1.14], ronin: [-1.08, 1.2], yume: [-.692, 1.2], raiko: [-.87, 1.25], riff: [-.8, 1.22],
  }[id];
  if (framing) {
    H.rotation.y = framing[0];
    if (framing[2] !== undefined) { b.update(framing[2], { still: true }); b.group.position.set(0, 0, 0); b.body.rotation.set(0, 0, 0); }
  }
  const box = new T.Box3(), v = new T.Vector3(), P = b.ink.geometry.attributes.position, cam = new T.PerspectiveCamera(20, ${W / H}, .1, 50); S.updateMatrixWorld(true); for (let i = 0; i < P.count; i += 3) box.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(b.ink.matrixWorld)); const c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()), d = Math.max(s.x / ${W / H}, s.y) / 2 / Math.tan(Math.PI / 18) * (framing ? framing[1] : 1.1); cam.position.set(c.x, c.y + d * (framing && framing[3] || .1), c.z + d); cam.lookAt(c);
  // A posed wing or tail can extend well past its rest shape. Frame the actual
  // silhouette from a wider pass, then redraw at full thumbnail resolution.
  if (framing && id !== 'kaze' && id !== 'rivet') {
    const w = R.domElement.width, h = R.domElement.height, gl = R.getContext();
    cam.setViewOffset(w, h, -w/2, -h/2, 2*w, 2*h);
    R.render(S, cam);
    const pixels = new Uint8Array(w*h*4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (pixels[4*(x+y*w)+3] < 16) continue;
      x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y);
    }
    if (x0 >= x1 || y0 >= y1) throw Error('Empty companion: ' + id);
    const fit = 2.19 * Math.max((x1 - x0) / w, (y1 - y0) / h);
    cam.setViewOffset(w, h, x0+x1-w*(1+fit)/2, 1.5*h-y0-y1-h*fit/2, w*fit, h*fit);
  }
  R.render(S, cam);
  const C = document.createElement('canvas'); C.width = ${W}; C.height = ${H}; const g = C.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, ${W}, ${H}); return C.toDataURL('image/webp', 0.9); };
</script>`;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end(page); } const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(f)); });
srv.listen(0, '127.0.0.1', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buddies-')), port = 9700 + Math.floor(Math.random() * 200), sleep = ms => new Promise(r => setTimeout(r, ms)), p = spawn(EXE, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, '--no-first-run', '--enable-gpu', '--ignore-gpu-blocklist', `http://127.0.0.1:${srv.address().port}/`], { stdio: 'ignore' }); let t; for (let i = 0; i < 80 && !t; i++) { await sleep(150); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch (e) {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let n = 0; const js = e => new Promise((a, b) => { const id = ++n, on = m => { const d = JSON.parse(m.data); if (d.id !== id) return; ws.removeEventListener('message', on); d.result.exceptionDetails ? b(new Error(d.result.exceptionDetails.exception.description)) : a(d.result.result.value); }; ws.addEventListener('message', on); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } })); });
  try { for (let i = 0; i < 60 && !(await js('!!(window.shoot && window.NRBuddies && window.THREE)')); i++) await sleep(100); for (const id of only.length ? only : await js('NRBuddies.IDS')) { const u = await js(`shoot('${id}')`), b = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(ROOT, 'models/thumbs/buddy-' + id + '.webp'), b); console.log(id, Math.round(b.length / 1024) + ' KB'); } } finally { ws.close(); p.kill(); srv.close(); await sleep(400); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(0); }
});
