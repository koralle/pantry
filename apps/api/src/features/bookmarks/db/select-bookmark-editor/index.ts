import type { AppDb } from "@pantry/db";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { bookmarkTagsTable } from "@pantry/db/schema/bookmark-tag";
import { tagsTable } from "@pantry/db/schema/tag";
import {
  bookmarkIdSchema,
  bookmarkVersionSchema,
} from "@pantry/domain/bookmark";
import { and, eq, isNull } from "drizzle-orm";
import * as v from "valibot";

import type { UserId } from "../../../../domain/user-id";

/**
 * 編集画面に必要な projection だけを返す読み取り専用 query service。
 * 対象なし（未所有・削除済み含む）は null で返し、404 への変換は procedure の責務。
 */
export const selectBookmarkEditor = async (
  db: AppDb,
  userId: UserId,
  id: string
): Promise<{
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly note: string | null;
  readonly tagIds: number[];
  readonly version: number;
} | null> => {
  const rows = await db
    .select({
      note: bookmarkTable.note,
      tagId: tagsTable.id,
      title: bookmarkTable.title,
      url: bookmarkTable.url,
      version: bookmarkTable.version,
    })
    .from(bookmarkTable)
    .leftJoin(
      bookmarkTagsTable,
      eq(bookmarkTagsTable.bookmarkId, bookmarkTable.id)
    )
    .leftJoin(
      tagsTable,
      and(
        eq(tagsTable.id, bookmarkTagsTable.tagId),
        eq(tagsTable.userId, userId)
      )
    )
    .where(
      and(
        eq(bookmarkTable.id, id),
        eq(bookmarkTable.userId, userId),
        isNull(bookmarkTable.deletedAt)
      )
    );

  const [bookmark] = rows;
  if (bookmark === undefined) {
    return null;
  }

  return {
    id: v.parse(bookmarkIdSchema, id),
    note: bookmark.note,
    tagIds: rows.flatMap((row) => (row.tagId === null ? [] : [row.tagId])),
    title: bookmark.title,
    url: bookmark.url,
    version: v.parse(bookmarkVersionSchema, bookmark.version),
  };
};
