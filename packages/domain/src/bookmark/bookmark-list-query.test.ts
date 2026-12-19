import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import {
  BOOKMARK_LIST_MAX_TAG_COUNT,
  BOOKMARK_LIST_PAGE_SIZE,
  BOOKMARK_LIST_VIEWS,
  bookmarkListCursorSchema,
  bookmarkListQuerySchema,
  bookmarkListViewSchema,
  decodeBookmarkListCursor,
  encodeBookmarkListCursor,
  normalizeBookmarkListQuery,
} from "./bookmark-list-query";

const BOOKMARK_ID = "019fae92-3bb0-78cd-b488-65ce0e26a001";

describe("BOOKMARK_LIST_PAGE_SIZE", () => {
  test("一覧の1回あたりの件数は20", () => {
    expect(BOOKMARK_LIST_PAGE_SIZE).toBe(20);
  });
});

describe("bookmark list schemas", () => {
  test("view と query を Valibot で定義する", () => {
    expect(v.parse(bookmarkListViewSchema, "inbox")).toBe("inbox");
    expect(
      v.safeParse(bookmarkListQuerySchema, {
        tagNames: ["react"],
        view: "favorites",
      }).success
    ).toBeTruthy();
    expect(
      v.safeParse(bookmarkListQuerySchema, { view: "unknown" }).success
    ).toBeFalsy();
  });

  test("cursor は日時と UUID v7 を検証する", () => {
    expect(
      v.safeParse(bookmarkListCursorSchema, {
        createdAtMs: 1_775_001_600_000,
        id: BOOKMARK_ID,
      }).success
    ).toBeTruthy();
    expect(
      v.safeParse(bookmarkListCursorSchema, {
        createdAtMs: 1_775_001_600_000,
        id: "not-a-uuid",
      }).success
    ).toBeFalsy();
  });
});

describe("一覧の値", () => {
  test("view は recent / inbox / favorites", () => {
    expect(BOOKMARK_LIST_VIEWS).toStrictEqual(["recent", "inbox", "favorites"]);
  });

  test("タグ絞り込みの上限とページ件数は別の値", () => {
    expect(BOOKMARK_LIST_MAX_TAG_COUNT).toBe(20);
    expect(BOOKMARK_LIST_PAGE_SIZE).toBe(20);
  });
});

describe(normalizeBookmarkListQuery, () => {
  test("normalizes tag names", () => {
    expect(
      normalizeBookmarkListQuery({
        tagNames: [" React ", "react", "TS", "TypeScript"],
      })
    ).toStrictEqual({ tagNames: ["react", "ts", "typescript"] });
  });

  test("collapses tag names that differ only by Unicode composition", () => {
    expect(
      normalizeBookmarkListQuery({
        tagNames: ["ハ\u309A", "パ"],
      })
    ).toStrictEqual({ tagNames: ["パ"] });
  });

  test("空の入力は空の条件になる", () => {
    expect(normalizeBookmarkListQuery({})).toStrictEqual({});
    expect(normalizeBookmarkListQuery({ tagNames: [] })).toStrictEqual({});
    expect(normalizeBookmarkListQuery({ tagNames: ["", "  "] })).toStrictEqual(
      {}
    );
  });

  test("cursor は空文字のときだけ落とす", () => {
    expect(normalizeBookmarkListQuery({ cursor: "" })).toStrictEqual({});
    expect(
      normalizeBookmarkListQuery({ cursor: `${String(1)}:${BOOKMARK_ID}` })
    ).toStrictEqual({ cursor: `1:${BOOKMARK_ID}` });
  });

  test("view は既定値 recent のときだけ落とす", () => {
    expect(normalizeBookmarkListQuery({ view: "recent" })).toStrictEqual({});
    expect(normalizeBookmarkListQuery({ view: "inbox" })).toStrictEqual({
      view: "inbox",
    });
    expect(normalizeBookmarkListQuery({ view: "favorites" })).toStrictEqual({
      view: "favorites",
    });
  });
});

describe("bookmark list cursor", () => {
  test("epoch より前の createdAt も往復する", () => {
    const cursor = {
      createdAtMs: -1,
      id: "019fae92-3bb0-78cd-b488-65ce0e26a001",
    } as const;
    expect(
      decodeBookmarkListCursor(encodeBookmarkListCursor(cursor))
    ).toStrictEqual(cursor);
  });

  test("createdAt と Bookmark ID を往復できる", () => {
    const encoded = encodeBookmarkListCursor({
      createdAtMs: 1_775_001_600_000,
      id: BOOKMARK_ID,
    });

    expect(encoded).toBe(`1775001600000:${BOOKMARK_ID}`);
    expect(decodeBookmarkListCursor(encoded)).toStrictEqual({
      createdAtMs: 1_775_001_600_000,
      id: BOOKMARK_ID,
    });
  });

  test("不正なカーソルは null を返し、例外を投げない", () => {
    expect(decodeBookmarkListCursor("")).toBeNull();
    expect(decodeBookmarkListCursor("not-a-cursor")).toBeNull();
    expect(decodeBookmarkListCursor("abc:id")).toBeNull();
    expect(decodeBookmarkListCursor("123:")).toBeNull();
    expect(decodeBookmarkListCursor("1.5:id")).toBeNull();
  });

  test("Date として無効な createdAt は null を返す", () => {
    expect(
      decodeBookmarkListCursor(
        `${String(Number.MAX_SAFE_INTEGER)}:${BOOKMARK_ID}`
      )
    ).toBeNull();
  });

  test("Bookmark ID 形式でない id は null を返す", () => {
    expect(decodeBookmarkListCursor("1775001600000:not-a-uuid")).toBeNull();
    expect(
      decodeBookmarkListCursor(
        "1775001600000:019fae92-3bb0-48cd-b488-65ce0e26a001"
      )
    ).toBeNull();
  });

  test("id にコロンを含んでも後続は id として扱う（形式不一致で null）", () => {
    expect(
      decodeBookmarkListCursor(`1775001600000:${BOOKMARK_ID}:x`)
    ).toBeNull();
  });
});
