import type { Metadata } from "next";
import {
  Bricolage_Grotesque, Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Noto_Sans_Tamil, Noto_Sans_Telugu,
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

// Body: Geist. Headings: Bricolage Grotesque. Indian scripts fall back to Noto Sans (--font-indic) in both, so Latin
// text and digits keep the Latin faces. Only the reader's script font is applied, so only it downloads.
// (next/font needs literal options, so they're repeated.)
const geist = Geist({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-heading-latin", subsets: ["latin"], display: "swap" });

const devanagari = Noto_Sans_Devanagari({ variable: "--font-indic", preload: false, display: "swap", subsets: ["devanagari"] });
const gujarati = Noto_Sans_Gujarati({ variable: "--font-indic", preload: false, display: "swap", subsets: ["gujarati"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-indic", preload: false, display: "swap", subsets: ["tamil"] });
const telugu = Noto_Sans_Telugu({ variable: "--font-indic", preload: false, display: "swap", subsets: ["telugu"] });
const SCRIPT_FONT: Record<Locale, string> = {
  en: "", hi: devanagari.variable, mr: devanagari.variable, gu: gujarati.variable, ta: tamil.variable, te: telugu.variable,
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
      className={`${geist.variable} ${bricolage.variable} ${geistMono.variable} ${SCRIPT_FONT[locale]} h-full antialiased`}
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
