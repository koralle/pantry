import path from "node:path";

import { cloudflare } from "@cloudflare/vite-plugin";
import { workerVars } from "@pantry/env";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { bindings } from "cf/config";
import { defineConfig, lazyPlugins } from "vite-plus";

import apiConfig from "../api/cloudflare.config.ts";

const apiRoot = path.resolve(import.meta.dirname, "../api");

/**
 * `cf dev` で pantry-api を auxiliary worker として同時に起動し、`env.API` の
 * Service Binding を本物の api に繋ぐ。Worker の設定は apps/api/cloudflare.config.ts
 * を流用する。entrypoint は api 基準の相対パスなので、api のディレクトリで解決する。
 * api の値は apps/api の vite config を通らない（auxiliary worker は web の dev
 * サーバーが起動する）ので、packages/env の値を読んで、宣言された binding を
 * text binding で上書きして渡す。
 */
const apiAuxiliaryWorker = () => ({
  // build では api を同梱しない。api は apps/api から別にデプロイする。
  devOnly: true,
  config: {
    ...apiConfig.worker,
    entrypoint: path.resolve(apiRoot, apiConfig.worker.entrypoint),
    env: {
      ...apiConfig.worker.env,
      ...Object.fromEntries(
        Object.entries(workerVars()).map(([key, value]) => [
          key,
          bindings.text(value),
        ])
      ),
    },
  },
});

const config = defineConfig({
  plugins: lazyPlugins(() => [
    devtools(),
    cloudflare({
      viteEnvironment: { name: "ssr" },
      auxiliaryWorkers: [apiAuxiliaryWorker()],
    }),
    tanstackStart({
      router: {
        // Colocated Storybook and test files are not routes.
        routeFileIgnorePattern: "\\.(stories|test)\\.(tsx|ts|jsx|js)$",
      },
    }),
    viteReact(),
  ]),
  resolve: {
    alias: {
      "styled-system": path.resolve(import.meta.dirname, "styled-system"),
    },
  },
});

export default config;
