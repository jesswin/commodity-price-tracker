"use client";

import { Check, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/components/i18n/i18n-provider";
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES, type Locale } from "@/lib/i18n/config";

/**
 * Saves the language in a cookie and reloads the same URL. proxy.ts reads the cookie, so the URL never changes.
 * A full reload (not router.refresh) because every language is its own root layout and client cache.
 */
function choose(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

export function LanguageSwitcher() {
  const { locale, m } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2" aria-label={`${m.header.language}: ${LOCALE_NAMES[locale]}`} />}
      >
        <Languages className="size-4" />
        <span className="hidden text-xs sm:inline">{LOCALE_NAMES[locale]}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{m.header.language}</DropdownMenuLabel>
          {LOCALES.map((l) => (
            <DropdownMenuItem key={l} lang={l} onClick={() => l !== locale && choose(l)}>
              {LOCALE_NAMES[l]}
              {l === locale && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
