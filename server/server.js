// =====================================================================
// Turbo Trails room server  (Node.js, no packages needed)
//
//   node server/server.js            -> http://localhost:8080
//   PORT=9000 node server/server.js  -> another port
//
// - Serves the game files (index.html = lobby, game.html = race).
// - Accounts API at /api/* (server/auth.js, tables in server/schema.sql).
// - WebSocket at /ws for rooms: create, join by code, quick play.
//   Only the host starts (and can end) a race. In rooms made with CREATE ROOM
//   an AI rider sits only where the host has put one (room.bots); Quick Play rooms fill empty seats with AI.
// Friends on the same Wi-Fi can join at http://<this-PC's-IP>:8080.
// =====================================================================
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const Sim = require('../js/sim.js');               // same physics the browsers run
const Dragon = require('../js/dragon.js'), Dr = Dragon.create(Sim);      // the dragon fight
const Heist = require('../js/heist.js'), He = Heist.create(Sim);         // Core Heist
const Ev = require('../js/events.js');            // arena events: storm, moon, lights out
const Cat = require('../js/catalog.js');           // bikes + riders players can pick
const handleApi = require('./auth.js');            // accounts: sign up / sign in / Google / saved profile
const Daily = require('./daily.js');               // daily challenges: saves progress, pays the Volts
const { knockout } = require('../js/daily.js');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = path.resolve(__dirname, '..');
const MAX_PLAYERS = 6;                                         // (everyone for themselves, or against the dragon; teams: roomMax)
const PALETTE = ['#1e8cff', '#ff3b30', '#ffd60a', '#2fd158', '#b25cff', '#ff9500'];

// ---------------------------------------------------------------- static files
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};
// A broken address (a stray %, a %00 ...) makes the calls below throw: answer "bad request". Uncaught, it
// would stop the whole server and every race on it.
const server = http.createServer((req, res) => {
  try { onRequest(req, res); }
  catch (e) { if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bad request'); }
});
function onRequest(req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath.startsWith('/api/')) { if (/\/banner\.html/.test(req.headers.referer || '')) { res.writeHead(403); return res.end('Forbidden'); } return handleApi(req, res, urlPath); }      // (nothing for the ad's page)
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.resolve(ROOT, '.' + urlPath);
  // only serve files inside the game folder, never the server code itself
  if (!file.startsWith(ROOT + path.sep) || file.startsWith(path.join(ROOT, 'server') + path.sep)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  // the banner on the loading screen: an empty page while the ads are switched off (admin.html)
  if (file === BANNER) return handleApi.adsOff().catch(() => true).then(off => { if (!off) return serveFile(req, res, file); res.writeHead(204, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); res.end(); });
  serveFile(req, res, file);
}
// Every file gets a version tag (ETag, from its contents). The browser keeps its copy and asks "still this
// version?" each time (no-cache): an unchanged file costs a tiny "304 not modified" instead of the whole
// file, so the lobby and the race page open from the browser's cache (a tag only changes when the file
// does, so a deploy doesn't make everyone download everything again). Text files are gzipped, the 3D
// models included (they're text): three.js 1.3 MB -> 0.27 MB, a bike ~1.5 MB -> ~0.65 MB. Each file is
// zipped once and kept in memory (oldest dropped past ~120 MB).
// The pictures of the loading screens have to be there at once: the browser keeps those for a week without asking
// (js/loader.js asks for them with ?1, ?2 ... when they change). The same for the pictures of the items, asked for with a ?1 (js/inventory.js),
// and for the clips on the "how to play" cards (js/tutorial.js).
const ZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml']);
const LOADING = path.join(ROOT, 'assets', 'load') + path.sep, ITEMS = path.join(ROOT, 'models', 'thumbs') + path.sep, CLIPS = path.join(ROOT, 'assets', 'tutorial') + path.sep, BANNER = path.join(ROOT, 'banner.html');
const fileMeta = new Map();                          // path -> { mtime, size, etag, gz }
let gzBytes = 0;
function keepGz(meta, gz) {
  if (meta.gz) gzBytes -= meta.gz.length;
  meta.gz = gz; gzBytes += gz.length;
  for (const m of fileMeta.values()) { if (gzBytes <= 120e6) break; if (m.gz && m !== meta) { gzBytes -= m.gz.length; m.gz = null; } }
}
function serveFile(req, res, file) {
  const notFound = () => { res.writeHead(404); res.end('Not found'); };
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound();
    const ext = path.extname(file).toLowerCase();
    const zip = ZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    let meta = fileMeta.get(file);
    if (meta && (meta.mtime !== st.mtimeMs || meta.size !== st.size)) { keepGz(meta, Buffer.alloc(0)); fileMeta.delete(file); meta = null; }
    const respond = data => {
      const head = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': file.startsWith(LOADING) || ((file.startsWith(ITEMS) || file.startsWith(CLIPS)) && /\?\d/.test(req.url)) ? 'public, max-age=604800' : 'no-cache', ETag: meta.etag };
      if (file === BANNER) { head['X-Robots-Tag'] = 'noindex'; head['Origin-Agent-Cluster'] = '?1'; }      // (the ad on the loading screen: the browser gives it a process of its own)
      if (ZIP.has(ext)) head.Vary = 'Accept-Encoding';
      const inm = req.headers['if-none-match'];
      if (inm && inm.split(',').some(t => t.trim() === meta.etag)) { res.writeHead(304, head); return res.end(); }
      if (zip && meta.gz && meta.gz.length) { head['Content-Encoding'] = 'gzip'; res.writeHead(200, head); return res.end(meta.gz); }
      const send = d => {
        if (!zip || d.length < 1024) { res.writeHead(200, head); return res.end(d); }
        zlib.gzip(d, { level: 6 }, (e, gz) => {        // on a worker thread: the races keep ticking meanwhile
          if (e) { res.writeHead(200, head); return res.end(d); }
          keepGz(meta, gz);
          head['Content-Encoding'] = 'gzip'; res.writeHead(200, head); res.end(gz);
        });
      };
      if (data) send(data); else fs.readFile(file, (e, d) => (e ? notFound() : send(d)));
    };
    if (meta) return respond(null);
    fs.readFile(file, (e, data) => {
      if (e) return notFound();
      meta = { mtime: st.mtimeMs, size: st.size, etag: 'W/"' + crypto.createHash('sha1').update(data).digest('base64url').slice(0, 22) + '"', gz: null };
      fileMeta.set(file, meta);
      respond(data);
    });
  });
}

// ---------------------------------------------------------------- minimal WebSocket (RFC 6455)
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
server.on('upgrade', (req, socket) => {
  if ((req.url || '').split('?')[0] !== '/ws' || (req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.destroy(); return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
               `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  onConnect(socket, req);
});

// Testing a bad connection on your own PC: NET_LAG_MS=30 NET_JITTER_MS=10 node server/server.js holds every
// message back that long in each direction (in order, like a real connection). Off unless set.
const NET_LAG = Number(process.env.NET_LAG_MS) || 0, NET_JIT = Number(process.env.NET_JITTER_MS) || 0;
function lagged(socket, key, fn) {
  if (!NET_LAG && !NET_JIT) return fn();
  const q = socket[key] || (socket[key] = { at: 0, list: [] }), now = Date.now();
  q.at = Math.max(q.at, now + NET_LAG + Math.random() * NET_JIT); q.list.push(fn);
  setTimeout(() => q.list.shift()(), q.at - now);
}
function pack(obj) {                                   // -> the bytes to send (the same for everyone who gets this message)
  const payload = Buffer.from(JSON.stringify(obj));
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, payload.length]);
  else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2); }
  return Buffer.concat([header, payload]);
}
function sendBytes(socket, frame) { if (!socket.destroyed) lagged(socket, '_outAt', () => { if (!socket.destroyed) socket.write(frame); }); }
function wsSend(socket, obj) { if (!socket.destroyed) sendBytes(socket, pack(obj)); }

function attachFrameReader(socket, onText, onClose) {
  let buf = Buffer.alloc(0);
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f, masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { socket.destroy(); return; }            // 1 MB message limit
      const maskOff = off; if (masked) off += 4;
      if (buf.length < off + len) return;
      let data = buf.subarray(off, off + len);
      if (masked) { const m = buf.subarray(maskOff, maskOff + 4); data = Buffer.from(data.map((b, i) => b ^ m[i & 3])); }
      buf = buf.subarray(off + len);
      if (opcode === 0x1) { const text = data.toString('utf8'); lagged(socket, '_inAt', () => onText(text)); }
      else if (opcode === 0x8) { try { socket.end(Buffer.from([0x88, 0])); } catch (e) {} onClose(); return; }
      else if (opcode === 0x9) socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data]));   // pong
    }
  });
  socket.on('close', onClose);
  socket.on('error', onClose);
}

// ---------------------------------------------------------------- rooms
// Players are identified by a uid the browser keeps (localStorage), so when they go to the race
// page and come back to the lobby they land back in the same room.
const clients = new Map();   // connection id -> { id, uid, socket, name, color, room }
const rooms = new Map();     // code -> { code, hostId(uid), isPublic, custom, mode, target, minutes, state, touched, players:[{id(uid),name,color,away}] }
// Who is here right now, for the admin dashboard: people, not windows (somebody with two tabs is one). What they do: in the lobby, in a room, in an online race, or in
// practice (that runs without the server, so its page says every 40 seconds that it is there: /api/here in server/auth.js)
const visits = new Map();                    // uid -> { from, last }: since when he is here. Going from the lobby into a race and back is one visit
const VISIT_GAP = 2 * 60e3;
function visit(uid) { const now = Date.now(), v = visits.get(uid); if (v && now - v.last < VISIT_GAP) v.last = now; else visits.set(uid, { from: now, last: now }); if (visits.size > 5000) for (const [k, x] of visits) if (now - x.last > VISIT_GAP) visits.delete(k); return visits.get(uid); }
function whoIsHere() {
  const list = new Map(), RANK = { lobby: 1, room: 2, practice: 3, race: 4 };
  const add = (key, x) => { const was = list.get(key); if (was) { x.userId = x.userId || was.userId; if (RANK[was.what] >= RANK[x.what]) { was.userId = x.userId; return; } } list.set(key, x); };
  for (const c of clients.values()) {
    const room = c.room ? rooms.get(c.room) : null, race = room && room.race && c.raceIdx !== undefined ? room.race : null, r = race || room;
    add(c.uid || c.id, { what: race ? 'race' : room ? 'room' : 'lobby', name: c.name, userId: c.userId || null, room: room && room.custom ? room.code : null, mode: !r ? null : r.dragon ? 'dragon' : r.heist ? 'heist' : r.teams ? 'teams' : 'ffa', map: race ? race.map : null, since: c.uid ? visit(c.uid).from : Date.now() });
  }
  for (const { uid, ...p } of handleApi.practising()) add(uid, { what: 'practice', room: null, ...p, since: visit(uid).from });
  return [...list.values()];
}
// live numbers for the admin dashboard
handleApi.setLiveStats(() => {
  let racing = 0, races = 0; for (const r of rooms.values()) if (r.race) { races++; racing += r.players.length; }
  const who = whoIsHere(), n = w => who.filter(x => x.what === w).length;
  return { who, people: who.length, inRace: n('race'), practice: n('practice'), connections: clients.size, signedIn: [...clients.values()].filter(c => c.userId).length, rooms: rooms.size, races, racing };
});
// Custom rooms (CREATE ROOM): people, and as many AI riders as the host adds (room.bots: on side 0, on side 1; without sides all in the first).
// Seats may stay empty, so 2 against 3 is fine. Every rider for themselves. Two formats, both with
// a respawn after you crash, so anyone with the code can join while the match is running:
//   mode 'score': the first rider to reach `target` kills wins.
//   mode 'timer': the rider with the most kills when the clock runs out wins (a tie is a draw).
// Quick Play rooms stay free-for-all rounds (last rider standing, no respawn) with AI riders filling the empty seats.
// Teams (room.teams): 5 against 5 in Quick Play, up to 2 to 6 on a side (room.size) in your own room. The kills of a side count together; in
// rounds the last side with someone left wins. Nothing of your own side can hurt you, your own trail included (js/sim.js mates).
// Dragon fight (room.dragon): everyone together against a giant dragon (js/dragon.js), in both kinds of room. For a small
// team it has less health (js/dragon.js start). Three dragons one after the other are a match. Every knockout costs the team one of its lives; when they are gone, it's lost.
// Core Heist (room.heist, own rooms only): teams again; each steals the other one's core and carries it home (js/heist.js).
const TARGET_OPTS = [5, 10, 15, 20], MINUTE_OPTS = [3, 5, 10], SIZE_OPTS = [2, 3, 4, 5, 6], CORE_OPTS = Heist.RULES.TARGETS;
const SIDE = 5;                                                 // Quick Play
const roomMax = room => (room.teams ? 2 * (room.size || SIDE) : MAX_PLAYERS);
const RESPAWN_MS = 2500;
let nextId = 1;
const cleanUid = u => (/^[a-z0-9]{8,32}$/i.test(String(u || '')) ? String(u) : null);

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';                   // no 0/O/1/I confusion
  let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}
const cleanMap = m => (m === 'random' ? 'random' : Cat.validMap(m));
const cleanName = n => String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16) || 'Rider';

// A player's uid is what proves who they are when they reconnect (and who the host is), so only their own
// browser may know it. Everyone else, and every message, gets this public id made from it instead.
const ID_KEY = crypto.randomBytes(32);
const publicId = uid => crypto.createHmac('sha256', ID_KEY).update(String(uid)).digest('hex').slice(0, 16);
const publicRider = ({ userId, id, was, ...r }) => ({ id: r.kind === 'ai' ? id : publicId(id), ...r });   // a roster entry as the race pages see it
function roomView(room) {
  return { code: room.code, hostId: publicId(room.hostId), isPublic: room.isPublic, custom: !!room.custom, state: room.state, max: roomMax(room), size: room.teams ? room.size || SIDE : undefined, heist: room.heist ? true : undefined, cores: room.cores || 3,
           mode: room.custom ? room.mode || 'score' : 'rounds', target: room.target || 10, minutes: room.minutes || 5,
           map: room.map || 'harbor', teams: !!room.teams, dragon: room.dragon ? true : undefined,
           bots: room.custom ? room.bots || [0, 0] : undefined,
           players: room.players.map(p => ({ id: publicId(p.id), team: room.teams ? p.team : undefined, name: p.name, color: p.color, bike: p.bike, rider: p.rider, outfit: p.outfit, buddy: p.buddy, trail: p.trail, feed: p.feed, away: !!p.away })),
           back: room.backUntil && !room.race ? Math.max(0, room.backUntil - Date.now()) : 0 };
}
function newCustomRoom(client, msg) {
  // the Create Room window picks the match mode and map up front (the host can still change them in the room)
  return { code: makeCode(), hostId: client.uid, isPublic: !!msg.isPublic, custom: true, mode: msg.mode === 'timer' ? 'timer' : 'score',
           target: TARGET_OPTS.includes(msg.target) ? msg.target : 10, minutes: MINUTE_OPTS.includes(msg.minutes) ? msg.minutes : 5,
           state: 'lobby', players: [], map: cleanMap(msg.map), teams: (!!msg.teams || !!msg.heist) && !msg.dragon, dragon: !!msg.dragon, heist: !!msg.heist && !msg.dragon,
           size: SIZE_OPTS.includes(msg.size) ? msg.size : SIDE, cores: CORE_OPTS.includes(msg.cores) ? msg.cores : 3, bots: [0, 0] };
}
// Teams: everyone sits on a side (0 or 1), at most roomMax / 2 on each. Whoever has none yet gets the emptier one.
const sideSize = (room, t) => room.players.filter(p => p.team === t).length;
function seatTeams(room) {
  if (room.teams) for (const p of room.players) if (p.team !== 0 && p.team !== 1) { const full = [0, 1].map(t => sideSize(room, t) >= roomMax(room) / 2), all = [0, 1].map(t => sideSize(room, t) + botsOf(room, t)), d = full[0] ? 1 : full[1] ? -1 : all[0] - all[1] || sideSize(room, 0) - sideSize(room, 1); p.team = d <= 0 ? 0 : 1; }      // (the smaller side, computer riders counted)
  seatBots(room);
}
// The AI riders of a custom room. A person always goes first: when all seats are taken, an AI rider gets up for him
const botsOf = (room, t) => (room.bots ? room.bots[t] : 0), freeSeats = (room, t) => (room.teams ? roomMax(room) / 2 - sideSize(room, t) - botsOf(room, t) : t ? 0 : roomMax(room) - room.players.length - botsOf(room, 0));
function seatBots(room) {
  if (!room.custom) return; const B = room.bots || (room.bots = [0, 0]);
  if (!room.teams) { B[0] = Math.max(0, Math.min(B[0] + B[1], roomMax(room) - room.players.length)); B[1] = 0; return; }
  for (const t of [0, 1]) { const over = -freeSeats(room, t); if (over > 0) { B[t] -= over; B[1 - t] += Math.min(over, Math.max(0, freeSeats(room, 1 - t))); } }      // (he changes over to the other side, if there is a seat)
}
// so many riders would start now, on each side
const lineUp = room => (room.teams ? [0, 1].map(t => room.players.filter(p => !p.away && p.team === t).length + botsOf(room, t)) : [room.players.filter(p => !p.away).length + botsOf(room, 0)]);
function notReady(room) {
  const n = lineUp(room); if (room.dragon) return null;
  if (room.teams) return n[0] && n[1] ? null : 'Each team needs at least one rider. Add a computer rider, or wait for a friend.';
  return n[0] >= 2 ? null : 'You need at least 2 riders. Share the room code, or add a computer rider!';
}
function socketsOf(uid) { return [...clients.values()].filter(c => c.uid === uid); }
function broadcast(room, obj) { for (const p of room.players) for (const c of socketsOf(p.id)) if (c.room === room.code) wsSend(c.socket, obj); }
function sendRoom(room) { room.touched = Date.now(); broadcast(room, { t: 'room', room: roomView(room) }); }

function addToRoom(client, room, preferColor) {
  const existing = room.players.find(p => p.id === client.uid);
  if (existing) {                                   // coming back from a race
    existing.away = false; existing.name = client.name;
    if (room.backUntil && !awayRiders(room).length) room.backUntil = 0;   // everyone is back: the host can start
    settleHost(room);
    existing.bike = client.bike; existing.rider = client.rider; existing.outfit = client.outfit; existing.buddy = client.buddy; existing.trail = client.trail; existing.feed = client.feed;
    if (room.state === 'racing' && !room.race) room.state = 'lobby';
  } else {
    const used = new Set(room.players.map(p => p.color));
    const color = preferColor && !used.has(preferColor) ? preferColor : PALETTE.find(c => !used.has(c)) || PALETTE[room.players.length % PALETTE.length];      // (more than six in a room: teams, where the side gives the colour)
    room.players.push({ id: client.uid, name: client.name, color, bike: client.bike, rider: client.rider, outfit: client.outfit, buddy: client.buddy, trail: client.trail, feed: client.feed, away: false });
  }
  seatTeams(room);
  client.room = room.code;
  sendRoom(room);
}
// explicit = player pressed Leave. Otherwise (tab closed / went to the race page) keep their seat while racing.
function leaveRoom(client, explicit) {
  const room = rooms.get(client.room);
  client.room = null;
  if (!room) return;
  // A dropped connection can be noticed only after the race page has already reconnected: that rider
  // is still here, so nothing changes.
  if (!explicit && client.raceIdx !== undefined && room.race && raceSockets(room).some(c => c.uid === client.uid)) return;
  // A race page closing (even after the race just ended) keeps the seat and the host role: they're on their way back.
  if (!explicit && (room.state === 'racing' || client.raceIdx !== undefined)) {
    const p = room.players.find(p => p.id === client.uid); if (p) p.away = true;
    room.touched = Date.now();
    saveDaily(room, client.raceIdx);
    // a racer closed the race page: their bike is out for this round. If nobody else is there, the race falls asleep and waits for them
    const race = room.race;
    if (race && client.raceIdx !== undefined && sleep(room, client.uid)) return;
    if (race && client.raceIdx !== undefined && (race.phase === 'play' || race.phase === 'countdown')) {
      const b = race.world.bikes[client.raceIdx]; if (b && b.alive) markDead(room, client.raceIdx, b.x, b.z, -1, race.dragon ? 'left' : undefined);
    }
    return;
  }
  room.players = room.players.filter(p => p.id !== client.uid);
  if (!room.players.length) { rooms.delete(room.code); return; }
  if (room.hostId === client.uid) {                 // hand host on
    room.hostId = (room.players.find(p => !p.away) || room.players[0]).id;
    if (room.race) for (const c of raceSockets(room)) wsSend(c.socket, { t: 'host', on: c.uid === room.hostId });      // (whoever has it can now pause the race)
  }
  sendRoom(room);
}
// Remove rooms nobody has come back to for 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const anyoneHere = room.players.some(p => socketsOf(p.id).some(c => c.room === room.code));
    if (!anyoneHere && now - room.touched > 10 * 60 * 1000) rooms.delete(room.code);
  }
}, 60 * 1000);

function onConnect(socket, req) {
  const client = { id: 'c' + nextId++, uid: null, socket, name: 'Rider', color: null, room: null, bike: Cat.bikes[0].id, rider: Cat.riders[0].id, outfit: 'none', buddy: 'none', trail: 'lightcore', feed: 'standard', userId: null };
  clients.set(client.id, client);
  // signed-in players: the browser's session cookie comes with the WebSocket request -> their account id
  client.known = handleApi.userFromCookie(req.headers.cookie).then(u => { if (u) { client.userId = u.id; linkAccount(client); } });
  client.known.catch(() => {});
  let closed = false;
  attachFrameReader(socket, text => {
    let msg; try { msg = JSON.parse(text); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;      // valid JSON, but not a message (null, a number ...)
    if (msg.t !== 'hello' && !client.uid) return;     // must say hello first
    // one player's message can never take the server down for everyone else
    try { handle(client, msg); } catch (e) { console.error('Message error', String(msg.t).slice(0, 20), e); }
  }, () => {
    if (closed) return; closed = true;
    if (client.uid) visit(client.uid); leaveRoom(client, false); clients.delete(client.id);
  });
}

// a flip as a rider's own PC tells it (Sim.flipOf): time left, which one (1 to 4), how many before it in this flight
const flipIn = f => (Array.isArray(f) && f.length === 3 && f.every(v => typeof v === 'number' && isFinite(v)) ? [Math.max(0, Math.min(Sim.FLIP.T, f[0])), Math.max(1, Math.min(4, f[1] | 0)), Math.max(0, Math.min(9, f[2] | 0))] : undefined);
const LOOK = Object.keys(Cat.STANDARD);              // bike, rider, outfit, buddy, trail, feed
const freeLook = client => LOOK.every(k => client[k] === 'none' || Cat.free(k, client[k]));
// What a rider shows to others has to be theirs (the browser only says what they picked): guests have the free
// items, signed-in players also what they bought or won. If the account can't be looked up, the look stays.
function checkLook(client) {
  const asked = client.asked = {};                   // only the newest pick counts
  if (freeLook(client)) return;
  client.known.then(() => (client.userId ? handleApi.ownedItems(client.userId) : new Set())).then(owned => {
    if (client.asked !== asked || !Cat.fitLook(client, (k, id) => Cat.free(k, id) || owned.has(k + ':' + id))) return;
    const room = rooms.get(client.room), p = room && room.players.find(p => p.id === client.uid);
    if (p) { for (const k of LOOK) p[k] = client[k]; sendRoom(room); }
  }).catch(() => {});
}
// signed in or out in the lobby: the page keeps its connection, so tell it whose it is now
handleApi.onAccount((uid, userId) => {
  if (!cleanUid(uid)) return;
  for (const c of socketsOf(uid)) { c.userId = userId; c.known = Promise.resolve(); if (userId) linkAccount(c); checkLook(c); }
});

function handle(client, msg) {
  const err = m => wsSend(client.socket, { t: 'error', msg: m });
  switch (msg.t) {
    case 'hello':
      client.uid = cleanUid(msg.uid) || crypto.randomBytes(8).toString('hex');
      client.name = cleanName(msg.name);
      client.color = PALETTE.includes(msg.color) ? msg.color : null;
      if (msg.bike !== undefined) client.bike = Cat.validBike(msg.bike);
      if (msg.rider !== undefined) client.rider = Cat.validRider(msg.rider);
      if (msg.outfit !== undefined) client.outfit = Cat.validOutfit(msg.outfit);
      if (msg.buddy !== undefined) client.buddy = Cat.validBuddy(msg.buddy);
      if (msg.trail !== undefined) client.trail = Cat.validTrail(msg.trail);
      if (msg.feed !== undefined) client.feed = Cat.validFeed(msg.feed);
      wsSend(client.socket, { t: 'welcome', id: publicId(client.uid) });   // how this player appears in room messages
      if (msg.fresh && !client.room) { const room = lostRace(client.uid); if (room) { wsSend(client.socket, { t: 'resume', room: roomView(room), fillAI: !room.custom, map: room.race.map, half: room.race.world.HALF }); break; } }      // (the browser was closed in the middle of a race)
      if (client.room) {                              // name changed while in a room
        const room = rooms.get(client.room), p = room && room.players.find(p => p.id === client.uid);
        if (p) { p.name = client.name; p.bike = client.bike; p.rider = client.rider; p.outfit = client.outfit; p.buddy = client.buddy; p.trail = client.trail; p.feed = client.feed; sendRoom(room); }
      }
      checkLook(client);
      break;
    case 'create': {
      if (client.room) leaveRoom(client, true);
      const room = newCustomRoom(client, msg);
      rooms.set(room.code, room);
      addToRoom(client, room, client.color);
      break;
    }
    case 'join': {
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room) { if (msg.rejoin) return wsSend(client.socket, { t: 'left' }); return err('No room with that code.'); }
      if (room.removed && room.removed.has(client.uid)) return msg.rejoin ? wsSend(client.socket, { t: 'left', why: REMOVED }) : err(REMOVED);
      const seated = room.players.some(p => p.id === client.uid);
      const live = canJoinLive(room);                // a custom match that's running: you can drop in
      if (!seated) {
        if (room.state !== 'lobby' && !live) return msg.rejoin ? wsSend(client.socket, { t: 'left', why: 'Your room started a new race without you.' }) : err('That room is racing right now. Try again in a moment.');
        if (room.players.length >= roomMax(room)) return err('That room is full.');
      }
      if (client.room !== room.code) {
        if (client.room) leaveRoom(client, true);
        addToRoom(client, room, client.color);
      }
      // straight to the race page; the server adds the new rider when that page connects
      if (live) wsSend(client.socket, { t: 'start', room: roomView(room), fillAI: false, map: room.race.map, half: room.race.world.HALF, live: true });
      break;
    }
    case 'quick': {                                   // join an open public room, or open a new one
      if (client.room) leaveRoom(client, true);
      const open = [...rooms.values()].filter(r => r.isPublic && !!r.teams === !!msg.teams && !!r.dragon === !!msg.dragon && !r.heist && r.state === 'lobby' && r.players.length < roomMax(r) && !(r.removed && r.removed.has(client.uid)))
                                     .sort((a, b) => b.players.length - a.players.length)[0];
      if (open) addToRoom(client, open, client.color);
      else {
        const room = { code: makeCode(), hostId: client.uid, isPublic: true, custom: false, state: 'lobby', players: [], map: cleanMap(msg.map), teams: !!msg.teams && !msg.dragon, dragon: !!msg.dragon };
        rooms.set(room.code, room); addToRoom(client, room, client.color);
      }
      break;
    }
    case 'leave': leaveRoom(client, true); wsSend(client.socket, { t: 'left' }); break;
    case 'map': {                                     // host picks the map theme (or 'random')
      const room = rooms.get(client.room); if (!room || room.hostId !== client.uid) return;
      room.map = cleanMap(msg.map); sendRoom(room); break;
    }
    case 'public': {
      const room = rooms.get(client.room); if (!room || room.hostId !== client.uid) return;
      room.isPublic = !!msg.isPublic; sendRoom(room); break;
    }
    case 'settings': {                                // host picks the match format (custom rooms)
      const room = rooms.get(client.room); if (!room || room.hostId !== client.uid || !room.custom || room.race) return;
      if (msg.mode === 'score' || msg.mode === 'timer') room.mode = msg.mode;
      if (TARGET_OPTS.includes(msg.target)) room.target = msg.target;
      if (MINUTE_OPTS.includes(msg.minutes)) room.minutes = msg.minutes;
      if (CORE_OPTS.includes(msg.cores)) room.cores = msg.cores;
      const next = { teams: room.teams, dragon: room.dragon, heist: room.heist, size: SIZE_OPTS.includes(msg.size) ? msg.size : room.size || SIDE };
      if (typeof msg.teams === 'boolean') { next.teams = msg.teams; next.heist = false; if (next.teams) next.dragon = false; }
      if (typeof msg.dragon === 'boolean') { next.dragon = msg.dragon; if (next.dragon) next.teams = next.heist = false; }
      if (typeof msg.heist === 'boolean') { next.heist = msg.heist && !next.dragon; if (next.heist) next.teams = true; }
      const seats = next.teams ? 2 * next.size : MAX_PLAYERS;
      if (room.players.length > seats) { sendRoom(room); return err(`You are ${room.players.length} riders: too many for that. There is room for ${seats}.`); }
      const before = room.teams; Object.assign(room, next); if (room.teams && !before && room.bots) { let n = room.bots[0]; room.bots = [0, 0]; for (const p of room.players) p.team = undefined; seatTeams(room); while (n-- > 0) { const t = freeSeats(room, 0) >= freeSeats(room, 1) ? 0 : 1; if (freeSeats(room, t) > 0) room.bots[t]++; } }      // (the computer riders spread over both sides)
      seatTeams(room);
      if (room.teams) for (const t of [0, 1]) while (sideSize(room, t) > room.size) room.players.filter(p => p.team === t).pop().team = 1 - t;      // (smaller teams: whoever is too many moves over)
      seatBots(room);
      sendRoom(room); break;
    }
    case 'team': {                                    // change sides: yourself, or (the host) someone else
      const room = rooms.get(client.room); if (!room || !room.teams || room.race) return;
      const p = room.players.find(p => (msg.id === undefined || msg.id === publicId(client.uid) ? p.id === client.uid : room.hostId === client.uid && publicId(p.id) === msg.id)); if (!p) return;
      const q = msg.with !== undefined && room.hostId === client.uid ? room.players.find(o => publicId(o.id) === msg.with) : null;      // the host: two riders change places
      if (q) { if (q.team === p.team) return; q.team = p.team; }
      else if (sideSize(room, 1 - p.team) >= roomMax(room) / 2) return err('That team is full.');
      p.team = 1 - p.team; seatBots(room); sendRoom(room); break;
    }
    case 'bots': {                                    // the host: computer riders. fill: all empty seats, clear: none, or side: 0 / 1 and n: 1 (one more there) / -1
      const room = rooms.get(client.room); if (!room || room.hostId !== client.uid || !room.custom || room.race) return;
      const B = room.bots || (room.bots = [0, 0]), t = room.teams && msg.side === 1 ? 1 : 0;
      if (msg.clear) room.bots = [0, 0]; else if (msg.fill) for (const k of [0, 1]) B[k] += Math.max(0, freeSeats(room, k));
      else if (msg.n > 0) { if (freeSeats(room, t) <= 0) return err(room.teams ? 'That team is full.' : 'All seats are taken.'); B[t]++; } else if (B[t] > 0) B[t]--;
      sendRoom(room); break;
    }
    case 'start': {
      const room = rooms.get(client.room);
      if (!room || room.hostId !== client.uid) return err('Only the host can start.');
      if (room.race) return err('A race is still running in this room.');
      const coming = room.backUntil && Date.now() < room.backUntil ? awayRiders(room) : [];
      if (coming.length) return err('Waiting for ' + coming.map(p => p.name).join(', ') + ' to come back from the race…');
      const here = room.players.filter(p => !p.away);
      if (room.custom && notReady(room)) return err(notReady(room));
      room.players = here;
      const fillAI = !room.custom;                    // Quick Play: every seat. Your own room: the computer riders the host has added
      startRace(room, fillAI);
      broadcast(room, { t: 'start', room: roomView(room), fillAI, map: room.race.map, half: room.race.world.HALF });
      break;
    }
    case 'stop': {                                   // host ends the race early (from the race page)
      const room = rooms.get(client.room);
      if (!room || room.hostId !== client.uid) return err('Only the host can end the race.');
      if (!room.race) return;
      raceSend(room, { t: 'stopped' });
      endRace(room);
      waitForReturn(room);
      sendRoom(room);
      break;
    }
    case 'pause': {                                  // host freezes the race for everyone (from the race page), or lets it go on
      const room = rooms.get(client.room);
      if (!room || !room.race || client.raceIdx === undefined || room.hostId !== client.uid) return;
      if (msg.on) pauseRace(room, client.raceIdx); else resumeRace(room);
      break;
    }
    case 'restart': {                                // host starts the match again from nil
      const room = rooms.get(client.room);
      if (!room || !room.race || client.raceIdx === undefined || room.hostId !== client.uid) return;
      restartMatch(room);
      break;
    }
    case 'kick': {                                   // host takes a rider out of the room: by id (lobby) or by number (race page)
      const room = rooms.get(client.room); if (!room || room.hostId !== client.uid) return;
      const r = room.race && Number.isInteger(msg.i) ? room.race.roster[msg.i] : null;
      const p = room.players.find(p => p.id !== client.uid && (r ? r.kind === 'human' && p.id === r.id : publicId(p.id) === msg.id));
      if (p) removeRider(room, p);
      break;
    }
    // ---------------- messages from the race page (game.html)
    case 'race': {                                   // race page connected
      const room = rooms.get(String(msg.code || '').toUpperCase());
      const race = room && room.race;
      let idx = race ? race.roster.findIndex(r => r.id === client.uid) : -1;
      let late = false;
      if (idx < 0 && race && race.teams && race.phase !== 'matchover') {      // back after someone took over: your seat is yours again
        const p = room.players.find(p => p.id === client.uid), i = race.roster.findIndex(r => r.was === client.uid);
        if (p && i >= 0) { takeSeat(room, i, riderOf(p)); idx = i; late = race.respawn; }
      }
      if (idx < 0 && race && canJoinLive(room) && room.players.some(p => p.id === client.uid)) { idx = addLateRider(room, client); late = idx >= 0; }
      if (idx < 0) return wsSend(client.socket, { t: 'norace' });
      client.room = room.code; client.raceIdx = idx;
      const p = room.players.find(p => p.id === client.uid); if (p) p.away = false;
      // wait: the race page is still loading its bikes and warming up its graphics. The round starts (and
      // this rider rides in) only after its 'ready', so nobody starts the race on a page that isn't done.
      // Pages from before 'ready' existed send no wait: they count as ready now.
      client.loading = !!msg.wait;
      if (!client.loading) race.connected.add(client.uid);
      if (client.userId && !race.roster[idx].userId) race.roster[idx].userId = client.userId;
      dailyOf(room, idx);                            // sends this rider today's challenges
      wsSend(client.socket, { t: 'race-info', roster: race.roster.map(publicRider), half: race.world.HALF, you: idx, host: room.hostId === client.uid, scores: race.scores, round: race.round, teams: race.teams ? 1 : undefined, heist: race.heist ? 1 : undefined, hs: race.heist && race.world.heist ? He.pack(race.world) : undefined, got: race.heist ? race.cores : undefined,
        phase: race.phase, win: race.win, map: race.map, mode: race.mode, kills: race.kills, crown: race.crown, crownKills: CROWN_KILLS, streak: race.streak,
        dg: dragonView(race), left: race.endsAt ? Math.max(0, race.endsAt - raceNow(race)) : null, pause: pauseView(race), dur: race.duration, spots: spotView(race),
        // where everyone is right now (and their live trail), so a rider coming in mid-match sees the arena as it is
        back: race.asleep ? 1 : undefined, ev: race.ev && race.ev.on ? { k: race.ev.on.k, t: Math.round(race.ev.on.t * 100) / 100 } : undefined,
        bikes: race.phase === 'play' || race.phase === 'countdown' ? race.world.bikes.map(b => ({ a: b.alive ? 1 : 0, x: b.x, z: b.z, h: b.h, g: b.tail, p: Sim.pointsFrom(b, b.tail), y: Sim.airOf(b, b.tail) })) : null,
        mines: (race.world.shots || []).filter(q => q.type === 'mine' && q.st === 'set').map(q => ({ id: q.id, o: q.own, x: r2(q.x), y: r2(q.y), z: r2(q.z), a: q.armed ? 1 : 0 })) });
      if (race.asleep) { race.lastHuman = Date.now(); if (!client.loading) wake(room, idx); break; }      // (it waited for him)
      if (race.phase === 'play' || race.phase === 'countdown') {
        const b = race.world.bikes[idx];
        if (late) { b.alive = false; race.respawnAt[idx] = raceNow(race) + 1200; }   // new rider: in after a moment
        // came back mid-round (e.g. page refresh): out for now (respawn modes: back in after the wait)
        else if (b.alive) markDead(room, idx, b.x, b.z, -1, race.dragon ? 'left' : undefined);
      }
      maybeBeginRace(room);
      break;
    }
    case 'ready': {                                  // race page finished loading (see 'race')
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || !client.loading) return;
      client.loading = false;
      race.connected.add(client.uid);
      if (race.asleep) { wake(room, client.raceIdx); break; }
      maybeBeginRace(room);
      break;
    }
    case 'quit': {                                   // QUIT TO LOBBY: he means it. Nobody else in there: the race is over
      const room = rooms.get(client.room), race = room && room.race; if (!race || client.raceIdx === undefined) return;
      (race.quit || (race.quit = new Set())).add(client.uid);
      if (!raceSockets(room).some(c => c !== client && c.uid !== client.uid)) { endRace(room); waitForReturn(room); sendRoom(room); }
      break;
    }
    case 'st': {                                     // a player's own bike state + new trail points
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || msg.r !== race.round || race.phase !== 'play' || frozen(race)) return;
      const b = race.world.bikes[client.raceIdx];
      if (!b.alive) return;
      const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
      const w = race.world, i = client.raceIdx;
      const x = num(msg.x), z = num(msg.z), h = num(msg.h);
      const nx = x + Math.cos(h) * Sim.C.NOSE, nz = z - Math.sin(h) * Sim.C.NOSE;
      const T = eventTime(race, client, num(msg.c), num(msg.pg));     // when this really happened (race clock)
      Sim.landOnRamp(w, b, x, z);
      if (b.fx.jump <= 0) {                          // their ramp jump: trails can't stop it
        const rp = Sim.onRampUp(w, x, z, h);
        if (rp) { Sim.launch(b, rp); count(room, i, 'jump'); if (rp === Sim.RAMPS.big) count(room, i, 'big'); }
      }
      // Jumping / invincible / spawn shield: the rider's own PC knows the exact moment that ends and says so
      // in every update (ps). The server only checks they really had one (its own timer, plus a moment for
      // the trip here). Pages from before ps existed: the server's timing alone.
      const srvPass = Sim.passing(b) || raceNow(race) <= (b.passUntil || 0);
      const pass = msg.ps === undefined ? srvPass : !!msg.ps && srvPass;
      // Referee check: each PC only sees other riders' trails ~0.1-0.25 s late, so two fast riders can cut
      // through each other's newest trail and both PCs miss it. The server sweeps this rider's path against
      // every trail it has, judged by the moment things happened rather than the order messages arrived:
      // a trail piece laid only after this rider had already crossed that spot doesn't count.
      // through a warp gate since the last update: the old nose by a gate, the new one by its partner. That
      // jump across the arena is not a path (no sweep, no power pickups, nobody can be hit along it).
      const warped = b.snx !== undefined && Math.hypot(nx - b.snx, nz - b.snz) > 20 && Sim.warpPath(w, b.snx, b.snz, nx, nz);
      if (b.snx !== undefined && !pass && !warped) {
        const t0 = b.sT;
        const t = Sim.sweep(w, b, b.snx, b.snz, nx, nz, (o, g, f) => !(o.lt && o.lt[g] > t0 + (T - t0) * f));
        if (t >= 0) {
          markDead(room, i, b.snx + (nx - b.snx) * t, b.snz + (nz - b.snz) * t, w.hitBy, w.hitKind);
          checkRoundEnd(room);
          return;
        }
      }
      const px = b.x, pz = b.z, first = b.snx === undefined;
      b.snx = nx; b.snz = nz; b.sT = T;
      b.x = x; b.z = z; b.h = h; b.speed = num(msg.s); b.steer = num(msg.st); b.boosting = !!msg.bo;
      remember(race, i, T, nx, nz, pass || warped);
      // His page says that his hands are empty (e), and we think he holds something, for longer than a message can be on its way: his page is right
      if (msg.e && b.pw) { const t = raceNow(race); if (!b.emptyT) b.emptyT = t; else if (t - b.emptyT > 1200 + riderPing(room, i)) { b.pw = null; b.emptyT = 0; } } else b.emptyT = 0;
      if (!first && !warped) pickupPowers(room, i, px, pz, x, z);
      if (first) b.upSince = T;                      // in one go since the start of the round / the respawn
      else {
        if (warped) count(room, i, 'portal'); else count(room, i, 'dist', Math.min(20, Math.hypot(x - px, z - pz)));
        if (T - b.upSince >= 60000) { b.upSince += 60000; count(room, i, 'alive'); }
      }
      const pts = Array.isArray(msg.p) && msg.p.length <= 400 ? msg.p.map(num) : [];
      const air = msg.y === null ? null : Array.isArray(msg.y) ? msg.y.slice(0, pts.length / 2).map(v => Math.max(0, Math.min(40, num(v)))) : undefined;      // how high each point was laid
      const n0 = b.n;
      if (pts.length) Sim.addPoints(w, b, msg.f | 0, pts, air);
      if (b.n > n0) {
        // when each new trail piece appeared: the newest one was laid a bike-tail behind where the bike is now
        const tx = x - Math.cos(h) * Sim.C.TAIL, tz = z + Math.sin(h) * Sim.C.TAIL, v = Math.max(5, b.speed) / 1000;
        const lead = Math.hypot(tx - b.px[b.n - 1], tz - b.pz[b.n - 1]);
        for (let g = n0; g < b.n; g++) (b.lt || (b.lt = []))[g] = solidFrom(race, T - (b.pd[b.n - 1] - b.pd[g] + lead) / v);
      }
      // pass it on to the other riders right away, stamped with the sender's own clock (msg.c), so their
      // PCs can place every position at the exact moment it happened (no waiting for the next snapshot)
      const r3 = v => Math.round(v * 1000) / 1000;
      // pg (their ping): the others' PCs add half of it to how far ahead they show this rider
      // in, m, j, ps: where they steer, what drives them, their flight: the others play this rider ahead with it (js/remote.js)
      const relay = { t: 'p', r: race.round, i, c: num(msg.c), pg: Math.round(Math.min(400, num(msg.pg))), x: r3(x), z: r3(z), h: r3(h), s: r3(b.speed), st: r3(b.steer), bo: b.boosting ? 1 : 0,
        in: msg.in === undefined ? undefined : Math.sign(num(msg.in)), m: msg.m === undefined ? undefined : msg.m & 7, j: Array.isArray(msg.j) && msg.j.length === 6 ? msg.j.map(num) : undefined, fl: flipIn(msg.fl), ps: pass ? 1 : 0, f: msg.f | 0, p: pts, y: air };
      sendPose(room, raceSockets(room).filter(c => c !== client), i, relay);
      if (race.dragon) { const ev = []; if (b.n > n0 && Dr.late(w, b, n0, ev)) dragonEvents(room, ev); }
      else if (b.n > n0 && lateTrailCheck(room, i, n0)) checkRoundEnd(room);
      break;
    }
    case 'clk': {                                    // a time signal during 3-2-1, for the others (js/remote.js): their clock now, and when they start
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || race.phase !== 'countdown' && race.phase !== 'play' || !Number.isFinite(msg.c) || !Number.isFinite(msg.go) || Date.now() - (client.clkAt || 0) < 100) return;
      client.clkAt = Date.now();
      const bytes = pack({ t: 'clk', r: race.round, i: client.raceIdx, c: msg.c, go: msg.go, pg: Math.round(Math.min(400, Math.max(0, +msg.pg || 0))) });
      for (const c of raceSockets(room)) if (c !== client) sendBytes(c.socket, bytes);
      break;
    }
    case 'xcut': {                                   // a player rode through a trail (Invincible / spawn shield) and burned a hole in it
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || msg.r !== race.round || race.phase !== 'play' || frozen(race)) return;
      const i = client.raceIdx, b = race.world.bikes[i];
      const x = Number(msg.x), z = Number(msg.z);
      if (!b.alive || !isFinite(x) || !isFinite(z) || Math.hypot(x - b.x, z - b.z) > 25) return;
      const shielded = b.fx.ghost > 0 || b.safe > 0 || raceNow(race) <= (b.passUntil || 0);
      if (!shielded) return;
      raceSend(room, { t: 'xcut', r: race.round, i, x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, cut: Sim.holeAt(race.world, x, z, b) });      // cut: which pieces, so everyone has the same hole
      break;
    }
    case 'ping': {                                   // round-trip check for the in-game PING display
      wsSend(client.socket, { t: 'pong', c: msg.c });
      break;
    }
    case 'near': {                                   // a close call: only the rider's own PC sees those
      const room = rooms.get(client.room), race = room && room.race, now = Date.now();
      if (!race || client.raceIdx === undefined || race.phase !== 'play' || frozen(race) || !race.world.bikes[client.raceIdx].alive || now - (client.nearAt || 0) < 400) return;
      client.nearAt = now;
      count(room, client.raceIdx, 'near');
      break;
    }
    case 'flip': {                                   // a flip landed (n: how many in that one jump): the rider's own PC sees that
      const room = rooms.get(client.room), race = room && room.race, now = Date.now(), n = Math.max(1, Math.min(3, msg.n | 0));
      if (!race || client.raceIdx === undefined || msg.r !== race.round || race.phase !== 'play' || frozen(race) || !race.world.bikes[client.raceIdx].alive || now - (client.flipAt || 0) < 600) return;
      client.flipAt = now; count(room, client.raceIdx, 'flip', n);
      break;
    }
    case 'use': {                                    // a player fires the power they're holding
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || race.phase !== 'play' || frozen(race)) return;
      usePower(room, client.raceIdx, msg);
      break;
    }
    case 'ram': {                                    // dragon fight: his comet has gone right through it (his own page saw it, at u of its body). We check that it can be
      const room = rooms.get(client.room), race = room && room.race, i = client.raceIdx;
      if (!race || !race.dragon || i === undefined || race.phase !== 'play' || frozen(race) || msg.r !== race.round || !(msg.u >= 0 && msg.u <= 1)) return;
      const w = race.world, b = w.bikes[i], d = w.dragon; if (!b.alive || !d || ['intro', 'dying', 'dead'].includes(d.mode) || !(raceNow(race) < (b.hotUntil || 0)) || w.time < (b.ramAt || 0) - 0.25) return;
      const p = Dr.place(d, msg.u, { x: 0, y: 0, z: 0 }), ev = []; if (Math.hypot(p.x - b.x, p.z - b.z) > 34 || p.y > 16) return; Dr.rammed(w, b, msg.u, p.x, p.y, p.z, ev); dragonEvents(room, ev); break;
    }
    case 'hop': {                                    // a jump on the moon (js/events.js)
      const room = rooms.get(client.room), race = room && room.race, i = client.raceIdx;
      if (!race || i === undefined || msg.r !== race.round || race.phase !== 'play' || frozen(race)) return; const b = race.world.bikes[i];
      b.hopAt = undefined; if (b.fx.jump < 0.3) b.fx.jump = 0; if (Ev.hop(Sim, race.world, b)) { b.passUntil = raceNow(race) + Ev.RULES.HOP.T * 1000 + 120; count(room, i, 'jump'); }      // (his own page knows when he was down again)
      break;
    }
    case 'lock': {                                   // a player locked a rocket on someone (-1: lost it): warn them
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || race.phase !== 'play') return;
      const b = race.world.bikes[client.raceIdx], k = Number.isInteger(msg.k) && msg.k >= 0 && msg.k < race.roster.length ? msg.k : -1;
      if (b.pw !== 'rocket' && k >= 0) return;
      raceSend(room, { t: 'lock', r: race.round, i: client.raceIdx, k });
      break;
    }
    case 'emote': {                                  // quick chat bubble (GG, NICE! ...), at most one every 1.2 s
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined) return;
      const k = msg.k | 0, now = Date.now();
      if (k < 0 || k > 3 || now - (client.emoteAt || 0) < 1200) return;
      client.emoteAt = now;
      raceSend(room, { t: 'emote', i: client.raceIdx, k });
      break;
    }
    case 'crash': {                                  // a player reports their own crash
      const room = rooms.get(client.room), race = room && room.race;
      if (!race || client.raceIdx === undefined || msg.r !== race.round || race.phase !== 'play' || frozen(race)) return;
      const b = race.world.bikes[client.raceIdx];
      const by = Number.isInteger(msg.by) && msg.by >= 0 && msg.by < race.roster.length ? msg.by : -1;
      if (b.alive) markDead(room, client.raceIdx, +msg.x || b.x, +msg.z || b.z, by, race.dragon ? (['bite', 'body', 'fire', 'slam', 'flip'].includes(msg.w) ? msg.w : 'bite') : ['own', 'ghost', 'decoy', 'wall', 'bike', 'flip', 'storm'].includes(msg.w) ? msg.w : undefined);
      if (race.dragon) checkRoundEnd(room);
      break;
    }
  }
}

// =====================================================================
// Races. The server is the referee: rounds, scores, AI riders.
// Each player's own bike is simulated on their PC (instant controls) and
// streamed here; the server relays everyone to everyone 30x per second.
// =====================================================================
// The race clock: everything in a race (rounds, respawns, the match clock, who crossed which trail first) is timed by it.
// The host can stop it. Then all of that stands still, and later goes on exactly where it was.
const raceNow = race => (race.pausedAt || Date.now()) - race.lost;
const PAUSE_MAX = { friends: 10 * 60000, quick: 2 * 60000 };   // then the race goes on by itself (Quick Play: strangers are waiting)
// ---------------- Somebody closed the browser by mistake. If he was the only person in the race, it stands still until he is back (ASLEEP_MS at
// most) and goes on exactly where it was. Opening the game brings him back into his match ('resume', see 'hello'), unless he has
// left it with the button ('quit').
const ASLEEP_MS = 5 * 60000;
function sleep(room, uid) {
  const race = room.race, now = Date.now();
  if (!['countdown', 'play', 'roundover'].includes(race.phase) || (race.quit && race.quit.has(uid)) || raceSockets(room).length) return false;
  race.asleep = now; if (!race.pausedAt) race.pausedAt = now; race.pausedBy = -1; race.pauseEnd = now + ASLEEP_MS; race.resumeAt = 0; race.hostGone = 0; return true;
}
function wake(room, i) {
  const race = room.race, w = race.world, b = w.bikes[i]; race.asleep = 0;
  if (race.phase === 'countdown') { thaw(race); race.round--; return beginRound(room); }
  if (race.phase === 'play' && b.alive) {                         // his bike stands where he left it: from there on, with a shield for a moment
    const g = b.n, r3 = v => Math.round(v * 1000) / 1000; Sim.respawn(w, b, b.x, b.z, b.h, g); b.passUntil = raceNow(race) + Sim.PW.SAFE * 1000 + 250; race.sent[i] = g; b.snx = undefined;
    raceSend(room, { t: 'respawn', r: race.round, i, x: r3(b.x), z: r3(b.z), h: r3(b.h), g });
  }
  resumeRace(room);
}
// the match this player fell out of, if there is one
function lostRace(uid) {
  if (socketsOf(uid).some(c => c.raceIdx !== undefined)) return null;
  for (const room of rooms.values()) { const race = room.race; if (race && race.phase !== 'matchover' && !(race.quit && race.quit.has(uid)) && room.players.some(p => p.id === uid) && race.roster.some(r => r.id === uid || r.was === uid)) return room; }
  return null;
}
const RESUME_MS = 3000, HOST_GONE_MS = 8000;                   // 3, 2, 1 before it goes on; so long it waits for a host who is gone
const REMOVED = 'The host removed you from the room.';
// stopped, and nothing more on its way from before (their pages hear of it a moment later than we do)
const frozen = race => race.pausedAt && Date.now() - race.pausedAt > 1000;
const pauseView = race => (race.pausedAt ? { by: race.pausedBy, left: Math.max(0, race.pauseEnd - Date.now()), in: race.resumeAt ? Math.max(1, race.resumeAt - Date.now()) : 0 } : null);
function pauseRace(room, by) {
  const race = room.race;
  if (!['countdown', 'play', 'roundover'].includes(race.phase) || (race.pausedAt && !race.resumeAt)) return;
  if (!race.pausedAt) { race.pausedAt = Date.now(); race.pauseEnd = race.pausedAt + (race.custom ? PAUSE_MAX.friends : PAUSE_MAX.quick); }
  race.pausedBy = by; race.resumeAt = 0; race.hostGone = 0;
  raceSend(room, { t: 'pause', on: 1, ...pauseView(race) });
}
function resumeRace(room) {
  const race = room.race; if (!race.pausedAt || race.resumeAt) return;
  const wait = race.phase === 'play' ? RESUME_MS : 0;            // (before the start and between rounds their own count goes on)
  race.resumeAt = Date.now() + wait;
  raceSend(room, { t: 'pause', on: 0, in: wait });
  if (!wait) thaw(race);
}
function thaw(race) { race.lost += Date.now() - race.pausedAt; race.pausedAt = race.resumeAt = 0; race.last = process.hrtime.bigint(); }
function restartMatch(room) {
  const race = room.race; if (race.phase === 'waiting' || race.phase === 'matchover') return;
  if (race.pausedAt) thaw(race);
  for (const l of [race.scores, race.kills, race.streak]) l.fill(0); race.hits = [];
  race.crown = -1; race.endsAt = 0; race.world.bikes.forEach(b => { b.ko = null; });
  raceSend(room, { t: 'again' });
  beginRound(room);
}
// The host takes someone out of the room: they go back to the menu and can't come back in with the code.
function removeRider(room, p) {
  const race = room.race, i = race ? race.roster.findIndex(r => r.id === p.id) : -1;
  (room.removed || (room.removed = new Set())).add(p.id);
  if (i >= 0) saveDaily(room, i);
  for (const c of socketsOf(p.id)) if (c.room === room.code) { wsSend(c.socket, { t: 'left', why: REMOVED }); c.room = null; c.raceIdx = undefined; }
  room.players = room.players.filter(q => q !== p);
  if (i >= 0) riderGone(room, i, 1);
  sendRoom(room);
}
// someone who was racing is gone: their bike is out, and the others hear who left (removed: by the host)
function riderGone(room, i, removed) {
  const race = room.race, b = race.world.bikes[i];
  raceSend(room, { t: 'gone-rider', i, removed });
  if (b && b.alive && (race.phase === 'play' || race.phase === 'countdown')) markDead(room, i, b.x, b.z, -1, race.dragon ? 'left' : undefined);
}

const AI_NAMES = ['Blaze', 'Nova', 'Viper', 'Echo', 'Comet', 'Rogue', 'Pixel', 'Titan', 'Luna', 'Dash', 'Onyx'];
const WIN = 5, SNAP_EVERY = 2;                       // snapshot every 2 ticks = 30 Hz

// the account behind a rider (any of their sockets), so finished matches go into their history
function accountOf(uid) { const c = socketsOf(uid).find(c => c.userId); return c ? c.userId : null; }
function linkAccount(client) {                     // cookie lookup finished after the race already started
  const race = client.room && rooms.get(client.room) && rooms.get(client.room).race;
  const r = race && race.roster.find(r => r.id === client.uid && r.kind === 'human');
  if (r && !r.userId) { r.userId = client.userId; if (client.raceIdx !== undefined) dailyOf(rooms.get(client.room), client.raceIdx); }
}
// ---------------- daily challenges: what a signed-in rider does in this race (js/daily.js has the challenges)
function dailyOf(room, i) {
  const race = room.race, r = race.roster[i];
  if (!r || r.kind !== 'human' || !r.userId) return null;                 // AI riders and guests: nothing to count
  if (!race.daily.has(i)) race.daily.set(i, Daily.tally(r.userId, st => { for (const c of raceSockets(room)) if (c.uid === r.id) wsSend(c.socket, { t: 'daily', ...st }); }));
  return race.daily.get(i);
}
function count(room, i, key, n) { const d = dailyOf(room, i); if (d) d.add(key, n); }
function saveDaily(room, i) { if (room.race) for (const [k, d] of room.race.daily) if (i === undefined || i === k) d.flush(); }
function saveResults(room, extra) {
  const race = room.race, humans = race.roster.filter(r => r.kind === 'human');
  const mode = race.dragon ? 'dragon' : race.heist ? 'heist-' + race.mode : race.teams ? (race.custom ? 'team-' + race.mode : 'teams') : race.custom ? 'room-' + race.mode : 'quick';
  const pts = race.custom ? race.kills : race.scores, sides = race.dragon ? [race.scores[0] || 0, 0] : race.heist ? race.world.heist.score.slice() : race.teams ? (race.custom ? teamKills(race) : [0, 1].map(t => race.scores[race.roster.findIndex(r => r.team === t)] || 0)) : null;      // custom rooms are scored by kills, Quick Play by rounds won
  race.roster.forEach((r, i) => {
    if (r.kind !== 'human') return;
    const userId = r.userId || accountOf(r.id);
    if (!userId) return;                               // guest: nothing to save
    const score = (sides ? sides[r.team] : pts[i]) || 0, place = sides ? (hasWon(race, i, extra) || extra.team < 0 ? 1 : 2) : 1 + pts.filter(x => x > score).length;
    const result = hasWon(race, i, extra) ? 'win' : (sides ? extra.team < 0 : extra.winner < 0 && race.custom && place === 1) ? 'draw' : 'loss';
    const here = raceSockets(room).filter(c => c.raceIdx === i);
    handleApi.recordMatch(userId, {
      mode, map: race.map, result, place, players: race.roster.length, score, kills: Math.round((race.dragon ? race.hits[i] : race.kills[i]) || 0),
      details: { bike: r.bike, rider: r.rider, humans: humans.length, room: room.code, final: sides || pts },
    }).then(volts => { if (volts > 0) for (const c of here) wsSend(c.socket, { t: 'paid', v: volts }); }, err => console.error('Could not save match:', err.message));      // (it stands in his final result)
  });
}

function startRace(room, fillAI) {
  if (room.race) endRace(room);
  seatTeams(room);
  const custom = !!room.custom;
  const roster = room.players.map(p => riderOf(p, room.teams, room.dragon)), B = room.custom ? room.bots || [0, 0] : null;
  if (fillAI || (B && B[0] + B[1])) {
    const usedC = new Set(roster.map(r => r.color));
    const free = PALETTE.filter(c => !usedC.has(c));
    let n = 0;
    const max = B ? Math.min(roomMax(room), roster.length + B[0] + B[1]) : roomMax(room); while (roster.length < max) {
      const team = room.dragon ? 0 : !room.teams ? undefined : B ? (n < B[0] ? 0 : 1) : roster.filter(r => r.team === 0).length < max / 2 ? 0 : 1;
      roster.push({ id: 'ai' + n, name: AI_NAMES[n++ % AI_NAMES.length], color: free.shift() || PALETTE[n % PALETTE.length], bike: Cat.randomBike(), rider: Cat.randomRider(), outfit: Cat.randomOutfit(), buddy: Cat.randomBuddy(), trail: Cat.randomTrail(), feed: Cat.randomFeed(), kind: 'ai', team });
    }
  }
  const world = Sim.createWorld(room.dragon ? Dragon.RULES.HALF : Sim.arenaHalf(roster.length));   // bigger arena for more riders
  roster.forEach((r, i) => world.bikes.push(Sim.newBike(i, r)));
  world.endless = room.dragon || custom;                          // (riders come back: nobody has to hurry)
  const mode = room.dragon ? 'dragon' : custom ? (room.mode === 'timer' ? 'timer' : 'score') : 'rounds';
  room.state = 'racing';
  room.race = {
    roster, world, custom, mode, teams: !!room.teams || !!room.dragon, dragon: !!room.dragon, heist: !!room.heist && !!room.teams, lives: 0, goneAt: [], cores: [],      // (cores: who brought how many home. dragon: one side, seats like in teams)
    respawn: mode !== 'rounds',                                   // score / timer: back in after a crash
    win: mode === 'score' ? (room.heist && room.teams ? room.cores || 3 : room.target || 10) : mode === 'rounds' ? WIN : mode === 'dragon' ? Dragon.LEVELS.length : 0,   // kills to win / rounds to win
    duration: mode === 'timer' ? (room.minutes || 5) * 60000 : 0, endsAt: 0,
    map: Cat.resolveMap(room.map), phase: 'waiting', round: 0,
    scores: roster.map(() => 0),                                  // Quick Play: rounds won per rider
    kills: roster.map(() => 0), hits: [],                         // (dragon fight: kills = damage done, hits = how often)
    respawnAt: roster.map(() => 0), spots: Sim.createPowers(world.HALF, null, room.dragon ? Dragon.POWERS : undefined),
    crown: -1,                                                    // Kills / Timer: index of the rider wearing the crown (-1: nobody yet)
    streak: roster.map(() => 0),                                  // kills in a row without crashing (bounty: Sim.bountyOf)
    daily: new Map(),                                             // rider index -> their challenge counter
    connected: new Set(), waitUntil: Date.now() + 15000, phaseEnd: 0,
    lost: 0, pausedAt: 0, pausedBy: -1, pauseEnd: 0, resumeAt: 0, hostGone: 0,      // the race clock (raceNow): how long it stood still so far
    last: process.hrtime.bigint(), acc: 0, ticks: 0, sent: roster.map(() => 0), lastHuman: Date.now(),
  };
  // an error in one race ends that race only (everyone in it goes back to the room)
  room.race.timer = setInterval(() => { try { raceTick(room); } catch (e) { console.error('Race error in room', room.code, e); backToRoom(room); } }, 5);
}
function riderOf(p, teams, dragon) {
  return { id: p.id, name: p.name, bike: p.bike, rider: p.rider, outfit: p.outfit, buddy: p.buddy, trail: p.trail, feed: p.feed, kind: 'human', userId: accountOf(p.id), color: p.color, team: dragon ? 0 : teams ? p.team : undefined };
}
// Teams: seat i gets a new rider (a person instead of an AI rider, or the other way round). His kills stay with the seat: they are
// the team's. Everyone's page puts the new one on that bike ('seat').
function takeSeat(room, i, r) {
  const race = room.race, b = race.world.bikes[i], was = race.roster[i];
  race.roster[i] = { ...r, team: was.team, color: was.color };
  b.name = r.name; b.kind = r.kind; b.pid = r.id; race.goneAt[i] = 0;
  if (r.kind === 'human' && b.alive) { b.alive = false; b.pw = null; }        // (he rides in himself: next round, or after the respawn wait)
  if (r.kind === 'ai' && !b.alive && race.respawn && race.phase === 'play') race.respawnAt[i] = raceNow(race) + 1000;
  raceSend(room, { t: 'seat', i, r: publicRider(race.roster[i]), out: b.alive ? 0 : 1 });
}
// Somebody left a team match of Quick Play: after a moment (he may be back) an AI rider takes over, so that both sides stay complete. (In a room
// of friends nobody sits down by himself: the seat waits for him)
const STAND_IN_MS = 7000;
function standIns(room, now) {
  const race = room.race;
  race.roster.forEach((r, i) => {
    if (r.kind !== 'human' || raceSockets(room).some(c => c.uid === r.id)) { race.goneAt[i] = 0; return; }
    if (!race.goneAt[i]) { race.goneAt[i] = now; return; }
    if (now - race.goneAt[i] < STAND_IN_MS) return;
    const used = new Set(race.roster.map(q => q.name)), name = AI_NAMES.find(n => !used.has(n)) || 'Rider ' + (i + 1);
    saveDaily(room, i); race.daily.delete(i);
    takeSeat(room, i, { ...r, id: 'ai-' + i + '-' + race.round, was: r.id, userId: null, name, kind: 'ai' });
  });
}
// a custom match that is running and still has room: people with the code can join it
function canJoinLive(room) {
  const race = room.race;
  return !!(room.custom && race && race.respawn && race.phase !== 'matchover' && (race.roster.length < roomMax(room) || (race.teams && race.roster.some(r => r.kind === 'ai'))));
}
// A rider joining a running match: a new bike at the end of the roster (arena size stays as it is).
// Everyone already racing gets told, so their page builds the new bike.
function addLateRider(room, client) {
  const race = room.race, p = room.players.find(p => p.id === client.uid);
  if (!p) return -1;
  if (race.teams) {                                              // teams: an empty seat on his side; or an AI rider there makes room for him; or the same on the other side
    const ai = t => race.roster.findIndex(r => r.kind === 'ai' && r.team === t), open = t => race.roster.filter(r => r.team === t).length < (race.dragon ? roomMax(room) : roomMax(room) / 2), mine = race.dragon ? 0 : p.team === 1 ? 1 : 0;
    let t = [mine, 1 - mine].find(t => (t === mine || !race.dragon) && (open(t) || ai(t) >= 0)); if (t === undefined) return -1; if (!race.dragon) p.team = t;
    if (!open(t)) { const i = ai(t); takeSeat(room, i, riderOf(p, room.teams, room.dragon)); return i; }
  }
  const used = new Set(race.roster.map(r => r.color));
  if (used.has(p.color)) p.color = PALETTE.find(c => !used.has(c)) || p.color;
  const r = riderOf(p, room.teams, room.dragon), i = race.roster.length;
  race.roster.push(r);
  const b = Sim.newBike(i, r); b.alive = false; race.world.bikes.push(b);
  race.scores.push(0); race.kills.push(0); race.respawnAt.push(0); race.sent.push(0); race.streak.push(0);
  if (race.hist) race.hist.push([]);
  raceSend(room, { t: 'joined', i, r: publicRider(r), kills: race.kills, scores: race.scores });
  return i;
}
function endRace(room) {
  if (!room.race) return;
  clearInterval(room.race.timer);
  saveDaily(room);
  room.race = null;
  room.state = 'lobby';
}
// The match is over: every race page goes back to the room at the same moment. For BACK_MS the room waits
// for them: nobody is dropped and the host stays the host while riders are still on their way back.
const BACK_MS = 15000;
function backToRoom(room) {
  raceSend(room, { t: 'tolobby' });
  endRace(room);
  waitForReturn(room);
  sendRoom(room);
}
// Riders still on the race page (no room-screen connection yet) are on their way back: the room waits for them.
function waitForReturn(room) {
  for (const p of room.players) p.away = !socketsOf(p.id).some(c => c.room === room.code && c.raceIdx === undefined);
  room.backUntil = awayRiders(room).length ? Date.now() + BACK_MS : 0;
}
const awayRiders = room => room.players.filter(p => p.away);
// The host is gone (left, or never came back after the grace time) while others are here: the first rider
// who is here becomes host, so the room is never stuck waiting for someone who isn't coming.
function settleHost(room) {
  if (room.race || !room.players.length) return false;
  const h = room.players.find(p => p.id === room.hostId);
  if (h && (!h.away || Date.now() < (room.backUntil || 0))) return false;
  const next = room.players.find(p => !p.away);
  if (!next || next.id === room.hostId) return false;
  room.hostId = next.id;
  return true;
}
setInterval(() => {                                  // rooms in the lobby: host hand-over and the end of the wait
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.race) continue;
    let changed = settleHost(room);
    if (room.backUntil && now >= room.backUntil) {
      room.backUntil = 0;
      // riders who never came back (closed the tab) give up their seat; a slow one can still come back in
      const gone = room.players.filter(p => p.away && !socketsOf(p.id).some(c => c.room === room.code));
      if (gone.length && gone.length < room.players.length) { room.players = room.players.filter(p => !gone.includes(p)); settleHost(room); }
      changed = true;
    }
    if (changed && room.players.length) sendRoom(room);
  }
}, 1000);
function raceSockets(room) {
  const out = []; for (const c of clients.values()) if (c.raceIdx !== undefined && c.room === room.code) out.push(c);
  return out;
}
function raceSend(room, obj) { const to = raceSockets(room); if (!to.length) return; const bytes = pack(obj); for (const c of to) sendBytes(c.socket, bytes); }
// Where rider i is (30 times a second), to the others. A connection that can't keep up skips some of these instead of getting them
// all later: it would see the race further and further behind. The trail points it missed come with the next one it gets.
const BACKLOG = 32 * 1024;                           // bytes still waiting to go out to one page (about a second's worth)
function sendPose(room, to, i, msg) {
  const b = room.race.world.bikes[i]; let bytes = null;
  for (const c of to) {
    const miss = c.miss || (c.miss = {});
    if (c.socket.writableLength > BACKLOG) { miss[i] = miss[i] === undefined ? msg.f : Math.min(miss[i], msg.f); miss.r = room.race.round; continue; }
    if (miss[i] !== undefined) {
      const f = miss.r === room.race.round ? Math.max(Math.min(miss[i], msg.f), b.tail) : msg.f; delete miss[i];
      if (f < msg.f) { wsSend(c.socket, { ...msg, f, p: Sim.pointsFrom(b, f), y: Sim.airOf(b, f) }); continue; }
    }
    sendBytes(c.socket, bytes || (bytes = pack(msg)));
  }
}

function maybeBeginRace(room) {
  const race = room.race;
  if (!race || race.phase !== 'waiting') return;
  const humans = race.roster.filter(r => r.kind === 'human');
  const left = humans.filter(h => !race.connected.has(h.id));
  if (!left.length || Date.now() > race.waitUntil) return beginRound(room);
  // riders who are ready see who they're waiting for (sent when that changes)
  const names = left.map(h => h.name), key = names.join('\n');
  for (const c of raceSockets(room)) if (!c.loading && c.waitKey !== key) { c.waitKey = key; wsSend(c.socket, { t: 'loadwait', names }); }
}
function beginRound(room) {
  const race = room.race;
  race.round++;
  Sim.startRound(race.world);
  race.sent = race.roster.map(() => 0);
  race.respawnAt = race.roster.map(() => 0);
  // riders who left sit the round out (their bike would stand in the way, or even win). Back again: in from the next
  // round, or in rooms with respawns as soon as they are here
  const out = race.roster.map((r, i) => i).filter(i => race.roster[i].kind === 'human' && !raceSockets(room).some(c => c.uid === race.roster[i].id));
  for (const i of out) { race.world.bikes[i].alive = false; if (race.respawn) race.respawnAt[i] = raceNow(race); }
  race.spots = race.world.spots = Sim.createPowers(race.world.HALF, race.spots, race.dragon ? Dragon.POWERS : undefined);
  if (race.heist) He.start(race.world);
  if (race.dragon) { const here = race.roster.length - out.length, people = race.roster.filter(r => r.kind === 'human').length - out.length; Dr.start(race.world, 1 + (race.scores[0] || 0), Math.max(1, here)); race.lives = Dragon.RULES.LIVES + Dragon.RULES.MORE * Math.max(0, people - 1); }      // (who has left counts for nothing)
  if (!race.dragon && !race.heist) { race.ev = race.ev || Ev.match(process.env.ARENA_EVENT); Ev.off(race.ev, race.world); }      // (one arena event in every match. ARENA_EVENT=storm|moon|dark: for tests, at once)
  const lead = race.dragon ? Dragon.RULES.INTRO_MS : 3000;      // 3, 2, 1 (the dragon comes down from the sky first)
  race.allOut = 0;
  race.world.bikes.forEach(b => { b.passUntil = 0; });
  race.hist = race.roster.map(() => []);
  race.firstOut = false;
  race.phase = 'countdown'; race.phaseEnd = raceNow(race) + lead;
  raceSend(room, { t: 'round', round: race.round, in: lead, dg: race.dragon ? { lv: race.world.dragon.lv, n: race.world.dragon.riders, lives: race.lives } : undefined, scores: race.scores, kills: race.kills, dur: race.duration, spots: spotView(race), crown: race.crown, out: out.length ? out : undefined, hs: race.heist ? He.pack(race.world) : undefined });
}
// ---------------- the Crown (Kills and Timer rooms)
// The rider with the most kills wears a crown (the first kill of the match gives it out). Knocking out the
// crown holder is worth CROWN_KILLS kills (one more than usual) and hands the crown straight to whoever did it. After that,
// a rider who gets more kills than the holder takes it over. A tie keeps it where it is.
const CROWN_KILLS = 2;
function crownOn(race) { return !race.heist && (race.mode === 'score' || race.mode === 'timer'); }
function updateCrown(room, killer, victim) {
  const race = room.race;
  if (!crownOn(race)) return;
  if (killer >= 0 && victim === race.crown) { race.crown = killer; return; }
  const h = race.crown, holderHere = h >= 0 && riderOnline(room, h);
  let best = -1;
  race.kills.forEach((k, j) => { if (k > 0 && riderOnline(room, j) && (best < 0 || k > race.kills[best] || (k === race.kills[best] && j === killer))) best = j; });
  if (best < 0) return;
  if (!holderHere || race.kills[best] > race.kills[h]) race.crown = best;
}
// i crashed; `by` = index of the rider whose trail it hit (-1: wall, contact or left the race)
function markDead(room, i, x, z, by = -1, how) {
  const race = room.race, b = race.world.bikes[i];
  b.alive = false;
  b.pw = null; b.fx = { speed: 0, jump: 0, ghost: 0 }; b.passUntil = 0; b.xcuts = b.xres = null;   // powers are lost when you crash
  if (race.hist) race.hist[i] = [];
  const r = race.roster;
  const kill = by >= 0 && by !== i && !!r[by] && !Sim.mates(b, race.world.bikes[by]);      // any other rider's trail is a kill (teams: any enemy's)
  const crowned = kill && crownOn(race) && race.crown === i;
  const bty = kill && !crowned ? Sim.bountyOf(race.streak[i] || 0) : 0;      // a bounty on the victim: one extra kill
  const worth = kill ? (crowned ? CROWN_KILLS : 1 + bty) : 0;          // the crown is worth the same (and the two don't add up)
  race.streak[i] = 0;
  if (kill) {
    race.kills[by] += worth; race.streak[by] = (race.streak[by] || 0) + 1; updateCrown(room, by, i);
    const k = race.world.bikes[by], first = !race.respawn && !race.firstOut;
    race.firstOut = true;
    for (const key of knockout(k.ko || (k.ko = {}), how, race.streak[by], first, raceNow(race))) count(room, by, key);
  }
  let back = race.respawn ? RESPAWN_MS : 0;
  if (race.dragon) { back = Dragon.RULES.BACK_MS; if (how !== 'left' && race.lives > 0 && !['dying', 'dead'].includes(race.world.dragon.mode)) race.lives--; }      // against the dragon: it costs the team a life
  if (race.respawn) race.respawnAt[i] = back ? raceNow(race) + back : 0;
  raceSend(room, { t: 'dead', r: race.round, i, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100,
                   by: kill ? by : -1, kills: race.kills, lives: race.dragon ? race.lives : undefined, respawn: back, crown: race.crown, worth: kill ? worth : 0,
                   crowned: crowned ? 1 : 0, bty, streak: race.streak, w: how && how !== 'left' ? how : undefined });
}
// ---------------- judging trail hits by WHEN things happened (not by when the messages arrived)
// A piece of trail that comes in unusually late (its rider's PC hung for a moment, or his line did) was on nobody else's screen when it was laid. It counts
// from the moment the others can see it: nobody dies of what could not be seen. (Usual are 80 to 180 ms, also from a PC with 20 pictures a second)
const LATE_MS = 260, SEEN_MS = 60;
const solidFrom = (race, laid) => { const now = raceNow(race); return now - laid > LATE_MS ? now + SEEN_MS : laid; };
// msg.c is the sender's own game clock (ms). The smallest (arrival - c) seen lately is the clock gap plus
// the quickest trip here; taking off half the (lowest) ping leaves the moment the move really happened.
function eventTime(race, client, c, pg) {
  const now = raceNow(race);                                     // (their clock stands still during a pause as well)
  if (!(c > 0)) return now;                                      // an old page without a clock: arrival time
  const k = client.clk || (client.clk = { offs: [], pg: 0, last: 0 });
  k.offs.push(now - c); if (k.offs.length > 90) k.offs.shift();
  if (pg > 0) k.pg = k.pg ? Math.min(pg, k.pg + 0.05) : pg;      // lowest recent ping (creeps back up slowly)
  const t = Math.max(k.last, Math.min(now, c + Math.min(...k.offs) - Math.min(400, k.pg / 2)));
  k.last = t;
  return t;
}
// The last ~1.5 s of each rider's path (nose positions + times), for the late-trail check below.
function remember(race, i, t, x, z, pass) {
  const hs = race.hist && race.hist[i]; if (!hs) return;
  hs.push({ t, x, z, pass });
  while (hs.length > 2 && hs[0].t < t - 1500) hs.shift();
}
// Rider oi's trail pieces from index g0 just reached the server. Messages from different players arrive
// in a slightly different order than things happened, so someone may already have been let through the
// spot where this new piece lies. If anyone crossed it AFTER it was laid, they hit it.
function lateTrailCheck(room, oi, g0) {
  const race = room.race, w = race.world, o = w.bikes[oi];
  let hit = false;
  for (let g = Math.max(1, g0, o.tail + 1); g < o.n; g++) {
    const laid = o.lt && o.lt[g]; if (laid === undefined || (o.cut && o.cut[g]) || Sim.gapSeg(o, g)) continue;   // gate jumps are never walls
    const ax = o.px[g - 1], az = o.pz[g - 1], bx = o.px[g], bz = o.pz[g];
    w.bikes.forEach((b, i) => {
      if (i === oi || !b.alive) return;
      const hs = race.hist[i];
      for (let k = 1; k < hs.length; k++) {
        const p = hs[k - 1], q = hs[k];
        if (q.t <= laid || p.pass || q.pass) continue;
        const f = Sim.segT(p.x, p.z, q.x, q.z, ax, az, bx, bz);
        if (f < 0 || p.t + (q.t - p.t) * f <= laid) continue;
        markDead(room, i, p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f, oi, o.hid && o.hid[g] ? 'ghost' : undefined);
        hit = true;
        return;
      }
    });
  }
  return hit;
}
// a rider's lowest recent ping (ms), from their updates; a cautious guess if we have none yet
function riderPing(room, i) {
  const r = room.race.roster[i], c = r && raceSockets(room).find(c => c.uid === r.id);
  return c && c.clk && c.clk.pg > 0 ? Math.min(400, c.clk.pg) : 150;
}
function riderOnline(room, i) {
  const r = room.race.roster[i];
  return r.kind === 'ai' || raceSockets(room).some(c => c.uid === r.id && !c.loading);
}
// Score / timer modes: bring dead riders back. Everyone (owner included) applies the same respawn.
function doRespawns(room) {
  const race = room.race, w = race.world, now = raceNow(race);
  w.bikes.forEach((b, i) => {
    if (b.alive || !race.respawnAt[i] || now < race.respawnAt[i] || !riderOnline(room, i)) return;
    race.respawnAt[i] = 0;
    const s = race.dragon ? Dr.spot(w, b) : race.heist ? He.spot(w, b) : Sim.respawnSpot(w, b), g = b.n;
    Sim.respawn(w, b, s.x, s.z, s.h, g);
    // spawn shield: starts on their PC when this message gets there and ends there; its last update
    // then takes the trip back. So it can last up to one ping longer here (their 'ps' says when it really ended).
    b.passUntil = now + Sim.PW.SAFE * 1000 + riderPing(room, i) + 100;
    race.sent[i] = g;
    const r3 = v => Math.round(v * 1000) / 1000;
    raceSend(room, { t: 'respawn', r: race.round, i, x: r3(s.x), z: r3(s.z), h: r3(s.h), g });
  });
}
// ---------------- power-ups (the server decides who grabbed a spot first)
const spotView = race => race.spots.map(s => ({ type: s.type, active: s.active }));
function pickupPowers(room, i, x0, z0, x1, z1) {
  const race = room.race, b = race.world.bikes[i];
  let k = Sim.pickup(race.spots, b, x0, z0, x1, z1), n;
  if (k < 0 && race.dragon) { k = Dr.circle(race.world, race.spots, b, x0, z0, x1, z1); n = b.pwUses; }      // (n: he has ridden around it, so he has it twice)
  if (k < 0) return;
  raceSend(room, { t: 'power', r: race.round, k, i, type: b.pw, n });
  count(room, i, 'power');
  if (race.roster[i].kind === 'ai' && !Sim.WPN[b.pw] && (race.dragon ? Dr : Sim).aiPower(race.world, b, 0)) usePower(room, i);   // AI riders fire powers right away (weapons: aiWeapon picks the moment)
}
function usePower(room, i, msg) {
  const race = room.race, b = race.world.bikes[i];
  // His page has waited out the pause between two shots. Here the messages can arrive closer together than he sent them: refusing one of them would leave
  // us with a weapon he no longer has, and as long as we think his hands are full he can't collect anything
  if (msg) { b.wcd = 0; if (b.safe > 0) { b.safe = 0; b.passUntil = 0; }      // (a power ends the spawn shield)
    for (const t of ['comet', 'tesla']) if (b.fx[t] < 0.9) b.fx[t] = 0; }
  const type = Sim.usePower(b, race.world);
  if (!type) return;
  count(room, i, 'use-' + type);
  // The server's timer starts when 'use' arrives, the same trip later than on their PC as their updates,
  // so the two line up. A short margin for a bumpy connection; the rider's own 'ps' flag decides the end.
  if (type === 'jump' || type === 'ghost') b.passUntil = raceNow(race) + Sim.PW.DUR[type] * 1000 + 120;
  if (type === 'blink') {                                      // gone here, back there: where he went in and how far he comes out, says his own page (it is ahead of our copy by the trip here)
    const num = v => (typeof v === 'number' && isFinite(v) ? v : NaN), ai = race.roster[i].kind === 'ai', w = race.world; let x = num(msg && msg.x), z = num(msg && msg.z), h = num(msg && msg.h), d = num(msg && msg.d);
    if (!(Math.hypot(x - b.x, z - b.z) < 30) || isNaN(h)) { x = b.x; z = b.z; h = b.h; } if (!(d >= Sim.PW.BLINK.MIN && d <= Sim.PW.BLINK.MAX)) d = Sim.blinkTo(w, b, x, z, h) || Sim.PW.BLINK.MIN;
    Sim.doBlink(w, b, x, z, h, d, ai); const now = raceNow(race); b.passUntil = now + Sim.PW.DUR.blink * 1000 + 220; if (ai) for (let g = b.n - 2; g < b.n; g++) (b.lt || (b.lt = []))[g] = now;
    else { b.snx = b.x + Math.cos(h) * Sim.C.NOSE; b.snz = b.z - Math.sin(h) * Sim.C.NOSE; b.sT = now; } remember(race, i, now, b.x + Math.cos(h) * Sim.C.NOSE, b.z - Math.sin(h) * Sim.C.NOSE, true);
    raceSend(room, { t: 'used', r: race.round, i, type, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, h: Math.round(h * 1000) / 1000, d }); return;
  }
  if (type === 'comet') { b.passUntil = raceNow(race) + (Sim.PW.DUR.comet + Sim.PW.COMET_MORE) * 1000 + 120; b.hotUntil = raceNow(race) + Sim.PW.DUR.comet * 1000 + 450; }      // (hotUntil: see 'ram')
  if (Sim.WPN[type]) { fireShot(room, i, type, msg); return; }
  const out = { t: 'used', r: race.round, i, type, left: b.pw === type ? b.pwUses : undefined };
  if (type === 'cutter' || type === 'decoy' || type === 'freeze' || type === 'wall') {
    // where it was fired: the rider's own PC says (it is ahead of our copy by the trip here); a claim far
    // from where we have them is ignored
    const num = v => (typeof v === 'number' && isFinite(v) ? v : NaN);
    let x = num(msg && msg.x), z = num(msg && msg.z), h = num(msg && msg.h);
    if (!(Math.hypot(x - b.x, z - b.z) < 30) || isNaN(h)) { x = b.x; z = b.z; h = b.h; }
    out.x = Math.round(x * 100) / 100; out.z = Math.round(z * 100) / 100; out.h = Math.round(h * 1000) / 1000;
    if (type === 'cutter') out.cut = Sim.cutTrails(race.world, x, z, h, b);      // which pieces: the same hole on every screen
    else if (type === 'freeze') {                      // whom it reached: we say so, the riders' own pages slow them down
      out.k = Sim.iceHits(race.world, b, x, z); for (const k of out.k) Sim.chill(race.world.bikes[k]);
    }
    else if (type === 'wall') Sim.startWall(race.world, b, x, z, h, raceNow(race));      // (a real wall here too: kills on it count for him)
    else {                                           // decoy: the steering it replays (from the rider, or made up for an AI)
      let ds = msg && Array.isArray(msg.ds) ? msg.ds.slice(0, 80).map(v => Math.max(-100, Math.min(100, v | 0))) : null;
      if (!ds) { ds = []; let st = 0; for (let k = 0; k < 60; k++) { if (k % 12 === 0) st = Math.round((Math.random() * 2 - 1) * 70); ds.push(st); } }
      out.ds = ds; out.s = Math.round(Math.max(Sim.C.MINS, Math.min(Sim.PW.SUPER, num(msg && msg.s) || b.speed)) * 10) / 10;
      // its starting heading: the rider's PC picked the open side; within reason, else we pick
      let dh = num(msg && msg.dh);
      if (isNaN(dh) || Math.abs(Math.atan2(Math.sin(dh - h), Math.cos(dh - h))) > 1) dh = h + Sim.decoySide(race.world, b, x, z, h) * Sim.PW.DECOY.PEEL;
      out.dh = Math.round(dh * 1000) / 1000;
      Sim.startDecoy(race.world, b, x, z, out.dh, ds, out.s);     // its trail is a real wall here too (kills count for its owner)
    }
  }
  raceSend(room, out);
}
// ---------------- weapons: the server flies every shot and decides every hit (in the dragon fight by the rules of js/dragon.js)
const r2 = v => Math.round(v * 100) / 100;
function fireShot(room, i, type, msg) {
  const race = room.race, w = race.world, b = w.bikes[i];
  const num = v => (typeof v === 'number' && isFinite(v) ? v : NaN);
  // where it was fired: the rider's own PC says (ahead of our copy by the trip here); a claim far off is ignored
  let x = num(msg && msg.x), z = num(msg && msg.z), h = num(msg && msg.h);
  if (!(Math.hypot(x - b.x, z - b.z) < 30) || isNaN(h)) { x = b.x; z = b.z; h = b.h; }
  const s = Math.max(Sim.C.MINS, Math.min(Sim.PW.SUPER, num(msg && msg.s) || b.speed));
  const y = Sim.rampY(w, x, z) + (Sim.jumpY(b) || 0);
  if (race.dragon) {                                             // which way he aims (a), and at what part of it (u, w: the weak spot): his own page says
    const a = isNaN(num(msg && msg.a)) ? h : msg.a, u = num(msg && msg.u) >= 0 ? Math.min(1, msg.u) : -1, sh = Dr.fireWeapon(w, b, type, { x, z, h, s, y, yaw: a, u, weak: !!(msg && msg.w) && u >= 0 });
    if (sh) raceSend(room, { t: 'shot', r: race.round, i, id: sh.base, q: msg && Number.isInteger(msg.q) ? msg.q : undefined, type, x: r2(x), z: r2(z), h: Math.round(h * 1000) / 1000, s: r2(s), y: r2(y), a: Math.round(a * 1000) / 1000, u, w: sh.weak ? 1 : undefined, left: b.pw === type ? b.pwUses : 0 }); return;
  }
  const tgt = msg && Number.isInteger(msg.tgt) ? msg.tgt : -1;
  const sh = Sim.fireWeapon(w, b, type, { x, z, h, s, y, tgt });
  if (!sh) return;
  raceSend(room, { t: 'shot', r: race.round, i, id: sh.id, q: msg && Number.isInteger(msg.q) ? msg.q : undefined, type,
                   x: r2(x), z: r2(z), h: Math.round(h * 1000) / 1000, s: r2(s), y: r2(y), tgt: sh.tgt, left: b.pw === type ? b.pwUses : 0 });
}
function weaponEvents(room, evs) {
  const race = room.race, w = race.world;
  if (race.dragon) { for (const e of evs) if (e.e === 'boom' && e.type !== 'gatling') raceSend(room, { t: 'boom', r: race.round, id: e.id, type: e.type, x: r2(e.x), y: r2(e.y), z: r2(e.z), why: e.why, o: e.own }); return dragonEvents(room, evs.filter(e => e.e !== 'boom')); }
  for (const e of evs) {
    if (e.e === 'boom') {
      raceSend(room, { t: 'boom', r: race.round, id: e.id, type: e.type, x: r2(e.x), y: r2(e.y), z: r2(e.z), why: e.why, k: e.kills, d: e.direct, o: e.own, cut: e.holes || undefined });
      for (const k of e.kills) { const v = w.bikes[k]; if (v.alive) markDead(room, k, v.x, v.z, e.own, e.type); }
      if (e.kills.length) checkRoundEnd(room);
    } else if (e.e === 'stick') raceSend(room, { t: 'stick', r: race.round, id: e.id, x: r2(e.x), y: r2(e.y), z: r2(e.z), to: e.to });
    else if (e.e === 'trig' || e.e === 'gone') raceSend(room, { t: e.e, r: race.round, id: e.id });
    else if (e.e === 'seek') raceSend(room, { t: 'seek', r: race.round, id: e.id, tgt: e.tgt });
  }
}
// Teams: the kills of each side together. The best rider of a side (most kills) stands for it in the results
const teamKills = race => [0, 1].map(t => race.kills.reduce((a, k, i) => a + (race.roster[i].team === t ? k : 0), 0));
function bestOf(race, t) { let best = -1; race.roster.forEach((r, i) => { if (r.team === t && (best < 0 || race.kills[i] > race.kills[best])) best = i; }); return best; }
const hasWon = (race, i, x) => (race.teams ? x.team >= 0 && race.roster[i].team === x.team : x.winner === i);
const STAND_MS = 14000;                             // the play of the match, then the winners' stand (game.html counts the same time down on its button)
const ROUND_MS = 5600;                              // between two rounds: who won, and its best moment once more (js/highlights.js)
function finish(room, phase, extra) {
  const race = room.race;
  race.phase = phase; if (race.ev && Ev.off(race.ev, race.world)) raceSend(room, { t: 'ev', r: race.round, ev: [{ e: 'end' }] });
  race.phaseEnd = raceNow(race) + (phase === 'matchover' ? STAND_MS : ROUND_MS);    // the winners' stand (js/stand.js) is there for a while, then everyone goes back together
  if (race.dragon) race.phaseEnd = raceNow(race) + (extra.team === 0 ? Dragon.RULES.AFTER_MS + (phase === 'matchover' ? 8500 : 0) : 6500);      // (a dragon is down: its last blow is shown once more; the dragon has won: no stand)
  if (phase === 'matchover') {
    saveResults(room, extra);
    const pts = race.custom ? race.kills : race.scores;
    race.roster.forEach((r, i) => {
      if (r.kind !== 'human' || !riderOnline(room, i)) return;            // left before the end
      count(room, i, 'match');
      if (hasWon(race, i, extra)) count(room, i, 'win');
      if (race.teams) { if (hasWon(race, i, extra)) count(room, i, 'podium'); }
      else if (pts.length >= 4 && pts[i] > 0 && pts.filter(x => x > pts[i]).length < 3) count(room, i, 'podium');
    });
  }
  saveDaily(room);
  raceSend(room, Object.assign({ t: phase, scores: race.scores, kills: race.kills, crown: race.crown }, extra));
}
function checkRoundEnd(room) {
  const race = room.race, w = race.world;
  if (race.phase !== 'play' || race.pausedAt) return;             // (paused: nothing is decided until it goes on)
  if (race.dragon) return checkDragon(room);
  if (race.teams) return checkTeams(room);
  if (race.mode === 'timer') {                                  // the clock decides: most kills wins, a tie is a draw
    if (race.endsAt && raceNow(race) >= race.endsAt) {
      const top = Math.max(...race.kills), leaders = race.kills.filter(k => k === top).length;
      finish(room, 'matchover', { winner: leaders === 1 ? race.kills.indexOf(top) : -1 });
    }
    return;
  }
  if (race.mode === 'score') {                                  // first to the kill target wins
    const k = race.kills.findIndex(v => v >= race.win);
    if (k >= 0) finish(room, 'matchover', { winner: k });
    return;
  }
  const alive = w.bikes.filter(b => b.alive);                    // free-for-all: last rider standing
  if (alive.length > 1) return;
  const win = alive.length === 1 ? alive[0].id : -1;
  if (win >= 0) { race.scores[win]++; count(room, win, 'round'); }
  const over = win >= 0 && race.scores[win] >= race.win;
  finish(room, over ? 'matchover' : 'roundover', { winner: win });
}
// the same for two sides. decide: nobody is left who plays, so it goes to the side with more riders still in
function checkTeams(room, decide) {
  const race = room.race, over = (t, phase = 'matchover') => finish(room, phase, { team: t, winner: t >= 0 ? bestOf(race, t) : -1 });
  if (race.respawn) {
    const k = race.heist ? race.world.heist.score : teamKills(race);
    if (race.mode === 'timer') { if (race.endsAt && raceNow(race) >= race.endsAt) over(k[0] === k[1] ? -1 : k[0] > k[1] ? 0 : 1); }
    else if (Math.max(...k) >= race.win) over(k[0] > k[1] ? 0 : 1);
    return;
  }
  const left = [0, 1].map(t => race.world.bikes.filter(b => b.alive && b.team === t).length);
  if (left[0] && left[1] && !decide) return;
  const t = left[0] === left[1] ? -1 : left[0] > left[1] ? 0 : 1;
  if (t >= 0) race.roster.forEach((r, i) => { if (r.team === t) { race.scores[i]++; count(room, i, 'round'); } });      // (every rider of a side has its score)
  over(t, t >= 0 && race.scores[race.roster.findIndex(r => r.team === t)] >= race.win ? 'matchover' : 'roundover');
}
// ---------------- the dragon fight (js/dragon.js): the server moves the dragon and says which trail has hit it. Whether it got a person is
// decided on their own page, as with other bikes
const dragonView = race => (race.dragon ? { lv: race.world.dragon ? race.world.dragon.lv : 1, n: race.world.dragon ? race.world.dragon.riders : undefined, lives: race.lives, now: race.world.dragon && race.phase === 'play' ? { ...Dr.pack(race.world.dragon, Dragon.MAXN), ms: raceNow(race) } : undefined } : undefined);
function dragonEvents(room, evs) {
  const race = room.race; if (!evs.length) return; let down = false;
  for (const e of evs) { if (e.e === 'hit' && race.roster[e.by]) { race.kills[e.by] += e.n; race.hits[e.by] = Math.round(((race.hits[e.by] || 0) + (e.w === 'gatling' ? 0.2 : 1)) * 10) / 10; } if (e.e === 'down') down = true; for (const k of ['x', 'y', 'z']) if (e[k] !== undefined) e[k] = r2(e[k]); }
  raceSend(room, { t: 'dg', r: race.round, ev: evs, kills: evs.some(e => e.e === 'hit') ? race.kills : undefined });
  if (down) { race.scores = race.scores.map(s => s + 1); race.roster.forEach((r, i) => count(room, i, 'round')); finish(room, race.scores[0] >= race.win ? 'matchover' : 'roundover', { team: 0, winner: bestOf(race, 0) }); }
}
function dragonTick(room, tickT) {
  const race = room.race, w = race.world, d = w.dragon; if (!d) return;
  const ev = Dr.tick(w, Sim.C.TICK); dragonEvents(room, ev); Dr.remember(d, tickT); if (race.phase !== 'play') return;
  for (const e of ev) if (e.e === 'slam') w.bikes.forEach((b, i) => { if (race.roster[i].kind === 'ai' && Dr.slammed(w, e, b, Sim.bikeY(w, b))) markDead(room, i, b.x, b.z, -1, 'slam'); });      // (it came down: the red circle)
  w.bikes.forEach((b, i) => { if (race.roster[i].kind !== 'ai' || !b.alive) return; if (b.fx.comet > 0) { const ev = []; if (Dr.ram(w, b, ev)) dragonEvents(room, ev); } if (Sim.shielded(b)) return; const how = Dr.touch(d, b.x, Sim.bikeY(w, b), b.z); if (how) markDead(room, i, b.x, b.z, -1, how); });
}
// no lives left: the dragon wins
function checkDragon(room) {
  const race = room.race, d = race.world.dragon; if (!d || race.lives > 0 || d.mode === 'dying' || d.mode === 'dead') return;
  finish(room, 'matchover', { team: 1, winner: bestOf(race, 0) });
}
function snapshot(room) {
  const race = room.race, out = [];
  race.world.bikes.forEach((b, i) => {
    if (race.roster[i].kind !== 'ai') return;                    // players are relayed directly ('p' messages)
    const f = race.sent[i], p = Sim.pointsFrom(b, f);
    race.sent[i] = b.n;
    const r3 = v => Math.round(v * 1000) / 1000;
    out.push({ i, x: r3(b.x), z: r3(b.z), h: r3(b.h), s: r3(b.speed), st: r3(b.steer), bo: b.boosting ? 1 : 0, a: b.alive ? 1 : 0,
      in: b.aiSteer, m: Sim.driveOf(b, { accel: !b.aiBrake, brake: b.aiBrake }), j: Sim.flightOf(b), fl: Sim.flipOf(b), ps: Sim.passing(b) ? 1 : 0, f, p, y: Sim.airOf(b, f) });
  });
  // ms = the moment this tick belongs to (ticks that run late in a catch-up burst keep their own times)
  const rk = (race.dragon ? [] : race.world.shots || []).filter(q => q.type === 'rocket' && !q.dead).map(q => [q.id, r2(q.x), r2(q.y), r2(q.z), Math.round(q.h * 1000) / 1000, r2(q.s), q.tgt]);
  const msg = { t: 'snap', r: race.round, ms: Math.round(raceNow(race) - race.acc * 1000), b: out, rk: rk.length ? rk : undefined, dg: race.dragon && race.world.dragon ? Dr.pack(race.world.dragon) : undefined }; let bytes = null;
  for (const c of raceSockets(room)) {                           // (a page that can't keep up skips some, see sendPose)
    const miss = c.snapMiss || (c.snapMiss = { r: 0, f: {} });
    if (miss.r !== race.round) { miss.r = race.round; miss.f = {}; }
    if (c.socket.writableLength > BACKLOG) { for (const s of out) miss.f[s.i] = Math.min(s.f, miss.f[s.i] === undefined ? s.f : miss.f[s.i]); miss.any = true; continue; }
    if (miss.any) {
      miss.any = false;
      wsSend(c.socket, { ...msg, b: out.map(s => { const f = miss.f[s.i], b = race.world.bikes[s.i]; return f === undefined || f >= s.f ? s : { ...s, f: Math.max(f, b.tail), p: Sim.pointsFrom(b, Math.max(f, b.tail)), y: Sim.airOf(b, Math.max(f, b.tail)) }; }) });
      miss.f = {}; continue;
    }
    sendBytes(c.socket, bytes || (bytes = pack(msg)));
  }
}
const ALL_OUT_MS = 12000;
function raceTick(room) {
  const race = room.race; if (!race) return;
  const real = Date.now();
  const t = process.hrtime.bigint();
  race.acc += race.pausedAt ? 0 : Number(t - race.last) / 1e9; race.last = t;
  if (race.acc > 0.25) race.acc = 0.25;

  // nobody left watching -> close the race, room goes back to the lobby
  const here = raceSockets(room);
  if (here.length) race.lastHuman = real;
  else if (race.asleep) { if (real - race.asleep > ASLEEP_MS) { endRace(room); waitForReturn(room); } return; }
  else if (real - race.lastHuman > 15000 && race.phase !== 'waiting') { endRace(room); return; }

  if (race.phase === 'waiting') { maybeBeginRace(room); return; }
  if (race.teams && !race.custom && race.phase !== 'matchover' && real - (race.seatsAt || 0) > 1000) { race.seatsAt = real; standIns(room, real); }
  if (race.pausedAt) {                                           // the host stopped the race
    if (race.resumeAt) { if (real >= race.resumeAt) thaw(race); return; }
    race.hostGone = here.some(c => c.uid === room.hostId) ? 0 : race.hostGone || real;
    if (real >= race.pauseEnd || (race.hostGone && real - race.hostGone > HOST_GONE_MS)) resumeRace(room);      // nobody waits for ever
    return;
  }
  const now = raceNow(race);
  if (race.phase === 'countdown' && now - (race.clkAt || 0) > 200) { race.clkAt = now; raceSend(room, { t: 'clk', r: race.round, i: -1, c: now, go: race.phaseEnd }); }      // the same for the server's own riders
  if (race.phase === 'countdown' && now >= race.phaseEnd) {
    race.phase = 'play'; race.acc = 0; race.playAt = now; if (race.dragon) Dr.go(race.world);
    race.world.bikes.forEach((b, i) => { if (b.safe > 0 && race.roster[i].kind !== 'ai') b.passUntil = now + Sim.PW.SAFE * 1000 + riderPing(room, i) + 100; });      // everybody starts with the spawn shield (see doRespawns)
    if (race.mode === 'timer' && !race.endsAt) race.endsAt = now + race.duration;
  }
  if (race.phase === 'roundover' && now >= race.phaseEnd) { beginRound(room); return; }
  if (race.phase === 'matchover' && now >= race.phaseEnd) { backToRoom(room); return; }
  if (race.phase !== 'play') return;

  const w = race.world, T = Sim.C.TICK;
  for (const k of Sim.powerTick(race.spots, now - (race.lastSpotTick || now) > 0 ? (now - race.lastSpotTick) / 1000 : 0))
    raceSend(room, { t: 'spot', r: race.round, k, type: race.spots[k].type });
  race.lastSpotTick = now;
  if (race.respawn) {
    doRespawns(room);
    if (race.ticks % 300 === 0) Sim.compact(w);                  // keep the collision grid small in long matches
  }
  while (race.acc >= T && race.phase === 'play') {
    race.acc -= T;
    const tickT = now - race.acc * 1000;                           // the moment this tick stands for (ms)
    // rounds mode: once every human is out, let the AIs finish the round 3x faster
    const humanAlive = race.respawn || w.bikes.some((b, i) => b.alive && race.roster[i].kind === 'human');
    if (race.teams && !humanAlive) {                               // teams: only AI riders left. A few seconds to watch, then it is decided
      race.allOut = race.allOut || real; if (real - race.allOut > ALL_OUT_MS) { checkTeams(room, true); break; }
    }
    for (let k = 0; k < (humanAlive ? 1 : 3) && race.phase === 'play'; k++) {
      Sim.advance(w, T);
      Sim.decoyTick(w, T, tickT);
      const humans = w.bikes.filter((b, i) => b.alive && race.roster[i].kind === 'human');
      w.bikes.forEach((b, i) => {
        if (race.roster[i].kind !== 'ai') { if (b.alive) Sim.fxTick(b, T); return; }   // people: just run their power timers
        if (!b.alive) return;
        const target = humans.length ? humans[i % humans.length] : null;
        const n0 = b.n, w0 = b.warps || 0;
        if (w.moon && Ev.aiHop(Sim, w, b)) Ev.hop(Sim, w, b);
        const hit = Sim.step(w, b, Sim.aiInput(w, b, target));
        if (hit) markDead(room, i, hit.x, hit.z, hit.by, hit.how);
        else {
          for (let g = n0; g < b.n; g++) (b.lt || (b.lt = []))[g] = tickT;
          remember(race, i, tickT, b.x + Math.cos(b.h) * Sim.C.NOSE, b.z - Math.sin(b.h) * Sim.C.NOSE, Sim.passing(b) || (b.warps || 0) !== w0);
          if (b.xcuts) { for (let k = 0; k < b.xcuts.length; k += 2) raceSend(room, { t: 'xcut', r: race.round, i, x: Math.round(b.xcuts[k] * 1000) / 1000, z: Math.round(b.xcuts[k + 1] * 1000) / 1000, cut: b.xres[k / 2] }); b.xcuts = b.xres = null; }
          pickupPowers(room, i, b.px0, b.pz0, b.x, b.z);
          if (b.pw && !(b.safe > 0)) {                               // an AI holding a power (picked up during its spawn shield)
            if (!Sim.WPN[b.pw]) { if ((race.dragon ? Dr : Sim).aiPower(w, b, T)) usePower(room, i); }
            else {
              const f = (race.dragon ? Dr : Sim).aiWeapon(w, b, T);
              const lk = b.pw === 'rocket' && b.lockT > 0.15 && !race.dragon ? b.lockOn : -1;      // a rocket locking on: warn whoever it is
              if (lk !== (b.lkSent === undefined ? -1 : b.lkSent)) { b.lkSent = lk; raceSend(room, { t: 'lock', r: race.round, i, k: lk }); }
              if (f) { b.lkSent = -1; usePower(room, i, { x: b.x, z: b.z, h: b.h, s: b.speed, tgt: f.tgt, a: f.yaw, u: f.u, w: f.weak }); }
            }
          }
        }
      });
      if (race.phase === 'play' && w.shots && w.shots.length) weaponEvents(room, (race.dragon ? Dr : Sim).weaponTick(w, T));
      if (race.phase !== 'play') break;
      // AI bikes touching anyone
      for (let i = 0; i < w.bikes.length; i++) for (let j = i + 1; j < w.bikes.length; j++) {
        const a = w.bikes[i], c = w.bikes[j];
        if (!a.alive || !c.alive || Sim.mates(a, c)) continue;
        if (race.roster[i].kind !== 'ai' && race.roster[j].kind !== 'ai') continue;   // humans judge themselves
        if (Sim.passing(a) || Sim.passing(c)) continue;                                // jumping / invincible
        if (Math.hypot(a.x - c.x, a.z - c.z) < Sim.C.CONTACT) {
          if (race.roster[i].kind === 'ai') markDead(room, i, a.x, a.z, -1, 'bike');
          if (race.roster[j].kind === 'ai') markDead(room, j, c.x, c.z, -1, 'bike');
        }
      }
      if (race.dragon) dragonTick(room, tickT);
      else if (race.ev) { const ev = Ev.tick(Sim, w, race.ev, (tickT - race.playAt) / 1000, T); if (ev.length) { raceSend(room, { t: 'ev', r: race.round, ev }); for (const e of ev) if (e.hit) for (const k of e.hit) if (race.roster[k].kind === 'ai' && w.bikes[k].alive) markDead(room, k, w.bikes[k].x, w.bikes[k].z, -1, 'storm'); } }      // (whether lightning hits a person, his own page says: it knows where he is)
      if (race.heist) { const ev = He.tick(w, T); if (ev.length) { for (const e of ev) { e.x = r2(e.x); e.z = r2(e.z); if (e.e === 'score') race.cores[e.i] = (race.cores[e.i] || 0) + 1; } raceSend(room, { t: 'core', r: race.round, ev, hs: He.pack(w), got: race.cores }); } }
      race.ticks++;
      if (race.ticks % SNAP_EVERY === 0) snapshot(room);
      checkRoundEnd(room);
    }
  }
}

server.listen(PORT, () => {
  const nets = require('os').networkInterfaces();
  const lan = Object.values(nets).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => n.address);
  console.log(`Turbo Trails server running:`);
  console.log(`  This PC:      http://localhost:${PORT}`);
  for (const ip of lan) console.log(`  Same Wi-Fi:   http://${ip}:${PORT}`);
});
