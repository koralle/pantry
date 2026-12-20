import type { BookmarkUrl } from "@pantry/domain/bookmark";
import type React from "react";
import { useRef, useState } from "react";

import type { UpdateBookmarkFailureCode } from "../../lib/errors/update-bookmark-failure";
import type { CreateTagFromPickerAction } from "../../lib/tag-picker/execute-create-tag-from-picker";
import type { TagCandidate } from "../bookmark-tag-picker";
import { buildUpdateBookmarkCommand } from "./bookmark-editor-command";
import { mapUpdateBookmarkFailure } from "./bookmark-editor-error";
import { BookmarkForm } from "./bookmark-form";
import type {
  BookmarkEditorError,
  BookmarkFormFieldKey,
  BookmarkFormSubmitValues,
  BookmarkTitleFetchAction,
} from "./bookmark-form";

export type { BookmarkTitleFetchAction } from "./bookmark-form";

/**
 * 編集画面に必要な projection。wire 上の plain な形を保ち、
 * Domain の branded 型はこの画面では再組み立てしない。
 */
export interface BookmarkEditorData {
  readonly bookmarkId: string;
  readonly version: number;
  readonly url: string;
  readonly title: string;
  readonly note: string | null;
  readonly tagIds: readonly number[];
}

export interface UpdateBookmarkCommand {
  readonly bookmarkId: string;
  readonly expectedVersion: number;
  readonly url: BookmarkUrl;
  readonly title: BookmarkFormSubmitValues["title"];
  readonly note: BookmarkFormSubmitValues["note"];
  readonly tagIds: readonly number[];
}

export type BookmarkEditorSubmitResult =
  | {
      readonly ok: true;
      readonly bookmarkId: string;
      readonly version: number | undefined;
    }
  | {
      readonly ok: false;
      readonly failureCode: UpdateBookmarkFailureCode | null;
    };

export interface BookmarkEditorProps {
  readonly initialData: BookmarkEditorData;
  readonly onUpdateBookmark: (
    command: UpdateBookmarkCommand
  ) => Promise<BookmarkEditorSubmitResult>;
  readonly onCompleted: (bookmarkId: string) => Promise<void>;
  readonly fetchTitleAction: BookmarkTitleFetchAction;
  readonly tagCandidates: readonly TagCandidate[];
  readonly tagsReady: boolean;
  readonly createTagAction: CreateTagFromPickerAction;
  readonly heading: string;
  readonly footer?: React.ReactNode;
}

/**
 * BookmarkEditor は編集操作のオーケストレーター。
 * oRPC / Router / DB を直接 import せず、依存を props で注入する。
 * Storybook では fake port に差し替えて画面状態を再現できる。
 */
export const BookmarkEditor = ({
  initialData,
  onUpdateBookmark,
  onCompleted,
  fetchTitleAction,
  tagCandidates,
  tagsReady,
  createTagAction,
  heading,
  footer,
}: BookmarkEditorProps) => {
  // 更新結果の server error は BookmarkEditor が唯一の所有者になる。
  // BookmarkForm へは表示用に serverError を渡し、Conform へはコピーしない。
  // これによって、Conform の validation error と server error のライフサイクルを
  // 分離でき、field の onChange から Conform と server それぞれの clear 経路が
  // 明確に分かれる。
  const [editorError, setEditorError] = useState<BookmarkEditorError | null>(
    null
  );
  // initialData.version は query 再取得で最新値へ変わるため、保存時の
  // expectedVersion は ref で保持し、保存成功時だけを進める。query の再取得値へ
  // 追従させると、古い下書きを最新 version とともに保存できてしまう。
  const expectedVersion = useRef(initialData.version);

  const clearFormFieldError = (field: BookmarkFormFieldKey) => {
    // BookmarkForm の field 入力変更に応じて、対応する server field error だけを取り除く。
    // Summary と他 field は残す。所有者が Editor 側なので、
    // BookmarkForm から Conform を触らずに済む。
    setEditorError((current) => {
      if (current === null || current.form === undefined) {
        return current;
      }
      const { fields } = current.form;
      if (fields === undefined || fields[field] === undefined) {
        return current;
      }
      const { [field]: _removed, ...rest } = fields;
      const nextFields = Object.keys(rest).length === 0 ? undefined : rest;
      const { fields: _fields, ...formWithoutFields } = current.form;
      const nextForm: BookmarkEditorError["form"] = {
        ...formWithoutFields,
        ...(nextFields === undefined ? {} : { fields: nextFields }),
      };
      const isFormEmpty =
        nextForm.summary === undefined &&
        nextForm.fields === undefined &&
        nextForm.action === undefined;
      return isFormEmpty ? {} : { form: nextForm };
    });
  };

  const handleSubmit = async (values: BookmarkFormSubmitValues) => {
    setEditorError(null);

    // OnUpdateBookmark と onCompleted のエラー境界を分離する。
    // Update が成功したあとに Navigation (onCompleted) が失敗しても、
    // それは「保存失敗」ではない (実データは保存済み)。
    // 保存済みであることを伝える安全なメッセージへ変換し、Conform の submit
    // Handler へ rejection を返して raw error を validation error にしない。
    const updateResult = await onUpdateBookmark({
      ...buildUpdateBookmarkCommand(initialData, values),
      expectedVersion: expectedVersion.current,
    });

    if (!updateResult.ok) {
      // FailureCode null は UNAUTHORIZED。redirect が進行中のため表示は何も出さない。
      if (updateResult.failureCode === "bookmark-version-conflict") {
        const failure = mapUpdateBookmarkFailure(updateResult.failureCode);
        setEditorError({
          form: {
            ...failure.form,
            action: {
              label: "最新を読み込む",
              onPress: () => {
                globalThis.location.reload();
              },
            },
          },
        });
      } else if (updateResult.failureCode !== null) {
        setEditorError(mapUpdateBookmarkFailure(updateResult.failureCode));
      }
      return;
    }

    // 旧 API は { id } だけを返すが、成功時は version が 1 進んでいる。
    // ここで進めないと、次の保存が自分で作った競合で 409 になる。
    expectedVersion.current =
      updateResult.version ?? expectedVersion.current + 1;

    try {
      await onCompleted(updateResult.bookmarkId);
    } catch {
      setEditorError({
        form: {
          summary: "保存は完了しましたが、画面の移動に失敗しました",
        },
      });
    }
  };

  return (
    <BookmarkForm
      initialValues={{
        note: initialData.note,
        tagIds: initialData.tagIds,
        title: initialData.title,
        url: initialData.url,
      }}
      heading={heading}
      footer={footer}
      serverError={editorError?.form ?? null}
      onClearFieldError={clearFormFieldError}
      submitLabel="変更を保存"
      pendingLabel="保存中…"
      onSubmit={handleSubmit}
      fetchTitleAction={fetchTitleAction}
      tagCandidates={tagCandidates}
      tagsReady={tagsReady}
      createTagAction={createTagAction}
    />
  );
};
