"use client";

import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWatchlist, type WatchItem } from "@/lib/watchlist";
import { cn } from "@/lib/utils";

export function StarButton({ item, size = "icon-sm", withLabel }: { item: WatchItem; size?: "icon-sm" | "sm"; withLabel?: boolean }) {
  const { has, toggle } = useWatchlist();
  const on = has(item);
  const label = `${on ? "Remove" : "Add"} ${item.commodityName} at ${item.marketName} ${on ? "from" : "to"} watchlist`;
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
      {withLabel && (on ? "Watching" : "Watch")}
    </Button>
  );
}
