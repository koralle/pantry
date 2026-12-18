import "../../../../index.css";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { render } from "vitest-browser-react";

import type { ImportRowResult } from "./index";
import { BookmarkImportScreen } from "./index";

const mocks = vi.hoisted(() => ({
  link: vi.fn<(props: { readonly to: string }) => undefined>(),
}));

vi.mock("@tanstack/react-router", () => ({ Link: mocks.link }));

/** 未解決の Promise を外から解決するための初期値。 */
const noop = (): void => {
  // 何もしない。release が差し替わる前に呼ばれることはない。
};

const pastedText = [
  "https://x.com/a/status/1",
  "https://x.com/b/status/2",
  "https://x.com/c/status/3",
  "https://x.com/d/status/4",
  // 入力内の重複。1件はスキップされる。
  "https://x.com/a/status/1",
].join("\n");

describe("BookmarkImportScreen (browser)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("貼り付けたURLを順に登録し、成功・スキップ・失敗の内訳を出す", async () => {
    const results: Record<string, ImportRowResult> = {
      "https://x.com/a/status/1": "created",
      "https://x.com/b/status/2": "created",
      "https://x.com/c/status/3": "duplicate",
      "https://x.com/d/status/4": "failed",
    };
    const onCreateBookmark = vi.fn<(url: string) => Promise<ImportRowResult>>(
      async (url) => results[url] ?? "failed"
    );
    const onImported = vi.fn<() => void>();

    const screen = await render(
      <BookmarkImportScreen
        onCreateBookmark={onCreateBookmark}
        onImported={onImported}
      />
    );

    await screen
      .getByRole("textbox", { name: "URLリスト（1行に1つ）" })
      .fill(pastedText);
    await screen.getByRole("button", { name: "4件を登録" }).click();

    await expect.element(screen.getByText("登録 2件")).toBeVisible();
    await expect
      .element(screen.getByText("スキップ（重複） 2件"))
      .toBeVisible();
    await expect.element(screen.getByText("失敗 1件")).toBeVisible();
    await expect
      .element(screen.getByText("https://x.com/d/status/4"))
      .toBeVisible();
    // 読み上げ用の文は視覚サマリと同じ内容を1文で出す。
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("登録 2件、スキップ（重複） 2件、失敗 1件", {
        normalizeWhitespace: true,
      });

    expect(onCreateBookmark.mock.calls).toStrictEqual([
      ["https://x.com/a/status/1"],
      ["https://x.com/b/status/2"],
      ["https://x.com/c/status/3"],
      ["https://x.com/d/status/4"],
    ]);
    expect(onImported).toHaveBeenCalledOnce();
    expect(mocks.link.mock.calls[0]?.[0].to).toBe("/bookmarks");
  });

  test("未認証になったら残りを送らずに中断する", async () => {
    const onCreateBookmark = vi.fn<(url: string) => Promise<ImportRowResult>>(
      async () => "unauthorized"
    );
    const onImported = vi.fn<() => void>();

    const screen = await render(
      <BookmarkImportScreen
        onCreateBookmark={onCreateBookmark}
        onImported={onImported}
      />
    );

    await screen
      .getByRole("textbox", { name: "URLリスト（1行に1つ）" })
      .fill(pastedText);
    await screen.getByRole("button", { name: "4件を登録" }).click();

    await expect
      .element(
        screen.getByText(
          "セッションが切れたため中断しました。サインインし直してください"
        )
      )
      .toBeVisible();
    await expect.element(screen.getByText("未処理 4件")).toBeVisible();
    expect(onCreateBookmark).toHaveBeenCalledOnce();
    expect(onImported).not.toHaveBeenCalled();
  });

  test("中止すると未処理件数を出して止まる", async () => {
    let release: (result: ImportRowResult) => void = noop;
    const onCreateBookmark = vi.fn<(url: string) => Promise<ImportRowResult>>(
      async () =>
        await new Promise<ImportRowResult>((resolve) => {
          release = resolve;
        })
    );
    const onImported = vi.fn<() => void>();

    const screen = await render(
      <BookmarkImportScreen
        onCreateBookmark={onCreateBookmark}
        onImported={onImported}
      />
    );

    await screen
      .getByRole("textbox", { name: "URLリスト（1行に1つ）" })
      .fill(pastedText);
    await screen.getByRole("button", { name: "4件を登録" }).click();
    // 送信ボタンが無効化されてフォーカスが落ちるので、止められる場所へ移す。
    await expect
      .element(screen.getByRole("button", { name: "中止" }))
      .toHaveFocus();
    await screen.getByRole("button", { name: "中止" }).click();
    release("created");

    await expect.element(screen.getByText("中止しました")).toBeVisible();
    await expect.element(screen.getByText("登録 1件")).toBeVisible();
    await expect.element(screen.getByText("未処理 3件")).toBeVisible();
    expect(onCreateBookmark).toHaveBeenCalledOnce();
  });

  test("URLが1件も無いあいだは登録ボタンを押せない", async () => {
    const onCreateBookmark = vi.fn<(url: string) => Promise<ImportRowResult>>(
      async () => "created"
    );

    const screen = await render(
      <BookmarkImportScreen
        onCreateBookmark={onCreateBookmark}
        onImported={() => null}
      />
    );

    await expect
      .element(screen.getByRole("button", { name: "0件を登録" }))
      .toBeDisabled();
  });
});
