-- Answers of the AI to questions that many players send in exactly the same words. No question here holds a word a player typed.
CREATE TABLE IF NOT EXISTS answers (
  question TEXT NOT NULL,
  n INTEGER NOT NULL,
  value TEXT NOT NULL,
  day TEXT NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (question, n)
) WITHOUT ROWID;

-- The free database counts every written row, and an index is a row too. Nothing reads this one.
DROP INDEX IF EXISTS idx_plays_created;

-- The same table as before with one row to write in place of two. It only ever holds one day, so nothing is lost but the count of today.
DROP TABLE IF EXISTS visits;
CREATE TABLE visits (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  kind TEXT NOT NULL,
  times INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who, kind)
) WITHOUT ROWID;
