import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export type LinkItem = { href: string; label: string; sub?: string; price?: number };

export async function LinkList({ title, items, empty }: { title: string; items: LinkItem[]; empty?: string }) {
  const { m } = await getI18n();
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {items.length ? (
        <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <li key={i.href} className="border-b last:border-0 sm:[&:nth-last-child(-n+2)]:border-0 lg:[&:nth-last-child(-n+3)]:border-0">
              <Link href={i.href} className="flex items-baseline justify-between gap-3 py-2 text-sm hover:text-primary">
                <span className="min-w-0 truncate">
                  {i.label}
                  {i.sub && <span className="ml-1.5 text-xs text-muted-foreground">{i.sub}</span>}
                </span>
                {i.price !== undefined && <span className="shrink-0 tabular-nums text-muted-foreground">{formatPrice(i.price)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty ?? m.common.nothing}</p>
      )}
    </section>
  );
}
