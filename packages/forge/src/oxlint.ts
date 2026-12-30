import { reactDoctorExemptions } from "@pantry/forge/react-doctor";
import type {
  Capability,
  OxlintRuleSeverity,
} from "oxlint-plugin-react-doctor";
import {
  REACT_DOCTOR_RULES,
  RECOMMENDED_RULES,
  TANSTACK_QUERY_RULES,
  TANSTACK_START_RULES,
} from "oxlint-plugin-react-doctor";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import react from "ultracite/oxlint/react";
import tanstack from "ultracite/oxlint/tanstack";
import vitest from "ultracite/oxlint/vitest";
import type { OxlintConfig, OxlintOverride } from "vite-plus/lint";

// Oxlint はファイルごとに「最も近い設定」だけを使い、親設定とは自動マージしない。
// Vite+ もネストした設定をファイルへ適用しないため、全パッケージ分の設定をここ 1 つに集める。
// パッケージ固有の差分は、ルートからの相対 glob を持つ `overrides` で表す。
// 置き場所はルートの `vite.config.ts` の `lint` ブロック（`lint: lintConfig`）。
//
// プリセットは `extends` に頼らず JS の spread で平坦化する。オブジェクトの並び順が
// そのまま優先順位になり、このリポジトリの明示的な選択（off や options 付きの error）が
// プリセットより後ろに来ることを見た目で保証できるため。

/**
 * Oxlint は `extends` した設定の `ignorePatterns` を継承しないため、ここで 1 か所にまとめる。
 * パターンは設定ファイルの位置に依存しない glob で定義する。
 */
const ignorePatterns = [
  ...(core.ignorePatterns ?? []),
  "**/.agents/skills/**",
  "**/.pi/extensions/**",
  "**/.pnpmfile.cjs",
  "**/tanstack-entry-stub.ts",
];

/**
 * テスト・メンテナンススクリプト向けの緩和。全パッケージに同じものを当てるため、
 * 設定ファイルの位置に依存しない glob にする。
 */
const testFiles = [
  "**/*.test.ts",
  "**/*.test.tsx",
  "**/*.spec.ts",
  "**/*.spec.tsx",
  "**/test-helpers.ts",
  "**/*.test-helpers.ts",
  "**/*.test-utils.ts",
  "**/test-deps.ts",
  "**/__mocks__/**/*.ts",
  "**/src/test/**/*.ts",
  "**/src/test/**/*.tsx",
  "**/scripts/**/*.ts",
];

// react-doctor CLI が package.json から組み立てるのと同じ能力の集合。
// react:18 / react:19 / react:19.2 は React 19.3 で満たされる階段。
// shortcut: 依存を足したらここも足す。package.json からの自動導出はしていない。
const capabilities: ReadonlySet<Capability> = new Set([
  "react",
  "react-aria",
  "react:18",
  "react:19",
  "react:19.2",
  "ssr",
  "tanstack-query",
  "tanstack-start",
  "typescript",
]);

const reactDoctorEntryByKey = new Map(
  REACT_DOCTOR_RULES.map((entry) => [entry.key, entry])
);

// Ultracite の react プリセットのうち、このリポジトリが無効にしているもの。
// 組み込み側の有効判定にも使う（両方黙る穴を作らないため）。
const disabledBuiltInReactRules: Readonly<Record<string, OxlintRuleSeverity>> =
  {
    "react/set-state-in-effect": "off",
    "react/todo": "off",
  };

// oxlint の深刻度は文字列か [深刻度, オプション] の配列で書ける。
const severityOf = (value: unknown): string => {
  const head = Array.isArray(value) ? (value as readonly unknown[])[0] : value;
  return typeof head === "string" ? head : "error";
};

// Ultracite の react プリセットで実際に有効な組み込みルール名（接頭辞を落としたもの）。
// プリセットには off の項目も入っているので、値を見ないと「組み込みも react-doctor も
// 黙る」ルールができる。
const builtInReactRuleNames = new Set(
  Object.entries(react.rules ?? {}).flatMap(([key, value]) => {
    const severity = severityOf(value);
    if (severity === "off" || severity === "allow") {
      return [];
    }
    if (disabledBuiltInReactRules[key] === "off") {
      return [];
    }
    return [key.slice(key.indexOf("/") + 1)];
  })
);

// Oxlint は rules をそのまま登録するだけで、CLI がやっている requires
// （そのライブラリが入っている時だけ有効）の判定をしない。宣言した能力で
// 満たせないルールを落とし、入っていないライブラリ向けのルールを走らせない。
// 移植版（oxc の react / jsx-a11y / react_perf 由来）は、組み込み側が有効な
// ものだけ落とす。同じ指摘を 2 回出さないため。
export const isReactDoctorRuleEnabled = (key: string): boolean => {
  const entry = reactDoctorEntryByKey.get(key);
  if (entry === undefined) {
    return false;
  }
  const { rule } = entry;
  if (rule.requires?.some((capability) => !capabilities.has(capability))) {
    return false;
  }
  if (rule.tags?.includes("react-jsx-only") && !capabilities.has("react")) {
    return false;
  }
  if (rule.disabledWhen?.some((capability) => capabilities.has(capability))) {
    return false;
  }
  return !(entry.originallyExternal && builtInReactRuleNames.has(entry.id));
};

// react-doctor の推奨セットは既定で warning が多い。厳し目なので全件 error にする。
// tanstack 系は framework が global ではないため推奨セットに入らない。
const asErrors = (
  rules: Readonly<Record<string, OxlintRuleSeverity>>
): Record<string, "error"> => {
  const enabled: Record<string, "error"> = {};
  for (const key of Object.keys(rules)) {
    if (isReactDoctorRuleEnabled(key)) {
      enabled[key] = "error";
    }
  }
  return enabled;
};

/**
 * `ultracite/oxlint/vitest` はルールを `overrides` で一括有効化するため、
 * プリセットの値をそのまま使うとリポジトリの規約と衝突する。差し替えたものを渡す。
 * 効かせる範囲は以前の設定と同じく apps/api と apps/web だけにする
 * （他パッケージは root 設定のみで検査していた）。
 *
 * - `consistent-test-it`: 既定は `describe` 内で `it` を推奨するが、このリポジトリは `test` 固定。
 * - `prefer-import-in-mock`: 自動修正が `vi.mock(import("..."))` へ書き換えるが、これは
 *   型付き overload になるため部分的な module mock が型検査を通らなくなる。
 * - `prefer-to-be-truthy` / `prefer-to-be-falsy`: `toBe(true)` / `toBe(false)` を
 *   truthy へ丸めさせると、boolean を返す契約（API の応答、判定関数）が
 *   別の truthy 値に変わっても緑のままになる。
 */
const vitestOverrides: OxlintOverride[] = (vitest.overrides ?? []).map(
  (override) => ({
    ...override,
    files: ["apps/api", "apps/web"].flatMap((packagePath) =>
      override.files.map((file) => `${packagePath}/${file}`)
    ),
    rules: {
      ...override.rules,
      "vitest/consistent-test-it": [
        "error",
        { fn: "test", withinDescribe: "test" },
      ],
      "vitest/prefer-import-in-mock": "off",
      "vitest/prefer-to-be-falsy": "off",
      "vitest/prefer-to-be-truthy": "off",
    },
  })
);

// landmines は「エージェントが green にするための近道」を止める opt-in プリセット。
// react / tanstack は React と TanStack Router を使う apps/web だけに効かせる。
export const lintConfig: OxlintConfig = {
  env: core.env,
  plugins: core.plugins,
  ignorePatterns,
  jsPlugins: [
    { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
    ...(landmines.jsPlugins ?? []),
    { name: "storybook", specifier: "eslint-plugin-storybook" },
    { name: "react-doctor", specifier: "oxlint-plugin-react-doctor" },
  ],
  // react-doctor 本体（CLI）と同じ前提を渡す。`portedRuleMode` を curated に
  // しないと、oxc から移植した react 系ルールが upstream 挙動（誤検知寄り）で動く。
  settings: {
    "react-doctor": {
      capabilities: [...capabilities].toSorted(),
      framework: "tanstack-start",
      portedRuleMode: "curated",
    },
  },
  options: { typeAware: true, typeCheck: true },
  rules: {
    ...core.rules,
    // コールバックを Promise へ書き換える前提のルール。TanStack Query の
    // コールバック API と Better Auth のフックは callback 前提で、書き換えると
    // 呼び出し側の設計が変わるため無効。
    "promise/prefer-await-to-callbacks": "off",
    // 真偽値の明示は型で担保する方針（`strict` + `noUncheckedIndexedAccess`）。
    // 有効にすると 30 件超の `!value` を書き換える必要があり、可読性も落ちる。
    "typescript/strict-boolean-expressions": "off",
    "vite-plus/prefer-vite-plus-imports": "error",
  },
  overrides: [
    // プリセットの glob は「そのプリセットを置いたディレクトリ」からの相対。
    // ルート設定へ持ち込むと全パッケージに当たるため、パッケージ固有のものは
    // そのパッケージ配下へ閉じ込める。core の glob は元から全体向けなのでそのまま使う。
    ...(core.overrides ?? []),
    ...(tanstack.overrides ?? []).map((override) => ({
      ...override,
      files: override.files.map((file) => `apps/web/${file}`),
    })),
    ...vitestOverrides,
    {
      files: ["apps/web/**"],
      plugins: [...(react.plugins ?? [])],
      rules: {
        ...react.rules,
        ...landmines.rules,
        ...asErrors(RECOMMENDED_RULES),
        ...asErrors(TANSTACK_START_RULES),
        ...asErrors(TANSTACK_QUERY_RULES),
        // コメントは「なぜ」を残す規約（.agents/rules/ultracite.md）。差分を語るコメントの検出は要らない。
        "landmines-style/no-comments": "off",
        // 戻り値型は UI と hook の契約として明示する規約。
        "landmines-types/no-explicit-return-types": "off",
        // vi.fn での依存差し替えを前提にしたテストが残っている。MSW へ寄せるのは別作業。
        "landmines-testing/no-test-doubles": "off",
        // workerd 上の初回呼び出しは既定の 5 秒に収まらないことがあるため、この 1 件だけ待ち時間を延ばす。
        "landmines-testing/no-flake-masking": [
          "error",
          { allow: { "apps/web/src/rpc/client/client-boundary.test.ts": 1 } },
        ],
        // `react/todo` はコードの TODO コメントではなく、oxlint 側の未実装マーカー
        // （`(BuildHIR::lowerAssignment) Handle ...`）を報告するため無効化する。
        // authClient の読み込みは effect 起点で setState する（TanStack Query へ寄せるのは別作業）。
        "react/set-state-in-effect": "off",
        "react/todo": "off",
      },
    },
    {
      files: ["apps/api/**"],
      rules: {
        ...landmines.rules,
        // コメントは「なぜ」を残す規約（.agents/rules/ultracite.md）。差分を語るコメントの検出は要らない。
        "landmines-style/no-comments": "off",
        // 戻り値型は procedure / port の契約として明示する規約。
        "landmines-types/no-explicit-return-types": "off",
        // vi.fn での依存差し替えを前提にしたテストが残っている。MSW へ寄せるのは別作業。
        "landmines-testing/no-test-doubles": "off",
        // DB Integration の待ちは Testcontainers の起動待ちで、テストの遅さを隠すためではない。
        "landmines-testing/no-flake-masking": [
          "error",
          { allow: { "apps/api/vitest.config.ts": 2 } },
        ],
      },
    },
    {
      files: testFiles,
      rules: {
        "func-style": "off",
        "no-await-in-loop": "off",
        "no-promise-executor-return": "off",
        "no-use-before-define": "off",
        "no-useless-return": "off",
        "promise/avoid-new": "off",
        // テストダブルは本物の port が async である以上 async になるが、本文に await は無い。
        "require-await": "off",
        "typescript/await-thenable": "off",
        "typescript/consistent-type-imports": "off",
        "typescript/no-base-to-string": "off",
        "typescript/no-explicit-any": "off",
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-return": "off",
        "typescript/no-unsafe-type-assertion": "off",
        "typescript/strict-void-return": "off",
        "unicorn/import-style": "off",
        "unicorn/no-immediate-mutation": "off",
        "unicorn/no-await-expression-member": "off",
      },
    },
    {
      // stories はテスト fixture と同じ扱い。prod のコードでは unsafe 系を有効に保つ。
      files: ["**/*.stories.{ts,tsx}"],
      rules: {
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-return": "off",
        "typescript/no-unsafe-type-assertion": "off",
      },
    },
    {
      files: ["apps/web/src/routes/**/*.ts", "apps/web/src/routes/**/*.tsx"],
      rules: {
        "func-style": "off",
        "no-use-before-define": "off",
        "react/function-component-definition": "off",
        "require-await": "off",
        // TanStack Router は `throw redirect()` / `throw notFound()` を制御フローに使う。
        // 投げる値は Error ではなく Response 相当なので、ルート層だけ例外にする。
        "typescript/only-throw-error": "off",
        "unicorn/no-await-expression-member": "off",
      },
    },
    {
      files: [
        "apps/web/**/*.stories.ts",
        "apps/web/**/*.stories.tsx",
        "apps/web/src/stories/**/*.ts",
        "apps/web/src/stories/**/*.tsx",
        "apps/web/src/storybook/**/*.ts",
        "apps/web/src/storybook/**/*.tsx",
      ],
      rules: {
        "func-style": "off",
        "no-await-in-loop": "off",
        "no-bitwise": "off",
        "no-empty-function": "off",
        "no-eq-null": "off",
        "no-nested-ternary": "off",
        "no-promise-executor-return": "off",
        "no-use-before-define": "off",
        "prefer-named-capture-group": "off",
        "promise/avoid-new": "off",
        "react/function-component-definition": "off",
        "require-await": "off",
        "require-unicode-regexp": "off",
        "typescript/array-type": "off",
        "typescript/await-thenable": "off",
        "typescript/no-confusing-void-expression": "off",
        "typescript/no-floating-promises": "off",
        "typescript/no-non-null-assertion": "off",
        "typescript/no-unnecessary-type-conversion": "off",
        "typescript/no-unsafe-type-assertion": "off",
        "typescript/prefer-nullish-coalescing": "off",
        "typescript/promise-function-async": "off",
        "typescript/strict-void-return": "off",
        "unicorn/filename-case": "off",
        "unicorn/import-style": "off",
      },
    },
    {
      // eslint-plugin-storybook の flat/recommended 相当。
      // Oxlint の files は ESLint の extglob（`@(ts|tsx)`）を解釈せず黙って無視するため brace で書く。
      files: [
        "**/*.stories.{ts,tsx,js,jsx,mjs,cjs}",
        "**/*.story.{ts,tsx,js,jsx,mjs,cjs}",
      ],
      rules: {
        "storybook/await-interactions": "error",
        "storybook/context-in-play-function": "error",
        "storybook/default-exports": "error",
        "storybook/hierarchy-separator": "error",
        "storybook/no-redundant-story-name": "error",
        "storybook/no-renderer-packages": "error",
        "storybook/prefer-pascal-case": "error",
        "storybook/story-exports": "error",
        "storybook/use-storybook-expect": "error",
        "storybook/use-storybook-testing-library": "error",
      },
    },
    {
      files: ["apps/web/src/storybook/main.ts"],
      rules: {
        // storybook/no-uninstalled-addons は `export default { addons: [...] }` しか読まない。
        // この config は defineMain({...}) なので、addon の検査は効かない。
        "unicorn/prefer-import-meta-properties": "off",
      },
    },
    {
      files: [
        "apps/web/src/features/bookmarks/server/fetch-page-title.server.ts",
      ],
      rules: {
        complexity: "off",
        eqeqeq: "off",
        "no-await-in-loop": "off",
        "no-bitwise": "off",
        "no-eq-null": "off",
        "no-use-before-define": "off",
        "prefer-named-capture-group": "off",
        "require-unicode-regexp": "off",
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-type-assertion": "off",
        "unicorn/no-lonely-if": "off",
      },
    },
    {
      // ルートのソース契約を見るテストで、対象は隣の index.tsx（import ではなく readFileSync で読む）。
      files: ["apps/web/src/routes/**/*.test.ts"],
      rules: { "landmines-structure/colocated-tests": "off" },
    },
    {
      // Integration test は複数モジュールにまたがるため、実装 owner を 1 つに決められない。
      files: ["apps/api/**/*.integration.test.ts"],
      rules: { "landmines-structure/colocated-tests": "off" },
    },
    // 除外の正本は @pantry/forge/react-doctor（CLI 側の doctor.config.ts も読む）。
    // あちらは apps/web を rootDir にしているので、ここでルート相対へ直す。
    ...reactDoctorExemptions.map(({ files, rules }) => ({
      files: files.map((file) => `apps/web/${file}`),
      rules: Object.fromEntries(rules.map((rule) => [rule, "off" as const])),
    })),
  ],
};
