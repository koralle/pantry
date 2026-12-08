import { Link } from "@tanstack/react-router";
import { Check, Upload } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cx } from "styled-system/css";

import { StyledButton } from "../../../../shared/components/styled-button";
import { button } from "../../../../shared/components/styled-button/styles";
import {
  fieldGroup,
  flabel,
  formCard,
  formFieldset,
  formFoot,
  formHeading,
  inputBox,
  noteArea,
} from "../../../../shared/styles/form-screen";
import { srOnly } from "../../../../shared/styles/sr-only";
import { scanImportUrls } from "./parse-import-urls";
import {
  importBox,
  importCount,
  importFailedUrls,
  importSummary,
} from "./styles";

/** 1件ぶんの登録結果。文言の決定は route 側（code 契約）に任せる。 */
export type ImportRowResult =
  | "created"
  | "duplicate"
  /** 未認証。以降を送っても通らないので中断する。 */
  | "unauthorized"
  | "failed";

export interface BookmarkImportScreenProps {
  readonly onCreateBookmark: (url: string) => Promise<ImportRowResult>;
  /** 一覧を最新化する。登録が1件以上成功したときだけ呼ぶ。 */
  readonly onImported: () => void;
}

/** 途中で止まった理由。最後まで走ったら null。 */
type StopReason =
  /** 中止ボタン。 */
  | "cancelled"
  /** 未認証。以降を送っても通らないので中断する。 */
  | "unauthorized";

type Phase =
  | { readonly kind: "idle" }
  | { readonly kind: "running"; readonly done: number; readonly total: number }
  | {
      readonly created: number;
      /** 送信結果が返った件数。`total - done` が未処理。 */
      readonly done: number;
      readonly duplicates: number;
      readonly failed: readonly string[];
      readonly kind: "done";
      readonly reason: StopReason | null;
      readonly total: number;
    };

const stopMessage = (reason: StopReason): string => {
  if (reason === "unauthorized") {
    return "セッションが切れたため中断しました。サインインし直してください";
  }
  return "中止しました";
};

/** 進捗の読み上げ間隔。毎件読み上げると待ち行列が件数ぶん溜まる。 */
const PROGRESS_ANNOUNCE_EVERY = 10;

/**
 * 読み上げ用の1文。完了は必ず1回、進捗は10件ごとにだけ伝える。
 * 空文字への更新は読み上げられないので、間隔外は空を返してよい。
 */
const describeAnnouncement = (phase: Phase): string => {
  if (phase.kind === "running") {
    return phase.done > 0 && phase.done % PROGRESS_ANNOUNCE_EVERY === 0
      ? `登録中… ${phase.done} / ${phase.total}`
      : "";
  }

  if (phase.kind !== "done") {
    return "";
  }

  const lines = [
    phase.reason === null ? "" : stopMessage(phase.reason),
    `登録 ${phase.created}件、スキップ（重複） ${phase.duplicates}件、失敗 ${phase.failed.length}件`,
    phase.reason !== null && phase.total > phase.done
      ? `未処理 ${phase.total - phase.done}件`
      : "",
  ];

  return lines.filter(Boolean).join("。");
};

/**
 * URL をまとめて貼って順に登録する最小のインポート画面。
 * タイトルは URL そのもの、タグ・メモは付けない（後から編集する前提）。
 */
export const BookmarkImportScreen = ({
  onCreateBookmark,
  onImported,
}: BookmarkImportScreenProps) => {
  const inputId = useId();
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cancelled = useRef(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const scan = useMemo(() => scanImportUrls(text), [text]);
  const running = phase.kind === "running";

  // 実行中は送信ボタンが無効になりフォーカスが body へ落ちる。止められる場所へ移す。
  useEffect(() => {
    if (running) {
      cancelRef.current?.focus();
    }
  }, [running]);

  const handleSubmit = async () => {
    const urls = scan.accepted;
    if (urls.length === 0 || running) {
      return;
    }

    cancelled.current = false;
    let created = 0;
    let duplicates = scan.duplicateCount;
    const failed: string[] = [];
    let done = 0;
    let reason: StopReason | null = null;
    setPhase({ done: 0, kind: "running", total: urls.length });

    for (const [index, url] of urls.entries()) {
      if (cancelled.current) {
        reason = "cancelled";
        break;
      }

      // oxlint-disable-next-line no-await-in-loop -- 1件ずつ順に送る必要がある
      const result = await onCreateBookmark(url);
      if (result === "unauthorized") {
        reason = "unauthorized";
        break;
      }
      if (result === "created") {
        created += 1;
      } else if (result === "duplicate") {
        duplicates += 1;
      } else {
        failed.push(url);
      }

      done = index + 1;
      setPhase({ done, kind: "running", total: urls.length });
    }

    setPhase({
      created,
      done,
      duplicates,
      failed,
      kind: "done",
      reason,
      total: urls.length,
    });
    if (created > 0) {
      onImported();
    }
  };

  return (
    <form
      className={formCard()}
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <h1 className={formHeading}>URLをまとめて登録</h1>
      <p className={importCount}>
        X のブックマークなど、URL のリストをそのまま貼り付けてください。
        タイトルは URL のまま登録され、タグは後から付けられます。
      </p>

      <fieldset className={formFieldset} disabled={running}>
        <div className={fieldGroup}>
          <label className={flabel} htmlFor={inputId}>
            URLリスト（1行に1つ）
          </label>
          <div className={cx(inputBox(), importBox)}>
            <textarea
              className={noteArea}
              id={inputId}
              onChange={(event) => {
                const { value } = event.currentTarget;
                setText(value);
                if (phase.kind === "done") {
                  setPhase({ kind: "idle" });
                }
              }}
              placeholder={
                "https://x.com/example/status/123\nhttps://example.com/article"
              }
              value={text}
            />
          </div>
          <p className={importCount}>
            {phase.kind === "running"
              ? `登録中… ${phase.done} / ${phase.total}`
              : `登録対象 ${scan.accepted.length}件` +
                `（重複 ${scan.duplicateCount}件・URL以外 ${scan.invalidCount}件は除外）`}
          </p>
        </div>
      </fieldset>

      {phase.kind === "done" ? (
        <div className={importSummary}>
          {phase.reason === null ? null : (
            <span>{stopMessage(phase.reason)}</span>
          )}
          <span>登録 {phase.created}件</span>
          <span>スキップ（重複） {phase.duplicates}件</span>
          <span>失敗 {phase.failed.length}件</span>
          {phase.reason !== null && phase.total > phase.done ? (
            <span>未処理 {phase.total - phase.done}件</span>
          ) : null}
          {phase.failed.length > 0 ? (
            <ul className={importFailedUrls}>
              {phase.failed.map((url) => (
                <li key={url}>{url}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* 常に描画しておく。中身と同時に live region を作っても読み上げられない。 */}
      <output aria-live="polite" className={srOnly}>
        {describeAnnouncement(phase)}
      </output>

      <div className={formFoot}>
        <StyledButton
          data-primary
          isDisabled={scan.accepted.length === 0 || running}
          type="submit"
          visual="accent"
        >
          {phase.kind === "done" ? (
            <Check aria-hidden size={13} />
          ) : (
            <Upload aria-hidden size={13} />
          )}
          {running ? "登録しています…" : `${scan.accepted.length}件を登録`}
        </StyledButton>
        {running ? (
          <StyledButton
            onClick={() => {
              cancelled.current = true;
            }}
            ref={cancelRef}
            type="button"
          >
            中止
          </StyledButton>
        ) : null}
        <Link className={button({ visual: "ghost" })} to="/bookmarks">
          一覧へ戻る
        </Link>
      </div>
    </form>
  );
};
