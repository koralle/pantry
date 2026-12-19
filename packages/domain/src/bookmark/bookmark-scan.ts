import { normalizeBookmarkUrl } from "./bookmark";

export interface ImportUrlScan {
  readonly accepted: readonly string[];
  readonly duplicateCount: number;
  readonly invalidCount: number;
}

const URL_LIKE = /https?:\/\/[^\s)）」』]+/u;

const TRAILING_DECORATION = /[.,;:!?、。]+$/u;

const isPresent = (line: string): boolean => line !== "";

const extractUrl = (line: string): string =>
  (URL_LIKE.exec(line)?.[0] ?? line).replace(TRAILING_DECORATION, "");

const isImportable = (url: string): boolean =>
  normalizeBookmarkUrl(url) !== null;

export const scanImportUrls = (text: string): ImportUrlScan => {
  const urls = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(isPresent)
    .map(extractUrl);
  const importable = urls.filter(isImportable);
  const accepted = [...new Set(importable)];

  return {
    accepted,
    duplicateCount: importable.length - accepted.length,
    invalidCount: urls.length - importable.length,
  };
};
