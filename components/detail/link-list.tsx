import Link from "next/link";
import { Price } from "@/components/price/price";
import { getI18n } from "@/lib/i18n/server";

export type LinkItem = { href: string; label: string; sub?: string; price?: number };

export async function LinkList({ title, items, empty }: { title: string; items: LinkItem[]; empty?: string }) {
  const { m } = await getI18n();
  return (
    <section className="space-y-2">
      <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
      {items.length ? (
        <ul className="flex flex-wrap gap-2">
          {items.map((i) => (
            <li key={i.href} className="max-w-full">
              <Link href={i.href} prefetch={false}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-3 text-sm font-medium transition-colors hover:border-foreground/20 hover:text-primary">
                <span className="min-w-0 truncate">
                  {i.label}
                  {i.sub && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{i.sub}</span>}
                </span>
                {i.price !== undefined
                  ? <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums"><Price value={i.price} unit="quintal" /></span>
                  : <span className="pr-2.5" />}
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
