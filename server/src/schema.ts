// Drizzle schema for this space: user-created story books and their chapters.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const books = sqliteTable("books", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  idea: text("idea").notNull(),
  genre: text("genre").notNull(),
  audience: text("audience").notNull(),
  summary: text("summary").notNull(),
  heroName: text("hero_name"),
  setting: text("setting"),
  charactersJson: text("characters_json").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const chapters = sqliteTable("chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id").notNull(),
  position: integer("position").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
});
