export default function TeacherAssignmentsPage() {
  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-12 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-3xl space-y-5">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Prototype workflow disabled</p>
        <h1 className="text-3xl font-bold">Class assignments</h1>
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-bold">Assignment creation is temporarily unavailable.</h2>
          <p className="mt-2 text-sm leading-6">The previous workflow used in-memory demonstration records and fixed sample class identifiers. It did not provide durable assignment storage. Creating or publishing an assignment here could mislead teachers into believing that real learners received it. This workflow will return after Learn's authenticated, class-scoped assignment service is implemented.</p>
        </div>
      </div>
    </main>
  );
}
