import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, parsePeriod, parseTradestat } from "./tradestat";

test("parseCsv: quotes, commas, CRLF, BOM", () => {
  assert.deepEqual(parseCsv('﻿a,"b, c","d ""q"""\r\n1,2,3\r\n\r\n'), [["a", "b, c", 'd "q"'], ["1", "2", "3"]]);
});

test("parsePeriod", () => {
  assert.equal(parsePeriod("2024-03"), "202403");
  assert.equal(parsePeriod("202403"), "202403");
  assert.equal(parsePeriod("Mar-2024"), "202403");
  assert.equal(parsePeriod("Mar-24"), "202403");
  assert.equal(parsePeriod("March 2024"), "202403");
  assert.equal(parsePeriod("2024-13"), null);
  assert.equal(parsePeriod("FY24"), null);
});

test("parseTradestat: title line, US$ million, units, totals and bad rows", () => {
  const csv = [
    "Export :: Commodity-wise, Country-wise,,,,",
    'S.No.,HSCode,Commodity,Country,Month,Value (US$ Million),Quantity,Unit',
    '1,12024210,"Groundnut kernels, HPS",INDONESIA,Mar-2024,12.5,8000,TON',
    "2,1202.42.20,Groundnut bold,VIETNAM SOC REP,2024-03,1.25,,",
    "3,abc,Bad,UAE,2024-03,1,1,KGS",
    "4,12024210,Bad period,UAE,FY24,1,1,KGS",
    ",,Total,,,13.75,,",
  ].join("\n");
  const { rows, skipped, error } = parseTradestat(csv);
  assert.equal(error, undefined);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { hsCode: "12024210", country: "INDONESIA", period: "202403", valueUsd: 12_500_000, qty: 8000, qtyUnit: "ton", netWeightKg: 8_000_000 });
  assert.equal(rows[1].hsCode, "12024220");
  assert.equal(rows[1].qty, null);
  assert.deepEqual(skipped.map((s) => s.line), [5, 6]);
});

test("parseTradestat: rejects files without the needed columns", () => {
  assert.match(parseTradestat("a,b\n1,2").error!, /HS code/);
  assert.match(parseTradestat("HSCode,Country,Month,Value (₹ Lakh)\n1202,UAE,2024-03,5").error!, /US\$/);
});
