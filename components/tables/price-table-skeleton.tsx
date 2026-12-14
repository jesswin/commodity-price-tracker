"use client";

import { useI18n } from "@/components/i18n/i18n-provider";
import { Skeleton } from "@/components/ui/skeleton";

export function PriceTableSkeleton({ rows = 10 }: { rows?: number }) {
  const { m } = useI18n();
  return (
    <div className="space-y-3" aria-busy aria-label={m.common.loading}>
      <div className="flex gap-2"><Skeleton className="h-9 w-full max-w-xs" /><Skeleton className="ml-auto h-8 w-40" /></div>
      <div className="rounded-lg border bg-card p-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex gap-4 border-b py-2.5 last:border-0">
            <Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-28" />
            <Skeleton className="ml-auto h-4 w-16" /><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
