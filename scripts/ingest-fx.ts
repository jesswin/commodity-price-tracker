import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { runFxIngest } from "../lib/exim/fx";

// npm run ingest:fx   (the daily tariffs cron and ingest:tariffs also run this)
const { db, sql } = createDb(requireEnv("DATABASE_URL"));
const fx = await runFxIngest(db);
await sql.end();
console.log(fx.ok ? `FX: ${fx.rows} rates upserted` : `FX failed: ${fx.error}`);
process.exit(fx.ok ? 0 : 1);
