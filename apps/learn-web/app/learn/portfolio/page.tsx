"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type {
  CanDoMilestone,
  ChallengeCheckpointResult,
  ChallengeCheckpointSpec,
} from "@lurexa/types";
import { L1_CONTRASTIVE_PROFILES } from "@lurexa/backend";
import { Button } from "@lurexa/ui/button";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import { FutureEducatorBridgeCard } from "../../dashboard/components/FutureEducatorBridgeCard";

const CEFR_ORDER: Readonly<Record<string, number>> = {
  PRE_A1: 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

function cefrRank(level: string | null | undefined): number {
  if (!level) return -1;
  return CEFR_ORDER[level.trim().toUpperCase()] ?? -1;
}

function resolveHighestVerifiedMilestoneCefr(milestones: CanDoMilestone[]): string | null {
  let highest: string | null = null;
  let highestRank = -1;
  for (const milestone of milestones) {
    if (milestone.status !== "MASTERED" && milestone.status !== "DEMONSTRATED") continue;
    const rank = cefrRank(milestone.cefrLevel);
    if (rank > highestRank) {
      highestRank = rank;
      highest = milestone.cefrLevel;
    }
  }
  return highest;
}

interface PortfolioLearnerContextPayload {
  context?: {
    proficiency?: {
      cefr?: string | null;
    } | null;
  } | null;
  summary?: {
    activeTier?: string | null;
    proficiencyEstimate?: {
      cefr?: string | null;
    } | null;
  } | null;
}

export default function CefrPortfolioPage() {
  const [milestones, setMilestones] = useState<CanDoMilestone[]>([]);
  const [checkpoints, setCheckpoints] = useState<ChallengeCheckpointSpec[]>([]);
  const [learnerCefr, setLearnerCefr] = useState<string | null>(null);
  const [isUltraOrGuided, setIsUltraOrGuided] = useState(false);
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkpointResult, setCheckpointResult] = useState<ChallengeCheckpointResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCefrFilter, setSelectedCefrFilter] = useState<"ALL" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2">("ALL");

  // Regional Spanish L1 Phonetics Trainer
  const [selectedL1Code, setSelectedL1Code] = useState<string>("es-DO");
  const [playingPairKey, setPlayingPairKey] = useState<string | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadPortfolio() {
      setLoading(true);
      setError(null);
      try {
        const [canDoRes, chkRes, contextRes] = await Promise.all([
          authenticatedFetch("/api/learning/can-do"),
          authenticatedFetch("/api/learning/challenge-checkpoint"),
          authenticatedFetch("/api/learner-context?domain=proficiency&includeSummary=1").catch(() => null),
        ]);
        if (canDoRes.ok) {
          const data = (await canDoRes.json()) as { milestones?: CanDoMilestone[] };
          if (mounted) setMilestones(data.milestones ?? []);
        }
        if (chkRes.ok) {
          const data = (await chkRes.json()) as { checkpoints?: ChallengeCheckpointSpec[] };
          if (mounted) setCheckpoints(data.checkpoints ?? []);
        }
        if (contextRes?.ok) {
          const ctxData = (await contextRes.json()) as PortfolioLearnerContextPayload;
          if (mounted) {
            const resolved =
              ctxData.context?.proficiency?.cefr
              ?? ctxData.summary?.proficiencyEstimate?.cefr
              ?? null;
            setLearnerCefr(resolved);
            const tier = ctxData.summary?.activeTier;
            setIsUltraOrGuided(
              Boolean(typeof tier === "string" && /^(ultra|guided)/i.test(tier.trim())),
            );
          }
        }
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Sign in to view your live CEFR Can-Do Portfolio.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadPortfolio();
    return () => {
      mounted = false;
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const resolvedCefrLevel = useMemo(() => {
    const milestoneCefr = resolveHighestVerifiedMilestoneCefr(milestones);
    if (!learnerCefr) return milestoneCefr;
    if (!milestoneCefr) return learnerCefr;
    return cefrRank(milestoneCefr) > cefrRank(learnerCefr) ? milestoneCefr : learnerCefr;
  }, [learnerCefr, milestones]);

  const visibleMilestones =
    selectedCefrFilter === "ALL"
      ? milestones
      : milestones.filter((m) => m.cefrLevel === selectedCefrFilter);
  const visibleCheckpoints =
    selectedCefrFilter === "ALL"
      ? checkpoints
      : checkpoints.filter((c) => c.cefrLevel === selectedCefrFilter);

  const activeCheckpoint = checkpoints.find((c) => c.id === activeCheckpointId) ?? null;
  const activeProfile =
    L1_CONTRASTIVE_PROFILES.find((p) => p.l1Code === selectedL1Code) ?? L1_CONTRASTIVE_PROFILES[0]!;

  async function submitChallenge() {
    if (!activeCheckpoint || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/learning/challenge-checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkpointId: activeCheckpoint.id,
          answers,
        }),
      });
      const data = (await response.json()) as { result?: ChallengeCheckpointResult; error?: string };
      if (!response.ok || !data.result) {
        throw new Error(data.error ?? "Unable to evaluate challenge checkpoint.");
      }
      setCheckpointResult(data.result);
      const refreshedCanDo = await authenticatedFetch("/api/learning/can-do");
      if (refreshedCanDo.ok) {
        const refreshed = (await refreshedCanDo.json()) as { milestones?: CanDoMilestone[] };
        setMilestones(refreshed.milestones ?? []);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to submit challenge.");
    } finally {
      setSubmitting(false);
    }
  }

  async function playMinimalPair(pairKey: string, text: string) {
    if (playingPairKey) return;
    setPlayingPairKey(pairKey);
    try {
      const response = await authenticatedFetch("/api/learning/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, locale: "en-US", cefrLevel: "A2" }),
      });
      if (!response.ok) throw new Error("Audio unavailable");
      const blob = await response.blob();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audio.onended = () => setPlayingPairKey(null);
      audio.onerror = () => setPlayingPairKey(null);
      await audio.play();
    } catch {
      setPlayingPairKey(null);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 sm:px-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
              CEFR Companion Volume Portfolio · Core Evidence-Backed
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
              Can-Do Milestones, Challenge Test-Out &amp; L1 Phonetics
            </h1>
            <p className="mt-1 text-sm text-[var(--lx-muted)]">
              Track verified Reception, Production, Interaction, Mediation (MED), Online Interaction (ONLINE), and Pluricultural (PLURI) progress across A1–C2.
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="secondary">← Back to Dashboard</Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "A1", "A2", "B1", "B2", "C1", "C2"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSelectedCefrFilter(level)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors border ${
                selectedCefrFilter === level
                  ? "bg-[var(--lx-primary)] text-white border-[var(--lx-primary)]"
                  : "bg-[var(--lx-surface)] text-[var(--lx-ink)] border-[var(--lx-border)] hover:border-[var(--lx-primary)]"
              }`}
            >
              {level === "ALL" ? "All CEFR Levels (A1–C2)" : `CEFR ${level}`}
            </button>
          ))}
        </div>

        {error ? (
          <div className="rounded-2xl border border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] p-4 text-sm text-[var(--lx-destructive)]">
            {error}
          </div>
        ) : null}

        {/* Section 1: Live CEFR Can-Do Milestones */}
        <section className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Verified CEFR Can-Do Portfolio (A1–C2)</h2>
            <span className="text-xs font-semibold text-[var(--lx-muted)]">
              Updated automatically from Core learning evidence
            </span>
          </div>
          {loading ? (
            <p className="text-sm text-[var(--lx-muted)]">Loading Can-Do portfolio…</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {visibleMilestones.map((m) => (
                <div key={m.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-2.5 py-0.5 text-[11px] font-black text-[var(--lx-primary)]">
                      {m.cefrLevel} · {m.category.replace("_", " ").toUpperCase()}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m.status === "MASTERED" || m.status === "DEMONSTRATED"
                          ? "bg-emerald-100 text-emerald-800"
                          : m.status === "IN_PROGRESS"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="text-xs font-semibold leading-relaxed text-[var(--lx-ink)]">{m.statement}</p>
                  <p className="text-[11px] text-[var(--lx-muted)]">{m.evidenceCount} evidence record(s)</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* B1+ Future Educator Path Bridge (renders null for A1/A2/unknown) */}
        <FutureEducatorBridgeCard
          cefrLevel={resolvedCefrLevel}
          isUltraOrGuided={isUltraOrGuided}
        />

        {/* Section 2: Soft-Guided Challenge Checkpoints (Test Out) */}
        <section className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold">Soft-Guided Challenge Checkpoints (Test Out A1–C2)</h2>
            <p className="text-xs text-[var(--lx-muted)] mt-1">
              Already comfortable with a CEFR band? Pass a 5-item challenge to mark competencies DEMONSTRATED and jump straight to the next level.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {visibleCheckpoints.map((chk) => (
              <div key={chk.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="rounded-full bg-[var(--lx-primary)]/10 text-[var(--lx-primary)] px-2.5 py-0.5 text-[11px] font-black">
                    CEFR {chk.cefrLevel} Challenge · Pass {chk.passingPercent}%
                  </span>
                  <h3 className="text-sm font-bold text-[var(--lx-ink)]">{chk.title}</h3>
                  <p className="text-xs text-[var(--lx-muted)]">{chk.description}</p>
                </div>
                <Button
                  type="button"
                  variant={activeCheckpointId === chk.id ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setActiveCheckpointId(chk.id);
                    setAnswers({});
                    setCheckpointResult(null);
                  }}
                >
                  {activeCheckpointId === chk.id ? "Challenge Active Below" : "Take Challenge"}
                </Button>
              </div>
            ))}
          </div>

          {activeCheckpoint ? (
            <div className="mt-4 rounded-2xl border border-[var(--lx-primary)]/30 bg-[var(--lx-canvas)] p-5 space-y-4">
              <h3 className="text-base font-bold">{activeCheckpoint.title}</h3>
              {activeCheckpoint.questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[var(--lx-ink)]">
                    {idx + 1}. {q.prompt}
                  </p>
                  <div className="grid gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                          answers[q.id] === opt
                            ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/10 font-bold text-[var(--lx-ink)]"
                            : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  disabled={submitting || Object.keys(answers).length < activeCheckpoint.questions.length}
                  onClick={() => void submitChallenge()}
                >
                  {submitting ? "Evaluating…" : "Submit Challenge Checkpoint"}
                </Button>
              </div>

              {checkpointResult ? (
                <div
                  className={`rounded-2xl border p-4 space-y-2 text-sm ${
                    checkpointResult.passed
                      ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                      : "border-amber-300 bg-amber-50 text-amber-950"
                  }`}
                >
                  <p className="font-bold">
                    {checkpointResult.passed ? "✓ Challenge Passed!" : "Keep Building"} — {checkpointResult.scorePercent}%
                  </p>
                  <p className="text-xs">{checkpointResult.summary}</p>
                  <Link href={`/learn/${encodeURIComponent(checkpointResult.recommendedNextCourseId)}/${encodeURIComponent(checkpointResult.recommendedNextLessonId)}`}>
                    <Button variant="primary" size="sm">
                      Continue to Recommended Lesson →
                    </Button>
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Section 3: Regional Spanish Multi-L1 Minimal-Pair Trainer */}
        <section className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Regional Spanish Multi-L1 Phonetics Trainer</h2>
              <p className="text-xs text-[var(--lx-muted)] mt-1">
                Intelligibility-first minimal-pair drills calibrated for Dominican (es-DO), Puerto Rican (es-PR), Mexican (es-MX), and Colombian (es-CO) Spanish speakers.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {L1_CONTRASTIVE_PROFILES.map((profile) => (
                <button
                  key={profile.l1Code}
                  type="button"
                  onClick={() => setSelectedL1Code(profile.l1Code)}
                  className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
                    selectedL1Code === profile.l1Code
                      ? "bg-[var(--lx-primary)] text-white border-[var(--lx-primary)]"
                      : "bg-[var(--lx-canvas)] text-[var(--lx-ink)] border-[var(--lx-border)]"
                  }`}
                >
                  {profile.l1Name} ({profile.l1Code})
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {activeProfile.remediationStrategies.map((strat) => (
              <div key={strat.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">{strat.technique}</p>
                  <p className="text-xs text-[var(--lx-muted)] mt-1">{strat.articulatoryInstructions}</p>
                </div>
                <div className="space-y-2">
                  {strat.minimalPairDrills.map((drill, idx) => {
                    const key = `${strat.id}-${idx}`;
                    return (
                      <div key={key} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[var(--lx-ink)]">
                            {drill.wordA} <span className="font-mono text-xs text-[var(--lx-muted)]">{drill.ipaA}</span>
                            {"  ↔  "}
                            {drill.wordB} <span className="font-mono text-xs text-[var(--lx-muted)]">{drill.ipaB}</span>
                          </p>
                          <p className="text-[11px] text-[var(--lx-muted)]">{drill.contrastFeature}</p>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={playingPairKey !== null}
                          onClick={() => void playMinimalPair(key, `${drill.wordA}. ${drill.wordB}.`)}
                        >
                          {playingPairKey === key ? "🔊 Playing…" : "🔊 Hear Contrast"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
