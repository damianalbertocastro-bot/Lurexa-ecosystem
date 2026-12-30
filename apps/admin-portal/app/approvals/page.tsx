"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import type { Course, EducatorProfile } from "@lurexa/types";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

type AdminSession = {
  uid: string;
  email: string | null;
  scope: "super_admin" | "institution_admin" | "denied";
  isSuperAdmin: boolean;
  canAccessPlatformOps: boolean;
  canAccessApprovals: boolean;
  institutionAdminOrgs: Array<{ id: string; name: string; role: string }>;
};

type TeachQueue = {
  scope: "super_admin" | "institution_admin";
  organizations: Array<{ id: string; name: string }>;
  pending: EducatorProfile[];
  approved: EducatorProfile[];
  rejected: EducatorProfile[];
};

type CourseQueueItem = {
  course: Course;
  organizationName: string;
  moduleCount: number;
  lessonCount: number;
  lessonTitles: string[];
};

type CourseQueue = {
  scope: "super_admin" | "institution_admin";
  organizations: Array<{ id: string; name: string }>;
  pending: CourseQueueItem[];
  changesRequested: CourseQueueItem[];
  published: CourseQueueItem[];
};

export default function AdminApprovalsPage() {
  const router = useRouter();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [teachQueue, setTeachQueue] = useState<TeachQueue | null>(null);
  const [courseQueue, setCourseQueue] = useState<CourseQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [mainTab, setMainTab] = useState<"teach" | "courses">("teach");
  const [teachFilter, setTeachFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [courseFilter, setCourseFilter] = useState<"pending" | "changesRequested" | "published">("pending");
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<EducatorProfile | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [changesTarget, setChangesTarget] = useState<CourseQueueItem | null>(null);
  const [changesNotes, setChangesNotes] = useState("");

  const loadQueues = useCallback(async () => {
    setError(null);
    try {
      const [sessionRes, teachRes, courseRes] = await Promise.all([
        authenticatedFetch("/api/admin/session"),
        authenticatedFetch("/api/admin/approvals/teach"),
        authenticatedFetch("/api/admin/approvals/courses"),
      ]);

      const sessionBody = (await sessionRes.json().catch(() => ({}))) as AdminSession & { error?: string };
      if (!sessionRes.ok || !sessionBody.canAccessApprovals) {
        router.replace("/login");
        return;
      }
      setSession(sessionBody);

      if (teachRes.ok) {
        setTeachQueue((await teachRes.json()) as TeachQueue);
      } else {
        const body = (await teachRes.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "Unable to load Teach access requests.");
      }

      if (courseRes.ok) {
        setCourseQueue((await courseRes.json()) as CourseQueue);
      } else {
        const body = (await courseRes.json().catch(() => ({}))) as { error?: string };
        setError((prev) => prev || body.error || "Unable to load course approval queue.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load approval queues.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        setLoading(false);
        router.replace("/login");
        return;
      }
      void loadQueues();
    });
  }, [loadQueues, router]);

  useEffect(() => {
    if (!rejectTarget && !changesTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRejectTarget(null);
        setRejectReason("");
        setChangesTarget(null);
        setChangesNotes("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rejectTarget, changesTarget]);

  async function handleTeachDecision(targetUserId: string, action: "approve" | "reject", reason?: string) {
    setBusyId(targetUserId);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await authenticatedFetch("/api/admin/approvals/teach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, targetUserId, ...(reason ? { reason } : {}) }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Failed to update Teach request.");
      setStatusMessage(action === "approve" ? "Educator access approved." : "Educator request rejected.");
      setRejectTarget(null);
      setRejectReason("");
      await loadQueues();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to update Teach request.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCourseDecision(courseId: string, action: "approve" | "request_changes", reviewNotes?: string) {
    if (action === "request_changes" && (reviewNotes ?? "").trim().length < 5) {
      setError("Please include actionable feedback (at least 5 characters) when requesting changes.");
      return;
    }
    setBusyId(courseId);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await authenticatedFetch("/api/admin/approvals/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          courseId,
          ...(reviewNotes?.trim() ? { reviewNotes: reviewNotes.trim() } : {}),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Failed to review course.");
      setStatusMessage(
        action === "approve"
          ? "Course approved and published to learners."
          : "Changes requested — the teacher will see your feedback inside Learn Course Builder.",
      );
      setChangesTarget(null);
      setChangesNotes("");
      await loadQueues();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to review course.");
    } finally {
      setBusyId(null);
    }
  }

  async function signOut() {
    await AuthService.logout();
    router.replace("/login");
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-muted)]"
      >
        Loading approval queues…
      </div>
    );
  }

  const isSuperAdmin = session?.scope === "super_admin" && Boolean(session?.canAccessPlatformOps);
  const orgBadgeLabel = isSuperAdmin
    ? "Superadmin"
    : session?.institutionAdminOrgs.length
      ? `Institution Admin · ${session.institutionAdminOrgs.map((o) => o.name).join(", ")}`
      : "Platform Approvals Reviewer";
  const teachPendingCount = teachQueue?.pending.length ?? 0;
  const coursePendingCount = courseQueue?.pending.length ?? 0;

  const visibleTeachList =
    teachFilter === "pending"
      ? teachQueue?.pending ?? []
      : teachFilter === "approved"
        ? teachQueue?.approved ?? []
        : teachQueue?.rejected ?? [];

  const visibleCourseList =
    courseFilter === "pending"
      ? courseQueue?.pending ?? []
      : courseFilter === "changesRequested"
        ? courseQueue?.changesRequested ?? []
        : courseQueue?.published ?? [];

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      <section className="border-b border-[var(--lx-border)] bg-[var(--lx-surface-tint)]">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href={isSuperAdmin ? "/dashboard" : "/approvals"}
              className="rounded-xl"
              aria-label="Lurexa Admin Approvals"
            >
              <ProductMark product="admin" />
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isSuperAdmin ? "info" : "success"}>{orgBadgeLabel}</Badge>
              {isSuperAdmin ? (
                <>
                  <Link href="/dashboard" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Overview
                  </Link>
                  <Link href="/approvals" className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white">
                    Approvals
                  </Link>
                  <Link href="/users" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Users &amp; Profiles
                  </Link>
                  <Link href="/educators" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Educators
                  </Link>
                  <Link href="/educators/review" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Educator Review
                  </Link>
                  <Link href="/tools" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Ecosystem Tools
                  </Link>
                  <Link href="/data-management" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-destructive-text)] hover:bg-[var(--lx-destructive-surface)]">
                    Master Deletion
                  </Link>
                  <Link href="/billing" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Billing &amp; Licenses
                  </Link>
                  <Link href="/profile" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                    Profile
                  </Link>
                </>
              ) : (
                <Link href="/approvals" className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white">
                  Approvals
                </Link>
              )}

              <div className="flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1 shadow-2xs">
                <LanguageSelector variant="segmented" compact />
                <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
                <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
                <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
                <EcosystemDropdown currentApp="admin" compact className="border-0 bg-transparent shadow-none" />
              </div>

              <Button
                type="button"
                onClick={() => void signOut()}
                className="min-h-10 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-extrabold text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)]"
              >
                Sign out
              </Button>
            </div>
          </header>

          <div className="mt-8 space-y-2 pb-4 max-w-2xl">
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[var(--lx-primary-text)]">
              {isSuperAdmin ? "PLATFORM APPROVALS QUEUE" : "SCOPED INSTITUTION APPROVALS"}
            </p>
            <h1 className="text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)] sm:text-4xl">
              Teach Access &amp; Course Approvals
            </h1>
            <p className="text-sm leading-relaxed text-[var(--lx-muted)]">
              {isSuperAdmin
                ? "Review educator access requests and teacher-created courses across the platform and independent educators."
                : "Your access is strictly scoped to Teach access requests and courses belonging to your institution. Self-approval is disabled."}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
        {statusMessage ? (
          <div role="status" className="rounded-2xl border border-[var(--lx-success)] bg-[var(--lx-success-surface)] p-4 text-xs font-bold text-[var(--lx-success-text)]">
            {statusMessage}
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-xs font-bold text-[var(--lx-destructive-text)]">
            {error}
          </div>
        ) : null}

        {/* Main Queue Switcher */}
        <div role="tablist" aria-label="Approval queues" className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-1.5 gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={mainTab === "teach"}
              onClick={() => setMainTab("teach")}
              className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                mainTab === "teach"
                  ? "bg-[var(--lx-primary)] text-white"
                  : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
              }`}
            >
              Teach Access Requests ({teachPendingCount} pending)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mainTab === "courses"}
              onClick={() => setMainTab("courses")}
              className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                mainTab === "courses"
                  ? "bg-[var(--lx-primary)] text-white"
                  : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
              }`}
            >
              Course Approvals ({coursePendingCount} pending)
            </button>
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={() => void loadQueues()}>
            Refresh Queues
          </Button>
        </div>

        {/* Teach Access Requests Tab */}
        {mainTab === "teach" ? (
          <section role="tabpanel" className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--lx-border)] pb-4">
              {(["pending", "approved", "rejected"] as const).map((status) => {
                const count =
                  status === "pending"
                    ? teachQueue?.pending.length ?? 0
                    : status === "approved"
                      ? teachQueue?.approved.length ?? 0
                      : teachQueue?.rejected.length ?? 0;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setTeachFilter(status)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-black capitalize transition ${
                      teachFilter === status
                        ? "bg-[var(--lx-primary)] text-white"
                        : "bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                    }`}
                  >
                    {status} ({count})
                  </button>
                );
              })}
            </div>

            {visibleTeachList.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--lx-muted)]">
                No {teachFilter} Teach access requests in your queue.
              </p>
            ) : (
              <div className="space-y-4">
                {visibleTeachList.map((req) => (
                  <article
                    key={req.userId}
                    className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-black text-[var(--lx-ink)]">{req.displayName}</h2>
                        <Badge
                          variant={
                            req.status === "approved"
                              ? "success"
                              : req.status === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {req.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--lx-muted)]">
                        {req.email ? <><strong className="text-[var(--lx-ink)]">{req.email}</strong> · </> : null}
                        {req.accessRequest?.submittedAt
                          ? `Submitted ${new Date(req.accessRequest.submittedAt).toLocaleString()}`
                          : `Updated ${new Date(req.updatedAt).toLocaleDateString()}`}
                      </p>

                      {req.accessRequest ? (
                        <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3.5 text-xs space-y-1.5">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--lx-muted)]">
                            <span>Type: <strong className="text-[var(--lx-ink)] capitalize">{String(req.accessRequest.applicantType ?? "educator").replace(/_/g, " ")}</strong></span>
                            <span>Institution: <strong className="text-[var(--lx-ink)]">{req.accessRequest.targetOrganizationName || "Independent"}</strong></span>
                            <span>Target Approver: <strong className="text-[var(--lx-ink)]">{req.accessRequest.targetApproverLabel}</strong></span>
                          </div>
                          <p className="text-[var(--lx-ink)]"><strong className="text-[var(--lx-muted)]">Teaching Context:</strong> {req.accessRequest.teachingContext}</p>
                          {req.accessRequest.classesSummary ? (
                            <p className="text-[var(--lx-ink)]"><strong className="text-[var(--lx-muted)]">Classes:</strong> {req.accessRequest.classesSummary}</p>
                          ) : null}
                          <p className="text-[var(--lx-ink)]"><strong className="text-[var(--lx-muted)]">Motivation:</strong> {req.accessRequest.motivation}</p>
                        </div>
                      ) : null}

                      {req.rejectionReason ? (
                        <p className="text-xs font-semibold text-[var(--lx-destructive-text)]">
                          Rejection reason: {req.rejectionReason}
                        </p>
                      ) : null}
                    </div>

                    {req.status === "pending_approval" ? (
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={busyId === req.userId}
                          onClick={() => void handleTeachDecision(req.userId, "approve")}
                        >
                          {busyId === req.userId ? "Saving…" : "Approve"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={busyId === req.userId}
                          onClick={() => setRejectTarget(req)}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* Course Approvals Tab */
          <section role="tabpanel" className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--lx-border)] pb-4">
              {([
                ["pending", "Pending Approval", courseQueue?.pending.length ?? 0],
                ["changesRequested", "Changes Requested", courseQueue?.changesRequested.length ?? 0],
                ["published", "Published", courseQueue?.published.length ?? 0],
              ] as const).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCourseFilter(key)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                    courseFilter === key
                      ? "bg-[var(--lx-primary)] text-white"
                      : "bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>

            {visibleCourseList.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--lx-muted)]">
                No courses in this queue.
              </p>
            ) : (
              <div className="space-y-4">
                {visibleCourseList.map((item) => {
                  const expanded = expandedCourseId === item.course.id;
                  return (
                    <article
                      key={item.course.id}
                      className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-black text-[var(--lx-ink)]">{item.course.title}</h2>
                            <Badge
                              variant={
                                item.course.status === "published"
                                  ? "success"
                                  : item.course.status === "changes_requested"
                                    ? "danger"
                                    : "info"
                              }
                            >
                              {item.course.status.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="text-xs text-[var(--lx-muted)]">{item.course.description}</p>
                          <p className="text-[11px] text-[var(--lx-muted)]">
                            Institution: <strong className="text-[var(--lx-ink)]">{item.organizationName}</strong>
                            {" · "}Modules: <strong className="text-[var(--lx-ink)]">{item.moduleCount}</strong>
                            {" · "}Lessons: <strong className="text-[var(--lx-ink)]">{item.lessonCount}</strong>
                            {item.course.submittedByName ? (
                              <> · Submitted by: <strong className="text-[var(--lx-ink)]">{item.course.submittedByName}</strong></>
                            ) : null}
                          </p>
                          {item.course.submissionNotes ? (
                            <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-2.5 text-xs text-[var(--lx-ink)]">
                              <strong className="text-[var(--lx-muted)]">Author Notes:</strong> {item.course.submissionNotes}
                            </p>
                          ) : null}
                          {item.course.reviewNotes ? (
                            <p className="text-xs font-semibold text-[var(--lx-muted)]">
                              Latest Review Note: {item.course.reviewNotes}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setExpandedCourseId(expanded ? null : item.course.id)}
                          >
                            {expanded ? "Hide Lessons" : `View Lessons (${item.lessonCount})`}
                          </Button>
                          {item.course.status !== "published" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={busyId === item.course.id}
                              onClick={() => void handleCourseDecision(item.course.id, "approve")}
                            >
                              {busyId === item.course.id ? "Publishing…" : "Approve & Publish"}
                            </Button>
                          ) : null}
                          {item.course.status !== "changes_requested" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={busyId === item.course.id}
                              onClick={() => setChangesTarget(item)}
                            >
                              Request Changes
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      {expanded ? (
                        <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
                          <p className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-muted)] mb-2">
                            Course Lessons
                          </p>
                          {item.lessonTitles.length === 0 ? (
                            <p className="text-xs text-[var(--lx-muted)]">No lessons found.</p>
                          ) : (
                            <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--lx-ink)]">
                              {item.lessonTitles.map((title, idx) => (
                                <li key={`${item.course.id}-${idx}`}>{title}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Reject Teach Request Modal */}
      {rejectTarget ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => { setRejectTarget(null); setRejectReason(""); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-teach-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4 shadow-2xl"
          >
            <h2 id="reject-teach-title" className="text-lg font-black text-[var(--lx-ink)]">
              Reject Teach Request: {rejectTarget.displayName}
            </h2>
            <label className="block text-xs font-bold text-[var(--lx-ink)]">
              Reason (shown to applicant)
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Please confirm your active teaching cohort with your campus coordinator."
                className="mt-1.5 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => { setRejectTarget(null); setRejectReason(""); }}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busyId === rejectTarget.userId}
                onClick={() => void handleTeachDecision(rejectTarget.userId, "reject", rejectReason)}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Course Changes Modal */}
      {changesTarget ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => { setChangesTarget(null); setChangesNotes(""); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="request-changes-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4 shadow-2xl"
          >
            <h2 id="request-changes-title" className="text-lg font-black text-[var(--lx-ink)]">
              Request Changes: {changesTarget.course.title}
            </h2>
            <label className="block text-xs font-bold text-[var(--lx-ink)]">
              Actionable Feedback * (min 5 characters)
              <textarea
                rows={3}
                value={changesNotes}
                onChange={(e) => setChangesNotes(e.target.value)}
                required
                placeholder="e.g. Add a listening check in Module 1 and align vocabulary to A2."
                className="mt-1.5 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => { setChangesTarget(null); setChangesNotes(""); }}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busyId === changesTarget.course.id || changesNotes.trim().length < 5}
                onClick={() => void handleCourseDecision(changesTarget.course.id, "request_changes", changesNotes)}
              >
                Send Feedback
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
