import { getI18n } from "@/lib/i18n/server";
import { JsonLd } from "./json-ld";

export type Faq = { q: string; a: string };

/** Visible FAQ plus matching FAQPage JSON-LD (answers must be the same text that's on the page). */
export async function FaqSection({ title, items }: { title?: string; items: Faq[] }) {
  if (!items.length) return null;
  const { m } = await getI18n();
  return (
    <section aria-labelledby="faq-heading" className="space-y-3">
      <h2 id="faq-heading" className="font-display text-xl font-semibold tracking-tight">{title ?? m.faq.title}</h2>
      <div className="divide-y rounded-2xl border bg-card">
        {items.map((f) => (
          <details key={f.q} className="group px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
    </section>
  );
}
