ALTER TABLE users ADD COLUMN points INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN published INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN published_at INTEGER;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN boost_until INTEGER;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN views INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN reads INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
UPDATE users SET plan = 'plus' WHERE plan = 'premium';
--> statement-breakpoint
--> statement-breakpoint
CREATE TABLE book_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  viewer_id INTEGER NOT NULL,
  chapter_id INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_book_views_once ON book_views (book_id, viewer_id, chapter_id, kind, day);
--> statement-breakpoint
CREATE TABLE downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_downloads_once ON downloads (user_id, book_id, day);
--> statement-breakpoint
CREATE TABLE point_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL DEFAULT 0,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX idx_books_published ON books (published, published_at);
