/**
 * ブックマーク集約の不変条件。
 * 具体例の期待値は ./bookmark.test.ts が持つ。
 */
import * as fc from "fast-check";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { tagIdSchema } from "../tag/tag";
import type { TagId } from "../tag/tag";
import { nonBlank, uuidV7 } from "../test-helpers";
import {
  assertUniqueTagIds,
  bookmarkSchema,
  bookmarkTitleSchema,
  changeBookmarkTitle,
  replaceBookmarkTags,
} from "./bookmark";
import type { Bookmark } from "./bookmark";

const tagIdArb: fc.Arbitrary<TagId> = fc
  .integer({ min: 1 })
  .map((value) => v.parse(tagIdSchema, value));

const bookmarkArb: fc.Arbitrary<Bookmark> = fc
  .record({
    aggregateId: uuidV7,
    favorite: fc.boolean(),
    note: fc.oneof(fc.constant(null), nonBlank),
    tagIds: fc.uniqueArray(tagIdArb),
    title: nonBlank,
    url: fc.webUrl(),
    version: fc.integer({ min: 1 }),
  })
  .map((input) => v.parse(bookmarkSchema, input));

describe(changeBookmarkTitle, () => {
  test("version がちょうど 1 増え、他の状態は変わらない", async () => {
    await fc.assert(
      fc.property(bookmarkArb, nonBlank, (bookmark, titleInput) => {
        const title = v.parse(bookmarkTitleSchema, titleInput);
        const updated = changeBookmarkTitle(bookmark, title);
        expect(updated.version).toBe(bookmark.version + 1);
        expect(updated.title).toBe(title);
        expect(updated.aggregateId).toBe(bookmark.aggregateId);
        expect(updated.url).toBe(bookmark.url);
        expect(updated.note).toBe(bookmark.note);
        expect(updated.tagIds).toStrictEqual(bookmark.tagIds);
        expect(updated.favorite).toBe(bookmark.favorite);
      })
    );
  });
});

describe(assertUniqueTagIds, () => {
  test("成否は集合の大きさと一致する", async () => {
    await fc.assert(
      fc.property(fc.array(tagIdArb), (tagIds) => {
        const result = assertUniqueTagIds(tagIds);
        expect(result.ok).toBe(new Set(tagIds).size === tagIds.length);
      })
    );
  });
});

describe(replaceBookmarkTags, () => {
  test("重複があるときだけ失敗する", async () => {
    await fc.assert(
      fc.property(bookmarkArb, fc.array(tagIdArb), (bookmark, tagIds) => {
        const result = replaceBookmarkTags(bookmark, tagIds);
        const hasDuplicate = new Set(tagIds).size !== tagIds.length;
        expect(result.ok).toBe(!hasDuplicate);
        if (!result.ok) {
          return;
        }
        expect(new Set(result.value.tagIds).size).toBe(
          result.value.tagIds.length
        );
        expect(result.value.version).toBe(bookmark.version);
      })
    );
  });
});
