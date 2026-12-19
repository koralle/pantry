import * as v from "valibot";

import { uniqueNormalizedTagNames } from "../tag/tag-query";
import { isBookmarkId } from "./bookmark";

export const BOOKMARK_LIST_PAGE_SIZE = 20;

export const BOOKMARK_LIST_VIEWS = ["recent", "inbox", "favorites"] as const;

export const bookmarkListViewSchema = v.picklist(BOOKMARK_LIST_VIEWS);

export type BookmarkListView = v.InferOutput<typeof bookmarkListViewSchema>;

export const BOOKMARK_LIST_MAX_TAG_COUNT = 20;

export const bookmarkListQuerySchema = v.object({
  cursor: v.optional(v.string()),
  tagNames: v.optional(v.array(v.string())),
  view: v.optional(bookmarkListViewSchema),
});

export type BookmarkListQuery = v.InferOutput<typeof bookmarkListQuerySchema>;

const DEFAULT_VIEW: BookmarkListView = "recent";

export const normalizeBookmarkListQuery = (
  input: BookmarkListQuery
): BookmarkListQuery => {
  const tagNames = uniqueNormalizedTagNames(input.tagNames ?? []);
  const normalized: BookmarkListQuery = {};

  if (tagNames.length > 0) {
    normalized.tagNames = tagNames;
  }
  if (input.cursor !== undefined && input.cursor !== "") {
    normalized.cursor = input.cursor;
  }
  if (input.view !== undefined && input.view !== DEFAULT_VIEW) {
    normalized.view = input.view;
  }

  return normalized;
};

const isValidCursorCreatedAtMs = (value: number): boolean =>
  Number.isSafeInteger(value) && new Date(value).getTime() === value;

export const bookmarkListCursorSchema = v.pipe(
  v.object({
    createdAtMs: v.pipe(v.number(), v.check(isValidCursorCreatedAtMs)),
    id: v.pipe(v.string(), v.check(isBookmarkId)),
  }),
  v.readonly()
);

export type BookmarkListCursor = v.InferOutput<typeof bookmarkListCursorSchema>;

const CURSOR_PATTERN = /^(?<createdAtMs>-?\d+):(?<id>.+)$/u;

export const decodeBookmarkListCursor = (
  value: string
): BookmarkListCursor | null => {
  const groups = CURSOR_PATTERN.exec(value)?.groups;
  if (groups === undefined) {
    return null;
  }

  const result = v.safeParse(bookmarkListCursorSchema, {
    createdAtMs: Number(groups["createdAtMs"]),
    id: groups["id"],
  });
  return result.success ? result.output : null;
};

export const encodeBookmarkListCursor = (cursor: BookmarkListCursor): string =>
  `${cursor.createdAtMs}:${cursor.id}`;
