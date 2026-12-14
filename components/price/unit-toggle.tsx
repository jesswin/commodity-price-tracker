"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useI18n } from "@/components/i18n/i18n-provider";
import { UNIT_KEYS, type Unit } from "@/lib/units";
import { setUnit, useUnit } from "./use-unit";

export function UnitToggle() {
  const unit = useUnit();
  const { m } = useI18n();
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      value={[unit]}
      onValueChange={(v: string[]) => v[0] && setUnit(v[0] as Unit)}
      aria-label={m.units.label}
    >
      {UNIT_KEYS.map((u) => (
        <ToggleGroupItem key={u} value={u} aria-label={m.units[u].label} className="px-2.5 text-xs">
          ₹/{m.units[u].short}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
