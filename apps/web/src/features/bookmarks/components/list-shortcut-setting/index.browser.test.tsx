import { afterEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { ListShortcutSetting } from ".";
import {
  isListShortcutEnabled,
  setListShortcutEnabled,
} from "../../lib/list/shortcut-preference";

const reset = () => {
  setListShortcutEnabled(true);
  localStorage.clear();
};

describe("ListShortcutSetting (browser)", () => {
  afterEach(() => {
    reset();
  });

  test("チェックを外すとショートカットが無効になり、保存される", async () => {
    const screen = await render(<ListShortcutSetting />);
    const checkbox = screen.getByRole("checkbox", {
      name: "j / k / n / t のショートカットを有効にする",
    });
    await expect.element(checkbox).toBeChecked();

    await userEvent.click(checkbox);

    await expect.element(checkbox).not.toBeChecked();
    expect(isListShortcutEnabled()).toBe(false);
    expect(localStorage.getItem("pantry:list-shortcuts")).toBe("off");
  });

  test("もう一度チェックすると有効に戻る", async () => {
    setListShortcutEnabled(false);
    const screen = await render(<ListShortcutSetting />);
    const checkbox = screen.getByRole("checkbox", {
      name: "j / k / n / t のショートカットを有効にする",
    });
    await expect.element(checkbox).not.toBeChecked();

    await userEvent.click(checkbox);

    await expect.element(checkbox).toBeChecked();
    expect(isListShortcutEnabled()).toBe(true);
    expect(localStorage.getItem("pantry:list-shortcuts")).toBeNull();
  });
});
