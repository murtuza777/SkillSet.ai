-- Whole problems written by an AI and proven by the machine. Every player gets ones they have not seen.
CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  field TEXT NOT NULL,
  size TEXT NOT NULL,
  -- The kind of mistake, so nobody gets the same kind twice in a row.
  trap TEXT NOT NULL,
  -- 'ahead': made and read before. 'live': made while somebody was in town. It waits until a browser has proven it.
  made TEXT NOT NULL CHECK (made IN ('ahead', 'live')),
  proven INTEGER NOT NULL DEFAULT 0,
  -- For one player only, because it came from their own words.
  own INTEGER NOT NULL DEFAULT 0,
  skin TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cases_kind ON cases (field, size, proven, own);
