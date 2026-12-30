import Link from "next/link";

export default function AdminPhoneticsAnalyticsPage() {
  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] p-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/" className="text-sm underline">Back to Admin</Link>
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Reporting temporarily unavailable</p>
        <h1 className="text-3xl font-bold">Phonological and speaking analytics</h1>
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-bold">This report is not connected to verified institutional data.</h2>
          <p className="mt-2 text-sm leading-6">The previous screen displayed demonstration metrics. Those values have been withdrawn and must not be used for learner evaluation, institutional decisions, accreditation, or reporting. Learning analytics will be available through Insight when the underlying evidence and metric definitions have been validated.</p>
        </div>
      </div>
    </main>
  );
}
