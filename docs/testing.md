# テスト方針

## 1. 目的

- 自分用ブックマーク管理の主要フローを、TursoとCloudflare Workersへ安全にリリースできる状態にする。
- Server Functionのデータ操作、認証境界、ブラウザ上の利用性を検証する。

## 2. 自動テスト

- タグ正規化: 表記は `trim + NFC`（大小保持）、照合キーは小文字化。空文字拒否、32文字上限、20件上限、重複除去。
- ブックマーク操作: タグIDの所有検証と関連付け、URL重複、編集時のタグ全置換、ソフトデリート。
- 一覧: タイトル/URL/メモの検索、タグAND/OR、新着順/更新順、20件単位のcursorページング。
- 認可: 未認証拒否と、他ユーザーのブックマーク・タグを取得/更新/削除できないこと。
- タイトル取得: URL検証、成功時のtitle抽出、タイムアウト・不正URL・取得失敗時のフォールバック。
- 認証: 自己サインアップが拒否され、事前作成ユーザーがサインインできること。
- Domain / Application: brand schema、共有 Result、Bookmark 集約規則、更新 transaction と業務エラー Result。

TypeSpec/OpenAPI契約テストは実施しない。アプリケーション境界はTanStack Start Server Functionである。

## 2.1 UI ブラウザテスト（Storybook・Vitest Browser Mode）

- **Storybook（Story + `play` 関数）**: Route Story や Component Story で画面単位の状態（Ideal / Blank / Loading / Error）とインタラクションを検証する。Server Function / Router / DB は Story 内で mock または fake port に差し替え、本番実装を直接呼ばない。
- **Vitest Browser Mode（`pnpm run test:browser`）**: 実ブラウザのレイアウト・`getComputedStyle`・`window` のキーボード／貼付イベント・Clipboard API などを伴う Hook や共有 UI コンポーネントは `apps/web/src/**/*.browser.test.{ts,tsx}` として Chromium（`vite-plus/test/browser-playwright` の `playwright()`）で検証する。通常のスクリプト（`pnpm run test`）とは project を分離している。
- Pull Request CI の `browser` job で実行する
- マージ条件にするには、GitHub の branch protection / ruleset へ status check `browser` を required として追加する

## 2.2 DB Integration（実 libSQL）

DB 固有の semantics（cursor pagination、タグ AND/OR、検索 escape、soft delete、user ownership、transaction 整合性）は、Testcontainers で起動した libSQL に本番 migration を適用して検証する。DB adapter の単体テスト（`apps/api/src/features/**/db/**/*.integration.test.ts`）、複数 adapter を跨ぐシナリオ（`apps/api/src/test/db/`）、`/rpc` の procedure behaviour（`apps/api/src/rpc/**/*.integration.test.ts`）、Better Auth の Cookie セッション（`apps/api/src/auth/create-auth.integration.test.ts`）は同じコンテナ・同じ schema を共有する。

- 実行: `pnpm run test:db`（Docker が必要）
- 設定は `apps/api/vitest.config.ts` の `db` project に統合し、コンテナは project の globalSetup で 1 つだけ起動する
- libSQL server の image と Testcontainers の起動設定は `packages/test-support/` の `@pantry/test-support/libsql` が提供する
- `apps/web` の DB adapter は api へ移設済みで、`db` project は `apps/api` のみに置く
- テスト file 間で同じ行を見ないよう直列実行し、各テストの前にデータとテスト作成の trigger を消す
- 通常の `pnpm test`（`workers` / `node` project）からは分離しており、Docker を起動しない
- 外部 Turso には接続しない
- Pull Request CI の `db-integration` job で実行する
- マージ条件にするには、GitHub の branch protection / ruleset へ status check `db-integration` を required として追加する

## 3. Playwright MCP検証

ローカルとデプロイ済みWorkerに対し、Playwright MCPで実ブラウザ検証を実施する。

- サインイン -> 登録 -> 一覧検索 -> AND/OR切替 -> 編集 -> 削除の一連の操作。
- タイトル取得の失敗後も、手入力タイトルで保存できること。
- 認証・登録・更新・削除のエラーが利用者に分かる形で表示されること。
- デスクトップ幅とモバイル幅で主要操作が完結すること。
- アクセシビリティツリーで、見出し、フォームラベル、ボタン名、エラー通知を確認すること。
- キーボードだけでフォーム送信、削除確認を完了でき、フォーカスが見失われないこと。

## 4. リリース判定

1. Tursoへのマイグレーションが適用できる。
2. 初期ユーザー作成CLIが成功する。
3. `pnpm run check`、`pnpm run typecheck`、`pnpm run test`、`pnpm run test:browser`、`pnpm run test:db`、`pnpm run build`が成功する。
4. ローカルでPlaywright MCP検証を完了する。
5. Cloudflare Workersへデプロイし、本番URLでもPlaywright MCPの主要フローを再確認する。
