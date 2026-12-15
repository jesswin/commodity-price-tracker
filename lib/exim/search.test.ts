import { test } from "node:test";
import assert from "node:assert/strict";
import { HS_SEED } from "./hs-seed";
import { dice, searchProducts } from "./search";

const items = [
  ...HS_SEED.map((s) => ({ code: s.code, name: s.name, keywords: s.keywords })),
  { code: "120241", name: "Ground-nuts, in shell", keywords: [] },
];
const first = (q: string) => searchProducts(items, q)[0]?.code;

test("search by HS code (exact and prefix)", () => {
  assert.equal(first("1508"), "1508");
  assert.equal(first("12024"), "120241");
  assert.equal(first("15.08"), "1508");
});

test("search by English and Hindi names", () => {
  assert.equal(first("groundnut oil"), "1508");
  assert.equal(first("moongphali"), "1202");
  assert.equal(first("मूंगफली"), "1202");
});

test("typo tolerance", () => {
  assert.equal(first("groundnot"), "1202");
  assert.equal(first("turmerik"), "0910");
});

test("no junk matches", () => {
  assert.equal(searchProducts(items, "xyzzyq").length, 0);
  assert.equal(searchProducts(items, "").length, 0);
});

test("dice", () => {
  assert.equal(dice("abc", "abc"), 1);
  assert.equal(dice("", "abc"), 0);
  assert.ok(dice("groundnut", "groundnot") > 0.6);
});

test("hsShortName keeps the official wording after the chapter word", async () => {
  const { hsShortName } = await import("./hs-visual");
  assert.equal(hsShortName("Vegetables, alliaceous; onions and shallots, fresh or chilled"), "Onions and shallots, fresh or chilled");
  assert.equal(hsShortName("Seeds of cumin"), "Seeds of cumin");
});
