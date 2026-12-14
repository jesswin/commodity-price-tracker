import { existsSync } from "node:fs";
import { DATA_GOV_BASE_URL, ACTIVE_RESOURCE_ID } from "../lib/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const apiKey = process.env.DATA_GOV_API_KEY;
if (!apiKey) {
  console.error("DATA_GOV_API_KEY is not set. Add it to .env.local");
  process.exit(1);
}

const resourceId = process.argv[2] || ACTIVE_RESOURCE_ID;
const url = new URL(`${DATA_GOV_BASE_URL}/${resourceId}`);
url.searchParams.set("api-key", apiKey);
url.searchParams.set("format", "json");
url.searchParams.set("offset", "0");
url.searchParams.set("limit", "1000");

console.log(`Resource: ${resourceId}`);
const res = await fetch(url, { headers: { Accept: "application/json" } });
console.log(`HTTP ${res.status} ${res.statusText}`);
const text = await res.text();

type ApiBody = {
  title?: string; status?: string; message?: string; updated_date?: string;
  total?: number; count?: number; limit?: string | number; offset?: string | number;
  field?: unknown[]; records?: Record<string, unknown>[];
};
let body: ApiBody;
try {
  body = JSON.parse(text);
} catch {
  console.error("Non-JSON response:\n", text.slice(0, 500));
  process.exit(1);
}

const records: Record<string, unknown>[] = body.records ?? [];
console.log("title:", body.title);
console.log("status:", body.status, body.message ?? "");
console.log("updated_date:", body.updated_date);
console.log("total:", body.total, "| count:", body.count, "| limit:", body.limit, "| offset:", body.offset);
console.log("field defs:", JSON.stringify(body.field ?? [], null, 0));
console.log("record keys:", records[0] ? Object.keys(records[0]).join(", ") : "(no records)");
console.log("sample rows:");
console.dir(records.slice(0, 3), { depth: null });

if (!records.length) process.exit(2);
