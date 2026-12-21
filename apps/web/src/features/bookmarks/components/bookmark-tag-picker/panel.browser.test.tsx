import { describe, expect, test, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import type { NamedTag, TagCandidate } from "./lib";
import { TagPickerPanel } from "./panel";

const TAGS: TagCandidate[] = [
  { id: 1, name: "typescript", pinned: false, sortOrder: 0 },
  { id: 2, name: "react", pinned: false, sortOrder: 1 },
];

const setup = async () => {
  const onRequestClose = vi.fn<() => void>();
  const screen = await render(
    <TagPickerPanel
      isCreatingTag={false}
      onCreateTag={vi.fn<(name: string) => void>()}
      onQueryChange={vi.fn<(query: string) => void>()}
      onRequestClose={onRequestClose}
      onToggleTag={vi.fn<(tag: NamedTag) => void>()}
      query=""
      selectedTags={[]}
      tagCandidates={TAGS}
      tagsReady
    />
  );
  return { onRequestClose, screen };
};

describe("TagPickerPanel (browser)", () => {
  // 候補リストにフォーカスがあるときも Escape で閉じる（WAI-ARIA のダイアログ）。
  test("候補にフォーカスがある状態の Escape で閉じる", async () => {
    const { onRequestClose, screen } = await setup();

    const option = screen.getByRole("option", { name: /typescript/u });
    await userEvent.click(option);
    await expect.element(option).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(onRequestClose).toHaveBeenCalledOnce();
  });

  test("検索欄にフォーカスがある状態の Escape で閉じる", async () => {
    const { onRequestClose, screen } = await setup();

    const search = screen.getByRole("searchbox", { name: "タグを検索" });
    await userEvent.click(search);

    await userEvent.keyboard("{Escape}");
    expect(onRequestClose).toHaveBeenCalledOnce();
  });
});
