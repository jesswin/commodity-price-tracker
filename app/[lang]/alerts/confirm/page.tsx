import type { Metadata } from "next";
import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { watchLabel } from "@/lib/exim/alerts";
import { confirmWatch } from "../actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };

async function Confirm({ searchParams }: PageProps<"/[lang]/alerts/confirm">) {
  const [{ t: raw }, t, locale] = await Promise.all([searchParams, getI18n(), getLocale()]);
  const a = t.m.exim.alerts;
  const token = typeof raw === "string" && /^[\w-]{20,64}$/.test(raw) ? raw : null;
  const db = getDb();
  const [w] = token
    ? ((await db.execute(sql`select hs_code as hs, country_iso3 as iso3 from watchlists where confirm_token = ${token} and confirmed_at is null`)) as unknown as { hs: string; iso3: string | null }[])
    : [];
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-2xl border bg-card p-6">
      <h1 className="flex items-center gap-2 font-display text-2xl font-semibold"><BellRing className="size-6 text-primary" aria-hidden />{a.confirmTitle}</h1>
      {w && token ? (
        <form action={confirmWatch} className="space-y-4">
          <input type="hidden" name="t" value={token} />
          <p>{t.f(a.confirmText, { what: (await watchLabel(db, locale, w.hs, w.iso3)).label })}</p>
          <Button type="submit">{a.confirmButton}</Button>
        </form>
      ) : <p className="text-muted-foreground">{a.invalidLink}</p>}
    </div>
  );
}

export default function Page(props: PageProps<"/[lang]/alerts/confirm">) {
  return <Suspense><Confirm {...props} /></Suspense>;
}
