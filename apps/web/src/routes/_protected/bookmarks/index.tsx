import { noop } from "@tanstack/react-query";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { createFileRoute, ErrorComponent } from "@tanstack/react-router";

import { AppHeader } from "../../../app/header";
import { Layout } from "../../../app/layout";
import { SideBar } from "../../../app/sidebar";
import { BottomTabs } from "../../../features/app-shell/components/bottom-tabs";
import { BookmarkList } from "../../../features/bookmarks/components/bookmark-list-screen";
import { bookmarkListTitle } from "../../../features/bookmarks/lib/list/bookmark-list-title";
import { bookmarkListQueryOptions } from "../../../features/bookmarks/lib/queries/bookmark-list-query-options";
import { listColumn } from "../../../features/bookmarks/styles";
import { validateBookmarkSearch } from "../../../features/navigation/lib/bookmark-search";
import { pageTitle } from "../../../features/navigation/lib/page-title";
import { PantryMotion } from "../../../shared/components/pantry-motion";

export const Route = createFileRoute("/_protected/bookmarks/")({
  validateSearch: validateBookmarkSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps, context }) => {
    void context.queryClient
      .infiniteQuery(bookmarkListQueryOptions(deps))
      .catch(noop);
  },
  // 一覧は view とタグ絞り込みで中身が変わるので、絞り込み後の見出しを title にする。
  head: ({ match }) => pageTitle(bookmarkListTitle(match.search)),
  component: RouteComponent,
  errorComponent: BookmarkPageFallbackComponent,
});

function BookmarkPageFallbackComponent({ error }: ErrorComponentProps) {
  return (
    <Layout
      renderHeader={() => <AppHeader />}
      renderSideBar={() => <SideBar />}
      renderBottomTab={() => <BottomTabs />}
    >
      <ErrorComponent error={error} />
    </Layout>
  );
}

function RouteComponent() {
  const search = Route.useSearch();

  return (
    <Layout
      renderBottomTab={() => <BottomTabs />}
      renderHeader={() => <AppHeader />}
      renderSideBar={() => <SideBar />}
    >
      <PantryMotion className={listColumn} kind="fade-up">
        <BookmarkList search={search} />
      </PantryMotion>
    </Layout>
  );
}
