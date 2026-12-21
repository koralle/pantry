/**
 * @file page-title.ts
 *
 * Input:    画面名
 * Output:   ルートの `head` に渡す meta（document.title）と、取得後に差し替える関数
 * Position: 各ルートの head から呼ぶ。ページ名 | Pantry の形に揃える
 */

const APP_NAME = "Pantry";

const format = (page?: string): string =>
  page === undefined || page === "" ? APP_NAME : `${page} | ${APP_NAME}`;

/**
 * ルートごとの `document.title`。SPA ではページ遷移しても title が変わらないと
 * 支援技術から画面の切り替わりが分からないため（WCAG 2.4.2）、画面ごとに変える。
 */
export const pageTitle = (page?: string) => ({
  meta: [{ title: format(page) }],
});

/**
 * head では中身が分からない画面（詳細など、データ取得後に名前が決まる画面）用。
 * ルートの head は prefetch 時点の汎用名を出し、データが届いたらここで差し替える。
 * head は invalidate でも再評価されるので、呼び出し側は毎レンダー適用する。
 */
export const setPageTitle = (page?: string): void => {
  document.title = format(page);
};
