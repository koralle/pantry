import { css, cva } from "styled-system/css";

/** 詳細画面全体。shell main の中で縦スクロールを持つ。 */
export const detailPage = css({
  display: "flex",
  flex: "1",
  flexDirection: "column",
  minBlockSize: "0",
  overscrollBehavior: "contain",
  overflowY: "auto",
  paddingBlockEnd: "6",
});

/** 中央寄せの状態表示（Loading / Error / 未検出）用の余白いっぱいのコンテナ。 */
export const detailCenter = css({
  alignItems: "center",
  display: "flex",
  flex: "1",
  justifyContent: "center",
  padding: "6",
});

export const detailFlashRow = css({
  inlineSize: "100%",
  marginInline: "auto",
  maxInlineSize: "[48rem]",
  paddingBlockStart: "3",
  paddingInline: { base: "4", md: "6" },
});

export const detailBacklinkRow = css({
  inlineSize: "100%",
  marginInline: "auto",
  maxInlineSize: "[48rem]",
  paddingBlockStart: { base: "3", md: "5" },
  paddingInline: { base: "4", md: "6" },
});

export const backlink = css({
  "@media (hover: hover) and (pointer: fine)": {
    "&:hover": {
      background: "accent.subtle",
      color: "accent.solid",
    },
  },
  "@media (pointer: coarse)": {
    minBlockSize: "touch",
  },
  alignItems: "center",
  borderRadius: "full",
  color: "fg.muted",
  columnGap: "1.5",
  display: "inline-flex",
  fontSize: "xs",
  fontWeight: "medium",
  paddingBlock: "1",
  paddingInline: "2",
  marginInlineStart: "-2",
  textDecoration: "none",
  transitionDuration: "hover",
  transitionProperty: "background-color, color",
});

export const detailWrap = css({
  inlineSize: "100%",
  marginInline: "auto",
  maxInlineSize: "[48rem]",
  paddingBlock: { base: "3.5", md: "5" },
  paddingInline: { base: "4", md: "6" },
});

export const detailTop = css({
  alignItems: "center",
  columnGap: "3",
  display: "flex",
});

export const detailDomain = css({
  color: "fg.muted",
  fontFamily: "mono",
  fontSize: "xs",
  minInlineSize: "0",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export const detailTitle = css({
  color: "fg.default",
  fontSize: { base: "xl", md: "3xl" },
  fontWeight: "bold",
  letterSpacing: "tight",
  lineHeight: "1.35",
  marginBlockStart: "5",
  textWrap: "balance",
});

/** タイトル直下の主アクション（サイトを開く / 編集）。 */
export const detailActs = css({
  columnGap: "2.5",
  display: "flex",
  flexWrap: "wrap",
  marginBlockStart: "5",
  rowGap: "2.5",
});

/** URL / タグ / メモ / 作成 / 更新のラベル+値リスト。上の罫線で区切る。 */
export const detailMetaList = css({
  borderBlockStartColor: "border.default",
  borderBlockStartStyle: "solid",
  borderBlockStartWidth: "thin",
  margin: "0",
  marginBlockStart: "7",
});

export const detailMetaRow = css({
  borderBlockEndColor: "border.default",
  borderBlockEndStyle: "solid",
  borderBlockEndWidth: "thin",
  columnGap: "6",
  display: "flex",
  flexDirection: { base: "column", md: "row" },
  paddingBlock: "3.5",
  rowGap: "1.5",
});

export const detailMetaLabel = css({
  color: "fg.muted",
  flexShrink: "0",
  fontSize: "sm",
  fontWeight: "medium",
  inlineSize: { md: "[6rem]" },
  paddingBlockStart: { md: "0.5" },
});

export const detailMetaValue = css({
  flex: "1",
  margin: "0",
  minInlineSize: "0",
});

export const detailUrlRow = css({
  alignItems: "flex-start",
  columnGap: "2",
  display: "flex",
});

export const detailUrl = css({
  "@media (hover: hover) and (pointer: fine)": {
    "&:hover": {
      textDecoration: "underline",
    },
  },
  alignItems: "flex-start",
  color: "accent.solid",
  columnGap: "1.5",
  display: "inline-flex",
  flex: "1",
  fontFamily: "mono",
  fontSize: "sm",
  lineHeight: "body",
  minInlineSize: "0",
  textDecoration: "none",
  wordBreak: "break-all",
});

export const detailUrlIcon = css({
  flexShrink: "0",
  marginBlockStart: "1",
});

export const detailTags = css({
  columnGap: "1.5",
  display: "flex",
  flexWrap: "wrap",
  rowGap: "1.5",
  "& a": {
    display: "inline-flex",
    textDecoration: "none",
  },
});

export const detailNote = css({
  color: "fg.default",
  fontSize: { base: "sm", md: "base" },
  lineHeight: "relaxed",
  margin: "0",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
});

export const detailNoteLink = css({
  color: "accent.solid",
  textDecoration: "underline",
  textUnderlineOffset: "0.2em",
  wordBreak: "break-all",
});

export const detailDateValue = css({
  color: "fg.default",
  fontFamily: "mono",
  fontSize: "sm",
});

/** 削除を主アクションから分離する危険ゾーン。 */
export const detailDanger = css({
  alignItems: { base: "flex-start", md: "center" },
  borderBlockStartColor: "border.danger",
  borderBlockStartStyle: "solid",
  borderBlockStartWidth: "thin",
  columnGap: "4",
  display: "flex",
  flexDirection: { base: "column", md: "row" },
  justifyContent: "space-between",
  marginBlockStart: "8",
  paddingBlockStart: "5",
  rowGap: "3",
});

export const detailDangerText = css({
  minInlineSize: "0",
});

export const detailDangerHeading = css({
  color: "danger.solid",
  fontSize: "sm",
  fontWeight: "semibold",
  margin: "0",
});

export const detailDangerDescription = css({
  color: "fg.muted",
  fontSize: "xs",
  lineHeight: "body",
  margin: "0",
  marginBlockStart: "1",
});

/** お気に入りトグル。オフは輪郭スター、オンは塗りの amber。 */
export const starToggle = cva({
  base: {
    "@media (hover: hover) and (pointer: fine)": {
      "&:hover:not(:disabled)": {
        background: "surface.muted",
      },
    },
    "@media (pointer: coarse)": {
      minBlockSize: "touch",
      minInlineSize: "touch",
    },
    "@media (prefers-reduced-motion: no-preference)": {
      _active: {
        scale: "0.92",
      },
    },
    _disabled: {
      cursor: "wait",
      opacity: "0.6",
    },
    alignItems: "center",
    background: "transparent",
    borderRadius: "box",
    borderWidth: "none",
    color: "fg.muted",
    cursor: "pointer",
    display: "inline-flex",
    flexShrink: "0",
    justifyContent: "center",
    marginInlineStart: "auto",
    scale: "1",
    transitionDuration: "hover",
    transitionProperty: "scale, background-color, color",
    transitionTimingFunction: "press",
    blockSize: "[2rem]",
    inlineSize: "[2rem]",
  },
  defaultVariants: {
    on: false,
  },
  variants: {
    on: {
      false: {},
      true: {
        color: "star.solid",
      },
    },
  },
});
