"use client";

import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/components/i18n/i18n-provider";
import type { EximMessages } from "@/lib/i18n/messages/exim";

/**
 * A trade term with a tap-to-explain popover (works on touch, unlike hover tooltips).
 * `children` replaces the label when given, e.g. a table header.
 */
export function Term({ id, children, className }: { id: keyof EximMessages["terms"]; children?: React.ReactNode; className?: string }) {
  const { m } = useI18n();
  return (
    <span className={className}>
      {children ?? m.exim.terms[id].label}
      <TermInfo id={id} />
    </span>
  );
}

/** Just the ⓘ button, for places where the label is itself interactive (sortable headers). */
export function TermInfo({ id }: { id: keyof EximMessages["terms"] }) {
  const { m } = useI18n();
  const term = m.exim.terms[id];
  return (
      <Popover>
        <PopoverTrigger
          aria-label={term.label}
          className="ml-0.5 inline-flex size-5 translate-y-[3px] items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Info className="size-3.5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent className="w-72 text-sm leading-relaxed">
          <p className="mb-1 font-semibold">{term.label}</p>
          <p className="text-muted-foreground">{term.text}</p>
        </PopoverContent>
      </Popover>
  );
}
