"use client";

import { useEffect } from "react";
import { AppErrorState } from "@lurexa/ui/AppErrorState";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("apps/admin-portal error boundary:", error);
  }, [error]);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
      <AppErrorState product="admin" digest={error.digest} onRetry={reset} homeHref="/dashboard" />
    </main>
  );
}
