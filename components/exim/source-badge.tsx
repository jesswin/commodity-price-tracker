import { Database } from "lucide-react";
import { cn } from "@/lib/utils";

/** "Data as of 2025 · Source: UN Comtrade", shown under every chart and table. */
export function SourceBadge({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground", className)}>
      <Database className="size-3" aria-hidden />
      {text}
    </p>
  );
}
