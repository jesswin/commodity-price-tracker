# Mandi to Market: mandi prices and export markets for Indian crops

Daily wholesale (APMC mandi) prices for every commodity, state, district and market in India, from
AGMARKNET via the Government of India Open Data API, and the export side: where Indian farm products sell
abroad, what buyers pay, import duties, documents and alerts (UN Comtrade, WITS, Frankfurter). Light and dark themes, SEO-friendly pages,
price history built from our own daily snapshots.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 + shadcn/ui (Base UI) ·
next-themes · Recharts · PostgreSQL + Drizzle ORM · Zod · Vercel Cron

## Quick start (local)

Requires Node.js 20.12+ (22 recommended).

```bash
npm install
cp .env.example .env.local      # then fill in DATA_GOV_API_KEY and CRON_SECRET
npm run db:local                # terminal 1: local Postgres on :54329 (leave running)
npm run db:migrate              # terminal 2: create tables
npm run ingest                  # pull today's prices (~10–60 s, depends on data.gov.in)
npm run dev                     # http://localhost:3000
```

`npm run db:local` starts a real PostgreSQL 18 server from npm (`embedded-postgres`), with no Docker or
Homebrew. Data is stored in `./.data/postgres` (git-ignored). You can point `DATABASE_URL` at any other
Postgres instead.

## Environment variables

| Variable | Required | What it is |
|---|---|---|
| `DATA_GOV_API_KEY` | yes | Your data.gov.in API key. **Server-side only**: never prefix it with `NEXT_PUBLIC_`. |
| `DATABASE_URL` | yes | Postgres connection string (Neon / Supabase in production, local server in dev). |
| `CRON_SECRET` | yes | Random string protecting `/api/cron/ingest`. Generate with `openssl rand -hex 24`. |
| `DATA_GOV_RESOURCE_ID` | no | Override the AGMARKNET resource (default in `lib/config.ts`). |
| `NEXT_PUBLIC_SITE_URL` | no | Canonical site URL for sitemap / canonical links. On Vercel the production domain is used automatically. |
| `DB_POOL_MAX` | no | Connections per server instance (default 3). |
| `COMTRADE_API_KEY` | for Export markets | UN Comtrade subscription key (free tier: ~500 calls/day). **Server-side only.** Without it, `ingest:trade` falls back to Comtrade's public preview API (1 year, 500 rows per call), which is enough to try the pages locally. |
| `ADMIN_SECRET` | for `/admin` | Passphrase for the admin page (ingest status, "Run now", Tradestat upload). Generate with `openssl rand -hex 24`. Without it `/admin` stays locked. |
| `RESEND_API_KEY` | for email alerts | [Resend](https://resend.com) API key, used to send alert emails. **Server-side only.** Without it, development prints emails to the server log and production hides the alert form. |
| `ALERTS_FROM_EMAIL` | for email alerts | Sender, e.g. `Alerts <alerts@yourdomain.in>`, on a domain verified in Resend. |

### Getting a data.gov.in API key

1. Register / sign in at [data.gov.in](https://data.gov.in).
2. Go to **My Account → Generate Key** (the API key section of your dashboard).
3. Copy it into `DATA_GOV_API_KEY`. Run `npm run check-api` to confirm it works: it prints the total
   record count, field names and sample rows.

## Data source and its limits

- **Resource:** “Current Daily Price of Various Commodities from Various Markets (Mandi)”,
  `9ef84268-d588-465a-a308-a864a43d0070`. Verified working; the fallback resource (“Variety-wise Daily
  Market Prices Data of Commodity”) is not needed but can be set via `DATA_GOV_RESOURCE_ID`.
- Fields: `state, district, market, commodity, variety, grade, arrival_date (dd/mm/yyyy), min_price,
  max_price, modal_price`. Prices are **₹ per quintal (100 kg)**.
- The API returns **only the latest day**. History therefore starts on the day you first ingest and
  grows one day at a time; charts and “change vs previous day” fill in as snapshots accumulate.
- data.gov.in is slow and rate-limits bursts (HTTP 429). We have seen the same 12 pages take 11 s on one
  run and 7+ minutes on another.

## Data pipeline

`lib/ingest.ts` (used by both the cron route and `npm run ingest`):

1. Fetch pages of 1,000 records (3 in parallel), each validated with Zod (`lib/api-client.ts`).
   Retries timeouts, 5xx and 429 with exponential backoff; 4xx (e.g. a bad key) fail fast.
2. Normalise names: trim, collapse spaces, title-case while keeping acronyms (“APMC”), tidy bracket
   spacing; build ASCII slugs (`Kozhikode(Calicut)` → `kozhikode-calicut`). Map commodities to
   categories (`lib/categories.ts`, default “Other”).
3. Skip broken rows (zero/negative prices, min > max, modal outside min–max, bad dates).
4. **Write each page as it arrives** (upsert states → districts → markets → commodities → prices). Prices
   are unique on `(market, commodity, variety, grade, arrival_date)`; unchanged rows aren't rewritten.
5. Log every run in `ingest_runs` (inserted / updated / unchanged / skipped). Runs have a time budget:
   if the API is slow, the run stops starting new pages, is recorded as `partial`, and page order is
   shuffled so the next run covers what was missed. **Nothing is ever deleted**, so the site keeps
   serving the last stored data during API outages.
6. On success the cron route invalidates the `prices` cache tag so pages refresh.

### Running ingestion

- Locally: `npm run ingest`
- Manually against a deployment:
  `curl -H "Authorization: Bearer $CRON_SECRET" https://your-site/api/cron/ingest`
- Automatically: Vercel Cron (`vercel.json`) calls `/api/cron/daily` once a day at 13:30 UTC (7 PM IST). It runs the mandi, Comtrade and FX + WITS jobs in parallel, each with its own time budget. Alerts run separately at 04:00 UTC. That is 2 cron jobs in total, which fits the Hobby plan. A `partial` run is finished by the next day's run, or trigger one manually (above).

## Deploying to Vercel

1. Create a Postgres database ([Neon](https://neon.tech) or [Supabase](https://supabase.com) free tier)
   and copy its connection string. For Supabase use the **transaction pooler** URL (port 6543); the
   app already disables prepared statements for pooler compatibility.
2. Import the repo in Vercel and set `DATA_GOV_API_KEY`, `DATABASE_URL`, `CRON_SECRET`, `COMTRADE_API_KEY`, `ADMIN_SECRET`, `RESEND_API_KEY` and `ALERTS_FROM_EMAIL` for
   Production (and Preview if you use it).
3. Run migrations against the production DB once from your machine:
   `DATABASE_URL="postgres://…" npm run db:migrate`
4. Seed today's data so the first build has something to show:
   `DATABASE_URL="postgres://…" npm run ingest`, and for Export markets
   `DATABASE_URL="postgres://…" npm run seed:exim && DATABASE_URL="postgres://…" npm run ingest:trade`
   (and `npm run ingest:tariffs` for duties and FX)
5. Deploy. The build reads the database to prerender pages, so `DATABASE_URL` must be set for builds.

> **Vercel plan note:** the Hobby plan only allows cron jobs that run **once a day**, so `vercel.json`
> uses just two: `/api/cron/daily` (all data jobs) and `/api/cron/alerts`. The single-job routes
> (`/api/cron/ingest`, `/trade`, `/tariffs`) are kept for manual `curl` runs and are not scheduled.

## Project layout

```
proxy.ts             rewrites each page request to /<lang>/… from the `lang` cookie (URLs never change)
app/                 routes (App Router)
  [lang]/            every page, under a language root segment (en, hi, mr, gu, ta, te)
  api/cron/daily     protected daily job: mandi + Comtrade + FX/WITS in parallel (Vercel Cron)
  api/cron/ingest    protected mandi ingestion endpoint (manual)
  api/cron/trade     protected Comtrade ingestion endpoint (manual)
  api/cron/tariffs   protected WITS tariff + FX ingestion endpoint (manual)
  api/cron/alerts    protected email-alerts job (Vercel Cron, daily, after the data jobs)
  api/alerts/unsubscribe  one-click unsubscribe (RFC 8058)
  [lang]/export/countries, [lang]/export/country/[iso3]   country pages
  [lang]/export/[hs]/importers   "Who imports <product> from India?" (SEO)
  [lang]/alerts/confirm, [lang]/alerts/manage   alert opt-in and manage/unsubscribe
  [lang]/admin       ingest status, "Run now", Tradestat CSV upload (behind ADMIN_SECRET, noindex)
  [lang]/export      Export markets: product list and /export/[hs] (Market Finder, Price Benchmark, Duty Check)
                     and /export/[hs]/profit (Profit Calculator)
  api/export         CSV export of the current table view
  api/watchlist      latest prices for a watchlist (list lives in the browser)
  api/search-index   data for the ⌘K palette
  prices/[state]/[commodity], market/[state]/[district]/[market]/[commodity], commodity/[commodity]
components/          ui (shadcn), charts, tables, layout, dashboard, detail, seo, watchlist, price
lib/                 api-client, ingest, db, queries (all DB reads), formatters, normalisation, units
  i18n/              language config, UI dictionaries (messages/*.ts), commodity and state names (names.ts)
db/                  Drizzle schema + SQL migrations
scripts/             check-api, migrate, ingest, db-local
```

Pages never call data.gov.in. All reads go through `lib/queries.ts`, cached with `'use cache'` on the
`mandi` profile (3-hour revalidate, see `next.config.ts`) and tagged `prices`.

## Languages

English, Hindi, Marathi, Gujarati, Tamil and Telugu, picked from the language menu in the header.

- **No URL change.** The choice is stored in a `lang` cookie. `proxy.ts` rewrites (does not redirect) each page
  request to `/<lang>/<path>`, so every language is its own prerendered, cached tree under `app/[lang]`, and
  `<html lang>` is correct. Visitors without the cookie, including search crawlers, get English, so canonical
  URLs and the sitemap are unchanged.
- **UI text** lives in `lib/i18n/messages/<lang>.ts`. Each file must have exactly the shape of `en.ts`, which
  TypeScript enforces; `{name}` placeholders are filled at render, `{ one, other }` pairs follow `Intl.PluralRules`.
- **Commodity and state names** are translated through `lib/i18n/names.ts`, keyed by the slug of the AGMARKNET
  name. Commodities without an entry fall back to the English name, so a new AGMARKNET commodity never breaks a
  page. Add a row there to translate it. **Market and district names** are always shown as AGMARKNET publishes them.
- DB queries stay language-neutral (and shared in the cache); names are translated after reading. API routes
  (search, watchlist, CSV) read the cookie, and ⌘K search matches both the translated and the English name.
- Dates use each language's month names; prices keep Latin digits and Indian grouping (₹1,00,000).
- Indian scripts use Noto Sans (Devanagari, Gujarati, Tamil or Telugu), loaded only for the active language.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` / `build` / `start` / `lint` | Next.js |
| `npm run check-api` | Call data.gov.in with your key and print the response shape |
| `npm run db:local` | Start local Postgres (port 54329) |
| `npm run db:generate` | Generate a migration after editing `db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:studio` | Browse the DB with Drizzle Studio |
| `npm run ingest` | Run one ingestion |
| `npm run seed:exim` | Load HS codes and countries from Comtrade's reference files, and the starter compliance checklist (safe to re-run) |
| `npm run ingest:trade` | Work through the Comtrade call queue (`-- --only 1202,1508`, `-- --max-calls 20`) |
| `npm run ingest:tariffs` | Refresh FX rates, then work through the WITS tariff queue (`-- --max-calls 50`) |
| `npm run ingest:fx` | FX rates only (first run backfills ECB history from 2015) |
| `npm test` | Unit tests (Node's built-in runner): every parser (AGMARKNET, Comtrade, WITS, Frankfurter, Tradestat CSV), trade and profit maths, product search |
| `npm run build:map` | Rebuild `public/geo/world.json` (only if you change the map) |

## Export markets (EXIM, Phase 1)

`/export` lists ~50 farm product groups (HS 4-digit, with their 6-digit codes). Each product page
(`/export/1202`) shows, for a chosen year:

- **Market finder**: importing countries ranked by value, with 5-year growth (CAGR), the average price paid
  ($/kg, CIF), India's share and rank, and the top supplier. A world map and the table highlight together
  on hover; on phones the table becomes cards. A callout lists big markets where India's share fell over
  five years.
- **Price benchmark**: per destination, $/kg paid for India's goods vs the market average and the cheapest
  big rival; plus a trend of India's export price (FOB) against the world's average import price (CIF), and
  India's monthly exports.

Every chart and table carries a "Data as of … · Source: UN Comtrade" badge; jargon (HS code, CIF, FOB,
CAGR, unit value) has a tap-to-explain popover. Products are in ⌘K search by code, English or Hindi name,
with typo tolerance ("groundnot", "moongphali").

**Data.** Only the documented UN Comtrade API is used; nothing is scraped. `lib/exim/ingest-trade.ts` plans
the calls it needs into `trade_fetch_queue` (importers' totals × 6 years, India's exports by destination,
importers × suppliers for the latest year, the year before and five years back, India monthly), then works
through them in priority order within a daily budget (480 calls), spacing calls, retrying with backoff and
honouring HTTP 429. Calls that hit the row cap are split. Every write is an upsert on the natural key and
every run is logged in `ingestion_runs`, so jobs can be stopped and re-run safely. Recent periods are
re-fetched weekly (countries revise and late reporters fill in), the rest monthly. The Vercel cron runs
~4 minutes a day; run `npm run ingest:trade` locally for a first full load (~70 calls).

Unit values are value ÷ net weight. Missing weights stay missing (never 0), and prices that are clear
reporting errors (log-scale outliers) are flagged in the market table and dropped from the benchmark.
India's share comes from the importer's own data; where that is missing it falls back to India's export
data (marked \*).

## Duties, profit and admin (EXIM, Phase 2)

- **Duty Check** (on `/export/[hs]`, pick a destination): the importer's MFN duty for each 6-digit code, the
  rate it charges India where WITS has one, and the year. The Market Finder also gains a duty column.
  Tariffs come from **WITS only** (World Bank / UNCTAD TRAINS, SDMX API, no WTO API). WITS returns
  almost no India-specific preferential rates, so the page says so and shows MFN as the ceiling. Where
  WITS has no rate, or only a specific duty (per kg), the page says "no tariff data" rather than showing 0%.
- **Profit Calculator** (`/export/[hs]/profit`): mandi buy price (prefilled with today's India average),
  processing, freight per tonne, destination (duty filled in) and expected sale price (prefilled with what
  that market paid for India's goods). Shows margin per tonne in ₹ and US$, cost breakdown and breakeven
  sale price. Every input lives in the URL, so a link reopens the same sum.
- **Commodity hub**: mandi commodity pages that map to an HS code get tabs Domestic | Export markets |
  Profit check, and an Export view card (top 3 importers, best price paid for India's goods vs today's
  mandi price in $/kg).
- **FX**: daily USD rates stored in `fx_rates`. ECB reference rates via Frankfurter for ~30 currencies (daily history from 2015),
  plus ExchangeRate-API's free open endpoint for every other currency (~130 more; attribution link shown in the picker). No keys.
- **Currency switch** (header): "Original" shows ₹ for mandi prices and US$ for trade. Any other currency converts in the browser:
  yearly and monthly trade figures at that period's average rate where history exists, otherwise the latest rate; mandi prices at
  the latest rate. The choice is kept in localStorage, so pages stay cached.
- **Admin** (`/admin`, `ADMIN_SECRET`): last run per source, row counts, queue, recent errors, "Run now"
  (50 s per click), and a **Tradestat CSV upload**. Tradestat (DGCI&S) has no API and is never scraped:
  download India's monthly exports by HS code and country yourself and upload the CSV. The parser finds
  the header row, accepts common column names, reads US$ values (lakh/million scales), skips totals, and
  reports rows and countries it could not match.

## Countries, documents, alerts and SEO pages (EXIM, Phase 3)

- **Country pages** (`/export/countries`, `/export/country/USA`): what each country buys from India, a
  six-year trend, top products with the country's total imports and India's share there, a duty profile
  (average MFN per product, from WITS) and India's trade agreements with it (`lib/exim/fta.ts`).
- **Compliance checklist**: export documents per product and destination (IEC, export policy, RCMC and
  the right board, FSSAI, phytosanitary and health certificates, certificates of origin, shipping bill,
  AD code, LUT, US FDA rules, preferential certificates of origin for each agreement), with the issuing
  body and official link. Starter content is in `lib/exim/compliance-seed.ts` (loaded by
  `npm run seed:exim`, never overwriting edits) and is editable in `/admin`. Shown on product pages
  (for the chosen destination) and country pages, labelled as general guidance.
- **Email alerts**: on a product page, enter an email to follow the product, or the product to one
  destination. No accounts: double opt-in (the confirmation link opens a page with a button, so mail
  scanners can't confirm), at most 25 alerts per address, throttled confirmation emails, a honeypot field,
  and the same answer whether or not the address is known. A daily job emails one summary when new monthly
  export data, a new year of the destination's import figures, or a change in its WITS duties appears. Every
  email has a manage link and one-click unsubscribe. Sending uses Resend's HTTP API (`lib/email.ts`).
- **SEO pages**: `/export/[hs]/importers` answers "Who imports <product> from India?" from India's own
  export data: a summary paragraph, a ranked list of buyers with share, change and $/kg, and an FAQ with
  FAQPage structured data. Country and buyer pages are in the sitemap; thin pages are `noindex`.

`lib/exim/ingest-tariffs.ts` targets the top 25 importers of each product, asks WITS for MFN and
India-partner rates in batches of 20 codes (WITS rejects longer URLs), and uses the same queue, backoff,
upsert and run logging as Comtrade. Rates refresh every 180 days. First full load: `npm run ingest:tariffs`
(~1,000 calls, roughly 40 minutes).

> **Licence.** The Comtrade free tier is licensed for **internal use only**. A public launch of the Export
> pages needs a paid Comtrade subscription that permits redistribution (see the TODO in
> `lib/exim/comtrade.ts`).

## Features

- Dashboard kept deliberately simple: one status line (date, markets reporting, last refresh), State and
  commodity filters (district, market, category and date sit behind “More filters”), and a list of crops,
  each shown once with its picture and average price (sortable by most traded, name or price, with a quick
  find). Tapping a crop opens it state by state; with a state picked, market by market. Picking a crop in the
  filter shows the state list, or with a state, its price trend (7D / 30D / 90D / 1Y) and every market.
  Top gainers / losers appear once a second day of data is stored. Crop pages compare states on a chart
  (average dot on each state's min–max range, against the India average).
- Commodities page: every crop as a picture card with today's India average, an instant “Find a crop…” filter
  and category chips.
- ₹/quintal · ₹/kg · ₹/ton toggle everywhere.
- Detail pages with summary (per kg and per quintal), history chart and table, related links,
  data-driven FAQ with FAQPage JSON-LD, breadcrumbs with BreadcrumbList JSON-LD, `sitemap.xml`, `robots.txt`.
- Watchlist (localStorage), CSV export, ⌘K / Ctrl+K global search.
- A clean, grown-up look that isn't a corporate dashboard: warm off-white paper, near-black ink, one saffron
  accent (green / red only for price moves), Bricolage Grotesque headings over Geist body text (Noto Sans for
  Indian scripts), crop pictures on neutral tiles, a top bar on desktop and an app-style tab bar on phones.
- States page: a card per state with its most traded crops; Markets page: find any mandi, browse by state.
- Light / dark / system themes.
- Indian number formatting (₹1,00,000), dates as “14 Dec 2026”, times in IST.
- Six languages (see [Languages](#languages)).
- Crop pictures: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) 3D images (MIT licence,
  see `public/img/produce/LICENSE-fluentui-emoji.txt`), resized to 160 px and mapped per commodity in
  `lib/produce.ts`, with a per-category fallback.
