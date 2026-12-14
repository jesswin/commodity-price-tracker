"use client";

import { createContext, use, useMemo } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages/en";
import { createTranslator, type Translator } from "@/lib/i18n/translator";

const I18nContext = createContext<Translator | null>(null);

/** Gives Client Components the reader's language. Only that language's messages are sent to the browser. */
export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: React.ReactNode }) {
  const t = useMemo(() => createTranslator(locale, messages), [locale, messages]);
  return <I18nContext value={t}>{children}</I18nContext>;
}

export function useI18n(): Translator {
  const t = use(I18nContext);
  if (!t) throw new Error("useI18n must be used inside <I18nProvider>");
  return t;
}
