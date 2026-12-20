export interface NotePart {
  readonly isUrl: boolean;
  /** 同一メモ内で一意なキー（React の key 用途）。 */
  readonly key: string;
  readonly text: string;
}

// split の capture group で URL 部分だけを切り出す。URL 末尾の句読点も含まれるため、
// 厳密に切りたい場合は将来ここを拡張する。
const NOTE_URL_PATTERN = /(?<url>https?:\/\/[^\s]+)/u;

/** メモ本文を URL とそれ以外に分割する。URL はリンクとして表示するために使う。 */
export const splitNoteLinks = (note: string): NotePart[] => {
  const seen = new Map<string, number>();
  return note
    .split(NOTE_URL_PATTERN)
    .filter((text) => text !== "")
    .map((text) => {
      const occurrence = seen.get(text) ?? 0;
      seen.set(text, occurrence + 1);
      return {
        isUrl: text.startsWith("http://") || text.startsWith("https://"),
        key: `${text}#${occurrence}`,
        text,
      };
    });
};
