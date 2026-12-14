import { ProduceImage } from "@/components/price/produce-image";

export function PageHeader({
  title, description, produce,
}: {
  title: string; description?: string;
  /** Shows the crop's picture beside the title. */
  produce?: { slug: string; category: string };
}) {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      {produce && <ProduceImage slug={produce.slug} category={produce.category} size={64} priority className="size-12 sm:size-16" />}
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}
