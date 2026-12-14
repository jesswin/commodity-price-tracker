import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { WatchlistView } from "@/components/watchlist/watchlist-view";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.watchlist.title, robots: { index: false } };
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.watchlist.title }]} />
        <PageHeader emoji="red-apple" title={m.watchlist.title} description={m.watchlist.description} />
      </div>
      <WatchlistView />
    </div>
  );
}
