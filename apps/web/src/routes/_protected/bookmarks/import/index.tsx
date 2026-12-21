import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import { Layout } from "../../../../app/layout";
import { WorkbenchBar } from "../../../../features/app-shell/components/workbench-bar";
import { workbenchScreen } from "../../../../features/app-shell/styles";
import { BookmarkImportScreen } from "../../../../features/bookmarks/components/bookmark-import";
import type { ImportRowResult } from "../../../../features/bookmarks/components/bookmark-import";
import { buildNewBookmarkCommand } from "../../../../features/bookmarks/components/new-bookmark-command";
import { toImportRowResult } from "../../../../features/bookmarks/lib/errors/to-import-row-result";
import { refreshAfterBookmarkMutation } from "../../../../features/bookmarks/lib/queries/refresh-after-bookmark-mutation";
import { validateBookmarkSearch } from "../../../../features/navigation/lib/bookmark-search";
import { pageTitle } from "../../../../features/navigation/lib/page-title";
import { orpc } from "../../../../rpc/client/query";
import { formWrap } from "../../../../shared/styles/form-screen";

export const Route = createFileRoute("/_protected/bookmarks/import/")({
  validateSearch: validateBookmarkSearch,
  head: () => pageTitle("URLをまとめて登録"),
  component: RouteComponent,
});

function RouteComponent() {
  const search = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();
  // 一括登録では件数ぶん mutation を回すので、onSuccess の refresh は最後に1回だけ呼ぶ。
  const mutation = useMutation(orpc.bookmarks.create.mutationOptions());

  const handleCreateBookmark = async (
    url: string
  ): Promise<ImportRowResult> => {
    try {
      await mutation.mutateAsync(
        buildNewBookmarkCommand({ note: null, tagIds: [], title: url, url })
      );
      return "created";
    } catch (error: unknown) {
      return toImportRowResult(error);
    }
  };

  return (
    <Layout
      renderBottomTab={() => null}
      renderHeader={() => (
        <WorkbenchBar
          backLabel="一覧へ戻る"
          backSearch={search}
          backTo="/bookmarks"
          mobileBackLabel="キャンセル"
          title="一括登録"
        />
      )}
      renderSideBar={() => null}
    >
      <div className={workbenchScreen}>
        <div className={formWrap}>
          <BookmarkImportScreen
            onCreateBookmark={handleCreateBookmark}
            onImported={() => {
              refreshAfterBookmarkMutation(
                router,
                queryClient,
                "CreateBookmark"
              );
            }}
          />
        </div>
      </div>
    </Layout>
  );
}
