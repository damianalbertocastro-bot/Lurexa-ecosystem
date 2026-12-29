"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  TeachEvidenceReviewDecision,
  TeachEvidenceReviewResult,
  TeachEvidenceSubmission,
} from "@lurexa/types";
import { TeachPrivate } from "../components/TeachPrivate";
import { TeachShell } from "../components/TeachShell";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";

type QueueFilter = "submitted" | "all";

export default function TeachReviewPage() {
  const { user, canReviewEvidence, loading: authLoading } = useTeachAuth();
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("submitted");
  const [evidence, setEvidence] = useState<TeachEvidenceSubmission[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [commercialGateNote, setCommercialGateNote] = useState("");

  const loadQueue = useCallback(async (filter: QueueFilter = queueFilter) => {
    if (!user || !canReviewEvidence) {
      setLoading(false);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/teach/review?status=${filter}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        evidence?: TeachEvidenceSubmission[];
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "Review queue could not be loaded.");
      setEvidence(payload.evidence ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [user, canReviewEvidence, queueFilter]);

  useEffect(() => {
    if (!authLoading) {
      void loadQueue(queueFilter);
    }
  }, [authLoading, queueFilter, loadQueue]);

  const review = async (item: TeachEvidenceSubmission, decision: TeachEvidenceReviewDecision) => {
    if (!user || !canReviewEvidence) return;
    const reviewerNote = notes[item.id]?.trim() ?? "";
    if (!reviewerNote) {
      setError("Add a reviewer note before making a decision.");
      return;
    }

    setWorkingId(item.id);
    setError("");
    setMessage("");
    setCommercialGateNote("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/review", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ evidenceId: item.id, decision, reviewerNote }),
      });
      const payload = (await response.json()) as TeachEvidenceReviewResult & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Evidence review could not be saved.");

      if (queueFilter === "submitted") {
        setEvidence((current) => current.filter((entry) => entry.id !== item.id));
      } else {
        setEvidence((current) =>
          current.map((entry) => (entry.id === item.id ? payload.evidence : entry)),
        );
      }
      setNotes((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      const awards = payload.newlyAwardedCredentials?.length ?? 0;
      if (decision === "verified" && payload.blockedByCommercialTier) {
        setCommercialGateNote(
          payload.commercialGateNote
            || "Evidence verified, but issuing public LTX verification codes requires Lurexa Teach Pro, Teach for Schools, or a verified educator grant.",
        );
      }
      setMessage(
        decision === "verified"
          ? awards > 0
            ? `Evidence verified. ${awards} credential${awards === 1 ? " was" : "s were"} awarded and the educator's next recommendation was refreshed.`
            : payload.blockedByCommercialTier
              ? "Evidence verified. Credential issuance is currently gated by the educator's commercial tier."
              : "Evidence verified. Credential eligibility and the educator's persisted recommendation were refreshed."
          : "Evidence rejected. The educator received a persisted revision recommendation.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Evidence review could not be saved.");
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <TeachShell active="Review">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8">
          <section className="rounded-[32px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
            <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">
              TRUSTED CORE WORKFLOW
            </p>
            <h1 className="mt-3 max-w-3xl text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
              Professional evidence review
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-6 text-[var(--lx-muted)]">
              Verify demonstrated capability, reject evidence that needs another iteration, and let the trusted pipeline reconcile credential awards and the educator&apos;s next Lurexa Mind recommendation.
            </p>
          </section>

          {!authLoading && !canReviewEvidence ? (
            <section className="mt-8 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-center">
              <h2 className="text-2xl font-black text-[var(--lx-ink)]">
                Reviewer access required
              </h2>
              <p className="mt-3 text-sm text-[var(--lx-muted)]">
                Only authorized platform approvers or delegated Teach reviewers (<code>teachReviewer</code>) can access the evidence review queue.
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

              <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                    REVIEW QUEUE
                  </p>
                  <h2 className="mt-2 text-3xl font-black tracking-[-.045em]">
                    {queueFilter === "submitted" ? "Submitted evidence" : "Reviewed & pending history"}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1">
                    <Button
                      type="button"
                      onClick={() => setQueueFilter("submitted")}
                      className={`min-h-9 rounded-lg px-3.5 text-xs font-extrabold ${
                        queueFilter === "submitted"
                          ? "bg-[var(--lx-primary)] text-white"
                          : "bg-transparent text-[var(--lx-muted)]"
                      }`}
                    >
                      Pending
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setQueueFilter("all")}
                      className={`min-h-9 rounded-lg px-3.5 text-xs font-extrabold ${
                        queueFilter === "all"
                          ? "bg-[var(--lx-primary)] text-white"
                          : "bg-transparent text-[var(--lx-muted)]"
                      }`}
                    >
                      Reviewed History
                    </Button>
                  </div>
                  <Button
                    type="button"
                    onClick={() => void loadQueue(queueFilter)}
                    className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 text-sm font-extrabold text-[var(--lx-secondary)]"
                  >
                    Refresh
                  </Button>
                </div>
              </div>

              {loading ? (
                <div className="mt-6 rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-sm text-[var(--lx-muted)]">
                  Loading trusted review queue…
                </div>
              ) : evidence.length === 0 ? (
                <div className="mt-6 rounded-[26px] border border-dashed border-[var(--lx-border)] bg-[var(--lx-surface)] p-10 text-center">
                  <b className="text-xl">
                    {queueFilter === "submitted"
                      ? "No evidence is waiting for review."
                      : "No evidence submissions found."}
                  </b>
                  <p className="mt-2 text-sm text-[var(--lx-muted)]">
                    {queueFilter === "submitted"
                      ? "Verified and rejected items move to Reviewed History automatically."
                      : "Educator evidence submissions will appear here."}
                  </p>
                </div>
              ) : (
                <section className="mt-6 space-y-5">
                  {evidence.map((item) => {
                    const educatorLabel = item.educatorDisplayName || item.educatorEmail || `Educator ${item.userId}`;
                    const statusBadge =
                      item.status === "verified"
                        ? { label: "Verified", cls: "bg-emerald-100 text-emerald-800" }
                        : item.status === "rejected"
                          ? { label: "Revision requested", cls: "bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]" }
                          : { label: "Awaiting review", cls: "bg-[var(--lx-warning-surface)] text-[var(--lx-warning)]" };

                    return (
                      <article
                        key={item.id}
                        className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[var(--lx-card-shadow)]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-[var(--lx-muted)]">
                              {item.type.replaceAll("-", " ")}
                            </p>
                            <h3 className="mt-2 text-2xl font-black tracking-[-.04em]">
                              {item.title}
                            </h3>
                            <p className="mt-2 text-xs font-bold text-[var(--lx-muted)]">
                              {educatorLabel}
                              {item.educatorEmail && item.educatorDisplayName ? ` (${item.educatorEmail})` : ""}
                              {" · "}Submitted {new Date(item.createdAt).toLocaleDateString()}
                            </p>
                            {(item.courseId || item.moduleId) && (
                              <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-[var(--lx-muted)]">
                                {item.courseId && (
                                  <span className="rounded-md border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5">
                                    Course: {item.courseId}
                                  </span>
                                )}
                                {item.moduleId && (
                                  <span className="rounded-md border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5">
                                    Module: {item.moduleId}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${statusBadge.cls}`}>
                            {statusBadge.label}
                          </span>
                        </div>
                        <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[var(--lx-muted)]">
                          {item.description}
                        </p>
                        {item.competencyIds.length > 0 && (
                          <div className="mt-5 flex flex-wrap gap-2">
                            {item.competencyIds.map((id) => (
                              <span
                                key={id}
                                className="rounded-full bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-primary)]"
                              >
                                {id}
                              </span>
                            ))}
                          </div>
                        )}
                        {item.resourceUrl && /^https?:\/\//i.test(item.resourceUrl.trim()) && (
                          <a
                            href={item.resourceUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-5 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-secondary)]"
                          >
                            Open submitted resource ↗
                          </a>
                        )}
                        {item.status === "submitted" ? (
                          <>
                            <label className="mt-6 block">
                              <span className="text-xs font-extrabold uppercase tracking-[.12em] text-[var(--lx-muted)]">
                                Reviewer note
                              </span>
                              <textarea
                                value={notes[item.id] ?? ""}
                                onChange={(event) =>
                                  setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                                }
                                rows={4}
                                className="mt-2 w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 text-sm text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)] focus:ring-4 focus:ring-[var(--lx-primary)]/10"
                                placeholder="Explain why this evidence demonstrates the competency, or what must improve before resubmission."
                              />
                            </label>
                            <div className="mt-5 flex flex-wrap gap-3">
                              <Button
                                type="button"
                                disabled={workingId === item.id}
                                onClick={() => void review(item, "verified")}
                                className="min-h-11 rounded-xl bg-[var(--lx-success)] px-5 text-sm font-extrabold text-white disabled:opacity-50"
                              >
                                Verify evidence
                              </Button>
                              <Button
                                type="button"
                                disabled={workingId === item.id}
                                onClick={() => void review(item, "rejected")}
                                className="min-h-11 rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] px-5 text-sm font-extrabold text-[var(--lx-destructive)] disabled:opacity-50"
                              >
                                Request revision
                              </Button>
                            </div>
                          </>
                        ) : (
                          item.reviewerNote && (
                            <div className="mt-5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-sm">
                              <p className="text-[11px] font-extrabold uppercase tracking-[.12em] text-[var(--lx-muted)]">
                                Reviewer note
                                {item.reviewedAt ? ` · ${new Date(item.reviewedAt).toLocaleDateString()}` : ""}
                              </p>
                              <p className="mt-1 whitespace-pre-wrap text-[var(--lx-ink)]">
                                {item.reviewerNote}
                              </p>
                            </div>
                          )
                        )}
                      </article>
                    );
                  })}
                </section>
              )}
            </>
          )}
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}

