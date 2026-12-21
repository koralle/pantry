import { useSyncExternalStore } from "react";
import { css } from "styled-system/css";

import {
  isListShortcutEnabled,
  listShortcutEnabledOnServer,
  setListShortcutEnabled,
  subscribeListShortcut,
} from "../../lib/list/shortcut-preference";

const shortcutToggle = css({
  alignItems: "center",
  columnGap: "2",
  cursor: "pointer",
  display: "flex",
  fontSize: "sm",
  minBlockSize: "touch",
});

const shortcutNote = css({
  color: "fg.muted",
  fontSize: "xs",
  margin: "0",
  marginBlockStart: "1",
});

/**
 * 一覧の単一キーショートカット（j / k / n / t）の有効・無効。
 * WCAG 2.1.4 は文字キーのショートカットに「止める手段」を求めるので、ここで用意する。
 */
export const ListShortcutSetting = () => {
  // localStorage はサーバーに無いので、サーバー側は既定値（有効）を返す。
  const enabled = useSyncExternalStore(
    subscribeListShortcut,
    isListShortcutEnabled,
    listShortcutEnabledOnServer
  );

  return (
    <>
      <label className={shortcutToggle}>
        <input
          checked={enabled}
          name="list-shortcuts"
          onChange={(event) => {
            setListShortcutEnabled(event.currentTarget.checked);
          }}
          type="checkbox"
        />
        j / k / n / t のショートカットを有効にする
      </label>
      <p className={shortcutNote}>
        オフにしても、URL の貼り付けでクイック登録は開けます。
      </p>
    </>
  );
};
