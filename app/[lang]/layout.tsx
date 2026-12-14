import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Noto_Sans_Tamil, Noto_Sans_Telugu } from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SiteHeader } from "@/components/layout/site-header";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LOCALES, ogLocale, type Locale } from "@/lib/i18n/config";
import { MESSAGES } from "@/lib/i18n/messages";
import { getLocale } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/site";
import "../globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Geist has no Indian scripts. Each script gets Noto Sans as --font-indic, which sits after Geist in --font-sans, so
// Latin text and digits stay in Geist. Only the reader's language's font class is applied, so only it downloads.
// (next/font needs literal options, so they're repeated.)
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
      className={`${geistSans.variable} ${geistMono.variable} ${SCRIPT_FONT[locale]} h-full antialiased`}
    >
      <body className="min-h-full">
        <I18nProvider locale={locale} messages={MESSAGES[locale]}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <TooltipProvider>
              <SidebarProvider>
                <AppSidebar />
                <SidebarInset className="min-w-0">
                  <SiteHeader />
                  <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
                </SidebarInset>
              </SidebarProvider>
            </TooltipProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
