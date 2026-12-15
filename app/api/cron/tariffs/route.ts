import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { runFxIngest } from "@/lib/exim/fx";
import { runTariffIngest } from "@/lib/exim/ingest-tariffs";

export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed
  const header = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? request.headers.get("x-cron-secret") ?? "";
  const a = Buffer.from(header), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Daily: FX rates (one call), then ~4 minutes of the WITS tariff queue; the rest resumes next run. */
async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  const fx = await runFxIngest(db);
  const tariffs = await runTariffIngest(db, { budgetMs: 230_000 });
  if (fx.rows > 0 || tariffs.rowsUpserted > 0) revalidateTag("trade", "max");
  const ok = fx.ok && tariffs.ok;
  return Response.json({ ok, fx, tariffs }, { status: ok ? 200 : 502 });
}

export const GET = handle;
export const POST = handle;
