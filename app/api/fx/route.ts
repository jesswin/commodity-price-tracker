import { getFxTable } from "@/lib/exim/queries";

/** Exchange rates for the currency switch (public reference data, no secrets). */
export async function GET() {
  const table = await getFxTable();
  return Response.json(table, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
}
