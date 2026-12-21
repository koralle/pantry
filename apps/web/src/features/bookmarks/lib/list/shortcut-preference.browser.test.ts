import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  isListShortcutEnabled,
  setListShortcutEnabled,
  subscribeListShortcut,
} from "./shortcut-preference";

const reset = () => {
  setListShortcutEnabled(true);
  localStorage.clear();
};

describe("list shortcut preference", () => {
  afterEach(() => {
    reset();
  });

  test("既定では有効", () => {
    expect(isListShortcutEnabled()).toBe(true);
  });

  test("無効にすると設定が反映され、有効に戻せる", () => {
    setListShortcutEnabled(false);
    expect(isListShortcutEnabled()).toBe(false);

    setListShortcutEnabled(true);
    expect(isListShortcutEnabled()).toBe(true);
  });

  test("変更は購読者へ通知され、解除後は通知しない", () => {
    const onChange = vi.fn<() => void>();
    const unsubscribe = subscribeListShortcut(onChange);

    setListShortcutEnabled(false);
    expect(onChange).toHaveBeenCalledOnce();

    unsubscribe();
    setListShortcutEnabled(true);
    expect(onChange).toHaveBeenCalledOnce();
  });
});
