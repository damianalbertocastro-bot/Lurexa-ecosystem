"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { ProgressBar } from "@lurexa/ui/ProgressBar";
import { AuthService, type AuthenticatedUser } from "@lurexa/backend";
import type {
  AdaptiveLearningPathV1,
  CefrLevel,
  Course,
  LearnerPulseProjectionV1,
  LearnerRecommendationAction,
  Lesson,
  MemoryThreadV1,
  MindTraceV1,
  NextLearningAction,
} from "@lurexa/types";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { CoachPracticeCard } from "./components/CoachPracticeCard";
import { DashboardGreetingHeader } from "./components/DashboardGreetingHeader";
import { DashboardTourModal } from "./components/DashboardTourModal";
import { FutureEducatorBridgeCard } from "./components/FutureEducatorBridgeCard";
import { MilestoneAchievementsCard } from "./components/MilestoneAchievementsCard";
import { SignatureExperiencePanel } from "./components/SignatureExperiencePanel";
import { SpecializedTracksCard } from "./components/SpecializedTracksCard";
import {
  UniversalLearnerModelCard,
  type LearnerContextDashboardPayload,
} from "./components/UniversalLearnerModelCard";
import { VisualStreakTracker } from "./components/VisualStreakTracker";

interface LearnerCourseSummary {
  course: Course;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
  nextLesson: Lesson | null;
}

interface LearnerGamificationSummary {
  streakDays: number;
  totalPoints: number;
  lastActivityAt: string | null;
}

interface LearnerPlacementSummary {
  completed: boolean;
  estimatedLevel?: string;
  overallScorePercent?: number;
  completedAt?: string;
  recommendedCourseId?: string;
  recommendedStartingPoint?: string;
}

interface LearnerDashboardSummary {
  courses: LearnerCourseSummary[];
  gamification: LearnerGamificationSummary;
  nextStep: LearnerRecommendationAction | null;
  placement?: LearnerPlacementSummary | null;
  cefrLevel?: string;
}

interface GovernedIntelligenceState {
  pulse: LearnerPulseProjectionV1 | null;
  mindTrace: MindTraceV1 | null;
  adaptivePath: AdaptiveLearningPathV1 | null;
  memoryThread: MemoryThreadV1 | null;
  learnerContext: LearnerContextDashboardPayload | null;
}

const EMPTY_INTELLIGENCE: GovernedIntelligenceState = {
  pulse: null,
  mindTrace: null,
  adaptivePath: null,
  memoryThread: null,
  learnerContext: null,
};

const VALID_CEFR_LEVELS: readonly CefrLevel[] = [
  "PRE_A1",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
];

const LEARNER_CONTEXT_URL =
  "/api/learner-context?domain=proficiency&domain=curriculum&domain=grammar&domain=vocabulary&domain=pronunciation&domain=fluency&domain=goal&domain=preference&domain=recommendation&includeSummary=1";

function toValidCefr(value: string | null | undefined): CefrLevel | null {
  return value && VALID_CEFR_LEVELS.includes(value as CefrLevel)
    ? (value as CefrLevel)
    : null;
}

function nextStepBadge(outcome: LearnerRecommendationAction["outcome"]): string {
  if (outcome === "continue") return "Continue";
  if (outcome === "retry") return "Retry";
  if (outcome === "targeted_practice") return "Targeted practice";
  return "Reinforce";
}

function nextActionSource(action: NextLearningAction): string {
  if (action.kind === "retrieval") return "Delayed retrieval";
  if (action.kind === "teacher_recommendation") return "Teacher guidance";
  if (action.kind === "mind_recommendation") return "Lurexa Mind";
  return "Curriculum sequence";
}

async function fetchGovernedJson<T>(url: string, fallbackError: string): Promise<T> {
  const response = await authenticatedFetch(url, { cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? fallbackError);
  }
  return (await response.json()) as T;
}

const TOUR_STORAGE_KEY = "lurexa_tour_seen";

export default function StudentDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [courses, setCourses] = useState<LearnerCourseSummary[]>([]);
  const [gamification, setGamification] = useState<LearnerGamificationSummary | null>(null);
  const [placement, setPlacement] = useState<LearnerPlacementSummary | null>(null);
  const [cefrLevel, setCefrLevel] = useState<CefrLevel | null>(null);
  const [nextAction, setNextAction] = useState<NextLearningAction | null>(null);
  const [intelligence, setIntelligence] = useState<GovernedIntelligenceState>(EMPTY_INTELLIGENCE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intelligenceError, setIntelligenceError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isTourOpen, setIsTourOpen] = useState(false);

  useEffect(() => {
    let lastRefreshAt = Date.now();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRefreshAt > 2000) {
        lastRefreshAt = Date.now();
        setReloadKey((current) => current + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (cancelled) return;
      setLoading(true);
      setError(null);
      setIntelligenceError(null);
      setCurrentUser(user);

      if (!user) {
        setCourses([]);
        setGamification(null);
        setPlacement(null);
        setCefrLevel(null);
        setNextAction(null);
        setIntelligence(EMPTY_INTELLIGENCE);
        setLoading(false);
        return;
      }

      const [
        dashboardResult,
        adaptationResult,
        pulseResult,
        traceResult,
        pathResult,
        threadResult,
        contextResult,
      ] = await Promise.allSettled([
        fetchGovernedJson<LearnerDashboardSummary>(
          "/api/learning?studentDashboard=1",
          "Unable to load your learning dashboard.",
        ),
        fetchGovernedJson<NextLearningAction>(
          "/api/learning/adaptation",
          "Unable to load adaptive next step.",
        ),
        fetchGovernedJson<LearnerPulseProjectionV1>(
          "/api/signature?projection=learner_pulse",
          "Unable to load Learner Pulse.",
        ),
        fetchGovernedJson<MindTraceV1>(
          "/api/signature?projection=mind_trace",
          "Unable to load MindTrace.",
        ),
        fetchGovernedJson<AdaptiveLearningPathV1>(
          "/api/signature?projection=adaptive_path",
          "Unable to load Adaptive Learning Path.",
        ),
        fetchGovernedJson<MemoryThreadV1>(
          "/api/signature?projection=memory_thread",
          "Unable to load Memory Thread.",
        ),
        fetchGovernedJson<LearnerContextDashboardPayload>(
          LEARNER_CONTEXT_URL,
          "Unable to load Learner Context.",
        ),
      ]);

      if (cancelled) return;

      let resolvedDashboard: LearnerDashboardSummary | null = null;
      if (dashboardResult.status === "fulfilled") {
        resolvedDashboard = dashboardResult.value;
        setCourses(resolvedDashboard.courses);
        setGamification(resolvedDashboard.gamification);
        setPlacement(resolvedDashboard.placement ?? null);
      } else {
        const reason = dashboardResult.reason;
        setCourses([]);
        setGamification(null);
        setPlacement(null);
        setError(reason instanceof Error ? reason.message : "Unable to load your learning dashboard.");
      }

      const nextIntelligence: GovernedIntelligenceState = {
        pulse: pulseResult.status === "fulfilled" ? pulseResult.value : null,
        mindTrace: traceResult.status === "fulfilled" ? traceResult.value : null,
        adaptivePath: pathResult.status === "fulfilled" ? pathResult.value : null,
        memoryThread: threadResult.status === "fulfilled" ? threadResult.value : null,
        learnerContext: contextResult.status === "fulfilled" ? contextResult.value : null,
      };
      setIntelligence(nextIntelligence);

      const projectionErrors = [pulseResult, traceResult, pathResult, contextResult].filter(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );
      if (projectionErrors.length === 4) {
        const firstReason = projectionErrors[0]?.reason;
        setIntelligenceError(
          firstReason instanceof Error ? firstReason.message : "Unable to sync Learner Model projections.",
        );
      } else {
        setIntelligenceError(null);
      }

      const serverCefr =
        toValidCefr(nextIntelligence.learnerContext?.context?.proficiency?.cefr)
        ?? toValidCefr(nextIntelligence.learnerContext?.summary?.proficiencyEstimate?.cefr)
        ?? toValidCefr(resolvedDashboard?.placement?.estimatedLevel)
        ?? (resolvedDashboard?.placement?.completed ? toValidCefr(resolvedDashboard?.cefrLevel) : null);
      setCefrLevel(serverCefr);

      if (adaptationResult.status === "fulfilled") {
        setNextAction(adaptationResult.value);
      } else if (resolvedDashboard?.nextStep) {
        setNextAction({ kind: "mind_recommendation", recommendation: resolvedDashboard.nextStep });
      } else {
        setNextAction(null);
      }

      try {
        const hasSeenTour = localStorage.getItem(TOUR_STORAGE_KEY);
        if (!hasSeenTour) {
          setIsTourOpen(true);
        }
      } catch {
        // LocalStorage might be inaccessible in some sandbox contexts
      }

      setLoading(false);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [reloadKey]);

  const recommendation = nextAction?.recommendation ?? null;
  const recommendationHref =
    recommendation?.courseId && recommendation.lessonId
      ? nextAction?.kind === "retrieval"
        ? `/learn/${recommendation.courseId}/${recommendation.lessonId}?retrieval=${encodeURIComponent(nextAction.scheduleId)}`
        : `/learn/${recommendation.courseId}/${recommendation.lessonId}`
      : null;

  const totalCompletedLessons = courses.reduce(
    (accum, item) => accum + item.completedLessons,
    0,
  );
  const hasCompletedCourse = courses.some(
    (c) => c.totalLessons > 0 && c.completedLessons >= c.totalLessons,
  );

  const placementCompleted = Boolean(
    placement?.completed
    || intelligence.learnerContext?.summary?.placementCompleted
    || intelligence.learnerContext?.context?.proficiency?.cefr,
  );

  const activityTimestamps = useMemo(() => {
    const combined = new Set<string>();
    for (const dateIso of intelligence.learnerContext?.summary?.practiceActivityDates ?? []) {
      combined.add(dateIso);
    }
    for (const event of intelligence.memoryThread?.events ?? []) {
      if (event.occurredAt) {
        combined.add(event.occurredAt);
      }
    }
    if (gamification?.lastActivityAt) {
      combined.add(gamification.lastActivityAt);
    }
    return [...combined];
  }, [intelligence.learnerContext, intelligence.memoryThread, gamification]);

  const resolvedCefrLevel = cefrLevel ?? placement?.estimatedLevel ?? null;
  const activeTierRaw = intelligence.learnerContext?.summary?.activeTier;
  const isUltraOrGuided = Boolean(
    typeof activeTierRaw === "string" && /^(ultra|guided)/i.test(activeTierRaw.trim()),
  );

  const microShadowingShareUrl = useMemo(() => {
    const learnUrl = resolveLurexaPublicUrls().learn;
    const streakSnippet =
      gamification && gamification.streakDays > 0
        ? ` (Day ${gamification.streakDays} streak!)`
        : "";
    const shareMessage = `I just finished my 60-Second Daily Micro-Shadowing in English on Lurexa Coach${streakSnippet}. Building clear, natural spoken English one minute a day: ${learnUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  }, [gamification]);

  const handleStartFirstLesson = () => {
    if (courses.length > 0 && courses[0]?.nextLesson) {
      router.push(`/learn/${courses[0].course.id}/${courses[0].nextLesson.id}`);
    } else {
      router.push("/placement");
    }
  };

  const handleRetryDashboard = () => {
    setReloadKey((current) => current + 1);
  };

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <DashboardGreetingHeader
          user={currentUser}
          streakDays={gamification?.streakDays ?? 0}
          totalPoints={gamification?.totalPoints ?? 0}
          onOpenTour={() => setIsTourOpen(true)}
        />

        {error ? (
          <div
            className="rounded-3xl border border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] p-6 text-sm text-[var(--lx-ink)] shadow-sm"
            role="alert"
          >
            <p className="font-bold text-[var(--lx-destructive)]">
              Your dashboard could not be loaded.
            </p>
            <p className="mt-1 text-[var(--lx-muted)]">{error}</p>
            <Button
              type="button"
              className="mt-4"
              variant="secondary"
              onClick={handleRetryDashboard}
            >
              Try again
            </Button>
          </div>
        ) : null}

        <SignatureExperiencePanel enabled={Boolean(currentUser)} />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <main id="main-content" tabIndex={-1} className="space-y-8 lg:col-span-2">
            {nextAction && recommendation && (
              <Card
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
                title="Recommended next step"
                subtitle={`${nextActionSource(nextAction)} · evidence-informed guidance`}
                action={<Badge variant="info">{nextStepBadge(recommendation.outcome)}</Badge>}
              >
                <div className="space-y-4 pt-2">
                  <div>
                    <p className="text-base font-bold text-[var(--color-brand-navy)]">
                      {recommendation.label}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[var(--lx-muted)]">
                      {recommendation.reason}
                    </p>
                  </div>
                  {recommendation.competencyIds?.length ? (
                    <p className="text-xs font-semibold text-[var(--lx-primary)]">
                      Focus: {recommendation.competencyIds.slice(0, 3).join(" · ")}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {recommendationHref ? (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => router.push(recommendationHref)}
                      >
                        {nextAction.kind === "retrieval"
                          ? "Retrieve now"
                          : "Use this next step"}
                      </Button>
                    ) : null}
                    <span className="text-xs text-[var(--lx-muted)]">
                      This is guidance, not a mastery or proficiency decision.
                    </span>
                  </div>
                </div>
              </Card>
            )}

            <UniversalLearnerModelCard
              pulse={intelligence.pulse}
              mindTrace={intelligence.mindTrace}
              adaptivePath={intelligence.adaptivePath}
              learnerContext={intelligence.learnerContext}
              cefrLevel={cefrLevel}
              placementCompleted={placementCompleted}
              loading={loading}
              error={intelligenceError}
              onRetry={handleRetryDashboard}
            />

            <section className="space-y-4" aria-labelledby="enrolled-courses-heading">
              <div className="flex items-center justify-between">
                <div>
                  <h2
                    id="enrolled-courses-heading"
                    className="text-xl font-black tracking-tight text-[var(--color-brand-navy)]"
                  >
                    Your Courses
                  </h2>
                  <p className="text-xs font-medium text-[var(--lx-muted)]">
                    Structured CEFR English pathways
                  </p>
                </div>
                <Badge variant="info">{courses.length} Active</Badge>
              </div>

              {loading ? (
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  className="grid grid-cols-1 gap-6 sm:grid-cols-2"
                >
                  {[0, 1].map((slot) => (
                    <div
                      key={slot}
                      className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm space-y-4"
                    >
                      <div className="h-5 w-44 animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                      <div className="h-3 w-full animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                      <div className="h-2 w-full animate-pulse rounded-full bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                      <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                    </div>
                  ))}
                  <span className="sr-only">Loading your learning paths...</span>
                </div>
              ) : courses.length === 0 ? (
                <Card
                  className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
                  title="Ready to begin your English journey?"
                >
                  <p className="mb-5 text-sm leading-relaxed text-[var(--lx-muted)]">
                    Take the 3-minute diagnostic placement to discover your starting CEFR level, or begin immediately with English A1 Foundations.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" variant="primary" onClick={() => router.push("/placement")}>
                      🎯 Take 3-Min Placement Test
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => router.push("/onboarding")}>
                      Start A1 Foundations →
                    </Button>
                  </div>
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {courses.map(
                    ({
                      course,
                      completedLessons,
                      totalLessons,
                      progressPercent,
                      nextLesson,
                    }) => (
                      <Card
                        className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)] transition-all hover:shadow-[var(--lx-card-hover-shadow)] flex flex-col justify-between"
                        key={course.id}
                        title={course.title}
                        subtitle={course.description}
                        action={<Badge variant="success">Enrolled</Badge>}
                      >
                        <div className="space-y-4 pt-4 flex-1 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex justify-between text-xs font-bold text-[var(--lx-muted)]">
                              <span>Progress</span>
                              <span>{progressPercent}%</span>
                            </div>
                            <ProgressBar value={progressPercent} />
                            <div className="flex justify-between text-[11px] text-[var(--lx-muted)] pt-1">
                              <span>
                                {completedLessons} of {totalLessons} lessons
                              </span>
                              <span>
                                Updated {new Date(course.updatedAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="primary"
                            className="w-full"
                            disabled={!nextLesson}
                            onClick={() =>
                              nextLesson &&
                              router.push(`/learn/${course.id}/${nextLesson.id}`)
                            }
                          >
                            {nextLesson
                              ? "Resume Learning →"
                              : totalLessons > 0 && completedLessons >= totalLessons
                                ? "Course Complete ✓"
                                : "Lessons Coming Soon"}
                          </Button>
                        </div>
                      </Card>
                    ),
                  )}
                </div>
              )}
            </section>

            <CoachPracticeCard />
            <SpecializedTracksCard userCefrLevel={resolvedCefrLevel ?? "A1"} />
            <FutureEducatorBridgeCard
              cefrLevel={resolvedCefrLevel}
              isUltraOrGuided={isUltraOrGuided}
            />
          </main>

          <aside className="space-y-8 lg:col-span-1" aria-label="Learning momentum and rewards">
            <VisualStreakTracker
              streakDays={gamification?.streakDays ?? 0}
              lastActivityAt={gamification?.lastActivityAt}
              activityTimestamps={activityTimestamps}
              dailyTimeBudgetMinutes={intelligence.learnerContext?.summary?.dailyTimeBudgetMinutes ?? null}
              loading={loading}
              onStartPractice={handleStartFirstLesson}
            />

            <Card
              className="border border-[var(--lx-primary)]/25 bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
              title="60-Second Daily Micro-Shadowing"
              subtitle="One focused minute of spoken English rhythm & intelligibility"
              action={<Badge variant="info">1 min</Badge>}
            >
              <div className="space-y-3 pt-1">
                <p className="text-xs leading-5 text-[var(--lx-muted)]">
                  Echo a natural English phrase with Lurexa Coach to build daily speaking momentum, stress timing, and clear pronunciation without friction.
                </p>
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => router.push("/coach")}
                  >
                    Start 60s Micro-Shadowing →
                  </Button>
                  <a
                    href={microShadowingShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2 text-xs font-bold text-[var(--lx-ink)] transition hover:border-[var(--lx-success)]/50 hover:text-[var(--lx-success)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                  >
                    Share daily habit on WhatsApp ↗
                  </a>
                </div>
              </div>
            </Card>

            <MilestoneAchievementsCard
              completedLessonsCount={totalCompletedLessons}
              streakDays={gamification?.streakDays ?? 0}
              totalPoints={gamification?.totalPoints ?? 0}
              hasCompletedCourse={hasCompletedCourse}
              onStartLesson={handleStartFirstLesson}
            />

            {placementCompleted ? (
              <Card
                className="border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)]/50 shadow-[var(--lx-card-shadow)]"
                title="CEFR Standing Calibrated"
                subtitle={`Level ${cefrLevel ?? placement?.estimatedLevel ?? "A1"} Confirmed`}
              >
                <div className="space-y-2.5 pt-2 text-xs text-[var(--lx-ink)] font-medium">
                  <p>
                    Your curriculum pathway is calibrated for{" "}
                    <strong>{cefrLevel ?? placement?.estimatedLevel ?? "A1"}</strong>.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => router.push("/placement")}
                  >
                    Recalibrate Diagnostics →
                  </Button>
                </div>
              </Card>
            ) : (
              <Card
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
                title="Placement Diagnostic"
                subtitle="Calibrate your CEFR proficiency level"
              >
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                    Take the adaptive multi-skill diagnostic to evaluate your listening, grammar, and pronunciation readiness across A1–C1.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => router.push("/placement")}
                  >
                    Take Diagnostic Placement 🎯
                  </Button>
                </div>
              </Card>
            )}

            <Card
              className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
              title="XP & Rewards"
              subtitle="Earn 25 XP per completed lesson"
            >
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl" aria-hidden="true">⭐</span>
                    <div>
                      <p className="text-2xl font-black text-[var(--lx-primary)]">
                        {gamification?.totalPoints ?? 0} XP
                      </p>
                      <p className="text-xs font-semibold text-[var(--lx-muted)]">
                        Cumulative XP balance
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push("/dashboard/points")}
                  >
                    Details →
                  </Button>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 text-xs text-[var(--lx-ink)]">
                  <p className="font-bold">✦ Momentum Reward</p>
                  <p className="mt-1 text-[var(--lx-muted)] leading-relaxed">
                    Complete upcoming lessons to unlock badges and advance along your CEFR proficiency path.
                  </p>
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </div>

      <DashboardTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />
    </div>
  );
}

