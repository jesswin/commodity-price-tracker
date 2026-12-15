import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { runTradeIngest } from "../lib/exim/ingest-trade";

// npm run ingest:trade -- [--only 1202,1508] [--max-calls 50]
const arg = (name: string) => { const i = process.argv.indexOf(name); return i === -1 ? undefined : process.argv[i + 1]; };
const only = arg("--only")?.split(",").map((s) => s.trim()).filter(Boolean);
const maxCalls = arg("--max-calls") ? Number(arg("--max-calls")) : undefined;

const { db, sql } = createDb(requireEnv("DATABASE_URL"));
if (!process.env.COMTRADE_API_KEY) console.warn("COMTRADE_API_KEY not set: using Comtrade's public preview API (1 year, 500 rows per call).");
const summary = await runTradeIngest(db, { only, maxCalls, log: console.log });
await sql.end();
const { error, ...rest } = summary;
console.table([rest]);
if (error) console.warn("errors:\n" + error);
process.exit(summary.ok ? 0 : 1);
