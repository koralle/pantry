import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import * as v from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { assertUniqueTagIds } from "./bookmark";

function tagId(value: number) {
  return v.parse(tagIdSchema, value);
}

describe(assertUniqueTagIds, () => {
  test("accepts unique tag ids including empty", () => {
    expect(assertUniqueTagIds([]).ok).toBeTruthy();
    expect(assertUniqueTagIds([tagId(1), tagId(2)]).ok).toBeTruthy();
  });

  test("rejects duplicate tag ids", () => {
    const result = assertUniqueTagIds([tagId(1), tagId(2), tagId(1)]);
    expect(result).toStrictEqual({
      error: { code: "duplicate-tag-id", field: "tags", tagId: 1 },
      ok: false,
    });
  });
});
