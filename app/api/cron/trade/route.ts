import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { runTradeIngest } from "@/lib/exim/ingest-trade";

export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed
  const header = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? request.headers.get("x-cron-secret") ?? "";
  const a = Buffer.from(header), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Works through the Comtrade call queue for ~4 minutes; the rest resumes on the next run. */
async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const summary = await runTradeIngest(getDb(), { budgetMs: 240_000 });
  if (summary.rowsUpserted > 0) revalidateTag("trade", "max");
  return Response.json(summary, { status: summary.ok ? 200 : 502 });
}

export const GET = handle;
export const POST = handle;
