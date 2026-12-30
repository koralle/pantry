import ultracite from "ultracite/oxfmt";
import type { OxfmtConfig } from "vite-plus/fmt";

export const oxfmtConfig = {
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    // リポジトリ固有のパス
    "**/.agents/**",
    "**/.pi/extensions/**",
    // apm が生成する lockfile
    "apm.lock.yaml",
  ],
} satisfies OxfmtConfig;
