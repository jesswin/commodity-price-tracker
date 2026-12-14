import { SidebarTrigger } from "@/components/ui/sidebar";
import { CommandMenu } from "./command-menu";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
      <SidebarTrigger className="-ml-1" />
      <div aria-hidden className="mr-1 h-5 w-px bg-border" />
      <div className="flex flex-1 items-center gap-2">
        <CommandMenu />
      </div>
      <LanguageSwitcher />
      <ThemeToggle />
    </header>
  );
}
