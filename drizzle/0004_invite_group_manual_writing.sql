ALTER TABLE users ADD COLUMN invite_code TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN invited_by INTEGER;
--> statement-breakpoint
UPDATE users SET invite_code = upper(substr(hex(randomblob(6)), 1, 8)) WHERE invite_code IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX idx_users_invite_code ON users (invite_code);
--> statement-breakpoint
ALTER TABLE books ADD COLUMN is_group INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN is_manual INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE books ADD COLUMN group_code TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX idx_books_group_code ON books (group_code);
--> statement-breakpoint
ALTER TABLE chapters ADD COLUMN author_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE chapters ADD COLUMN author_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE book_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_book_members_once ON book_members (book_id, user_id);
--> statement-breakpoint
CREATE TABLE book_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX idx_book_messages_book ON book_messages (book_id, id);
