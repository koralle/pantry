import { css } from "styled-system/css";

/** 複数行の URL を貼る欄。共有の `noteBox` より高く取る。 */
export const importBox = css({
  alignItems: "stretch",
  minBlockSize: "[14rem]",
});

export const importCount = css({
  color: "fg.muted",
  fontSize: "2xs",
  margin: "0",
});

/** 実行後の内訳。成功・スキップ・失敗を1行ずつ並べる。 */
export const importSummary = css({
  background: "surface.muted",
  borderColor: "border.default",
  borderRadius: "sheet",
  borderStyle: "solid",
  borderWidth: "thin",
  display: "flex",
  flexDirection: "column",
  fontSize: "xs",
  margin: "0",
  paddingBlock: "2.5",
  paddingInline: "3",
  rowGap: "1",
});

export const importFailedUrls = css({
  color: "fg.muted",
  fontSize: "2xs",
  margin: "0",
  maxBlockSize: "[8rem]",
  overflowY: "auto",
  paddingInlineStart: "4",
});
