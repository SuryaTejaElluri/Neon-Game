-- Turbo Trails accounts. The server runs this on every start; it only creates what is missing.

-- One row per player account. A player can have a password, a Google login, or both.
CREATE TABLE IF NOT EXISTS users (
  id             BIGSERIAL PRIMARY KEY,
  email          TEXT        NOT NULL UNIQUE,          -- always stored lower-case
  email_verified BOOLEAN     NOT NULL DEFAULT FALSE,   -- true once Google has confirmed it
  name           TEXT        NOT NULL,                 -- shown in rooms and races
  password_hash  TEXT,                                 -- scrypt; NULL for Google-only accounts
  google_sub     TEXT        UNIQUE,                   -- Google's permanent id for this person
  avatar_url     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at  TIMESTAMPTZ
);

-- The player's saved choices (colour, bike, rider, cap, outfit, map ...) and progress.
CREATE TABLE IF NOT EXISTS profiles (
  user_id    BIGINT      PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       JSONB       NOT NULL DEFAULT '{}',
  coins      INTEGER     NOT NULL DEFAULT 0,
  xp         INTEGER     NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Signed-in browsers. Only a SHA-256 of the cookie value is stored.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT        PRIMARY KEY,
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

-- Progress counters (added later; safe to run again).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS matches INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS wins    INTEGER NOT NULL DEFAULT 0;

-- Items each player owns. Everything without a price in js/catalog.js is given at sign-in (source 'starter');
-- the Free Spin ('spin'), the Volts Shop ('shop') and admins ('admin') add rows with their own source.
CREATE TABLE IF NOT EXISTS inventory (
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        TEXT        NOT NULL,                 -- bike | rider | cap | outfit | trail | feed
  item_id     TEXT        NOT NULL,
  source      TEXT        NOT NULL DEFAULT 'starter',
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, item_id)
);

-- Each player's last matches (the server keeps only the newest 10 per player).
CREATE TABLE IF NOT EXISTS match_history (
  id        BIGSERIAL   PRIMARY KEY,
  user_id   BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  played_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  mode      TEXT        NOT NULL,                   -- quick | team-rounds | team-timer | practice
  map       TEXT,
  result    TEXT        NOT NULL,                   -- win | loss | draw
  place     INTEGER,                                -- 1 = first (free-for-all)
  players   INTEGER     NOT NULL,
  score     INTEGER     NOT NULL DEFAULT 0,         -- rounds won (or team kills in timer mode)
  kills     INTEGER     NOT NULL DEFAULT 0,
  details   JSONB       NOT NULL DEFAULT '{}'       -- bike/rider used, team, final scores
);
CREATE INDEX IF NOT EXISTS match_history_user_idx ON match_history(user_id, id DESC);

-- Admin dashboard (admin.html): banned accounts can't sign in; every admin change is logged.
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS admin_log (
  id        BIGSERIAL   PRIMARY KEY,
  admin_id  BIGINT,
  target_id BIGINT,
  action    TEXT        NOT NULL,
  details   JSONB       NOT NULL DEFAULT '{}',
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_log_target_idx ON admin_log(target_id, id DESC);

-- Player ID (5 digits, unique, shown to players) and usernames (unique, chosen in a pop-up after the first sign-in).
ALTER TABLE users ADD COLUMN IF NOT EXISTS pid INTEGER UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_set BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS users_name_lower_idx ON users (lower(name));

-- Volts (the in-game coins live in profiles.coins) and the daily free spin.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_spin TIMESTAMPTZ;

-- Daily challenges (js/daily.js): one row per player, day and counter. day = UTC days since 1970.
-- key: what was counted ('kill', 'jump' ...), 'done0' / 'done1' / 'done2' / 'bonus' = that reward was paid,
-- 'practice' = Volts earned from practice matches that day; 'vg' = videos watched for the gift of the day, 'vgot' = it was given, 'vs' = extra
-- spins had for a video. Old days are deleted by the server.
CREATE TABLE IF NOT EXISTS daily_progress (
  user_id BIGINT  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     INTEGER NOT NULL,
  key     TEXT    NOT NULL,
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, key)
);

-- Coupons (admin.html, js/gift.js): a code gives Volts and / or every item in the shop, to so many accounts at most, once each.
-- shown: the lobby announces it to everybody (never the code itself) until it is used up.
CREATE TABLE IF NOT EXISTS coupons (
  code       TEXT        PRIMARY KEY,                -- upper case, letters and digits only
  volts      INTEGER     NOT NULL DEFAULT 0,
  all_items  BOOLEAN     NOT NULL DEFAULT FALSE,
  max_uses   INTEGER     NOT NULL DEFAULT 100,
  used       INTEGER     NOT NULL DEFAULT 0,
  active     BOOLEAN     NOT NULL DEFAULT TRUE,
  shown      BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- how many of them the game talks about: "the first 100 riders", and it counts down from there. NULL: all of them. The others are a silent
-- reserve: the lobby says nothing about them, but the code goes on working for whoever comes a little late
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS said INT;
-- net: a scrambled form of the internet address (never the address itself), so that one person cannot take many with invented emails
CREATE TABLE IF NOT EXISTS coupon_uses (
  code    TEXT        NOT NULL REFERENCES coupons(code) ON DELETE CASCADE,
  user_id BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nth     INTEGER     NOT NULL,
  net     TEXT,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (code, user_id)
);
CREATE INDEX IF NOT EXISTS coupon_uses_user_idx ON coupon_uses(user_id);

-- Switches of the admin page. 'videos': who sees the gifts for watching a video ad (js/videos.js): 'off', 'me' (only admins, for trying it out) or 'on'
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
