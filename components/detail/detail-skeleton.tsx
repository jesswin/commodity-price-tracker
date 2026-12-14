"use client";

import { useI18n } from "@/components/i18n/i18n-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { PriceTableSkeleton } from "@/components/tables/price-table-skeleton";

export function DetailSkeleton() {
  const { m } = useI18n();
  return (
    <div className="space-y-6" aria-busy aria-label={m.common.loading}>
      <Skeleton className="h-4 w-64" />
      <div className="space-y-2"><Skeleton className="h-8 w-96 max-w-full" /><Skeleton className="h-4 w-72 max-w-full" /></div>
      <Skeleton className="h-36 w-full" />
      <PriceTableSkeleton rows={8} />
    </div>
  );
}
