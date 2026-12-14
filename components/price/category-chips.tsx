"use client";

import { tint } from "@/lib/produce";
import { cn } from "@/lib/utils";

/** "All" plus one chip per category, each in its category colour. */
export function CategoryChips({ categories, value, onChange, allLabel, label }: {
  categories: { slug: string; name: string }[]; value: string | null; onChange: (v: string | null) => void;
  allLabel: string; label: string;
}) {
  const chip = (active: boolean, cat?: string) => cn(
    "h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-all",
    active ? "bg-foreground text-background shadow-sm" : cn(cat ? tint(cat) : "bg-muted", "text-foreground/80 hover:-translate-y-0.5"),
  );
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={label}>
      <button type="button" className={chip(!value)} aria-pressed={!value} onClick={() => onChange(null)}>{allLabel}</button>
      {categories.map((c) => (
        <button key={c.slug} type="button" className={chip(value === c.slug, c.slug)} aria-pressed={value === c.slug}
          onClick={() => onChange(value === c.slug ? null : c.slug)}>{c.name}</button>
      ))}
    </div>
  );
}
