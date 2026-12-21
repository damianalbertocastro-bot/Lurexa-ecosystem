"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { Modal } from "@lurexa/ui/Modal";
import { VoiceRecorder } from "@lurexa/ui/VoiceRecorder";
import {
  AssignmentService,
  AuthService,
  OrganizationService,
  type AssignmentV1,
  type AssignmentSubmissionV1,
  type AuthenticatedUser,
} from "@lurexa/backend";
import { getEcosystemUrl } from "@lurexa/config/domains";

export default function StudentAssignmentsPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [items, setItems] = useState<Array<{ assignment: AssignmentV1; submission?: AssignmentSubmissionV1 }>>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"pending" | "completed">("pending");
  const [submittingItem, setSubmittingItem] = useState<AssignmentV1 | null>(null);
  const [responseText, setResponseText] = useState("");
  const [recordedAudioMeta, setRecordedAudioMeta] = useState<{ durationMs: number; size: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (ignore) return;
      setCurrentUser(user);
      if (!user) {
        setOrgId(null);
        setItems([]);
        setLoading(false);
        return;
      }
      try {
        const memberships = await OrganizationService.getMembershipsForUser(user.uid);
        const resolvedOrgId = memberships[0]?.orgId ?? null;
        if (!ignore) setOrgId(resolvedOrgId);
        if (!resolvedOrgId) {
          if (!ignore) {
            setItems([]);
            setLoading(false);
          }
          return;
        }
        const list = await AssignmentService.listStudentAssignments(resolvedOrgId, user.uid);
        if (!ignore) {
          setItems(list);
          setLoading(false);
        }
      } catch (err) {
        if (!ignore) {
          setErrorMessage(err instanceof Error ? err.message : "Unable to load your assignments.");
          setLoading(false);
        }
      }
    });
    return () => {
      ignore = true;
      unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingItem || !currentUser || !orgId) return;
    const finalResponse = responseText.trim() || (recordedAudioMeta ? `[Spoken response recorded: ${(recordedAudioMeta.durationMs / 1000).toFixed(1)}s]` : "");
    if (!finalResponse) {
      setErrorMessage("Please record a spoken response or write your answer before submitting.");
      return;
    }

    const actor = { uid: currentUser.uid, id: currentUser.uid, email: currentUser.email ?? "" };
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await AssignmentService.submitAssignment(actor as never, {
        assignmentId: submittingItem.id,
        studentName: currentUser.displayName || currentUser.email || "Enrolled Learner",
        payload: {
          textResponse: recordedAudioMeta
            ? `${finalResponse}\n[Voice recording attached: ${(recordedAudioMeta.durationMs / 1000).toFixed(1)}s]`
            : finalResponse,
        },
      });
      setSubmittingItem(null);
      setResponseText("");
      setRecordedAudioMeta(null);
      const updated = await AssignmentService.listStudentAssignments(orgId, currentUser.uid);
      setItems(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit assignment.");
    } finally {
      setSubmitting(false);
    }
  };

  const pendingItems = items.filter((item) => !item.submission || item.submission.status === "pending");
  const completedItems = items.filter((item) => item.submission && item.submission.status !== "pending");

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] pb-16">
      {/* Header */}
      <section className="border-b border-[var(--lx-border)] bg-[var(--lx-surface)] py-8">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          {errorMessage && (
            <div role="alert" className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
              {errorMessage}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">
                  ← Back to Dashboard
                </Link>
              </div>
              <h1 className="mt-2 text-3xl font-black text-[var(--lx-ink)]">Your Assignments &amp; Homework</h1>
              <p className="mt-1 text-sm text-[var(--lx-muted)]">
                Tasks assigned by your teacher. Complete spoken defenses, lessons, or Coach practice packs.
              </p>
            </div>

            <div className="flex items-center gap-2" role="tablist" aria-label="Assignment status filter">
              <Button
                type="button"
                variant="unstyled"
                role="tab"
                aria-selected={activeTab === "pending"}
                onClick={() => setActiveTab("pending")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "pending"
                    ? "bg-[var(--lx-primary)] text-white shadow-sm"
                    : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Due Soon ({pendingItems.length})
              </Button>
              <Button
                type="button"
                variant="unstyled"
                role="tab"
                aria-selected={activeTab === "completed"}
                onClick={() => setActiveTab("completed")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === "completed"
                    ? "bg-[var(--lx-primary)] text-white shadow-sm"
                    : "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Completed &amp; Graded ({completedItems.length})
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 space-y-6">
        {loading ? (
          <p className="py-12 text-center text-sm font-bold text-[var(--lx-muted)]">Loading assignments…</p>
        ) : !currentUser ? (
          <Card title="Sign in to view your assignments" subtitle="Class assignments are tied to your enrolled Lurexa account.">
            <Link href="/login?continue=/learn/assignments" className="mt-2 inline-flex rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-xs font-bold text-white">
              Sign In →
            </Link>
          </Card>
        ) : !orgId ? (
          <Card title="No class enrolled yet" subtitle="Join a teacher's class using an invitation code to receive assignments.">
            <Link href="/dashboard" className="mt-2 inline-flex rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-xs font-bold text-[var(--lx-ink)]">
              Return to Dashboard →
            </Link>
          </Card>
        ) : activeTab === "pending" ? (
          pendingItems.length === 0 ? (
            <Card title="All caught up! 🎉" subtitle="You have no pending assignments right now.">
              <p className="text-xs text-[var(--lx-muted)] mt-2">Check back when your teacher schedules your next task.</p>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingItems.map(({ assignment }) => (
                <div
                  key={assignment.id}
                  className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-[var(--lx-ink)]">{assignment.title}</h2>
                      <Badge variant="info">{assignment.targetLevel}</Badge>
                      <Badge variant="success">{assignment.targetType.replace("_", " ")}</Badge>
                    </div>
                    <p className="text-xs text-[var(--lx-muted)] mt-1 max-w-xl">{assignment.description}</p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 font-bold mt-2">
                      ⏰ Due: {new Date(assignment.dueDate).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {assignment.targetType === "coach_pack" ? (
                      <a
                        href={`${getEcosystemUrl("coach")}/practice`}
                        className="rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-xs font-black text-white shadow-sm hover:opacity-90 transition active:scale-95"
                      >
                        Launch Coach Studio 🎙️
                      </a>
                    ) : (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => {
                          setSubmittingItem(assignment);
                          setRecordedAudioMeta(null);
                        }}
                      >
                        Submit Response
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          completedItems.length === 0 ? (
            <Card title="No completed assignments yet" subtitle="Assignments you complete and submit will appear here.">
              <p className="text-xs text-[var(--lx-muted)] mt-2">Submit your pending tasks to receive teacher and AI Mind feedback.</p>
            </Card>
          ) : (
            <div className="space-y-4">
              {completedItems.map(({ assignment, submission }) => (
                <div
                  key={assignment.id}
                  className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lx-border)] pb-3">
                    <div>
                      <h2 className="text-base font-bold text-[var(--lx-ink)]">{assignment.title}</h2>
                      <p className="text-xs text-[var(--lx-muted)]">Submitted {new Date(submission!.submittedAt).toLocaleDateString()}</p>
                    </div>
                    <Badge variant={submission?.status === "graded" ? "success" : "info"}>
                      {submission?.status === "graded" ? "✓ Graded by Teacher" : "Evaluated by Mind AI"}
                    </Badge>
                  </div>

                  <div className="rounded-2xl bg-[var(--lx-canvas)] p-4 text-xs text-[var(--lx-ink)]">
                    <p className="font-bold text-[var(--lx-muted)] mb-1">Your Submission:</p>
                    <p className="italic whitespace-pre-wrap">&ldquo;{submission?.payload.textResponse}&rdquo;</p>
                  </div>

                  {/* Mind AI Feedback */}
                  {submission?.mindEvaluation && (
                    <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 text-xs text-teal-900 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-100">
                      <div className="flex items-center justify-between">
                        <p className="font-bold">✨ Mind AI Phonological Accuracy:</p>
                        <span className="font-mono font-bold text-teal-700 dark:text-teal-300 text-sm">{submission.mindEvaluation.phonologicalScore}%</span>
                      </div>
                      <ul className="mt-2 list-disc list-inside space-y-1 text-[11px] text-teal-800 dark:text-teal-200">
                        {submission.mindEvaluation.articulatoryFeedback.map((fb, idx) => (
                          <li key={idx}>{fb}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Teacher Feedback & Grade */}
                  {submission?.teacherGrade && (
                    <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 text-xs text-indigo-950 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-100">
                      <div className="flex items-center justify-between font-bold">
                        <span>👩‍🏫 Teacher Grade &amp; Review:</span>
                        <span className="text-base font-black text-indigo-700 dark:text-indigo-300">
                          {submission.teacherGrade.score} / {submission.teacherGrade.maxScore}
                        </span>
                      </div>
                      <p className="mt-2 leading-relaxed">&ldquo;{submission.teacherGrade.feedback}&rdquo;</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Submit Assignment Modal */}
      {submittingItem && (
        <Modal
          isOpen={Boolean(submittingItem)}
          onClose={() => {
            setSubmittingItem(null);
            setRecordedAudioMeta(null);
          }}
          title={`Submit: ${submittingItem.title}`}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-[var(--lx-primary)]/20 bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]">
              <p className="font-bold mb-1">Instructions:</p>
              <p className="text-[var(--lx-muted)]">{submittingItem.instructions}</p>
            </div>

            {submittingItem.targetType === "speaking_task" ? (
              <div className="space-y-2">
                <VoiceRecorder
                  promptText={submittingItem.instructions || submittingItem.title}
                  onRecordingComplete={(blob, durationMs) => {
                    setRecordedAudioMeta({ durationMs, size: blob.size });
                  }}
                />
                {recordedAudioMeta ? (
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    ✓ Audio captured ({(recordedAudioMeta.durationMs / 1000).toFixed(1)}s)
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-bold text-[var(--lx-muted)] mb-1">Your Spoken / Written Response</label>
              <textarea
                rows={4}
                required={!recordedAudioMeta}
                placeholder="Type or transcribe your spoken answer in English…"
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
              />
            </div>

            <Button type="submit" variant="primary" className="w-full" isLoading={submitting}>
              Turn In Assignment
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
