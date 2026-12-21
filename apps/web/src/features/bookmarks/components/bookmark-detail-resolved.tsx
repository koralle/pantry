import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import type { BookmarkSearchSchema } from "../../navigation/lib/bookmark-search";
import { setPageTitle } from "../../navigation/lib/page-title";
import { bookmarkDetailQueryOptions } from "../lib/queries/bookmark-detail-query-options";
import { BookmarkDetailContent } from "./bookmark-detail-content";

export const BookmarkDetailResolved = ({
  id,
  listSearch,
}: {
  readonly id: string;
  readonly listSearch: BookmarkSearchSchema;
}) => {
  // Loader が prefetch した同じ query options を読む。未取得ならここで suspend する。
  const { data } = useSuspenseQuery(bookmarkDetailQueryOptions(id));

  // ルートの head は prefetch 時点で中身を知らないので汎用名を出す。データが届いたら
  // ブックマーク名に差し替える。invalidate で head が汎用名に戻るため、毎レンダー適用する。
  useEffect(() => {
    setPageTitle(data.title);
  });

  return <BookmarkDetailContent bookmark={data} listSearch={listSearch} />;
};
