import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { BellRing, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { watchLabel } from "@/lib/exim/alerts";
import { removeWatch, unsubscribeAll } from "../actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Watch = { id: number; hs: string; iso3: string | null; confirmed: boolean };

async function Manage({ searchParams }: PageProps<"/[lang]/alerts/manage">) {
  const [sp, t, locale] = await Promise.all([searchParams, getI18n(), getLocale()]);
  const a = t.m.exim.alerts;
  const shell = (body: React.ReactNode) => (
    <div className="mx-auto max-w-lg space-y-4 rounded-2xl border bg-card p-6">
      <h1 className="flex items-center gap-2 font-display text-2xl font-semibold"><BellRing className="size-6 text-primary" aria-hidden />{a.manageTitle}</h1>
      {body}
    </div>
  );
  if (sp.bye) return shell(<p role="status">{a.unsubscribed}</p>);
  const token = typeof sp.t === "string" && /^[\w-]{20,64}$/.test(sp.t) ? sp.t : null;
  const db = getDb();
  const [sub] = token
    ? ((await db.execute(sql`select id, email from alert_subscribers where token = ${token}`)) as unknown as { id: number; email: string }[])
    : [];
  if (!sub || !token) return shell(<p className="text-muted-foreground">{a.invalidLink}</p>);
  const watches = (await db.execute(sql`
    select id, hs_code as hs, country_iso3 as iso3, confirmed_at is not null as confirmed
    from watchlists where user_id = ${String(sub.id)} order by created_at`)) as unknown as Watch[];
  const labels = await Promise.all(watches.map((w) => watchLabel(db, locale, w.hs, w.iso3)));
  const ok = Number(sp.ok);
  const justConfirmed = watches.findIndex((w) => w.id === ok);
  return shell(
    <>
      {justConfirmed >= 0 && (
        <p role="status" className="flex items-start gap-2 rounded-lg bg-up/10 p-3 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-up" aria-hidden />{t.f(a.confirmed, { what: labels[justConfirmed].label })}
        </p>
      )}
      <p className="text-sm text-muted-foreground">{t.f(a.manageHint, { email: sub.email })}</p>
      {watches.length ? (
        <ul className="divide-y rounded-xl border">
          {watches.map((w, i) => (
            <li key={w.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <span className="min-w-0">
                <Link href={`/export/${w.hs}${w.iso3 ? `?to=${w.iso3}` : ""}`} className="font-medium hover:underline">{labels[i].label}</Link>
                {!w.confirmed && <span className="ml-2 text-xs text-muted-foreground">({a.pending})</span>}
              </span>
              <form action={removeWatch}>
                <input type="hidden" name="t" value={token} />
                <input type="hidden" name="id" value={w.id} />
                <Button type="submit" variant="outline" size="sm">{a.remove}</Button>
              </form>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">{a.none}</p>}
      <form action={unsubscribeAll}>
        <input type="hidden" name="t" value={token} />
        <Button type="submit" variant="ghost" className="px-0 text-down underline underline-offset-4 hover:bg-transparent">{a.unsubscribeAll}</Button>
      </form>
    </>,
  );
}

export default function Page(props: PageProps<"/[lang]/alerts/manage">) {
  return <Suspense><Manage {...props} /></Suspense>;
}
