import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { formatDate } from "@/lib/format";
import type { HistoryPoint } from "@/lib/queries-types";

/** Newest first, with day-over-day change of the modal price. */
export function HistoryTable({ points }: { points: HistoryPoint[] }) {
  const rows = points.map((p, i) => ({ ...p, change: i > 0 && points[i - 1].modal > 0 ? ((p.modal - points[i - 1].modal) / points[i - 1].modal) * 100 : null })).reverse();
  return (
    <div className="max-h-[28rem] overflow-y-auto rounded-lg border bg-card">
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow className="hover:bg-transparent">
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Min</TableHead>
            <TableHead className="text-right">Modal</TableHead>
            <TableHead className="text-right">Max</TableHead>
            <TableHead className="text-right">Change</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.date}>
              <TableCell className="py-2 whitespace-nowrap tabular-nums">{formatDate(r.date)}</TableCell>
              <TableCell className="text-right"><Price value={r.min} /></TableCell>
              <TableCell className="text-right"><Price value={r.modal} className="font-semibold" /></TableCell>
              <TableCell className="text-right"><Price value={r.max} /></TableCell>
              <TableCell className="text-right"><Change pct={r.change} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
