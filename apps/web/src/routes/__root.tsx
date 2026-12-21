import "../index.css";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext } from "@tanstack/react-router";

import { RootDocument } from "../features/app-shell/components/root-document";
import { pageTitle } from "../features/navigation/lib/page-title";
import { FatalErrorScreen } from "../features/not-found/fatal-error-screen";
import { NotFoundScreen } from "../features/not-found/not-found-screen";
import { fatalScreen } from "../features/not-found/not-found-screen/styles";

export const Route = createRootRouteWithContext<{
  readonly queryClient: QueryClient;
}>()({
  // 画面ごとの title は各ルートの head が上書きする。ここはフォールバック。
  head: () => pageTitle(),
  errorComponent: () => <FatalErrorScreen />,
  notFoundComponent: () => (
    <div className={fatalScreen}>
      <NotFoundScreen />
    </div>
  ),
  shellComponent: RootDocument,
});
