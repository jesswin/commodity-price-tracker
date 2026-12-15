import { test } from "node:test";
import assert from "node:assert/strict";
import { decodePeriod, diffWatch, encodePeriod } from "./alerts-diff";

const cur = { month: "202608", year: "2025", tariff: "abc" };

test("first check records state and sends nothing", () => {
  assert.deepEqual(diffWatch({ period: null, tariff: null }, cur, "2024"), []);
});

test("new month and new year are reported", () => {
  const ev = diffWatch({ period: "202607|2024", tariff: "abc" }, cur, "2024");
  assert.deepEqual(ev, [{ kind: "month", period: "202608" }, { kind: "year", year: "2025" }]);
});

test("unchanged state sends nothing", () => {
  assert.deepEqual(diffWatch({ period: encodePeriod(cur), tariff: "abc" }, cur, "2024"), []);
});

test("data going backwards (a correction) is not an alert", () => {
  assert.deepEqual(diffWatch({ period: "202609|2025", tariff: "abc" }, cur, "2024"), []);
});

test("tariff change is reported only when there was a previous fingerprint", () => {
  assert.deepEqual(diffWatch({ period: encodePeriod(cur), tariff: "old" }, cur, "2024"), [{ kind: "tariff", year: "2024" }]);
  assert.deepEqual(diffWatch({ period: encodePeriod(cur), tariff: null }, cur, "2024"), []);
});

test("first monthly data after none is reported", () => {
  assert.deepEqual(diffWatch({ period: "|2025", tariff: null }, { ...cur, tariff: null }, null), [{ kind: "month", period: "202608" }]);
});

test("period encoding round-trips with gaps", () => {
  assert.deepEqual(decodePeriod(encodePeriod({ month: null, year: "2025", tariff: null })), { month: null, year: "2025" });
  assert.equal(decodePeriod(null), null);
});
