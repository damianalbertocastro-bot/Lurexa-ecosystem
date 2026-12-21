"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AuthService } from "@lurexa/backend";
import type { LearnTeacherInstructionalRosterV1, MindSuggestion, TeacherInterventionBrief } from "@lurexa/types";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";

type AuthUser = NonNullable<Parameters<Parameters<typeof AuthService.onUserChanged>[0]>[0]>;

export interface ThinkingBubblesPanelProps {
  organizationId?: string;
  learnerId?: string;
  courseId?: string;
  defaultCollapsed?: boolean;
}

interface ThinkingBubblesResponse {
  organizationId: string;
  suggestions: MindSuggestion[];
  activeOverrides: TeacherInterventionBrief[];
  error?: string;
}

const SOURCE_TYPE_LABELS: Record<MindSuggestion["sourceType"], string> = {
  spoken_evidence: "Spoken Evidence",
  homework: "Homework Signal",
  pre_class_brief: "Pre-Class Brief",
  intervention: "Intervention Follow-Up",
};

const CONFIDENCE_VARIANT: Record<MindSuggestion["confidence"], "success" | "info" | "default"> = {
  high: "success",
  medium: "info",
  low: "default",
};

function formatPatternLabel(value: string): string {
  return value.replace(/[_-]+/g, " ").trim();
}

function readErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === "object" && payload !== null && !Array.isArray(payload)) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string" && error.trim()) return error;
  }
  return fallback;
}

export function ThinkingBubblesPanel({
  organizationId,
  learnerId,
  courseId,
  defaultCollapsed = false,
}: ThinkingBubblesPanelProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [resolvedOrgId, setResolvedOrgId] = useState<string | undefined>(organizationId);
  const [suggestions, setSuggestions] = useState<MindSuggestion[]>([]);
  const [activeOverrides, setActiveOverrides] = useState<TeacherInterventionBrief[]>([]);
  const [learnerNames, setLearnerNames] = useState<Record<string, string>>({});
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editSessions, setEditSessions] = useState(3);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const effectiveOrgId = organizationId || resolvedOrgId;

  const fetchThinkingBubbles = useCallback(
    async (activeUser: AuthUser) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const token = await activeUser.getIdToken();
        const params = new URLSearchParams();
        if (organizationId) params.set("organizationId", organizationId);
        if (learnerId) params.set("learnerId", learnerId);
        if (courseId) params.set("courseId", courseId);

        const query = params.toString();
        const [response, rosterResponse] = await Promise.all([
          fetch(`/api/teacher/thinking-bubbles${query ? `?${query}` : ""}`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }),
          fetch("/api/teacher/roster", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }).catch(() => null),
        ]);
        const body = (await response.json()) as ThinkingBubblesResponse;
        if (!response.ok) {
          throw new Error(readErrorMessage(body, "Unable to load Mind Thinking Bubbles."));
        }
        if (rosterResponse && rosterResponse.ok) {
          const roster = (await rosterResponse.json()) as LearnTeacherInstructionalRosterV1;
          const map: Record<string, string> = {};
          for (const course of roster.courses ?? []) {
            for (const learner of course.learners ?? []) {
              if (learner.displayName) map[learner.learnerId] = learner.displayName;
            }
          }
          setLearnerNames(map);
        }
        setResolvedOrgId(body.organizationId || organizationId);
        setSuggestions(Array.isArray(body.suggestions) ? body.suggestions : []);
        setActiveOverrides(Array.isArray(body.activeOverrides) ? body.activeOverrides : []);
      } catch (caught) {
        setErrorMessage(caught instanceof Error ? caught.message : "Unable to load Mind Thinking Bubbles.");
      } finally {
        setLoading(false);
      }
    },
    [courseId, learnerId, organizationId],
  );

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged((activeUser) => {
      setUser(activeUser);
      if (!activeUser) {
        setLoading(false);
        return;
      }
      void fetchThinkingBubbles(activeUser);
    });
    return unsubscribe;
  }, [fetchThinkingBubbles]);

  const pendingSuggestions = useMemo(
    () => suggestions.filter((item) => item.status === "pending"),
    [suggestions],
  );

  async function submitBubbleAction(
    suggestion: MindSuggestion,
    action: "accept" | "edit" | "dismiss",
    editedNote?: string,
    expiresAfterSessions?: number,
  ) {
    if (!user) return;
    setBusyId(suggestion.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teacher/thinking-bubbles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          organizationId: effectiveOrgId || suggestion.organizationId,
          suggestionId: suggestion.id,
          learnerId: suggestion.learnerId,
          ...(courseId ? { courseId } : {}),
          ...(action === "edit" ? { editedNote } : {}),
          ...(expiresAfterSessions ? { expiresAfterSessions } : {}),
        }),
      });
      const body = (await response.json()) as ThinkingBubblesResponse;
      if (!response.ok) {
        throw new Error(readErrorMessage(body, "Unable to process Thinking Bubble action."));
      }
      setResolvedOrgId(body.organizationId || effectiveOrgId);
      setSuggestions(Array.isArray(body.suggestions) ? body.suggestions : []);
      setActiveOverrides(Array.isArray(body.activeOverrides) ? body.activeOverrides : []);
      setEditingId(null);
      setEditDraft("");
      setEditSessions(3);

      if (action === "accept") {
        setStatusMessage("Accepted and pinned as an authoritative Human Teacher Override for Lurexa Mind.");
      } else if (action === "edit") {
        setStatusMessage("Saved your edited teacher note and pinned it as an authoritative Human Teacher Override.");
      } else {
        setStatusMessage("Suggestion dismissed and logged for Mind calibration. Nothing was pinned to the learner.");
      }
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : "Unable to process Thinking Bubble action.");
    } finally {
      setBusyId(null);
    }
  }

  async function resolveOverride(override: TeacherInterventionBrief) {
    if (!user) return;
    setBusyId(override.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/teacher/thinking-bubbles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "resolve_override",
          organizationId: effectiveOrgId || override.organizationId,
          interventionId: override.id,
          learnerId: learnerId || override.learnerId,
          ...(courseId ? { courseId } : {}),
        }),
      });
      const body = (await response.json()) as ThinkingBubblesResponse;
      if (!response.ok) {
        throw new Error(readErrorMessage(body, "Unable to resolve human teacher override."));
      }
      setSuggestions(Array.isArray(body.suggestions) ? body.suggestions : []);
      setActiveOverrides(Array.isArray(body.activeOverrides) ? body.activeOverrides : []);
      setStatusMessage("Human teacher override marked resolved. Automated Lurexa Mind heuristics can resume normally.");
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : "Unable to resolve human teacher override.");
    } finally {
      setBusyId(null);
    }
  }

  function startEditing(suggestion: MindSuggestion) {
    setEditingId(suggestion.id);
    setEditDraft(suggestion.suggestedTeacherNote);
    setEditSessions(3);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  return (
    <Card
      title="Lurexa Mind Thinking Bubbles"
      subtitle="Private AI-assisted pedagogical drafts grounded in Core learner evidence. Review, edit, or dismiss before anything reaches the student."
      action={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Badge variant="info">Teacher-Only · Invisible to Students</Badge>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((prev) => !prev)}
          >
            {collapsed
              ? `Expand (${pendingSuggestions.length} pending · ${activeOverrides.length} active)`
              : "Collapse"}
          </Button>
        </div>
      }
    >
      {collapsed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3 text-xs text-[var(--lx-muted)]">
          <span>
            <strong className="text-[var(--lx-ink)]">{pendingSuggestions.length}</strong> pending Thinking Bubble
            {pendingSuggestions.length === 1 ? "" : "s"} ·{" "}
            <strong className="text-[var(--lx-ink)]">{activeOverrides.length}</strong> active Human Teacher Override
            {activeOverrides.length === 1 ? "" : "s"}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setCollapsed(false)}>
            Review suggestions
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--lx-muted)]">
            <span>
              Pending drafts: <strong className="text-[var(--lx-ink)]">{pendingSuggestions.length}</strong> · Active human overrides:{" "}
              <strong className="text-[var(--lx-ink)]">{activeOverrides.length}</strong>
            </span>
            {user ? (
              <Button
                variant="ghost"
                size="sm"
                isLoading={loading}
                onClick={() => void fetchThinkingBubbles(user)}
              >
                Refresh
              </Button>
            ) : null}
          </div>

          {statusMessage ? (
            <p
              role="status"
              className="rounded-2xl border border-[var(--lx-success)]/20 bg-[var(--lx-success-surface)] p-4 text-sm font-medium text-[var(--lx-success)]"
            >
              {statusMessage}
            </p>
          ) : null}

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
            >
              {errorMessage}
            </p>
          ) : null}

          {loading ? (
            <div
              role="status"
              className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-sm font-medium text-[var(--lx-muted)]"
            >
              Loading teacher-only Mind Thinking Bubbles…
            </div>
          ) : (
            <>
              {/* Pending Thinking Bubbles */}
              <section className="space-y-3" aria-label="Pending Mind Thinking Bubbles">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">
                    Pending Mind Suggestions
                  </h4>
                  <span className="text-xs text-[var(--lx-muted)]">Students never see unapproved bubbles</span>
                </div>

                {pendingSuggestions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-sm text-[var(--lx-muted)]">
                    {learnerId
                      ? "No pending Mind Thinking Bubbles for this learner right now. All current evidence signals have been reviewed."
                      : "No pending org-wide Thinking Bubbles yet. Open an individual student view to synthesize fresh evidence-backed suggestions."}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingSuggestions.map((bubble) => {
                      const isEditing = editingId === bubble.id;
                      const isBusy = busyId === bubble.id;
                      return (
                        <article
                          key={bubble.id}
                          className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 transition-colors hover:border-[var(--lx-secondary)]/40"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <h5 className="text-base font-bold text-[var(--lx-ink)]">{bubble.title}</h5>
                              {!learnerId ? (
                                <p className="text-xs text-[var(--lx-muted)]">
                                  Learner: {learnerNames[bubble.learnerId] ?? "Enrolled learner"}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="default">{SOURCE_TYPE_LABELS[bubble.sourceType]}</Badge>
                              {bubble.targetSkill ? (
                                <Badge variant="info" className="capitalize">
                                  {formatPatternLabel(bubble.targetSkill)}
                                </Badge>
                              ) : null}
                              {bubble.l1TransferPattern ? (
                                <Badge variant="warning">
                                  L1: {formatPatternLabel(bubble.l1TransferPattern)}
                                </Badge>
                              ) : null}
                              <Badge variant={CONFIDENCE_VARIANT[bubble.confidence]}>
                                {bubble.confidence} confidence
                              </Badge>
                            </div>
                          </div>

                          <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
                            {bubble.diagnosticSummary}
                          </p>

                          <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
                            <p className="text-xs font-bold uppercase tracking-[.12em] text-[var(--lx-muted)]">
                              Suggested teacher note
                            </p>
                            <p className="mt-1.5 text-sm leading-6 text-[var(--lx-ink)]">
                              {bubble.suggestedTeacherNote}
                            </p>
                          </div>

                          {isEditing ? (
                            <div className="mt-4 space-y-3 rounded-xl border border-[var(--lx-secondary)]/30 bg-[var(--lx-surface)] p-4">
                              <label className="block text-xs font-bold uppercase tracking-[.1em] text-[var(--lx-ink)]">
                                Edit as authoritative teacher note
                                <textarea
                                  rows={3}
                                  value={editDraft}
                                  onChange={(event) => setEditDraft(event.target.value)}
                                  placeholder="Write the exact pedagogical instruction Lurexa Mind must prioritize for this learner..."
                                  className="mt-2 block w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm font-normal text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]"
                                />
                              </label>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--lx-muted)]">
                                  Override duration:
                                  <select
                                    value={editSessions}
                                    onChange={(event) => setEditSessions(Number(event.target.value))}
                                    className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2.5 py-1.5 text-xs font-bold text-[var(--lx-ink)]"
                                  >
                                    {[1, 2, 3, 5, 8, 10].map((count) => (
                                      <option key={count} value={count}>
                                        {count} session{count === 1 ? "" : "s"}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditDraft("");
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    isLoading={isBusy}
                                    disabled={!editDraft.trim() || isBusy}
                                    onClick={() => void submitBubbleAction(bubble, "edit", editDraft, editSessions)}
                                  >
                                    Save &amp; Pin
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-4 flex flex-wrap items-center gap-2.5">
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={isBusy}
                                disabled={Boolean(busyId)}
                                onClick={() => void submitBubbleAction(bubble, "accept")}
                              >
                                ✓ Accept &amp; Pin to Student
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={Boolean(busyId)}
                                onClick={() => startEditing(bubble)}
                              >
                                ✎ Edit as Teacher Note
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={Boolean(busyId)}
                                onClick={() => void submitBubbleAction(bubble, "dismiss")}
                              >
                                ✕ Dismiss
                              </Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Active Human Overrides */}
              <section
                className="space-y-3 border-t border-[var(--lx-border)] pt-5"
                aria-label="Active Human Teacher Overrides"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">
                    Active Human Overrides (Precedence Over AI Heuristics)
                  </h4>
                  <Badge variant="success">{activeOverrides.length} active</Badge>
                </div>

                {activeOverrides.length === 0 ? (
                  <p className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-sm text-[var(--lx-muted)]">
                    No active Human Teacher Overrides. Accept or edit a Thinking Bubble—or send teacher guidance—to supersede automated Mind heuristics.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeOverrides.map((override) => {
                      const elapsed = typeof override.sessionsElapsed === "number" ? override.sessionsElapsed : 0;
                      const limit = typeof override.expiresAfterSessions === "number" ? override.expiresAfterSessions : 3;
                      const percent = Math.min(100, Math.round((elapsed / Math.max(1, limit)) * 100));
                      const note = override.teacherInterventionNote || override.response?.teacherNote || "";
                      const isBusy = busyId === override.id;

                      return (
                        <div
                          key={override.id}
                          className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="success">Human Teacher Authority</Badge>
                                <Badge variant="info">
                                  {elapsed} / {limit} sessions
                                </Badge>
                                {override.targetPhonemesOrPatterns?.map((pattern) => (
                                  <Badge key={pattern} variant="warning">
                                    {formatPatternLabel(pattern)}
                                  </Badge>
                                ))}
                              </div>
                              {!learnerId ? (
                                <p className="text-xs text-[var(--lx-muted)]">Learner ID: {override.learnerId}</p>
                              ) : null}
                              <p className="text-sm font-semibold leading-6 text-[var(--lx-ink)]">
                                {note}
                              </p>
                              {override.response?.recommendedAction &&
                              override.response.recommendedAction !== note ? (
                                <p className="text-xs text-[var(--lx-muted)]">
                                  Action: {override.response.recommendedAction}
                                </p>
                              ) : null}
                            </div>

                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={isBusy}
                              disabled={Boolean(busyId)}
                              onClick={() => void resolveOverride(override)}
                            >
                              Mark Resolved
                            </Button>
                          </div>

                          <div className="mt-3">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lx-canvas)]">
                              <div
                                className="h-full rounded-full bg-[var(--lx-secondary)] transition-all"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
