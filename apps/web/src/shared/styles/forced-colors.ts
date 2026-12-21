/**
 * @file forced-colors.ts
 *
 * Input:    -（Panda の style object）
 * Output:   強制カラーモード用のフォーカス輪郭
 * Position: focus-within で枠色・box-shadow だけに頼っているボックスへ差し込む
 */

/**
 * 強制カラーモード（Windows ハイコントラスト等）は box-shadow を落とし、枠色も
 * パレットに潰すため、`border-color` + `box-shadow` だけの focus-within では
 * フォーカスが見えなくなる。輪郭で示す。
 */
export const forcedColorsFocusRing = {
  "@media (forced-colors: active)": {
    outline: "2px solid Highlight",
    outlineOffset: "1px",
  },
};
