"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n/i18n-provider";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { m, f } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{m.error.title}</h1>
      <p className="text-sm text-muted-foreground">{m.error.body}</p>
      {error.digest && <p className="font-mono text-xs text-muted-foreground">{f(m.error.ref, { digest: error.digest })}</p>}
      <Button onClick={reset}>{m.error.retry}</Button>
    </div>
  );
}
