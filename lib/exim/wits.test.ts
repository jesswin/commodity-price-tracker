import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWitsUrl, parseWits } from "./wits";

// Trimmed from a real WITS response (Sri Lanka, MFN, 2021 and 2023).
const obs = (year: number, value: string, extra = "") =>
  `<generic:Obs><generic:ObsDimension id="TIME_PERIOD" value="${year}" /><generic:ObsValue value="${value}" /><generic:Attributes>` +
  `<generic:Value id="TARIFFTYPE" value="MFN" /><generic:Value id="OBS_VALUE_MEASURE" value="SimpleAverage" />${extra}` +
  `<generic:Value id="NOMENCODE" value="H6" /></generic:Attributes></generic:Obs>`;
const series = (product: string, body: string) =>
  `<generic:Series><generic:SeriesKey><generic:Value id="FREQ" value="A" /><generic:Value id="DATATYPE" value="Reported" />` +
  `<generic:Value id="PRODUCTCODE" value="${product}" /><generic:Value id="PARTNER" value="000" /><generic:Value id="REPORTER" value="144" />` +
  `</generic:SeriesKey>${body}</generic:Series>`;
const doc = (inner: string) => `<?xml version="1.0" encoding="utf-8"?><message:GenericData><message:DataSet>${inner}</message:DataSet></message:GenericData>`;

test("parseWits: real-shaped MFN rows", () => {
  const xml = doc(series("120242",
    obs(2021, "30", '<generic:Value id="TOTALNOOFLINES" value="1" /><generic:Value id="NBR_NA_LINES" value="0" /><generic:Value id="MIN_RATE" value="30" /><generic:Value id="MAX_RATE" value="30" />') +
    obs(2023, "20.000000298", '<generic:Value id="TOTALNOOFLINES" value="1" /><generic:Value id="NBR_NA_LINES" value="0" />')));
  const { rows, invalid } = parseWits(xml);
  assert.equal(invalid, 0);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], {
    reporter: "144", partner: "000", hs6: "120242", year: 2023, ratePct: 20, tariffType: "MFN",
    minRatePct: null, maxRatePct: null, lines: 1, naLines: 0,
  });
  assert.equal(rows[0].maxRatePct, 30);
});

test("parseWits: keeps specific-duty-only rows with their NA count (UI must not show 0%)", () => {
  const { rows } = parseWits(doc(series("100630", obs(2021, "0", '<generic:Value id="TOTALNOOFLINES" value="5" /><generic:Value id="NBR_NA_LINES" value="5" />'))));
  assert.equal(rows[0].naLines, rows[0].lines);
});

test("parseWits: skips malformed observations and series", () => {
  const { rows, invalid } = parseWits(doc(
    series("12024", obs(2021, "5")) + // not 6 digits
    series("120242", obs(2021, "abc") + obs(2022, "5").replace("MFN", "XYZ") + obs(2023, "7")),
  ));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].year, 2023);
  assert.equal(invalid, 3);
});

test("parseWits: empty document", () => {
  assert.deepEqual(parseWits("Not Found - NoRecordsFound"), { rows: [], invalid: 0 });
});

test("buildWitsUrl", () => {
  const u = buildWitsUrl({ reporter: "392", partner: "000", products: ["120241", "120242"], startYear: 2020, endYear: 2025 });
  assert.equal(u.toString(), "https://wits.worldbank.org/API/V1/SDMX/V21/rest/data/DF_WITS_Tariff_TRAINS/A.392.000.120241+120242.reported/?startperiod=2020&endperiod=2025");
});
