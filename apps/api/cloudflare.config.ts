import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "pantry-api",
    compatibilityDate: "2025-09-02",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/index.ts",
    workersDev: false,
    previewUrls: false,
    observability: {
      enabled: true,
    },
    env: {
      // 値は config に書かない。dev は packages/env の値ファイルから Vite plugin が読み、
      // 本番は CI が `cf deploy --secrets-file` で渡す。
      APP_ENV: bindings.secret(),
      TURSO_CONNECTION_URL: bindings.secret(),
      TURSO_AUTH_TOKEN: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
    },
  },
});
