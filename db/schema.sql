-- Schéma SQLite pour StudyMate
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'tutor')),
  level TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#4F46E5',
  pack_credits INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tutors (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  studies_level TEXT NOT NULL,
  hourly_rate REAL NOT NULL CHECK (hourly_rate >= 15),
  verified INTEGER NOT NULL DEFAULT 1,
  available_now INTEGER NOT NULL DEFAULT 0,
  response_minutes INTEGER NOT NULL DEFAULT 5,
  bio TEXT NOT NULL,
  levels_covered TEXT NOT NULL DEFAULT 'L1,L2,L3',
  modes TEXT NOT NULL DEFAULT 'online,in_person'
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL UNIQUE,
  complementary_subject_name TEXT
);

CREATE TABLE IF NOT EXISTS tutor_subjects (
  tutor_id TEXT NOT NULL REFERENCES tutors(user_id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (tutor_id, subject_id)
);

CREATE TABLE IF NOT EXISTS availabilities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tutor_id TEXT NOT NULL REFERENCES tutors(user_id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Dimanche, 1 = Lundi ... 6 = Samedi
  start_time TEXT NOT NULL, -- format HH:MM
  end_time TEXT NOT NULL    -- format HH:MM
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id),
  tutor_id TEXT NOT NULL REFERENCES users(id),
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  mode TEXT NOT NULL CHECK (mode IN ('online', 'in_person')),
  duration_min INTEGER NOT NULL CHECK (duration_min IN (30, 45, 60)),
  price REAL NOT NULL,
  commission REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'in_progress', 'completed', 'refused', 'cancelled')),
  room_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  meeting_place TEXT NOT NULL DEFAULT '',
  student_joined INTEGER NOT NULL DEFAULT 0,
  tutor_joined INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id),
  tutor_id TEXT NOT NULL REFERENCES users(id),
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  author_role TEXT NOT NULL DEFAULT 'student' CHECK (author_role IN ('student', 'tutor')),
  clarity INTEGER NOT NULL CHECK (clarity BETWEEN 1 AND 5),
  pedagogy INTEGER NOT NULL CHECK (pedagogy BETWEEN 1 AND 5),
  punctuality INTEGER NOT NULL CHECK (punctuality BETWEEN 1 AND 5),
  usefulness INTEGER NOT NULL CHECK (usefulness BETWEEN 1 AND 5),
  overall REAL NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]', -- JSON array
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, author_role)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  commission REAL NOT NULL,
  tutor_amount REAL NOT NULL,
  online_fee_estimate REAL NOT NULL DEFAULT 0,
  discount_type TEXT NOT NULL DEFAULT 'none', -- none | referral | pack_5_plus_1
  status TEXT NOT NULL CHECK (status IN ('paid', 'refunded', 'free_credit')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_student ON sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_sessions_tutor ON sessions(tutor_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_reviews_tutor_subject ON reviews(tutor_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_reviews_subject ON reviews(subject_id);
