# Build: Mandi Price Dashboard (Next.js)

Build a production-ready web app that shows daily wholesale (APMC mandi) prices for every commodity, in every state, district and market in India, similar to napanta.com/agri-commodity-prices, but as a modern dashboard with light and dark themes.

Work in phases. After each phase, run it, check it in the browser, fix errors, then move on. Ask me only if something blocks you.

---

## 1. Data source: verify this FIRST before writing UI code

Primary source: the Government of India Open Data API (data.gov.in), which republishes AGMARKNET data.

- Dataset: "Current Daily Price of Various Commodities from Various Markets (Mandi)"
- Resource ID: `9ef84268-d588-465a-a308-a864a43d0070`
- Endpoint:
  `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=API_KEY&format=json&offset=0&limit=1000`
- Filters: `&filters[state.keyword]=Gujarat&filters[district]=Rajkot&filters[market]=Gondal&filters[commodity]=Groundnut`
- Expected fields: `state, district, market, commodity, variety, grade, arrival_date (dd/mm/yyyy), min_price, max_price, modal_price`. Prices are in ₹ per quintal (100 kg).
- The response includes `total`, `count`, `limit`, `offset`. Paginate with `offset` until you have all records.

Tasks:
1. Write a small script `scripts/check-api.ts` that calls the endpoint with my key from `.env.local` (`DATA_GOV_API_KEY`), prints `total`, the field names and 3 sample rows. Run it and show me the output.
2. If this resource fails or returns no data (the data.gov.in page has at times said its API "does not exist"), search the data.gov.in catalog for **"Variety-wise Daily Market Prices Data of Commodity"** (also AGMARKNET-sourced), get its resource ID, and test that one. Use whichever works. Keep the resource ID in config, not hardcoded in many places.
3. Don't invent fields. Map whatever the real response has into one internal type.

Important: this API only returns the **latest** day's prices. History is not available from it, so we store our own daily snapshots (section 3).

---

## 2. Stack

- Next.js 15+ (App Router, TypeScript, Server Components, Route Handlers)
- Tailwind CSS + shadcn/ui
- `next-themes` for light/dark/system theme, with a toggle in the header
- Recharts (or shadcn charts) for graphs
- TanStack Table for the data tables (sort, search, paginate, column visibility)
- PostgreSQL with Drizzle ORM (use Neon or Supabase free tier; give me a `.env.example`)
- Zod for validating API responses
- Deploy target: Vercel (use Vercel Cron for ingestion)

The API key must stay server-side only. Never expose it to the browser or ship it in a `NEXT_PUBLIC_` variable.

---

## 3. Data pipeline

DB tables (normalize with slugs):
- `states (id, name, slug)`
- `districts (id, state_id, name, slug)`
- `markets (id, district_id, name, slug)`
- `commodities (id, name, slug, category)` with category like Cereals, Pulses, Oilseeds, Vegetables, Fruits, Spices, Other. Use a simple mapping file and default to Other.
- `prices (id, market_id, commodity_id, variety, grade, arrival_date, min_price, max_price, modal_price, fetched_at)`, unique on `(market_id, commodity_id, variety, grade, arrival_date)`

Ingestion:
- `app/api/cron/ingest/route.ts`: fetches all pages from the API, validates them with Zod, upserts into the DB. Protect it with a `CRON_SECRET` header.
- `vercel.json` cron: run every 3 hours.
- Retry with backoff, log the count inserted/updated, and handle API downtime gracefully (the app keeps serving the last stored data).
- Also add `npm run ingest` to run it locally.
- Normalize names (trim, title-case) and create slugs. Prices of 0 or obviously broken rows get skipped.

---

## 4. Pages and URLs (SEO-friendly, like NaPanta)

- `/`: national dashboard
- `/prices/[state]`: all commodities in a state (e.g. `/prices/gujarat`)
- `/prices/[state]/[commodity]`: one commodity across all markets in the state (e.g. `/prices/gujarat/groundnut`)
- `/market/[state]/[district]/[market]`: everything traded in one mandi today
- `/market/[state]/[district]/[market]/[commodity]`: one commodity in one mandi, with price history
- `/commodity/[commodity]`: compare one commodity across all states

Every page:
- `generateMetadata` with titles like "Groundnut Mandi Price in Gujarat Today (14 Dec 2026)"
- ISR (`revalidate` ~ 3 hours)
- Breadcrumbs
- An FAQ section (highest, lowest and average price, per kg / quintal / ton) generated from real data, plus FAQPage JSON-LD
- `sitemap.ts` and `robots.ts`

---

## 5. Dashboard UI

Layout: header (logo, global search, theme toggle), collapsible sidebar (Dashboard, States, Commodities, Markets, Watchlist), main content. Fully responsive; on mobile the sidebar becomes a sheet and tables scroll horizontally or switch to cards.

Home dashboard:
- KPI cards: markets reporting today, commodities tracked, states covered, last updated time
- Filter bar: State → District → Market (cascading), Commodity (searchable combobox), Category, Date
- Main price table: District, Market, Commodity, Variety, Min, Modal, Max, Change vs previous day (green/red arrow + %), Date
- Unit toggle: ₹/quintal, ₹/kg, ₹/ton
- "Top gainers / Top losers today" (by modal price % change)
- Price trend line chart (modal price, with a min–max band) for the selected commodity + market: 7D / 30D / 90D / 1Y
- State comparison bar chart for the selected commodity

Detail pages: summary card (min / avg / max today, in per kg and per quintal), history chart, history table, "other markets for this commodity" and "other commodities in this market" link lists.

Extras:
- Watchlist: star any commodity+market pair, saved in localStorage, shown on its own page with the latest prices
- CSV export of the current table view
- Global search (Cmd/Ctrl+K) across states, markets and commodities

Design:
- Clean, data-dense, professional. Neutral background, one accent colour, and green/red used only for price up/down.
- Both themes must look intentional. Check contrast in each, and use the theme colours in the charts too.
- Use tabular numbers for prices, ₹ formatting in the Indian system (1,00,000), and dates as "14 Dec 2026".
- Loading skeletons, empty states ("No data reported today for this market") and error boundaries.

---

## 6. Project hygiene

- Folder structure: `app/`, `components/` (ui, charts, tables, layout), `lib/` (api client, db, queries, formatters), `db/` (schema, migrations), `scripts/`
- Server-side data access goes through `lib/queries.ts`. Pages never call the government API directly; they read from our DB.
- README: setup, env vars, how to get a data.gov.in API key (register at data.gov.in → My Account → generate key), how to run ingestion, how to deploy.
- Run `npm run build` and `npm run lint` at the end and fix all errors.

## Order of work
1. API check script + show me the output
2. Next.js scaffold, Tailwind, shadcn, theme toggle, layout shell
3. DB schema + ingestion + run one ingest
4. Home dashboard
5. State / commodity / market pages + SEO
6. Charts, history, watchlist, CSV, search
7. Polish, responsive check in both themes, build passes
