"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  CohortL1VarietyKey,
  CohortPhonemicCell,
  CohortPhonemicHeatmapReport,
  CourseInstructionalIntelligenceV1,
  LearnTeacherInstructionalRosterV1,
} from "@lurexa/types";
import { AuthService } from "@lurexa/backend";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { TeacherWorkspaceBanner } from "../components/TeacherWorkspaceBanner";
import { ThinkingBubblesPanel } from "../components/ThinkingBubblesPanel";
import { getEcosystemUrl } from "@lurexa/config/domains";

type AuthUser = NonNullable<Parameters<Parameters<typeof AuthService.onUserChanged>[0]>[0]>;
type EnrollmentLearner = { learnerId: string; displayName: string; enrolled: boolean; enrollmentStatus: "active" | "withdrawn" | "completed" | null };
type EnrollmentManagement = { contractVersion: "1"; organizationId: string; courseId: string; courseTitle: string; learners: EnrollmentLearner[] };
type L1FilterOption = "all" | "es-DO" | "es-PR" | "es-MX" | "es-CO";

const teachGrowthPlanUrl = getEcosystemUrl("teach", "/growth-plan");

const L1_FILTER_OPTIONS: ReadonlyArray<{ value: L1FilterOption; label: string }> = [
  { value: "all", label: "All Varieties" },
  { value: "es-DO", label: "Dominican (es-DO)" },
  { value: "es-PR", label: "Puerto Rican (es-PR)" },
  { value: "es-MX", label: "Mexican (es-MX)" },
  { value: "es-CO", label: "Colombian (es-CO)" },
];

const L1_SEGMENTS: ReadonlyArray<{
  key: CohortL1VarietyKey;
  shortLabel: string;
  barClass: string;
}> = [
  { key: "es-DO", shortLabel: "es-DO", barClass: "bg-[var(--lx-primary)]" },
  { key: "es-PR", shortLabel: "es-PR", barClass: "bg-[var(--lx-secondary)]" },
  { key: "es-MX", shortLabel: "es-MX", barClass: "bg-[var(--lx-accent)]" },
  { key: "es-CO", shortLabel: "es-CO", barClass: "bg-[var(--lx-success)]" },
  { key: "other", shortLabel: "Other", barClass: "bg-[var(--lx-muted)]" },
];

function severityPresentation(severity: CohortPhonemicCell["severity"]): {
  label: string;
  badgeVariant: "warning" | "success";
  badgeClassName: string;
  barClassName: string;
} {
  if (severity === "priority") {
    return {
      label: "Priority",
      badgeVariant: "warning",
      badgeClassName:
        "!bg-[var(--lx-destructive-surface)] !text-[var(--lx-destructive)] !border-[var(--lx-destructive)]/25",
      barClassName: "bg-[var(--lx-destructive)]",
    };
  }
  if (severity === "moderate") {
    return {
      label: "Moderate",
      badgeVariant: "warning",
      badgeClassName: "",
      barClassName: "bg-[var(--lx-warning)]",
    };
  }
  return {
    label: "Low",
    badgeVariant: "success",
    badgeClassName: "",
    barClassName: "bg-[var(--lx-success)]",
  };
}

async function authenticatedJson<T>(user: AuthUser, url: string, init?: RequestInit): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(url, { ...init, headers: { ...(init?.headers ?? {}), authorization: `Bearer ${token}` }, cache: "no-store" });
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Unable to load teacher workspace data.");
  return body;
}

export default function TeacherInsightsPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [roster, setRoster] = useState<LearnTeacherInstructionalRosterV1 | null>(null);
  const [courseId, setCourseId] = useState("");
  const [intelligence, setIntelligence] = useState<CourseInstructionalIntelligenceV1 | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentManagement | null>(null);
  const [heatmap, setHeatmap] = useState<CohortPhonemicHeatmapReport | null>(null);
  const [l1Filter, setL1Filter] = useState<L1FilterOption>("all");
  const [loadingHeatmap, setLoadingHeatmap] = useState(false);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingLearnerId, setSavingLearnerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedCourse = useMemo(() => roster?.courses.find((course) => course.courseId === courseId) ?? null, [roster, courseId]);

  const loadHeatmap = useCallback(
    async (
      activeUser: AuthUser,
      organizationId: string,
      selectedCourseId: string,
      activeL1Filter: L1FilterOption,
    ) => {
      setLoadingHeatmap(true);
      setHeatmapError(null);
      try {
        const params = new URLSearchParams({
          organizationId,
          courseId: selectedCourseId,
        });
        if (activeL1Filter !== "all") {
          params.set("l1Filter", activeL1Filter);
        }
        const data = await authenticatedJson<{ heatmap: CohortPhonemicHeatmapReport }>(
          activeUser,
          `/api/teacher/phonemic-heatmap?${params.toString()}`,
        );
        setHeatmap(data.heatmap);
      } catch (caught) {
        setHeatmap(null);
        setHeatmapError(
          caught instanceof Error ? caught.message : "Unable to load course phonemic heatmap.",
        );
      } finally {
        setLoadingHeatmap(false);
      }
    },
    [],
  );

  const loadCourse = useCallback(async (activeUser: AuthUser, organizationId: string, selectedCourseId: string) => {
    const params = new URLSearchParams({ organizationId, courseId: selectedCourseId });
    const [nextIntelligence, nextEnrollment] = await Promise.all([
      authenticatedJson<CourseInstructionalIntelligenceV1>(activeUser, `/api/teacher/course-intelligence?${params.toString()}`),
      authenticatedJson<EnrollmentManagement>(activeUser, `/api/teacher/enrollment?${params.toString()}`),
    ]);
    setIntelligence(nextIntelligence);
    setEnrollment(nextEnrollment);
  }, []);

  useEffect(() => AuthService.onUserChanged((activeUser) => {
    if (!activeUser) { router.replace("/login"); return; }
    setUser(activeUser);
    setLoading(true);
    setError(null);
    void authenticatedJson<LearnTeacherInstructionalRosterV1>(activeUser, "/api/teacher/roster")
      .then(async (nextRoster) => {
        setRoster(nextRoster);
        const first = nextRoster.courses[0] ?? null;
        setCourseId(first?.courseId ?? "");
        if (first) await loadCourse(activeUser, first.organizationId, first.courseId);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load authorized teacher intelligence."))
      .finally(() => setLoading(false));
  }), [loadCourse, router]);

  useEffect(() => {
    if (!user || !selectedCourse) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) {
        void loadHeatmap(user, selectedCourse.organizationId, selectedCourse.courseId, l1Filter);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [l1Filter, loadHeatmap, selectedCourse, user]);

  async function changeCourse(nextCourseId: string) {
    setCourseId(nextCourseId);
    setIntelligence(null);
    setEnrollment(null);
    setHeatmap(null);
    if (!user || !roster) return;
    const course = roster.courses.find((item) => item.courseId === nextCourseId);
    if (!course) return;
    setLoading(true);
    setError(null);
    try { await loadCourse(user, course.organizationId, course.courseId); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load this course."); }
    finally { setLoading(false); }
  }

  async function updateEnrollment(learner: EnrollmentLearner) {
    if (!user || !selectedCourse) return;
    setSavingLearnerId(learner.learnerId);
    setError(null);
    try {
      await authenticatedJson(user, "/api/teacher/enrollment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: selectedCourse.organizationId, courseId: selectedCourse.courseId, learnerId: learner.learnerId, action: learner.enrolled ? "withdraw" : "enroll" }),
      });
      await loadCourse(user, selectedCourse.organizationId, selectedCourse.courseId);
      const nextRoster = await authenticatedJson<LearnTeacherInstructionalRosterV1>(user, "/api/teacher/roster");
      setRoster(nextRoster);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update enrollment."); }
    finally { setSavingLearnerId(null); }
  }

  return <>
    <TeacherWorkspaceBanner
      title="Course intelligence & enrollment"
      subtitle="Operate student learning from exact-course authorization. Core owns enrollment; Mind-derived signals stay aggregate until you deliberately open an individual learner view."
      breadcrumbs={[{ label: "Dashboard", href: "/teacher/dashboard" }, { label: "Insights" }]}
      actions={
        <>
          <Button variant="secondary" onClick={() => router.push("/teacher/students")}>Individual learners</Button>
          <a href={teachGrowthPlanUrl} rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-sm font-extrabold text-violet-800">Develop yourself in Teach ↗</a>
        </>
      }
    />
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">

    {roster?.courses.length ? <Card title="Authorized course" subtitle="Only courses covered by your current qualification and institutional teaching authorization appear here."><select aria-label="Authorized course" value={courseId} onChange={(event) => void changeCourse(event.target.value)} className="min-h-12 w-full max-w-xl rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 text-base sm:text-sm font-bold text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">{roster.courses.map((course) => <option key={course.courseId} value={course.courseId}>{course.courseTitle}</option>)}</select></Card> : null}

    {loading ? <div role="status" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 text-sm font-bold text-[var(--lx-muted)]">Loading exact-course intelligence…</div> : null}
    {error ? <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-7 text-sm font-bold text-rose-800">{error}</div> : null}
    {!loading && !error && roster && roster.courses.length === 0 ? (
      <Card
        title="No authorized courses yet"
        subtitle="Delegated course intelligence requires an active Core teaching authorization."
      >
        <p className="text-sm leading-6 text-[var(--lx-muted)]">
          If you own or teach a class, verify that your organization teaching authorization is active in Lurexa Core. Until then, learner progress and phonemic heatmaps remain intentionally hidden.
        </p>
      </Card>
    ) : null}

    {intelligence ? <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card title="Enrolled"><b className="text-3xl text-indigo-700">{intelligence.enrollment.total}</b></Card>
        <Card title="Participating"><b className="text-3xl text-blue-700">{intelligence.enrollment.participating}</b></Card>
        <Card title="Not started"><b className="text-3xl text-amber-700">{intelligence.enrollment.notStarted}</b></Card>
        <Card title="Active · 14 days"><b className="text-3xl text-emerald-700">{intelligence.enrollment.active14d}</b></Card>
        <Card title="Average completion"><b className="text-3xl text-violet-700">{intelligence.progress.averagePercent === null ? "—" : `${intelligence.progress.averagePercent}%`}</b></Card>
      </section>

      <Card title="Instructional focus" subtitle="Aggregate governed Knowledge Object signals—not automated learner judgments.">
        <div className="grid gap-3 md:grid-cols-2">{intelligence.focusSignals.length ? intelligence.focusSignals.map((signal) => <div key={signal.knowledgeObjectId} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm capitalize text-[var(--lx-ink)]">{signal.label}</b><Badge variant={signal.signal === "watch" ? "warning" : "default"}>{signal.signal}</Badge></div><p className="mt-2 text-xs text-[var(--lx-muted)]">Governed evidence references from {signal.learnerCount} enrolled learner{signal.learnerCount === 1 ? "" : "s"}.</p></div>) : <p className="text-sm text-[var(--lx-muted)]">No governed Knowledge Object signals are available for this course yet.</p>}</div>
        <p className="mt-5 rounded-2xl bg-indigo-50 p-4 text-sm leading-6 text-indigo-900"><b>Suggested instructional action:</b> {intelligence.recommendation}</p>
      </Card>

      <aside className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-xs leading-6 text-indigo-900"><b>Privacy boundary:</b> {intelligence.privacyBoundary}</aside>
    </> : null}

    {selectedCourse ? (
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <Card
            title="Cohort Phonemic Heatmap"
            subtitle="Live contrastive L1-to-English spoken evidence for this course. Guides communicative intelligibility and spoken confidence — never accent erasure."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {heatmap ? (
                  <Badge variant="info">
                    {heatmap.totalLearnersEvaluated} learner{heatmap.totalLearnersEvaluated === 1 ? "" : "s"}
                  </Badge>
                ) : null}
                {user ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    isLoading={loadingHeatmap}
                    onClick={() => void loadHeatmap(user, selectedCourse.organizationId, selectedCourse.courseId, l1Filter)}
                  >
                    Refresh
                  </Button>
                ) : null}
              </div>
            }
          >
            <div className="space-y-5">
              <div
                role="group"
                aria-label="Filter course phonemic heatmap by L1 variety"
                className="flex flex-wrap items-center gap-2 border-b border-[var(--lx-border)] pb-4"
              >
                {L1_FILTER_OPTIONS.map((option) => {
                  const active = l1Filter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setL1Filter(option.value)}
                      className={`min-h-9 rounded-full border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                        active
                          ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white"
                          : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)] hover:border-[var(--lx-secondary)]/50"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {heatmapError ? (
                <p role="alert" className="rounded-2xl border border-[var(--lx-destructive)]/25 bg-[var(--lx-destructive-surface)] p-4 text-sm font-medium text-[var(--lx-destructive)]">
                  {heatmapError}
                </p>
              ) : null}

              {loadingHeatmap && !heatmap ? (
                <div role="status" className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-sm font-semibold text-[var(--lx-muted)]">
                  Loading course phonemic heatmap…
                </div>
              ) : heatmap && heatmap.totalLearnersEvaluated === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-1.5">
                  <p className="text-sm font-bold text-[var(--lx-ink)]">
                    No live spoken or phonemic evidence recorded for this course cohort yet.
                  </p>
                  <p className="text-xs leading-5 text-[var(--lx-muted)]">
                    Once enrolled learners record speaking tasks or phonetic diagnostics{l1Filter !== "all" ? ` for ${l1Filter}` : ""}, contrastive patterns and recommended teacher moves will appear here automatically.
                  </p>
                </div>
              ) : heatmap ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {heatmap.cells.map((cell) => {
                    const meta = severityPresentation(cell.severity);
                    const totalL1 = Object.values(cell.l1Breakdown).reduce((sum, count) => sum + count, 0);
                    return (
                      <article
                        key={cell.patternKey}
                        className="flex flex-col justify-between rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--lx-primary)]">
                              {cell.ipaContrast}
                            </span>
                            <Badge variant={meta.badgeVariant} className={meta.badgeClassName}>
                              {meta.label}
                            </Badge>
                          </div>

                          <div>
                            <h4 className="text-sm font-bold text-[var(--lx-ink)]">{cell.label}</h4>
                            <p className="mt-0.5 text-xs text-[var(--lx-muted)]">
                              {cell.prevalencePercent}% prevalence · {cell.affectedLearnerCount} learner
                              {cell.affectedLearnerCount === 1 ? "" : "s"} · Intelligibility{" "}
                              <strong className="text-[var(--lx-ink)]">
                                {cell.avgIntelligibilityScore > 0 ? `${cell.avgIntelligibilityScore}/100` : "—"}
                              </strong>
                            </p>
                          </div>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                            <div
                              className={`h-full rounded-full ${meta.barClassName}`}
                              style={{ width: `${Math.max(0, Math.min(100, cell.prevalencePercent))}%` }}
                            />
                          </div>

                          {totalL1 > 0 ? (
                            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--lx-surface)]">
                              {L1_SEGMENTS.map((segment) => {
                                const count = cell.l1Breakdown[segment.key] ?? 0;
                                if (count <= 0) return null;
                                return (
                                  <div
                                    key={segment.key}
                                    title={`${segment.shortLabel}: ${count}`}
                                    className={`h-full ${segment.barClass}`}
                                    style={{ width: `${(count / totalL1) * 100}%` }}
                                  />
                                );
                              })}
                            </div>
                          ) : null}

                          <div className="flex flex-wrap gap-1">
                            {cell.exampleWords.slice(0, 4).map((word) => (
                              <span
                                key={word}
                                className="rounded-md border border-[var(--lx-border)] bg-[var(--lx-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--lx-ink)]"
                              >
                                {word}
                              </span>
                            ))}
                          </div>
                        </div>

                        <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-xs leading-5 text-[var(--lx-muted)]">
                          <strong className="text-[var(--lx-ink)]">Teacher move:</strong> {cell.recommendedTeacherMove}
                        </p>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5">
          <ThinkingBubblesPanel
            organizationId={selectedCourse.organizationId}
            courseId={selectedCourse.courseId}
          />
        </div>
      </div>
    ) : null}

    {enrollment ? <Card title="Course enrollment" subtitle="Students can be enrolled before they ever generate progress. Withdrawing preserves the enrollment record and history.">
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><caption className="sr-only">Course enrollment roster</caption><thead className="border-y border-[var(--lx-border)] bg-[var(--lx-canvas)] text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]"><tr><th scope="col" className="px-4 py-3">Learner</th><th scope="col" className="px-4 py-3">Course state</th><th scope="col" className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-[var(--lx-border)]">{enrollment.learners.map((learner) => <tr key={learner.learnerId}><th scope="row" className="px-4 py-4 font-bold text-[var(--lx-ink)]">{learner.displayName}</th><td className="px-4 py-4"><Badge variant={learner.enrolled ? "success" : learner.enrollmentStatus === "withdrawn" ? "warning" : "default"}>{learner.enrolled ? "Enrolled" : learner.enrollmentStatus === "withdrawn" ? "Withdrawn" : "Not enrolled"}</Badge></td><td className="px-4 py-4 text-right"><Button size="sm" variant={learner.enrolled ? "secondary" : "primary"} disabled={savingLearnerId === learner.learnerId} onClick={() => void updateEnrollment(learner)}>{savingLearnerId === learner.learnerId ? "Saving…" : learner.enrolled ? "Withdraw" : "Enroll"}</Button></td></tr>)}</tbody></table></div>
    </Card> : null}
    </div>
  </>;
}
