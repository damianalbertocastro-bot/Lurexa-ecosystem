"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AuthService } from "@lurexa/backend";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

type Assignment = {
  id: string; title: string; instructions: string; dueDate: string; status: string;
  submission?: { status: string; submittedAt: string; teacherGrade?: { score: number; maxScore: number; feedback: string } };
};

async function loadAssignments(): Promise<Array<{ assignment: Assignment; submission?: Assignment["submission"] }>> {
  const response = await authenticatedFetch("/api/learn/classroom?view=student-assignments");
  const body = await response.json() as { data?: Array<{ assignment: Assignment; submission?: Assignment["submission"] }>; error?: string };
  if (!response.ok) throw new Error(body.error ?? "Unable to load assignments.");
  return body.data ?? [];
}

export default function LearnerAssignmentsPage() {
  const [items, setItems] = useState<Array<{ assignment: Assignment; submission?: Assignment["submission"] }>>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => setItems(await loadAssignments()), []);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) return;
      try { await refresh(); }
      catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load assignments."); }
    });
    return unsubscribe;
  }, [refresh]);

  const submit = async (assignmentId: string) => {
    const textResponse = responses[assignmentId]?.trim();
    if (!textResponse) return;
    setBusyId(assignmentId); setError(null); setNotice(null);
    try {
      const response = await authenticatedFetch("/api/learn/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit_assignment", assignmentId, payload: { textResponse } }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Unable to submit assignment.");
      await refresh();
      setNotice("Your work was submitted to Learn.");
      setResponses((current) => ({ ...current, [assignmentId]: "" }));
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to submit assignment."); }
    finally { setBusyId(null); }
  };

  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-10 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-4xl space-y-7">
        <header><p className="text-xs font-bold uppercase tracking-widest text-[var(--lx-primary)]">Learn · Learner workspace</p><h1 className="mt-2 text-3xl font-bold">My assignments</h1><p className="mt-2 text-sm text-[var(--lx-muted)]">These tasks belong to your enrolled Learn instructional classes.</p></header>
        {error ? <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
        {items.map(({ assignment, submission }) => (
          <article key={assignment.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{assignment.title}</h2><p className="mt-1 text-xs text-[var(--lx-muted)]">Due {new Date(assignment.dueDate).toLocaleString()}</p></div><span className="rounded-full border px-3 py-1 text-xs font-semibold">{submission?.status ?? "Not submitted"}</span></div>
            <p className="whitespace-pre-wrap text-sm leading-6">{assignment.instructions}</p>
            {submission?.teacherGrade ? <div className="rounded-xl bg-[var(--lx-canvas)] p-4"><p className="font-bold">Teacher grade: {submission.teacherGrade.score} / {submission.teacherGrade.maxScore}</p><p className="mt-1 text-sm">{submission.teacherGrade.feedback}</p></div> : null}
            {submission?.status === "graded" ? null : <div className="space-y-2"><label className="block text-sm font-semibold">Your response<textarea rows={4} value={responses[assignment.id] ?? ""} onChange={(event) => setResponses((current) => ({ ...current, [assignment.id]: event.target.value }))} className="mt-1 block w-full rounded-lg border p-3 bg-transparent" placeholder="Write your response…" /></label><button disabled={busyId === assignment.id || !responses[assignment.id]?.trim()} onClick={() => void submit(assignment.id)} className="rounded-lg bg-[var(--lx-primary)] px-4 py-2 text-white disabled:opacity-50">{busyId === assignment.id ? "Submitting…" : submission ? "Update submission" : "Submit work"}</button></div>}
          </article>
        ))}
        {items.length === 0 ? <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-sm text-[var(--lx-muted)]">No published assignments are currently available for your Learn classes.</div> : null}
      </div>
    </main>
  );
}
