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
// Things that left the game: whoever has one loses it, and gets back what it cost, unless it was a free starter item.
// One statement, so it can only happen once. (Jackets became outfits in December 2026.)
// The six trails and the bike Hellion left on December 25, 2026.
const GONE = [['jacket', 'oni', 350], ['jacket', 'dragon', 450], ['jacket', 'sakura', 500], ['jacket', 'volt', 0], ['jacket', 'neon', 0],
  ['trail', 'butterflies', 600], ['trail', 'toxic', 600], ['trail', 'dragon', 1200], ['trail', 'lightning', 600], ['trail', 'magma', 600], ['trail', 'thorns', 700],
  ['bike', 'hellion', 2400],
  // the first ten 3D trails: far too big for the bikes, ten new ones took their place on 2026-12-28
  ['trail', 'nitro', 900], ['trail', 'crystals', 1000], ['trail', 'wildfire', 1600], ['trail', 'tsunami', 1800], ['trail', 'warp', 1800],
  ['trail', 'skyline', 0], ['trail', 'chains', 600], ['trail', 'bonedragon', 1500], ['trail', 'storm', 1200], ['trail', 'sakura', 1200]];
const REFUND = `WITH old AS (SELECT * FROM unnest($1::text[], $2::text[], $3::int[]) AS t(kind, item_id, price)),
  gone AS (DELETE FROM inventory i USING old WHERE i.kind = old.kind AND i.item_id = old.item_id RETURNING i.user_id, i.source, old.price),
  due AS (SELECT user_id, sum(price)::int AS volts FROM gone WHERE source <> 'starter' GROUP BY user_id)
  INSERT INTO profiles (user_id, coins) SELECT user_id, volts FROM due WHERE volts > 0
  ON CONFLICT (user_id) DO UPDATE SET coins = profiles.coins + EXCLUDED.coins, updated_at = now() RETURNING user_id`;
// Player IDs: 5 digits (10000-99999), random so they don't reveal how many players there are.
const randomPid = () => 10000 + Math.floor(Math.random() * 90000);
const PICK_PID = `(SELECT n FROM (SELECT 10000 + floor(random() * 90000)::int AS n FROM generate_series(1, 40)) c
                   WHERE NOT EXISTS (SELECT 1 FROM users WHERE pid = c.n) LIMIT 1)`;
const pidClash = e => e && e.code === '23505' && /pid/.test(e.constraint || e.detail || '');
async function retryPid(fn) { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (!pidClash(e) || i >= 5) throw e; } } }

function pgStore(url) {
  const { Pool } = require('pg');
  const local = /@(localhost|127\.0\.0\.1|[\w-]+\.railway\.internal)[:/]/.test(url);
  const pool = new Pool({ connectionString: url, max: 5, ssl: local || process.env.PGSSL === '0' ? false : { rejectUnauthorized: false } });
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  return {
    kind: 'postgres',
    init: async () => {
      await pool.query(SCHEMA);
      // accounts made before player IDs existed get one now
      for (const { id } of (await pool.query('SELECT id FROM users WHERE pid IS NULL')).rows)
        await retryPid(() => pool.query(`UPDATE users SET pid = ${PICK_PID} WHERE id = $1`, [id]));
      const paid = (await pool.query(REFUND, [0, 1, 2].map(k => GONE.map(g => g[k])))).rowCount;
      if (paid) console.log(`[accounts] gave ${paid} player(s) their Volts back for items that left the game`);
    },
    userById: id => one('SELECT * FROM users WHERE id = $1', [id]),
    userByEmail: email => one('SELECT * FROM users WHERE email = $1', [email]),
    userByGoogle: sub => one('SELECT * FROM users WHERE google_sub = $1', [sub]),
    createUser: u => retryPid(() => one(`INSERT INTO users (email, email_verified, name, password_hash, google_sub, avatar_url, pid)
                          VALUES ($1, $2, $3, $4, $5, $6, ${PICK_PID}) RETURNING *`,
                         [u.email, !!u.email_verified, u.name, u.password_hash || null, u.google_sub || null, u.avatar_url || null])),
    nameTaken: async (name, exceptId) => !!(await one('SELECT 1 FROM users WHERE lower(name) = lower($1) AND id::text <> $2::text LIMIT 1', [name, String(exceptId || 0)])),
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
    cleanup: async () => {
      await pool.query('DELETE FROM sessions WHERE expires_at < now()');
      await pool.query('DELETE FROM daily_progress WHERE day < floor(extract(epoch FROM now()) / 86400) - 2');
    },
    // ---- inventory
    grantItems: (id, items, source) => items.length && pool.query(
      `INSERT INTO inventory (user_id, kind, item_id, source)
       SELECT $1, k, i, $4 FROM unnest($2::text[], $3::text[]) AS t(k, i) ON CONFLICT DO NOTHING`,
      [id, items.map(x => x.kind), items.map(x => x.id), source]),
    inventory: async id => (await pool.query('SELECT kind, item_id AS id, source, acquired_at FROM inventory WHERE user_id = $1 ORDER BY acquired_at, kind, item_id', [id])).rows,
    // ---- match history (newest 10 kept) + counters
    addMatch: async (id, m, keep) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query(`INSERT INTO match_history (user_id, mode, map, result, place, players, score, kills, details)
                       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [id, m.mode, m.map, m.result, m.place, m.players, m.score, m.kills, m.details]);
        await c.query(`DELETE FROM match_history WHERE user_id = $1 AND id NOT IN
                       (SELECT id FROM match_history WHERE user_id = $1 ORDER BY id DESC LIMIT $2)`, [id, keep]);
        await c.query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [id]);
        await c.query(`UPDATE profiles SET matches = matches + 1, wins = wins + $2, xp = xp + $3, coins = coins + $4 WHERE user_id = $1`,
                      [id, m.result === 'win' ? 1 : 0, m.xp, m.coins]);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    history: async id => (await pool.query(`SELECT id, played_at, mode, map, result, place, players, score, kills, details
                                            FROM match_history WHERE user_id = $1 ORDER BY id DESC LIMIT 10`, [id])).rows,
    stats: async id => (await one('SELECT coins, xp, matches, wins FROM profiles WHERE user_id = $1', [id])) || { coins: 0, xp: 0, matches: 0, wins: 0 },
    // ---- Volts + daily free spin
    addCoins: async (id, n) => {
      await pool.query('INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [id]);
      await pool.query('UPDATE profiles SET coins = GREATEST(0, coins + $2), updated_at = now() WHERE user_id = $1', [id, n]);
    },
    lastSpin: async id => (await one('SELECT last_spin FROM profiles WHERE user_id = $1', [id]))?.last_spin || null,
    // one atomic claim, so two clicks (or two tabs) can never get two spins
    claimSpin: async (id, cooldownMs) => {
      await pool.query('INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [id]);
      return !!(await one(`UPDATE profiles SET last_spin = now() WHERE user_id = $1
                           AND (last_spin IS NULL OR last_spin <= now() - make_interval(secs => $2)) RETURNING 1`, [id, cooldownMs / 1000]));
    },
    resetSpin: id => pool.query('UPDATE profiles SET last_spin = NULL WHERE user_id = $1', [id]),
    // ---- Volts Shop: 'ok' (paid and owned), 'owned' (already had it) or 'poor'. All or nothing, and one purchase
    // at a time per player, so two clicks (or two tabs) can't pay twice or spend the same Volts twice.
    buyItem: async (id, kind, itemId, price) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const had = (await c.query('SELECT coins FROM profiles WHERE user_id = $1 FOR UPDATE', [id])).rows[0];
        const got = await c.query(`INSERT INTO inventory (user_id, kind, item_id, source) VALUES ($1, $2, $3, 'shop') ON CONFLICT DO NOTHING`, [id, kind, itemId]);
        const result = !got.rowCount ? 'owned' : !had || had.coins < price ? 'poor' : 'ok';
        if (result === 'ok') await c.query('UPDATE profiles SET coins = coins - $2, updated_at = now() WHERE user_id = $1', [id, price]);
        await c.query(result === 'ok' ? 'COMMIT' : 'ROLLBACK');
        return result;
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    // ---- daily challenges: counters per player and day -> { key: n }
    dayRows: async (id, day) => Object.fromEntries((await pool.query('SELECT key, n FROM daily_progress WHERE user_id = $1 AND day = $2', [id, day])).rows.map(r => [r.key, r.n])),
    // adds to them and returns their new values
    dayAdd: async (id, day, add) => Object.fromEntries((await pool.query(
      `INSERT INTO daily_progress AS d (user_id, day, key, n) SELECT $1, $2, k, v FROM unnest($3::text[], $4::int[]) AS t(k, v)
       ON CONFLICT (user_id, day, key) DO UPDATE SET n = d.n + EXCLUDED.n RETURNING key, n`, [id, day, Object.keys(add), Object.values(add)])).rows.map(r => [r.key, r.n])),
    // pays a reward once: the mark and the Volts are one statement. false = it was paid before
    dayPay: async (id, day, key, volts) => !!(await one(
      `WITH mark AS (INSERT INTO daily_progress (user_id, day, key, n) VALUES ($1, $2, $3, 1) ON CONFLICT DO NOTHING RETURNING user_id)
       INSERT INTO profiles (user_id, coins) SELECT user_id, $4::int FROM mark
       ON CONFLICT (user_id) DO UPDATE SET coins = profiles.coins + EXCLUDED.coins, updated_at = now() RETURNING 1`, [id, day, key, volts])),
    // ---- admin dashboard
    listUsers: async (q, limit, offset) => {
      const like = '%' + q.replace(/[\\%_]/g, m => '\\' + m) + '%';      // search text is literal (no wildcards)
      const where = q ? "WHERE u.email ILIKE $1 OR u.name ILIKE $1 OR u.id::text = $4 OR u.pid::text = ltrim($4, '#')" : 'WHERE $1::text IS NOT NULL AND $4::text IS NOT NULL';
      const rows = (await pool.query(`SELECT u.id, u.pid, u.email, u.name, u.email_verified, u.google_sub IS NOT NULL AS google, u.avatar_url,
          u.created_at, u.last_login_at, u.banned_at, COALESCE(p.coins, 0) AS coins, COALESCE(p.xp, 0) AS xp,
          COALESCE(p.matches, 0) AS matches, COALESCE(p.wins, 0) AS wins,
          (SELECT count(*) FROM inventory i WHERE i.user_id = u.id)::int AS items, count(*) OVER ()::int AS total
        FROM users u LEFT JOIN profiles p ON p.user_id = u.id ${where} ORDER BY u.id DESC LIMIT $2 OFFSET $3`, [like, limit, offset, q])).rows;
      return { users: rows.map(({ total, ...r }) => r), total: rows.length ? rows[0].total : 0 };
    },
    overview: async () => one(`SELECT (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM users WHERE created_at > now() - interval '1 day')::int AS new_today,
        (SELECT count(*) FROM users WHERE last_login_at > now() - interval '1 day')::int AS active_today,
        (SELECT count(*) FROM users WHERE banned_at IS NOT NULL)::int AS banned,
        (SELECT count(*) FROM match_history WHERE played_at > now() - interval '1 day')::int AS matches_today`),
    setStats: (id, s) => pool.query(`INSERT INTO profiles (user_id, coins, xp, matches, wins) VALUES ($1, $2, $3, $4, $5)
                                     ON CONFLICT (user_id) DO UPDATE SET coins = $2, xp = $3, matches = $4, wins = $5, updated_at = now()`,
                                    [id, s.coins, s.xp, s.matches, s.wins]),
    revokeItems: (id, items) => items.length && pool.query(
      `DELETE FROM inventory WHERE user_id = $1 AND (kind, item_id) IN (SELECT * FROM unnest($2::text[], $3::text[]))`,
      [id, items.map(x => x.kind), items.map(x => x.id)]),
    clearHistory: id => pool.query('DELETE FROM match_history WHERE user_id = $1', [id]),
    deleteUser: id => pool.query('DELETE FROM users WHERE id = $1', [id]),
    sessionCount: async id => (await one('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1 AND expires_at > now()', [id])).n,
    logAdmin: (adminId, targetId, action, details) => pool.query('INSERT INTO admin_log (admin_id, target_id, action, details) VALUES ($1, $2, $3, $4)',
                                                                 [adminId, targetId, action, details || {}]),
    adminLog: async (targetId, limit) => (await pool.query(`SELECT l.id, l.at, l.action, l.details, l.target_id, a.email AS admin_email, t.email AS target_email
        FROM admin_log l LEFT JOIN users a ON a.id = l.admin_id LEFT JOIN users t ON t.id = l.target_id
        WHERE $1::bigint IS NULL OR l.target_id = $1 ORDER BY l.id DESC LIMIT $2`, [targetId, limit])).rows,
  };
}

function memoryStore() {
  const users = [], profiles = new Map(), sessions = new Map(), inv = new Map(), hist = new Map(), stats = new Map(), spins = new Map(), days = new Map(), log = [];
  let nextId = 1, nextMatch = 1;
  const copy = u => (u ? { ...u } : null);
  const dayOf = (id, day) => { const m = days.get(id) || new Map(); days.set(id, m); const d = m.get(day) || {}; m.set(day, d); return d; };
  return {
    kind: 'memory',
    init: async () => {},
    userById: async id => copy(users.find(u => u.id === id)),
    userByEmail: async email => copy(users.find(u => u.email === email)),
    userByGoogle: async sub => copy(users.find(u => u.google_sub === sub)),
    createUser: async u => {
      let pid; do pid = randomPid(); while (users.some(x => x.pid === pid));
      const row = { id: nextId++, pid, username_set: false, email: u.email, email_verified: !!u.email_verified, name: u.name, password_hash: u.password_hash || null,
                    google_sub: u.google_sub || null, avatar_url: u.avatar_url || null, created_at: new Date(), last_login_at: null };
      users.push(row); return copy(row);
    },
    nameTaken: async (name, exceptId) => users.some(u => u.name.toLowerCase() === String(name).toLowerCase() && String(u.id) !== String(exceptId || 0)),
    updateUser: async (id, f) => { const u = users.find(u => u.id === id); Object.assign(u, f); return copy(u); },
    getProfile: async id => profiles.get(id) || null,
    saveProfile: async (id, data) => { profiles.set(id, data); },
    createSession: async (hash, id, expires) => { sessions.set(hash, { id, expires }); },
    sessionUser: async hash => { const s = sessions.get(hash); return s && s.expires > new Date() ? copy(users.find(u => u.id === s.id)) : null; },
    deleteSession: async hash => { sessions.delete(hash); },
    deleteUserSessions: async id => { for (const [h, s] of sessions) if (s.id === id) sessions.delete(h); },
    cleanup: async () => {
      for (const [h, s] of sessions) if (s.expires < new Date()) sessions.delete(h);
      for (const m of days.values()) for (const d of m.keys()) if (d < Math.floor(Date.now() / 864e5) - 2) m.delete(d);
    },
    grantItems: async (id, items, source) => {
      const list = inv.get(id) || []; inv.set(id, list);
      for (const x of items) if (!list.some(y => y.kind === x.kind && y.id === x.id)) list.push({ kind: x.kind, id: x.id, source, acquired_at: new Date() });
    },
    inventory: async id => (inv.get(id) || []).map(x => ({ ...x })),
    addMatch: async (id, m, keep) => {
      const list = hist.get(id) || []; hist.set(id, list);
      const { xp, coins, ...row } = m;
      list.unshift({ id: nextMatch++, played_at: new Date(), ...row }); list.length = Math.min(list.length, keep);
      const s = stats.get(id) || { coins: 0, xp: 0, matches: 0, wins: 0 }; stats.set(id, s);
      s.matches++; s.wins += m.result === 'win' ? 1 : 0; s.xp += xp; s.coins += coins;
    },
    history: async id => (hist.get(id) || []).map(x => ({ ...x })),
    stats: async id => ({ ...(stats.get(id) || { coins: 0, xp: 0, matches: 0, wins: 0 }) }),
    // ---- Volts + daily free spin
    addCoins: async (id, n) => { const s = stats.get(id) || { coins: 0, xp: 0, matches: 0, wins: 0 }; stats.set(id, s); s.coins = Math.max(0, s.coins + n); },
    lastSpin: async id => spins.get(id) || null,
    claimSpin: async (id, cooldownMs) => { const t = spins.get(id); if (t && Date.now() - t < cooldownMs) return false; spins.set(id, new Date()); return true; },
    resetSpin: async id => { spins.delete(id); },
    // ---- Volts Shop + daily challenges (nothing is awaited inside, so each of these happens in one go)
    buyItem: async (id, kind, itemId, price) => {
      const list = inv.get(id) || [], s = stats.get(id); inv.set(id, list);
      if (list.some(x => x.kind === kind && x.id === itemId)) return 'owned';
      if (!s || s.coins < price) return 'poor';
      s.coins -= price; list.push({ kind, id: itemId, source: 'shop', acquired_at: new Date() });
      return 'ok';
    },
    dayRows: async (id, day) => ({ ...dayOf(id, day) }),
    dayAdd: async (id, day, add) => { const d = dayOf(id, day), out = {}; for (const k in add) out[k] = d[k] = (d[k] || 0) + add[k]; return out; },
    dayPay: async (id, day, key, volts) => {
      const d = dayOf(id, day); if (d[key]) return false;
      const s = stats.get(id) || { coins: 0, xp: 0, matches: 0, wins: 0 }; stats.set(id, s);
      d[key] = 1; s.coins += volts; return true;
    },
    // ---- admin dashboard
    listUsers: async (q, limit, offset) => {
      const ql = q.toLowerCase();
      const all = users.filter(u => !q || u.email.includes(ql) || u.name.toLowerCase().includes(ql) || String(u.id) === q || String(u.pid) === q.replace(/^#/, '')).slice().reverse();
      return { total: all.length, users: all.slice(offset, offset + limit).map(u => {
        const s = stats.get(u.id) || { coins: 0, xp: 0, matches: 0, wins: 0 };
        return { id: u.id, pid: u.pid, email: u.email, name: u.name, email_verified: u.email_verified, google: !!u.google_sub, avatar_url: u.avatar_url,
                 created_at: u.created_at, last_login_at: u.last_login_at, banned_at: u.banned_at || null, ...s, items: (inv.get(u.id) || []).length };
      }) };
    },
    overview: async () => {
      const day = Date.now() - 864e5;
      let matches = 0; for (const l of hist.values()) matches += l.filter(m => m.played_at > day).length;
      return { users: users.length, new_today: users.filter(u => u.created_at > day).length, active_today: users.filter(u => u.last_login_at > day).length,
               banned: users.filter(u => u.banned_at).length, matches_today: matches };
    },
    setStats: async (id, s) => { stats.set(id, { coins: s.coins, xp: s.xp, matches: s.matches, wins: s.wins }); },
    revokeItems: async (id, items) => { inv.set(id, (inv.get(id) || []).filter(x => !items.some(y => y.kind === x.kind && y.id === x.id))); },
    clearHistory: async id => { hist.delete(id); },
    deleteUser: async id => { const i = users.findIndex(u => u.id === id); if (i >= 0) users.splice(i, 1);
      for (const m of [profiles, inv, hist, stats, spins, days]) m.delete(id); for (const [h, s] of sessions) if (s.id === id) sessions.delete(h); },
    sessionCount: async id => { let n = 0; for (const s of sessions.values()) if (s.id === id && s.expires > new Date()) n++; return n; },
    logAdmin: async (adminId, targetId, action, details) => { log.unshift({ id: log.length + 1, at: new Date(), admin_id: adminId, target_id: targetId, action, details: details || {} }); },
    adminLog: async (targetId, limit) => log.filter(l => targetId == null || l.target_id === targetId).slice(0, limit).map(l => ({
      ...l, admin_email: (users.find(u => u.id === l.admin_id) || {}).email, target_email: (users.find(u => u.id === l.target_id) || {}).email })),
  };
}

module.exports = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : memoryStore();
