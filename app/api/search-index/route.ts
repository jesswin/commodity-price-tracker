import { getSearchIndex } from "@/lib/queries";

/** States, markets and commodities for the ⌘K palette. Cached with the "prices" tag. */
export async function GET() {
  return Response.json(await getSearchIndex());
}
