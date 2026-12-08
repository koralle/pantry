import { bookmarkUrlSchema } from "@pantry/api-contract/schemas/bookmark-values";
import * as v from "valibot";

/** 貼り付けたテキストから取り出した登録対象と、件数の内訳。 */
export interface ImportUrlScan {
  /** 登録する URL。重複と不正な行はここに含めない。 */
  readonly accepted: readonly string[];
  /** 入力内で重複していた行数。 */
  readonly duplicateCount: number;
  /** URL として解釈できなかった行数。 */
  readonly invalidCount: number;
}

/** 行中の URL だけを拾う。閉じ括弧は貼り付け元の装飾なので URL に含めない。 */
const urlLike = /https?:\/\/[^\s)）」』]+/u;

/** 行末に付いた句読点は貼り付け元の装飾。URL の一部として保存しない。 */
const trailingDecoration = /[.,;:!?、。]+$/u;

/**
 * 1行1URLを前提に、行の前後の装飾を落として登録対象だけを返す。
 * URL の検証は contract の schema をそのまま使う（サーバーと同じ基準で弾く）。
 */
export const scanImportUrls = (text: string): ImportUrlScan => {
  const accepted: string[] = [];
  const seen = new Set<string>();
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line === "") {
      continue;
    }

    const url = (urlLike.exec(line)?.[0] ?? line).replace(
      trailingDecoration,
      ""
    );
    if (!v.safeParse(bookmarkUrlSchema, url).success) {
      invalidCount += 1;
      continue;
    }

    if (seen.has(url)) {
      duplicateCount += 1;
      continue;
    }

    seen.add(url);
    accepted.push(url);
  }

  return { accepted, duplicateCount, invalidCount };
};
