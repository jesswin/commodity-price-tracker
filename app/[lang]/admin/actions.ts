"use server";

import { refresh, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { checkSecret, clearAdminCookie, isAdmin, setAdminCookie } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { runIngest } from "@/lib/ingest";
import { runFxIngest } from "@/lib/exim/fx";
import { runTariffIngest } from "@/lib/exim/ingest-tariffs";
import { runTradeIngest } from "@/lib/exim/ingest-trade";
import { importTradestat, type TradestatImportResult } from "@/lib/exim/tradestat-import";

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
  } else return { source, ok: false, message: "Unknown source." };
  if (ok && source !== "mandi") revalidateTag("trade", "max");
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
