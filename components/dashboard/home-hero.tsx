import { Suspense } from "react";
import { ProduceImage } from "@/components/price/produce-image";
import { getI18n } from "@/lib/i18n/server";
import { HomeStatus, HomeStatusSkeleton } from "./home-status";

// A little pile of produce, placed by hand. [picture, position, size, delay]
const PILE: [string, string, string, string][] = [
  ["tomato", "right-[34%] top-[14%] rotate-[-12deg]", "size-20", "0s"],
  ["onion", "right-[18%] top-[6%] rotate-[10deg]", "size-16", "0.6s"],
  ["eggplant", "right-[4%] top-[22%] rotate-[24deg]", "size-20", "1.2s"],
  ["potato", "right-[26%] bottom-[10%] rotate-[8deg]", "size-16", "0.3s"],
  ["hot-pepper", "right-[12%] bottom-[16%] rotate-[-20deg]", "size-14", "0.9s"],
  ["banana", "right-[40%] bottom-[6%] rotate-[-6deg]", "size-14", "1.5s"],
  ["sheaf-of-rice", "right-[2%] bottom-[2%] rotate-[6deg]", "size-16", "1.8s"],
];

export async function HomeHero() {
  const { m } = await getI18n();
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-marigold/45 via-secondary to-accent px-5 py-7 sm:px-10 sm:py-12 dark:from-marigold/20 dark:via-card dark:to-accent">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-marigold/30 blur-3xl dark:bg-marigold/10" />
      {/* Phones: a row of produce above the text. Wider: a pile on the right. */}
      <div aria-hidden className="mb-4 flex gap-1 sm:hidden">
        {PILE.slice(0, 6).map(([pic, , , delay]) => (
          <span key={pic} className="animate-bob" style={{ animationDelay: delay }}>
            <ProduceImage slug={pic} size={44} priority className="size-11 drop-shadow-md" />
          </span>
        ))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 sm:block">
        {PILE.map(([pic, pos, size, delay]) => (
          <span key={pic} className={`absolute ${pos} animate-bob`} style={{ animationDelay: delay }}>
            <ProduceImage slug={pic} size={80} priority className={`${size} drop-shadow-lg`} />
          </span>
        ))}
      </div>
      <div className="relative max-w-xl space-y-4 sm:max-w-[55%]">
        <Suspense fallback={<HomeStatusSkeleton />}><HomeStatus /></Suspense>
        <h1 className="font-display text-[2.5rem] leading-[1.2] font-extrabold tracking-tight sm:text-5xl">{m.home.title}</h1>
        <p className="hidden text-base text-foreground/75 sm:block sm:text-lg">{m.home.description}</p>
      </div>
    </section>
  );
}
