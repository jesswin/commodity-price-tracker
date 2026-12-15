"use client";

import { Check, Coins } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/components/i18n/i18n-provider";
import { ECB } from "@/lib/money";
import { loadFx, setCurrency, useMoney } from "./use-currency";

/** Currencies Indian exporters deal in most, shown first. */
const COMMON = ["INR", "USD", "EUR", "GBP", "AED", "SAR", "CNY", "JPY", "BDT", "NPR", "LKR", "VND", "MYR", "IDR", "SGD", "AUD", "CAD"];

/** Header currency picker: Original, common currencies, then every currency we have a rate for (~160). */
export function CurrencySwitch() {
  const { locale, m, date, f } = useI18n();
  const c = m.exim.currency;
  const money = useMoney();
  const [open, setOpen] = useState(false);
  const names = useMemo(() => {
    try { return new Intl.DisplayNames([locale === "en" ? "en" : `${locale}-IN`, "en"], { type: "currency" }); } catch { return null; }
  }, [locale]);
  const name = (code: string) => names?.of(code) ?? code;
  const all = useMemo(() => {
    const codes = money.fx ? ["USD", ...Object.keys(money.fx.latest)] : COMMON;
    return [...new Set(codes)].sort((a, b) => name(a).localeCompare(name(b)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [money.fx, names]);

  const pick = (code: string) => { setCurrency(code); setOpen(false); };
  const cur = money.cur;
  const rate = cur && money.fx ? (cur === "USD" ? null : money.fx.latest[cur]) : null;
  const item = (code: string) => (
    <CommandItem key={code} value={`${code} ${name(code)}`} onSelect={() => pick(code)}>
      <span className="w-10 font-mono text-xs font-semibold">{code}</span>
      <span className="truncate">{name(code)}</span>
      {cur === code && <Check className="ml-auto size-4" />}
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) void loadFx(); }}>
      <PopoverTrigger render={<Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2" aria-label={`${c.label}: ${cur || c.original}`} />}>
        <Coins className="size-4" />
        <span className="text-xs font-semibold">{cur || "₹ / $"}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={c.search} />
          <CommandList className="max-h-72">
            <CommandEmpty>{money.fx ? c.none : c.loading}</CommandEmpty>
            <CommandGroup>
              <CommandItem value={`original ${c.original}`} onSelect={() => pick("")}>
                <span className="w-10 font-mono text-xs font-semibold">₹ / $</span>
                <span className="flex flex-col"><span>{c.original}</span><span className="text-xs text-muted-foreground">{c.originalHint}</span></span>
                {!cur && <Check className="ml-auto size-4" />}
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading={c.popular}>{COMMON.map(item)}</CommandGroup>
            <CommandGroup heading={c.all}>{all.filter((x) => !COMMON.includes(x)).map(item)}</CommandGroup>
          </CommandList>
        </Command>
        {cur && (
          <div className="space-y-1 border-t px-3 py-2 text-[11px] text-muted-foreground">
            {rate && money.fx && (
              <p>{f(c.rate, { rate: rate.toLocaleString("en-US", { maximumSignificantDigits: 6 }), cur,
                date: date(money.fx.date[cur]), source: ECB.has(cur) ? "European Central Bank" : "ExchangeRate-API" })}</p>
            )}
            <p>{money.fx?.avg[cur] || cur === "USD" ? c.avgNote : c.latestNote}</p>
            {!ECB.has(cur) && <p><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener" className="underline">Rates By Exchange Rate API</a></p>}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
