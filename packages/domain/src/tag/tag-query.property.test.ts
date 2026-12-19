/**
 * タグのリードモデル操作の不変条件。
 * 具体例の期待値は ./tag-query.test.ts が持つ。
 */
import * as fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";

import { trickyName } from "../test-helpers";
import { normalizeTagNameParts } from "./tag";
import {
  filterTagCandidates,
  sortTagsForNav,
  uniqueNormalizedTagNames,
} from "./tag-query";

/** リードモデルのタグ。集約とは違い、名前は素の文字列で id を持つ。 */
interface ReadModelTag {
  readonly id: number;
  readonly name: string;
  readonly pinned: boolean;
  readonly sortOrder: number;
}

const tagArb: fc.Arbitrary<ReadModelTag> = fc.record({
  id: fc.integer(),
  name: trickyName,
  pinned: fc.boolean(),
  sortOrder: fc.integer(),
});

/** 要素の増減を見るための署名。並びは比較しない。 */
const signature = (list: readonly ReadModelTag[]): number[] =>
  list.map((tag) => tag.id).toSorted((a, b) => a - b);

/** `sortTagsForNav` が従うべき順序。 */
const compareNavOrder = (a: ReadModelTag, b: ReadModelTag): number => {
  if (a.pinned !== b.pinned) {
    return a.pinned ? -1 : 1;
  }
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  return a.name.localeCompare(b.name);
};

/**
 * 順序も含めて中身を比べるための射影。
 * `fc.record` は null プロトタイプのオブジェクトを作るため、スプレッドで作った
 * コピーと `toStrictEqual` で比べるとプロトタイプ差で落ちる。
 */
const project = (
  list: readonly ReadModelTag[]
): (readonly [number, string, boolean, number])[] =>
  list.map((tag) => [tag.id, tag.name, tag.pinned, tag.sortOrder] as const);

/** 正規化形が最初に現れる入力の位置。 */
const firstNormalizedIndex = (
  inputs: readonly string[],
  normalized: string
): number =>
  inputs.findIndex(
    (input) => normalizeTagNameParts(input).normalized === normalized
  );

describe(filterTagCandidates, () => {
  test("絞り込みの結果は元の並びの部分列", async () => {
    await fc.assert(
      fc.property(fc.array(tagArb), fc.string(), (tags, query) => {
        const picked = filterTagCandidates(tags, query);
        let cursor = 0;
        for (const tag of picked) {
          // 同一参照が順序を保って現れること = 部分列であること
          const found = tags.indexOf(tag, cursor);
          expect(found).toBeGreaterThanOrEqual(0);
          cursor = found + 1;
        }
      })
    );
  });

  test("空の検索語は全件を元の順序で返す", async () => {
    await fc.assert(
      fc.property(fc.array(tagArb), (tags) => {
        const picked = filterTagCandidates(tags, "");
        expect(picked.map((tag) => tag.id)).toStrictEqual(
          tags.map((tag) => tag.id)
        );
      })
    );
  });
});

describe(sortTagsForNav, () => {
  test("並べ替えるだけで要素を増減させない", async () => {
    await fc.assert(
      fc.property(fc.array(tagArb), (tags) => {
        const sorted = sortTagsForNav(tags);
        expect(signature(sorted)).toStrictEqual(signature(tags));
      })
    );
  });

  test("入力を変更しない", async () => {
    await fc.assert(
      fc.property(fc.array(tagArb), (tags) => {
        const before = project(tags);
        sortTagsForNav(tags);
        expect(project(tags)).toStrictEqual(before);
      })
    );
  });

  test("pinned → sortOrder → 名前 の順に並ぶ", async () => {
    await fc.assert(
      fc.property(fc.array(tagArb), (tags) => {
        const sorted = sortTagsForNav(tags);
        for (const [index, current] of sorted.entries()) {
          const next = sorted[index + 1];
          if (next === undefined) {
            continue;
          }
          expect(compareNavOrder(current, next)).toBeLessThanOrEqual(0);
        }
      })
    );
  });
});

describe(uniqueNormalizedTagNames, () => {
  test("結果は重複せず、初出順で、冪等", async () => {
    await fc.assert(
      fc.property(fc.array(trickyName), (inputs) => {
        const result = uniqueNormalizedTagNames(inputs);
        expect(new Set(result).size).toBe(result.length);

        for (const [index, current] of result.entries()) {
          const next = result[index + 1];
          if (next === undefined) {
            continue;
          }
          expect(firstNormalizedIndex(inputs, current)).toBeLessThan(
            firstNormalizedIndex(inputs, next)
          );
        }

        expect(uniqueNormalizedTagNames(result)).toStrictEqual(result);
      })
    );
  });
});
