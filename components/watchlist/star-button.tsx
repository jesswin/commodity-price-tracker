"use client";

import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWatchlist, type WatchItem } from "@/lib/watchlist";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n/i18n-provider";

export function StarButton({ item, size = "icon-sm", withLabel }: { item: WatchItem; size?: "icon-sm" | "sm"; withLabel?: boolean }) {
  const { has, toggle } = useWatchlist();
  const on = has(item);
  const { m, f } = useI18n();
  const label = f(on ? m.star.remove : m.star.add, { commodity: item.commodityName, market: item.marketName });
  return (
    <Button
      variant={withLabel ? "outline" : "ghost"}
      size={withLabel ? "sm" : size}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => toggle(item)}
    >
      <Star className={cn("size-4", on ? "fill-primary text-primary" : "text-muted-foreground")} />
      {withLabel && (on ? m.star.watching : m.common.watch)}
    </Button>
  );
}
