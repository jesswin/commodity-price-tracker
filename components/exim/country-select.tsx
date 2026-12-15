"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";

/** A destination picker that writes `?{param}=ISO3` to the URL (so the server renders the result and it can be shared). */
export function CountrySelect({ options, value, label, param = "to", className }: {
  options: { iso3: string; name: string }[]; value: string | null; label: string; param?: string; className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, start] = useTransition();
  return (
    <label className={cn("flex flex-col gap-1 text-xs text-muted-foreground", className)}>
      {label}
      <select
        value={value ?? ""}
        onChange={(e) => {
          const p = new URLSearchParams(search.toString());
          p.set(param, e.target.value);
          start(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
        }}
        aria-busy={pending}
        className={cn("h-10 min-w-56 rounded-lg border bg-card px-3 text-sm text-foreground", pending && "opacity-60")}
      >
        {!value && <option value="" disabled>{label}</option>}
        {options.map((o) => <option key={o.iso3} value={o.iso3}>{o.name}</option>)}
      </select>
    </label>
  );
}
