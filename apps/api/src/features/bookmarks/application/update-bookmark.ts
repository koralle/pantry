import type { UpdateBookmarkCommand as ContractUpdateBookmarkCommand } from "@pantry/api-contract/schemas/bookmark-procedures";
import { assertUniqueTagIds } from "@pantry/domain/bookmark";
import type {
  BookmarkId,
  BookmarkNoteValue,
  BookmarkTitle,
  BookmarkUrl,
  BookmarkVersion,
} from "@pantry/domain/bookmark";
import type { TagId } from "@pantry/domain/tag";
import { err, ok } from "@pantry/utils/result";
import type { Result } from "@pantry/utils/result";

import type { UserId } from "../../../domain/user-id";

export type UpdateBookmarkCommand = Omit<
  ContractUpdateBookmarkCommand,
  "expectedVersion"
> & {
  readonly expectedVersion: BookmarkVersion;
};

/** 更新後の ID と、次の楽観ロックに使う version。 */
export interface UpdatedBookmark {
  readonly id: BookmarkId;
  readonly version: BookmarkVersion;
}

/**
 * 呼び出し側が分岐できる失敗だけを Result に載せる。
 * 重複 tag ID は duplicate-tag、tag の存在と所有は adapter の検証結果として
 * invalid-tag、version 不一致は bookmark-version-conflict として返す。
 * transaction 内の未知障害は rollback のために throw のまま通す。
 */
export type UpdateBookmarkError =
  | { readonly code: "bookmark-not-found" }
  | { readonly code: "bookmark-version-conflict" }
  | { readonly code: "duplicate-tag" }
  | { readonly code: "duplicate-url" }
  | { readonly code: "invalid-tag" };

export interface UpdateBookmarkInput {
  readonly userId: UserId;
  readonly bookmarkId: BookmarkId;
  readonly expectedVersion: BookmarkVersion;
  readonly url: BookmarkUrl;
  readonly title: BookmarkTitle;
  readonly note: BookmarkNoteValue;
  readonly tagIds: readonly TagId[];
}

/**
 * UpdateBookmark が永続化に求める能力だけ。transaction 境界も adapter の内部詳細。
 * `bookmark-not-found` / `bookmark-version-conflict` / `duplicate-url` / `invalid-tag` は
 * SQLite error や事前 SELECT の推測ではなく、adapter が検証した結果として返す。
 */
export type UpdateBookmarkOutput =
  | {
      readonly kind: "updated";
      readonly id: BookmarkId;
      readonly version: BookmarkVersion;
    }
  | { readonly kind: "bookmark-not-found" }
  | { readonly kind: "version-conflict" }
  | { readonly kind: "duplicate-tag" }
  | { readonly kind: "duplicate-url" }
  | { readonly kind: "invalid-tag" };

export type UpdateBookmark = (
  input: UpdateBookmarkInput
) => Promise<UpdateBookmarkOutput>;

export const executeUpdateBookmark = async (params: {
  readonly updateBookmark: UpdateBookmark;
  readonly userId: UserId;
  readonly command: UpdateBookmarkCommand;
}): Promise<Result<UpdatedBookmark, UpdateBookmarkError>> => {
  const uniqueTagIds = assertUniqueTagIds(params.command.tags);
  if (!uniqueTagIds.ok) {
    return err({ code: "duplicate-tag" });
  }

  const output = await params.updateBookmark({
    bookmarkId: params.command.id,
    expectedVersion: params.command.expectedVersion,
    note: params.command.note,
    tagIds: uniqueTagIds.value,
    title: params.command.title,
    url: params.command.url,
    userId: params.userId,
  });

  if (output.kind === "updated") {
    return ok({ id: output.id, version: output.version });
  }

  if (output.kind === "version-conflict") {
    return err({ code: "bookmark-version-conflict" });
  }

  if (output.kind === "duplicate-tag") {
    return err({ code: "duplicate-tag" });
  }

  return err({ code: output.kind });
};
