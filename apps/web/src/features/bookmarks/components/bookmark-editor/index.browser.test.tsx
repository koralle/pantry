import "../../../../index.css";
import { describe, expect, test, vi } from "vite-plus/test";
import { render } from "vitest-browser-react";

import { BookmarkEditor } from "./index";
import type { BookmarkEditorProps } from "./index";

const bookmarkId = "019fae92-3bb0-78cd-b488-65ce0e26a001";

const initialData = {
  bookmarkId,
  note: null,
  tagIds: [],
  title: "Title",
  url: "https://example.com",
  version: 1,
} as const;

describe("BookmarkEditor (browser)", () => {
  test("expectedVersion は保存後の値へ進み、query 再取得では上書きしない", async () => {
    const onUpdateBookmark = vi
      .fn<BookmarkEditorProps["onUpdateBookmark"]>()
      .mockResolvedValue({ bookmarkId, ok: true, version: 2 });
    const firstCompletion = Promise.withResolvers<undefined>();
    const secondCompletion = Promise.withResolvers<undefined>();
    let completionCount = 0;
    const onCompleted = vi.fn<BookmarkEditorProps["onCompleted"]>(async () => {
      if (completionCount === 0) {
        firstCompletion.resolve(undefined);
      } else {
        secondCompletion.resolve(undefined);
      }
      completionCount += 1;
    });
    const props: BookmarkEditorProps = {
      createTagAction: async () => ({ status: "idle" }),
      fetchTitleAction: async () => ({ status: "idle" }),
      heading: "ブックマークを編集",
      initialData,
      onCompleted,
      onUpdateBookmark,
      tagCandidates: [],
      tagsReady: true,
    };

    const screen = await render(<BookmarkEditor {...props} />);
    await screen.getByRole("button", { name: "変更を保存" }).click();
    await firstCompletion.promise;
    expect(onUpdateBookmark.mock.calls[0]?.[0].expectedVersion).toBe(1);

    await screen.rerender(
      <BookmarkEditor {...props} initialData={{ ...initialData, version: 3 }} />
    );
    await screen.getByRole("button", { name: "変更を保存" }).click();
    await secondCompletion.promise;

    // 1 回目の保存で得た version 2 を使い、再取得で来た version 3 は使わない。
    expect(onUpdateBookmark.mock.calls[1]?.[0].expectedVersion).toBe(2);
  });

  test("version を返さない旧 API では expectedVersion を 1 進める", async () => {
    const onUpdateBookmark = vi
      .fn<BookmarkEditorProps["onUpdateBookmark"]>()
      .mockResolvedValue({ bookmarkId, ok: true, version: undefined });
    const firstCompletion = Promise.withResolvers<undefined>();
    const secondCompletion = Promise.withResolvers<undefined>();
    let completionCount = 0;
    const props: BookmarkEditorProps = {
      createTagAction: async () => ({ status: "idle" }),
      fetchTitleAction: async () => ({ status: "idle" }),
      heading: "ブックマークを編集",
      initialData,
      onCompleted: async () => {
        if (completionCount === 0) {
          firstCompletion.resolve(undefined);
        } else {
          secondCompletion.resolve(undefined);
        }
        completionCount += 1;
      },
      onUpdateBookmark,
      tagCandidates: [],
      tagsReady: true,
    };

    const screen = await render(<BookmarkEditor {...props} />);
    await screen.getByRole("button", { name: "変更を保存" }).click();
    await firstCompletion.promise;
    await screen.rerender(
      <BookmarkEditor {...props} initialData={{ ...initialData, version: 3 }} />
    );
    await screen.getByRole("button", { name: "変更を保存" }).click();
    await secondCompletion.promise;

    expect(onUpdateBookmark.mock.calls[0]?.[0].expectedVersion).toBe(1);
    expect(onUpdateBookmark.mock.calls[1]?.[0].expectedVersion).toBe(2);
  });

  test("更新競合では最新を読み込む action を表示し、入力変更後も残す", async () => {
    const onUpdateBookmark = vi.fn<BookmarkEditorProps["onUpdateBookmark"]>(
      async () => ({
        failureCode: "bookmark-version-conflict",
        ok: false,
      })
    );
    const props: BookmarkEditorProps = {
      createTagAction: async () => ({ status: "idle" }),
      fetchTitleAction: async () => ({ status: "idle" }),
      heading: "ブックマークを編集",
      initialData,
      onCompleted: async () => {},
      onUpdateBookmark,
      tagCandidates: [],
      tagsReady: true,
    };

    const screen = await render(<BookmarkEditor {...props} />);
    await screen.getByRole("button", { name: "変更を保存" }).click();
    const action = screen.getByRole("button", { name: "最新を読み込む" });
    await expect.element(action).toBeVisible();

    await screen.getByLabelText(/URL/u).fill("https://example.com/changed");

    await expect.element(screen.getByRole("alert")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "最新を読み込む" }))
      .toBeVisible();
  });
});
