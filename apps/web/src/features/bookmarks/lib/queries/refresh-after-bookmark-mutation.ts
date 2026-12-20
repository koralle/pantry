import type { QueryClient } from "@tanstack/react-query";

import { orpc } from "../../../../rpc/client/query";
import { resetBookmarkListCache } from "./reset-bookmark-list-cache";

/**
 * Mutation の成功と loader の再取得は別の成功条件。
 * invalidate を mutation の Promise に繋ぐと、書いたあとにフォームが失敗表示へ戻る。
 */
export const refreshAfterBookmarkMutation = (
  router: { invalidate: () => Promise<unknown> },
  queryClient: QueryClient,
  operation: string
): void => {
  resetBookmarkListCache(queryClient);
  // favorite / delete も version を進めるため、古い editor の expectedVersion を
  // 残さない。次に編集画面を開くときは最新の version を取り直す。
  queryClient.removeQueries({ queryKey: orpc.bookmarks.editor.key() });
  void router.invalidate().catch((error: unknown) => {
    console.error(`Failed to refresh route data after ${operation}`, error);
  });
};
