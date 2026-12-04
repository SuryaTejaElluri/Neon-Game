// =====================================================================
// Accounts API (JSON over HTTP), used by js/account.js in the lobby.
//   GET  /api/config   -> { googleClientId, accounts }   (accounts: 'postgres' | 'memory')
//   GET  /api/me       -> { user, profile }, or { user: null } for guests
//   POST /api/signup   { email, password, name }
//   POST /api/login    { email, password }
//   POST /api/google   { credential }   (the ID token from the "Sign in with Google" button)
//   POST /api/logout
//   PUT  /api/profile  { name, color, bike, rider, cap, jacket, map }
// The browser gets an HttpOnly cookie "nr_sess"; the database only keeps a SHA-256 of it.
// Google ID tokens are checked here against Google's public keys (no extra packages).
// Env: DATABASE_URL (Railway Postgres), GOOGLE_CLIENT_ID (Google Cloud OAuth client).
// =====================================================================
'use strict';
const crypto = require('crypto');
const db = require('./db');
const Cat = require('../js/catalog.js');

const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const COOKIE = 'nr_sess';
const SESSION_DAYS = 30;
const PALETTE = ['#1e8cff', '#ff3b30', '#ffd60a', '#2fd158', '#b25cff', '#ff9500'];

let ready = db.init().then(() => {
  console.log(`  Accounts:     ${db.kind === 'postgres' ? 'Postgres database' : 'in memory (set DATABASE_URL to keep accounts)'}`);
  console.log(`  Google login: ${GOOGLE_CLIENT_ID ? 'on' : 'off (set GOOGLE_CLIENT_ID)'}`);
  setInterval(() => db.cleanup().catch(() => {}), 6 * 3600e3).unref();
}).catch(err => { console.error('Database setup failed:', err.message); throw err; });
ready.catch(() => {});

// ---------------------------------------------------------------- helpers
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const cleanName = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);
const cleanEmail = s => String(s || '').trim().toLowerCase();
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

// ---------------------------------------------------------------- profiles
function cleanProfile(p, base = {}) {
  p = p || {};
  const out = { ...base };
  if (p.name !== undefined) out.name = cleanName(p.name) || out.name;
  if (PALETTE.includes(p.color)) out.color = p.color;
  if (p.bike !== undefined) out.bike = Cat.validBike(p.bike);
  if (p.rider !== undefined) out.rider = Cat.validRider(p.rider);
  if (p.cap !== undefined) out.cap = Cat.validCap(p.cap);
  if (p.jacket !== undefined) out.jacket = Cat.validJacket(p.jacket);
  if (p.map !== undefined) out.map = Cat.validMap(p.map);
  return out;
}
const publicUser = u => ({ id: String(u.id), name: u.name, email: u.email, avatar: u.avatar_url || null, google: !!u.google_sub, password: !!u.password_hash });

async function startSession(req, res, user, localProfile) {
  await db.updateUser(user.id, { last_login_at: new Date() });
  let profile = await db.getProfile(user.id);
  if (!profile) { profile = cleanProfile(localProfile, { name: user.name }); await db.saveProfile(user.id, profile); }  // first login: keep what they picked as a guest
  const token = crypto.randomBytes(32).toString('base64url');
  await db.createSession(sha(token), user.id, new Date(Date.now() + SESSION_DAYS * 864e5));
  send(res, 200, { user: publicUser(user), profile }, { 'Set-Cookie': sessionCookie(req, token, SESSION_DAYS * 86400) });
}
async function currentUser(req) {
  const t = cookies(req)[COOKIE];
  return t ? db.sessionUser(sha(t)) : null;
}

// ---------------------------------------------------------------- routes
async function route(req, res, url) {
  const m = req.method;
  if (url === '/api/config' && m === 'GET') return send(res, 200, { googleClientId: GOOGLE_CLIENT_ID || null, accounts: db.kind });

  await ready;
  if (url === '/api/me' && m === 'GET') {
    const u = await currentUser(req);
    if (!u) return send(res, 200, { user: null });           // guest (200 so browsers don't log an error)
    return send(res, 200, { user: publicUser(u), profile: (await db.getProfile(u.id)) || { name: u.name } });
  }
  if (url === '/api/logout' && m === 'POST') {
    const t = cookies(req)[COOKIE]; if (t) await db.deleteSession(sha(t));
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }
  if (url === '/api/signup' && m === 'POST') {
    if (tooMany(req)) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    const b = await readJSON(req), email = cleanEmail(b.email), pw = String(b.password || ''), name = cleanName(b.name) || email.split('@')[0].slice(0, 16);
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
    const profile = cleanProfile(await readJSON(req), (await db.getProfile(u.id)) || { name: u.name });
    await db.saveProfile(u.id, profile);
    if (profile.name && profile.name !== u.name) await db.updateUser(u.id, { name: profile.name });
    return send(res, 200, { profile });
  }
  send(res, 404, { error: 'Not found' });
}

module.exports = function handleApi(req, res, url) {
  route(req, res, url).catch(err => {
    console.error('API error', url, err.message);
    if (!res.headersSent) send(res, 500, { error: 'Server error. Try again.' });
  });
};
