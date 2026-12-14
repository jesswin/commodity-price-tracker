import "server-only";
import type postgres from "postgres";
import { createDb, type Db } from "./db-client";

export type { Db };

const g = globalThis as unknown as { __db?: Db; __sql?: postgres.Sql };

/** Lazily connects so builds without DATABASE_URL don't crash at import time. */
export function getDb(): Db {
  if (g.__db) return g.__db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const { db, sql } = createDb(url);
  g.__db = db;
  g.__sql = sql;
  return db;
}
