import type { AppDb } from "@pantry/db";
import { bookmarkTable } from "@pantry/db/schema/bookmark";
import { bookmarkTagsTable } from "@pantry/db/schema/bookmark-tag";
import { tagsTable } from "@pantry/db/schema/tag";
import {
  assertUniqueTagIds,
  bookmarkIdSchema,
  bookmarkVersionSchema,
} from "@pantry/domain/bookmark";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as v from "valibot";

import type {
  UpdateBookmarkInput,
  UpdateBookmarkOutput,
} from "../../application/update-bookmark";

type LegacyUpdateBookmarkInput = Omit<
  UpdateBookmarkInput,
  "expectedVersion"
> & {
  readonly expectedVersion?: undefined;
  /** 省略による事故を防ぐため、旧クライアント経路は明示的に選ぶ。 */
  readonly legacy: true;
};

/** 新 UI は version 必須。旧クライアントは同一 transaction 内で現在値を補う。 */
export type UpdateBookmarkRequest =
  | UpdateBookmarkInput
  | LegacyUpdateBookmarkInput;

/**
 * 衝突と所有権の正本は DB 制約と actor スコープの WHERE。
 * - 存在と actor ownership の SELECT は bookmark-not-found 判定にだけ使い、
 *   URL 重複の事前 SELECT は行わない。事前 SELECT は、SELECT と UPDATE の
 *   隙間に割り込まれて重複を見逃す。
 * - URL 更新は `UPDATE OR IGNORE ... RETURNING` で行い、returning が空なら
 *   version を読み直して version-conflict / duplicate-url を仕分ける。
 *   SQLite error code や message による分類はしない。
 * - bookmark-tag は全置換し、actor が所有する tag の lastUsedAt だけを更新する。
 * - transaction 内の未知障害は rollback のために throw し、外側でも再 throw する。
 */
export const updateBookmark = async (
  db: AppDb,
  input: UpdateBookmarkRequest
): Promise<UpdateBookmarkOutput> =>
  await db.transaction(async (tx) => {
    const uniqueTagIds = assertUniqueTagIds(input.tagIds);
    if (!uniqueTagIds.ok) {
      return { kind: "duplicate-tag" };
    }
    const tagIds = uniqueTagIds.value;

    const [existing] = await tx
      .select({ id: bookmarkTable.id, version: bookmarkTable.version })
      .from(bookmarkTable)
      .where(
        and(
          eq(bookmarkTable.id, input.bookmarkId),
          eq(bookmarkTable.userId, input.userId),
          isNull(bookmarkTable.deletedAt)
        )
      )
      .limit(1);

    if (existing === undefined) {
      return { kind: "bookmark-not-found" };
    }

    const legacy = "legacy" in input;
    const expectedVersion = legacy ? existing.version : input.expectedVersion;

    // legacy は今読んだ version を使うため比較は常に通る。実更新は WHERE の
    // version 条件でも守る。
    if (!legacy && existing.version !== expectedVersion) {
      return { kind: "version-conflict" };
    }

    if (tagIds.length > 0) {
      const owned = await tx
        .select({ id: tagsTable.id })
        .from(tagsTable)
        .where(
          and(
            eq(tagsTable.userId, input.userId),
            inArray(tagsTable.id, [...tagIds])
          )
        );
      if (owned.length !== tagIds.length) {
        return { kind: "invalid-tag" };
      }
    }

    // WHERE の version 条件は、事前比較と UPDATE の間の競合を検出する。
    // legacy 経路ではこれが唯一の version ガードになる。
    // shortcut: UPDATE OR IGNORE は Drizzle で表現できないため生 SQL。
    // bookmarks のテーブル名・列名を変えるときはここも直す。
    const updatedRows = await tx.all<{ id: string; version: number }>(sql`
      UPDATE OR IGNORE bookmarks
      SET url = ${input.url},
          title = ${input.title},
          note = ${input.note},
          version = version + 1,
          updated_at = (cast(unixepoch('subsecond') * 1000 as integer))
      WHERE id = ${input.bookmarkId}
        AND user_id = ${input.userId}
        AND deleted_at IS NULL
        AND version = ${expectedVersion}
      RETURNING id, version
    `);
    const [updated] = updatedRows;

    if (updated === undefined) {
      const [current] = await tx
        .select({ version: bookmarkTable.version })
        .from(bookmarkTable)
        .where(
          and(
            eq(bookmarkTable.id, input.bookmarkId),
            eq(bookmarkTable.userId, input.userId),
            isNull(bookmarkTable.deletedAt)
          )
        )
        .limit(1);

      if (current === undefined) {
        return { kind: "bookmark-not-found" };
      }
      if (current.version !== expectedVersion) {
        return { kind: "version-conflict" };
      }
      return { kind: "duplicate-url" };
    }

    await tx
      .delete(bookmarkTagsTable)
      .where(eq(bookmarkTagsTable.bookmarkId, input.bookmarkId));

    if (tagIds.length > 0) {
      await tx
        .insert(bookmarkTagsTable)
        .values(
          tagIds.map((tagId) => ({ bookmarkId: input.bookmarkId, tagId }))
        );
      await tx
        .update(tagsTable)
        .set({ lastUsedAt: new Date() })
        .where(
          and(
            eq(tagsTable.userId, input.userId),
            inArray(tagsTable.id, [...tagIds])
          )
        );
    }

    return {
      id: v.parse(bookmarkIdSchema, updated.id),
      kind: "updated",
      version: v.parse(bookmarkVersionSchema, updated.version),
    };
  });
