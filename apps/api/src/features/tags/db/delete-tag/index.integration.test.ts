import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { bookmarkTagsTable } from "@pantry/db/schema/bookmark-tag";
import { tagsTable } from "@pantry/db/schema/tag";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import {
  parseUserId,
  seedBookmark,
  seedTag,
  seedUser,
  withTestDb,
} from "../../../../test/db/migrated-db";
import { deleteTag } from "./index";

const testDb = withTestDb();

const parseTagId = (value: number) => v.parse(tagIdSchema, value);

describe(deleteTag, () => {
  test("本人のタグは紐付けごと消え、紐付くブックマークの version だけを進める", async () => {
    const db = testDb.getDb();
    await seedUser(db, "user-a");
    const tagId = await seedTag(db, { name: "reading", userId: "user-a" });
    await seedBookmark(db, { id: "bm-1", tagIds: [tagId], userId: "user-a" });
    await seedBookmark(db, { id: "bm-2", tagIds: [tagId], userId: "user-a" });
    await seedBookmark(db, { id: "bm-3", tagIds: [], userId: "user-a" });

    const output = await deleteTag(db, {
      id: parseTagId(tagId),
      userId: parseUserId("user-a"),
    });

    expect(output).toStrictEqual({ kind: "deleted" });
    await expect(db.select().from(tagsTable)).resolves.toStrictEqual([]);
    await expect(db.select().from(bookmarkTagsTable)).resolves.toStrictEqual(
      []
    );
    const bookmarks = await db
      .select({ id: bookmarkTable.id, version: bookmarkTable.version })
      .from(bookmarkTable)
      .orderBy(bookmarkTable.id);
    expect(bookmarks).toStrictEqual([
      { id: "bm-1", version: 2 },
      { id: "bm-2", version: 2 },
      { id: "bm-3", version: 1 },
    ]);
  });

  test("他人のタグは not-found で、タグと紐付けは残る", async () => {
    const db = testDb.getDb();
    await seedUser(db, "user-a");
    await seedUser(db, "user-b");
    const tagId = await seedTag(db, { name: "reading", userId: "user-a" });
    await seedBookmark(db, { id: "bm-1", tagIds: [tagId], userId: "user-a" });

    const output = await deleteTag(db, {
      id: parseTagId(tagId),
      userId: parseUserId("user-b"),
    });

    expect(output).toStrictEqual({ kind: "not-found" });
    await expect(db.select().from(tagsTable)).resolves.toHaveLength(1);
    await expect(db.select().from(bookmarkTagsTable)).resolves.toHaveLength(1);
  });

  test("存在しない id は not-found", async () => {
    const db = testDb.getDb();
    await seedUser(db, "user-a");

    const output = await deleteTag(db, {
      id: parseTagId(999),
      userId: parseUserId("user-a"),
    });

    expect(output).toStrictEqual({ kind: "not-found" });
  });
});
