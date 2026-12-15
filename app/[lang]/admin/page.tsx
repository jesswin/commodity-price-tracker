import type { Metadata } from "next";
import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { LoginForm, RunNowButton, TradestatUpload } from "@/components/admin/admin-forms";
import { ComplianceEditor, type EditableRow } from "@/components/admin/compliance-editor";
import { adminConfigured, isAdmin } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { formatDateTimeIST, formatNumber } from "@/lib/format";
import { logout } from "./actions";

/** Internal tool (English only): ingestion health, "run now", and the Tradestat CSV upload. */

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

type Run = { source: string; started_at: string; finished_at: string | null; status: string; rows: number | null; calls: number | null; error: string | null };

async function loadStatus() {
  const db = getDb();
  const q = <T,>(s: ReturnType<typeof sql>) => db.execute(s) as unknown as Promise<T[]>;
  const [runs, mandi, counts, queue, errors, compliance, alerts] = await Promise.all([
    q<Run>(sql`select distinct on (source) source, started_at::text, finished_at::text, status, rows_upserted as rows, calls, error
      from ingestion_runs order by source, started_at desc`),
    q<Run>(sql`select 'mandi' as source, started_at::text, finished_at::text, status, inserted + updated as rows, null::int as calls, error
      from ingest_runs order by started_at desc limit 1`),
    q<{ label: string; n: number }>(sql`
      select 'Mandi prices' as label, count(*)::int as n from prices
      union all select 'Trade flows (' || source || ')', count(*)::int from trade_flows group by source
      union all select 'Tariff rates (WITS)', count(*)::int from tariffs
      union all select 'FX rates', count(*)::int from fx_rates
      union all select 'HS codes', count(*)::int from hs_codes
      union all select 'Countries', count(*)::int from countries`),
    q<{ source: string; status: string; n: number }>(sql`select source, status, count(*)::int as n from trade_fetch_queue group by 1, 2 order by 1, 2`),
    q<Run>(sql`select source, started_at::text, finished_at::text, status, rows_upserted as rows, calls, error from ingestion_runs
      where error is not null order by started_at desc limit 8`),
    q<EditableRow>(sql`select id, hs_prefix as "hsPrefix", country_iso3 as "countryIso3", doc_name as "docName", authority, link, notes,
      sort_order as "sortOrder" from compliance_requirements order by sort_order, hs_prefix, country_iso3 nulls first, doc_name`),
    q<{ subscribers: number; confirmed: number; pending: number }>(sql`
      select (select count(*)::int from alert_subscribers) as subscribers,
        count(*) filter (where confirmed_at is not null)::int as confirmed, count(*) filter (where confirmed_at is null)::int as pending
      from watchlists`),
  ]);
  return { runs: [...mandi, ...runs], counts, queue, errors, compliance, alerts: alerts[0] };
}

const SOURCES: { key: string; label: string; schedule: string }[] = [
  { key: "mandi", label: "Mandi prices (data.gov.in)", schedule: "daily 13:30 UTC" },
  { key: "comtrade", label: "UN Comtrade", schedule: "daily 02:00 UTC" },
  { key: "wits", label: "WITS tariffs", schedule: "daily 03:00 UTC" },
  { key: "fx", label: "FX (Frankfurter)", schedule: "daily 03:00 UTC" },
  { key: "alerts", label: "Email alerts", schedule: "daily 04:00 UTC" },
  { key: "tradestat", label: "Tradestat (CSV upload)", schedule: "manual" },
];

async function Admin() {
  if (!adminConfigured()) {
    return <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Set <code>ADMIN_SECRET</code> in the environment to enable the admin page.</p>;
  }
  if (!(await isAdmin())) return <LoginForm />;
  const { runs, counts, queue, errors, compliance, alerts } = await loadStatus();
  const bySource = new Map(runs.map((r) => [r.source, r]));
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Data sources</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>{["Source", "Schedule", "Last run (IST)", "Status", "Rows", "API calls", "Queue", ""].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => {
                const r = bySource.get(s.key);
                const q = queue.filter((x) => x.source === s.key).map((x) => `${x.status} ${x.n}`).join(" · ");
                return (
                  <tr key={s.key} className="border-b align-top last:border-0">
                    <th scope="row" className="px-3 py-2 text-left font-medium">{s.label}</th>
                    <td className="px-3 py-2 text-muted-foreground">{s.schedule}</td>
                    <td className="px-3 py-2 tabular-nums">{r ? formatDateTimeIST(r.started_at) : "never"}</td>
                    <td className="px-3 py-2">
                      <span className={r?.status === "success" ? "text-up" : r?.status === "failed" ? "text-down" : ""}>{r?.status ?? "–"}</span>
                      {r?.error && <p className="mt-0.5 line-clamp-2 max-w-56 text-xs text-muted-foreground" title={r.error}>{r.error}</p>}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{r?.rows != null ? formatNumber(r.rows) : "–"}</td>
                    <td className="px-3 py-2 tabular-nums">{r?.calls ?? "–"}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{q || "–"}</td>
                    <td className="px-3 py-2">{s.key !== "tradestat" && <RunNowButton source={s.key} label="Run now" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">“Run now” runs for up to 50 seconds. Comtrade and WITS work through a queue, so a short run resumes where the last one stopped.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Row counts</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map((c) => (
            <div key={c.label} className="rounded-xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">{c.label}</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{formatNumber(c.n)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Email alerts</h2>
        <p className="text-sm text-muted-foreground">
          {formatNumber(alerts.subscribers)} subscribers · {formatNumber(alerts.confirmed)} confirmed alerts · {formatNumber(alerts.pending)} waiting for confirmation.
          {!process.env.RESEND_API_KEY && " Email sending is off: set RESEND_API_KEY and ALERTS_FROM_EMAIL (in development, emails are printed to the server log)."}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Compliance checklist</h2>
        <p className="text-sm text-muted-foreground">
          Shown on product pages (by HS prefix and destination) and country pages. Edits go live straight away. Re-running
          <code className="mx-1">npm run seed:exim</code>adds missing starter rows but never overwrites your edits.
        </p>
        <ComplianceEditor rows={compliance} />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Tradestat upload</h2>
        <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
          <p className="text-muted-foreground">
            India Tradestat (DGCI&amp;S) has no API, and the site must not be scraped. Download India&apos;s monthly exports by HS code and country
            from Tradestat yourself, save as CSV (US$ values) and upload it here. Needed columns: <strong>HS code, Country, Month, Value (US$)</strong>;
            optional: Quantity, Unit. Re-uploading the same month updates it.
          </p>
          <TradestatUpload />
        </div>
      </section>

      {errors.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold">Recent errors</h2>
          <ul className="space-y-2 text-sm">
            {errors.map((e, i) => (
              <li key={i} className="rounded-xl border bg-card p-3">
                <p className="text-xs text-muted-foreground">{e.source} · {formatDateTimeIST(e.started_at)} · {e.status}</p>
                <pre className="mt-1 text-xs break-words whitespace-pre-wrap">{e.error}</pre>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action={logout}><button type="submit" className="text-sm text-muted-foreground underline">Sign out</button></form>
    </div>
  );
}

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">Admin</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
        <Admin />
      </Suspense>
    </div>
  );
}
