-- The game stores no names, emails or addresses.
-- Tables of earlier versions of SkillSet are left alone.

-- One row per playthrough, written by the player's browser as they go.
CREATE TABLE IF NOT EXISTS plays (
  id TEXT PRIMARY KEY,
  mission TEXT NOT NULL,
  cause TEXT NOT NULL,
  level TEXT NOT NULL,
  scene TEXT NOT NULL,
  finished INTEGER NOT NULL DEFAULT 0,
  worked INTEGER,
  shared INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  skills TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_plays_created ON plays (created_at);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('vote', 'feedback')),
  value TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Missions written by the AI. The same wish gets the same mission, so it is paid for once.
CREATE TABLE IF NOT EXISTS made_missions (
  id TEXT PRIMARY KEY,
  wish TEXT NOT NULL UNIQUE,
  skin TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- What the AI has cost, in millionths of a dollar.
CREATE TABLE IF NOT EXISTS spend (
  day TEXT PRIMARY KEY,
  micros INTEGER NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0
);

-- How often one visitor asked for something today. "who" is a one-way code that changes every day.
CREATE TABLE IF NOT EXISTS visits (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  kind TEXT NOT NULL,
  times INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who, kind)
);
