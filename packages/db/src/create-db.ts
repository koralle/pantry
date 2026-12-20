import { drizzle } from "drizzle-orm/libsql";

import type { AppDb } from "./app-db";
import type { TursoConnection } from "./turso-connection";

// libSQL / Turso は `PRAGMA foreign_keys` が既定で有効なので、接続時の設定は要らない。
// 素の SQLite（既定 OFF）とはここが違う。
export const createDb = (connection: TursoConnection): AppDb =>
  // Drizzle-orm 1.0: SQLite drizzle() no longer accepts `schema` (use `relations` for RQBv2).
  drizzle({
    connection,
  });
