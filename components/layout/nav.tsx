"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/i18n/i18n-provider";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

const isActive = (href: string, pathname: string | null) =>
  pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href) ||
    // Detail pages belong to the section that lists them.
    (href === "/states" && pathname.startsWith("/prices")) ||
    (href === "/commodities" && pathname.startsWith("/commodity")) ||
    (href === "/markets" && pathname.startsWith("/market/")));

function Pills({ pathname }: { pathname: string | null }) {
  const { m } = useI18n();
  return (
    <ul className="flex items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link href={item.href} aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}>
              <item.icon className="hidden size-4 2xl:block" aria-hidden />
              {m.nav[item.key]}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Desktop: pill links in the top bar. */
export function TopNav() {
  const { m } = useI18n();
  return (
    <nav aria-label={m.site.name} className="hidden min-w-0 shrink overflow-x-auto [scrollbar-width:none] lg:block">
      <Suspense fallback={<Pills pathname={null} />}><ActivePills /></Suspense>
    </nav>
  );
}
function ActivePills() { return <Pills pathname={usePathname()} />; }

function Tabs({ pathname }: { pathname: string | null }) {
  const { m } = useI18n();
  return (
    <ul className="grid grid-cols-5">
      {NAV_ITEMS.filter((i) => !i.desktopOnly).map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link href={item.href} aria-current={active ? "page" : undefined}
              className={cn("flex h-full flex-col items-center gap-0.5 px-0.5 pt-2 pb-1.5 text-[11px] leading-tight font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground")}>
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-muted")}>
                <item.icon className="size-5" aria-hidden />
              </span>
              <span className="line-clamp-2 max-w-full text-center break-words">{m.nav[item.key]}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
function ActiveTabs() { return <Tabs pathname={usePathname()} />; }

/** Phones and tablets: an app-style tab bar pinned to the bottom of the screen. */
export function BottomNav() {
  const { m } = useI18n();
  return (
    <nav aria-label={m.site.name}
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <Suspense fallback={<Tabs pathname={null} />}><ActiveTabs /></Suspense>
    </nav>
  );
}
