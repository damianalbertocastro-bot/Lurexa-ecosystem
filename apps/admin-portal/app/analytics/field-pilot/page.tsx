import Link from "next/link";

export default function DominicanFieldPilotAnalyticsPage() {
  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] p-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/" className="text-sm underline">Back to Admin</Link>
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Telemetry unavailable</p>
        <h1 className="text-3xl font-bold">Dominican field pilot</h1>
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-bold">No verified live field telemetry is currently available.</h2>
          <p className="mt-2 text-sm leading-6">The previous screen used demonstration values for learner counts, regional patterns, network conditions, caching, and offline synchronization. These values have been withdrawn. This page will show metrics only after they are collected from instrumented devices, validated, and reported through an authorized analytics service.</p>
        </div>
      </div>
    </main>
  );
}
