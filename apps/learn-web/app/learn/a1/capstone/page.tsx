"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthService, UserService, SubscriptionService } from "@lurexa/backend";
import type { CapstoneAssessmentResult, IntegratedCapstoneDefinition, SubscriptionTier } from "@lurexa/types";
import { authenticatedFetch } from "../../../../lib/authenticated-fetch";
import { TierUpgradeModal } from "../../../../components/TierUpgradeModal";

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
  const [userTier, setUserTier] = useState<SubscriptionTier>("basic");
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const [defenseText, setDefenseText] = useState("");
  const [portfolioNotes, setPortfolioNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [defenseFeedback, setDefenseFeedback] = useState<{
    score: number;
    passed: boolean;
    fluency: number;
    intelligibility: number;
    feedback: string;
  } | null>(null);


  const handleDefenseSubmit = async () => {
    if (!SubscriptionService.canAccessCapstones(userTier)) {
      setIsUpgradeModalOpen(true);
      return;
    }
    if (!defenseText.trim()) return;
    setSubmitting(true);
    setDefenseFeedback(null);
    try {
      const res = await authenticatedFetch("/api/learning/capstone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oralTranscript: defenseText,
          portfolioNotes,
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
      alert(e instanceof Error ? e.message : "Oral defense submission error.");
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
        const [profile, response] = await Promise.all([
          UserService.getUserProfile(user.uid),
          authenticatedFetch("/api/learning/capstone"),
        ]);
        if (profile?.subscriptionTier) {
          setUserTier(profile.subscriptionTier);
        }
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

  if (loading) return <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-6 py-16 text-[var(--lx-muted)]">Loading your A1 project…</main>;
  if (error || !payload) return <main className="mx-auto max-w-3xl px-6 py-16"><div className="rounded-3xl bg-rose-50 p-6 text-rose-900">{error ?? "Capstone unavailable."}</div></main>;

  const { definition, result } = payload;
  const resultById = new Map(result.requirementResults.map((item) => [item.requirementId, item]));

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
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
          <article key={section.id} className="rounded-3xl bg-[var(--lx-surface)] p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700">Part {index + 1}</p>
            <h2 className="mt-2 text-xl font-bold text-slate-950">{section.title}</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{section.mission}</p>
            <Link href={`/learn/english-a1-foundations/${section.lessonId}`} className="mt-5 inline-flex rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
              Open this project part
            </Link>
          </article>
        ))}
      </section>

      {/* Interactive Oral Defense & Portfolio Evaluation */}
      <section className="mt-10 rounded-[2rem] border border-[var(--lx-border)] bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200 uppercase tracking-wider">
            Oral Defense &amp; Portfolio Submission
          </span>
          <h2 className="mt-2 text-2xl font-black text-slate-950">
            Submit Your Oral Defense: &quot;My Life, My English&quot;
          </h2>
          <p className="mt-1 text-sm text-[var(--lx-muted)]">
            Deliver your 3-part oral presentation: introduce yourself, state your daily routine, and demonstrate an active clarification phrase in English.
          </p>
        </div>

        {!SubscriptionService.canAccessCapstones(userTier) && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  🔒 Ultra Tier Required
                </span>
                <h4 className="mt-1 text-sm font-bold text-slate-900">
                  Capstone Oral Defense &amp; Exit Certification
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">
                  You are currently on the {String(userTier).toUpperCase()} plan. B1/B2 Capstone oral defense, portfolio verification, and exit evaluations require an active Ultra subscription.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsUpgradeModalOpen(true)}
                className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm hover:opacity-90 transition"
              >
                Upgrade to Ultra →
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Spoken Defense Statement / Transcript
            </label>
            <textarea
              rows={3}
              value={defenseText}
              onChange={(e) => setDefenseText(e.target.value)}
              placeholder="Hello! My name is Kelvin. I live in Santo Domingo and work every day. I study English in the morning. Could you please repeat that question? Thank you!"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Portfolio Reflection Notes (Optional)
            </label>
            <input
              type="text"
              value={portfolioNotes}
              onChange={(e) => setPortfolioNotes(e.target.value)}
              placeholder="I practiced my coda /s/ and feel much more confident introducing myself."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            {SubscriptionService.canAccessCapstones(userTier) ? (
              <button
                type="button"
                disabled={submitting || !defenseText.trim()}
                onClick={handleDefenseSubmit}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50 transition"
              >
                {submitting ? "Evaluating Oral Defense…" : "Submit Defense to Mind →"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsUpgradeModalOpen(true)}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition"
              >
                🔒 Upgrade to Ultra to Submit Defense
              </button>
            )}
          </div>

          {defenseFeedback && (
            <div className={`p-5 rounded-2xl border text-sm font-medium ${
              defenseFeedback.passed ? "bg-emerald-50 border-emerald-200 text-emerald-950" : "bg-amber-50 border-amber-200 text-amber-950"
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold">Score: {defenseFeedback.score}% ({defenseFeedback.passed ? "Passed" : "Needs Revision"})</span>
                <span className="text-xs">Intelligibility: {defenseFeedback.intelligibility}% · Fluency: {defenseFeedback.fluency}%</span>
              </div>
              <p>{defenseFeedback.feedback}</p>
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--lx-muted)]">Evidence profile</p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">What your A1 evidence currently shows</h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-[var(--lx-muted)]">A requirement needs independent evidence. Supported retries still matter, but they are kept separate so Lurexa does not mistake assisted completion for independent performance.</p>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {definition.evidenceRequirements.map((requirement) => {
            const evidence = resultById.get(requirement.id);
            const satisfied = evidence?.satisfied ?? false;
            return (
              <article key={requirement.id} className="rounded-3xl bg-[var(--lx-surface)] p-5 shadow-sm ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-slate-950">{requirement.title}</p>
                    <p className="mt-1 text-xs text-[var(--lx-muted)]">{requirement.criticalForExit ? "Critical A1 exit evidence" : "Supporting A1 exit evidence"}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${satisfied ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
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
        <section className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">Next targets</p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">You do not need to repeat all of A1.</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">Lurexa can target the competencies that still need independent evidence or revalidation.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {result.targetedCompetencyIds.map((id) => <span key={id} className="rounded-full bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lx-muted)] ring-1 ring-amber-200">{id}</span>)}
          </div>
        </section>
      ) : null}

      <p className="mt-8 text-sm leading-6 text-[var(--lx-muted)]">{result.rationale}</p>

      <TierUpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        featureName="A1 Capstone Oral Defense"
        requiredTier="ultra"
        currentTier={userTier}
      />
    </main>
  );
}

