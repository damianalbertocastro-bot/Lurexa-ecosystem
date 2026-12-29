export type LurexaTheme = "light" | "dark";

export const LUREXA_THEME_STORAGE_KEY = "lurexa-theme";
export const LUREXA_THEME_COOKIE_NAME = "lurexa_theme";
export const LUREXA_THEME_EVENT = "lurexa-theme-change";

function readCookieTheme(): LurexaTheme | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)lurexa_theme=(light|dark)(?:;|$)/);
  return match ? (match[1] as LurexaTheme) : null;
}

export function readStoredTheme(): LurexaTheme {
  if (typeof window === "undefined") return "light";
  const fromCookie = readCookieTheme();
  if (fromCookie) return fromCookie;
  try {
    const saved = window.localStorage.getItem(LUREXA_THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return "light";
}

export function persistTheme(theme: LurexaTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
  try {
    window.localStorage.setItem(LUREXA_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  const host = window.location.hostname;
  const isLurexaDomain = host === "lurexa.org" || host.endsWith(".lurexa.org");
  const domainAttr = isLurexaDomain ? "; Domain=.lurexa.org; Secure" : "";
  document.cookie = `${LUREXA_THEME_COOKIE_NAME}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}`;
  window.dispatchEvent(new CustomEvent<LurexaTheme>(LUREXA_THEME_EVENT, { detail: theme }));
}

export const LUREXA_THEME_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)lurexa_theme=(light|dark)(?:;|$)/);var s=null;try{s=localStorage.getItem("lurexa-theme");}catch(e){}var t=m?m[1]:(s==="dark"||s==="light"?s:"light");document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","light");}})();`;
