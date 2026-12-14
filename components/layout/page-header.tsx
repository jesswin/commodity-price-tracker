import { ProduceTile } from "@/components/price/produce-image";

export function PageHeader({
  title, description, produce, emoji,
}: {
  title: string; description?: string;
  /** Shows the crop's picture beside the title. */
  produce?: { slug: string; category: string };
  /** Or any picture from /img/produce, e.g. "sheaf-of-rice". */
  emoji?: string;
}) {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      {produce && <ProduceTile slug={produce.slug} category={produce.category} priority className="size-14 rotate-[-4deg] rounded-3xl sm:size-20" />}
      {!produce && emoji && <ProduceTile slug={emoji} category="__" priority className="size-14 rotate-[-4deg] rounded-3xl bg-marigold/30 sm:size-16" />}
      <div className="min-w-0 space-y-1">
        <h1 className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="text-sm text-muted-foreground sm:text-base">{description}</p>}
      </div>
    </div>
  );
}
