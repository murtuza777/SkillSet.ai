-- Do people want a bigger version? One row per browser, however often somebody answers.
-- "id" is a random number the browser made. There is no name and no address.
CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  want TEXT NOT NULL CHECK (want IN ('yes', 'maybe', 'no')),
  -- Dollars a month. '20' means 20 or more.
  pay TEXT CHECK (pay IN ('free', '5', '10', '20')),
  -- What it should have. No CHECK, because this list will change.
  wish TEXT,
  note TEXT CHECK (length(note) <= 300),
  -- When the question came: after a job, on leaving one, on closing the page, or when the AI had used its money.
  moment TEXT NOT NULL CHECK (moment IN ('end', 'leave', 'exit', 'empty')),
  career TEXT,
  -- How many jobs this browser had finished by then.
  jobs INTEGER NOT NULL DEFAULT 0 CHECK (jobs >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
