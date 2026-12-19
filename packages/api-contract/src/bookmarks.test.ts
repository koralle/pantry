import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { bookmarksContract } from "./bookmarks";
import {
  bookmarkEditorSchema,
  bookmarkListInputSchema,
  bookmarkUpdateOutputSchema,
  updateBookmarkInputSchema,
} from "./schemas/bookmark-procedures";

describe("bookmarksContract", () => {
  test("web の /api/rpc と同じ procedure を公開する（title は web に残る）", () => {
    expect(Object.keys(bookmarksContract).toSorted()).toStrictEqual([
      "counts",
      "create",
      "delete",
      "detail",
      "editor",
      "list",
      "setFavorite",
      "update",
    ]);
    expect(Object.keys(bookmarksContract.counts).toSorted()).toStrictEqual([
      "favorites",
      "inbox",
      "recent",
    ]);
  });

  test("画面が分岐する業務エラーの status を web と揃える", () => {
    expect(bookmarksContract.create["~orpc"].errorMap).toMatchObject({
      UNAUTHORIZED: { status: 401 },
      "duplicate-tag": { status: 400 },
      "duplicate-url": { status: 409 },
      "invalid-tag": { status: 409 },
    });
    expect(bookmarksContract.update["~orpc"].errorMap).toMatchObject({
      "bookmark-not-found": { status: 404 },
      "bookmark-version-conflict": { status: 409 },
      "duplicate-tag": { status: 400 },
      "duplicate-url": { status: 409 },
      "invalid-tag": { status: 409 },
    });
    for (const name of ["delete", "detail", "editor", "setFavorite"] as const) {
      expect(bookmarksContract[name]["~orpc"].errorMap).toMatchObject({
        UNAUTHORIZED: { status: 401 },
        "bookmark-not-found": { status: 404 },
      });
    }
  });
});

describe("bookmarkUpdateInputSchema", () => {
  const input = {
    id: "01a14ade-61b5-7416-af28-6ad04e6fc648",
    note: null,
    tags: [],
    title: "title",
    url: "https://example.com",
  };

  test("expectedVersion が無い旧クライアントも受け付ける", () => {
    expect(v.safeParse(updateBookmarkInputSchema, input).success).toBe(true);
  });

  test("expectedVersion は 1 以上の整数だけ受ける", () => {
    expect(
      v.safeParse(updateBookmarkInputSchema, { ...input, expectedVersion: 1 })
        .success
    ).toBe(true);
    expect(
      v.safeParse(updateBookmarkInputSchema, { ...input, expectedVersion: 0 })
        .success
    ).toBe(false);
  });
});

describe("bookmarkUpdateOutputSchema", () => {
  test("旧 API の { id } と新 API の version 付きの両方を受ける", () => {
    const id = "01a14ade-61b5-7416-af28-6ad04e6fc648";
    expect(v.safeParse(bookmarkUpdateOutputSchema, { id }).success).toBe(true);
    expect(
      v.safeParse(bookmarkUpdateOutputSchema, { id, version: 2 }).success
    ).toBe(true);
  });
});

describe("bookmarkEditorSchema", () => {
  test("version は必須", () => {
    const record = {
      id: "01a14ade-61b5-7416-af28-6ad04e6fc648",
      note: null,
      tagIds: [],
      title: "title",
      url: "https://example.com",
    };
    expect(v.safeParse(bookmarkEditorSchema, record).success).toBe(false);
    expect(
      v.safeParse(bookmarkEditorSchema, { ...record, version: 1 }).success
    ).toBe(true);
  });
});

describe("bookmarkListInputSchema", () => {
  test("cursor は createdAtMs:UUID の形だけを受ける", () => {
    expect(
      v.safeParse(bookmarkListInputSchema, {
        cursor: "1767225600000:01a14ade-61b5-7416-af28-6ad04e6fc648",
      }).success
    ).toBe(true);
    expect(
      v.safeParse(bookmarkListInputSchema, { cursor: "broken" }).success
    ).toBe(false);
  });

  test("tagNames は 20 件まで、view は recent / inbox / favorites だけ", () => {
    expect(
      v.safeParse(bookmarkListInputSchema, {
        tagNames: Array.from({ length: 21 }, (_, index) => `t${index}`),
      }).success
    ).toBe(false);
    expect(
      v.safeParse(bookmarkListInputSchema, { view: "trash" }).success
    ).toBe(false);
  });
});
