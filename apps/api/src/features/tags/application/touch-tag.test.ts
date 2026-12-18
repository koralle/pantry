import { touchTagInputSchema } from "@pantry/api-contract/schemas/tag-procedures";
import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { userIdSchema } from "../../../domain/user-id";
import { executeTouchTag } from "./touch-tag";
import type { TouchTag, TouchTagInput, TouchTagOutput } from "./touch-tag";

function parseUserId(value: string) {
  return v.parse(userIdSchema, value);
}

function parseTagId(value: number) {
  return v.parse(tagIdSchema, value);
}

/**
 * 戻り値を固定した port。Drizzle のメソッドチェーンは mock しない。
 * Application は SQL の組み立てを知らない、という境界をテストが壊さないため。
 */
function fakeTouchTag(output: TouchTagOutput): TouchTag {
  return async (_input: TouchTagInput) => output;
}

describe("touchTagInputSchema の parse", () => {
  test("正の整数の id を受け付ける", () => {
    expect(v.parse(touchTagInputSchema, { id: 3 })).toStrictEqual({
      id: parseTagId(3),
    });
  });

  test("0 以下や小数の id は拒否する", () => {
    expect(() => v.parse(touchTagInputSchema, { id: 0 })).toThrow(/Invalid/u);
    expect(() => v.parse(touchTagInputSchema, { id: 1.5 })).toThrow(/Invalid/u);
  });
});

describe(executeTouchTag, () => {
  test("touched を成功 Result に写す", async () => {
    const result = await executeTouchTag({
      id: parseTagId(7),
      touchTag: fakeTouchTag({ kind: "touched" }),
      userId: parseUserId("user-1"),
    });

    expect(result).toStrictEqual({ ok: true, value: undefined });
  });

  test("not-found を tag-not-found に写す", async () => {
    const result = await executeTouchTag({
      id: parseTagId(7),
      touchTag: fakeTouchTag({ kind: "not-found" }),
      userId: parseUserId("user-1"),
    });

    expect(result).toStrictEqual({
      error: { code: "tag-not-found" },
      ok: false,
    });
  });

  test("actor の userId と tag id を port へ渡す", async () => {
    let received: TouchTagInput | undefined;

    await executeTouchTag({
      id: parseTagId(12),
      touchTag: async (input) => {
        received = input;
        return { kind: "touched" };
      },
      userId: parseUserId("user-9"),
    });

    expect(received).toStrictEqual({
      id: parseTagId(12),
      userId: parseUserId("user-9"),
    });
  });

  test("未知の障害は潰さず伝播する", async () => {
    const touchTag = fakeTouchTag({ kind: "touched" });
    await expect(
      executeTouchTag({
        id: parseTagId(7),
        touchTag: async (input) => {
          await touchTag(input);
          throw new Error("disk exploded");
        },
        userId: parseUserId("user-1"),
      })
    ).rejects.toThrow("disk exploded");
  });
});
