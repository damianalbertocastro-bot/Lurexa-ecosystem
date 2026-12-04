import type { SupportedLocale, LocaleInfo } from "./types";

export const DEFAULT_LOCALE: SupportedLocale = "en";

export const LOCALE_COOKIE_NAME = "lx_locale";
export const LOCALE_STORAGE_KEY = "lurexa-locale";

export const SUPPORTED_LOCALES: readonly LocaleInfo[] = [
  {
    code: "en",
    name: "English",
    englishName: "English (US / Global)",
    regionalBadge: "Default",
    flag: "🇺🇸",
    dir: "ltr",
  },
  {
    code: "es",
    name: "Español",
    englishName: "Spanish (Dominicana / LatAm)",
    regionalBadge: "Dominican AI",
    flag: "🇩🇴",
    dir: "ltr",
  },
  {
    code: "fr",
    name: "Français",
    englishName: "French (Standard)",
    regionalBadge: "Standard",
    flag: "🇫🇷",
    dir: "ltr",
  },
] as const;

export const SUPPORTED_LOCALE_CODES: readonly SupportedLocale[] = ["en", "es", "fr"] as const;

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === "string" && SUPPORTED_LOCALE_CODES.includes(value as SupportedLocale);
}

export function getLocaleInfo(code: SupportedLocale): LocaleInfo {
  const found = SUPPORTED_LOCALES.find((l) => l.code === code);
  return found ?? SUPPORTED_LOCALES[0];
}

/**
 * Parses an HTTP `Accept-Language` header with quality weights (`q=`)
 * and returns the highest-priority supported Lurexa locale, or `null` if none match.
 */
export function negotiateAcceptLanguage(headerValue?: string | null): SupportedLocale | null {
  if (!headerValue) return null;

  const candidates = headerValue
    .split(",")
    .map((segment) => {
      const [rawTag, ...params] = segment.trim().split(";");
      const tag = rawTag?.trim().toLowerCase() ?? "";
      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split("=");
        if (k === "q" && v) {
          const parsed = Number.parseFloat(v);
          if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
            q = parsed;
          }
        }
      }
      return { tag, q };
    })
    .filter((entry) => entry.tag.length > 0 && entry.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of candidates) {
    if (isSupportedLocale(tag)) return tag;
    const base = tag.split("-")[0];
    if (isSupportedLocale(base)) return base;
  }

  return null;
}

/**
 * Extracts a leading supported locale segment (e.g. `/es/architecture` -> `"es"`).
 */
export function extractLocaleFromPathname(pathname: string): SupportedLocale | null {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const firstSegment = normalized.split("/")[1];
  return isSupportedLocale(firstSegment) ? firstSegment : null;
}

/**
 * Removes a leading supported locale prefix if present (e.g. `/es/search` -> `/search`, `/es` -> `/`).
 */
export function stripLocaleFromPathname(pathname: string): string {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const locale = extractLocaleFromPathname(normalized);
  if (!locale) return normalized;
  const remainder = normalized.slice(locale.length + 1);
  return remainder.length > 0 ? remainder : "/";
}

/**
 * Prefixes an internal pathname with the given locale (e.g. `("es", "/architecture")` -> `"/es/architecture"`).
 */
export function localizePathname(locale: SupportedLocale, pathname: string): string {
  const stripped = stripLocaleFromPathname(pathname);
  return stripped === "/" ? `/${locale}` : `/${locale}${stripped}`;
}

/**
 * Builds `alternates.languages` (`hreflang`) map for SEO metadata & localized sitemaps.
 */
export function buildLocaleAlternates(
  origin: string,
  unlocalizedPath: string = "/",
): Record<string, string> {
  const baseOrigin = origin.replace(/\/+$/, "");
  const cleanPath = stripLocaleFromPathname(unlocalizedPath);
  const suffix = cleanPath === "/" ? "" : cleanPath;
  const languages: Record<string, string> = {};
  for (const code of SUPPORTED_LOCALE_CODES) {
    languages[code] = `${baseOrigin}/${code}${suffix}`;
  }
  languages["x-default"] = `${baseOrigin}/${DEFAULT_LOCALE}${suffix}`;
  return languages;
}

