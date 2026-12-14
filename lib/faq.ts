import { formatDate, formatNumber, formatPrice } from "./format";
import type { Summary } from "./queries-types";
import type { Faq } from "@/components/seo/faq";

const triple = (q: number) => `${formatPrice(q, "quintal")} per quintal (${formatPrice(q, "kg")} per kg, ${formatPrice(q, "ton")} per ton)`;

/** FAQ for one commodity within a place ("Gujarat", "Gondal APMC", "India"). Built only from real data. */
export function commodityFaq(commodity: string, place: string, s: Summary): Faq[] {
  if (!s.date || s.avgModal === null || s.minPrice === null || s.maxPrice === null) return [];
  const day = formatDate(s.date);
  const faqs: Faq[] = [
    {
      q: `What is the price of ${commodity} in ${place} today?`,
      a: `On ${day}, the average modal price of ${commodity} in ${place} was ${triple(s.avgModal)}, across ${formatNumber(s.rows)} price report${s.rows === 1 ? "" : "s"} from ${formatNumber(s.markets)} market${s.markets === 1 ? "" : "s"}. Prices ranged from ${formatPrice(s.minPrice)} to ${formatPrice(s.maxPrice)} per quintal.`,
    },
  ];
  if (s.highest && s.markets > 1) {
    faqs.push({
      q: `Which market has the highest ${commodity} price in ${place}?`,
      a: `${s.highest.market} (${s.highest.district}, ${s.highest.state}) reported the highest modal price on ${day}: ${triple(s.highest.price)}.`,
    });
  }
  if (s.lowest && s.markets > 1) {
    faqs.push({
      q: `Which market has the lowest ${commodity} price in ${place}?`,
      a: `${s.lowest.market} (${s.lowest.district}, ${s.lowest.state}) reported the lowest modal price on ${day}: ${triple(s.lowest.price)}.`,
    });
  }
  faqs.push(
    {
      q: `What is the price of ${commodity} per kg in ${place}?`,
      a: `The average modal price on ${day} works out to ${formatPrice(s.avgModal, "kg")} per kg, with a range of ${formatPrice(s.minPrice, "kg")} to ${formatPrice(s.maxPrice, "kg")} per kg. Mandi prices are quoted per quintal (100 kg).`,
    },
    {
      q: `What is the price of ${commodity} per ton in ${place}?`,
      a: `The average modal price on ${day} works out to ${formatPrice(s.avgModal, "ton")} per ton (1 ton = 10 quintals).`,
    },
  );
  return faqs;
}

/** FAQ for a place with many commodities (a state or a market). */
export function placeFaq(place: string, s: Summary): Faq[] {
  if (!s.date || !s.rows) return [];
  const day = formatDate(s.date);
  const faqs: Faq[] = [
    {
      q: `How many commodities were traded in ${place} today?`,
      a: `${formatNumber(s.commodities)} commodit${s.commodities === 1 ? "y was" : "ies were"} reported from ${formatNumber(s.markets)} market${s.markets === 1 ? "" : "s"} in ${place} on ${day}, in ${formatNumber(s.rows)} price reports.`,
    },
  ];
  if (s.highest) {
    faqs.push({
      q: `What was the highest mandi price in ${place} today?`,
      a: `${s.highest.commodity} at ${s.highest.market} had the highest modal price on ${day}: ${triple(s.highest.price)}.`,
    });
  }
  if (s.lowest) {
    faqs.push({
      q: `What was the lowest mandi price in ${place} today?`,
      a: `${s.lowest.commodity} at ${s.lowest.market} had the lowest modal price on ${day}: ${triple(s.lowest.price)}.`,
    });
  }
  faqs.push({
    q: "What do min, max and modal price mean?",
    a: "Min and max are the lowest and highest prices paid at the mandi that day. The modal price is the price at which most of the produce was traded. All are in ₹ per quintal (100 kg).",
  });
  return faqs;
}
