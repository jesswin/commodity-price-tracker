import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { runIngest } from "@/lib/ingest";
import { runTradeIngest } from "@/lib/exim/ingest-trade";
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

function settled<T>(r: PromiseSettledResult<T>): T | { ok: false; error: string } {
  return r.status === "fulfilled" ? r.value : { ok: false, error: String(r.reason) };
}

/**
 * One cron for all data jobs, so the project stays inside Vercel's cron-job limit.
 * The three jobs hit different APIs (data.gov.in, UN Comtrade, Frankfurter/ExchangeRate-API + WITS),
 * so they run in parallel; each has its own time budget under maxDuration and resumes next run.
 * The single-job routes (/api/cron/ingest, /trade, /tariffs) stay for manual runs.
 */
async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  const [mandi, trade, fxTariffs] = await Promise.allSettled([
    runIngest(db, { budgetMs: 150_000 }),
    runTradeIngest(db, { budgetMs: 230_000 }),
    (async () => {
      const fx = await runFxIngest(db);
      const tariffs = await runTariffIngest(db, { budgetMs: 200_000 });
      return { ok: fx.ok && tariffs.ok, fx, tariffs };
    })(),
  ]);

  if (mandi.status === "fulfilled" && mandi.value.ok) revalidateTag("prices", "max");
  const tradeRows = trade.status === "fulfilled" ? trade.value.rowsUpserted : 0;
  const ft = fxTariffs.status === "fulfilled" ? fxTariffs.value : null;
  if (tradeRows > 0 || (ft && (ft.fx.rows > 0 || ft.tariffs.rowsUpserted > 0))) revalidateTag("trade", "max");

  const result = { mandi: settled(mandi), trade: settled(trade), fxTariffs: settled(fxTariffs) };
  const ok = Object.values(result).every((r) => r.ok);
  return Response.json({ ok, ...result }, { status: ok ? 200 : 502 });
}

export const GET = handle;
export const POST = handle;
