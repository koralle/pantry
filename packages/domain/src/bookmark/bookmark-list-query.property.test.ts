/**
 * ブックマーク一覧のカーソルとクエリ正規化の不変条件。
 * 具体例の期待値は ./bookmark-list-query.test.ts が持つ。
 */
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";

import { trickyName, uuidV7 } from "../test-helpers";
import {
  decodeBookmarkListCursor,
  encodeBookmarkListCursor,
  normalizeBookmarkListQuery,
} from "./bookmark-list-query";

/**
 * 0 以上: カーソルは `^(\d+):(.+)$` でしか読まないため、負の createdAt は往復しない。
 * 8.64e15 以下: これを超えると `new Date(ms)` が Invalid Date になり、
 * カーソルのスキーマが要求する「安全な整数かつ有効な日時」を満たさない。
 */
const createdAtMs = fc.integer({ min: 0, max: 8_640_000_000_000_000 });

describe("bookmark list cursor", () => {
  test("encode と decode は往復する", async () => {
    await fc.assert(
      fc.property(createdAtMs, uuidV7, (ms, id) => {
        const value = { createdAtMs: ms, id };
        expect(
          decodeBookmarkListCursor(encodeBookmarkListCursor(value))
        ).toStrictEqual(value);
      })
    );
  });

  test("decode は不正な入力で例外を投げず null を返す", async () => {
    await fc.assert(
      fc.property(fc.string(), (input) => {
        expect(() => decodeBookmarkListCursor(input)).not.toThrow();
        const decoded = decodeBookmarkListCursor(input);
        expect(
          decoded === null || Number.isSafeInteger(decoded.createdAtMs)
        ).toBe(true);
      })
    );
  });
});

describe(normalizeBookmarkListQuery, () => {
  test("既定値は必ず落ち、正規化は冪等", async () => {
    await fc.assert(
      fc.property(
        fc.record(
          {
            cursor: fc.oneof(
              fc.constant(""),
              fc.constant(undefined),
              fc.string()
            ),
            tagNames: fc.array(trickyName),
            view: fc.oneof(
              fc.constant(undefined),
              fc.constantFrom("recent", "inbox", "favorites")
            ),
          },
          { requiredKeys: [] }
        ),
        (input) => {
          const once = normalizeBookmarkListQuery(input);
          expect(normalizeBookmarkListQuery(once)).toStrictEqual(once);
          expect(once.cursor).not.toBe("");
          expect(once.view).not.toBe("recent");
          expect(once.tagNames === undefined || once.tagNames.length > 0).toBe(
            true
          );
        }
      )
    );
  });
});
