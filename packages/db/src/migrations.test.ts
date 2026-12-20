import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test } from "vite-plus/test";

import { migrationsFolder } from "./migrations";

test("migrationsFolder は packages/db/drizzle を指す", () => {
  expect(migrationsFolder).toMatch(/packages[/\\]db[/\\]drizzle$/u);
});

test("既存データがある DB へ楽観ロック migration を適用しても関連を失わない", async () => {
  const temporaryMigrations = mkdtempSync(
    path.join(tmpdir(), "pantry-migrations-")
  );
  const client = createClient({ url: ":memory:" });

  try {
    const targetMigration = "20261218122040_bookmark_version_and_active_url";
    const folders = readdirSync(migrationsFolder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => /^\d{14}_/u.test(name))
      .toSorted();
    const targetIndex = folders.indexOf(targetMigration);
    if (targetIndex < 1) {
      throw new Error(`${targetMigration} is missing`);
    }

    for (const folder of folders.slice(0, targetIndex)) {
      cpSync(
        path.join(migrationsFolder, folder),
        path.join(temporaryMigrations, folder),
        { recursive: true }
      );
    }

    const db = drizzle({ client });
    await migrate(db, { migrationsFolder: temporaryMigrations });
    await client.execute("PRAGMA foreign_keys = ON");
    await client.execute(
      "INSERT INTO users (id, email, name, updated_at) VALUES ('u', 'u@example.com', 'U', 0)"
    );
    await client.execute(
      "INSERT INTO bookmarks (id, url, user_id, title) VALUES ('b', 'https://example.com', 'u', 't')"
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
    await migrate(db, { migrationsFolder: temporaryMigrations });

    const links = await client.execute(
      "SELECT count(*) AS count FROM bookmark_tags"
    );
    const bookmarks = await client.execute(
      "SELECT version FROM bookmarks WHERE id = 'b'"
    );
    expect(Number(links.rows[0]?.["count"])).toBe(1);
    expect(bookmarks.rows[0]?.["version"]).toBe(1);
    await expect(
      client.execute(
        "INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ('missing', 1)"
      )
    ).rejects.toThrow();
    await expect(
      client.execute(
        "INSERT INTO bookmarks (id, url, user_id, title) VALUES ('b2', 'https://example.com', 'u', 'duplicate')"
      )
    ).rejects.toThrow();
  } finally {
    client.close();
    rmSync(temporaryMigrations, { force: true, recursive: true });
  }
});
