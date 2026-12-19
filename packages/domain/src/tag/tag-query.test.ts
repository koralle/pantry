import { describe, expect, test } from "vite-plus/test";

import {
  filterTagCandidates,
  sortTagsForNav,
  uniqueNormalizedTagNames,
} from "./tag-query";

describe(uniqueNormalizedTagNames, () => {
  test("dedupes mixed-case and composed Unicode names", () => {
    expect(
      uniqueNormalizedTagNames([" React ", "react", "ハ\u309A", "パ", "  "])
    ).toStrictEqual(["react", "パ"]);
  });

  test("空の入力は空配列", () => {
    expect(uniqueNormalizedTagNames([])).toStrictEqual([]);
    expect(uniqueNormalizedTagNames(["", "  "])).toStrictEqual([]);
  });
});

describe(filterTagCandidates, () => {
  const tags = [
    { id: 1, name: "React" },
    { id: 2, name: "TypeScript" },
    { id: 3, name: "Cloudflare" },
    { id: 4, name: "Workers" },
  ] as const;

  test("空の検索では元の並びを保ったまま全件を返す", () => {
    expect(filterTagCandidates(tags, "").map((tag) => tag.id)).toStrictEqual([
      1, 2, 3, 4,
    ]);
    expect(filterTagCandidates(tags, "   ").map((tag) => tag.id)).toStrictEqual(
      [1, 2, 3, 4]
    );
  });

  test("正規化後の部分一致で絞り、相対順序を維持する", () => {
    expect(filterTagCandidates(tags, "t").map((tag) => tag.name)).toStrictEqual(
      ["React", "TypeScript"]
    );
    expect(
      filterTagCandidates(tags, "  SCRIPT  ").map((tag) => tag.name)
    ).toStrictEqual(["TypeScript"]);
  });

  test("一致が無くても配列を空で返し、並び替えはしない", () => {
    expect(filterTagCandidates(tags, "python")).toStrictEqual([]);
  });

  test("51件目以降も部分一致で残る", () => {
    const many = Array.from({ length: 51 }, (_, index) => ({
      id: index + 1,
      name: `Tag${String(index + 1)}`,
    }));
    expect(
      filterTagCandidates(many, "Tag51").map((tag) => tag.id)
    ).toStrictEqual([51]);
  });

  test("元の配列を変更しない", () => {
    const source = [{ name: "React" }] as const;
    filterTagCandidates(source, "");
    expect(source).toHaveLength(1);
  });
});

describe(sortTagsForNav, () => {
  test("pinned first then sortOrder then name", () => {
    const sorted = sortTagsForNav([
      { id: 1, name: "b", pinned: false, sortOrder: 0 },
      { id: 2, name: "a", pinned: true, sortOrder: 2 },
      { id: 3, name: "c", pinned: true, sortOrder: 1 },
    ]);
    expect(sorted.map((tag) => tag.id)).toStrictEqual([3, 2, 1]);
  });

  test("同じ優先度では名前順になり、元の配列は変わらない", () => {
    const source = [
      { name: "b", pinned: false, sortOrder: 0 },
      { name: "a", pinned: false, sortOrder: 0 },
    ];
    expect(sortTagsForNav(source).map((tag) => tag.name)).toStrictEqual([
      "a",
      "b",
    ]);
    expect(source.map((tag) => tag.name)).toStrictEqual(["b", "a"]);
  });
});
