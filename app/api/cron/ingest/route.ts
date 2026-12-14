import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { runIngest } from "@/lib/ingest";

export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed
  // Vercel Cron sends "Authorization: Bearer <CRON_SECRET>"; x-cron-secret is accepted for manual calls.
  const header = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? request.headers.get("x-cron-secret") ?? "";
  const a = Buffer.from(header), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  // Budget leaves headroom for in-flight retries within maxDuration.
  const summary = await runIngest(getDb(), { budgetMs: 150_000 });
  if (summary.ok) revalidateTag("prices", "max");
  return Response.json(summary, { status: summary.ok ? 200 : 502 });
}

export const GET = handle;
export const POST = handle;
