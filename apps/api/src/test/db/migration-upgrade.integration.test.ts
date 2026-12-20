import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createClient } from "@libsql/client";
import type { Client } from "@libsql/client";
import { migrationsFolder } from "@pantry/db/migrations";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { describe, expect, inject, test } from "vite-plus/test";

const targetMigration = "20261218122040_bookmark_version_and_active_url";

/**
 * 共有 DB を一旦空にして migration を試す。db project は直列実行なので、
 * finally で最新 schema へ戻せば後続 test へ影響しない。
 */
async function resetSchema(client: Client): Promise<void> {
  const result = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
  );
  const tables = result.rows.flatMap((row) => {
    const { name } = row;
    return typeof name === "string" ? [`"${name.replaceAll('"', '""')}"`] : [];
  });
  await client.executeMultiple(
    [
      "PRAGMA foreign_keys = OFF",
      ...tables.map((table) => `DROP TABLE IF EXISTS ${table}`),
      "PRAGMA foreign_keys = ON",
    ].join(";\n")
  );
}

async function applyMigrations(client: Client, folder: string): Promise<void> {
  await migrate(drizzle({ client }), { migrationsFolder: folder });
}

describe("migration upgrade", () => {
  test("hrana 経由でも既存データがある DB の migration で関連と version を保つ", async () => {
    const client = createClient({ url: inject("libsqlUrl") });
    const temporaryMigrations = mkdtempSync(
      path.join(tmpdir(), "pantry-db-migration-")
    );

    try {
      const folders = readdirSync(migrationsFolder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((name) => /^\d{14}_/u.test(name))
        .toSorted();
      const targetIndex = folders.indexOf(targetMigration);
      if (targetIndex < 1) {
        throw new Error(`${targetMigration} is missing`);
      }

      await resetSchema(client);
      for (const folder of folders.slice(0, targetIndex)) {
        cpSync(
          path.join(migrationsFolder, folder),
          path.join(temporaryMigrations, folder),
          { recursive: true }
        );
      }
      await applyMigrations(client, temporaryMigrations);

      await client.execute(
        "INSERT INTO users (id, email, name, updated_at) VALUES ('u', 'u@example.com', 'U', 0)"
      );
      await client.execute(
        "INSERT INTO bookmarks (id, url, user_id, title, favorite) VALUES ('b', 'https://example.com', 'u', 't', 1)"
      );
      await client.execute(
        "INSERT INTO bookmarks (id, url, user_id, title, deleted_at, favorite) VALUES ('bd', 'https://deleted.example', 'u', 'deleted', 123, 1)"
      );
      await client.execute(
        "INSERT INTO tags (id, name, normalized_name, user_id) VALUES (1, 'tag', 'tag', 'u')"
      );
      await client.execute(
        "INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ('b', 1)"
      );

      cpSync(
        path.join(migrationsFolder, targetMigration),
        path.join(temporaryMigrations, targetMigration),
        { recursive: true }
      );
      await applyMigrations(client, temporaryMigrations);

      const links = await client.execute(
        "SELECT count(*) AS count FROM bookmark_tags"
      );
      const bookmarks = await client.execute(
        "SELECT id, version, favorite, deleted_at FROM bookmarks ORDER BY id"
      );
      expect(Number(links.rows[0]?.["count"])).toBe(1);
      expect(bookmarks.rows[0]).toMatchObject({
        deleted_at: null,
        favorite: 1,
        id: "b",
        version: 1,
      });
      expect(bookmarks.rows[1]).toMatchObject({
        deleted_at: 123,
        favorite: 1,
        id: "bd",
        version: 1,
      });

      // 削除済み URL は部分一意 index の対象外なので、新しい ID で再登録できる。
      await client.execute(
        "INSERT INTO bookmarks (id, url, user_id, title) VALUES ('b-new', 'https://deleted.example', 'u', 're-registered')"
      );
      await expect(
        client.execute(
          "INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ('missing', 1)"
        )
      ).rejects.toThrow(/./u);
      await expect(
        client.execute(
          "INSERT INTO bookmarks (id, url, user_id, title) VALUES ('b2', 'https://example.com', 'u', 'duplicate')"
        )
      ).rejects.toThrow(/./u);
    } finally {
      await resetSchema(client);
      await applyMigrations(client, migrationsFolder);
      client.close();
      rmSync(temporaryMigrations, { force: true, recursive: true });
    }
  });
});
