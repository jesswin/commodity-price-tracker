"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Hides rows marked data-extra until "show all" is pressed; the table itself stays server-rendered. */
export function ShowMore({ label, children, className }: { label: string | null; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn(!open && "[&_[data-extra]]:hidden", className)}>
      {children}
      {label && !open && (
        <button type="button" onClick={() => setOpen(true)}
          className="flex w-full items-center justify-center gap-1 border-t px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent/40 hover:text-foreground">
          {label}<ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
