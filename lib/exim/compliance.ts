import type { Db } from "@/lib/db-client";
import { complianceRequirements } from "@/db/schema";
import { COMPLIANCE_SEED } from "./compliance-seed";

/**
 * Loads the starting checklist. Safe to re-run: existing rows (same product prefix, destination and
 * document) are left alone, so edits made in /admin survive. Rows deleted in admin come back on re-seed.
 */
export async function seedCompliance(db: Db): Promise<{ inserted: number; total: number }> {
  let inserted = 0;
  for (let i = 0; i < COMPLIANCE_SEED.length; i += 200) {
    const r = await db.insert(complianceRequirements).values(COMPLIANCE_SEED.slice(i, i + 200)).onConflictDoNothing().returning({ id: complianceRequirements.id });
    inserted += r.length;
  }
  return { inserted, total: COMPLIANCE_SEED.length };
}
