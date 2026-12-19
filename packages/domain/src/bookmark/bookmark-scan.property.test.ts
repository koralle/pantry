/**
 * 取り込み URL の走査の不変条件。
 * 具体例の期待値は ./bookmark-scan.test.ts が持つ。
 */
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";

import { scanImportUrls } from "./bookmark-scan";

/** URL を含み得ない行。1 行あたりの候補が 1 つであることを保証する。 */
const plainLine = fc
  .array(fc.constantFrom("a", "b", "c", " ", "1", "/", ":"), { maxLength: 12 })
  .map((parts) => parts.join(""));

/** CRLF を含み、URL らしい行とそうでない行が混ざったテキスト。 */
const importText = fc
  .array(
    fc.oneof(
      fc.constantFrom(
        "",
        "   ",
        "https://example.com/a",
        "http://b.example/path?q=1",
        "https://example.com/a)",
        "ftp://example.com",
        "not a url",
        "見出し https://example.com/z。"
      ),
      plainLine
    )
  )
  .map((lines) => lines.join("\n"));

/** 空行を除いた行数。走査の内訳がここに一致することを確かめる。 */
const nonEmptyLineCount = (text: string): number =>
  text.split(/\r?\n/u).filter((line) => line.trim() !== "").length;

describe(scanImportUrls, () => {
  test("採用・重複・不正の合計は空行を除いた行数に一致する", async () => {
    await fc.assert(
      fc.property(importText, (text) => {
        const scan = scanImportUrls(text);
        expect(
          scan.accepted.length + scan.duplicateCount + scan.invalidCount
        ).toBe(nonEmptyLineCount(text));
      })
    );
  });

  test("採用された URL に重複は無く、すべて http(s)", async () => {
    await fc.assert(
      fc.property(importText, (text) => {
        const { accepted } = scanImportUrls(text);
        expect(new Set(accepted).size).toBe(accepted.length);
        for (const url of accepted) {
          expect(url.startsWith("http://") || url.startsWith("https://")).toBe(
            true
          );
        }
      })
    );
  });

  test("採用結果を貼り直すと重複も不正も出ない", async () => {
    await fc.assert(
      fc.property(importText, (text) => {
        const { accepted } = scanImportUrls(text);
        const rescanned = scanImportUrls(accepted.join("\n"));
        expect(rescanned.accepted).toStrictEqual(accepted);
        expect(rescanned.duplicateCount).toBe(0);
        expect(rescanned.invalidCount).toBe(0);
      })
    );
  });
});
