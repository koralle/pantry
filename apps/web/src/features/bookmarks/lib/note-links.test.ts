import { describe, expect, test } from "vite-plus/test";

import { splitNoteLinks } from "./note-links";

describe(splitNoteLinks, () => {
  test("URL を含まないメモは 1 部にまとめる", () => {
    expect(splitNoteLinks("ただのメモ")).toStrictEqual([
      { isUrl: false, key: "ただのメモ#0", text: "ただのメモ" },
    ]);
  });

  test("本文中の URL を検出する", () => {
    expect(splitNoteLinks("X: https://x.com/a/status/1 を見て")).toStrictEqual([
      { isUrl: false, key: "X: #0", text: "X: " },
      {
        isUrl: true,
        key: "https://x.com/a/status/1#0",
        text: "https://x.com/a/status/1",
      },
      { isUrl: false, key: " を見て#0", text: " を見て" },
    ]);
  });

  test("メモ全体が URL の場合は URL 1 部だけになる", () => {
    expect(splitNoteLinks("https://example.com/post")).toStrictEqual([
      {
        isUrl: true,
        key: "https://example.com/post#0",
        text: "https://example.com/post",
      },
    ]);
  });

  test("空文字は空配列になる", () => {
    expect(splitNoteLinks("")).toStrictEqual([]);
  });
});
