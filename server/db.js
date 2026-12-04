// =====================================================================
// Accounts storage.
//  - With DATABASE_URL set (Railway Postgres): real tables, created on start (see schema.sql).
//  - Without it (playing at home): an in-memory store, so sign-in still works for testing
//    but every account is forgotten when the server stops.
// =====================================================================
'use strict';
const fs = require('fs');
const path = require('path');

const SCHEMA = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

function pgStore(url) {
  const { Pool } = require('pg');
  const local = /@(localhost|127\.0\.0\.1|[\w-]+\.railway\.internal)[:/]/.test(url);
  const pool = new Pool({ connectionString: url, max: 5, ssl: local || process.env.PGSSL === '0' ? false : { rejectUnauthorized: false } });
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  return {
    kind: 'postgres',
    init: () => pool.query(SCHEMA),
    userById: id => one('SELECT * FROM users WHERE id = $1', [id]),
    userByEmail: email => one('SELECT * FROM users WHERE email = $1', [email]),
    userByGoogle: sub => one('SELECT * FROM users WHERE google_sub = $1', [sub]),
    createUser: u => one(`INSERT INTO users (email, email_verified, name, password_hash, google_sub, avatar_url)
                          VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
                         [u.email, !!u.email_verified, u.name, u.password_hash || null, u.google_sub || null, u.avatar_url || null]),
    updateUser: (id, f) => {
      const keys = Object.keys(f);
      return one(`UPDATE users SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [id, ...keys.map(k => f[k])]);
    },
    getProfile: async id => (await one('SELECT data FROM profiles WHERE user_id = $1', [id]))?.data || null,
    saveProfile: (id, data) => pool.query(`INSERT INTO profiles (user_id, data, updated_at) VALUES ($1, $2, now())
                                           ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [id, data]),
    createSession: (hash, id, expires) => pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [hash, id, expires]),
    sessionUser: hash => one(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                              WHERE s.token_hash = $1 AND s.expires_at > now()`, [hash]),
    deleteSession: hash => pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash]),
    deleteUserSessions: id => pool.query('DELETE FROM sessions WHERE user_id = $1', [id]),
    cleanup: () => pool.query('DELETE FROM sessions WHERE expires_at < now()'),
  };
}

function memoryStore() {
  const users = [], profiles = new Map(), sessions = new Map();
  let nextId = 1;
  const copy = u => (u ? { ...u } : null);
  return {
    kind: 'memory',
    init: async () => {},
    userById: async id => copy(users.find(u => u.id === id)),
    userByEmail: async email => copy(users.find(u => u.email === email)),
    userByGoogle: async sub => copy(users.find(u => u.google_sub === sub)),
    createUser: async u => {
      const row = { id: nextId++, email: u.email, email_verified: !!u.email_verified, name: u.name, password_hash: u.password_hash || null,
                    google_sub: u.google_sub || null, avatar_url: u.avatar_url || null, created_at: new Date(), last_login_at: null };
      users.push(row); return copy(row);
    },
    updateUser: async (id, f) => { const u = users.find(u => u.id === id); Object.assign(u, f); return copy(u); },
    getProfile: async id => profiles.get(id) || null,
    saveProfile: async (id, data) => { profiles.set(id, data); },
    createSession: async (hash, id, expires) => { sessions.set(hash, { id, expires }); },
    sessionUser: async hash => { const s = sessions.get(hash); return s && s.expires > new Date() ? copy(users.find(u => u.id === s.id)) : null; },
    deleteSession: async hash => { sessions.delete(hash); },
    deleteUserSessions: async id => { for (const [h, s] of sessions) if (s.id === id) sessions.delete(h); },
    cleanup: async () => { for (const [h, s] of sessions) if (s.expires < new Date()) sessions.delete(h); },
  };
}

module.exports = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : memoryStore();
