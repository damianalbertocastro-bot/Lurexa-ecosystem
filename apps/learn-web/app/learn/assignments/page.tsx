export default function LearnerAssignmentsPage() {
  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-12 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-3xl space-y-5">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Assignment records unavailable</p>
        <h1 className="text-3xl font-bold">My assignments</h1>
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-bold">There are no verified assignment records to display.</h2>
          <p className="mt-2 text-sm leading-6">The previous screen displayed process-local demonstration assignments and submissions. Those records were not durable and are not evidence of work assigned to you. This page will display assignments only after Learn connects it to authenticated class membership and persistent assignment records.</p>
        </div>
      </div>
    </main>
  );
}
