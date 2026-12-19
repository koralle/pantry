/**
 * マイグレーションが schema.ts から drizzle-kit で生成されたものだけかを検査する。
 *
 * 0. 検査対象のフォルダが、drizzle.config.ts の `out`（drizzle-kit の生成・適用先）
 *    と `@pantry/db/migrations`（migrator の適用先）の両方と一致する。`out` を
 *    別のフォルダへ向けて検査と CI の変更禁止を迂回させない
 * 1. 各マイグレーションフォルダに migration.sql と snapshot.json が揃っている
 * 2. snapshot の prevIds が直前のマイグレーションへ連なっている
 * 3. migration.sql が「直前の snapshot → 当該 snapshot」から drizzle-kit が
 *    生成する SQL と一致する（手書き・手編集の検出。改行コードと末尾の空白だけは無視する）
 * 5. rename を含まない（Pantry では rename を禁止し、追加 + 削除で表す）
 * 4. `drizzle-kit generate` が新しいマイグレーションを作らない（schema.ts と
 *    最新 snapshot の drift 検出）
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createClient } from "@libsql/client";
import { generateMigration } from "drizzle-kit/payload/sqlite";

import { migrationsFolder } from "../src/migrations";

type SqliteSnapshot = Parameters<typeof generateMigration>[0];

const PACKAGE_DIR = path.resolve(import.meta.dirname, "..");
const MIGRATIONS_DIR = path.join(PACKAGE_DIR, "drizzle");
const SQL_FILE = "migration.sql";
const SNAPSHOT_FILE = "snapshot.json";
/** drizzle-kit がファイルへ書き出すときの statement 区切り。 */
const STATEMENT_BREAKPOINT = "--> statement-breakpoint\n";
/** drizzle-kit が最初のマイグレーションの prevIds に入れる起点 ID。 */
const ORIGIN_SNAPSHOT_ID = "00000000-0000-0000-0000-000000000000";
const EXIT_FAILURE = 1;

/**
 * 本番適用済みで書き換えられない、手で編集されたマイグレーション。
 * 内容を SHA-256 で固定し、これ以上の編集は検出する。
 */
const LEGACY_HAND_EDITED_SQL: Readonly<Record<string, string>> = {
  "20260818093729_tag_normalized_name":
    "83cd737f3f6ce807743081872bffb2344c4875557b82a00ba65982728f2e08bf",
  "20260919000000_bookmark_favorite":
    "b7a1343771cda53da24759ad28928334cf093334ee07274d2fab034082f7a297",
  "20260930150000_drop_bookmarks_updated_at_index":
    "bd63da8568489a9c3f09dcbb9a6e0a7b9f0849f0e927bb15e26d89831f763963",
};

const emptySnapshot: SqliteSnapshot = {
  ddl: [],
  dialect: "sqlite",
  id: ORIGIN_SNAPSHOT_ID,
  prevIds: [],
  renames: [],
  version: "7",
};

/** 生のバイト列に対する hash。レガシーの固定値は正規化前の内容で計算する。 */
const sha256 = (content: string): string =>
  createHash("sha256").update(content).digest("hex");

/** 改行コード（CRLF）と末尾の空白・改行の違いは手編集として扱わない。 */
const normalizeSql = (sql: string): string =>
  sql.replaceAll("\r\n", "\n").trimEnd();

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const listMigrationFolders = (): string[] =>
  readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();

const readSnapshot = (folder: string): SqliteSnapshot =>
  JSON.parse(
    readFileSync(path.join(MIGRATIONS_DIR, folder, SNAPSHOT_FILE), "utf-8")
  ) as SqliteSnapshot;

const checkFilesExist = (folders: readonly string[]): string[] =>
  folders.flatMap((folder) =>
    [SQL_FILE, SNAPSHOT_FILE]
      .filter((file) => !existsSync(path.join(MIGRATIONS_DIR, folder, file)))
      .map((file) => `${folder}: ${file} がありません`)
  );

const checkSqlMatchesSnapshot = async (
  folder: string,
  previous: SqliteSnapshot,
  current: SqliteSnapshot
): Promise<string[]> => {
  if (!current.prevIds.includes(previous.id)) {
    return [
      `${folder}: snapshot の prevIds (${current.prevIds.join(", ")}) が直前の snapshot (${previous.id}) を指していません`,
    ];
  }

  if (current.renames.length > 0) {
    return [
      `${folder}: rename は禁止です（renames: ${current.renames.join(", ")}）。列やテーブルの rename は、新しい列・テーブルの追加と古いものの削除（必要ならデータ移行）として表してください`,
    ];
  }

  const committed = readFileSync(
    path.join(MIGRATIONS_DIR, folder, SQL_FILE),
    "utf-8"
  );
  let regenerated: string;
  try {
    regenerated = (await generateMigration(previous, current)).join(
      STATEMENT_BREAKPOINT
    );
  } catch (error) {
    // 同じテーブルで列の削除と追加が同時に起きると、drizzle-kit は rename かどうかを
    // 対話で確かめようとして例外を投げる（resolver ... without a HintsHandler）。
    return [
      `${folder}: snapshot から SQL を再生成できません（${errorMessage(error)}）。同じテーブルの列の削除と追加を 1 つのマイグレーションにまとめず、別々のマイグレーションに分けてください`,
    ];
  }

  if (normalizeSql(committed) === normalizeSql(regenerated)) {
    return [];
  }

  const legacyHash = LEGACY_HAND_EDITED_SQL[folder];
  if (legacyHash !== undefined && legacyHash === sha256(committed)) {
    return [];
  }

  return [
    `${folder}: migration.sql が snapshot から drizzle-kit が生成する SQL と一致しません（手書き・手編集は禁止）\n--- 期待する SQL ---\n${regenerated}\n--- コミットされた SQL ---\n${committed}`,
  ];
};

const checkCommittedMigrations = async (
  folders: readonly string[]
): Promise<string[]> => {
  const errors: string[] = [];
  let previous = emptySnapshot;

  for (const folder of folders) {
    const current = readSnapshot(folder);
    // 直前の結果に依存して snapshot を順に辿るため、逐次に検査する。
    // oxlint-disable-next-line no-await-in-loop
    errors.push(...(await checkSqlMatchesSnapshot(folder, previous, current)));
    previous = current;
  }

  return errors;
};

interface GenerateExplainOutput {
  readonly status: string;
  readonly statements?: readonly unknown[];
}

/** 未設定だけでなく空文字のときもプレースホルダにする。 */
const envOrPlaceholder = (key: string, placeholder: string): string => {
  const value = process.env[key];
  return value === undefined || value === "" ? placeholder : value;
};

/**
 * drizzle.config.ts の `out` と migrator のフォルダが、検査しているフォルダと同じか。
 * drizzle.config.ts は import 時に接続情報を必須にするので、無ければ
 * プレースホルダを入れてから読む（generate と同じく DB には接続しない）。
 */
const checkMigrationsDir = async (): Promise<string[]> => {
  process.env["TURSO_AUTH_TOKEN"] = envOrPlaceholder(
    "TURSO_AUTH_TOKEN",
    "unused"
  );
  process.env["TURSO_CONNECTION_URL"] = envOrPlaceholder(
    "TURSO_CONNECTION_URL",
    "http://127.0.0.1:8080"
  );
  const { default: config } = await import("../drizzle.config");
  const expected = path.relative(PACKAGE_DIR, MIGRATIONS_DIR);
  const errors: string[] = [];

  if (
    config.out === undefined ||
    path.resolve(PACKAGE_DIR, config.out) !== MIGRATIONS_DIR
  ) {
    errors.push(
      `drizzle.config.ts の out（${config.out ?? "未設定"}）が検査対象の ${expected}/ と違います。マイグレーションの置き場所は変えないでください`
    );
  }

  if (path.resolve(migrationsFolder) !== MIGRATIONS_DIR) {
    errors.push(
      `@pantry/db/migrations の migrationsFolder（${migrationsFolder}）が検査対象の ${expected}/ と違います`
    );
  }

  return errors;
};

/** `drizzle-kit generate --explain` はファイルを書かずに、生成されるはずの statement を返す。 */
const checkSchemaDrift = (): string[] => {
  const result = spawnSync(
    "drizzle-kit",
    ["generate", "--explain", "--output", "json"],
    {
      cwd: PACKAGE_DIR,
      encoding: "utf-8",
      env: {
        ...process.env,
        // drizzle.config.ts は接続情報を必須にするが、generate は DB に接続しない。
        TURSO_AUTH_TOKEN: envOrPlaceholder("TURSO_AUTH_TOKEN", "unused"),
        TURSO_CONNECTION_URL: envOrPlaceholder(
          "TURSO_CONNECTION_URL",
          "http://127.0.0.1:8080"
        ),
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  if (result.error !== undefined) {
    return [
      `drizzle-kit を起動できません（${errorMessage(result.error)}）\n${result.stdout ?? ""}${result.stderr ?? ""}`,
    ];
  }

  if (result.status !== 0) {
    return [
      `drizzle-kit generate --explain が失敗しました (exit ${result.status}, signal ${result.signal})\n${result.stdout}${result.stderr}`,
    ];
  }

  const jsonLine = result.stdout
    .split("\n")
    .findLast((line) => line.startsWith("{"));
  if (jsonLine === undefined) {
    return [
      `drizzle-kit generate --explain の出力を読めません\n${result.stdout}`,
    ];
  }

  const output = JSON.parse(jsonLine) as GenerateExplainOutput;
  if (output.status === "no_changes") {
    return [];
  }

  return [
    `schema.ts と最新の snapshot がずれています。pnpm --filter @pantry/db exec drizzle-kit generate でマイグレーションを生成してください\n${JSON.stringify(output.statements ?? output, null, 2)}`,
  ];
};

/** テーブル再構築（DROP + RENAME）を含むマイグレーション。 */
const REBUILD_MIGRATION = "20261218122040_bookmark_version_and_active_url";

const UPGRADE_SEED_SQL = [
  "INSERT INTO users (id, email, name, updated_at) VALUES ('u', 'u@example.com', 'U', 0)",
  "INSERT INTO bookmarks (id, url, user_id, title) VALUES ('b', 'https://example.com', 'u', 't')",
  "INSERT INTO tags (id, name, normalized_name, user_id) VALUES (1, 'tag', 'tag', 'u')",
  "INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ('b', 1)",
];

const runDrizzleKitMigrate = (configPath: string): string[] => {
  const result = spawnSync(
    "drizzle-kit",
    ["migrate", `--config=${configPath}`],
    {
      cwd: PACKAGE_DIR,
      encoding: "utf-8",
      env: {
        ...process.env,
        TURSO_AUTH_TOKEN: envOrPlaceholder("TURSO_AUTH_TOKEN", "unused"),
        TURSO_CONNECTION_URL: envOrPlaceholder(
          "TURSO_CONNECTION_URL",
          "http://127.0.0.1:8080"
        ),
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  if (result.error !== undefined) {
    return [
      `drizzle-kit migrate を起動できません（${errorMessage(result.error)}）`,
    ];
  }
  if (result.status !== 0) {
    return [
      `drizzle-kit migrate が失敗しました (exit ${result.status})\n${result.stdout}${result.stderr}`,
    ];
  }
  return [];
};

/**
 * 本番と同じ `drizzle-kit migrate` で、データ入りの DB をアップグレードする。
 * 再構築は `DROP TABLE bookmarks` を含むため、外部キーの扱いを誤ると
 * 子テーブルの行が消える。実行系がテストと違っても壊れないことをここで固定する。
 */
const checkUpgradeKeepsChildRows = async (): Promise<string[]> => {
  const folders = listMigrationFolders();
  const index = folders.indexOf(REBUILD_MIGRATION);
  if (index < 1) {
    return [`${REBUILD_MIGRATION} が見つかりません`];
  }

  const work = mkdtempSync(path.join(tmpdir(), "pantry-upgrade-"));
  const out = path.join(work, "drizzle");
  const url = `file:${path.join(work, "upgrade.db")}`;
  const configPath = path.join(work, "drizzle.config.ts");
  const applyTarget = (): string[] => {
    cpSync(
      path.join(MIGRATIONS_DIR, REBUILD_MIGRATION),
      path.join(out, REBUILD_MIGRATION),
      { recursive: true }
    );
    return runDrizzleKitMigrate(configPath);
  };

  try {
    for (const folder of folders.slice(0, index)) {
      cpSync(path.join(MIGRATIONS_DIR, folder), path.join(out, folder), {
        recursive: true,
      });
    }
    writeFileSync(
      configPath,
      `export default { dialect: "turso", out: ${JSON.stringify(out)}, dbCredentials: { url: ${JSON.stringify(url)} } };\n`
    );

    const prefixErrors = runDrizzleKitMigrate(configPath);
    if (prefixErrors.length > 0) {
      return prefixErrors;
    }

    const client = createClient({ url });
    try {
      await client.executeMultiple(UPGRADE_SEED_SQL.join(";\n"));
      const applied = applyTarget();
      if (applied.length > 0) {
        return applied;
      }

      const links = await client.execute(
        "SELECT count(*) AS count FROM bookmark_tags"
      );
      const count = Number(links.rows[0]?.["count"]);
      if (count !== 1) {
        return [
          `${REBUILD_MIGRATION} の適用で bookmark_tags が ${count} 行になった（1 行残るはず）`,
        ];
      }

      const bookmark = await client.execute(
        "SELECT version FROM bookmarks WHERE id = 'b'"
      );
      if (bookmark.rows[0]?.["version"] !== 1) {
        return [
          `${REBUILD_MIGRATION} の適用で version が ${String(bookmark.rows[0]?.["version"])} になった（1 のはず）`,
        ];
      }
      return [];
    } finally {
      client.close();
    }
  } finally {
    rmSync(work, { force: true, recursive: true });
  }
};

const main = async (): Promise<void> => {
  const dirErrors = await checkMigrationsDir();
  const folders = listMigrationFolders();
  const missingFiles = checkFilesExist(folders);
  const errors =
    dirErrors.length > 0 || missingFiles.length > 0
      ? [...dirErrors, ...missingFiles]
      : [
          ...(await checkCommittedMigrations(folders)),
          ...checkSchemaDrift(),
          ...(await checkUpgradeKeepsChildRows()),
        ];

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`✗ ${error}`);
    }
    process.exit(EXIT_FAILURE);
  }

  console.log(`✓ ${folders.length} 件のマイグレーションを検査しました`);
};

await main();
