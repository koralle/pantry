import * as v from "valibot";
import { describe, expect, expectTypeOf, test } from "vite-plus/test";

import type { Aggregate } from "../ddd";
import {
  normalizeTagNameParts,
  parseTagName,
  renameTag,
  tagColorSchema,
  tagIdSchema,
  tagNameSchema,
  tagSchema,
} from "./tag";
import type { Tag, TagId } from "./tag";

/** タグ名の上限。`TAG_NAME_MAX_LENGTH` は公開していないのでテスト側で固定する。 */
const TAG_NAME_MAX_LENGTH = 32;

describe("tag value schemas", () => {
  test("TagName は Valibot で文字列から組み立てる", () => {
    expect(v.parse(tagNameSchema, "  TypeScript  ")).toStrictEqual({
      display: "TypeScript",
      normalized: "typescript",
    });
  });

  test("TagId と TagColor は schema で検証する", () => {
    expect(v.safeParse(tagIdSchema, 1).success).toBeTruthy();
    expect(v.safeParse(tagIdSchema, 0).success).toBeFalsy();
    expect(v.safeParse(tagIdSchema, 1.5).success).toBeFalsy();
    expect(v.safeParse(tagColorSchema, "#A1b2C3").success).toBeTruthy();
    expect(v.safeParse(tagColorSchema, "#fff").success).toBeTruthy();
    expect(v.safeParse(tagColorSchema, "red").success).toBeFalsy();
    expect(v.safeParse(tagColorSchema, "#ffff").success).toBeFalsy();
  });
});

describe(normalizeTagNameParts, () => {
  test("前後の空白を除き、表示形は大文字小文字を保つ", () => {
    expect(normalizeTagNameParts("  TypeScript ")).toStrictEqual({
      display: "TypeScript",
      normalized: "typescript",
    });
  });

  test("NFC に正規化してから小文字にする", () => {
    // "e" + 結合アクサン（NFD）と "é"（NFC）は同じタグになる。
    expect(normalizeTagNameParts("Cafe\u0301").normalized).toBe(
      normalizeTagNameParts("Caf\u00E9").normalized
    );
    expect(normalizeTagNameParts("Cafe\u0301").display).toBe("Caf\u00E9");
  });

  test("composes Unicode to NFC so decomposed kana match composed kana", () => {
    const decomposed = "ハ\u309A";
    const composed = "パ";
    expect(normalizeTagNameParts(decomposed)).toStrictEqual(
      normalizeTagNameParts(composed)
    );
  });

  test("does not treat fullwidth Latin as the same name", () => {
    expect(normalizeTagNameParts("Ｒｅａｃｔ").normalized).not.toBe(
      normalizeTagNameParts("React").normalized
    );
  });

  test("未検証なので空文字も通す", () => {
    expect(normalizeTagNameParts("   ")).toStrictEqual({
      display: "",
      normalized: "",
    });
  });
});

describe(parseTagName, () => {
  test("returns display and normalized from mixed-case input", () => {
    expect(parseTagName("  TypeScript  ")).toStrictEqual({
      ok: true,
      value: { display: "TypeScript", normalized: "typescript" },
    });
  });

  test("accepts a 32-character display name", () => {
    const name = "A".repeat(TAG_NAME_MAX_LENGTH);
    const result = parseTagName(name);
    expect(result.ok).toBeTruthy();
    if (result.ok) {
      expect(result.value).toStrictEqual({
        display: name,
        normalized: "a".repeat(TAG_NAME_MAX_LENGTH),
      });
    }
  });

  test("rejects empty string after trimming", () => {
    expect(parseTagName("   ")).toStrictEqual({ issue: "empty", ok: false });
    expect(parseTagName("")).toStrictEqual({ issue: "empty", ok: false });
  });

  test("rejects a display name longer than 32 characters", () => {
    expect(parseTagName("a".repeat(TAG_NAME_MAX_LENGTH + 1))).toStrictEqual({
      issue: "too-long",
      ok: false,
    });
  });
});

const validTagInput = {
  aggregateId: 1,
  color: null,
  lastUsedAt: null,
  name: "TypeScript",
  pinned: false,
  sortOrder: 0,
} as const;

test("Tag は集約ルートとして型付けられる", () => {
  expectTypeOf<Tag>().toExtend<Aggregate<TagId>>();
});

describe("tagSchema", () => {
  test("集約ルートとして集約 ID と値オブジェクトを組み立てる", () => {
    const tag = v.parse(tagSchema, validTagInput);
    expect(tag.aggregateId).toBe(1);
    expect(tag.name).toStrictEqual({
      display: "TypeScript",
      normalized: "typescript",
    });
    expect(tag.color).toBeNull();
    expect(tag.lastUsedAt).toBeNull();
  });

  test("集約 ID が値オブジェクトでなければ通さない", () => {
    expect(
      v.safeParse(tagSchema, { ...validTagInput, aggregateId: 0 }).success
    ).toBeFalsy();
    expect(
      v.safeParse(tagSchema, { ...validTagInput, aggregateId: "1" }).success
    ).toBeFalsy();
  });

  test("名前が空なら集約を作らない", () => {
    expect(
      v.safeParse(tagSchema, { ...validTagInput, name: "   " }).success
    ).toBeFalsy();
  });
});

describe(renameTag, () => {
  const tag: Tag = v.parse(tagSchema, validTagInput);

  test("名前だけを差し替えた新しい集約を返す", () => {
    const renamed = renameTag(tag, "  React  ");
    expect(renamed.ok).toBeTruthy();
    if (renamed.ok) {
      expect(renamed.value.name).toStrictEqual({
        display: "React",
        normalized: "react",
      });
      expect(renamed.value.aggregateId).toBe(tag.aggregateId);
      expect(renamed.value.sortOrder).toBe(tag.sortOrder);
    }
  });

  test("不正な名前は理由を返し、元の集約は変えない", () => {
    expect(renameTag(tag, "   ")).toStrictEqual({ issue: "empty", ok: false });
    expect(tag.name.display).toBe("TypeScript");
  });
});
