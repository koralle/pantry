import { oxfmtConfig } from "@pantry/forge/oxfmt";
import { lintConfig } from "@pantry/forge/oxlint";
import { defineConfig } from "vite-plus";

// Vite+ の lint / fmt はルートの `vite.config.ts` の `lint` / `fmt` ブロックだけを読む
// （パッケージごとの設定ファイルはファイル単位で適用されない）。
// 設定の中身は @pantry/forge が持ち、ここは組み立てだけを行う。
const cacheInput = [
  { auto: true },
  "!**/*.tsbuildinfo",
  "!apps/api/.cloudflare/output/**",
  "!apps/web/.cloudflare/output/**",
  "!apps/web/storybook-static/**",
  "!apps/web/styled-system/**",
  "!node_modules/.vite/**",
  "!node_modules/.vitest-cache/**",
];

const cached = (command: string, env: string[] = []) => ({
  cache: {
    env,
    input: cacheInput,
  },
  command,
});

const uncached = (command: string) => ({
  cache: false,
  command,
});

// パッケージの script は直接実行せず、Vite Task からキャッシュ設定付きで呼ぶ。
const packageTask = (cwd: string, script: string, env?: string[]) => ({
  ...cached(`pnpm run ${script}`, env),
  cwd,
});

const clean = (paths: string) =>
  uncached(
    `node -e "['${paths.split(" ").join("', '")}'].forEach(p=>require('node:fs').rmSync(p,{recursive:true,force:true}))"`
  );

export default defineConfig({
  fmt: oxfmtConfig,
  lint: lintConfig,
  run: {
    // 副作用のあるスクリプトを誤ってキャッシュしないよう、scripts の一括キャッシュは無効にする。
    cache: {
      scripts: false,
      tasks: true,
    },
    tasks: {
      "build-storybook:cached": {
        ...packageTask("apps/web", "build-storybook"),
        dependsOn: ["clean:storybook"],
      },
      "build:api": {
        ...packageTask("apps/api", "build"),
        dependsOn: ["clean:build:api"],
      },
      "build:cached": {
        ...uncached("vp run build:web"),
        dependsOn: ["build:api"],
      },
      "build:web": {
        ...packageTask("apps/web", "build"),
        dependsOn: ["clean:build:web"],
      },
      "cf-typegen:api": {
        ...packageTask("apps/api", "cf-typegen"),
        dependsOn: ["clean:types:api"],
      },
      "cf-typegen:cached": {
        ...uncached("vp run cf-typegen:web"),
        dependsOn: ["cf-typegen:api"],
      },
      "cf-typegen:web": {
        ...packageTask("apps/web", "cf-typegen"),
        dependsOn: ["clean:types:web"],
      },
      "check:cached": cached("vp check"),
      "clean:build:api": clean("apps/api/.cloudflare/output"),
      "clean:build:web": clean("apps/web/.cloudflare/output"),
      "clean:panda": clean("apps/web/styled-system"),
      "clean:storybook": clean("apps/web/storybook-static"),
      "clean:types:api": clean("apps/api/.cloudflare/types"),
      "clean:types:web": clean("apps/web/.cloudflare/types"),
      "knip:cached": cached("knip"),
      "lint:markup:cached": cached(
        'markuplint "**/*.{tsx,jsx}" --no-allow-warnings'
      ),
      "panda-codegen:cached": {
        ...packageTask("apps/web", "panda:codegen"),
        dependsOn: ["clean:panda"],
      },
      "test:browser:cached": packageTask("apps/web", "test:browser", [
        "GITHUB_ACTIONS",
      ]),
      "test:api": packageTask("apps/api", "test", ["GITHUB_ACTIONS"]),
      "test:api-contract": packageTask("packages/api-contract", "test", [
        "GITHUB_ACTIONS",
      ]),
      "test:cached": {
        ...uncached("vp run test:web"),
        dependsOn: [
          "test:api",
          "test:api-contract",
          "test:db-package",
          "test:env",
          "test:utils",
        ],
      },
      "test:db-package": packageTask("packages/db", "test", ["GITHUB_ACTIONS"]),
      "test:env": packageTask("packages/env", "test"),
      "test:utils": packageTask("packages/utils", "test", ["GITHUB_ACTIONS"]),
      "test:web": packageTask("apps/web", "test", ["GITHUB_ACTIONS"]),
      "typecheck:api": {
        ...packageTask("apps/api", "typecheck"),
        dependsOn: ["clean:types:api"],
      },
      "typecheck:api-contract": packageTask(
        "packages/api-contract",
        "typecheck"
      ),
      "typecheck:cached": {
        ...uncached("vp run typecheck:root"),
        dependsOn: [
          "typecheck:api",
          "typecheck:api-contract",
          "typecheck:db",
          "typecheck:env",
          "typecheck:forge",
          "typecheck:test-support",
          "typecheck:utils",
          "typecheck:web",
        ],
      },
      "typecheck:db": packageTask("packages/db", "typecheck"),
      "typecheck:env": packageTask("packages/env", "typecheck"),
      "typecheck:forge": packageTask("packages/forge", "typecheck"),
      "typecheck:root": cached("tsrs"),
      "typecheck:test-support": packageTask(
        "packages/test-support",
        "typecheck"
      ),
      "typecheck:utils": packageTask("packages/utils", "typecheck"),
      "typecheck:web": {
        ...packageTask("apps/web", "typecheck"),
        dependsOn: ["clean:types:web"],
      },
    },
  },
});
