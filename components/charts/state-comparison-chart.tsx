"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useUnit } from "@/components/price/use-unit";
import { formatPrice } from "@/lib/format";
import { convertPrice, UNITS } from "@/lib/units";
import { formatTick, TooltipBox } from "./chart-tooltip";

export type StateBar = { slug: string; name: string; avgModal: number; minPrice: number; maxPrice: number; markets: number };

/** Average modal price by state, highest first. Bars link to the state's commodity page. */
export function StateComparisonChart({ states, commoditySlug }: { states: StateBar[]; commoditySlug: string }) {
  const unit = useUnit();
  const router = useRouter();
  const data = [...states]
    .sort((a, b) => b.avgModal - a.avgModal)
    .map((s) => ({ ...s, value: convertPrice(s.avgModal, unit) }));
  if (!data.length) return null;
  const rowH = 30;
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Average modal price, {UNITS[unit].label}. Click a bar to open that state.</p>
      <div style={{ height: data.length * rowH + 32 }} role="img" aria-label={`Average modal price in ${data.length} states`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, bottom: 0, left: 0 }} barCategoryGap={2}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" tickFormatter={formatTick} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={128} tickLine={false} axisLine={false} tick={{ fill: "var(--foreground)", fontSize: 12 }} interval={0} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload }) => {
                const d = active && payload?.[0]?.payload;
                if (!d) return null;
                return (
                  <TooltipBox
                    title={d.name}
                    rows={[
                      { key: "avg", label: "avg modal", value: formatPrice(d.avgModal, unit), swatch: "bar" },
                      { key: "range", label: "min – max", value: `${formatPrice(d.minPrice, unit)} – ${formatPrice(d.maxPrice, unit)}` },
                      { key: "m", label: d.markets === 1 ? "market" : "markets", value: String(d.markets) },
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="value" fill="var(--chart-1)" maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}
              className="cursor-pointer" onClick={(d) => router.push(`/prices/${(d as unknown as StateBar).slug}/${commoditySlug}`)}
              activeBar={{ fillOpacity: 0.8 }}
            >
              <LabelList
                dataKey="avgModal" position="right"
                formatter={(v) => formatPrice(Number(v), unit)}
                style={{ fill: "var(--muted-foreground)", fontSize: 11, fontVariantNumeric: "tabular-nums" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
