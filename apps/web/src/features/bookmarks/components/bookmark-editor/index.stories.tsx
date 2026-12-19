import {
  bookmarkIdSchema,
  bookmarkNoteValueSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
} from "@pantry/api-contract/schemas/bookmark-values";
import { tagIdSchema } from "@pantry/api-contract/schemas/tag-values";
import { expect, fn, userEvent, within } from "storybook/test";
import type { Mock } from "storybook/test";
import { styled } from "styled-system/jsx";
import { uuidv7 } from "uuidv7";
import * as v from "valibot";

import preview from "../../../../storybook/preview";
import { BookmarkEditor } from "./index";
import type { BookmarkEditorData, BookmarkTitleFetchAction } from "./index";

const bookmarkId = v.parse(bookmarkIdSchema, uuidv7());

const initialData: BookmarkEditorData = {
  bookmarkId,
  version: 1,
  note: v.parse(bookmarkNoteValueSchema, "メモ"),
  tagIds: [v.parse(tagIdSchema, 1)],
  title: v.parse(bookmarkTitleSchema, "Example Article"),
  url: v.parse(bookmarkUrlSchema, "https://example.com/article"),
};

const meta = preview.meta({
  component: BookmarkEditor,
  decorators: [
    (Story) => (
      <styled.div maxInlineSize="36rem">
        <Story />
      </styled.div>
    ),
  ],
  parameters: {
    layout: "padded",
  },
  title: "Components / BookmarkEditor",
});

export const Default = meta.story({
  name: "既定",
  args: {
    createTagAction: fn(async () => ({ status: "idle" as const })),
    fetchTitleAction: fn<BookmarkTitleFetchAction>(async () => ({
      status: "success",
      title: "取得したタイトル",
    })),
    heading: "ブックマークを編集",
    initialData,
    onCompleted: fn(async () => {}),
    onUpdateBookmark: fn(async () => ({
      bookmarkId,
      ok: true as const,
      version: 2,
    })),
    tagCandidates: [{ id: 1, name: "React", pinned: true, sortOrder: 0 }],
    tagsReady: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText("URL")).toHaveValue(
      String(initialData.url)
    );
    await expect(
      canvas.getByRole("button", { name: "Reactを外す" })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: "変更を保存" })
    ).toBeEnabled();
  },
});

export const UpdateHasDuplicateUrl = Default.extend({
  name: "URL重複で更新失敗",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: "duplicate-url" as const,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "同じ URL のブックマークが既にあります"
    );
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "この URL は既に登録されています"
    );
  },
});

export const UpdateHasVersionConflict = Default.extend({
  name: "更新競合で最新の読み込みを案内",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: "bookmark-version-conflict" as const,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "別の場所で更新されています"
    );
    await expect(
      canvas.getByRole("button", { name: "最新を読み込む" })
    ).toBeInTheDocument();
  },
});

export const UpdateHasUnexpectedError = Default.extend({
  name: "更新で予期しないエラー",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: "unexpected" as const,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "保存に失敗しました"
    );
  },
});

export const SessionExpiredShowsNoFormError = Default.extend({
  name: "セッション切れはフォームエラーを出さない",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: null,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    // UNAUTHORIZED は interceptor の redirect に任せるため、フォームエラーは出さない。
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
});

export const CompletionNavigationFails = Default.extend({
  name: "完了後の遷移失敗",
  args: {
    onCompleted: fn(async () => {
      throw new Error("navigation failed");
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "保存は完了しましたが、画面の移動に失敗しました"
    );
    await expect(
      canvas.queryByText("navigation failed")
    ).not.toBeInTheDocument();
  },
});

export const EditingUrlClearsUrlServerError = Default.extend({
  name: "URL編集でURLサーバーエラーを解除",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: "duplicate-url" as const,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    await expect(
      canvas.getByText("この URL は既に登録されています")
    ).toBeInTheDocument();

    await userEvent.type(canvas.getByLabelText("URL"), "-2");
    await expect(
      canvas.queryByText("この URL は既に登録されています")
    ).not.toBeInTheDocument();
  },
});

export const InvalidTagKeepsDraftAndAsksToRepick = Default.extend({
  name: "不正タグは下書き保持して再選択を促す",
  args: {
    onUpdateBookmark: fn(async () => ({
      failureCode: "invalid-tag" as const,
      ok: false as const,
    })),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "変更を保存" }));
    const alerts = canvas.getAllByRole("alert");
    await expect(alerts.length).toBeGreaterThanOrEqual(2);
    await expect(alerts[0]).toHaveTextContent("タグを選び直してください");
    await expect(
      canvas.getByRole("button", { name: "Reactを外す" })
    ).toBeInTheDocument();
    await expect(canvas.getByLabelText("URL")).toHaveValue(
      String(initialData.url)
    );
    const command = (args.onUpdateBookmark as Mock).mock.calls[0]?.[0];
    await expect(command?.tagIds).toEqual([1]);
  },
});
