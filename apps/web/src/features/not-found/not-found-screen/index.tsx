import { Link } from "@tanstack/react-router";
import { ArrowLeft, Compass } from "lucide-react";
import { cx } from "styled-system/css";

import { button } from "../../../shared/components/styled-button/styles";
import { defaultBookmarkSearch } from "../../navigation/lib/bookmark-search";
import {
  stateActions,
  stateCenter,
  stateCode,
  stateIcon,
  stateIconMute,
  stateSub,
  stateTitle,
} from "./styles";

/** シェル内404。存在しないパス・削除済みブックマークの着地先。 */
export const NotFoundScreen = () => (
  <div className={stateCenter}>
    <p className={stateCode}>404</p>
    <span className={cx(stateIcon, stateIconMute)}>
      <Compass size={26} aria-hidden />
    </span>
    {/* 画面の見出し。読み上げでページ名が分かるように h1 にする。 */}
    <h1 className={stateTitle}>ページが見つかりません</h1>
    <p className={stateSub}>
      URLが間違っているか、ページが移動・削除された可能性があります。
    </p>
    <div className={stateActions}>
      {/* 見た目はボタン。StyledLink の `visual` は文字リンク用の色を持つため、
          アクセントの面ボタンには button レシピを当てた Link を使う。 */}
      <Link
        className={button({ size: "sm", visual: "accent" })}
        search={defaultBookmarkSearch}
        to="/bookmarks"
      >
        <ArrowLeft aria-hidden size={14} /> 一覧へ戻る
      </Link>
    </div>
  </div>
);
