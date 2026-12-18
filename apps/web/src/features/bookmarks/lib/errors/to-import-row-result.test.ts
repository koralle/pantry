import { ORPCError } from "@orpc/client";
import { describe, expect, test } from "vite-plus/test";

import { toImportRowResult } from "./to-import-row-result";

describe(toImportRowResult, () => {
  test("duplicate-url はスキップとして返す", () => {
    expect(
      toImportRowResult(new ORPCError("duplicate-url", { defined: true }))
    ).toBe("duplicate");
  });

  test("UNAUTHORIZED は中断として返す", () => {
    expect(
      toImportRowResult(new ORPCError("UNAUTHORIZED", { defined: true }))
    ).toBe("unauthorized");
  });

  test("それ以外のエラーは失敗として返す", () => {
    expect(toImportRowResult(new Error("boom"))).toBe("failed");
    expect(toImportRowResult(new ORPCError("BAD_GATEWAY"))).toBe("failed");
  });
});
