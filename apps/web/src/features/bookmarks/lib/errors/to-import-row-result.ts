import { ORPCError } from "@orpc/client";

import type { ImportRowResult } from "../../components/bookmark-import";

/**
 * 一括登録の1件ぶんの結果。Error の class 名ではなく code 契約だけを見る。
 * `UNAUTHORIZED` は以降を送っても通らないので中断として扱う。
 */
export const toImportRowResult = (error: unknown): ImportRowResult => {
  if (error instanceof ORPCError && error.defined) {
    if (error.code === "duplicate-url") {
      return "duplicate";
    }
    if (error.code === "UNAUTHORIZED") {
      return "unauthorized";
    }
  }

  return "failed";
};
