"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TeachService } from "@lurexa/backend";
import type { TeachAssessmentDomain, TeachAssessmentRequest, TeachAssessmentResult } from "@lurexa/types";
import { TeachPrivate } from "../components/TeachPrivate";
import { TeachShell } from "../components/TeachShell";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";

export default function AssessmentPage() {
  const { user, profile } = useTeachAuth();
  const [assessments, setAssessments] = useState<TeachAssessmentRequest[]>([]);
  const [resultsById, setResultsById] = useState<Map<string, TeachAssessmentResult>>(new Map());
  const [domains, setDomains] = useState<TeachAssessmentDomain[]>(["cefr"]);
  const [competencies, setCompetencies] = useState("speaking-instruction");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    if (!user) return;
    try {
      const [nextAssessments, nextResults] = await Promise.all([
        TeachService.listAssessments(user.uid),
        TeachService.listAssessmentResults(user.uid).catch(() => [] as TeachAssessmentResult[]),
      ]);
      setAssessments(nextAssessments);
      setResultsById(new Map(nextResults.map((result) => [result.assessmentId, result])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assessments could not be loaded.");
    }
  };

  useEffect(() => {
    void load();
  }, [user]);

  const toggleDomain = (domain: TeachAssessmentDomain) =>
    setDomains((current) =>
      current.includes(domain) ? current.filter((item) => item !== domain) : [...current, domain]
    );

  const submit = async () => {
    if (!user || domains.length === 0) return;
    setSaving(true);
    setError("");
    try {
      await TeachService.requestAssessment(
        user.uid,
        domains,
        competencies
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        note
      );
      setNote("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assessment request could not be submitted.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <TeachShell active="Assessment">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8">
          <section className="grid gap-6 rounded-[34px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] lg:grid-cols-[1fr_.55fr] lg:items-end sm:p-10">
            <div>
              <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">
                TRUSTED PROFESSIONAL ASSESSMENT
              </p>
              <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
                Turn professional growth into verified capability.
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
                Self-reported growth helps personalization. Credentials use independently verified CEFR and competency outcomes recorded through our interactive diagnostic or trusted assessor review.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/assessment/diagnostic"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-extrabold text-white shadow-md hover:opacity-95 transition"
                >
                  Take Spoken Diagnostic (B1–C2) →
                </Link>
                <span className="text-xs font-semibold text-[var(--lx-muted)]">
                  Instant acoustic calibration
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-xs">
              <p className="text-xs font-extrabold text-[var(--lx-primary-text)]">CURRENT VERIFIED STATE</p>
              <b className="mt-2 block text-2xl text-[var(--lx-ink)]">CEFR {profile?.verifiedCefrLevel ?? "Not verified"}</b>
              <p className="mt-2 text-sm text-[var(--lx-muted)]">
                {profile?.verifiedCompetencies?.length ?? 0} verified competencies
              </p>
            </div>
          </section>

          {error && (
            <p
              role="alert"
              className="mt-6 rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-extrabold text-[var(--lx-destructive-text)] shadow-xs"
            >
              {error}
            </p>
          )}

          <section className="mt-7 grid gap-5 lg:grid-cols-[.75fr_1.25fr]">
            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                REQUEST ASSESSOR REVIEW
              </p>
              <h2 className="mt-2 text-2xl font-black">Manual Assessor Queue</h2>
              <div className="mt-5 flex flex-wrap gap-2">
                {(["cefr", "teaching-competency"] as TeachAssessmentDomain[]).map((domain) => (
                  <Button
                    key={domain}
                    type="button"
                    onClick={() => toggleDomain(domain)}
                    className={`min-h-11 rounded-full border px-4 text-sm font-extrabold ${
                      domains.includes(domain)
                        ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white"
                        : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"
                    }`}
                  >
                    {domain === "cefr" ? "English CEFR" : "Teaching competency"}
                  </Button>
                ))}
              </div>
              <label className="mt-5 block text-xs font-extrabold text-[var(--lx-muted)]">
                COMPETENCY IDS
                <Input
                  value={competencies}
                  onChange={(event) => setCompetencies(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-xl border border-[var(--lx-border)] px-3 text-sm font-medium"
                  placeholder="speaking-instruction, assessment-literacy"
                />
              </label>
              <label className="mt-5 block text-xs font-extrabold text-[var(--lx-muted)]">
                CONTEXT FOR ASSESSOR
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={4}
                  className="mt-2 w-full rounded-xl border border-[var(--lx-border)] p-3 text-sm font-medium"
                  placeholder="What professional capability are you ready to demonstrate?"
                />
              </label>
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={saving || domains.length === 0}
                className="mt-5 min-h-12 rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {saving ? "Submitting…" : "Request trusted assessment"}
              </Button>
            </article>

            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                ASSESSMENT HISTORY
              </p>
              <h2 className="mt-2 text-2xl font-black">Your verification pipeline</h2>
              {assessments.length === 0 ? (
                <p className="mt-5 rounded-2xl bg-[var(--lx-surface)] p-5 text-sm text-[var(--lx-muted)]">
                  No trusted assessments requested yet. Take the interactive diagnostic above or request a manual assessor review.
                </p>
              ) : (
                assessments.map((assessment) => {
                  const outcome = resultsById.get(assessment.id);
                  return (
                    <div key={assessment.id} className="mt-5 border-t border-[var(--lx-border)] pt-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <b className="capitalize">
                            {assessment.domains.join(" + ").replaceAll("-", " ")}
                          </b>
                          <p className="mt-1 text-xs text-[var(--lx-muted)]">
                            Requested {new Date(assessment.requestedAt).toLocaleDateString()}
                            {assessment.paidTransactionId ? " · Paid Capstone Review" : ""}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-extrabold capitalize ${
                            assessment.status === "completed"
                              ? "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)]"
                              : assessment.status === "rejected"
                                ? "bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive-text)]"
                                : "bg-[var(--lx-canvas)] text-[var(--lx-primary-text)]"
                          }`}
                        >
                          {assessment.status.replaceAll("_", " ")}
                        </span>
                      </div>

                      {assessment.status === "completed" && outcome && (
                        <div className="mt-3 rounded-2xl border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)] p-4 text-xs text-[var(--lx-success-text)]">
                          <div className="flex flex-wrap items-center gap-2 font-bold">
                            {outcome.verifiedCefrLevel && (
                              <span className="rounded-md border border-[var(--lx-success)]/30 bg-[var(--lx-surface)] px-2 py-0.5 text-[var(--lx-success-text)]">
                                Verified CEFR {outcome.verifiedCefrLevel}
                              </span>
                            )}
                            {outcome.verifiedCompetencies.map((comp) => (
                              <span
                                key={comp.id}
                                className="rounded-md border border-[var(--lx-success)]/30 bg-[var(--lx-surface)] px-2 py-0.5 text-[var(--lx-success-text)]"
                              >
                                {comp.name} (L{comp.level})
                              </span>
                            ))}
                          </div>
                          {outcome.summary && (
                            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--lx-ink)]">
                              {outcome.summary}
                            </p>
                          )}
                          <p className="mt-2 text-[11px] text-[var(--lx-muted)]">
                            Completed {new Date(outcome.completedAt).toLocaleDateString()}
                          </p>
                        </div>
                      )}

                      {assessment.status === "rejected" && assessment.rejectionReason && (
                        <div className="mt-3 rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-xs text-[var(--lx-destructive)]">
                          <p className="font-extrabold">Assessor feedback:</p>
                          <p className="mt-1 whitespace-pre-wrap">{assessment.rejectionReason}</p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </article>
          </section>
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}
