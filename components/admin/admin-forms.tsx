"use client";

import { useActionState } from "react";
import { Loader2, Play, Upload } from "lucide-react";
import { login, runNow, uploadTradestat, type RunResult, type UploadResult } from "@/app/[lang]/admin/actions";
import { cn } from "@/lib/utils";

const button = "inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-60";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="max-w-sm space-y-3 rounded-2xl border bg-card p-5">
      <label htmlFor="secret" className="text-sm font-medium">Admin secret</label>
      <input id="secret" name="secret" type="password" autoComplete="current-password" required
        className="h-11 w-full rounded-lg border bg-background px-3" />
      {state?.error && <p role="alert" className="text-sm text-down">{state.error}</p>}
      <button type="submit" disabled={pending} className={button}>{pending && <Loader2 className="size-4 animate-spin" />}Sign in</button>
    </form>
  );
}

/** One "Run now" button per source; shows the result of the last run. */
export function RunNowButton({ source, label }: { source: string; label: string }) {
  const [state, action, pending] = useActionState<RunResult, FormData>(runNow, null);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="source" value={source} />
      <button type="submit" disabled={pending} className={cn(button, "whitespace-nowrap")}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}{label}
      </button>
      {state && <p className={cn("max-w-xs text-xs break-words", state.ok ? "text-muted-foreground" : "text-down")}>{state.message}</p>}
    </form>
  );
}

export function TradestatUpload() {
  const [state, action, pending] = useActionState<UploadResult, FormData>(uploadTradestat, null);
  return (
    <form action={action} className="space-y-3">
      <input name="file" type="file" accept=".csv,text/csv" required
        className="block w-full text-sm file:mr-3 file:h-9 file:rounded-lg file:border file:bg-card file:px-3 file:text-sm file:font-medium" />
      <button type="submit" disabled={pending} className={button}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}Upload and import
      </button>
      {state && (
        <div role="status" className={cn("rounded-lg p-3 text-sm", state.ok ? "bg-up/10" : "bg-down/10")}>
          {"error" in state && state.error ? <p className="text-down">{state.error}</p> : null}
          {"rows" in state && (
            <>
              <p><strong>{state.file}</strong>: {state.rows.toLocaleString("en-IN")} rows imported, {state.skipped.toLocaleString("en-IN")} skipped.</p>
              {state.unmatchedCountries.length > 0 && <p className="mt-1 text-xs">Countries not recognised: {state.unmatchedCountries.slice(0, 15).join(", ")}</p>}
              {state.samples.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">
                  {state.samples.map((s) => <li key={s.line}>Line {s.line}: {s.reason}</li>)}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}
