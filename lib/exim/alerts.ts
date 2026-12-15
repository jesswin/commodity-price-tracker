import "server-only";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db-client";
import { renderMail, sendEmail } from "@/lib/email";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { MESSAGES } from "@/lib/i18n/messages";
import { createTranslator } from "@/lib/i18n/translator";
import { SITE_URL } from "@/lib/site";
import { countryName } from "./names";
import { diffWatch, encodePeriod, type AlertEvent, type WatchState } from "./alerts-diff";
import { startRun } from "./queue";

/**
 * Email alerts for watched products (optionally × destination). Runs daily after the data jobs:
 * works out what each watch can see now, compares it with what the subscriber was last told, and
 * sends one digest per subscriber. A failed send leaves the stored state alone, so it retries tomorrow.
 */

export const newToken = () => randomBytes(24).toString("base64url");

type Exec = <T>(q: ReturnType<typeof sql>) => Promise<T[]>;
const exec = (db: Db): Exec => (q) => db.execute(q) as unknown as Promise<never>;

/** Current state for one product (and destination). */
export async function watchState(db: Db, hs: string, iso3: string | null): Promise<WatchState & { tariffYear: string | null }> {
  const q = exec(db);
  const [m] = await q<{ month: string | null }>(sql`
    select max(period) as month from trade_flows where hs_code = ${hs} and freq = 'M' and flow = 'export' and reporter_iso3 = 'IND'`);
  if (!iso3) {
    const [y] = await q<{ year: string | null }>(sql`
      select max(period) as year from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'export' and reporter_iso3 = 'IND' and partner_iso3 = 'WLD'`);
    return { month: m?.month ?? null, year: y?.year ?? null, tariff: null, tariffYear: null };
  }
  const [[y], [tf]] = await Promise.all([
    q<{ year: string | null }>(sql`
      select max(period) as year from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'import' and reporter_iso3 = ${iso3} and partner_iso3 = 'WLD'`),
    // Fingerprint of the latest rate per 6-digit code × exporter (MFN / India) for this destination.
    q<{ sig: string | null; year: number | null }>(sql`
      with t as (
        select distinct on (t.exporter_iso3, t.hs6) t.exporter_iso3, t.hs6, t.year, t.rate_pct, t.na_lines
        from tariffs t join hs_codes h on h.code = t.hs6
        where t.importer_iso3 = ${iso3} and (t.hs6 = ${hs} or h.parent_code = ${hs}) and t.source = 'wits'
        order by t.exporter_iso3, t.hs6, t.year desc)
      select md5(string_agg(exporter_iso3 || hs6 || ':' || year || ':' || round(rate_pct::numeric, 2) || ':' || coalesce(na_lines, 0), ',' order by exporter_iso3, hs6)) as sig,
        max(year)::int as year from t`),
  ]);
  return { month: m?.month ?? null, year: y?.year ?? null, tariff: tf?.sig ?? null, tariffYear: tf?.year ? String(tf.year) : null };
}

/** "Groundnuts" or "Groundnuts → Germany", in the subscriber's language. */
export async function watchLabel(db: Db, locale: Locale, hs: string, iso3: string | null) {
  const q = exec(db);
  const [[h], [c]] = await Promise.all([
    q<{ name: string }>(sql`select coalesce(name, description) as name from hs_codes where code = ${hs}`),
    iso3 ? q<{ iso2: string | null; name: string }>(sql`select iso2, name from countries where iso3 = ${iso3}`) : Promise.resolve([]),
  ]);
  const product = h?.name ?? hs;
  const country = c ? countryName(locale, c.iso2, c.name) : null;
  return { product, country, label: country ? `${product} → ${country}` : product };
}

const monthText = (locale: Locale, period: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : `${locale}-IN-u-nu-latn`, { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(4, 6)) - 1, 1)));

type WatchRow = {
  id: number; hs: string; iso3: string | null; last_period: string | null; last_tariff_sig: string | null;
  sub_id: number; email: string; token: string; locale: string;
};

export async function runAlerts(db: Db, opts: { log?: (s: string) => void } = {}) {
  const log = opts.log ?? (() => {});
  const run = await startRun(db, "alerts");
  const q = exec(db);
  let sent = 0, failed = 0, updated = 0;
  const errors: string[] = [];
  try {
    const watches = await q<WatchRow>(sql`
      select w.id, w.hs_code as hs, w.country_iso3 as iso3, w.last_period, w.last_tariff_sig,
        s.id as sub_id, s.email, s.token, s.locale
      from watchlists w join alert_subscribers s on s.id::text = w.user_id
      where w.confirmed_at is not null order by s.id, w.id`);
    const states = new Map<string, Awaited<ReturnType<typeof watchState>>>();
    const bySub = new Map<number, { sub: WatchRow; items: { w: WatchRow; events: AlertEvent[]; state: Awaited<ReturnType<typeof watchState>> }[] }>();
    for (const w of watches) {
      const key = `${w.hs}|${w.iso3 ?? ""}`;
      if (!states.has(key)) states.set(key, await watchState(db, w.hs, w.iso3));
      const state = states.get(key)!;
      const events = diffWatch({ period: w.last_period, tariff: w.last_tariff_sig }, state, state.tariffYear);
      const entry = bySub.get(w.sub_id) ?? { sub: w, items: [] };
      entry.items.push({ w, events, state });
      bySub.set(w.sub_id, entry);
    }

    for (const { sub, items } of bySub.values()) {
      const changed = items.filter((i) => i.events.length);
      if (changed.length) {
        const locale: Locale = isLocale(sub.locale) ? sub.locale : "en";
        const t = createTranslator(locale, MESSAGES[locale]);
        const a = t.m.exim.alerts;
        const lines: { text: string; href: string }[] = [];
        for (const { w, events } of changed) {
          const { product, country } = await watchLabel(db, locale, w.hs, w.iso3);
          const href = `${SITE_URL}/export/${w.hs}${w.iso3 ? `?to=${w.iso3}` : ""}`;
          for (const ev of events) {
            const text = ev.kind === "month" ? t.f(a.mailNewData, { product, period: monthText(locale, ev.period) })
              : ev.kind === "year" ? (country ? t.f(a.mailNewYear, { product, country, year: ev.year }) : t.f(a.mailNewData, { product, period: ev.year }))
              : t.f(a.mailTariff, { product, country: country ?? "", year: ev.year ?? "" });
            lines.push({ text, href: ev.kind === "tariff" ? `${href}#duty` : href });
          }
        }
        const first = await watchLabel(db, locale, changed[0].w.hs, changed[0].w.iso3);
        const what = changed.length > 1 ? `${first.label} +${changed.length - 1}` : first.label;
        const manage = `${SITE_URL}/alerts/manage?t=${sub.token}`;
        const body = renderMail({ title: t.f(a.mailDigestSubject, { what }), paragraphs: [a.mailDigestIntro], items: lines, footer: { label: a.mailManage, href: manage } });
        const res = await sendEmail({
          to: sub.email, subject: t.f(a.mailDigestSubject, { what }), ...body,
          unsubscribeUrl: `${SITE_URL}/api/alerts/unsubscribe?t=${sub.token}`,
        });
        if (!res.ok) {
          failed++;
          errors.push(`${sub.sub_id}: ${res.error}`);
          log(`✗ subscriber ${sub.sub_id}: ${res.error}`);
          continue; // keep the old state so tomorrow's run tries again
        }
        sent++;
        log(`✓ subscriber ${sub.sub_id}: ${lines.length} updates`);
      }
      for (const { w, state, events } of items) {
        const period = encodePeriod(state);
        if (period === w.last_period && state.tariff === w.last_tariff_sig) continue;
        await db.execute(sql`
          update watchlists set last_period = ${period}, last_tariff_sig = ${state.tariff}
            ${events.length ? sql`, notified_at = now()` : sql``}
          where id = ${w.id}`);
        updated++;
      }
    }
    const status = failed ? (sent ? "partial" : "failed") : "success";
    await run.finish(status, { rowsUpserted: updated, calls: sent, error: errors.length ? errors.slice(0, 5).join("; ") : undefined });
    return { ok: failed === 0, sent, failed, updated, watches: watches.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await run.finish("failed", { rowsUpserted: updated, calls: sent, error: message });
    return { ok: false, sent, failed, updated, watches: 0, error: message };
  }
}
