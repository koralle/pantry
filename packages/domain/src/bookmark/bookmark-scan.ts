import { normalizeBookmarkUrl } from "./bookmark";

export interface ImportUrlScan {
  readonly accepted: readonly string[];
  readonly duplicateCount: number;
  readonly invalidCount: number;
}

const URL_LIKE = /https?:\/\/[^\s)）」』]+/gu;

const TRAILING_DECORATION = /[.,;:!?、。]+$/u;

const isPresent = (line: string): boolean => line !== "";

const isImportable = (url: string): boolean =>
  normalizeBookmarkUrl(url) !== null;

/** 行中の URL をすべて拾う。1 つも無ければ行全体を候補にして、不正として数える。 */
const extractUrls = (line: string): string[] => {
  const urls = [...line.matchAll(URL_LIKE)].map((matched) =>
    matched[0].replace(TRAILING_DECORATION, "")
  );
  return urls.length > 0 ? urls : [line.replace(TRAILING_DECORATION, "")];
};

export const scanImportUrls = (text: string): ImportUrlScan => {
  const candidates = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(isPresent)
    .flatMap(extractUrls);
  const importable = candidates.filter(isImportable);
  const accepted = [...new Set(importable)];

  return {
    accepted,
    duplicateCount: importable.length - accepted.length,
    invalidCount: candidates.length - importable.length,
  };
};
