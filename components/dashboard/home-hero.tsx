import { Suspense } from "react";
import { getI18n } from "@/lib/i18n/server";
import { HomeStatus, HomeStatusSkeleton } from "./home-status";

/** Plain, confident page opener: what this is, and how fresh it is. */
export async function HomeHero() {
  const { m } = await getI18n();
  return (
    <section className="space-y-3 border-b pb-6 sm:pb-8">
      <Suspense fallback={<HomeStatusSkeleton />}><HomeStatus /></Suspense>
      <h1 className="max-w-3xl font-display text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl">{m.home.title}</h1>
      <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">{m.home.description}</p>
    </section>
  );
}
