import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vite-plus/test";

const featureDir = import.meta.dirname;

const readSource = (relativePath: string): string =>
  readFileSync(join(featureDir, relativePath), "utf-8");

describe("UpdateBookmark oRPC 移行の境界", () => {
  test("表示用の BookmarkEditor は transport に依存しない", () => {
    expect(readSource("components/bookmark-editor/index.tsx")).not.toContain(
      "@orpc"
    );
  });

  test("移行済みの Server Function と旧 Application ファイルは削除されている", () => {
    const removed = [
      "functions/update-bookmark.ts",
      "functions/update-bookmark.test.ts",
      "functions/load-bookmark-for-edit.ts",
      "application/execute-update-bookmark.ts",
      "application/execute-update-bookmark.test.ts",
      "application/load-bookmark-for-edit.ts",
      "application/load-bookmark-for-edit.test.ts",
    ];

    const stillPresent = removed.filter((relativePath) =>
      existsSync(join(featureDir, relativePath))
    );
    expect(stillPresent).toStrictEqual([]);
  });
});
