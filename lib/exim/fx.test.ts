import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFxOpen, parseFxSeries } from "./fx";

test("parseFxSeries: real response shape", () => {
  const rows = parseFxSeries({
    amount: 1.0, base: "USD", start_date: "2026-12-01", end_date: "2026-12-02",
    rates: { "2026-12-01": { INR: 92.5, EUR: 0.93 }, "2026-12-02": { INR: 92.99 } },
  });
  assert.deepEqual(rows, [
    { date: "2026-12-01", base: "USD", quote: "INR", rate: 92.5 },
    { date: "2026-12-01", base: "USD", quote: "EUR", rate: 0.93 },
    { date: "2026-12-02", base: "USD", quote: "INR", rate: 92.99 },
  ]);
});

test("parseFxSeries: rejects junk", () => {
  assert.throws(() => parseFxSeries({ base: "USD", rates: { "2026-12-01": { INR: -1 } } }));
  assert.throws(() => parseFxSeries({ message: "not found" }));
});

test("parseFxOpen: keeps non-ECB currencies, dated by the update time", () => {
  const rows = parseFxOpen({
    result: "success", base_code: "USD", time_last_update_unix: 1797292951,
    rates: { USD: 1, AED: 3.6725, INR: 92.1, BDT: 124.77 },
  }, new Set(["INR"]));
  assert.deepEqual(rows, [
    { date: "2026-12-15", base: "USD", quote: "AED", rate: 3.6725 },
    { date: "2026-12-15", base: "USD", quote: "BDT", rate: 124.77 },
  ]);
  assert.throws(() => parseFxOpen({ result: "error", "error-type": "unsupported-code" }, new Set()));
});
