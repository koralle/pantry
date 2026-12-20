import { createClient } from "@libsql/client";
import {
  bookmarkIdSchema,
  bookmarkNoteValueSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
  bookmarkVersionSchema,
} from "@pantry/api-contract/schemas/bookmark-values";
import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import type { AppDb } from "@pantry/db";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { bookmarkTagsTable } from "@pantry/db/schema/bookmark-tag";
import { tagsTable } from "@pantry/db/schema/tag";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import * as v from "valibot";
import { describe, expect, inject, test } from "vite-plus/test";

import {
  attachTag,
  parseUserId,
  seedBookmark,
  seedTag,
  seedUser,
  withTestDb,
} from "../../../../test/db/migrated-db";
import type { UpdateBookmarkInput } from "../../application/update-bookmark";
import { updateBookmark } from "./index";

const testDb = withTestDb();

const actorId = "user-a";
const otherUserId = "user-b";
const targetId = "019fae92-3bb0-78cd-b488-65ce0e26a939";
const otherBookmarkId = "019fae92-3bb0-78cd-b488-65ce0e26a93a";

function createInput(
  overrides: Partial<{
    userId: string;
    bookmarkId: string;
    expectedVersion: number;
    url: string;
    title: string;
    note: string | null;
    tagIds: number[];
  }> = {}
): UpdateBookmarkInput {
  return {
    bookmarkId: v.parse(bookmarkIdSchema, overrides.bookmarkId ?? targetId),
    expectedVersion: v.parse(
      bookmarkVersionSchema,
      overrides.expectedVersion ?? 1
    ),
    note: v.parse(bookmarkNoteValueSchema, overrides.note ?? null),
    tagIds: (overrides.tagIds ?? []).map((value) =>
      v.parse(tagIdSchema, value)
    ),
    title: v.parse(bookmarkTitleSchema, overrides.title ?? "Updated Title"),
    url: v.parse(
      bookmarkUrlSchema,
      overrides.url ?? "https://example.com/updated"
    ),
    userId: parseUserId(overrides.userId ?? actorId),
  };
}

async function seedBase(): Promise<AppDb> {
  const db = testDb.getDb();
  await seedUser(db, actorId);
  await seedUser(db, otherUserId);
  await seedBookmark(db, {
    id: targetId,
    url: "https://example.com/old",
    userId: actorId,
  });
  return db;
}

describe(updateBookmark, () => {
  test("URL と title / note を更新し、bookmark-tag を全置換して tag の lastUsedAt を更新する", async () => {
    const db = await seedBase();
    const oldTag = await seedTag(db, { name: "old", userId: actorId });
    const newTag = await seedTag(db, { name: "new", userId: actorId });
    await attachTag(db, targetId, oldTag);

    const result = await updateBookmark(db, createInput({ tagIds: [newTag] }));

    expect(result).toStrictEqual({
      id: v.parse(bookmarkIdSchema, targetId),
      kind: "updated",
      version: v.parse(bookmarkVersionSchema, 2),
    });

    const [row] = await db
      .select({
        note: bookmarkTable.note,
        title: bookmarkTable.title,
        url: bookmarkTable.url,
        version: bookmarkTable.version,
      })
      .from(bookmarkTable)
      .where(eq(bookmarkTable.id, targetId));
    expect(row).toStrictEqual({
      note: null,
      title: "Updated Title",
      url: "https://example.com/updated",
      version: 2,
    });

    const relations = await db
      .select({ tagId: bookmarkTagsTable.tagId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, targetId));
    expect(relations).toStrictEqual([{ tagId: newTag }]);

    const [tagRow] = await db
      .select({ lastUsedAt: tagsTable.lastUsedAt })
      .from(tagsTable)
      .where(eq(tagsTable.id, newTag));
    expect(tagRow?.lastUsedAt).not.toBeNull();

    const [untouchedTag] = await db
      .select({ lastUsedAt: tagsTable.lastUsedAt })
      .from(tagsTable)
      .where(eq(tagsTable.id, oldTag));
    expect(untouchedTag?.lastUsedAt).toBeNull();
  });

  test("同一ユーザーの別 bookmark が同じ URL を持つとき duplicate-url で何も書き換えない", async () => {
    const db = await seedBase();
    await seedBookmark(db, {
      id: otherBookmarkId,
      url: "https://example.com/updated",
      userId: actorId,
    });
    const tag = await seedTag(db, { name: "work", userId: actorId });
    await attachTag(db, targetId, tag);

    const result = await updateBookmark(db, createInput({ tagIds: [tag] }));

    expect(result).toStrictEqual({ kind: "duplicate-url" });

    const [row] = await db
      .select({ url: bookmarkTable.url })
      .from(bookmarkTable)
      .where(eq(bookmarkTable.id, targetId));
    expect(row?.url).toBe("https://example.com/old");

    const relations = await db
      .select({ tagId: bookmarkTagsTable.tagId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, targetId));
    expect(relations).toStrictEqual([{ tagId: tag }]);
  });

  test("削除済み bookmark と同じ URL へ更新できる", async () => {
    const db = await seedBase();
    const url = "https://example.com/reused";
    await seedBookmark(db, {
      deletedAt: new Date(),
      id: otherBookmarkId,
      url,
      userId: actorId,
    });

    const result = await updateBookmark(db, createInput({ url }));

    expect(result.kind).toBe("updated");
  });

  test("expectedVersion なしでも現在 version を補って更新できる", async () => {
    const db = await seedBase();

    const result = await updateBookmark(db, {
      ...createInput({ title: "legacy" }),
      expectedVersion: undefined,
      legacy: true,
    });

    expect(result).toStrictEqual({
      id: v.parse(bookmarkIdSchema, targetId),
      kind: "updated",
      version: v.parse(bookmarkVersionSchema, 2),
    });
  });

  test("古い expectedVersion は version-conflict で変更しない", async () => {
    const db = await seedBase();

    const result = await updateBookmark(
      db,
      createInput({ expectedVersion: 2, title: "stale" })
    );

    expect(result).toStrictEqual({ kind: "version-conflict" });
    const [row] = await db
      .select({
        title: bookmarkTable.title,
        version: bookmarkTable.version,
      })
      .from(bookmarkTable)
      .where(eq(bookmarkTable.id, targetId));
    expect(row).toStrictEqual({ title: targetId, version: 1 });
  });

  test("重複した tagIds は duplicate-tag で変更しない", async () => {
    const db = await seedBase();
    const ownTag = await seedTag(db, { name: "own", userId: actorId });
    await attachTag(db, targetId, ownTag);

    const result = await updateBookmark(
      db,
      createInput({ tagIds: [ownTag, ownTag] })
    );

    expect(result).toStrictEqual({ kind: "duplicate-tag" });
    const relations = await db
      .select({ tagId: bookmarkTagsTable.tagId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, targetId));
    expect(relations).toStrictEqual([{ tagId: ownTag }]);
  });

  test("対象自身が同じ URL を保つ更新は updated になる", async () => {
    const db = await seedBase();

    const result = await updateBookmark(
      db,
      createInput({ title: "Same Url", url: "https://example.com/old" })
    );

    expect(result.kind).toBe("updated");
  });

  test("同じ expectedVersion の同時更新は片方だけ成功する", async () => {
    const db = await seedBase();
    const otherClient = createClient({ url: inject("libsqlUrl") });
    try {
      const otherDb = drizzle({ client: otherClient });
      const results = await Promise.all([
        updateBookmark(db, createInput({ title: "A" })),
        updateBookmark(otherDb, createInput({ title: "B" })),
      ]);

      expect(results.map((result) => result.kind).toSorted()).toStrictEqual([
        "updated",
        "version-conflict",
      ]);
      const [row] = await db
        .select({
          title: bookmarkTable.title,
          version: bookmarkTable.version,
        })
        .from(bookmarkTable)
        .where(eq(bookmarkTable.id, targetId));
      expect(row?.version).toBe(2);
      expect(row?.title).toBe(results[0].kind === "updated" ? "A" : "B");
    } finally {
      otherClient.close();
    }
  });

  test("存在しない bookmark は bookmark-not-found を返す", async () => {
    const db = await seedBase();

    const result = await updateBookmark(
      db,
      createInput({ bookmarkId: "019fae92-3bb0-78cd-b488-65ce0e26a93b" })
    );

    expect(result).toStrictEqual({ kind: "bookmark-not-found" });
  });

  test("削除済み bookmark は bookmark-not-found を返す", async () => {
    const db = await seedBase();
    await seedBookmark(db, {
      deletedAt: new Date(),
      id: otherBookmarkId,
      url: "https://example.com/deleted",
      userId: actorId,
    });

    const result = await updateBookmark(
      db,
      createInput({ bookmarkId: otherBookmarkId })
    );

    expect(result).toStrictEqual({ kind: "bookmark-not-found" });
  });

  test("別 user の bookmark は bookmark-not-found を返す", async () => {
    const db = await seedBase();
    await seedBookmark(db, {
      id: otherBookmarkId,
      url: "https://example.com/theirs",
      userId: otherUserId,
    });

    const result = await updateBookmark(
      db,
      createInput({ bookmarkId: otherBookmarkId })
    );

    expect(result).toStrictEqual({ kind: "bookmark-not-found" });
  });

  test("別 user の tag への付け替えは invalid-tag で部分書き込みを残さない", async () => {
    const db = await seedBase();
    const foreignTag = await seedTag(db, {
      name: "foreign",
      userId: otherUserId,
    });
    const ownTag = await seedTag(db, { name: "own", userId: actorId });
    await attachTag(db, targetId, ownTag);

    const result = await updateBookmark(
      db,
      createInput({ tagIds: [foreignTag] })
    );

    expect(result).toStrictEqual({ kind: "invalid-tag" });

    const relations = await db
      .select({ tagId: bookmarkTagsTable.tagId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, targetId));
    expect(relations).toStrictEqual([{ tagId: ownTag }]);

    const [tagRow] = await db
      .select({ lastUsedAt: tagsTable.lastUsedAt })
      .from(tagsTable)
      .where(eq(tagsTable.id, foreignTag));
    expect(tagRow?.lastUsedAt).toBeNull();
  });

  test("存在しない tag は invalid-tag を返す", async () => {
    const db = await seedBase();

    const result = await updateBookmark(db, createInput({ tagIds: [9999] }));

    expect(result).toStrictEqual({ kind: "invalid-tag" });
  });

  test("未知の障害では rollback され部分書き込みが残らない", async () => {
    const db = await seedBase();
    await db.run(`
      CREATE TRIGGER fail_bookmark_update BEFORE UPDATE ON bookmarks
      WHEN NEW.title = 'boom'
      BEGIN
        SELECT RAISE(ABORT, 'boom');
      END
    `);
    const tag = await seedTag(db, { name: "keep", userId: actorId });
    await attachTag(db, targetId, tag);

    await expect(
      updateBookmark(db, createInput({ tagIds: [], title: "boom" }))
    ).rejects.toMatchObject({
      cause: { message: expect.stringContaining("boom") },
    });

    const [row] = await db
      .select({ url: bookmarkTable.url })
      .from(bookmarkTable)
      .where(eq(bookmarkTable.id, targetId));
    expect(row?.url).toBe("https://example.com/old");

    const relations = await db
      .select({ tagId: bookmarkTagsTable.tagId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, targetId));
    expect(relations).toStrictEqual([{ tagId: tag }]);
  });
});
