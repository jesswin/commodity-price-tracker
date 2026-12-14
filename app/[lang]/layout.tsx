import type { Metadata } from "next";
import {
  Baloo_2, Baloo_Bhai_2, Baloo_Tammudu_2, Baloo_Thambi_2, Geist_Mono, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Noto_Sans_Tamil,
  Noto_Sans_Telugu, Nunito,
} from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { BottomNav } from "@/components/layout/nav";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LOCALES, ogLocale, type Locale } from "@/lib/i18n/config";
import { MESSAGES } from "@/lib/i18n/messages";
import { getLocale } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/site";
import "../globals.css";

// Body text: Nunito (rounded, friendly, very legible). Headings: Baloo, which has a sibling for each Indian script.
// Indian-script body text falls back to Noto Sans via --font-indic. Only the reader's language's fonts are applied,
// so only they download. (next/font needs literal options, so they're repeated.)
const nunito = Nunito({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const balooLatin = Baloo_2({ variable: "--font-rounded", subsets: ["latin"], weight: ["600", "700", "800"], display: "swap" });
const balooDeva = Baloo_2({ variable: "--font-rounded", subsets: ["devanagari"], weight: ["600", "700", "800"], display: "swap", preload: false });
const balooGu = Baloo_Bhai_2({ variable: "--font-rounded", subsets: ["gujarati"], weight: ["600", "700", "800"], display: "swap", preload: false });
const balooTa = Baloo_Thambi_2({ variable: "--font-rounded", subsets: ["tamil"], weight: ["600", "700", "800"], display: "swap", preload: false });
const balooTe = Baloo_Tammudu_2({ variable: "--font-rounded", subsets: ["telugu"], weight: ["600", "700", "800"], display: "swap", preload: false });

const devanagari = Noto_Sans_Devanagari({ variable: "--font-indic", preload: false, display: "swap", subsets: ["devanagari"] });
const gujarati = Noto_Sans_Gujarati({ variable: "--font-indic", preload: false, display: "swap", subsets: ["gujarati"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-indic", preload: false, display: "swap", subsets: ["tamil"] });
const telugu = Noto_Sans_Telugu({ variable: "--font-indic", preload: false, display: "swap", subsets: ["telugu"] });
const SCRIPT_FONT: Record<Locale, string> = {
  en: balooLatin.variable,
  hi: `${devanagari.variable} ${balooDeva.variable}`,
  mr: `${devanagari.variable} ${balooDeva.variable}`,
  gu: `${gujarati.variable} ${balooGu.variable}`,
  ta: `${tamil.variable} ${balooTa.variable}`,
  te: `${telugu.variable} ${balooTe.variable}`,
};

/** One prerendered tree per language. proxy.ts picks the tree from the reader's cookie; URLs stay the same. */
export async function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { site } = MESSAGES[locale];
  return {
    metadataBase: new URL(SITE_URL),
    openGraph: { siteName: site.name, type: "website", locale: ogLocale(locale) },
    title: { default: site.defaultTitle, template: `%s | ${site.name}` },
    description: site.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${nunito.variable} ${geistMono.variable} ${SCRIPT_FONT[locale]} h-full antialiased`}
    >
      <body className="min-h-full">
        <I18nProvider locale={locale} messages={MESSAGES[locale]}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <TooltipProvider>
              <SiteHeader />
              <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-5 pb-28 sm:px-6 sm:pt-8 lg:pb-12">{children}</main>
              <footer className="mx-auto hidden max-w-6xl px-6 pb-8 text-xs text-muted-foreground lg:block">
                {MESSAGES[locale].site.source}
              </footer>
              <BottomNav />
            </TooltipProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
