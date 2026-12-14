import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";

export type Db = PostgresJsDatabase<typeof schema>;

export function createDb(url: string, max = Number(process.env.DB_POOL_MAX ?? 3)) {
  // prepare: false keeps us compatible with transaction poolers (Supabase/Neon) and PGlite.
  const sql = postgres(url, { prepare: false, max });
  return { db: drizzle(sql, { schema }), sql };
}
