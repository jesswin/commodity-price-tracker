import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.notFound.meta, robots: { index: false } };
}

export default async function NotFound() {
  const { m } = await getI18n();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">{m.notFound.title}</h1>
      <p className="text-sm text-muted-foreground">{m.notFound.body}</p>
      <div className="flex gap-2">
        <Button render={<Link href="/" />} nativeButton={false}>{m.notFound.home}</Button>
        <Button variant="outline" render={<Link href="/markets" />} nativeButton={false}>{m.notFound.markets}</Button>
      </div>
    </div>
  );
}
