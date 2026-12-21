"use client";

import { useEffect } from "react";
import { AppErrorState } from "@lurexa/ui/AppErrorState";

export default function DocsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("apps/docs error boundary:", error);
  }, [error]);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
      <AppErrorState digest={error.digest} onRetry={reset} homeHref="/" />
    </main>
  );
}
