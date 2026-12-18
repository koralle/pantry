import { describe, expect, test } from "vite-plus/test";

import { scanImportUrls } from "./parse-import-urls";

describe(scanImportUrls, () => {
  test("1行1URLを取り出し、空行は無視する", () => {
    const scan = scanImportUrls(
      ["https://x.com/a/status/1", "", "  https://example.com/b  "].join("\n")
    );

    expect(scan).toStrictEqual({
      accepted: ["https://x.com/a/status/1", "https://example.com/b"],
      duplicateCount: 0,
      invalidCount: 0,
    });
  });

  test("同じURLの2行目以降は重複として数える", () => {
    const scan = scanImportUrls(
      [
        "https://x.com/a/status/1",
        "https://example.com/b",
        "https://x.com/a/status/1",
      ].join("\n")
    );

    expect(scan.accepted).toStrictEqual([
      "https://x.com/a/status/1",
      "https://example.com/b",
    ]);
    expect(scan.duplicateCount).toBe(1);
  });

  test("URLを含む行からはURLだけを拾う", () => {
    const scan = scanImportUrls(
      "1. https://x.com/a/status/1 （お気に入り）\n- (https://example.com/b)"
    );

    expect(scan.accepted).toStrictEqual([
      "https://x.com/a/status/1",
      "https://example.com/b",
    ]);
    expect(scan.invalidCount).toBe(0);
  });

  test("http と https 以外の行は URL 以外として数える", () => {
    const scan = scanImportUrls(
      ["https://example.com/a", "example.com/b", "ftp://example.com/c"].join(
        "\n"
      )
    );

    expect(scan.accepted).toStrictEqual(["https://example.com/a"]);
    expect(scan.invalidCount).toBe(2);
  });

  test("行末の句読点は URL に含めない", () => {
    const scan = scanImportUrls(
      [
        "https://x.com/a/status/1。",
        "https://example.com/b、",
        "https://example.com/c.",
      ].join("\n")
    );

    expect(scan.accepted).toStrictEqual([
      "https://x.com/a/status/1",
      "https://example.com/b",
      "https://example.com/c",
    ]);
    expect(scan.invalidCount).toBe(0);
  });

  test("空の入力は0件", () => {
    expect(scanImportUrls("  \n\n ")).toStrictEqual({
      accepted: [],
      duplicateCount: 0,
      invalidCount: 0,
    });
  });
});
