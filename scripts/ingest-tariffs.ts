import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { runFxIngest } from "../lib/exim/fx";
import { runTariffIngest } from "../lib/exim/ingest-tariffs";

// npm run ingest:tariffs -- [--max-calls 50]   (also refreshes FX rates)
const i = process.argv.indexOf("--max-calls");
const maxCalls = i === -1 ? undefined : Number(process.argv[i + 1]);

const { db, sql } = createDb(requireEnv("DATABASE_URL"));
const fx = await runFxIngest(db);
console.log(fx.ok ? `FX: ${fx.rows} rates` : `FX failed: ${fx.error}`);
const summary = await runTariffIngest(db, { maxCalls, log: console.log });
await sql.end();
const { error, ...rest } = summary;
console.table([rest]);
if (error) console.warn("errors:\n" + error);
process.exit(summary.ok && fx.ok ? 0 : 1);
