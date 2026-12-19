import type { InferOutput } from "valibot";
import * as v from "valibot";

import { aggregateSchema, valueObjectSchema } from "../ddd";
import { tagIdSchema } from "../tag/tag";
import type { TagId } from "../tag/tag";

const hasHttpProtocol = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

export const bookmarkIdSchema = valueObjectSchema(
  "BookmarkId",
  v.pipe(
    v.string(),
    v.uuid(),
    v.check((value) => value[14] === "7", "UUID v7 を指定してください")
  )
);

export type BookmarkId = InferOutput<typeof bookmarkIdSchema>;

export const isBookmarkId = (value: string): boolean =>
  v.safeParse(bookmarkIdSchema, value).success;

export const bookmarkUrlSchema = valueObjectSchema(
  "BookmarkUrl",
  v.pipe(
    v.string(),
    v.url("URLの形式が正しくありません（例: https://example.com）"),
    v.check(hasHttpProtocol, "http または https の URL を入力してください")
  )
);

export type BookmarkUrl = InferOutput<typeof bookmarkUrlSchema>;

const isBookmarkUrl = (value: string): boolean =>
  v.safeParse(bookmarkUrlSchema, value).success;

export const normalizeBookmarkUrl = (value: string): string | null => {
  const trimmed = value.trim();
  return isBookmarkUrl(trimmed) ? trimmed : null;
};

export const bookmarkTitleSchema = valueObjectSchema(
  "BookmarkTitle",
  v.pipe(
    v.string(),
    v.check((value) => value.trim() !== "", "タイトルを入力してください")
  )
);

export type BookmarkTitle = InferOutput<typeof bookmarkTitleSchema>;

const isBlank = (value: string): boolean => value.trim() === "";

export const normalizeBookmarkNote = (
  value: string | null | undefined
): string | null =>
  value === null || value === undefined || isBlank(value) ? null : value;

export const bookmarkNoteSchema = valueObjectSchema(
  "BookmarkNote",
  v.pipe(
    v.string(),
    v.check((value) => !isBlank(value), "メモを入力してください")
  )
);

export type BookmarkNote = InferOutput<typeof bookmarkNoteSchema>;

const normalizeNoteInPipe = (value: string | null): string | null =>
  normalizeBookmarkNote(value);

export const bookmarkNoteValueSchema = v.pipe(
  v.nullable(v.string()),
  v.transform(normalizeNoteInPipe),
  v.nullable(bookmarkNoteSchema)
);

export type BookmarkNoteValue = InferOutput<typeof bookmarkNoteValueSchema>;

export const bookmarkVersionSchema = valueObjectSchema(
  "BookmarkVersion",
  v.pipe(v.number(), v.integer(), v.minValue(1))
);

export type BookmarkVersion = InferOutput<typeof bookmarkVersionSchema>;

export interface DuplicateTagIdError<T extends number> {
  readonly code: "duplicate-tag-id";
  readonly field: "tags";
  readonly tagId: T;
}

export type UniqueTagIdsValidation<T extends number> =
  | { readonly ok: true; readonly value: readonly T[] }
  | { readonly ok: false; readonly error: DuplicateTagIdError<T> };

const firstDuplicate = <T>(values: readonly T[]): T | undefined => {
  const seen = new Set<T>();
  for (const value of values) {
    if (seen.has(value)) {
      return value;
    }
    seen.add(value);
  }
  return undefined;
};

export const assertUniqueTagIds = <T extends number>(
  tagIds: readonly T[]
): UniqueTagIdsValidation<T> => {
  const duplicate = firstDuplicate(tagIds);
  return duplicate === undefined
    ? { ok: true, value: tagIds }
    : {
        error: { code: "duplicate-tag-id", field: "tags", tagId: duplicate },
        ok: false,
      };
};

const hasNoDuplicate = (tagIds: TagId[]): boolean =>
  firstDuplicate(tagIds) === undefined;

export const bookmarkSchema = aggregateSchema(bookmarkIdSchema, {
  favorite: v.boolean(),
  note: bookmarkNoteValueSchema,
  tagIds: v.pipe(
    v.array(tagIdSchema),
    v.check(hasNoDuplicate, "タグが重複しています")
  ),
  title: bookmarkTitleSchema,
  url: bookmarkUrlSchema,
  version: bookmarkVersionSchema,
});

export type Bookmark = InferOutput<typeof bookmarkSchema>;

export const changeBookmarkTitle = (
  bookmark: Bookmark,
  title: BookmarkTitle
): Bookmark => ({
  ...bookmark,
  title,
  version: v.parse(bookmarkVersionSchema, bookmark.version + 1),
});

export const replaceBookmarkTags = (
  bookmark: Bookmark,
  tagIds: readonly TagId[]
):
  | { readonly ok: true; readonly value: Bookmark }
  | { readonly ok: false; readonly error: DuplicateTagIdError<TagId> } => {
  const unique = assertUniqueTagIds(tagIds);
  return unique.ok
    ? { ok: true, value: { ...bookmark, tagIds: [...unique.value] } }
    : unique;
};
