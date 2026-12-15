import Image from "next/image";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { CurrencySwitch } from "@/components/currency/currency-switch";
import { CommandMenu } from "./command-menu";
import { LanguageSwitcher } from "./language-switcher";
import { TopNav } from "./nav";
import { ThemeToggle } from "./theme-toggle";

export async function SiteHeader() {
  const { m } = await getI18n();
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-full pr-1">
          <span className="flex size-9 items-center justify-center rounded-lg bg-marigold">
            <Image src="/img/produce/sheaf-of-rice.png" alt="" width={24} height={24} unoptimized priority />
          </span>
          <span className="leading-none">
            <span className="block font-display text-lg font-bold tracking-tight">{m.site.name}</span>
            <span className="hidden text-xs text-muted-foreground sm:block">{m.site.tagline}</span>
          </span>
        </Link>
        <TopNav />
        <div className="flex min-w-10 flex-1 justify-end"><CommandMenu /></div>
        <CurrencySwitch />
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  );
}
