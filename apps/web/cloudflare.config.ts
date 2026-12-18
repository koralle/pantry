import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "pantry",
    compatibilityDate: "2025-09-02",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/server.ts",
    observability: {
      enabled: true,
    },
    env: {
      API: bindings.worker({
        worker: "pantry-api",
      }),
    },
  },
});
