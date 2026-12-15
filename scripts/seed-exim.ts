import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { seedExim } from "../lib/exim/seed";

const { db, sql } = createDb(requireEnv("DATABASE_URL"));
const result = await seedExim(db);
await sql.end();
console.table([{ countries: result.countries, hsCodes: result.hsCodes }]);
if (result.missing.length) console.warn("HS codes not in Comtrade's list:", result.missing.join(", "));
