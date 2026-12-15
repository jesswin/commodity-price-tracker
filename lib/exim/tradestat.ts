/**
 * India Tradestat (DGCI&S) has no API, so its exports come in by manual CSV upload on the admin page.
 * Nothing is fetched from the Tradestat website.
 *
 * Accepted columns (header names are matched case-insensitively; extra columns are ignored):
 *   HS code        "HSCode", "HS Code", "ITC HS", "Commodity Code"         2–8 digits
 *   Country        "Country", "Country Name", "Destination"                 matched to our country list
 *   Period         "Period", "Month", "Year-Month"                          2024-03, 202403, Mar-2024, Mar-24
 *   Value (US$)    "Value (US$)", "Value US$", "US$", "Value USD"          ×1,000,000 if the header says "million"
 *   Quantity       "Quantity", "Qty"                                       optional
 *   Unit           "Unit", "Qty Unit", "UQC"                               optional (kg, ton/tonne/mt, quintal)
 * Values in ₹ only are rejected: we store US$, and converting would need a rate per month.
 */

export type TradestatRow = { hsCode: string; country: string; period: string; valueUsd: number; qty: number | null; qtyUnit: string | null; netWeightKg: number | null };
export type TradestatParse = { rows: TradestatRow[]; skipped: { line: number; reason: string }[]; error?: string };

/** RFC 4180 CSV (quotes, doubled quotes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) out.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) out.push(row);
  return out;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9$₹ ]/g, " ").replace(/\s+/g, " ").trim();
const ALIASES = {
  hs: ["hscode", "hs code", "itc hs", "itc hs code", "commodity code", "hs"],
  country: ["country", "country name", "destination", "partner"],
  period: ["period", "month", "year month", "yearmonth"],
  qty: ["quantity", "qty"],
  unit: ["unit", "qty unit", "uqc", "unit of quantity"],
} as const;

function findValueColumn(headers: string[]): { index: number; scale: number } | null {
  const i = headers.findIndex((h) => /(us ?\$|usd)/.test(h) && !/share|growth|%/.test(h));
  if (i === -1) return null;
  return { index: i, scale: /million|mn\b/.test(headers[i]) ? 1e6 : /lakh|lac/.test(headers[i]) ? 1e5 : /thousand|\b000\b/.test(headers[i]) ? 1e3 : 1 };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "2024-03" | "202403" | "Mar-2024" | "Mar-24" | "March 2024" → "202403". */
export function parsePeriod(v: string): string | null {
  const s = v.trim().toLowerCase();
  let m = s.match(/^(\d{4})[-/ ]?(\d{1,2})$/);
  if (m) { const mo = Number(m[2]); return mo >= 1 && mo <= 12 ? `${m[1]}${String(mo).padStart(2, "0")}` : null; }
  m = s.match(/^([a-z]{3})[a-z]*[-/ ']?(\d{2}|\d{4})$/);
  if (m) {
    const mo = MONTHS.indexOf(m[1]);
    if (mo === -1) return null;
    const y = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    return `${y}${String(mo + 1).padStart(2, "0")}`;
  }
  return null;
}

const KG_PER: Record<string, number> = { kg: 1, kgs: 1, kilogram: 1, ton: 1000, tons: 1000, tonne: 1000, tonnes: 1000, mt: 1000, ton1: 1000, qtl: 100, quintal: 100 };
const toNum = (v: string) => { const n = Number(v.replace(/[,\s]/g, "")); return v.trim() !== "" && Number.isFinite(n) ? n : null; };

export function parseTradestat(text: string): TradestatParse {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], skipped: [], error: "The file has no data rows." };
  // Tradestat files can have a title line or two above the header: use the first line that has an HS column.
  const headerAt = table.findIndex((r) => r.some((h) => (ALIASES.hs as readonly string[]).includes(norm(h))));
  if (headerAt === -1) return { rows: [], skipped: [], error: "No HS code column found (expected e.g. “HSCode”)." };
  const headers = table[headerAt].map(norm);
  const col = (names: readonly string[]) => headers.findIndex((h) => names.includes(h));
  const hsI = col(ALIASES.hs), countryI = col(ALIASES.country), periodI = col(ALIASES.period), qtyI = col(ALIASES.qty), unitI = col(ALIASES.unit);
  const value = findValueColumn(headers);
  const missing = [countryI === -1 && "Country", periodI === -1 && "Period", !value && "Value (US$)"].filter(Boolean);
  if (missing.length) {
    const inr = headers.some((h) => /₹|inr|rs\b|rupee/.test(h));
    return { rows: [], skipped: [], error: `Missing column(s): ${missing.join(", ")}.${inr && !value ? " Only ₹ values were found; upload the US$ version." : ""}` };
  }

  const rows: TradestatRow[] = [];
  const skipped: TradestatParse["skipped"] = [];
  for (let i = headerAt + 1; i < table.length; i++) {
    const r = table[i];
    const line = i + 1;
    const hs = (r[hsI] ?? "").replace(/\D/g, "");
    const country = (r[countryI] ?? "").trim();
    if (!hs && /total/i.test(r.join(" "))) continue; // totals rows
    if (!/^\d{2,8}$/.test(hs)) { skipped.push({ line, reason: "HS code is not 2–8 digits" }); continue; }
    if (!country || /^total|^all countries/i.test(country)) { skipped.push({ line, reason: "no country" }); continue; }
    const period = parsePeriod(r[periodI] ?? "");
    if (!period) { skipped.push({ line, reason: `unreadable period “${r[periodI] ?? ""}”` }); continue; }
    const raw = toNum(r[value!.index] ?? "");
    if (raw === null || raw <= 0) { skipped.push({ line, reason: "no positive US$ value" }); continue; }
    const qty = qtyI === -1 ? null : toNum(r[qtyI] ?? "");
    const unit = unitI === -1 ? null : (r[unitI] ?? "").trim().toLowerCase() || null;
    const perKg = unit ? KG_PER[unit.replace(/[^a-z0-9]/g, "")] : undefined;
    rows.push({
      hsCode: hs, country, period, valueUsd: raw * value!.scale,
      qty: qty !== null && qty > 0 ? qty : null, qtyUnit: qty !== null && qty > 0 ? unit : null,
      netWeightKg: qty !== null && qty > 0 && perKg ? qty * perKg : null,
    });
  }
  return { rows, skipped };
}
