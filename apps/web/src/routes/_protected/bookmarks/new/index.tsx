import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Layout } from "../../../../app/layout";
import { WorkbenchBar } from "../../../../features/app-shell/components/workbench-bar";
import { workbenchScreen } from "../../../../features/app-shell/styles";
import { BookmarkForm } from "../../../../features/bookmarks/components/bookmark-editor/bookmark-form";
import type {
  BookmarkFormServerError,
  BookmarkFormSubmitValues,
} from "../../../../features/bookmarks/components/bookmark-editor/bookmark-form";
import { buildNewBookmarkCommand } from "../../../../features/bookmarks/components/new-bookmark-command";
import { mapCreateBookmarkFailure } from "../../../../features/bookmarks/lib/errors/get-create-bookmark-error-message";
import { bookmarkTitleFetchAction } from "../../../../features/bookmarks/lib/queries/bookmark-title-fetch-action";
import { refreshAfterBookmarkMutation } from "../../../../features/bookmarks/lib/queries/refresh-after-bookmark-mutation";
import { createTagFromPickerAction } from "../../../../features/bookmarks/lib/tag-picker/create-tag-from-picker-action";
import { bookmarkDetailSearchSchema } from "../../../../features/navigation/lib/bookmark-search";
import { listSearchFromDetail } from "../../../../features/navigation/lib/bookmark-search-builders";
import { pageTitle } from "../../../../features/navigation/lib/page-title";
import { orpc } from "../../../../rpc/client/query";
import { button } from "../../../../shared/components/styled-button/styles";
import { formWrap } from "../../../../shared/styles/form-screen";

const fetchTitleAction = bookmarkTitleFetchAction;

export const Route = createFileRoute("/_protected/bookmarks/new/")({
  validateSearch: bookmarkDetailSearchSchema,
  head: () => pageTitle("ブックマークを登録"),
  component: RouteComponent,
});

function RouteComponent() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const listSearch = listSearchFromDetail(search);
  const [serverError, setServerError] =
    useState<BookmarkFormServerError | null>(null);
  const shelfQuery = useQuery(
    orpc.tags.shelf.queryOptions({ staleTime: 5000 })
  );
  const createTagAction = useMemo(
    () => createTagFromPickerAction({ queryClient, router }),
    [queryClient, router]
  );
  const mutation = useMutation(
    orpc.bookmarks.create.mutationOptions({
      onSuccess: () => {
        refreshAfterBookmarkMutation(router, queryClient, "CreateBookmark");
      },
    })
  );

  async function handleSubmit(values: BookmarkFormSubmitValues) {
    setServerError(null);

    let id: string;
    try {
      const created = await mutation.mutateAsync(
        buildNewBookmarkCommand({
          url: values.url,
          title: values.title,
          note: values.note,
          tagIds: values.tagIds,
        })
      );
      ({ id } = created);
    } catch (error: unknown) {
      const formError = mapCreateBookmarkFailure(error);
      if (formError !== null) {
        setServerError(formError);
      }
      return;
    }

    try {
      await navigate({
        to: "/bookmarks/$id",
        params: { id },
        search,
        state: { newBookmarkCreated: true },
      });
    } catch {
      setServerError({
        summary: "保存は完了しましたが、画面の移動に失敗しました",
      });
    }
  }

  return (
    <Layout
      renderBottomTab={() => null}
      renderHeader={() => (
        <WorkbenchBar
          backTo="/bookmarks"
          backSearch={listSearch}
          backLabel="一覧へ戻る"
          mobileBackLabel="キャンセル"
          title="登録"
        />
      )}
      renderSideBar={() => null}
    >
      <div className={workbenchScreen}>
        <div className={formWrap}>
          <BookmarkForm
            initialValues={{ url: "", title: "", note: null }}
            heading="ブックマークを登録"
            footer={
              <Link
                className={button({ visual: "ghost" })}
                to="/bookmarks"
                search={listSearch}
              >
                キャンセル
              </Link>
            }
            serverError={serverError}
            submitLabel="登録する"
            pendingLabel="保存中…"
            onSubmit={handleSubmit}
            fetchTitleAction={fetchTitleAction}
            tagCandidates={shelfQuery.data ?? []}
            tagsReady={shelfQuery.isSuccess}
            createTagAction={createTagAction}
          />
        </div>
      </div>
    </Layout>
  );
}
