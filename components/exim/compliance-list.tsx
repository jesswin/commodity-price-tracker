import { ExternalLink, FileCheck2 } from "lucide-react";
import type { ComplianceRow } from "@/lib/exim/queries";
import { cn } from "@/lib/utils";
import type { ServerTranslator } from "@/lib/i18n/server";

/** Export documents, grouped: every shipment, this product, this destination. Rows come from matchCompliance. */
export function ComplianceList({ rows, countryName, t }: { rows: ComplianceRow[]; countryName: string | null; t: ServerTranslator }) {
  const c = t.m.exim.compliance;
  const groups = [
    { key: "general", title: c.general, items: rows.filter((r) => r.hsPrefix === "" && !r.countryIso3) },
    { key: "product", title: c.product, items: rows.filter((r) => r.hsPrefix !== "" && !r.countryIso3) },
    { key: "destination", title: t.f(c.destination, { country: countryName ?? "" }), items: rows.filter((r) => r.countryIso3) },
  ].filter((g) => g.items.length);
  return (
    <div className={cn("grid gap-4", groups.length >= 3 ? "lg:grid-cols-3" : groups.length === 2 ? "md:grid-cols-2" : "")}>
      {groups.map((g) => (
        <section key={g.key} aria-label={g.title} className="rounded-2xl border bg-card p-4">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h3>
          <ul className="divide-y">
            {g.items.map((r) => (
              <li key={r.id} className="py-3 first:pt-1 last:pb-0">
                <p className="flex items-start gap-2 font-medium">
                  <FileCheck2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{r.docName}
                </p>
                <p className="mt-1 pl-6 text-xs text-muted-foreground">
                  {c.authority}: {r.authority}
                  {r.link && (
                    <> · <a href={r.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-foreground">
                      {c.open}<ExternalLink className="size-3" aria-hidden />
                    </a></>
                  )}
                </p>
                {r.notes && <p className="mt-1 pl-6 text-sm leading-relaxed text-muted-foreground">{r.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
