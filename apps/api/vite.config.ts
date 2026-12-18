import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, lazyPlugins } from "vite-plus";

/**
 * apps/web と違い TanStack Start / React は載せない。Worker の設定は
 * `cloudflare.config.ts` が持つ。
 *
 * dev の値（secrets と `APP_ENV`）は packages/env の値ファイルから plugin が読む。
 * Vite の mode は dev で `development`、build で `production` なので、
 * `.env.development` / `.env.development.local` は dev だけに効き、build は値を焼き込まない。
 */
export default defineConfig({
  envDir: "../../packages/env",
  plugins: lazyPlugins(() => [cloudflare()]),
});
