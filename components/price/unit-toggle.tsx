"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useI18n } from "@/components/i18n/i18n-provider";
import { UNIT_KEYS, type Unit } from "@/lib/units";
import { setUnit, useUnit } from "./use-unit";
import { usePriceFormat } from "./use-price";

/** ₹ per quintal / kg / ton, as a little pill switch. */
export function UnitToggle() {
  const unit = useUnit();
  const { m } = useI18n();
  const pf = usePriceFormat();
  return (
    <ToggleGroup
      value={[unit]}
      onValueChange={(v: string[]) => v[0] && setUnit(v[0] as Unit)}
      aria-label={m.units.label}
      className="gap-0.5 rounded-lg bg-muted p-0.5"
    >
      {UNIT_KEYS.map((u) => (
        <ToggleGroupItem key={u} value={u} aria-label={pf.label(u)}
          className="h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-transparent aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm">
          {pf.symbol}/{m.units[u].short}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
