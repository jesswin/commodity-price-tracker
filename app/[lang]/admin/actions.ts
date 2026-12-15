"use server";

import { refresh, revalidateTag, updateTag } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { complianceRequirements } from "@/db/schema";
import { redirect } from "next/navigation";
import { checkSecret, clearAdminCookie, isAdmin, setAdminCookie } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { runIngest } from "@/lib/ingest";
import { runFxIngest } from "@/lib/exim/fx";
import { runTariffIngest } from "@/lib/exim/ingest-tariffs";
import { runTradeIngest } from "@/lib/exim/ingest-trade";
import { importTradestat, type TradestatImportResult } from "@/lib/exim/tradestat-import";
import { runAlerts } from "@/lib/exim/alerts";

// Every action re-checks access: Server Actions are public endpoints.

export async function login(_: { error?: string } | null, form: FormData): Promise<{ error?: string } | null> {
  const secret = String(form.get("secret") ?? "");
  if (!checkSecret(secret)) {
    await new Promise((r) => setTimeout(r, 750)); // slow down guessing
    return { error: "Wrong secret." };
  }
  await setAdminCookie();
  redirect("/admin");
}

export async function logout() {
  await clearAdminCookie();
  redirect("/admin");
}

export type RunResult = { source: string; ok: boolean; message: string } | null;

/** "Run now": a short run (≤50 s) so the request finishes; the queue jobs resume where they stop. */
export async function runNow(_: RunResult, form: FormData): Promise<RunResult> {
  if (!(await isAdmin())) return { source: "", ok: false, message: "Not signed in." };
  const source = String(form.get("source"));
  const db = getDb();
  const budgetMs = 50_000;
  let ok = false, message = "";
  if (source === "mandi") {
    const r = await runIngest(db, { budgetMs });
    ok = r.ok; message = `${r.status}: ${r.inserted} inserted, ${r.updated} updated${r.error ? ` · ${r.error}` : ""}`;
    if (ok) revalidateTag("prices", "max");
  } else if (source === "comtrade") {
    const r = await runTradeIngest(db, { budgetMs });
    ok = r.ok; message = `${r.status}: ${r.calls} calls, ${r.rowsUpserted} rows, ${r.pending} calls still queued${r.error ? ` · ${r.error}` : ""}`;
  } else if (source === "wits") {
    const r = await runTariffIngest(db, { budgetMs });
    ok = r.ok; message = `${r.status}: ${r.calls} calls, ${r.rowsUpserted} rates, ${r.pending} calls still queued${r.error ? ` · ${r.error}` : ""}`;
  } else if (source === "fx") {
    const r = await runFxIngest(db);
    ok = r.ok; message = r.ok ? `${r.rows} rates` : (r.error ?? "failed");
  } else if (source === "alerts") {
    const r = await runAlerts(db);
    ok = r.ok; message = `${r.watches} watches, ${r.sent} emails sent, ${r.failed} failed${"error" in r && r.error ? ` · ${r.error}` : ""}`;
  } else return { source, ok: false, message: "Unknown source." };
  if (ok && source !== "mandi" && source !== "alerts") revalidateTag("trade", "max");
  refresh();
  return { source, ok, message };
}

export type UploadResult = (TradestatImportResult & { file: string }) | { ok: false; error: string; file?: string } | null;

const MAX_BYTES = 4 * 1024 * 1024;

export async function uploadTradestat(_: UploadResult, form: FormData): Promise<UploadResult> {
  if (!(await isAdmin())) return { ok: false, error: "Not signed in." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a CSV file." };
  if (file.size > MAX_BYTES) return { ok: false, error: "The file is larger than 4 MB. Split it by month or product.", file: file.name };
  if (!/\.csv$/i.test(file.name)) return { ok: false, error: "Upload a .csv file (in Excel: File → Save As → CSV).", file: file.name };
  const result = await importTradestat(getDb(), await file.text());
  if (result.rows > 0) revalidateTag("trade", "max");
  refresh();
  return { ...result, file: file.name };
}

// ── Compliance checklist editor ──────────────────────────────────────────────

export type ComplianceResult = { ok: boolean; message: string } | null;

const blankToNull = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : null);

const ComplianceForm = z.object({
  id: z.coerce.number().int().positive().optional(),
  hsPrefix: z.string().trim().regex(/^(\d{2}|\d{4}|\d{6}|\d{8})?$/, "HS prefix: empty (all products) or 2, 4, 6 or 8 digits"),
  countryIso3: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Country: a 3-letter ISO code, or empty for all").nullable(),
  docName: z.string().trim().min(2, "Document name is required").max(200),
  authority: z.string().trim().min(2, "Authority is required").max(200),
  link: z.url({ protocol: /^https?$/, error: "Link must start with http:// or https://" }).max(500).nullable(),
  notes: z.string().trim().max(1000).nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999),
});

export async function saveCompliance(_: ComplianceResult, form: FormData): Promise<ComplianceResult> {
  if (!(await isAdmin())) return { ok: false, message: "Not signed in." };
  const parsed = ComplianceForm.safeParse({
    id: blankToNull(form.get("id")) ?? undefined,
    hsPrefix: String(form.get("hsPrefix") ?? ""),
    countryIso3: blankToNull(form.get("countryIso3")),
    docName: String(form.get("docName") ?? ""),
    authority: String(form.get("authority") ?? ""),
    link: blankToNull(form.get("link")),
    notes: blankToNull(form.get("notes")),
    sortOrder: blankToNull(form.get("sortOrder")) ?? 100,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues.map((i) => i.message).join(" · ") };
  const { id, ...row } = parsed.data;
  const db = getDb();
  try {
    if (id) {
      const r = await db.update(complianceRequirements).set({ ...row, updatedAt: new Date() }).where(eq(complianceRequirements.id, id)).returning({ id: complianceRequirements.id });
      if (!r.length) return { ok: false, message: "That row no longer exists." };
    } else {
      await db.insert(complianceRequirements).values(row);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: /compliance_requirements_uq/.test(msg) ? "A row with this product prefix, country and document already exists." : msg };
  }
  updateTag("compliance");
  refresh();
  return { ok: true, message: id ? "Saved." : "Added." };
}

export async function deleteCompliance(form: FormData) {
  if (!(await isAdmin())) return;
  const id = Number(form.get("id"));
  if (!Number.isInteger(id)) return;
  await getDb().execute(sql`delete from compliance_requirements where id = ${id}`);
  updateTag("compliance");
  refresh();
}
