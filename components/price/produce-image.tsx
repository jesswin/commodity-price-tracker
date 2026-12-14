import Image from "next/image";
import { TILE_BG, produceImage } from "@/lib/produce";
import { cn } from "@/lib/utils";

/** Commodity picture. Decorative: the name is always printed next to it. */
export function ProduceImage({ slug, category, size = 40, className, priority }: {
  slug: string; category?: string; size?: number; className?: string; priority?: boolean;
}) {
  return (
    <Image
      src={produceImage(slug, category)}
      alt=""
      // Already small 160px PNGs: serve them as static files and skip the optimizer round-trip.
      unoptimized
      width={size}
      height={size}
      priority={priority}
      className={cn("shrink-0 select-none", className)}
      draggable={false}
    />
  );
}

/** The picture on a quiet neutral tile. Size it with className (default size-12). */
export function ProduceTile({ slug, category, className, priority }: {
  slug: string; category?: string; className?: string; priority?: boolean;
}) {
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl", TILE_BG, className)}>
      <ProduceImage slug={slug} category={category} size={64} priority={priority}
        className="size-[70%]" />
    </span>
  );
}
