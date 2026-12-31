-- Who plays. One row per browser, written once at the start, when the player fills in the card on the door.
-- Nobody under 13 gets a row, and nobody under 16 gets an email in it.
CREATE TABLE IF NOT EXISTS players (
  -- A random number the browser made. Whoever knows it can delete the row.
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 24),
  -- Optional. Only for news about the bigger version.
  email TEXT CHECK (length(email) <= 254),
  age TEXT NOT NULL CHECK (age IN ('13-15', '16-24', '25-34', '35-44', '45+')),
  -- No CHECK, because this list will change.
  work TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (email IS NULL OR age <> '13-15')
);
-- Which player it was. Empty for games from before this, and for everybody who has no row.
ALTER TABLE plays ADD COLUMN player TEXT;
ALTER TABLE votes ADD COLUMN player TEXT;
CREATE INDEX IF NOT EXISTS idx_plays_player ON plays (player);
CREATE INDEX IF NOT EXISTS idx_votes_player ON votes (player);
