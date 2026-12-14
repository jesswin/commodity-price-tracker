import { getRequestI18n } from "@/lib/i18n/request";
import type { Messages } from "@/lib/i18n/messages/en";
import { getPricesForExport } from "@/lib/queries";
import type { PriceRow } from "@/lib/queries-types";
import { parsePriceQuery } from "@/lib/search-params";
import { convertPrice, UNITS, type Unit } from "@/lib/units";

const COLS: Record<string, { label: (m: Messages) => string; get: (r: PriceRow, u: Unit) => string | number; price?: boolean }> = {
  state: { label: (m) => m.common.state, get: (r) => r.state },
  district: { label: (m) => m.common.district, get: (r) => r.district },
  market: { label: (m) => m.common.market, get: (r) => r.market },
  commodity: { label: (m) => m.common.commodity, get: (r) => r.commodity },
  variety: { label: (m) => m.common.variety, get: (r) => r.variety },
  grade: { label: (m) => m.common.grade, get: (r) => r.grade },
  min: { label: (m) => m.common.min, get: (r, u) => round(convertPrice(r.min, u), u), price: true },
  modal: { label: (m) => m.common.modal, get: (r, u) => round(convertPrice(r.modal, u), u), price: true },
  max: { label: (m) => m.common.max, get: (r, u) => round(convertPrice(r.max, u), u), price: true },
  change: { label: (m) => m.table.csvChange, get: (r) => (r.changePct === null ? "" : r.changePct.toFixed(2)) },
  date: { label: (m) => m.common.date, get: (r) => r.date },
};
const round = (v: number, u: Unit) => Number(v.toFixed(UNITS[u].decimals));

/** CSV cell: quote, and neutralise leading = + - @ so spreadsheets don't run it as a formula. */
function cell(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const query = parsePriceQuery(sp);
  const unit: Unit = sp.unit && sp.unit in UNITS ? (sp.unit as Unit) : "quintal";
  const cols = (sp.cols?.split(",") ?? Object.keys(COLS)).filter((c) => c in COLS);
  if (cols.includes("variety") && !cols.includes("grade")) cols.splice(cols.indexOf("variety") + 1, 0, "grade");

  const [raw, t] = await Promise.all([getPricesForExport(query), getRequestI18n()]);
  const rows = t.rows(raw);
  const header = cols.map((c) => (COLS[c].price ? `${COLS[c].label(t.m)} (${t.m.units[unit].label})` : COLS[c].label(t.m)));
  const body = rows.map((r) => cols.map((c) => cell(COLS[c].get(r, unit))).join(","));
  const csv = "﻿" + [header.map(cell).join(","), ...body].join("\r\n"); // BOM so Excel reads ₹ correctly
  const name = ["mandi-prices", query.state, query.district, query.market, query.commodity, rows[0]?.date].filter(Boolean).join("-");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
