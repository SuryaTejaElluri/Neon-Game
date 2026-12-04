-- Neon Rush accounts. The server runs this on every start; it only creates what is missing.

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

-- The player's saved choices (colour, bike, rider, cap, jacket, map ...) and progress.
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
