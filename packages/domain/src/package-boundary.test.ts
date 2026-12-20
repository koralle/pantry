import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import { describe, expect, test } from "vite-plus/test";

const packageRoot = path.resolve(import.meta.filename, "../..");
const sourceRoot = path.join(packageRoot, "src");

const readPackageJson = async (): Promise<Record<string, unknown>> =>
  JSON.parse(
    await readFile(path.join(packageRoot, "package.json"), "utf-8")
  ) as Record<string, unknown>;

/** Valibot と相対 import / export だけを使っていることを確かめる。 */
const moduleSpecifiers = (source: string): string[] => {
  const pattern =
    /(?:from|import)\s+"(?<specifier>[^"]+)"|import\("(?<dynamic>[^"]+)"\)/gu;
  return [...source.matchAll(pattern)].map(
    (matched) =>
      matched.groups?.["specifier"] ?? matched.groups?.["dynamic"] ?? ""
  );
};

const sourceFiles = async (): Promise<string[]> => {
  const entries = await readdir(sourceRoot, { recursive: true });
  return entries
    .filter(
      (name) =>
        name.endsWith(".ts") &&
        !name.endsWith(".test.ts") &&
        // テスト用の生成器は実行時コードではないので、依存の検査対象から外す。
        !name.endsWith("test-helpers.ts")
    )
    .map((name) => path.join(sourceRoot, name));
};

/** リードモデルのモジュール。DDD のマーカーを持ち込まない。 */
const READ_MODEL_MODULES = [
  "bookmark/bookmark-list-query.ts",
  "tag/tag-query.ts",
] as const;

const readSource = async (relative: string): Promise<string> =>
  await readFile(path.join(sourceRoot, relative), "utf-8");

describe("パッケージ境界", () => {
  test("ランタイム依存は Valibot だけ", async () => {
    const packageJson = await readPackageJson();
    expect(packageJson["dependencies"]).toStrictEqual({
      valibot: "catalog:validation",
    });
    expect(packageJson["peerDependencies"]).toBeUndefined();
    expect(packageJson["optionalDependencies"]).toBeUndefined();
  });

  test("src の非テストファイルは Valibot と相対 import だけを使う", async () => {
    const files = await sourceFiles();
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const specifiers = moduleSpecifiers(await readFile(file, "utf-8"));
      for (const specifier of specifiers) {
        expect(
          specifier === "valibot" ||
            specifier.startsWith("./") ||
            specifier.startsWith("../"),
          `${path.basename(file)}: ${specifier}`
        ).toBeTruthy();
      }
    }
  });

  test("公開する subpath は 7 つだけ", async () => {
    const packageJson = await readPackageJson();
    expect(
      Object.keys(packageJson["exports"] as object).toSorted()
    ).toStrictEqual([
      "./bookmark",
      "./bookmark-list-query",
      "./bookmark-scan",
      "./ddd",
      "./tag",
      "./tag-policy",
      "./tag-query",
    ]);
  });

  test("リードモデルは DDD のマーカーを取り込まない", async () => {
    for (const relative of READ_MODEL_MODULES) {
      const source = await readSource(relative);
      expect(
        moduleSpecifiers(source).some((specifier) => specifier.includes("ddd")),
        relative
      ).toBeFalsy();
    }
  });
});
