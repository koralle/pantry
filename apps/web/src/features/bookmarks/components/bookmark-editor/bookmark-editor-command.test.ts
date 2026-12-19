import {
  bookmarkIdSchema,
  bookmarkNoteValueSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
} from "@pantry/api-contract/schemas/bookmark-values";
import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import { uuidv7 } from "uuidv7";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { buildUpdateBookmarkCommand } from "./bookmark-editor-command";

describe(buildUpdateBookmarkCommand, () => {
  test("送信時点の tag draft を保存対象にする", () => {
    const initialData = {
      bookmarkId: v.parse(bookmarkIdSchema, uuidv7()),
      version: 1,
      note: v.parse(bookmarkNoteValueSchema, "Original note"),
      tagIds: [v.parse(tagIdSchema, 1), v.parse(tagIdSchema, 2)],
      title: v.parse(bookmarkTitleSchema, "Original"),
      url: v.parse(bookmarkUrlSchema, "https://example.com/original"),
    };

    expect(
      buildUpdateBookmarkCommand(initialData, {
        note: initialData.note,
        tagIds: [3, 1],
        title: initialData.title,
        url: initialData.url,
      })
    ).toStrictEqual({
      bookmarkId: initialData.bookmarkId,
      expectedVersion: 1,
      note: initialData.note,
      tagIds: [3, 1],
      title: initialData.title,
      url: initialData.url,
    });
  });

  test("空の tag draft は初期タグを残さず空配列で送る", () => {
    const initialData = {
      bookmarkId: v.parse(bookmarkIdSchema, uuidv7()),
      version: 1,
      note: v.parse(bookmarkNoteValueSchema, "Original note"),
      tagIds: [v.parse(tagIdSchema, 1)],
      title: v.parse(bookmarkTitleSchema, "Original"),
      url: v.parse(bookmarkUrlSchema, "https://example.com/original"),
    };

    expect(
      buildUpdateBookmarkCommand(initialData, {
        note: initialData.note,
        tagIds: [],
        title: initialData.title,
        url: initialData.url,
      }).tagIds
    ).toStrictEqual([]);
  });
});
