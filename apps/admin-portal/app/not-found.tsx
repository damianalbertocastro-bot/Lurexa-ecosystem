import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[70dvh] items-center justify-center bg-[var(--lx-canvas)] px-6 py-16 text-[var(--lx-ink)]"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-center shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[var(--lx-primary)]">
          404 · Lurexa Admin
        </p>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-[var(--lx-ink)]">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
          The page you requested could not be found or may have moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            Return to Lurexa Admin
          </Link>
        </div>
      </div>
    </main>
  );
}
