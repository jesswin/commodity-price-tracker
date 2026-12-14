import { getPricesForExport } from "@/lib/queries";
import type { PriceRow } from "@/lib/queries-types";
import { parsePriceQuery } from "@/lib/search-params";
import { convertPrice, UNITS, type Unit } from "@/lib/units";

const COLS: Record<string, { label: string; get: (r: PriceRow, u: Unit) => string | number; price?: boolean }> = {
  state: { label: "State", get: (r) => r.state },
  district: { label: "District", get: (r) => r.district },
  market: { label: "Market", get: (r) => r.market },
  commodity: { label: "Commodity", get: (r) => r.commodity },
  variety: { label: "Variety", get: (r) => r.variety },
  grade: { label: "Grade", get: (r) => r.grade },
  min: { label: "Min", get: (r, u) => round(convertPrice(r.min, u), u), price: true },
  modal: { label: "Modal", get: (r, u) => round(convertPrice(r.modal, u), u), price: true },
  max: { label: "Max", get: (r, u) => round(convertPrice(r.max, u), u), price: true },
  change: { label: "Change vs previous day (%)", get: (r) => (r.changePct === null ? "" : r.changePct.toFixed(2)) },
  date: { label: "Date", get: (r) => r.date },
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

  const rows = await getPricesForExport(query);
  const header = cols.map((c) => (COLS[c].price ? `${COLS[c].label} (${UNITS[unit].label})` : COLS[c].label));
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
