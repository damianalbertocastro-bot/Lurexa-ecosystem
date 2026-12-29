"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { TeachAssessmentRequest, TeachCefrLevel } from "@lurexa/types";
import { TeachPrivate } from "../../components/TeachPrivate";
import { TeachShell } from "../../components/TeachShell";
import { useTeachAuth } from "../../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";

interface CompetencyDraft {
  id: string;
  name: string;
  level: number;
}

function titleFromId(id: string): string {
  return id
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(" ");
}

export default function AssessmentReviewPage() {
  const { user, canAssessEducators, loading: authLoading } = useTeachAuth();
  const [items, setItems] = useState<TeachAssessmentRequest[]>([]);
  const [selected, setSelected] = useState<TeachAssessmentRequest | null>(null);
  const [cefr, setCefr] = useState<TeachCefrLevel | "">("");
  const [competencies, setCompetencies] = useState<CompetencyDraft[]>([
    { id: "speaking-instruction", name: "Speaking Instruction", level: 3 },
  ]);
  const [summary, setSummary] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [commercialGateNote, setCommercialGateNote] = useState("");

  const load = useCallback(async () => {
    if (!user || !canAssessEducators) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/assessment", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        assessments?: TeachAssessmentRequest[];
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "Assessment queue could not be loaded.");
      setItems(payload.assessments ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assessment queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [user, canAssessEducators]);

  useEffect(() => {
    if (!authLoading) {
      void load();
    }
  }, [authLoading, load]);

  const selectAssessment = (item: TeachAssessmentRequest) => {
    setSelected(item);
    setCefr("");
    setSummary("");
    setRejectionReason("");
    setError("");
    setCommercialGateNote("");
    if (item.requestedCompetencyIds.length > 0) {
      setCompetencies(
        item.requestedCompetencyIds.map((id) => ({
          id,
          name: titleFromId(id),
          level: 3,
        })),
      );
    } else {
      setCompetencies([{ id: "speaking-instruction", name: "Speaking Instruction", level: 3 }]);
    }
  };

  const updateCompetency = (index: number, patch: Partial<CompetencyDraft>) => {
    setCompetencies((current) =>
      current.map((entry, idx) => (idx === index ? { ...entry, ...patch } : entry)),
    );
  };

  const addCompetency = () => {
    setCompetencies((current) => [...current, { id: "", name: "", level: 3 }]);
  };

  const removeCompetency = (index: number) => {
    setCompetencies((current) => current.filter((_, idx) => idx !== index));
  };

  const complete = async () => {
    if (!user || !selected || !canAssessEducators) return;
    setError("");
    setMessage("");
    setCommercialGateNote("");
    setWorking(true);
    try {
      const token = await user.getIdToken();
      const cleanedCompetencies = selected.domains.includes("teaching-competency")
        ? competencies
            .map((entry) => ({
              id: entry.id.trim(),
              name: entry.name.trim() || titleFromId(entry.id.trim()),
              level: Math.max(0, Math.min(5, Number(entry.level) || 0)),
            }))
            .filter((entry) => entry.id.length > 0)
        : [];
      const response = await fetch("/api/teach/assessment", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "complete",
          assessmentId: selected.id,
          verifiedCefrLevel: selected.domains.includes("cefr") && cefr ? cefr : undefined,
          competencies: cleanedCompetencies,
          summary,
        }),
      });
      const payload = (await response.json()) as {
        newlyAwardedCredentials?: unknown[];
        blockedByCommercialTier?: boolean;
        commercialGateNote?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "Assessment could not be completed.");
      if (payload.blockedByCommercialTier) {
        setCommercialGateNote(
          payload.commercialGateNote
            || "Assessment verified, but issuing public LTX verification codes requires Lurexa Teach Pro, Teach for Schools, or a verified educator grant.",
        );
      }
      setMessage(
        `Assessment verified. ${payload.newlyAwardedCredentials?.length ?? 0} new credential award(s) reconciled and Mind state refreshed.`,
      );
      setSelected(null);
      setSummary("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assessment could not be completed.");
    } finally {
      setWorking(false);
    }
  };

  const reject = async () => {
    if (!user || !selected || !canAssessEducators) return;
    if (!rejectionReason.trim()) {
      setError("Enter a rejection reason before declining this assessment request.");
      return;
    }
    setError("");
    setMessage("");
    setCommercialGateNote("");
    setWorking(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/assessment", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "reject",
          assessmentId: selected.id,
          reason: rejectionReason.trim(),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Assessment could not be rejected.");
      setMessage("Assessment request declined with feedback recorded.");
      setSelected(null);
      setRejectionReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assessment could not be rejected.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <TeachShell active="Assessors">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8">
          <section className="rounded-[32px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
            <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">
              TRUSTED ASSESSOR WORKSPACE
            </p>
            <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
              Verify CEFR and professional competency.
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
              Assessment outcomes update trusted educator state, then automatically trigger credential reconciliation and persisted Lurexa Mind recommendations.
            </p>
          </section>

          {!authLoading && !canAssessEducators ? (
            <section className="mt-8 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-center">
              <h2 className="text-2xl font-black text-[var(--lx-ink)]">
                Assessor access required
              </h2>
              <p className="mt-3 text-sm text-[var(--lx-muted)]">
                Only authorized platform approvers or delegated Teach assessors (<code>teachAssessor</code>) can access this workspace.
              </p>
              <Link
                href="/dashboard"
                className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-extrabold text-white"
              >
                Return to Teach Dashboard →
              </Link>
            </section>
          ) : (
            <>
              {error && (
                <p role="alert" className="mt-6 rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-bold text-[var(--lx-destructive-text)]">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="mt-6 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-sm font-bold text-[var(--lx-success-text)]">
                  {message}
                </p>
              )}
              {commercialGateNote && (
                <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--lx-warning)]/40 bg-[var(--lx-warning-surface)] p-4 text-sm text-[var(--lx-warning-text)]">
                  <p className="font-semibold">{commercialGateNote}</p>
                  <Link
                    href="/billing"
                    className="inline-flex min-h-10 items-center rounded-xl bg-[var(--lx-primary)] px-4 text-xs font-extrabold text-white hover:opacity-90"
                  >
                    View Teach Pro billing →
                  </Link>
                </div>
              )}

              <section className="mt-7 grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
                <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                        QUEUE
                      </p>
                      <h2 className="mt-2 text-2xl font-black">Pending assessments</h2>
                    </div>
                    <Button
                      type="button"
                      onClick={() => void load()}
                      className="min-h-11 text-sm font-extrabold text-[var(--lx-secondary)]"
                    >
                      Refresh
                    </Button>
                  </div>

                  {loading ? (
                    <p className="mt-5 rounded-2xl bg-[var(--lx-canvas)] p-5 text-sm text-[var(--lx-muted)]">
                      Loading assessment queue…
                    </p>
                  ) : items.length === 0 ? (
                    <p className="mt-5 rounded-2xl bg-[var(--lx-canvas)] p-5 text-sm text-[var(--lx-muted)]">
                      No assessment requests are waiting.
                    </p>
                  ) : (
                    items.map((item) => {
                      const educatorLabel = item.educatorDisplayName || item.educatorEmail || `Educator ${item.userId}`;
                      return (
                        <Button
                          type="button"
                          key={item.id}
                          onClick={() => selectAssessment(item)}
                          className={`mt-4 flex w-full flex-col items-start rounded-2xl border p-4 text-left ${
                            selected?.id === item.id
                              ? "border-[var(--lx-primary)] bg-[var(--lx-canvas)]"
                              : "border-[var(--lx-border)] bg-[var(--lx-surface)]"
                          }`}
                        >
                          <div className="flex w-full flex-wrap items-center justify-between gap-2">
                            <b className="capitalize">{item.domains.join(" + ").replaceAll("-", " ")}</b>
                            {item.paidTransactionId && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                Paid capstone
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[var(--lx-ink)]">
                            {educatorLabel}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--lx-muted)]">
                            Requested {new Date(item.requestedAt).toLocaleDateString()}
                          </p>
                        </Button>
                      );
                    })
                  )}
                </article>

                <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
                  {!selected ? (
                    <div className="grid min-h-[320px] place-items-center text-center">
                      <div>
                        <b className="text-xl">Select an assessment.</b>
                        <p className="mt-2 text-sm text-[var(--lx-muted)]">
                          Trusted outcomes will appear here.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                        ASSESSMENT OUTCOME
                      </p>
                      <h2 className="mt-2 text-2xl font-black">Record verified capability</h2>

                      <div className="mt-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs text-[var(--lx-ink)]">
                        <p className="font-bold">
                          Educator:{" "}
                          {selected.educatorDisplayName || selected.educatorEmail || selected.userId}
                          {selected.educatorEmail && selected.educatorDisplayName
                            ? ` (${selected.educatorEmail})`
                            : ""}
                        </p>
                        {selected.requestedCompetencyIds.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {selected.requestedCompetencyIds.map((compId) => (
                              <span
                                key={compId}
                                className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 py-0.5 font-bold text-[var(--lx-primary)]"
                              >
                                {compId}
                              </span>
                            ))}
                          </div>
                        )}
                        {selected.educatorNote && (
                          <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--lx-muted)]">
                            <strong>Educator context:</strong> {selected.educatorNote}
                          </p>
                        )}
                        {selected.paidTransactionId && (
                          <p className="mt-2 font-bold text-emerald-700">
                            Paddle transaction: {selected.paidTransactionId}
                          </p>
                        )}
                      </div>

                      {selected.domains.includes("cefr") && (
                        <label className="mt-5 block text-xs font-extrabold text-[var(--lx-muted)]">
                          VERIFIED CEFR
                          <select
                            value={cefr}
                            onChange={(event) => setCefr(event.target.value as TeachCefrLevel | "")}
                            className="mt-2 min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 text-sm text-[var(--lx-ink)]"
                          >
                            <option value="">Select level</option>
                            {["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => (
                              <option key={level} value={level}>
                                {level}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      {selected.domains.includes("teaching-competency") && (
                        <div className="mt-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[var(--lx-muted)]">
                              VERIFIED COMPETENCIES
                            </span>
                            <Button
                              type="button"
                              onClick={addCompetency}
                              className="min-h-8 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-bold text-[var(--lx-primary)]"
                            >
                              + Add competency
                            </Button>
                          </div>
                          {competencies.map((comp, idx) => (
                            <div
                              key={`${idx}-${selected.id}`}
                              className="grid gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 sm:grid-cols-[1fr_1fr_90px_auto] sm:items-end"
                            >
                              <label className="text-[11px] font-extrabold text-[var(--lx-muted)]">
                                COMPETENCY ID
                                <Input
                                  value={comp.id}
                                  onChange={(event) =>
                                    updateCompetency(idx, { id: event.target.value })
                                  }
                                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--lx-border)] px-3 text-xs"
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[var(--lx-muted)]">
                                DISPLAY NAME
                                <Input
                                  value={comp.name}
                                  onChange={(event) =>
                                    updateCompetency(idx, { name: event.target.value })
                                  }
                                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--lx-border)] px-3 text-xs"
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[var(--lx-muted)]">
                                LEVEL 0–5
                                <Input
                                  type="number"
                                  min={0}
                                  max={5}
                                  value={comp.level}
                                  onChange={(event) =>
                                    updateCompetency(idx, { level: Number(event.target.value) })
                                  }
                                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--lx-border)] px-3 text-xs"
                                />
                              </label>
                              {competencies.length > 1 && (
                                <Button
                                  type="button"
                                  onClick={() => removeCompetency(idx)}
                                  className="min-h-10 rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] px-3 text-xs font-bold text-[var(--lx-destructive)]"
                                >
                                  Remove
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <label className="mt-5 block text-xs font-extrabold text-[var(--lx-muted)]">
                        ASSESSOR SUMMARY
                        <textarea
                          rows={4}
                          value={summary}
                          onChange={(event) => setSummary(event.target.value)}
                          className="mt-2 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-sm text-[var(--lx-ink)]"
                          placeholder="Document the evidence and rationale supporting this verified outcome."
                        />
                      </label>

                      <Button
                        type="button"
                        disabled={working}
                        onClick={() => void complete()}
                        className="mt-4 min-h-12 rounded-xl bg-[var(--lx-success)] px-5 text-sm font-extrabold text-white disabled:opacity-50"
                      >
                        {working ? "Saving…" : "Complete trusted assessment"}
                      </Button>

                      <div className="mt-6 border-t border-[var(--lx-border)] pt-5">
                        <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
                          OR DECLINE / REQUEST RESUBMISSION
                          <textarea
                            rows={2}
                            value={rejectionReason}
                            onChange={(event) => setRejectionReason(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-sm text-[var(--lx-ink)]"
                            placeholder="Explain why this assessment cannot be verified yet."
                          />
                        </label>
                        <Button
                          type="button"
                          disabled={working}
                          onClick={() => void reject()}
                          className="mt-3 min-h-11 rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] px-5 text-sm font-extrabold text-[var(--lx-destructive)] disabled:opacity-50"
                        >
                          Reject assessment request
                        </Button>
                      </div>
                    </>
                  )}
                </article>
              </section>
            </>
          )}
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}

