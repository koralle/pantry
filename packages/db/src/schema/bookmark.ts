import { sql } from "drizzle-orm";
import {
  sqliteTable,
  integer,
  text,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-orm/valibot";

import { user } from "./auth-schema";

export const bookmarkTable = sqliteTable(
  "bookmarks",
  {
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
    favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
    id: text("id").primaryKey(),
    note: text(),
    title: text().notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    url: text().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // 楽観ロック。集約の内容更新で +1 する。
    version: integer({ mode: "number" }).notNull().default(1),
  },
  (t) => [
    uniqueIndex("bookmarks_user_id_url_active_idx")
      .on(t.userId, t.url)
      .where(sql`${t.deletedAt} is null`),
    index("bookmarks_user_id_created_at_idx").on(t.userId, t.createdAt),
  ]
);

export type BookmarkSelectType = typeof bookmarkTable.$inferSelect;

export const bookmarkSelectSchema = createSelectSchema(bookmarkTable);
export const bookmarkInsertSchema = createInsertSchema(bookmarkTable);
