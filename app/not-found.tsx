import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        We couldn&apos;t find that state, market or commodity. Names come from AGMARKNET and occasionally change.
      </p>
      <div className="flex gap-2">
        <Button render={<Link href="/" />}>Go to dashboard</Button>
        <Button variant="outline" render={<Link href="/markets" />}>Browse markets</Button>
      </div>
    </div>
  );
}
