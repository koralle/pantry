import { oxfmtConfig } from "@pantry/forge/oxfmt";
import { lintConfig } from "@pantry/forge/oxlint";
import { defineConfig } from "vite-plus";

// Vite+ はルートの `vite.config.ts` の `lint` / `fmt` ブロックだけを読む
// （パッケージごとの設定ファイルはファイル単位で適用されない）。
// 設定の中身は @pantry/forge が持ち、ここは組み立てだけを行う。
export default defineConfig({
  fmt: oxfmtConfig,
  lint: lintConfig,
});
