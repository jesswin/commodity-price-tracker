"use client";

import { useActionState, useState } from "react";
import { BellRing, Loader2, MailCheck } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subscribe, type SubscribeState } from "@/app/[lang]/alerts/actions";
import { cn } from "@/lib/utils";

/** "Email me when this changes": product, or product × the destination picked in Duty Check. */
export function AlertSignup({ hs, product, to, countryName }: { hs: string; product: string; to: string | null; countryName: string | null }) {
  const { m, f, locale } = useI18n();
  const a = m.exim.alerts;
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribe, null);
  const [scope, setScope] = useState<"country" | "product">(to ? "country" : "product");
  const withCountry = scope === "country" && to;

  if (state?.status === "sent") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm sm:p-5">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-up" aria-hidden />
        <p>{a.sent}</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold">{a.title}</h2>
          <p className="text-sm text-muted-foreground">
            {withCountry ? f(a.hintCountry, { product, country: countryName ?? to }) : f(a.hintProduct, { product })}
          </p>
        </div>
      </div>
      <input type="hidden" name="hs" value={hs} />
      <input type="hidden" name="lang" value={locale} />
      {withCountry && <input type="hidden" name="to" value={to} />}
      {/* Honeypot: hidden from people and screen readers, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
      {to && (
        <fieldset className="flex flex-wrap gap-2 text-sm">
          {(["country", "product"] as const).map((s) => (
            <label key={s} className={cn("inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5",
              scope === s ? "border-foreground bg-accent" : "text-muted-foreground")}>
              <input type="radio" name="scope" value={s} checked={scope === s} onChange={() => setScope(s)} className="accent-foreground" />
              {s === "country" ? f(a.scopeCountry, { product, country: countryName ?? to }) : f(a.scopeProduct, { product })}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="alert-email">{a.email}</label>
        <Input id="alert-email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com"
          className="h-10 rounded-lg sm:max-w-xs" aria-invalid={state?.status === "invalid" || undefined} />
        <Button type="submit" disabled={pending} className="h-10">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}{a.submit}
        </Button>
      </div>
      {state && (
        <p role="alert" className="text-sm text-down">{state.status === "invalid" ? a.invalid : state.status === "off" ? a.off : a.failed}</p>
      )}
      <p className="text-xs text-muted-foreground">{a.privacy}</p>
    </form>
  );
}
