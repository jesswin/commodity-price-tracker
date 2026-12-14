import { formatPrice } from "./format";
import type { ServerTranslator } from "./i18n/server-translator";
import type { Summary } from "./queries-types";
import type { Faq } from "@/components/seo/faq";

// FAQs are built only from real data. `commodity` and `place` arrive already translated; names inside the
// summary (highest/lowest) are translated here. Market and district names stay as AGMARKNET publishes them.

function triple(t: ServerTranslator, q: number) {
  return t.f(t.m.faq.triple, { quintal: formatPrice(q, "quintal"), kg: formatPrice(q, "kg"), ton: formatPrice(q, "ton") });
}

/** FAQ for one commodity within a place ("Gujarat", "Gondal APMC", "India"). */
export function commodityFaq(t: ServerTranslator, commodity: string, place: string, s: Summary): Faq[] {
  if (!s.date || s.avgModal === null || s.minPrice === null || s.maxPrice === null) return [];
  const { faq } = t.m;
  const date = t.date(s.date);
  const v = { commodity, place, date };
  const faqs: Faq[] = [
    {
      q: t.f(faq.priceQ, v),
      a: t.f(faq.priceA, {
        ...v, triple: triple(t, s.avgModal), reports: t.p(faq.reports, s.rows), markets: t.p(t.m.common.marketsCount, s.markets),
        min: formatPrice(s.minPrice), max: formatPrice(s.maxPrice),
      }),
    },
  ];
  if (s.highest && s.markets > 1) {
    const h = s.highest;
    faqs.push({ q: t.f(faq.highestQ, v), a: t.f(faq.highestA, { ...v, market: h.market, district: h.district, state: t.state(h.state), triple: triple(t, h.price) }) });
  }
  if (s.lowest && s.markets > 1) {
    const l = s.lowest;
    faqs.push({ q: t.f(faq.lowestQ, v), a: t.f(faq.lowestA, { ...v, market: l.market, district: l.district, state: t.state(l.state), triple: triple(t, l.price) }) });
  }
  faqs.push(
    {
      q: t.f(faq.perKgQ, v),
      a: t.f(faq.perKgA, { ...v, avg: formatPrice(s.avgModal, "kg"), min: formatPrice(s.minPrice, "kg"), max: formatPrice(s.maxPrice, "kg") }),
    },
    { q: t.f(faq.perTonQ, v), a: t.f(faq.perTonA, { ...v, avg: formatPrice(s.avgModal, "ton") }) },
  );
  return faqs;
}

/** FAQ for a place with many commodities (a state or a market). */
export function placeFaq(t: ServerTranslator, place: string, s: Summary): Faq[] {
  if (!s.date || !s.rows) return [];
  const { faq, common } = t.m;
  const date = t.date(s.date);
  const v = { place, date };
  const faqs: Faq[] = [
    {
      q: t.f(faq.countQ, v),
      a: t.f(faq.countA, {
        ...v, commodities: t.p(common.commoditiesCount, s.commodities), markets: t.p(common.marketsCount, s.markets),
        reports: t.p(faq.reports, s.rows),
      }),
    },
  ];
  if (s.highest) {
    const h = s.highest;
    faqs.push({ q: t.f(faq.placeHighQ, v), a: t.f(faq.placeHighA, { ...v, commodity: t.commodity(h.commodity), market: h.market, triple: triple(t, h.price) }) });
  }
  if (s.lowest) {
    const l = s.lowest;
    faqs.push({ q: t.f(faq.placeLowQ, v), a: t.f(faq.placeLowA, { ...v, commodity: t.commodity(l.commodity), market: l.market, triple: triple(t, l.price) }) });
  }
  faqs.push({ q: faq.termsQ, a: faq.termsA });
  return faqs;
}

