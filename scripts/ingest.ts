import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { runIngest } from "../lib/ingest";

requireEnv("DATA_GOV_API_KEY");
const { db, sql } = createDb(requireEnv("DATABASE_URL"));
// Locally there is no function time limit, so allow a long budget.
const summary = await runIngest(db, { budgetMs: 15 * 60_000 });
await sql.end();
const { error, ...rest } = summary;
console.table([rest]);
if (error) console.warn("errors:", error);
process.exit(summary.ok ? 0 : 1);
