/**
 * タグの値オブジェクトと集約の不変条件。
 * 具体例の期待値は ./tag.test.ts が持つ。
 */
import * as fc from "fast-check";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { nonBlank, trickyName } from "../test-helpers";
import {
  normalizeTagNameParts,
  parseTagName,
  renameTag,
  tagNameSchema,
  tagSchema,
} from "./tag";
import type { Tag } from "./tag";

const tagIdArb = fc.integer({ min: 1 });

const tagAggregateArb: fc.Arbitrary<Tag> = fc
  .record({
    aggregateId: tagIdArb,
    color: fc.oneof(fc.constant(null), fc.constantFrom("#fff", "#A1b2C3")),
    lastUsedAt: fc.oneof(fc.constant(null), fc.date({ noInvalidDate: true })),
    name: nonBlank,
    pinned: fc.boolean(),
    sortOrder: fc.integer(),
  })
  .map((input) => v.parse(tagSchema, input));

describe("タグ名の正規化と検証", () => {
  test("受け入れ可否は前後の空白と NFC の違いで変わらない", async () => {
    await fc.assert(
      fc.property(trickyName, (input) => {
        const base = parseTagName(input);
        expect(parseTagName(`  ${input}\t`).ok).toBe(base.ok);
        expect(parseTagName(input.normalize("NFC")).ok).toBe(base.ok);
      })
    );
  });

  test("通った名前は空でなく 32 文字以内", async () => {
    await fc.assert(
      fc.property(trickyName, (input) => {
        const parsed = parseTagName(input);
        if (!parsed.ok) {
          return;
        }
        expect(parsed.value.display.length).toBeGreaterThan(0);
        expect(parsed.value.display.length).toBeLessThanOrEqual(32);
      })
    );
  });

  test("normalizeTagNameParts は冪等", async () => {
    await fc.assert(
      fc.property(trickyName, (input) => {
        const once = normalizeTagNameParts(input);
        expect(normalizeTagNameParts(once.display)).toStrictEqual(once);
      })
    );
  });

  test("tagNameSchema と parseTagName は同じ判定をする", async () => {
    await fc.assert(
      fc.property(trickyName, (input) => {
        expect(v.safeParse(tagNameSchema, input).success).toBe(
          parseTagName(input).ok
        );
      })
    );
  });

  test("正規化形は表示形を小文字化したもので、表示形は前後が詰まっている", async () => {
    await fc.assert(
      fc.property(trickyName, (input) => {
        const parts = normalizeTagNameParts(input);
        expect(parts.normalized).toBe(parts.display.toLowerCase());
        expect(parts.display).toBe(parts.display.trim());
      })
    );
  });
});

describe("タグ集約の振る舞い", () => {
  test("renameTag は名前以外の状態を変えない", async () => {
    await fc.assert(
      fc.property(tagAggregateArb, nonBlank, (tag, input) => {
        const parsed = parseTagName(input);
        const renamed = renameTag(tag, input);
        expect(renamed.ok).toBe(parsed.ok);
        if (!(renamed.ok && parsed.ok)) {
          return;
        }
        expect(renamed.value.name).toStrictEqual(parsed.value);
        expect(renamed.value.aggregateId).toBe(tag.aggregateId);
        expect(renamed.value.color).toBe(tag.color);
        expect(renamed.value.pinned).toBe(tag.pinned);
        expect(renamed.value.sortOrder).toBe(tag.sortOrder);
        expect(renamed.value.lastUsedAt).toBe(tag.lastUsedAt);
      })
    );
  });
});
