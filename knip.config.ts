import type { KnipConfig } from "knip";

const config: KnipConfig = {
  tags: ["-lintignore"],
  // Do not parse lefthook.yaml / git hooks for entry scripts and binaries.
  lefthook: false,
  // エージェント向けスキルと Pi 拡張はアプリから import されないため対象外にする。
  ignore: [".agents/**", ".pi/extensions/**"],
  rules: {
    // Existing unused exports/types/catalog noise — ratchets later
    exports: "warn",
    types: "warn",
    nsExports: "warn",
    nsTypes: "warn",
    enumMembers: "warn",
    namespaceMembers: "warn",
    duplicates: "warn",
    catalog: "warn",
  },
  workspaces: {
    ".": {
      // React Doctor の設定（`react-doctor/api` を import する）
      entry: ["doctor.config.ts", "markuplint.config.ts"],
      ignoreDependencies: [
        // AGENTS.md の skill loading ガイダンスから `pnpm exec intent` で呼ぶ CLI
        "@tanstack/intent",
        // Used by git hooks; excluded from analysis via `lefthook: false` above
        "lefthook",
        // Referenced by string name from `markuplint.config.ts` (spec)
        "@markuplint/react-spec",
      ],
    },
    "apps/api": {
      // Maintenance scripts (seed / create-user) run with vpx.
      // src/index.ts is the Worker entrypoint named by cloudflare.config.ts.
      entry: ["scripts/**/*.ts", "src/index.ts"],
      vitest: {
        config: ["vitest.config.ts"],
      },
      ignoreDependencies: [
        // Virtual module: `cloudflare:workers` (Workers runtime, not an npm package)
        "cloudflare",
      ],
    },
    "apps/web": {
      // The tanstack-entry stub is an alias target loaded by the Vitest bundler
      // (see vitest.config.ts resolve.alias); Knip cannot trace that reference.
      // The Worker entrypoint is read from cloudflare.config.ts.
      entry: ["vitest/tanstack-entry-stub.ts", "cloudflare.config.ts"],
      vitest: {
        config: ["vitest.config.ts"],
      },
      storybook: {
        config: ["src/storybook/main.ts"],
        entry: [
          "src/storybook/{preview,manager,index,vite.config}.{ts,tsx}",
          "src/**/*.stories.@(ts|tsx)",
        ],
      },
      ignoreDependencies: [
        // Virtual module: `cloudflare:workers` (Workers runtime, not an npm package)
        "cloudflare",
        // Self-hosted typeface loaded via @import in src/index.css
        "@fontsource/noto-sans-jp",
      ],
    },
    "packages/api-contract": {
      vitest: {
        config: "vitest.config.ts",
      },
    },
    "packages/db": {
      // `check:migrations` は `vpx` 経由で走らせる。knip は `vpx` を script runner として
      // 解釈しないため、package.json からは参照を辿れない。entry として明示する。
      entry: ["scripts/check-migrations.ts"],
      vitest: {
        config: "vitest.config.ts",
      },
    },
    "packages/domain": {
      vitest: {
        config: "vitest.config.ts",
      },
    },
    "packages/env": {
      // lefthook.yaml の post-checkout から `pnpm exec vpx` で呼ぶ。
      // lefthook の解析を切っているため entry として明示する。
      entry: ["scripts/symlink-env-for-worktree.ts"],
    },
    "packages/utils": {
      vitest: {
        config: "vitest.config.ts",
      },
    },
  },
};

export default config;
