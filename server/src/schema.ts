import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  plan: text("plan", { enum: ["free", "plus", "pro"] }).notNull().default("free"),
  // Required for new registrations (verified by an emailed code). Nullable
  // only so accounts created before email registration keep working; they
  // can link and verify an email from inside the account.
  email: text("email").unique(),
  emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
  points: integer("points").notNull().default(0),
  inviteCode: text("invite_code").unique(),
  invitedBy: integer("invited_by"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// One-time password-recovery codes. Only the SHA-256 hash of the code is
// stored; the code itself is shown once to the account owner (or delivered
// by the site owner for a locked-out account) and never written in code.
export const recoveryCodes = sqliteTable("recovery_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  codeHash: text("code_hash").notNull().unique(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// A registration waiting for its emailed verification code. The account is
// only created once the code is entered correctly.
export const pendingRegistrations = sqliteTable("pending_registrations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  inviteCode: text("invite_code").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Short-lived 6-digit codes emailed for registration, email linking, and
// password reset. Only the SHA-256 hash is stored.
export const emailCodes = sqliteTable("email_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  purpose: text("purpose", { enum: ["register", "link", "reset"] }).notNull(),
  email: text("email").notNull(),
  userId: integer("user_id"),
  pendingId: integer("pending_id"),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  lastSentAt: integer("last_sent_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const books = sqliteTable("books", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  idea: text("idea").notNull(),
  genre: text("genre").notNull().default(""),
  audience: text("audience").notNull().default(""),
  setting: text("setting").notNull().default(""),
  lengthTier: text("length_tier", { enum: ["short", "medium", "full"] }).notNull(),
  targetWords: integer("target_words").notNull(),
  minWords: integer("min_words").notNull(),
  maxWords: integer("max_words").notNull(),
  buildMode: text("build_mode", { enum: ["full", "chapters"] }).notNull(),
  language: text("language", { enum: ["ar", "en"] }).notNull().default("ar"),
  showFaces: integer("show_faces").notNull().default(0),
  charactersJson: text("characters_json").notNull().default("[]"),
  outlineJson: text("outline_json").notNull().default("[]"),
  artStyle: text("art_style").notNull().default(""),
  coverBlobKey: text("cover_blob_key"),
  coverImagePrompt: text("cover_image_prompt").notNull().default(""),
  status: text("status", { enum: ["writing", "complete"] }).notNull().default("writing"),
  wordCount: integer("word_count").notNull().default(0),
  plannedChapters: integer("planned_chapters").notNull().default(0),
  published: integer("published").notNull().default(0),
  publishedAt: integer("published_at", { mode: "timestamp_ms" }),
  boostUntil: integer("boost_until", { mode: "timestamp_ms" }),
  isGroup: integer("is_group").notNull().default(0),
  isManual: integer("is_manual").notNull().default(0),
  groupCode: text("group_code").unique(),
  views: integer("views").notNull().default(0),
  reads: integer("reads").notNull().default(0),
  createdDay: text("created_day").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const chapters = sqliteTable("chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id").notNull(),
  idx: integer("idx").notNull(),
  title: text("title").notNull(),
  synopsis: text("synopsis").notNull().default(""),
  place: text("place").notNull().default(""),
  content: text("content").notNull().default(""),
  wordCount: integer("word_count").notNull().default(0),
  imageBlobKey: text("image_blob_key"),
  imagePrompt: text("image_prompt").notNull().default(""),
  authorId: integer("author_id").notNull().default(0),
  authorName: text("author_name").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// One counted view/read per reader per book (per chapter for reads) per day.
export const bookViews = sqliteTable(
  "book_views",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bookId: integer("book_id").notNull(),
    viewerId: integer("viewer_id").notNull(),
    chapterId: integer("chapter_id").notNull().default(0),
    kind: text("kind", { enum: ["view", "read"] }).notNull(),
    day: text("day").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("idx_book_views_once").on(t.bookId, t.viewerId, t.chapterId, t.kind, t.day)],
);

export const downloads = sqliteTable(
  "downloads",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    bookId: integer("book_id").notNull(),
    day: text("day").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("idx_downloads_once").on(t.userId, t.bookId, t.day)],
);

export const pointEvents = sqliteTable("point_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bookId: integer("book_id").notNull().default(0),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Group books: 2-8 members writing one book together.
export const bookMembers = sqliteTable(
  "book_members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bookId: integer("book_id").notNull(),
    userId: integer("user_id").notNull(),
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("idx_book_members_once").on(t.bookId, t.userId)],
);

export const bookMessages = sqliteTable("book_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id").notNull(),
  userId: integer("user_id").notNull(),
  authorName: text("author_name").notNull().default(""),
  body: text("body").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
