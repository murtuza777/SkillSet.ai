-- Everything the classroom product needs. Additive on purpose: it creates what is
-- missing and never drops the tables of the previous version of SkillSet.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'mentor', 'admin')),
  status TEXT NOT NULL,
  email_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  timezone TEXT,
  language TEXT,
  experience_level TEXT,
  weekly_hours INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_address TEXT,
  user_agent TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('new', 'some', 'deep')),
  teacher TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('preparing', 'ready', 'finished', 'failed')),
  title TEXT,
  plan_json TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_classes_user_created ON classes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_classes_created ON classes (created_at);

-- One row per part: the first answer is the one that counts.
CREATE TABLE IF NOT EXISTS class_answers (
  class_id TEXT NOT NULL,
  part_index INTEGER NOT NULL,
  choice INTEGER NOT NULL,
  is_correct INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (class_id, part_index),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- Hands raised (kind = 'question') and notes passed to classmates (kind = 'note').
CREATE TABLE IF NOT EXISTS class_messages (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('question', 'note')),
  part_index INTEGER NOT NULL,
  classmate TEXT,
  body TEXT NOT NULL,
  reply_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_class_messages_class ON class_messages (class_id, created_at);
