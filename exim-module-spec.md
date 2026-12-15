# Spec: Export/Import Intelligence module (merge into the existing Mandi dashboard)

## Context
This repo already has a working **Mandi price dashboard** (Agmarknet commodity prices across states and mandis, light and dark themes).
Add an **Export/Import Intelligence** module to the SAME app, so the product becomes one dashboard:
**domestic mandi prices + global export markets for the same commodity**.

Target users: new and experienced Indian exporters, starting with **food & agri** (oilseeds, spices, rice, pulses and so on).
The product's edge is **clarity and UX**, not more raw data. Every screen should answer one question a newcomer actually has:
"What should I export, where, at what price, what duty do I pay, and will I make money?"

## Step 0: before writing any code
1. Explore the repo and report: framework and version, folder structure, DB/ORM, styling/UI library, theme system, data-fetching and caching pattern, how the mandi data is ingested and stored, and existing env vars.
2. Propose a plan that fits the EXISTING conventions (same DB, same ORM, same component library, same theme tokens). Do not introduce a second framework or styling system.
3. List any new dependencies you want, with one line on why each one is needed.
4. **Wait for my approval before implementing.**

## Hard rules
- **Use only documented official APIs or manual file uploads. No scraping of any website.**
- Never commit secrets. Add new keys to `.env.example`.
- Ingestion jobs must be idempotent (upserts), respect rate limits, retry with backoff, and log every run.
- Show a "Data as of <period> · Source: <name>" badge on every chart and table.
- Every number has a visible unit (USD, ₹, kg, tonne, quintal, %).
- Commit at the end of each phase with a clear message, and give me a short summary of what was built and what's left.

## Data sources

| Source | Use | Access | Notes |
|---|---|---|---|
| **UN Comtrade API** (comtradeapi.un.org) | World trade by reporter × partner × HS × year/month: value USD, quantity, net weight | Free key, header `Ocp-Apim-Subscription-Key` | Free tier is about 500 calls/day and up to 100k rows/call. Use the reference endpoints to get reporter/partner codes; don't hardcode them (India's Comtrade reporter code should be 699, but verify). Licence: free tier is internal use only. Add a TODO/flag that public launch needs a paid redistribution licence. |
| **WTO Timeseries API** (api.wto.org/timeseries/v1) | Tariff indicators, trade stats | Free key, header `Ocp-Apim-Subscription-Key` | Read the docs at apiportal.wto.org first |
| **World Bank WITS API** (wits.worldbank.org/witsapiintro.aspx) | MFN and preferential tariff rates at HS 6-digit level | Public REST/SDMX | Use it for the "duty India faces in country X" feature |
| **India Tradestat / DGCI&S** | India's monthly exports by HS 8-digit × country | **No API.** Build an admin CSV upload + parser instead | Do not scrape tradestat |
| **FX**: Frankfurter API (api.frankfurter.app) | USD/INR and other rates | Free, no key | Cache daily |
| **Agmarknet** (already in this repo) | Domestic price for the profit calculator | Reuse the existing module | Convert ₹/quintal to ₹/kg to USD/kg |

Env vars: `COMTRADE_API_KEY`, `WTO_API_KEY`.

## Data model (adapt to the existing ORM)
- `hs_codes`: code, level (2/4/6/8), parent_code, description, keywords[] (English + common Hindi names), `agmarknet_commodity` (nullable link to the mandi commodity)
- `countries`: iso3, name, region, comtrade_code
- `trade_flows`: reporter_iso3, partner_iso3 ("WLD" = world), hs_code, flow (export/import), freq (A/M), period, value_usd, qty, qty_unit, net_weight_kg, source, fetched_at. Unique on (reporter, partner, hs, flow, freq, period, source).
- `tariffs`: importer_iso3, exporter_iso3 (or "MFN"), hs6, rate_pct, tariff_type (MFN/preferential/FTA name), year, source
- `fx_rates`: date, base, quote, rate
- `compliance_requirements`: hs_prefix, country_iso3 (nullable = all), doc_name, authority, link, notes (seeded manually; editable in admin)
- `watchlists`: user_id, hs_code, country_iso3 (Phase 3)
- `ingestion_runs`: source, started_at, finished_at, status, rows_upserted, error

## Seed scope (Phase 1): about 50 agri HS codes
Start with: 1202 (groundnuts), 1508 (groundnut oil), 1207 (other oilseeds incl. sesame), 1512 (sunflower oil), 2306 (oilcake), 1006 (rice), 1001 (wheat), 1005 (maize), 0713 (pulses), 0904 (pepper/chilli), 0909 (cumin and seed spices), 0910 (turmeric, ginger), 0908 (cardamom), 0902 (tea), 0901 (coffee), 0801 (cashew), 0703 (onion, garlic), 0702 (tomato), 0804 (mango and others), 0806 (grapes), 0803 (banana), 0306 (shrimp), 1701 (sugar), 2401 (tobacco), 5201 (cotton). Fill the rest of the 50 with high-volume Indian agri exports at 4-digit level, then add their 6-digit children.
Map each to its Agmarknet commodity where one exists.

## Screens and UX

### 1. Unified shell
- One sidebar: **Mandi Prices | Export Markets | (Import: coming soon)**, same theme and design tokens as the existing app.
- **One global search** across mandi commodities AND HS codes. Typing "groundnut oil", "moongphali" or "1508" all resolve. Use fuzzy matching (Postgres trigram or a client-side fuzzy lib, whichever fits the stack).

### 2. Commodity hub `/commodity/[slug]` (this is where the two products merge)
- Tabs: **Domestic (mandi)** | **Export markets** | **Profit check**
- The existing mandi page gets an "Export view" card: top 3 importing countries, best export price in $/kg vs today's mandi price converted to $/kg.

### 3. Market Finder `/export/[hs]`
- Ranked table of importing countries: import value, 5-year growth (CAGR), India's share, India's rank, top 3 competitor exporters.
- World choropleth map, synced with the table (hover highlights both).
- Year selector; sortable columns; "Where India is losing share" callout.

### 4. Price Benchmark (section on the Market Finder page)
- Unit value = value / quantity, shown as **$/kg** by destination.
- India vs competitors per country; trend line over years.
- Flag outliers and rows with missing quantity, and don't show junk numbers.

### 5. Duty Check
- For a chosen HS + destination: MFN rate vs the preferential rate India gets (FTA name), with year and source.

### 6. Profit Calculator
- Inputs: domestic buy price (prefilled from the latest mandi modal price, editable), processing/packing cost, freight per tonne (manual input), destination (duty auto-filled), expected sale price (prefilled from the unit-value benchmark).
- Output: margin per tonne in ₹ and USD, plus a breakeven sale price.
- State lives in URL query params so it can be shared.

### 7. Country page `/export/country/[iso3]` (Phase 3)
- What this country imports from India, the trend, the top products, and the duty profile.

### 8. Compliance checklist (Phase 3)
- Per HS × country: required documents (IEC, RCMC/APEDA, FSSAI, phytosanitary, certificate of origin) with authority and link. Seeded content, editable in an admin page.

### UX requirements (non-negotiable)
- Plain-language tooltips for jargon: HS code, unit value, CIF/FOB, MFN, preferential tariff, CAGR.
- Skeleton loaders, useful empty states ("No quantity data reported for this country"), and error states with a retry button.
- Number formatting: ₹ in lakh/crore, USD in K/M/B, with full values in tooltips.
- Fully responsive; tables collapse into cards on mobile.
- Fast: cache API responses and use static/ISR pages for HS and country pages where the framework supports it.
- Charts: one library only (match the existing one if the app has one), and the same colours in light and dark themes.

## Ingestion
- Scheduled jobs (use the existing cron/job pattern in this repo):
  - Comtrade annual: for each seeded HS, fetch World → all partners (imports) and India → all partners (exports) for the last 6 years. Budget calls to stay under the daily limit, and spread over several days if needed (a queue with resume support).
  - Comtrade monthly: latest available months for the seeded HS codes.
  - WITS/WTO tariffs: yearly refresh.
  - FX: daily.
- A small admin page: last run per source, row counts, errors, a "run now" button, and the Tradestat CSV upload.
- Unit tests for every API response parser and the unit-value calculation.

## Phases
- **Phase 1:** schema + Comtrade ingestion + global search + Market Finder + Price Benchmark, for the seeded HS codes.
- **Phase 2:** Duty Check (WITS/WTO) + Profit Calculator + Commodity hub merge with the mandi pages + FX.
- **Phase 3:** Country pages + compliance checklist + watchlists/email alerts (new monthly data, tariff change) + SEO pages ("Who imports <product> from India").

Start with Step 0 and stop for my approval.
