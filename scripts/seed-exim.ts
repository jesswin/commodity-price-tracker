import { requireEnv } from "./_env";
import { createDb } from "../lib/db-client";
import { seedExim } from "../lib/exim/seed";
import { seedCompliance } from "../lib/exim/compliance";

const { db, sql } = createDb(requireEnv("DATABASE_URL"));
const result = await seedExim(db);
const compliance = await seedCompliance(db);
await sql.end();
console.table([{ countries: result.countries, hsCodes: result.hsCodes, complianceRowsAdded: compliance.inserted }]);
if (result.missing.length) console.warn("HS codes not in Comtrade's list:", result.missing.join(", "));
