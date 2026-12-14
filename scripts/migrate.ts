import { requireEnv } from "./_env";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../lib/db-client";

const { db, sql } = createDb(requireEnv("DATABASE_URL"), 1);
await migrate(db, { migrationsFolder: "db/migrations" });
console.log("migrations applied");
await sql.end();
