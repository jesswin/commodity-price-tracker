import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";

/**
 * Language without URL changes: every page request is rewritten (not redirected) to /<lang>/<path>, using the
 * reader's language cookie. Crawlers and first-time visitors have no cookie and get English. A typed path like
 * /hi/states becomes /en/hi/states internally, which matches no route, so the internal tree isn't reachable.
 */
export function proxy(request: NextRequest) {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookie) ? cookie : DEFAULT_LOCALE;
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except API routes, Next internals and the metadata files. Paths with a dot are included on purpose:
  // otherwise /foo.txt would match app/[lang] with lang="foo.txt". If you add files to public/, exclude them here (public/img/ and public/geo/ already are).
  matcher: ["/((?!api/|_next/|__next|img/|geo/|sitemap.xml$|robots.txt$|icon.svg$).*)"],
};
