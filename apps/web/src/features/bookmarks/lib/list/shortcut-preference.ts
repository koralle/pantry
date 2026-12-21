/**
 * @file shortcut-preference.ts
 *
 * Input:    localStorage（`pantry:list-shortcuts`）
 * Output:   一覧の単一キーショートカット（j/k/n/t）の有効・無効
 * Position: use-list-keyboard の入力と、設定画面のトグルが共有する設定値
 */

/** 既定は有効。`off` が保存されているときだけ無効にする。 */
const STORAGE_KEY = "pantry:list-shortcuts";
const DISABLED_VALUE = "off";
const DEFAULT_ENABLED = true;

/** Worker（`globalThis.localStorage` が無い）でも落ちないようにする。 */
const storage = (): Storage | null => globalThis.localStorage ?? null;

const enabledFromStorage = (): boolean => {
  try {
    return storage()?.getItem(STORAGE_KEY) !== DISABLED_VALUE;
  } catch {
    return DEFAULT_ENABLED;
  }
};

let enabled = enabledFromStorage();
const listeners = new Set<() => void>();

const notify = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

/**
 * WCAG 2.1.4（文字キーのショートカット）は、無効化・再割当・フォーカス時のみ有効の
 * いずれかを求める。ここは「無効化」の手段を設定画面に用意するための読み書き。
 * キー入力のたびに読むので、設定を変えても再レンダーを待たずに反映される。
 */
export const isListShortcutEnabled = (): boolean => enabled;

export const subscribeListShortcut = (onChange: () => void): (() => void) => {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
};

/** useSyncExternalStore のサーバー側スナップショット。SSR では既定値を返す。 */
export const listShortcutEnabledOnServer = (): boolean => DEFAULT_ENABLED;

/**
 * 他のタブで設定が変わったら、開いたままのタブのキャッシュと購読者を更新する。
 * storage イベントは値を書いたタブではなく、他のタブにだけ届く。
 * （Worker / Node / ブラウザのいずれの globalThis にも addEventListener がある。）
 */
globalThis.addEventListener("storage", (event) => {
  // key が null のときは clear()。どちらも保存値を読み直す。
  if (event.key !== null && event.key !== STORAGE_KEY) {
    return;
  }
  enabled = enabledFromStorage();
  notify();
});

export const setListShortcutEnabled = (next: boolean): void => {
  enabled = next;
  try {
    if (next) {
      storage()?.removeItem(STORAGE_KEY);
    } else {
      storage()?.setItem(STORAGE_KEY, DISABLED_VALUE);
    }
  } catch {
    // ストレージが使えない環境では、このセッションの間だけ設定が効く。
  }
  notify();
};
