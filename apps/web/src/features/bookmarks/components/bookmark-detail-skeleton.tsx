import { css } from "styled-system/css";
import { visuallyHidden } from "styled-system/patterns";

import {
  detailMetaList,
  detailMetaRow,
  detailPage,
  detailTop,
  detailWrap,
} from "../../../shared/styles/detail";
import { skeletonBar } from "../../../shared/styles/feedback";

const skeletonIcon = css({
  blockSize: "8",
  borderRadius: "box",
  flexShrink: "0",
  inlineSize: "8",
});

const skeletonDomainBar = css({
  blockSize: "3.5",
  inlineSize: "32",
});

const skeletonTitleBar1 = css({
  blockSize: "6",
  inlineSize: "85%",
  marginBlockStart: "5",
});

const skeletonTitleBar2 = css({
  blockSize: "6",
  inlineSize: "55%",
  marginBlockStart: "2.5",
});

const skeletonActsRow = css({
  columnGap: "2.5",
  display: "flex",
  marginBlockStart: "5",
});

const skeletonActPill = css({
  blockSize: "9",
  borderRadius: "box",
  inlineSize: "32",
});

const skeletonActPillSecondary = css({
  blockSize: "9",
  borderRadius: "box",
  inlineSize: "24",
});

const skeletonMetaBar = css({
  blockSize: "4",
  inlineSize: "70%",
});

const skeletonMetaBarShort = css({
  blockSize: "4",
  inlineSize: "40%",
});

export const BookmarkDetailSkeleton = () => (
  <div aria-busy="true" className={detailPage}>
    <output className={visuallyHidden()}>ブックマークを読み込み中…</output>
    <div aria-hidden className={detailWrap}>
      <div className={detailTop}>
        <span className={`${skeletonBar} ${skeletonIcon}`} />
        <span className={`${skeletonBar} ${skeletonDomainBar}`} />
      </div>
      <div className={`${skeletonBar} ${skeletonTitleBar1}`} />
      <div className={`${skeletonBar} ${skeletonTitleBar2}`} />
      <div className={skeletonActsRow}>
        <span className={`${skeletonBar} ${skeletonActPill}`} />
        <span className={`${skeletonBar} ${skeletonActPillSecondary}`} />
      </div>
      <div className={detailMetaList}>
        <div className={detailMetaRow}>
          <span className={`${skeletonBar} ${skeletonMetaBar}`} />
        </div>
        <div className={detailMetaRow}>
          <span className={`${skeletonBar} ${skeletonMetaBarShort}`} />
        </div>
        <div className={detailMetaRow}>
          <span className={`${skeletonBar} ${skeletonMetaBar}`} />
        </div>
      </div>
    </div>
  </div>
);
