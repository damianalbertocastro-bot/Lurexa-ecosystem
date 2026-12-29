"use client";

import React, { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "./LurexaIcons";
import {
  LUREXA_THEME_EVENT,
  persistTheme,
  readStoredTheme,
  type LurexaTheme,
} from "./theme-preference";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<LurexaTheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const initial = readStoredTheme();
    setTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);

    const handleThemeEvent = (event: Event) => {
      const next = (event as CustomEvent<LurexaTheme>).detail;
      if (next === "light" || next === "dark") {
        setTheme(next);
      }
    };
    window.addEventListener(LUREXA_THEME_EVENT, handleThemeEvent);
    return () => window.removeEventListener(LUREXA_THEME_EVENT, handleThemeEvent);
  }, []);

  const toggleTheme = () => {
    const next: LurexaTheme = theme === "light" ? "dark" : "light";
    setTheme(next);
    persistTheme(next);
  };

  if (!mounted) {
    return (
      <div className={`h-9 w-9 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] ${className}`} />
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] shadow-sm transition hover:bg-[var(--lx-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${className}`}
    >
      {theme === "light" ? <MoonIcon size={17} /> : <SunIcon size={17} />}
    </button>
  );
}
