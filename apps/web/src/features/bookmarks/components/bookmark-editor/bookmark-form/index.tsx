import { getFormProps, useForm } from "@conform-to/react";
import { parseWithValibot } from "@conform-to/valibot";
import { Check } from "lucide-react";
import { useEffect, useRef, useTransition } from "react";

import { StyledButton } from "../../../../../shared/components/styled-button";
import {
  formCard,
  formFieldset,
  formFoot,
  formHeading,
} from "../../../../../shared/styles/form-screen";
import { srOnly } from "../../../../../shared/styles/sr-only";
import { BookmarkTagPicker } from "../../bookmark-tag-picker";
import { BookmarkFormFields, BookmarkFormNoteField } from "./fields";
import { bookmarkFormSchema } from "./schema";
import type { BookmarkFormOutput } from "./schema";
import { BookmarkFormSummary } from "./summary";
import type {
  BookmarkFormFieldKey,
  BookmarkFormProps,
  BookmarkFormServerError,
} from "./types";
import { useBookmarkTagDraft } from "./use-bookmark-tag-draft";
import { useBookmarkTitleFetch } from "./use-bookmark-title-fetch";

export { bookmarkFormSchema } from "./schema";

export type {
  BookmarkEditorError,
  BookmarkFormFieldKey,
  BookmarkFormInitialValues,
  BookmarkFormProps,
  BookmarkFormServerError,
  BookmarkFormSubmitValues,
  BookmarkTitleFetchAction,
} from "./types";
export type { BookmarkFormInput, BookmarkFormOutput } from "./schema";

const readFormValue = (formId: string, name: string): string => {
  const formElement = document.querySelector(`#${formId}`);
  if (!(formElement instanceof HTMLFormElement)) {
    return "";
  }
  const value = new FormData(formElement).get(name);
  return typeof value === "string" ? value : "";
};

/**
 * Summary へ流す候補を「重複除去せずに」集めるだけにする。完全一致の除去は
 * BookmarkFormSummary に任せる。責務境界を、
 *   BookmarkForm = どのエラーを summary に流すか (発生源の選択)
 *   BookmarkFormSummary = 表示上の重複除去
 * で分ける。
 */
const collectSummaryMessages = ({
  formErrors,
  formStatus,
  serverError,
  titleFetchError,
}: {
  formErrors: readonly string[] | undefined;
  formStatus: string | undefined;
  serverError: BookmarkFormServerError | null;
  titleFetchError: string | null | undefined;
}): string[] =>
  [
    ...(formStatus === "error" ? ["入力内容を確認してください"] : []),
    ...(formErrors ?? []),
    serverError?.summary,
    serverError?.fields?.url,
    serverError?.fields?.title,
    serverError?.fields?.note,
    serverError?.fields?.tags,
    titleFetchError,
  ].filter(
    (message): message is string =>
      message !== null && message !== undefined && message !== ""
  );

export const BookmarkForm = ({
  initialValues,
  heading,
  footer,
  serverError = null,
  onClearFieldError,
  submitLabel = "更新",
  pendingLabel = "更新中…",
  legend,
  onSubmit,
  fetchTitleAction,
  tagCandidates,
  tagsReady,
  createTagAction,
}: BookmarkFormProps) => {
  const [pending, startSubmit] = useTransition();
  const {
    selectedTags,
    tagIds,
    handleToggleTag,
    handleRemoveTag,
    handleCreateTag,
    isCreatingTag,
    createError,
    lastCreatedTagId,
  } = useBookmarkTagDraft({
    createTagAction,
    initialTagIds: initialValues.tagIds ?? [],
    onClearFieldError,
    tagCandidates,
    tagsReady,
  });
  // Conform は onValidate/onSubmit を初回 render のクロージャで保持するため、
  // 最新の tagIds は ref 経由で読む。render 中に書き換えないよう effect で同期する。
  const tagIdsRef = useRef(tagIds);
  useEffect(() => {
    tagIdsRef.current = tagIds;
  }, [tagIds]);

  const [form, fields] = useForm<BookmarkFormOutput>({
    defaultValue: {
      note: initialValues.note ?? "",
      title: initialValues.title,
      url: initialValues.url,
    },
    onSubmit(event, { submission }) {
      if (isCreatingTag) {
        event.preventDefault();
        return;
      }
      if (submission?.status !== "success") {
        return;
      }
      event.preventDefault();
      startSubmit(async () => {
        await onSubmit({ ...submission.value, tagIds: tagIdsRef.current });
      });
    },
    onValidate({ formData }) {
      return parseWithValibot(formData, {
        disableAutoCoercion: true,
        schema: bookmarkFormSchema,
      });
    },
    shouldRevalidate: "onInput",
    shouldValidate: "onSubmit",
  });

  const { titleFetchError, isFetchingTitle, handleFetchTitle } =
    useBookmarkTitleFetch({
      fetchTitleAction,
      getUrl: () => readFormValue(form.id, fields.url.name),
      onClearFieldError,
      setTitle: (title) => {
        form.update({ name: fields.title.name, value: title });
      },
    });

  // Server error を Conform へコピーしない。
  // Conform は現在の入力値に対する validation を、serverError は直前の送信結果を
  // それぞれ独立に持つ責務にする。両者を同期させると、外部 prop の serverError と
  // Conform 内部 state の clear タイミングがずれて、古い server error が field に
  // 残り続ける不具合を作る (以前の実装で顕在化していた)。
  // よって Conform は Conform の error だけを所有し、serverError は表示だけ扱う。

  const busy = pending || isFetchingTitle;
  const submitDisabled = busy || isCreatingTag;

  const summaryCandidates = collectSummaryMessages({
    formErrors: form.errors,
    formStatus: form.status,
    serverError,
    titleFetchError,
  });

  const handleClearFieldError = (key: BookmarkFormFieldKey) => {
    // Conform の field error は Conform が所有し、
    // Server error は BookmarkEditor が所有する。所有者が別なので clear も別経路で行う。
    // Conform 側の clear は shouldRevalidate: onInput で処理されるため、
    // ここでは server 側の clear だけを親へ通知する。
    onClearFieldError?.(key);
  };

  const handleServerActionPress = () => {
    serverError?.action?.onPress();
  };

  return (
    <form
      className={formCard({ busy })}
      {...getFormProps(form)}
      aria-busy={busy}
      aria-describedby={summaryCandidates.length > 0 ? form.errorId : undefined}
    >
      <h1 className={formHeading}>{heading}</h1>

      <BookmarkFormSummary id={form.errorId} messages={summaryCandidates} />

      <fieldset className={formFieldset} disabled={busy}>
        <legend className={srOnly}>{legend ?? heading}</legend>
        <BookmarkFormFields
          fields={fields}
          serverFieldErrors={serverError?.fields}
          busy={busy}
          isFetchingTitle={isFetchingTitle}
          handleFetchTitle={handleFetchTitle}
          onClearServerFieldError={handleClearFieldError}
        />
        <BookmarkTagPicker
          selectedTags={selectedTags}
          tagCandidates={tagCandidates}
          tagsReady={tagsReady}
          onToggleTag={handleToggleTag}
          onRemoveTag={handleRemoveTag}
          onCreateTag={handleCreateTag}
          isCreatingTag={isCreatingTag}
          lastCreatedTagId={lastCreatedTagId}
          createError={createError}
          serverError={serverError?.fields?.tags}
        />
        <BookmarkFormNoteField
          note={fields.note}
          onClearServerFieldError={handleClearFieldError}
          serverMessage={serverError?.fields?.note}
        />
      </fieldset>

      <div className={formFoot}>
        <StyledButton type="submit" visual="accent" isDisabled={submitDisabled}>
          {pending ? null : <Check aria-hidden size={14} />}
          {pending ? pendingLabel : submitLabel}
        </StyledButton>
        {serverError?.action === undefined ? null : (
          <StyledButton
            visual="ghost"
            size="sm"
            isDisabled={busy}
            onPress={handleServerActionPress}
          >
            {serverError.action.label}
          </StyledButton>
        )}
        {footer}
      </div>
    </form>
  );
};
