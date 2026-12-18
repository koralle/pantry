import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vite-plus/test";

const srcDir = join(import.meta.dirname, "../../../..");

function readSource(relativePath: string): string {
  return readFileSync(join(srcDir, relativePath), "utf-8");
}

describe("bookmark list query ownership", () => {
  const factoryConsumers = [
    "routes/_protected/bookmarks/index.tsx",
    "features/bookmarks/hooks/use-bookmark-list-pagination.ts",
  ];
  const uiConsumers = [
    ...factoryConsumers,
    "features/bookmarks/components/bookmark-list-results.tsx",
  ];

  test("全 consumer が同じ options 工場を使う", () => {
    for (const path of factoryConsumers) {
      expect(readSource(path)).toContain("bookmarkListQueryOptions(");
    }
  });

  test("旧 Server Function と offset fetchQuery は戻らない", () => {
    for (const path of uiConsumers) {
      const source = readSource(path);
      expect(source).not.toContain("fetch-bookmarks");
      expect(source).not.toContain("fetchBookmarks");
      expect(source).not.toContain("queryClient.fetchQuery");
      expect(source).not.toContain("offset: items.length");
    }
  });

  test("load-more は Infinite Query の次ページ取得を使う", () => {
    const source = readSource(factoryConsumers[1] ?? "");
    expect(source).toContain("useSuspenseInfiniteQuery");
    expect(source).toContain("fetchNextPage");
  });

  test("options 工場だけが orpc.bookmarks.list を知る", () => {
    const helper = readSource(
      "features/bookmarks/lib/queries/bookmark-list-query-options.ts"
    );
    expect(helper).toContain("orpc.bookmarks.list.infiniteOptions");

    for (const path of uiConsumers) {
      expect(readSource(path)).not.toContain("orpc.bookmarks.list");
    }
  });

  test("一覧復帰のために staleTime Infinity と mutation 時の removeQueries を使う", () => {
    const helper = readSource(
      "features/bookmarks/lib/queries/bookmark-list-query-options.ts"
    );
    expect(helper).toContain("Number.POSITIVE_INFINITY");
    expect(helper).not.toContain("refetchOnWindowFocus");
    expect(helper).not.toContain("refetchOnReconnect");
    expect(helper).not.toContain("refetchOnMount");
    expect(
      readSource("features/bookmarks/lib/queries/reset-bookmark-list-cache.ts")
    ).toContain("removeQueries");
  });

  test("query options 工場が BookmarkSearchSchema を受け、tags を tagNames へ写す", () => {
    const helper = readSource(
      "features/bookmarks/lib/queries/bookmark-list-query-options.ts"
    );
    expect(helper).toContain("search: BookmarkSearchSchema");
    expect(helper).toContain("tagNames");
    expect(helper).not.toContain("BookmarkListQueryInput");
  });

  test("loader と hook は search を工場へそのまま渡す", () => {
    const hook = readSource(
      "features/bookmarks/hooks/use-bookmark-list-pagination.ts"
    );
    expect(hook).toContain("bookmarkListQueryOptions(search)");
    expect(hook).not.toContain("searchToQueryInput");
    expect(hook).not.toContain("tagNames");

    const index = readSource("routes/_protected/bookmarks/index.tsx");
    expect(index).toContain("loaderDeps: ({ search }) => search");
    expect(index).not.toContain("bookmarkListLoaderDeps");
  });

  test("一覧条件の React key は join 区切り文字列を使わない", () => {
    const screen = readSource(
      "features/bookmarks/components/bookmark-list-screen.tsx"
    );
    expect(screen).toContain("bookmarkListSearchIdentity");
    expect(screen).not.toContain("join(',')");
    expect(screen).not.toContain("join('|')");
  });

  test("一覧条件の正本は bookmarkListSearchIdentity だけ", () => {
    const session = readSource(
      "features/bookmarks/lib/list/bookmark-list-scroll-session.ts"
    );
    expect(session).toContain("bookmarkListSearchIdentity");
    expect(session).not.toContain("bookmarkListSearchEquals");
    expect(session).not.toContain("tagsEqual");
  });

  test("scroll effect は search identity を dependency にする", () => {
    const hook = readSource(
      "features/bookmarks/hooks/use-bookmark-list-pagination.ts"
    );
    expect(hook).toContain("bookmarkListSearchIdentity");
    expect(hook).toContain("[searchIdentity]");
    expect(hook).not.toMatch(/searchRef|useRef|bookmarkListSearchEquals/u);
  });

  test("scroll 位置の復元は search identity に紐づく要素で行う", () => {
    const hook = readSource(
      "features/bookmarks/hooks/use-bookmark-list-pagination.ts"
    );
    expect(hook).toContain("rememberBookmarkListScroll(searchIdentity,");
    expect(hook).toContain("consumeBookmarkListScroll(searchIdentity)");
    expect(hook).toContain('document.querySelector("[data-list-scroll]")');
    expect(hook).toContain("scrollContainer.scrollTop");
    expect(hook).not.toContain("window.scroll");
  });

  test("protected main が一覧とルート遷移のスクロール領域になる", () => {
    const shellStyles = readSource("features/app-shell/styles.ts");
    expect(shellStyles).toContain('blockSize: "100dvh"');
    expect(shellStyles).toContain('minBlockSize: "0"');
    expect(shellStyles).toContain('overflowY: "auto"');

    const shell = readSource("app/layout.tsx");
    expect(shell).toContain('data-scroll-restoration-id="content"');
    expect(shell).toContain('id="content"');
  });

  test("ルート遷移の scrollToTop は #content を対象にする", () => {
    const router = readSource("router.tsx");
    expect(router).toContain('scrollToTopSelectors: ["#content"]');
  });

  test("BookmarkDetailSearch は schema から導出し listDefaults を持たない", () => {
    const search = readSource("features/navigation/lib/bookmark-search.ts");
    expect(search).toContain("export type BookmarkDetailSearch");
    expect(search).toContain("typeof bookmarkDetailSearchSchema");

    const builders = readSource(
      "features/navigation/lib/bookmark-search-builders.ts"
    );
    expect(builders).not.toContain("const listDefaults");
    expect(builders).not.toContain("export type BookmarkDetailSearch = {");
    expect(builders).toContain("defaultBookmarkSearch");
  });
});
