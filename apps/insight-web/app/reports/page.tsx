import { InsightShell } from "../components/InsightShell";

export default function ReportsPage() {
  return (
    <InsightShell active="Milestone Reports">
      <main className="mx-auto max-w-3xl space-y-5 px-5 py-10 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Exports temporarily disabled</p>
        <h1 className="text-3xl font-bold text-slate-900">Institutional reports</h1>
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-bold">The available report catalogue is not backed by validated report records.</h2>
          <p className="mt-2 text-sm leading-6">The previous export action generated CSV files from demonstration analytics, not from an authorized institutional dataset. Exports have been disabled to prevent those values from being mistaken for real learner outcomes or accreditation evidence. Reports will return when Insight&apos;s metric definitions, data provenance, privacy controls, and export authorization are in place.</p>
        </div>
      </main>
    </InsightShell>
  );
}
