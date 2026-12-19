/**
 * プロパティベーステストで共有する生成器。
 *
 * ASCII だけを生成すると正規化の性質が自明に通ってしまうため、
 * NFC / 大文字小文字 / 全角 / 各種空白の境目を明示的に混ぜる。
 */
import * as fc from "fast-check";

/** 非空白を必ず 1 文字含む文字列。`filter` を使わず生成段階で保証する。 */
export const nonBlank = fc
  .tuple(fc.string(), fc.constantFrom("a", "B", "1", "\u00E9"))
  .map(([prefix, suffix]) => `${prefix}${suffix}`);

/** NFC / 大文字小文字 / 前後空白 / 全角の境目を突く文字列。 */
export const trickyName = fc
  .array(
    fc.constantFrom(
      "e",
      "\u00E9",
      "e\u0301",
      "\u30CF",
      "\u30CF\u309A",
      "\u30D1",
      "\uFF21",
      "A",
      " ",
      "\u00A0",
      "\u3000",
      "\t"
    )
  )
  .map((parts) => parts.join(""));

/** UUID v7。`isBookmarkId` が要求する version と variant を満たす。 */
export const uuidV7 = fc.uuid({ version: 7 });
