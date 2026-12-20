import { describe, expect, test } from "vite-plus/test";

import {
  canCreateTagNamed,
  findTagBySameName,
  tagNamesMatch,
} from "./tag-policy";

/** タグ名の上限。`TAG_NAME_MAX_LENGTH` は公開していないのでテスト側で固定する。 */
const TAG_NAME_MAX_LENGTH = 32;

describe(tagNamesMatch, () => {
  test("treats case and composition as the same name", () => {
    expect(tagNamesMatch("TypeScript", " typescript ")).toBeTruthy();
    expect(tagNamesMatch("ハ\u309A", "パ")).toBeTruthy();
    expect(tagNamesMatch("React", "Vue")).toBeFalsy();
  });
});

describe(findTagBySameName, () => {
  const tags = [
    { id: 1, name: "React" },
    { id: 2, name: "TypeScript" },
    { id: 3, name: "react" },
  ] as const;

  test("正規化同名の最初のタグを返す", () => {
    expect(findTagBySameName(tags, "  react ")).toStrictEqual({
      id: 1,
      name: "React",
    });
  });

  test("一致が無ければ null", () => {
    expect(findTagBySameName(tags, "Vue")).toBeNull();
    expect(findTagBySameName([], "React")).toBeNull();
  });
});

describe(canCreateTagNamed, () => {
  const tags = [{ name: "React" }, { name: "TypeScript" }] as const;

  test("無効なタグ名では作成できない", () => {
    expect(canCreateTagNamed("", tags)).toBeFalsy();
    expect(canCreateTagNamed("   ", tags)).toBeFalsy();
    expect(
      canCreateTagNamed("a".repeat(TAG_NAME_MAX_LENGTH + 1), tags)
    ).toBeFalsy();
  });

  test("同名のタグがある場合は作成できない", () => {
    expect(canCreateTagNamed("react", tags)).toBeFalsy();
    expect(canCreateTagNamed("  TypeScript  ", tags)).toBeFalsy();
  });

  test("有効で同名が無い場合だけ作成できる", () => {
    expect(canCreateTagNamed("Python", tags)).toBeTruthy();
    expect(canCreateTagNamed("Python", [])).toBeTruthy();
  });
});
