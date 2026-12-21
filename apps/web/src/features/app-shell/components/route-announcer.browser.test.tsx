import { afterEach, describe, expect, test } from "vite-plus/test";
import { render } from "vitest-browser-react";

import { RouteAnnouncer } from "./route-announcer";

const liveText = (): string =>
  document.querySelector("p[aria-live='polite']")?.textContent ?? "";

const originalTitle = document.title;

describe("RouteAnnouncer (browser)", () => {
  afterEach(() => {
    document.title = originalTitle;
  });

  test("画面名が変わると live region で通知する", async () => {
    document.title = "タグ | Pantry";
    await render(<RouteAnnouncer />);
    expect(liveText()).toBe("");

    document.title = "アカウント | Pantry";

    // 落ち着くまで待ってから通知するので、少し遅れて反映される。
    await expect.poll(liveText, { timeout: 2000 }).toBe("アカウント | Pantry");
  });

  test("続けて変わったときは最後の画面名だけを通知する", async () => {
    document.title = "ブックマーク | Pantry";
    await render(<RouteAnnouncer />);

    // head の汎用名 → データ取得後の名前、のような連続した書き換え。
    document.title = "ブックマーク | Pantry（詳細）";
    document.title = "GitHub CLI で issue と PR を行き来する | Pantry";

    await expect
      .poll(liveText, { timeout: 2000 })
      .toBe("GitHub CLI で issue と PR を行き来する | Pantry");
  });
});
