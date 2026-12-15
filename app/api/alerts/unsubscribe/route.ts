import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

/**
 * RFC 8058 one-click unsubscribe: mail clients POST here from the List-Unsubscribe header.
 * GET (a person following the link) goes to the manage page instead, which asks before deleting.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  if (!/^[\w-]{20,64}$/.test(token)) return new Response(null, { status: 400 });
  await getDb().execute(sql`
    with s as (delete from alert_subscribers where token = ${token} returning id)
    delete from watchlists where user_id in (select id::text from s)`);
  return new Response(null, { status: 200 });
}

export function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  return Response.redirect(new URL(`/alerts/manage?t=${encodeURIComponent(token)}`, request.url), 303);
}
