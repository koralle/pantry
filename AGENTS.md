<!-- intent-skills:start -->

## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement. Before editing files for a substantial task:

- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

<!-- intent-skills:end -->

# AGENTS.md

## プロジェクト概要

自分専用のタグベースのブックマークマネージャ。

## エージェントルール

リポジトリ上で作業する前に、作業内容に応じて `.agents/rules/` 配下のルールを読む。

- Issueの仕様策定・更新を行う場合: `.agents/rules/issue-specification.md`
- GitHub Issueを起点に実装する場合: `.agents/rules/issue-driven-development.md`
- コードを変更・レビューする前に: `.agents/rules/ultracite.md`
- Ultracite のルールと Vite+ のコマンド: `.agents/references/ultracite.md`
- コード変更を完了する前に `pnpm check` を実行する

`.agents/rules/` 配下を規範的なルールの正本とする。この `AGENTS.md` にはルール本文を重複して記載しない。

## ディレクトリ構造

- `apps/api/` - API Worker（Hono + oRPC）。Cloudflare Worker `pantry-api` としてデプロイし、`/rpc/*` と `/api/auth/*` を提供する。contract は `packages/api-contract`。
  - `src/` - `createApp`（Hono）/ oRPC router / Better Auth 構成
  - `src/auth/` - Better Auth の正本構成（`create-auth.ts`）と認証 port（`session.ts`）
- `apps/web/` - アプリケーション本体（TanStack Start + Cloudflare Workers）。以下の項目はすべて配下。
  - `panda/` - Panda CSS の codegen 入力（globalCss・トークン定義。`panda.config.ts` から組み立てる。ADR-0002）
  - `src/` - アプリケーションコード
  - `src/server.ts` - Worker entry。`/rpc/*` と `/api/auth/*` を Service Binding（`env.API`）で `pantry-api` へ転送し、それ以外を TanStack Start へ渡す
  - `src/api/` - `pantry-api` の oRPC client（ブラウザ用 `client.ts`、SSR 用 `client.server.ts`）
  - `src/features/` - Server Function と機能単位のUI・ロジック
  - `public/` - 静的アセット
- `packages/api-contract/` - `@pantry/api-contract`。oRPC の contract（procedure の input / output / 型付きエラー）だけを持ち、実装は `apps/api` が持つ
- `packages/domain/` - `@pantry/domain`。Valibot で定義したタグ／ブックマークの値オブジェクトとビジネスルール。UI・DB・HTTP・フレームワークに依存せず、アプリ各層がこの規則を使う
- `packages/db/` - `@pantry/db`。Drizzle ORM のスキーマ、マイグレーション、`drizzle.config.ts`、接続ファクトリ `createDb`
- `packages/env/` - `@pantry/env`。開発用の値ファイル（`.env.development` / `.env.development.local`）と、それを `process.env` へ読む `loadDevEnv()` / Worker 用の `workerVars()`、worktree 用スクリプトを置く。スキーマは持たない
- `packages/utils/` - `@pantry/utils`。アプリ横断で使うプリミティブを持つ。`@pantry/utils/result`（`Result` / `ok` / `err`）、`@pantry/utils/date`（ja-JP / Asia-Tokyo 固定の日付整形。`DateFormatter` のみ）、`@pantry/utils/relative-time`（相対時刻。暦加算のため `ZonedDateTime` を使う）、`@pantry/utils/url`（`domainOf`）。ランタイム依存は `@internationalized/date` だけに留める
- `packages/test-support/` - `@pantry/test-support`。テスト用に libSQL server の image と Testcontainers の起動設定を `@pantry/test-support/libsql` として共有する
- `packages/forge/` - `@pantry/forge`。ツールチェインの共通設定を持つ。`tsconfig/base.json` / `tsconfig/node.json`（各 `tsconfig.json` が `extends`）、`@pantry/forge/oxlint`（Oxlint の全設定 `lintConfig`。Ultracite の core / react / tanstack / landmines / vitest プリセットを平坦化し、リポジトリのルールと共通 ignorePatterns を持つ）、`@pantry/forge/oxfmt`（Ultracite の Oxfmt 設定、共通 ignorePatterns）、`@pantry/forge/react-doctor`（React Doctor の除外リストの正本。oxlint と CLI が同じものを読む）を export する。Lint と format の設定はルート `vite.config.ts` の `lint` / `fmt` ブロックに置き、`@pantry/forge` がその中身を提供する
  - パッケージ別・ファイル別のルールは `@pantry/forge/oxlint` の `overrides` にルートからの相対 glob で書く。`vp lint` / `vp fmt` はパッケージのディレクトリから実行してもルートの `lint` / `fmt` ブロックを使うため、パッケージごとの `oxlint.config.ts` / `oxfmt.config.ts` は置かない
- `docs/` - 設計・方針ドキュメント
- `.agents/` - エージェント向けルールとスキル。`rules/` と `references/` は手で管理し、`skills/` は Skills CLI（`skills add`）で取得する（`ref` は commit SHA で固定し、`skills-lock.json` を正本として `pnpm run skills:install` で復元する）。npm パッケージが同梱するスキルは TanStack Intent（ルート `package.json` の `intent.skills`）が担当し、`.agents/skills/` には置かない。手元で書いたスキルは置かない

## 開発コマンド

ルートのコマンドはアプリ本体（`@pantry/web`）またはDB（`@pantry/db`）へ委譲する。

| コマンド | 説明 |
| --- | --- |
| `pnpm run dev` | 開発サーバー起動（Vite+ の `vp dev`。`@pantry/web`。`pantry-api` も auxiliary worker として同時に起動する） |
| `pnpm run dev:api` | API Worker の開発サーバー起動（`@pantry/api`、`http://localhost:8787`） |
| `pnpm run build` | プロダクションビルド（全アプリ） |
| `pnpm run preview` | ビルド成果物を preview（Vite+ の `vp preview`。`@pantry/web`） |
| `pnpm run deploy` | Cloudflare Workers にデプロイ（`@pantry/web`） |
| `pnpm run test` | テスト実行（Vite+ の `vp test`。Docker 不要） |
| `pnpm run test:browser` | ブラウザテスト実行（`vp test` + Vitest Browser Mode + Chromium） |
| `pnpm run test:db` | DB Integration test（`vp test` + Testcontainers + 実 libSQL） |
| `pnpm run typecheck` | ルート設定とアプリの型検査 |
| `pnpm run cf-typegen` | Worker バインディングの型生成（全アプリ。`.cloudflare/types/index.d.ts`。`cf dev` / `cf build` でも生成される） |
| `pnpm run migrate:dev` | Turso開発DBへDrizzleマイグレーション適用（`@pantry/db`） |
| `pnpm run migrate:prod` | Turso本番DBへDrizzleマイグレーション適用（CI。`@pantry/db`） |
| `pnpm run studio:dev` | Drizzle Studio を起動（`@pantry/db`） |
| `pnpm run db:seed` | Turso開発DBへテスト／開発データを投入 |
| `pnpm run doctor` | React Doctor（React 専用の静的診断。`apps/web` を走査する） |
| `pnpm run check` | Vite+ の `vp check`（Oxfmt による整形 + Oxlint + tsrs による型検査） |
| `pnpm run fix` | Vite+ の `vp check --fix`（整形と lint の自動修正） |
| `pnpm run lint:markup` | HTML/JSX のアクセシビリティ・マークアップ検査（markuplint） |
| `pnpm run skills:install` | `skills-lock.json` から `.agents/skills/` を復元する（Skills CLI） |

## 設計方針

T.B.D

## 詳細ドキュメント

- Issue Driven Development: @docs/issue-driven-development.md
- ChatGPTプロジェクト指示: @docs/chatgpt-project-instructions.md
- アーキテクチャ: @docs/architecture.md
- テスト戦略: @docs/testing.md
- MVP設計: @docs/superpowers/specs/2026-07-19-turso-rpc-mvp-design.md
