DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  idea TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT '',
  setting TEXT NOT NULL DEFAULT '',
  length_tier TEXT NOT NULL,
  target_words INTEGER NOT NULL,
  min_words INTEGER NOT NULL,
  max_words INTEGER NOT NULL,
  build_mode TEXT NOT NULL,
  show_faces INTEGER NOT NULL DEFAULT 0,
  characters_json TEXT NOT NULL DEFAULT '[]',
  outline_json TEXT NOT NULL DEFAULT '[]',
  art_style TEXT NOT NULL DEFAULT '',
  cover_blob_key TEXT,
  cover_image_prompt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'writing',
  word_count INTEGER NOT NULL DEFAULT 0,
  planned_chapters INTEGER NOT NULL DEFAULT 0,
  created_day TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  idx INTEGER NOT NULL,
  title TEXT NOT NULL,
  synopsis TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  image_blob_key TEXT,
  image_prompt TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX idx_sessions_token ON sessions (token_hash);
--> statement-breakpoint
CREATE INDEX idx_books_user ON books (user_id, id);
--> statement-breakpoint
CREATE INDEX idx_chapters_book ON chapters (book_id, idx);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_chapters_book_idx ON chapters (book_id, idx);
