import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Price } from "@/components/price/price";
import { formatNumber } from "@/lib/format";

export type GroupRow = { key: string; href: string; name: string; sub?: string; markets: number; avgModal: number; minPrice: number; maxPrice: number };

/** Aggregates per commodity / state / market: avg modal and range across markets today. */
export function GroupTable({ rows, nameLabel, caption }: { rows: GroupRow[]; nameLabel: string; caption?: string }) {
  return (
    <div className="rounded-lg border bg-card">
      <Table>
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>{nameLabel}</TableHead>
            <TableHead className="text-right">Markets</TableHead>
            <TableHead className="text-right">Avg modal</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Min</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Max</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              <TableCell className="py-2">
                <Link href={r.href} className="font-medium hover:text-primary hover:underline">{r.name}</Link>
                {r.sub && <span className="ml-2 text-xs text-muted-foreground">{r.sub}</span>}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(r.markets)}</TableCell>
              <TableCell className="text-right"><Price value={r.avgModal} className="font-semibold" /></TableCell>
              <TableCell className="hidden text-right sm:table-cell"><Price value={r.minPrice} /></TableCell>
              <TableCell className="hidden text-right sm:table-cell"><Price value={r.maxPrice} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
