import * as v from "valibot";
import { describe, expect, expectTypeOf, test } from "vite-plus/test";

import type { Aggregate } from "../ddd";
import { tagIdSchema } from "../tag/tag";
import {
  assertUniqueTagIds,
  bookmarkIdSchema,
  bookmarkNoteValueSchema,
  bookmarkSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
  bookmarkVersionSchema,
  changeBookmarkTitle,
  isBookmarkId,
  normalizeBookmarkNote,
  normalizeBookmarkUrl,
  replaceBookmarkTags,
} from "./bookmark";
import type { Bookmark, BookmarkId } from "./bookmark";

const UUID_V7 = "019fae92-3bb0-78cd-b488-65ce0e26a001";

/** 公開していない述語はスキーマ側で確かめる。 */
const isBookmarkUrl = (value: string): boolean =>
  v.safeParse(bookmarkUrlSchema, value).success;

const isBookmarkTitle = (value: string): boolean =>
  v.safeParse(bookmarkTitleSchema, value).success;

/** タグ ID は値オブジェクトなので、テストでもスキーマを通して作る。 */
const tagId = (value: number) => v.parse(tagIdSchema, value);

describe("bookmark value schemas", () => {
  test("URL は正規化せず、http / https だけを受け付ける", () => {
    expect(v.parse(bookmarkUrlSchema, "https://Example.COM/Path/")).toBe(
      "https://Example.COM/Path/"
    );
    expect(
      v.safeParse(bookmarkUrlSchema, "ftp://example.com").success
    ).toBeFalsy();
  });

  test("タイトル・メモ・ID の schema", () => {
    expect(v.safeParse(bookmarkTitleSchema, "   ").success).toBeFalsy();
    expect(v.parse(bookmarkNoteValueSchema, "   ")).toBeNull();
    expect(v.safeParse(bookmarkIdSchema, UUID_V7).success).toBeTruthy();
  });

  test("version は 1 以上の整数", () => {
    expect(v.safeParse(bookmarkVersionSchema, 1).success).toBeTruthy();
    expect(v.safeParse(bookmarkVersionSchema, 0).success).toBeFalsy();
    expect(v.safeParse(bookmarkVersionSchema, 1.5).success).toBeFalsy();
  });
});

describe(isBookmarkId, () => {
  test("accepts a UUID v7", () => {
    expect(isBookmarkId(UUID_V7)).toBeTruthy();
    expect(isBookmarkId(UUID_V7.toUpperCase())).toBeTruthy();
  });

  test("rejects a non-v7 UUID", () => {
    expect(isBookmarkId("550e8400-e29b-41d4-a716-446655440000")).toBeFalsy();
  });

  test("rejects values that are not a canonical UUID", () => {
    expect(isBookmarkId("")).toBeFalsy();
    expect(isBookmarkId("019fae923bb078cdb48865ce0e26a001")).toBeFalsy();
    expect(isBookmarkId("019fae92-3bb0-78cd-b488-65ce0e26a00g")).toBeFalsy();
    expect(isBookmarkId(`${UUID_V7}\n`)).toBeFalsy();
  });

  test("UUID として不正な variant は拒否する", () => {
    expect(isBookmarkId("019fae92-3bb0-78cd-0888-65ce0e26a001")).toBeFalsy();
  });
});

describe(isBookmarkUrl, () => {
  test("accepts http and https URLs", () => {
    expect(isBookmarkUrl("https://example.com")).toBeTruthy();
    expect(isBookmarkUrl("http://example.com/path")).toBeTruthy();
  });

  test("rejects non-http(s) URLs", () => {
    expect(isBookmarkUrl("ftp://example.com")).toBeFalsy();
    expect(isBookmarkUrl("not-a-url")).toBeFalsy();
    expect(isBookmarkUrl("")).toBeFalsy();
  });

  test("前後の空白は URL パーサが落とすので通る", () => {
    expect(isBookmarkUrl(" https://example.com ")).toBeTruthy();
  });
});

describe("normalizeBookmarkUrl", () => {
  test("trims and keeps the original URL without canonicalizing", () => {
    expect(normalizeBookmarkUrl("  https://Example.COM/Path/  ")).toBe(
      "https://Example.COM/Path/"
    );
  });

  test("returns null for invalid values", () => {
    expect(normalizeBookmarkUrl("not-a-url")).toBeNull();
    expect(normalizeBookmarkUrl("ftp://example.com")).toBeNull();
    expect(normalizeBookmarkUrl("   ")).toBeNull();
  });
});

describe(isBookmarkTitle, () => {
  test("rejects empty or whitespace-only titles", () => {
    expect(isBookmarkTitle("")).toBeFalsy();
    expect(isBookmarkTitle("   ")).toBeFalsy();
  });

  test("accepts titles with content", () => {
    expect(isBookmarkTitle("  Hello  ")).toBeTruthy();
  });
});

describe(normalizeBookmarkNote, () => {
  test("normalizes empty and whitespace-only to null", () => {
    expect(normalizeBookmarkNote("")).toBeNull();
    expect(normalizeBookmarkNote("   ")).toBeNull();
    expect(normalizeBookmarkNote(null)).toBeNull();
    expect(normalizeBookmarkNote(undefined)).toBeNull();
  });

  test("keeps non-empty notes unchanged", () => {
    expect(normalizeBookmarkNote("memo")).toBe("memo");
    expect(normalizeBookmarkNote("  memo  ")).toBe("  memo  ");
  });
});

describe(assertUniqueTagIds, () => {
  test("accepts unique tag ids including empty", () => {
    expect(assertUniqueTagIds([])).toStrictEqual({ ok: true, value: [] });
    expect(assertUniqueTagIds([1, 2])).toStrictEqual({
      ok: true,
      value: [1, 2],
    });
  });

  test("rejects duplicate tag ids with the first duplicate", () => {
    expect(assertUniqueTagIds([1, 2, 1, 2])).toStrictEqual({
      error: { code: "duplicate-tag-id", field: "tags", tagId: 1 },
      ok: false,
    });
  });

  test("preserves the input order and identity on success", () => {
    const tagIds = [3, 1, 2] as const;
    const result = assertUniqueTagIds(tagIds);
    expect(result.ok).toBeTruthy();
    if (result.ok) {
      expect(result.value).toBe(tagIds);
    }
  });
});

const validBookmarkInput = {
  aggregateId: UUID_V7,
  favorite: false,
  note: null,
  tagIds: [1, 2],
  title: "Example",
  url: "https://example.com",
  version: 1,
} as const;

describe("bookmarkNoteValueSchema", () => {
  test("空と空白だけは null になる", () => {
    expect(v.parse(bookmarkNoteValueSchema, "")).toBeNull();
    expect(v.parse(bookmarkNoteValueSchema, "   ")).toBeNull();
    expect(v.parse(bookmarkNoteValueSchema, null)).toBeNull();
  });

  test("内容があれば元の文字列のまま", () => {
    expect(v.parse(bookmarkNoteValueSchema, "  memo  ")).toBe("  memo  ");
  });

  test("推論型は null を保つ（交差で潰れない）", () => {
    const note: v.InferOutput<typeof bookmarkNoteValueSchema> = null;
    expect(note).toBeNull();
  });
});

test("Bookmark は集約ルートとして型付けられる", () => {
  expectTypeOf<Bookmark>().toExtend<Aggregate<BookmarkId>>();
});

describe("bookmarkSchema", () => {
  test("集約ルートとして値オブジェクトを組み立てる", () => {
    const bookmark = v.parse(bookmarkSchema, validBookmarkInput);
    expect(bookmark.aggregateId).toBe(UUID_V7);
    expect(bookmark.tagIds).toStrictEqual([1, 2]);
    expect(bookmark.version).toBe(1);
  });

  test("タグ ID の重複を持つ集約は作れない", () => {
    expect(
      v.safeParse(bookmarkSchema, { ...validBookmarkInput, tagIds: [1, 1] })
        .success
    ).toBeFalsy();
  });

  test("集約 ID は UUID v7 でなければ通さない", () => {
    expect(
      v.safeParse(bookmarkSchema, {
        ...validBookmarkInput,
        aggregateId: "not-a-uuid",
      }).success
    ).toBeFalsy();
  });
});

describe(changeBookmarkTitle, () => {
  const bookmark: Bookmark = v.parse(bookmarkSchema, validBookmarkInput);

  test("タイトルを差し替えて version を 1 つ進める", () => {
    const title = v.parse(bookmarkTitleSchema, "Renamed");
    const updated = changeBookmarkTitle(bookmark, title);
    expect(updated.title).toBe("Renamed");
    expect(updated.version).toBe(2);
    expect(updated.aggregateId).toBe(bookmark.aggregateId);
  });

  test("元の集約は変えない", () => {
    expect(bookmark.version).toBe(1);
    expect(bookmark.title).toBe("Example");
  });
});

describe(replaceBookmarkTags, () => {
  const bookmark: Bookmark = v.parse(bookmarkSchema, validBookmarkInput);

  test("重複が無ければ差し替える", () => {
    const result = replaceBookmarkTags(bookmark, [tagId(3), tagId(4)]);
    expect(result.ok).toBeTruthy();
    if (result.ok) {
      expect(result.value.tagIds).toStrictEqual([3, 4]);
      expect(result.value.version).toBe(bookmark.version);
    }
  });

  test("重複があれば差し替えずに理由を返す", () => {
    const result = replaceBookmarkTags(bookmark, [tagId(3), tagId(3)]);
    expect(result).toStrictEqual({
      error: { code: "duplicate-tag-id", field: "tags", tagId: 3 },
      ok: false,
    });
  });
});
