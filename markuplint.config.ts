import type { Config } from "@markuplint/ml-config";

export default {
  extends: ["markuplint:recommended"],
  parser: {
    "\\.[jt]sx?$": "@markuplint/jsx-parser",
  },
  specs: {
    "\\.[jt]sx?$": "@markuplint/react-spec",
  },
  excludeFiles: ["**/node_modules/**", "**/*.stories.tsx"],
  severity: {
    parseError: "warning",
  },
  rules: {
    "security/no-event-handler-attr": false,
    "no-boolean-attr-value": true,
    "no-default-value": true,
    "no-experimental-features": true,
    "no-hardcoded-id": true,
    "no-ineffective-attr": true,
  },
  pretenders: [
    {
      selector: "HeadContent",
      as: "meta",
    },
    {
      selector: "Scripts",
      as: "script",
    },
  ],
  nodeRules: [
    {
      // title は HeadContent（各ルートの head）が描画する。JSX の静的な子要素には
      // 見えないので、head 直下の title 必須検査だけを外す。
      // markuplint の選択子は祖先コンポーネントをたどれず、RootDocument に絞ると
      // 一致しなくなるため、head 要素単位の指定のままにしている。
      selector: "head",
      rules: {
        "permitted-contents": false,
      },
    },
    {
      selector: "script[src*='react-scan/dist/auto.global.js']",
      rules: {
        "require-attr": {
          options: {
            ignoreAttrs: ["defer"],
          },
        },
      },
    },
    {
      selector: "main#content",
      rules: {
        "no-hardcoded-id": false,
      },
    },
    {
      selector: 'a[target="_blank"]',
      rules: {
        "require-attr": {
          value: [
            {
              name: "rel",
              value: "/noopener|noreferrer/i",
            },
          ],
        },
      },
    },
  ],
} satisfies Config;
