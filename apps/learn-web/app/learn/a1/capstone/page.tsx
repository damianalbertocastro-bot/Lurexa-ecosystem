"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthService } from "@lurexa/backend";
import type { CapstoneAssessmentResult, IntegratedCapstoneDefinition } from "@lurexa/types";
import { VoiceRecorder } from "@lurexa/ui/VoiceRecorder";
import { Button } from "@lurexa/ui/button";
import { authenticatedFetch } from "../../../../lib/authenticated-fetch";

type Payload = {
  definition: IntegratedCapstoneDefinition;
  result: CapstoneAssessmentResult;
};

function decisionLabel(decision: CapstoneAssessmentResult["decision"]): string {
  switch (decision) {
    case "READY": return "Ready for A2 progression";
    case "READY_WITH_TARGETS": return "Ready with continued A1 targets";
    case "TARGETED_REVALIDATION": return "Targeted revalidation needed";
    case "MORE_EVIDENCE_NEEDED": return "More evidence needed";
    case "NOT_YET_READY": return "Not yet ready for an A1 exit decision";
  }
}

function readError(value: unknown): string {
  if (typeof value === "object" && value !== null && "error" in value && typeof (value as { error?: unknown }).error === "string") {
    return (value as { error: string }).error;
  }
  return "Unable to load your A1 capstone.";
}

export default function A1CapstonePage() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [defenseText, setDefenseText] = useState("");
  const [portfolioNotes, setPortfolioNotes] = useState("");
  const [recordedAudioMeta, setRecordedAudioMeta] = useState<{ durationMs: number; size: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [defenseFeedback, setDefenseFeedback] = useState<{
    score: number;
    passed: boolean;
    fluency: number;
    intelligibility: number;
    feedback: string;
    reviewStatus?: string;
    authorityRequired?: string;
    evaluatorMethod?: string;
  } | null>(null);

  const handleDefenseSubmit = async () => {
    if (!defenseText.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    setDefenseFeedback(null);
    try {
      const notesWithAudio = recordedAudioMeta
        ? `${portfolioNotes.trim() ? `${portfolioNotes.trim()}\n` : ""}[Audio defense recorded: ${(recordedAudioMeta.durationMs / 1000).toFixed(1)}s]`
        : portfolioNotes;
      const res = await authenticatedFetch("/api/learning/capstone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oralTranscript: defenseText,
          portfolioNotes: notesWithAudio,
        }),
      });
      const data = (await res.json()) as {
        evaluation?: {
          score: number;
          passed: boolean;
          fluency: number;
          intelligibility: number;
          feedback: string;
        };
        capstoneResult?: CapstoneAssessmentResult;
        error?: string;
      };
      if (!res.ok || !data.evaluation) {
        throw new Error(data.error || "Failed to submit oral defense.");
      }
      setDefenseFeedback(data.evaluation);
      if (data.capstoneResult && payload) {
        setPayload({
          definition: payload.definition,
          result: data.capstoneResult,
        });
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Oral defense submission error.");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setError("Sign in to view your A1 capstone.");
        setLoading(false);
        return;
      }
      try {
        const response = await authenticatedFetch("/api/learning/capstone");
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(readError(body));
        setPayload(body as Payload);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load your A1 capstone.");
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  if (loading) return <div className="mx-auto max-w-5xl px-6 py-16 text-[var(--lx-muted)]">Loading your A1 project…</div>;
  if (error || !payload) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-100">
          {error ?? "Capstone unavailable."}
        </div>
      </div>
    );
  }

  const { definition, result } = payload;
  const resultById = new Map(result.requirementResults.map((item) => [item.requirementId, item]));

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="rounded-[2rem] bg-slate-950 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">A1 integrated capstone</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">{definition.title}</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300">This project checks what you can do across A1. It combines evidence from listening, speaking, reading, writing, interaction, mediation, pronunciation and transfer. Finishing lessons alone does not decide your level.</p>
        <div className="mt-7 inline-flex rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold text-white ring-1 ring-white/15">
          Current decision: {decisionLabel(result.decision)}
        </div>
      </div>

      <section className="mt-8 grid gap-4 lg:grid-cols-3">
        {definition.sections.map((section, index) => (
          <article key={section.id} className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">Part {index + 1}</p>
            <h2 className="mt-2 text-xl font-bold text-[var(--lx-ink)]">{section.title}</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{section.mission}</p>
            <Link href={`/learn/english-a1-foundations/${section.lessonId}`} className="mt-5 inline-flex rounded-xl bg-[var(--lx-ink)] px-4 py-2.5 text-sm font-bold text-[var(--lx-canvas)] hover:opacity-90">
              Open this project part
            </Link>
          </article>
        ))}
      </section>

      {/* Interactive Oral Defense & Portfolio Evaluation — open to all A1 learners */}
      <section className="mt-10 rounded-[2rem] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-200">
            A1 Oral Defense &amp; Portfolio Submission
          </span>
          <h2 className="mt-2 text-2xl font-black text-[var(--lx-ink)]">
            Submit Your A1 Oral Defense: &quot;My Life, My English&quot;
          </h2>
          <p className="mt-1 text-sm text-[var(--lx-muted)]">
            Record your 3-part spoken presentation introducing yourself, your daily routine, and a clarification phrase — then confirm your transcript below for evaluation.
          </p>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-primary)]">
              Step 1: Record Your Spoken Defense
            </p>
            <VoiceRecorder
              promptText="Introduce yourself, describe your daily routine, and ask a polite clarification question in English."
              onRecordingComplete={(blob, durationMs) => {
                setRecordedAudioMeta({ durationMs, size: blob.size });
              }}
            />
            {recordedAudioMeta ? (
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                ✓ Audio recorded ({(recordedAudioMeta.durationMs / 1000).toFixed(1)}s · {Math.max(1, Math.round(recordedAudioMeta.size / 1024))} KB) — enter or confirm your transcript below to submit.
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="a1-defense-transcript" className="block text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-1">
              Step 2: Spoken Defense Transcript
            </label>
            <textarea
              id="a1-defense-transcript"
              rows={3}
              value={defenseText}
              onChange={(e) => setDefenseText(e.target.value)}
              placeholder="Hello! My name is Kelvin. I live in Santo Domingo and work every day. I study English in the morning. Could you please repeat that question? Thank you!"
              className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-sm font-medium text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] focus:border-[var(--lx-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="a1-portfolio-notes" className="block text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-1">
              Portfolio Reflection Notes (Optional)
            </label>
            <input
              id="a1-portfolio-notes"
              type="text"
              value={portfolioNotes}
              onChange={(e) => setPortfolioNotes(e.target.value)}
              placeholder="I practiced my coda /s/ and feel much more confident introducing myself."
              className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] focus:border-[var(--lx-primary)] focus:outline-none"
            />
          </div>

          {submitError ? (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-100">
              {submitError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={submitting || !defenseText.trim()}
              onClick={() => void handleDefenseSubmit()}
            >
              {submitting ? "Evaluating Oral Defense…" : "Submit A1 Oral Defense →"}
            </Button>
          </div>

          {defenseFeedback && (
            <div
              role="status"
              className={`p-5 rounded-2xl border text-sm font-medium space-y-2 ${
                defenseFeedback.passed
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "bg-amber-50 border-amber-200 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">Provisional Rubric Score: {defenseFeedback.score}% ({defenseFeedback.passed ? "Meets Rubric" : "Needs Revision"})</span>
                <span className="text-xs">Intelligibility: {defenseFeedback.intelligibility}% · Fluency: {defenseFeedback.fluency}%</span>
              </div>
              <p>{defenseFeedback.feedback}</p>
              <p className="text-xs opacity-80">
                Provisional Mind rubric feedback — queued for human teacher validation before official A1 exit certification.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--lx-muted)]">Evidence profile</p>
            <h2 className="mt-1 text-2xl font-black text-[var(--lx-ink)]">What your A1 evidence currently shows</h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-[var(--lx-muted)]">A requirement needs independent evidence. Supported retries still matter, but they are kept separate so Lurexa does not mistake assisted completion for independent performance.</p>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {definition.evidenceRequirements.map((requirement) => {
            const evidence = resultById.get(requirement.id);
            const satisfied = evidence?.satisfied ?? false;
            return (
              <article key={requirement.id} className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-[var(--lx-ink)]">{requirement.title}</p>
                    <p className="mt-1 text-xs text-[var(--lx-muted)]">{requirement.criticalForExit ? "Critical A1 exit evidence" : "Supporting A1 exit evidence"}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap shrink-0 ${satisfied ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200" : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200"}`}>
                    {satisfied ? "Evidence present" : "Needs evidence"}
                  </span>
                </div>
                <div className="mt-4 flex gap-4 text-sm text-[var(--lx-muted)]">
                  <span>Independent: <strong className="text-[var(--lx-ink)]">{evidence?.independentEvidenceCount ?? 0}</strong></span>
                  <span>Supported: <strong className="text-[var(--lx-ink)]">{evidence?.supportedEvidenceCount ?? 0}</strong></span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {result.targetedCompetencyIds.length ? (
        <section className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-800/60 dark:bg-amber-950/40">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800 dark:text-amber-300">Next targets</p>
          <h2 className="mt-2 text-xl font-bold text-[var(--lx-ink)]">You do not need to repeat all of A1.</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">Lurexa can target the competencies that still need independent evidence or revalidation.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {result.targetedCompetencyIds.map((id) => <span key={id} className="rounded-full border border-amber-200 bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-muted)] dark:border-amber-700/60">{id}</span>)}
          </div>
        </section>
      ) : null}

      <p className="mt-8 text-sm leading-6 text-[var(--lx-muted)]">{result.rationale}</p>
    </div>
  );
}

