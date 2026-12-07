import { NextResponse, type NextRequest } from "next/server";
import {
  extractLocaleFromPathname,
  localizePathname,
  resolveServerLocale,
} from "@lurexa/i18n/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Pass already locale-prefixed paths straight through for full edge/static caching
  if (extractLocaleFromPathname(pathname)) {
    return NextResponse.next();
  }

  const locale = resolveServerLocale(
    request.cookies,
    request.headers.get("accept-language"),
  );

  const destination = request.nextUrl.clone();
  destination.pathname = localizePathname(locale, pathname);

  const response = NextResponse.redirect(destination, 307);
  response.headers.set("Vary", "Accept-Language, Cookie");
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|brand|favicon\\.ico|icon\\.svg|icon-.*\\.png|manifest\\.json|robots\\.txt|sitemap\\.xml|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
