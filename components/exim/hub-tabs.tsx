import Link from "next/link";
import { Calculator, Globe, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ServerTranslator } from "@/lib/i18n/server";

/**
 * The commodity hub: one product, three views (mandi prices, export markets, profit check).
 * Rendered as links so each view keeps its own URL; shown on all three pages.
 */
export function HubTabs({ active, mandiSlug, hs, t, profitQuery }: {
  active: "domestic" | "export" | "profit"; mandiSlug: string | null; hs: string | null; t: ServerTranslator; profitQuery?: string;
}) {
  const h = t.m.exim.hub;
  const tabs = [
    mandiSlug && { key: "domestic", href: `/commodity/${mandiSlug}`, label: h.domestic, icon: Store },
    hs && { key: "export", href: `/export/${hs}`, label: h.export, icon: Globe },
    hs && { key: "profit", href: `/export/${hs}/profit${profitQuery ? `?${profitQuery}` : ""}`, label: h.profit, icon: Calculator },
  ].filter(Boolean) as { key: string; href: string; label: string; icon: typeof Store }[];
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={h.export} className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
      <ul className="inline-flex gap-1 rounded-xl border bg-card p-1">
        {tabs.map((tab) => {
          const on = tab.key === active;
          return (
            <li key={tab.key}>
              <Link href={tab.href} aria-current={on ? "page" : undefined}
                className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors",
                  on ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
                <tab.icon className="size-4" aria-hidden />{tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
