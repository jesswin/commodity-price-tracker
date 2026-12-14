# Mandi Bhav: daily mandi price dashboard

Daily wholesale (APMC mandi) prices for every commodity, state, district and market in India, from
AGMARKNET via the Government of India Open Data API. Light and dark themes, SEO-friendly pages,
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
- Automatically: Vercel Cron (`vercel.json`) calls the route once a day at 13:30 UTC (7 PM IST). Hobby plans allow only daily crons, so a `partial` run is finished by the next day's run, or trigger one manually (above).

## Deploying to Vercel

1. Create a Postgres database ([Neon](https://neon.tech) or [Supabase](https://supabase.com) free tier)
   and copy its connection string. For Supabase use the **transaction pooler** URL (port 6543); the
   app already disables prepared statements for pooler compatibility.
2. Import the repo in Vercel and set `DATA_GOV_API_KEY`, `DATABASE_URL` and `CRON_SECRET` for
   Production (and Preview if you use it).
3. Run migrations against the production DB once from your machine:
   `DATABASE_URL="postgres://…" npm run db:migrate`
4. Seed today's data so the first build has something to show:
   `DATABASE_URL="postgres://…" npm run ingest`
5. Deploy. The build reads the database to prerender pages, so `DATABASE_URL` must be set for builds.

> **Vercel plan note:** the Hobby plan only allows cron jobs that run **once a day**. The 3-hourly
> schedule in `vercel.json` needs a Pro plan. On Hobby, either change the schedule to daily
> (e.g. `"30 12 * * *"`, which is 6 PM IST, after most markets report) or call the endpoint every 3 hours
> from another scheduler (e.g. a GitHub Actions `schedule` workflow running the `curl` above).

## Project layout

```
proxy.ts             rewrites each page request to /<lang>/… from the `lang` cookie (URLs never change)
app/                 routes (App Router)
  [lang]/            every page, under a language root segment (en, hi, mr, gu, ta, te)
  api/cron/ingest    protected ingestion endpoint (Vercel Cron)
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
- A friendly, non-corporate look: cream paper, violet and marigold (green is kept for “price went up”), rounded
  Baloo headings (with a matching Baloo face for Devanagari, Gujarati, Tamil and Telugu) over Nunito body text,
  category-coloured tiles behind every crop picture, a top bar on desktop and an app-style tab bar on phones.
- States page: a card per state with its most traded crops; Markets page: find any mandi, browse by state.
- Light / dark / system themes.
- Indian number formatting (₹1,00,000), dates as “14 Dec 2026”, times in IST.
- Six languages (see [Languages](#languages)).
- Crop pictures: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) 3D images (MIT licence,
  see `public/img/produce/LICENSE-fluentui-emoji.txt`), resized to 160 px and mapped per commodity in
  `lib/produce.ts`, with a per-category fallback.
