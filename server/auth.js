// =====================================================================
// Accounts API (JSON over HTTP), used by js/account.js in the lobby.
//   GET  /api/config   -> { googleClientId, accounts }   (accounts: 'postgres' | 'memory')
//   GET  /api/me       -> { user, profile }, or { user: null } for guests
//   POST /api/signup   { email, password }
//   POST /api/username { name }   (signed in: pick / change the unique username; asked in a pop-up after the first sign-in)
//   POST /api/login    { email, password }
//   POST /api/google   { credential }   (the ID token from the "Sign in with Google" button)
//   POST /api/logout
//   PUT  /api/profile  { color, bike, rider, cap, outfit, trail, feed, map }   (only items the player owns)
//   GET  /api/history  -> { matches: [...newest 10], stats }
//   GET  /api/spin     -> { signedIn, ready, nextIn (ms) }   POST /api/spin -> { prize, inventory, stats, ready, nextIn }
//   POST /api/matches  { result, place, score, kills, map }   (practice matches; online ones are saved by the server)
//   POST /api/shop     { kind, id, price }  -> { inventory, stats }   (price: what the page showed; the real one is in js/catalog.js)
//   GET  /api/coupon   -> { signedIn, gift: { volts, items, left, max, mine } | null }   what the lobby announces right now (never the code: that is on Instagram)
//   POST /api/coupon   { code }     -> { got: { nth, max, volts, items, all }, inventory, stats }
//   POST /api/here     { uid, name, mode, map }   a practice page says that somebody is there (for the admin's list of who is online)
//   GET  /api/videos   -> { on, signedIn, volts, next (ms), gift, spins }   gifts for watching a video ad (js/videos.js)
//   POST /api/videos   { start: 'gift' | 'spin' | 'double' } -> { ticket }, then { ticket } once it was watched to the end -> what there is for it
//   GET  /api/daily    -> { signedIn, day, now (server clock), n, done, all, stats }   today's challenges (js/daily.js)
//   POST /api/daily    { day, counts }      -> the same + { paid, bonus }     (what a practice race added)
// The browser gets an HttpOnly cookie "nr_sess"; the database only keeps a SHA-256 of it.
// Google ID tokens are checked here against Google's public keys (no extra packages).
// Env: DATABASE_URL (Railway Postgres), GOOGLE_CLIENT_ID (Google Cloud OAuth client),
//      ADMIN_EMAILS (comma-separated; those accounts, once Google has verified the email, get the admin dashboard).
// Admin API (admin.html), every call checks the signed-in user is an admin:
//   GET    /api/admin/overview                 -> counts + live players/rooms
//   GET    /api/admin/users?q=&page=           -> { users, total, pageSize }
//   GET    /api/admin/user/<id>                -> account, profile, stats, inventory, history, log
//   PUT    /api/admin/user/<id>                { name, coins, xp | level, matches, wins, banned, profile:{...} }
//   POST   /api/admin/user/<id>/items          { grant:[{kind,id}], revoke:[{kind,id}], all:'grant'|'revoke' }
//   POST   /api/admin/user/<id>/signout        (ends every session of that player)
//   POST   /api/admin/user/<id>/spin           (gives the player their free spin back now)
//   DELETE /api/admin/user/<id>/history
//   DELETE /api/admin/user/<id>                (deletes the account)
//   GET    /api/admin/log
//   GET    /api/admin/coupons                  -> { coupons }          POST { code, volts, all_items, max_uses, said, shown } makes one (said: how many the game talks about, null: all)
//   PUT    /api/admin/coupon/<CODE>            { active, shown, max_uses, said, volts, all_items }
//   GET    /api/admin/coupon/<CODE>            -> { uses }             who has redeemed it
// =====================================================================
'use strict';
const crypto = require('crypto');
const db = require('./db');
const Cat = require('../js/catalog.js');
const D = require('../js/daily.js');
const Daily = require('./daily.js');

const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const COOKIE = 'nr_sess';
const SESSION_DAYS = 30;
const ADMIN_EMAILS = new Set((process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean));
// admin = listed email AND proven by Google (a password sign-up can't claim an admin email)
const isAdmin = u => !!u && !u.banned_at && u.email_verified && ADMIN_EMAILS.has(u.email);
const PALETTE = ['#1e8cff', '#ff3b30', '#ffd60a', '#2fd158', '#b25cff', '#ff9500'];

let ready = db.init().then(() => {
  console.log(`  Accounts:     ${db.kind === 'postgres' ? 'Postgres database' : 'in memory (set DATABASE_URL to keep accounts)'}`);
  console.log(`  Google login: ${GOOGLE_CLIENT_ID ? 'on' : 'off (set GOOGLE_CLIENT_ID)'}`);
  console.log(`  Admins:       ${ADMIN_EMAILS.size ? ADMIN_EMAILS.size + ' email(s) in ADMIN_EMAILS' : 'none (set ADMIN_EMAILS)'}`);
  setInterval(() => db.cleanup().catch(() => {}), 6 * 3600e3).unref();
}).catch(err => { console.error('Database setup failed:', err.message); throw err; });
ready.catch(() => {});

// ---------------------------------------------------------------- helpers
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const cleanName = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);
const cleanEmail = s => String(s || '').trim().toLowerCase();
// usernames: 3-16 letters, digits or _ ; unique (ignoring upper/lower case)
const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const okEmail = e => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function send(res, code, obj, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
}
function readJSON(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > 16384) { reject(new Error('too big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const isHttps = req => (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || !!req.socket.encrypted;
function sessionCookie(req, token, maxAge) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
}

// ---------------------------------------------------------------- passwords (scrypt)
function hashPassword(pw) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => err ? reject(err) : resolve(`scrypt$${salt.toString('base64')}$${key.toString('base64')}`));
  });
}
function checkPassword(pw, stored) {
  return new Promise(resolve => {
    const [kind, salt, hash] = String(stored || '').split('$');
    if (kind !== 'scrypt' || !salt || !hash) return resolve(false);
    const want = Buffer.from(hash, 'base64');
    crypto.scrypt(pw, Buffer.from(salt, 'base64'), want.length, { N: 16384, r: 8, p: 1 }, (err, key) => resolve(!err && crypto.timingSafeEqual(key, want)));
  });
}

// ---------------------------------------------------------------- simple brute-force guard (per IP)
const tries = new Map();
function tooMany(req) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
  const now = Date.now(), t = tries.get(ip) || { n: 0, since: now };
  if (now - t.since > 15 * 60e3) { t.n = 0; t.since = now; }
  t.n++; tries.set(ip, t);
  if (tries.size > 5000) tries.clear();
  return t.n > 20;
}

// ---------------------------------------------------------------- coupons
// Letters and digits only, so "turbo-100" and "Turbo 100" are the same code
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
const NET_KEY = process.env.DATABASE_URL ? crypto.createHash('sha256').update('net:' + process.env.DATABASE_URL).digest() : crypto.randomBytes(32);
const netOf = req => { const ip = String(req.headers['x-real-ip'] || '').trim() || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || ''; return ip ? crypto.createHmac('sha256', NET_KEY).update(ip).digest('hex').slice(0, 24) : null; };
const guesses = new Map();                       // account -> wrong codes lately (nobody can try them all)
function guessing(id, wrong) { const now = Date.now(), t = guesses.get(id) || { n: 0, since: now }; if (now - t.since > 10 * 60e3) { t.n = 0; t.since = now; } if (wrong) t.n++; guesses.set(id, t); if (guesses.size > 5000) guesses.clear(); return t.n >= 12; }
const NO_COUPON = { none: "That code doesn't exist. Check the spelling.", off: 'That code is switched off right now.', used: 'You have already redeemed this code.', gone: 'Too late: every gift of this code is taken.', net: 'Too many gifts went to this connection already. Sign in with Google to get yours.' };
// everything in the game that has to be bought
const forSale = () => ITEM_KINDS.flatMap(kind => catalogItems(kind).filter(it => it.price).map(it => ({ kind, id: it.id })));

// ---------------------------------------------------------------- Google ID token check
let googleKeys = { at: 0, ttl: 0, keys: [] };
async function googleKey(kid) {
  if (Date.now() - googleKeys.at > googleKeys.ttl || !googleKeys.keys.some(k => k.kid === kid)) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    if (!r.ok) throw new Error('could not reach Google');
    const maxAge = Number((/max-age=(\d+)/.exec(r.headers.get('cache-control') || '') || [])[1] || 3600);
    googleKeys = { at: Date.now(), ttl: maxAge * 1000, keys: (await r.json()).keys || [] };
  }
  const jwk = googleKeys.keys.find(k => k.kid === kid);
  return jwk ? crypto.createPublicKey({ key: jwk, format: 'jwk' }) : null;
}
async function verifyGoogle(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('bad token');
  const head = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
  const body = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  if (head.alg !== 'RS256') throw new Error('bad token');
  const key = await googleKey(head.kid);
  if (!key || !crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'))) throw new Error('bad signature');
  if (body.aud !== GOOGLE_CLIENT_ID) throw new Error('token is for another app');
  if (body.iss !== 'accounts.google.com' && body.iss !== 'https://accounts.google.com') throw new Error('bad issuer');
  if (!(body.exp * 1000 > Date.now())) throw new Error('token expired');
  if (!body.sub || !body.email || body.email_verified !== true) throw new Error('Google email is not verified');
  return body;
}

// ---------------------------------------------------------------- inventory + progress
// Starter items: everything in the catalog without a price. Given (again) at every sign-in, so new free items
// reach existing players. The rest is bought in the Volts Shop or won in the Free Spin.
const KINDS = { bike: 'bikes', rider: 'riders', cap: 'caps', outfit: 'outfits', trail: 'trails', feed: 'feeds' };
const STARTER = Object.entries(KINDS).flatMap(([kind, list]) => Cat[list].filter(it => it.id !== 'none' && !it.locked).map(it => ({ kind, id: it.id })));
const HISTORY_KEEP = 10;
const level = xp => 1 + Math.floor(xp / 100);
const statsView = s => ({ coins: s.coins, xp: s.xp, matches: s.matches, wins: s.wins, level: level(s.xp) });
// What a player owns, without items that have been taken out of the game since.
const itemsOf = async id => (await db.inventory(id)).filter(validItem);
async function ownedSet(id) { return new Set((await itemsOf(id)).map(x => x.kind + ':' + x.id)); }

// ---------------------------------------------------------------- profiles
function cleanProfile(p, base = {}, owned = null) {
  p = p || {};
  const out = { ...base }; delete out.jacket;                // (jackets left the game)
  const mine = (kind, id) => id === 'none' || !owned || owned.has(kind + ':' + id);
  if (p.name !== undefined) out.name = cleanName(p.name) || out.name;
  if (PALETTE.includes(p.color)) out.color = p.color;
  for (const [kind, fix] of [['bike', Cat.validBike], ['rider', Cat.validRider], ['cap', Cat.validCap], ['outfit', Cat.validOutfit], ['trail', Cat.validTrail], ['feed', Cat.validFeed]])
    if (p[kind] !== undefined) { const id = fix(p[kind]); if (mine(kind, id)) out[kind] = id; }
  if (p.map !== undefined) out.map = p.map === 'random' ? 'random' : Cat.validMap(p.map);
  return out;
}
async function accountView(user) {
  await db.grantItems(user.id, STARTER, 'starter');
  const [saved, inventory, stats] = await Promise.all([db.getProfile(user.id), itemsOf(user.id), db.stats(user.id)]);
  return { user: publicUser(user), profile: { ...cleanProfile(saved, saved || {}), name: user.name }, inventory, stats: statsView(stats) };
}

// ---------------------------------------------------------------- match results (called by the room server and /api/matches)
const REWARD = { online: { xp: 10, winXp: 25, coins: 5, winCoins: 15 }, practice: { xp: 5, winXp: 10, coins: 1, winCoins: 4 } };
// Practice runs in the browser, so its results can't be checked: it pays at most this many Volts a day.
const PRACTICE_VOLTS = 50;
async function practiceVolts(id, n) {
  const before = (await db.dayAdd(id, D.today(), { practice: n })).practice - n;
  return Math.max(0, Math.min(n, PRACTICE_VOLTS - before));
}
async function recordMatch(userId, m) {
  const r = REWARD[m.mode === 'practice' ? 'practice' : 'online'], won = m.result === 'win';
  const row = {
    mode: String(m.mode), map: m.map ? Cat.validMap(m.map) : null, result: ['win', 'loss', 'draw'].includes(m.result) ? m.result : 'loss',
    place: Number.isInteger(m.place) ? m.place : null, players: Math.max(1, Math.min(12, m.players | 0)),
    score: Math.max(0, m.score | 0), kills: Math.max(0, m.kills | 0), details: m.details || {},
    xp: r.xp + (won ? r.winXp : 0), coins: r.coins + (won ? r.winCoins : 0),
  };
  await ready;
  if (m.mode === 'practice') row.coins = await practiceVolts(userId, row.coins);
  await db.addMatch(userId, row, HISTORY_KEEP);
  earn(userId, row.coins); return row.coins;
}
// What a race paid can be had once more for watching an ad ('double', see videoView). It is only kept here, for half an hour. Several matches in one go (practice:
// Play again) count together, until the lobby has offered it
const earned = new Map();                    // id of the player -> { volts, at, shown }
function earn(id, n) {
  if (!(n > 0)) return; const e = earned.get(id), now = Date.now(); if (earned.size > 4000) for (const [k, x] of earned) if (now - x.at > VIDEO.fresh) earned.delete(k);
  earned.set(id, e && !e.shown && now - e.at < VIDEO.fresh ? { volts: Math.min(VIDEO.top, e.volts + n), at: now, shown: false } : { volts: n, at: now, shown: false });
}
const toDouble = (id, rows) => { const e = earned.get(id); return e && e.volts >= VIDEO.worth && Date.now() - e.at < VIDEO.fresh && (rows.vd || 0) < VIDEO.doubles ? e : null; };
const lastPractice = new Map();
const publicUser = u => ({ id: String(u.id), pid: u.pid || null, needsName: !u.username_set, name: u.name, email: u.email, avatar: u.avatar_url || null, google: !!u.google_sub, password: !!u.password_hash, admin: isAdmin(u) });

async function startSession(req, res, user, localProfile) {
  if (user.banned_at) return send(res, 403, { error: 'This account has been banned.' });
  await db.updateUser(user.id, { last_login_at: new Date() });
  await db.grantItems(user.id, STARTER, 'starter');
  if (!(await db.getProfile(user.id)))                // first login: keep what they picked as a guest (if they own it)
    await db.saveProfile(user.id, cleanProfile(localProfile, { name: user.name }, await ownedSet(user.id)));
  const token = crypto.randomBytes(32).toString('base64url');
  await db.createSession(sha(token), user.id, new Date(Date.now() + SESSION_DAYS * 864e5));
  onAccount(localProfile && localProfile.uid, user.id);
  send(res, 200, await accountView(user), { 'Set-Cookie': sessionCookie(req, token, SESSION_DAYS * 86400) });
}
async function currentUser(req) {
  const t = cookies(req)[COOKIE];
  const u = t ? await db.sessionUser(sha(t)) : null;
  return u && !u.banned_at ? u : null;
}

// ---------------------------------------------------------------- routes
async function route(req, res, url) {
  const m = req.method;
  if (url === '/api/config' && m === 'GET') return send(res, 200, { googleClientId: GOOGLE_CLIENT_ID || null, accounts: db.kind });

  await ready;
  if (url === '/api/me' && m === 'GET') {
    const u = await currentUser(req);
    if (!u) return send(res, 200, { user: null });           // guest (200 so browsers don't log an error)
    return send(res, 200, await accountView(u));
  }
  if (url === '/api/logout' && m === 'POST') {
    const t = cookies(req)[COOKIE]; if (t) await db.deleteSession(sha(t));
    const b = await readJSON(req).catch(() => null);
    onAccount(b && b.uid, null);
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }
  if (url === '/api/signup' && m === 'POST') {
    if (tooMany(req)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    const b = await readJSON(req), email = cleanEmail(b.email), pw = String(b.password || ''), name = email.split('@')[0].replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Rider';
    if (!okEmail(email)) return send(res, 400, { error: 'Enter a valid email.' });
    if (pw.length < 8 || pw.length > 128) return send(res, 400, { error: 'Password needs at least 8 characters.' });
    if (await db.userByEmail(email)) return send(res, 409, { error: 'That email already has an account. Sign in instead.' });
    const user = await db.createUser({ email, name, password_hash: await hashPassword(pw) });
    return startSession(req, res, user, b.profile);
  }
  if (url === '/api/login' && m === 'POST') {
    if (tooMany(req)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    const b = await readJSON(req), user = await db.userByEmail(cleanEmail(b.email));
    if (!user || !(await checkPassword(String(b.password || ''), user.password_hash)))
      return send(res, 401, { error: user && !user.password_hash ? 'This account uses Google. Use "Sign in with Google".' : 'Wrong email or password.' });
    return startSession(req, res, user, b.profile);
  }
  if (url === '/api/google' && m === 'POST') {
    if (!GOOGLE_CLIENT_ID) return send(res, 503, { error: 'Google sign-in is not set up on this server.' });
    if (tooMany(req)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    const b = await readJSON(req);
    let g; try { g = await verifyGoogle(b.credential); } catch (e) { return send(res, 401, { error: 'Google sign-in failed: ' + e.message }); }
    const email = cleanEmail(g.email);
    let user = await db.userByGoogle(g.sub);
    if (!user) {
      const same = await db.userByEmail(email);
      if (same) {
        // Google proves this person owns the email. If the existing account never proved it,
        // someone else may have registered it: the Google owner takes it over and old logins end.
        const takeover = !same.email_verified && same.password_hash;
        user = await db.updateUser(same.id, { google_sub: g.sub, email_verified: true, avatar_url: g.picture || same.avatar_url,
                                              ...(takeover ? { password_hash: null } : {}) });
        if (takeover) await db.deleteUserSessions(same.id);
      } else {
        user = await db.createUser({ email, email_verified: true, name: cleanName(g.given_name || g.name) || email.split('@')[0].slice(0, 16),
                                     google_sub: g.sub, avatar_url: g.picture });
      }
    } else if (g.picture && g.picture !== user.avatar_url) user = await db.updateUser(user.id, { avatar_url: g.picture });
    return startSession(req, res, user, b.profile);
  }
  if (url === '/api/profile' && m === 'PUT') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Not signed in' });
    const b = await readJSON(req); delete b.name;           // the username only changes through /api/username
    const profile = cleanProfile(b, (await db.getProfile(u.id)) || {}, await ownedSet(u.id));
    profile.name = u.name;
    await db.saveProfile(u.id, profile);
    return send(res, 200, { profile });
  }
  if (url === '/api/username' && m === 'POST') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Not signed in' });
    const name = String((await readJSON(req)).name || '').trim();
    if (!USERNAME_RE.test(name)) return send(res, 400, { error: 'Use 3 to 16 letters, numbers or _ (no spaces).' });
    if (await db.nameTaken(name, u.id)) return send(res, 409, { error: 'That username is taken. Try another one.' });
    const user = await db.updateUser(u.id, { name, username_set: true });
    await db.saveProfile(u.id, { ...((await db.getProfile(u.id)) || {}), name });
    return send(res, 200, await accountView(user));
  }
  if (url === '/api/history' && m === 'GET') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Sign in to see your matches.' });
    const [matches, stats] = await Promise.all([db.history(u.id), db.stats(u.id)]);
    return send(res, 200, { matches, stats: statsView(stats) });
  }
  if (url === '/api/matches' && m === 'POST') {             // practice results (the browser runs those races)
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Not signed in' });
    const now = Date.now();
    if (now - (lastPractice.get(u.id) || 0) < 20000) return send(res, 429, { error: 'Too soon' });   // a practice match takes longer than this
    lastPractice.set(u.id, now);
    const b = await readJSON(req);
    const volts = await recordMatch(u.id, { mode: 'practice', map: b.map, result: b.result === 'win' ? 'win' : 'loss',
      place: Math.max(1, Math.min(6, b.place | 0)), players: 6, score: Math.min(b.score | 0, 5), kills: Math.min(b.kills | 0, 50),
      details: { bike: Cat.validBike(b.bike), rider: Cat.validRider(b.rider) } });
    return send(res, 200, { volts, stats: statsView(await db.stats(u.id)) });
  }
  if (url === '/api/shop' && m === 'POST') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Sign in to buy things with your Volts.' });
    const b = await readJSON(req), it = validItem(b) && Cat.item(b.kind, b.id);
    if (!it || !it.price) return send(res, 400, { error: "That isn't for sale." });
    if (b.price !== it.price) return send(res, 409, { error: 'The price has changed. Reload the page to see the new one.' });
    const result = await db.buyItem(u.id, b.kind, b.id, it.price);
    const [inventory, stats] = await Promise.all([itemsOf(u.id), db.stats(u.id)]);
    const now = { inventory, stats: statsView(stats) };
    if (result === 'owned') return send(res, 409, { error: 'You already own this one.', ...now });
    if (result === 'poor') return send(res, 402, { error: `You need ${it.price - stats.coins} more Volts.`, ...now });
    return send(res, 200, now);
  }
  if (url === '/api/coupon' && m === 'GET') {
    const [u, k] = await Promise.all([currentUser(req), db.shownCoupon()]);
    return send(res, 200, { signedIn: !!u, gift: k ? { volts: k.volts, items: k.all_items ? forSale().length : 0, left: Math.min(k.max_uses, k.said || k.max_uses) - k.used, max: k.said || k.max_uses, mine: !!u && await db.couponUsed(k.code, u.id) } : null });
  }
  if (url === '/api/coupon' && m === 'POST') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Sign in first, then your gift goes to your account.' });
    if (guessing(u.id)) return send(res, 429, { error: 'Too many wrong codes. Try again in ten minutes.' });
    const code = cleanCode((await readJSON(req)).code); if (!code) return send(res, 400, { error: 'Type your code.' });
    const r = await db.redeem(code, u, forSale(), netOf(req));
    if (r.is !== 'ok') { if (r.is === 'none') guessing(u.id, true); return send(res, r.is === 'none' ? 404 : 409, { error: NO_COUPON[r.is], why: r.is }); }
    console.log(`[coupon] ${code}: number ${r.nth} of ${r.max}`);
    const [inventory, stats] = await Promise.all([itemsOf(u.id), db.stats(u.id)]);
    return send(res, 200, { got: { nth: r.nth, max: r.max, volts: r.volts, items: r.items, all: r.all }, inventory, stats: statsView(stats) });
  }
  if (url === '/api/videos' && m === 'GET') {
    const u = await currentUser(req);
    if (!(await videosOn(u))) return send(res, 200, { on: false }); const view = await videoView(u), e = view.double && earned.get(u.id); if (e) e.shown = true;
    return send(res, 200, view);
  }
  if (url === '/api/videos' && m === 'POST') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Sign in first, then the gift goes to your account.' });
    if (!(await videosOn(u))) return send(res, 403, { error: 'There are no video gifts right now.' });
    const b = await readJSON(req), now = Date.now(); for (const [k, t] of tickets) if (now - t.at > VIDEO.most) tickets.delete(k);
    if (b.start) {
      const kind = b.start === 'spin' || b.start === 'double' ? b.start : 'gift', videos = await videoView(u), race = kind === 'double' && videos.double ? earned.get(u.id) : null;
      if (kind === 'double') { if (!race) return send(res, 429, { error: 'These Volts cannot be doubled any more. After the next race!', videos }); }
      else if (kind === 'spin' ? !videos.spins.left : videos.gift.done) return send(res, 429, { error: kind === 'spin' ? 'You had all extra spins of today. New ones tomorrow!' : "You have today's gift already. A new one tomorrow!", videos });
      for (const [k, t] of tickets) if (t.id === u.id && t.kind === kind) tickets.delete(k);                  // one at a time
      const ticket = crypto.randomBytes(16).toString('base64url'); tickets.set(ticket, { id: u.id, kind, race, day: D.today(), at: now });
      return send(res, 200, { ticket });
    }
    const key = String(b.ticket || ''), t = tickets.get(key);
    if (!t || t.id !== u.id) return send(res, 409, { error: 'This video could not be counted. Please try the next one.' });
    if (now - t.at < VIDEO.least) return send(res, 400, { error: 'That was too quick for a video.' });
    tickets.delete(key); const got = await videoGift(u.id, t);
    if (!got) return send(res, 429, { error: t.kind === 'double' ? 'These Volts cannot be doubled any more. After the next race!' : 'You had all extra spins of today. New ones tomorrow!', videos: await videoView(u) });
    const [inventory, stats, videos] = await Promise.all([itemsOf(u.id), db.stats(u.id), videoView(u)]);
    return send(res, 200, { ...got, inventory, stats: statsView(stats), videos });
  }
  if (url === '/api/here' && m === 'POST') {                // somebody is practising
    const b = await readJSON(req), uid = String(b.uid || ''); if (!/^[a-z0-9]{8,32}$/i.test(uid)) return send(res, 400, { error: 'Who?' }); practising(); if (practice.size > 3000 && !practice.has(uid)) return send(res, 200, {});
    const u = await currentUser(req); practice.set(uid, { userId: u ? u.id : null, name: cleanName(b.name) || 'Rider', mode: ['ffa', 'teams', 'dragon', 'survival'].includes(b.mode) ? b.mode : 'ffa', map: Cat.validMap(b.map), at: Date.now() });
    return send(res, 200, {});
  }
  if (url === '/api/daily' && (m === 'GET' || m === 'POST')) {
    const u = await currentUser(req);
    if (!u) return send(res, 200, { signedIn: false, ...Daily.guest() });
    const b = m === 'POST' ? await readJSON(req) : null;
    const day = b ? await Daily.fromPractice(u.id, b.day, b.counts) : await Daily.view(u.id);
    return send(res, 200, { signedIn: true, ...day, stats: statsView(await db.stats(u.id)) });
  }
  if (url === '/api/spin' && m === 'GET') {
    const u = await currentUser(req);
    if (!u) return send(res, 200, { signedIn: false });
    return send(res, 200, { signedIn: true, ...(await spinState(u.id)), stats: statsView(await db.stats(u.id)) });
  }
  if (url === '/api/spin' && m === 'POST') {
    const u = await currentUser(req);
    if (!u) return send(res, 401, { error: 'Sign in to use the free spin.' });
    if (!(await db.claimSpin(u.id, Cat.SPIN_COOLDOWN_MS)))
      return send(res, 429, { error: 'Your free spin is not ready yet.', ...(await spinState(u.id)) });
    const prize = await rollSpin(u.id);
    const [inventory, stats, state] = await Promise.all([itemsOf(u.id), db.stats(u.id), spinState(u.id)]);
    return send(res, 200, { prize, inventory, stats: statsView(stats), ...state });
  }
  if (url.startsWith('/api/admin/')) return adminRoute(req, res, url, m);
  send(res, 404, { error: 'Not found' });
}

// ---------------------------------------------------------------- daily free spin (wheel in js/catalog.js)
async function spinState(id) {
  const last = await db.lastSpin(id);
  const next = last ? Math.max(0, new Date(last).getTime() + Cat.SPIN_COOLDOWN_MS - Date.now()) : 0;
  return { ready: next === 0, nextIn: next };
}
// The server picks the segment and the prize; the browser only animates the wheel to it.
async function rollSpin(id) {
  const wheel = Cat.spinWheel, total = wheel.reduce((s, x) => s + x.weight, 0);
  let r = crypto.randomInt(total), index = 0;
  while (r >= wheel[index].weight) r -= wheel[index++].weight;
  const seg = wheel[index];
  if (seg.type === 'volts') {
    await db.addCoins(id, seg.amount);
    return { index, type: 'volts', volts: seg.amount };
  }
  const pool = Cat.spinPool(seg.pool), item = pool[crypto.randomInt(pool.length)];
  const owned = await ownedSet(id);
  if (owned.has(item.kind + ':' + item.id)) {                  // already yours: paid out in Volts instead
    const volts = Cat.dupeVolts(item.kind, item.id);
    await db.addCoins(id, volts);
    return { index, type: 'item', kind: item.kind, id: item.id, duplicate: true, volts };
  }
  await db.grantItems(id, [item], 'spin');
  return { index, type: 'item', kind: item.kind, id: item.id, duplicate: false, volts: 0 };
}

// ---------------------------------------------------------------- gifts for watching a video ad (js/videos.js)
// The gift of the day (a few videos, and an item is yours; every one of them gives Volts, too) and extra spins of the wheel (one video each). Only the
// browser hears from the ad partner that a video was watched to the end, so nobody can check it here. That's why a day has limits, and every
// video its own ticket: it counts once. Who sees all this, and the banner on the loading screen (banner.html): db.setting('videos') = 'off' | 'me' (only admins: the start) |
// 'on', switched in admin.html
const VIDEO = { spins: 3, volts: 20, need: { rare: 2, epic: 3, legendary: 4 }, instead: 300, least: 3000, most: 20 * 60e3, doubles: 5, worth: 5, top: 200, fresh: 30 * 60e3 };      // instead: Volts for somebody who owns everything
// (doubles: so many races a day can pay twice; worth: less than that is not worth an ad; top: never more than that; fresh: so long after the race)
const VIDEOS_FOR = ['off', 'me', 'on'];
const tickets = new Map();                   // ticket -> { id (of the player), kind, day, at }
const videosFor = async () => { const s = await db.setting('videos'); return VIDEOS_FOR.includes(s) ? s : 'me'; };
async function videosOn(u) { const s = await videosFor(); return s === 'on' || (s === 'me' && isAdmin(u)); }
// Which gift: the days take turns, so that it is always something else (eight days: two bikes, two trails, an outfit, a cap, two kill effects), and every kind
// goes through its own list. The same for everybody; whoever has that item already gets the next one of its kind he doesn't have, or one of the next kind
const TURNS = ['bike', 'trail', 'outfit', 'feed', 'bike', 'cap', 'trail', 'feed'];
let gifts = null;
function giftOf(day, owned) {
  if (!gifts) { const mix = x => crypto.createHash('md5').update(x.kind + x.id).digest('hex'); gifts = {}; for (const k of new Set(TURNS)) gifts[k] = forSale().filter(x => x.kind === k).sort((a, b) => (mix(a) < mix(b) ? -1 : 1)); }
  const n = TURNS.length, d = day + 7, round = Math.floor(d / n);
  for (let s = 0; s < n; s++) {
    const at = (d + s) % n, kind = TURNS[at], list = gifts[kind], from = round * TURNS.filter(k => k === kind).length + TURNS.slice(0, at).filter(k => k === kind).length;
    for (let i = 0; i < list.length; i++) { const it = list[(from + i) % list.length]; if (!owned.has(kind + ':' + it.id)) return { ...it, need: VIDEO.need[Cat.item(kind, it.id).rarity] || 3 }; }
  }
  return { volts: VIDEO.instead, need: 3 };
}
async function videoView(u) {
  const day = D.today(), [rows, owned] = u ? await Promise.all([db.dayRows(u.id, day), ownedSet(u.id)]) : [{}, new Set()], g = giftOf(day, owned);
  return { on: true, signedIn: !!u, ...(isAdmin(u) ? { admin: true } : {}), volts: VIDEO.volts, next: D.msLeft(), gift: rows.vgot ? { done: true } : { ...g, seen: Math.min(rows.vg || 0, g.need - 1) }, spins: { left: Math.max(0, VIDEO.spins - (rows.vs || 0)), of: VIDEO.spins }, double: (e => (e ? { volts: e.volts, key: e.at } : null))(u ? toDouble(u.id, rows) : null) };
}
async function videoGift(id, t) {
  if (t.kind === 'double') {                                   // (another race has come since, or it was paid already: nothing)
    if (earned.get(id) !== t.race) return null; earned.delete(id);
    if ((await db.dayAdd(id, t.day, { vd: 1 })).vd > VIDEO.doubles) { await db.dayAdd(id, t.day, { vd: -1 }); return null; }
    await db.addCoins(id, t.race.volts); return { doubled: t.race.volts };
  }
  if (t.kind === 'spin') {
    if ((await db.dayAdd(id, t.day, { vs: 1 })).vs > VIDEO.spins) { await db.dayAdd(id, t.day, { vs: -1 }); return null; }
    return { prize: await rollSpin(id) };
  }
  const seen = (await db.dayAdd(id, t.day, { vg: 1 })).vg, g = giftOf(t.day, await ownedSet(id)); await db.addCoins(id, VIDEO.volts);
  if (seen < g.need || !(await db.dayPay(id, t.day, 'vgot', g.volts || 0))) return { seen, need: g.need, volts: VIDEO.volts };
  if (g.id) await db.grantItems(id, [{ kind: g.kind, id: g.id }], 'video');
  return { seen: g.need, need: g.need, volts: VIDEO.volts, item: g.id ? { kind: g.kind, id: g.id } : null, instead: g.volts || 0 };
}

// ---------------------------------------------------------------- admin dashboard API
let liveStats = () => ({});                  // the room server plugs in its live numbers (players online, rooms, races)
// who is online: whoever is signed in gets the name and email of the account, everybody else is a guest
async function withMails(live) {
  const who = live.who || [], byId = new Map((await db.people([...new Set(who.map(x => x.userId).filter(Boolean).map(String))])).map(u => [String(u.id), u]));
  return { ...live, who: who.map(({ userId, ...x }) => { const u = userId ? byId.get(String(userId)) : null; return { ...x, id: u ? String(u.id) : null, name: u ? u.name : x.name, email: u ? u.email : null, admin: u ? isAdmin(u) : false }; }) };
}
// Practice runs in the browser alone. Its page says now and then that somebody is there (game.html), only for the admin's list
const practice = new Map(), PRACTICE_GONE = 100e3;      // uid -> { userId, name, mode, map, at }
function practising() { const now = Date.now(), out = []; for (const [uid, { at, ...x }] of practice) if (now - at > PRACTICE_GONE) practice.delete(uid); else out.push({ uid, ...x }); return out; }
const ITEM_KINDS = Object.keys(KINDS);
const catalogItems = kind => Cat[KINDS[kind]].filter(it => it.id !== 'none');
const validItem = x => x && ITEM_KINDS.includes(x.kind) && catalogItems(x.kind).some(it => it.id === x.id);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
async function adminRoute(req, res, url, m) {
  const admin = await currentUser(req);
  if (!isAdmin(admin)) return send(res, 403, { error: 'Admins only.' });
  const log = (target, action, details) => {
    console.log(`[admin] ${admin.email} -> ${action} user ${target ?? '-'}`, details ? JSON.stringify(details).slice(0, 300) : '');
    return db.logAdmin(admin.id, target, action, details);
  };
  if (url === '/api/admin/overview' && m === 'GET')
    return send(res, 200, { ...(await db.overview()), live: await withMails(liveStats()), storage: db.kind, catalog: Object.fromEntries(ITEM_KINDS.map(k => [k, catalogItems(k)])) });
  if (url === '/api/admin/log' && m === 'GET') return send(res, 200, { log: await db.adminLog(null, 100) });
  if (url === '/api/admin/users' && m === 'GET') {
    const sp = new URL(req.url, 'http://x').searchParams, PAGE = 25;
    const q = String(sp.get('q') || '').trim().slice(0, 80), page = int(sp.get('page'), 0, 1e6);
    const r = await db.listUsers(q, PAGE, page * PAGE);
    return send(res, 200, { users: r.users.map(u => ({ ...u, level: level(u.xp), admin: isAdmin(u) })), total: r.total, pageSize: PAGE });
  }
  if (url === '/api/admin/videos' && (m === 'GET' || m === 'PUT')) {
    if (m === 'PUT') { const { state } = await readJSON(req); if (!VIDEOS_FOR.includes(state)) return send(res, 400, { error: 'off, me or on.' }); await db.setSetting('videos', state); await log(null, 'video-gifts-' + state); }
    const n = await db.videoDay(D.today()); return send(res, 200, { state: await videosFor(), today: { videos: (n.vg || 0) + (n.vs || 0) + (n.vd || 0), gifts: n.vgot || 0, spins: n.vs || 0, doubles: n.vd || 0 } });
  }
  if (url === '/api/admin/coupons' && m === 'GET') return send(res, 200, { coupons: await db.coupons() });
  if (url === '/api/admin/coupons' && m === 'POST') {
    const b = await readJSON(req), k = { code: cleanCode(b.code), volts: int(b.volts, 0, 1e6), all_items: !!b.all_items, max_uses: int(b.max_uses, 1, 1e6), said: b.said ? int(b.said, 1, 1e6) : null, shown: !!b.shown };
    if (k.code.length < 4) return send(res, 400, { error: 'The code needs at least 4 letters or digits.' });
    if (!k.volts && !k.all_items) return send(res, 400, { error: 'The coupon has to give something: Volts, or every item.' });
    if (!(await db.addCoupon(k))) return send(res, 409, { error: 'There is a coupon with that code already.' });
    await log(null, 'coupon-new', k); return send(res, 200, { coupons: await db.coupons() });
  }
  const mc = url.match(/^\/api\/admin\/coupon\/([A-Z0-9]{1,24})$/);
  if (mc && m === 'GET') return send(res, 200, { uses: await db.couponUses(mc[1]) });
  if (mc && m === 'PUT') {
    const b = await readJSON(req), f = {}; for (const k of ['active', 'shown', 'all_items']) if (b[k] !== undefined) f[k] = !!b[k]; if (b.max_uses !== undefined) f.max_uses = int(b.max_uses, 0, 1e6); if (b.volts !== undefined) f.volts = int(b.volts, 0, 1e6); if (b.said !== undefined) f.said = b.said ? int(b.said, 1, 1e6) : null;
    if (!Object.keys(f).length || !(await db.setCoupon(mc[1], f))) return send(res, 404, { error: 'No such coupon.' });
    await log(null, 'coupon-edit', { code: mc[1], ...f }); return send(res, 200, { coupons: await db.coupons() });
  }
  const mm = url.match(/^\/api\/admin\/user\/(\d+)(\/(items|signout|history|spin))?$/);
  if (!mm) return send(res, 404, { error: 'Not found' });
  const id = Number(mm[1]), sub = mm[3];
  const user = await db.userById(id);
  if (!user) return send(res, 404, { error: 'No such player.' });
  const detail = async () => {
    const u = await db.userById(id);
    const [profile, inventory, stats, history, sessions, alog] = await Promise.all([db.getProfile(id), itemsOf(id), db.stats(id), db.history(id), db.sessionCount(id), db.adminLog(id, 30)]);
    return { user: { ...publicUser(u), email_verified: u.email_verified, created_at: u.created_at, last_login_at: u.last_login_at, banned_at: u.banned_at || null },
             profile: cleanProfile(profile, profile || {}), inventory, stats: statsView(stats), history, sessions, log: alog };
  };
  if (!sub && m === 'GET') return send(res, 200, await detail());

  const self = String(id) === String(admin.id);          // Postgres returns BIGINT ids as strings
  if (!sub && m === 'PUT') {
    const b = await readJSON(req), changes = {};
    if (b.name !== undefined && b.name !== user.name) {
      const n = String(b.name).trim();
      if (!USERNAME_RE.test(n)) return send(res, 400, { error: 'Username: 3 to 16 letters, numbers or _ (no spaces).' });
      if (await db.nameTaken(n, id)) return send(res, 409, { error: 'That username is taken.' });
      await db.updateUser(id, { name: n, username_set: true }); changes.name = n;
      await db.saveProfile(id, { ...((await db.getProfile(id)) || {}), name: n });
    }
    if (b.banned !== undefined) {
      if (self) return send(res, 400, { error: "You can't ban yourself." });
      await db.updateUser(id, { banned_at: b.banned ? new Date() : null });
      if (b.banned) await db.deleteUserSessions(id);
      changes.banned = !!b.banned;
    }
    if (['coins', 'xp', 'level', 'matches', 'wins'].some(k => b[k] !== undefined)) {
      const cur = await db.stats(id);
      const st = { coins: b.coins !== undefined ? int(b.coins, 0, 1e9) : cur.coins,
                   xp: b.level !== undefined ? (int(b.level, 1, 10000) - 1) * 100 : b.xp !== undefined ? int(b.xp, 0, 1e9) : cur.xp,
                   matches: b.matches !== undefined ? int(b.matches, 0, 1e9) : cur.matches, wins: b.wins !== undefined ? int(b.wins, 0, 1e9) : cur.wins };
      await db.setStats(id, st); Object.assign(changes, st);
    }
    if (b.profile && typeof b.profile === 'object') {
      // equipping an item the player doesn't own gives it to them first
      const give = ITEM_KINDS.filter(k => b.profile[k] && b.profile[k] !== 'none').map(k => ({ kind: k, id: b.profile[k] })).filter(validItem);
      if (give.length) await db.grantItems(id, give, 'admin');
      const { name: _n, ...prof } = b.profile;
      const p = cleanProfile(prof, (await db.getProfile(id)) || {}, await ownedSet(id));
      p.name = (await db.userById(id)).name;
      await db.saveProfile(id, p); changes.profile = p;
    }
    await log(id, 'edit', changes);
    return send(res, 200, await detail());
  }
  if (sub === 'items' && m === 'POST') {
    const b = await readJSON(req);
    const all = ITEM_KINDS.flatMap(k => catalogItems(k).map(it => ({ kind: k, id: it.id })));
    const grant = b.all === 'grant' ? all : (Array.isArray(b.grant) ? b.grant : []).filter(validItem).slice(0, 500);
    const revoke = b.all === 'revoke' ? all : (Array.isArray(b.revoke) ? b.revoke : []).filter(validItem).slice(0, 500);
    if (grant.length) await db.grantItems(id, grant, 'admin');
    if (revoke.length) {
      await db.revokeItems(id, revoke);
      // anything equipped that's gone falls back to the default
      const p = (await db.getProfile(id)) || {}, owned = await ownedSet(id);
      if (Cat.fitLook(p, (kind, item) => !item || item === 'none' || owned.has(kind + ':' + item))) await db.saveProfile(id, p);
    }
    await log(id, 'items', { grant: b.all === 'grant' ? 'ALL' : grant.map(x => x.kind + ':' + x.id), revoke: b.all === 'revoke' ? 'ALL' : revoke.map(x => x.kind + ':' + x.id) });
    return send(res, 200, await detail());
  }
  if (sub === 'spin' && m === 'POST') { await db.resetSpin(id); await log(id, 'spin-reset'); return send(res, 200, await detail()); }
  if (sub === 'signout' && m === 'POST') { await db.deleteUserSessions(id); await log(id, 'signout'); return send(res, 200, await detail()); }
  if (sub === 'history' && m === 'DELETE') { await db.clearHistory(id); await log(id, 'clear-history'); return send(res, 200, await detail()); }
  if (!sub && m === 'DELETE') {
    if (self || isAdmin(user)) return send(res, 400, { error: "Admin accounts can't be deleted here." });
    await log(id, 'delete', { email: user.email, name: user.name });
    await db.deleteUser(id);
    return send(res, 200, { deleted: true });
  }
  send(res, 404, { error: 'Not found' });
}

module.exports = function handleApi(req, res, url) {
  route(req, res, url).catch(err => {
    console.error('API error', url, err.message);
    if (!res.headersSent) send(res, 500, { error: 'Server error. Try again.' });
  });
};
// for the room server: who is behind a WebSocket (its upgrade request carries the cookie), and saving results
module.exports.userFromCookie = async header => {
  const t = cookies({ headers: { cookie: header } })[COOKIE];
  if (!t) return null;
  await ready;
  const u = await db.sessionUser(sha(t));
  return u && !u.banned_at ? u : null;
};
module.exports.recordMatch = recordMatch;
module.exports.ownedItems = ownedSet;
// someone signed in (userId) or out (null) in a browser that is already connected; uid: that browser's private player id
let onAccount = () => {};
module.exports.onAccount = fn => { onAccount = fn; };
module.exports.adsOff = async () => { await ready; return (await videosFor()) === 'off'; };                 // (the banner on the loading screen has the same switch as the video gifts)
module.exports.setLiveStats = fn => { liveStats = fn; };
module.exports.practising = practising;
