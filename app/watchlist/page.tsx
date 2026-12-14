import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { WatchlistView } from "@/components/watchlist/watchlist-view";

export const metadata: Metadata = { title: "Watchlist", robots: { index: false } };

export default function Page() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "Watchlist" }]} />
        <PageHeader title="Watchlist" description="Latest prices for the commodity and market pairs you've starred." />
      </div>
      <WatchlistView />
    </div>
  );
}
