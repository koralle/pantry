import type { AppDb } from "@pantry/db";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { and, eq, isNull, sql } from "drizzle-orm";

import type {
  SoftDeleteBookmarkInput,
  SoftDeleteBookmarkOutput,
} from "../../application/delete-bookmark";

/**
 * 事前 SELECT は行わない。actor と未削除条件を UPDATE の WHERE に載せ、
 * returning の有無だけで deleted / not-found を決める。
 * 削除済み行は updatedAt も version も動かさない。
 */
export const softDeleteBookmark = async (
  db: AppDb,
  input: SoftDeleteBookmarkInput
): Promise<SoftDeleteBookmarkOutput> => {
  const now = new Date();
  const updated = await db
    .update(bookmarkTable)
    .set({
      deletedAt: now,
      updatedAt: now,
      version: sql`${bookmarkTable.version} + 1`,
    })
    .where(
      and(
        eq(bookmarkTable.id, input.id),
        eq(bookmarkTable.userId, input.userId),
        isNull(bookmarkTable.deletedAt)
      )
    )
    .returning({ id: bookmarkTable.id });
  const [row] = updated;

  if (row === undefined) {
    return { kind: "bookmark-not-found" };
  }

  return { id: row.id, kind: "deleted" };
};
