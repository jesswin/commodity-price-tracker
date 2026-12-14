"use client";

import { useI18n } from "@/components/i18n/i18n-provider";
import { Skeleton } from "@/components/ui/skeleton";

export function PriceTableSkeleton({ rows = 8 }: { rows?: number }) {
  const { m } = useI18n();
  return (
    <div className="space-y-3" aria-busy aria-label={m.common.loading}>
      <div className="flex gap-2"><Skeleton className="h-9 w-full max-w-xs" /><Skeleton className="h-9 w-32" /><Skeleton className="ml-auto h-8 w-28" /></div>
      <div className="divide-y rounded-xl border bg-card">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48 max-w-full" /></div>
            <div className="space-y-1.5"><Skeleton className="ml-auto h-4 w-20" /><Skeleton className="h-3 w-24" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
