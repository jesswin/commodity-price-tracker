"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UNIT_KEYS, UNITS, type Unit } from "@/lib/units";
import { setUnit, useUnit } from "./use-unit";

export function UnitToggle() {
  const unit = useUnit();
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      value={[unit]}
      onValueChange={(v: string[]) => v[0] && setUnit(v[0] as Unit)}
      aria-label="Price unit"
    >
      {UNIT_KEYS.map((u) => (
        <ToggleGroupItem key={u} value={u} aria-label={UNITS[u].label} className="px-2.5 text-xs">
          ₹/{UNITS[u].short}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
