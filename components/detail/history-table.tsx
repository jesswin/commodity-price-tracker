import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { getI18n } from "@/lib/i18n/server";
import type { HistoryPoint } from "@/lib/queries-types";

/** Newest first, with day-over-day change of the modal price. */
export async function HistoryTable({ points }: { points: HistoryPoint[] }) {
  const t = await getI18n();
  const { m } = t;
  const rows = points.map((p, i) => ({ ...p, change: i > 0 && points[i - 1].modal > 0 ? ((p.modal - points[i - 1].modal) / points[i - 1].modal) * 100 : null })).reverse();
  return (
    <div className="max-h-[28rem] overflow-y-auto rounded-2xl border bg-card">
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow className="hover:bg-transparent">
            <TableHead>{m.common.date}</TableHead>
            <TableHead className="text-right">{m.common.min}</TableHead>
            <TableHead className="text-right">{m.common.modal}</TableHead>
            <TableHead className="text-right">{m.common.max}</TableHead>
            <TableHead className="text-right">{m.common.change}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.date}>
              <TableCell className="py-2 whitespace-nowrap tabular-nums">{t.date(r.date)}</TableCell>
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
