import type { AppDb } from "@pantry/db";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { bookmarkTagsTable } from "@pantry/db/schema/bookmark-tag";
import { tagsTable } from "@pantry/db/schema/tag";
import { and, eq, inArray, sql } from "drizzle-orm";

import type {
  DeleteTagInput,
  DeleteTagOutput,
} from "../../application/delete-tag";

/**
 * タグの削除と紐付け解除を同一 transaction で確定させる。
 * FK cascade の有効性に依存せず、所有確認 → 紐付け削除 → 本体削除の順で行う。
 * 他人の tag_id を狙っても所有確認で先に弾くため、bookmark_tags は消えない。
 */
export const deleteTag = async (
  db: AppDb,
  input: DeleteTagInput
): Promise<DeleteTagOutput> =>
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: tagsTable.id })
      .from(tagsTable)
      .where(
        and(eq(tagsTable.id, input.id), eq(tagsTable.userId, input.userId))
      )
      .limit(1);

    if (existing === undefined) {
      return { kind: "not-found" };
    }

    const now = new Date();
    const affectedBookmarks = tx
      .select({ id: bookmarkTagsTable.bookmarkId })
      .from(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.tagId, input.id));
    await tx
      .update(bookmarkTable)
      .set({
        updatedAt: now,
        version: sql`${bookmarkTable.version} + 1`,
      })
      // 対象 bookmark は検証済みの tagId から引くため、userId で狭めない。
      // 万一 user をまたぐ紐付けがあっても、削除で変わる全 bookmark の version を進める。
      .where(inArray(bookmarkTable.id, affectedBookmarks));

    await tx
      .delete(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.tagId, input.id));

    await tx
      .delete(tagsTable)
      .where(
        and(eq(tagsTable.id, input.id), eq(tagsTable.userId, input.userId))
      );

    return { kind: "deleted" };
  });
