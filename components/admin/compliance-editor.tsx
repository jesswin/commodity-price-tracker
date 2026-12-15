"use client";

import { useActionState, useDeferredValue, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { deleteCompliance, saveCompliance, type ComplianceResult } from "@/app/[lang]/admin/actions";
import { cn } from "@/lib/utils";

export type EditableRow = {
  id: number; hsPrefix: string; countryIso3: string | null; docName: string; authority: string;
  link: string | null; notes: string | null; sortOrder: number;
};

const field = "h-9 w-full rounded-lg border bg-background px-2.5 text-sm";
const button = "inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-60";

function RowForm({ row, onDone }: { row?: EditableRow; onDone?: () => void }) {
  const [state, action, pending] = useActionState<ComplianceResult, FormData>(async (prev, form) => {
    const r = await saveCompliance(prev, form);
    if (r?.ok && !row) onDone?.();
    return r;
  }, null);
  const id = row ? `c${row.id}` : "cnew";
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-6">
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="text-xs sm:col-span-3">Document<input name="docName" defaultValue={row?.docName} required className={field} /></label>
      <label className="text-xs sm:col-span-3">Issued by<input name="authority" defaultValue={row?.authority} required className={field} /></label>
      <label className="text-xs sm:col-span-2" htmlFor={`${id}-hs`}>HS prefix (empty = all)
        <input id={`${id}-hs`} name="hsPrefix" defaultValue={row?.hsPrefix} inputMode="numeric" pattern="(\d{2}|\d{4}|\d{6}|\d{8})?" className={field} /></label>
      <label className="text-xs sm:col-span-2">Country ISO3 (empty = all)
        <input name="countryIso3" defaultValue={row?.countryIso3 ?? ""} maxLength={3} className={cn(field, "uppercase")} /></label>
      <label className="text-xs sm:col-span-2">Order<input name="sortOrder" type="number" min={0} max={999} defaultValue={row?.sortOrder ?? 100} className={field} /></label>
      <label className="text-xs sm:col-span-6">Official link<input name="link" type="url" defaultValue={row?.link ?? ""} className={field} /></label>
      <label className="text-xs sm:col-span-6">Notes
        <textarea name="notes" defaultValue={row?.notes ?? ""} rows={2} className="w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm" /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-6">
        <button type="submit" disabled={pending} className={button}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : row ? <Save className="size-4" /> : <Plus className="size-4" />}{row ? "Save" : "Add row"}
        </button>
        {state && <p role={state.ok ? "status" : "alert"} className={cn("text-sm", state.ok ? "text-up" : "text-down")}>{state.message}</p>}
      </div>
    </form>
  );
}

/** Admin editor for the compliance checklist: filter, edit in place, add, delete. */
export function ComplianceEditor({ rows }: { rows: EditableRow[] }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(0); // bump to reset the "add" form after a save
  const query = useDeferredValue(q).trim().toLowerCase();
  const shown = query
    ? rows.filter((r) => [r.docName, r.authority, r.hsPrefix, r.countryIso3 ?? "all", r.notes ?? ""].some((v) => v.toLowerCase().includes(query)))
    : rows;
  return (
    <div className="space-y-3">
      <details className="rounded-xl border bg-card p-3">
        <summary className="cursor-pointer text-sm font-medium">Add a row</summary>
        <div className="mt-3"><RowForm key={adding} onDone={() => setAdding((n) => n + 1)} /></div>
      </details>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by document, authority, HS prefix or country (e.g. 0904, USA)"
        aria-label="Filter checklist" className={cn(field, "h-10 max-w-md bg-card")} />
      <p className="text-xs text-muted-foreground">{shown.length} of {rows.length} rows</p>
      <ul className="space-y-2">
        {shown.map((r) => (
          <li key={r.id}>
            <details className="rounded-xl border bg-card p-3">
              <summary className="flex cursor-pointer items-baseline gap-2 text-sm">
                <span className="rounded bg-muted px-1.5 font-mono text-xs">{r.hsPrefix || "all"}</span>
                <span className="rounded bg-muted px-1.5 font-mono text-xs">{r.countryIso3 ?? "all"}</span>
                <span className="font-medium">{r.docName}</span>
                <span className="truncate text-xs text-muted-foreground">{r.authority}</span>
              </summary>
              <div className="mt-3 space-y-3">
                <RowForm row={r} />
                <form action={deleteCompliance} onSubmit={(e) => { if (!confirm(`Delete “${r.docName}”?`)) e.preventDefault(); }}>
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className={cn(button, "text-down")}><Trash2 className="size-4" />Delete</button>
                </form>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
