"use server";

import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { alertsAvailable, renderMail, sendEmail } from "@/lib/email";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { MESSAGES } from "@/lib/i18n/messages";
import { createTranslator } from "@/lib/i18n/translator";
import { SITE_URL } from "@/lib/site";
import { newToken, watchLabel, watchState } from "@/lib/exim/alerts";
import { encodePeriod } from "@/lib/exim/alerts-diff";

/**
 * Alert sign-up without accounts (double opt-in). The form never reveals whether an email is
 * already subscribed: it always answers "check your inbox". Confirmation emails are throttled per
 * address so the form can't be used to flood someone's inbox.
 */

export type SubscribeState = { status: "sent" | "invalid" | "failed" | "off" } | null;

const MAX_WATCHES = 25;
const MIN_GAP_MS = 60_000;
const MAX_MAILS_PER_DAY = 5;

const Form = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  hs: z.string().regex(/^\d{4}(\d{2})?$/),
  to: z.string().regex(/^[A-Z]{3}$/).optional(),
});

type Exec = <T>(q: ReturnType<typeof sql>) => Promise<T[]>;

export async function subscribe(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  if (form.get("website")) return { status: "sent" }; // honeypot: bots fill every field
  if (!alertsAvailable()) return { status: "off" };
  const parsed = Form.safeParse({ email: form.get("email"), hs: form.get("hs"), to: form.get("to") || undefined });
  if (!parsed.success) return { status: "invalid" };
  const { email, hs, to } = parsed.data;
  const db = getDb();
  const q: Exec = (s) => db.execute(s) as unknown as Promise<never>;
  // Server Actions can't read the [lang] route param, so the form sends the page language.
  const lang = form.get("lang");
  const locale: Locale = isLocale(lang) ? lang : "en";

  const [okHs] = await q<{ ok: boolean }>(sql`select true as ok from hs_codes where code = ${hs} and tracked`);
  if (!okHs) return { status: "invalid" };
  if (to) {
    const [okC] = await q<{ ok: boolean }>(sql`select true as ok from countries where iso3 = ${to} and not is_group`);
    if (!okC) return { status: "invalid" };
  }

  const [sub] = await q<{ id: number; last_mail_at: Date | null; mails_today: number }>(sql`
    insert into alert_subscribers (email, token, locale) values (${email}, ${newToken()}, ${locale})
    on conflict (email) do update set locale = excluded.locale
    returning id, last_mail_at, mails_today`);
  const [{ n }] = await q<{ n: number }>(sql`select count(*)::int as n from watchlists where user_id = ${String(sub.id)}`);

  const token = newToken();
  const [watch] = await q<{ id: number; confirmed: boolean; token: string | null }>(sql`
    insert into watchlists (user_id, hs_code, country_iso3, confirm_token)
    select ${String(sub.id)}, ${hs}, ${to ?? null}, ${token} where ${n} < ${MAX_WATCHES}
    on conflict (user_id, hs_code, country_iso3) do update
      set confirm_token = case when watchlists.confirmed_at is null then excluded.confirm_token else watchlists.confirm_token end
    returning id, confirmed_at is not null as confirmed, confirm_token as token`);
  // Already confirmed, or over the limit: nothing to send, same answer.
  if (!watch || watch.confirmed || !watch.token) return { status: "sent" };

  const now = Date.now();
  const last = sub.last_mail_at ? new Date(sub.last_mail_at).getTime() : 0;
  const sameDay = last && new Date(last).toISOString().slice(0, 10) === new Date(now).toISOString().slice(0, 10);
  const today = sameDay ? sub.mails_today : 0;
  if (now - last < MIN_GAP_MS || today >= MAX_MAILS_PER_DAY) return { status: "sent" };

  const t = createTranslator(locale, MESSAGES[locale]);
  const a = t.m.exim.alerts;
  const { label } = await watchLabel(db, locale, hs, to ?? null);
  const link = `${SITE_URL}/alerts/confirm?t=${watch.token}`;
  const body = renderMail({
    title: t.f(a.mailConfirmSubject, { what: label }),
    paragraphs: [t.f(a.mailConfirmBody, { what: label })],
    button: { label: a.confirmButton, href: link },
  });
  const res = await sendEmail({ to: email, subject: t.f(a.mailConfirmSubject, { what: label }), ...body });
  if (!res.ok) {
    console.error("alerts: confirmation email failed", res.error);
    return { status: "failed" };
  }
  await db.execute(sql`update alert_subscribers set last_mail_at = now(), mails_today = ${today + 1} where id = ${sub.id}`);
  return { status: "sent" };
}

/** Button on the confirmation page (a POST, so link scanners in mail clients can't confirm by fetching the URL). */
export async function confirmWatch(form: FormData) {
  const token = String(form.get("t") ?? "");
  if (!/^[\w-]{20,64}$/.test(token)) redirect("/alerts/confirm");
  const db = getDb();
  const q: Exec = (s) => db.execute(s) as unknown as Promise<never>;
  const [w] = await q<{ id: number; hs: string; iso3: string | null; sub: string }>(sql`
    select id, hs_code as hs, country_iso3 as iso3, user_id as sub from watchlists where confirm_token = ${token} and confirmed_at is null`);
  if (!w) redirect("/alerts/confirm");
  // Start from what's visible today, so the first email is about a real change.
  const state = await watchState(db, w.hs, w.iso3);
  await db.execute(sql`
    update watchlists set confirmed_at = now(), confirm_token = null, last_period = ${encodePeriod(state)}, last_tariff_sig = ${state.tariff}
    where id = ${w.id}`);
  const [s] = await q<{ token: string }>(sql`select token from alert_subscribers where id::text = ${w.sub}`);
  redirect(`/alerts/manage?t=${s.token}&ok=${w.id}`);
}

export async function removeWatch(form: FormData) {
  const token = String(form.get("t") ?? "");
  const id = Number(form.get("id"));
  if (!/^[\w-]{20,64}$/.test(token) || !Number.isInteger(id)) redirect("/alerts/manage");
  await getDb().execute(sql`
    delete from watchlists w using alert_subscribers s
    where w.id = ${id} and w.user_id = s.id::text and s.token = ${token}`);
  redirect(`/alerts/manage?t=${token}`);
}

export async function unsubscribeAll(form: FormData) {
  const token = String(form.get("t") ?? "");
  if (/^[\w-]{20,64}$/.test(token)) await deleteSubscriber(token);
  redirect("/alerts/manage?bye=1");
}

async function deleteSubscriber(token: string) {
  const db = getDb();
  await db.execute(sql`
    with s as (delete from alert_subscribers where token = ${token} returning id)
    delete from watchlists where user_id in (select id::text from s)`);
}
