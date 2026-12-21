"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { ProgressBar } from "@lurexa/ui/ProgressBar";
import { LearnerPulse } from "@lurexa/ui/LearnerPulse";
import { AdaptiveLearningPath } from "@lurexa/ui/AdaptiveLearningPath";
import { MindTrace } from "@lurexa/ui/MindTrace";
import { useLocale } from "@lurexa/i18n";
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
import type { LearnerContextDashboardPayload } from "./components/UniversalLearnerModelCard";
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
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const coachUrl = useMemo(() => resolveLurexaPublicUrls().coach, []);

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [courses, setCourses] = useState<LearnerCourseSummary[]>([]);
  const [gamification, setGamification] = useState<LearnerGamificationSummary | null>(null);
  const [placement, setPlacement] = useState<LearnerPlacementSummary | null>(null);
  const [cefrLevel, setCefrLevel] = useState<CefrLevel | null>(null);
  const [nextAction, setNextAction] = useState<NextLearningAction | null>(null);
  const [intelligence, setIntelligence] = useState<GovernedIntelligenceState>(EMPTY_INTELLIGENCE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [activeFooterTab, setActiveFooterTab] = useState<"tracks" | "milestones">("tracks");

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
  const activeCourse = courses[0] ?? null;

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

  const handleStartFirstLesson = () => {
    if (activeCourse?.nextLesson) {
      router.push(`/learn/${activeCourse.course.id}/${activeCourse.nextLesson.id}`);
    } else {
      router.push("/placement");
    }
  };

  const handleRetryDashboard = () => {
    setReloadKey((current) => current + 1);
  };

  const navLinks = [
    { label: isEs ? "Panel" : isFr ? "Tableau de bord" : "Dashboard", href: "/dashboard", active: true, icon: "🏠" },
    { label: isEs ? "Mis cursos" : isFr ? "Mes cours" : "My Courses", href: activeCourse ? `/learn/${activeCourse.course.id}` : "/learn/tracks", active: false, icon: "📚" },
    { label: isEs ? "Practicar en Coach" : isFr ? "Pratiquer avec Coach" : "Practice in Coach", href: `${coachUrl}/practice`, active: false, icon: "🎙️", external: true },
    { label: isEs ? "Vocabulario y gramática" : isFr ? "Vocabulaire et grammaire" : "Vocabulary & Grammar", href: "/learn/assignments", active: false, icon: "🧩" },
    { label: isEs ? "Progreso" : isFr ? "Progression" : "Progress", href: "/learn/portfolio", active: false, icon: "📈" },
  ];

  const primaryCtaHref =
    recommendationHref
    ?? (activeCourse?.nextLesson ? `/learn/${activeCourse.course.id}/${activeCourse.nextLesson.id}` : "/placement");

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto flex max-w-7xl gap-6">
        {/* Desktop 5-Link Calm Left Rail */}
        <aside
          aria-label={isEs ? "Navegación del estudiante" : isFr ? "Navigation élève" : "Learner navigation"}
          className="hidden w-56 shrink-0 flex-col gap-1 lg:flex"
        >
          <nav className="sticky top-24 space-y-1 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 shadow-sm">
            {navLinks.map((item) => {
              const cls = `flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                item.active
                  ? "bg-[var(--lx-primary)] text-white shadow-sm"
                  : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
              }`;
              return item.external ? (
                <a key={item.label} href={item.href} className={cls}>
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </a>
              ) : (
                <Link key={item.label} href={item.href} className={cls}>
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Content (ProductShell renders the sole <main>) */}
        <div className="min-w-0 flex-1 space-y-6">
          <DashboardGreetingHeader
            user={currentUser}
            streakDays={gamification?.streakDays ?? 0}
            totalPoints={gamification?.totalPoints ?? 0}
            cefrLevel={resolvedCefrLevel}
            onOpenTour={() => setIsTourOpen(true)}
          />

          {error ? (
            <div
              className="rounded-3xl border border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] p-6 text-sm text-[var(--lx-ink)] shadow-sm"
              role="alert"
            >
              <p className="font-bold text-[var(--lx-destructive)]">
                {isEs
                  ? "No pudimos cargar tu panel."
                  : isFr
                    ? "Impossible de charger votre tableau de bord."
                    : "Your dashboard could not be loaded."}
              </p>
              <p className="mt-1 text-[var(--lx-muted)]">{error}</p>
              <Button type="button" className="mt-4" variant="secondary" onClick={handleRetryDashboard}>
                {isEs ? "Intentar de nuevo" : isFr ? "Réessayer" : "Try again"}
              </Button>
            </div>
          ) : null}

          {/* Tier 1: Next Action Hero + Learner Pulse (with collapsible Why this step?) */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_0.95fr]">
            <article
              aria-label="Recommended next step"
              className="flex flex-col justify-between rounded-3xl border border-[var(--lx-primary)]/25 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-7"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">
                    {nextAction && recommendation
                      ? `${nextActionSource(nextAction)} · ${nextStepBadge(recommendation.outcome)}`
                      : isEs
                        ? "Siguiente paso"
                        : isFr
                          ? "Prochaine étape"
                          : "Recommended next step"}
                  </Badge>
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    ~{intelligence.learnerContext?.summary?.dailyTimeBudgetMinutes ?? 10} min
                  </span>
                </div>

                <h2 className="text-2xl font-black tracking-tight text-[var(--lx-ink)] sm:text-3xl">
                  {recommendation?.label
                    ?? activeCourse?.nextLesson?.title
                    ?? (isEs
                      ? "Descubre tu nivel de inglés"
                      : isFr
                        ? "Découvrez votre niveau d'anglais"
                        : "Discover your English starting point")}
                </h2>

                <p className="text-sm leading-6 text-[var(--lx-muted)]">
                  {recommendation?.reason
                    ?? activeCourse?.course.description
                    ?? (isEs
                      ? "Toma una evaluación rápida de 3 minutos o inicia con las bases de A1."
                      : isFr
                        ? "Passez un test rapide de 3 minutes ou commencez par les bases A1."
                        : "Take a quick 3-minute diagnostic check to personalize your path, or begin with A1 Foundations.")}
                </p>

                {recommendation?.competencyIds?.length ? (
                  <p className="text-xs font-semibold text-[var(--lx-primary)]">
                    {isEs ? "Enfoque:" : isFr ? "Objectif :" : "Focus:"} {recommendation.competencyIds.slice(0, 3).join(" · ")}
                  </p>
                ) : null}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => router.push(primaryCtaHref)}
                >
                  {nextAction?.kind === "retrieval"
                    ? isEs ? "Repasar ahora →" : isFr ? "Réviser maintenant →" : "Retrieve now →"
                    : recommendationHref
                      ? isEs ? "Continuar lección →" : isFr ? "Continuer la leçon →" : "Continue lesson →"
                      : activeCourse?.nextLesson
                        ? isEs ? "Continuar →" : isFr ? "Reprendre →" : "Resume learning →"
                        : isEs ? "Empezar prueba de nivel →" : isFr ? "Lancer le test →" : "Start level check →"}
                </Button>
                {!placementCompleted ? (
                  <Button type="button" variant="secondary" onClick={() => router.push("/onboarding")}>
                    {isEs ? "Bases A1" : isFr ? "Bases A1" : "Start A1 Foundations"}
                  </Button>
                ) : null}
              </div>
            </article>

            <div className="space-y-3 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm">
              {intelligence.pulse ? (
                <LearnerPulse pulse={intelligence.pulse} />
              ) : (
                <div className="space-y-3 p-2">
                  <p className="text-[11px] font-black uppercase tracking-[.16em] text-[var(--lx-primary)]">
                    {isEs ? "Pulso del estudiante" : isFr ? "Pouls de progression" : "Learner Pulse"}
                  </p>
                  <p className="text-2xl font-black text-[var(--lx-ink)]">
                    {resolvedCefrLevel ? `CEFR ${resolvedCefrLevel}` : isEs ? "Por calibrar" : isFr ? "À calibrer" : "Ready to calibrate"}
                  </p>
                  <p className="text-xs leading-5 text-[var(--lx-muted)]">
                    {isEs
                      ? `${totalCompletedLessons} lecciones completadas · racha de ${gamification?.streakDays ?? 0} días.`
                      : isFr
                        ? `${totalCompletedLessons} leçons terminées · série de ${gamification?.streakDays ?? 0} jours.`
                        : `${totalCompletedLessons} lessons completed · ${gamification?.streakDays ?? 0}-day streak.`}
                  </p>
                  <Button type="button" variant="secondary" size="sm" onClick={() => router.push("/placement")}>
                    {placementCompleted
                      ? isEs ? "Recalibrar nivel" : isFr ? "Recalibrer le niveau" : "Recalibrate level"
                      : isEs ? "Ubicar mi nivel" : isFr ? "Évaluer mon niveau" : "Find my level"}
                  </Button>
                </div>
              )}

              {intelligence.mindTrace ? (
                <details className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-3">
                  <summary className="cursor-pointer text-xs font-extrabold text-[var(--lx-primary)]">
                    {isEs ? "¿Por qué este paso?" : isFr ? "Pourquoi cette étape ?" : "Why this step?"}
                  </summary>
                  <div className="mt-3">
                    <MindTrace trace={intelligence.mindTrace} />
                  </div>
                </details>
              ) : null}
            </div>
          </section>

          {/* Tier 2: Single Horizontal Adaptive Learning Path */}
          {intelligence.adaptivePath ? (
            <section aria-label={isEs ? "Ruta adaptativa" : isFr ? "Parcours adaptatif" : "Adaptive learning path"}>
              <AdaptiveLearningPath path={intelligence.adaptivePath} />
            </section>
          ) : null}

          {/* Tier 3: Your Active Course */}
          <section className="space-y-4" aria-labelledby="enrolled-courses-heading">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="enrolled-courses-heading" className="text-xl font-black tracking-tight text-[var(--lx-ink)]">
                  {isEs ? "Tu curso activo" : isFr ? "Votre cours actif" : "Your Active Course"}
                </h2>
                <p className="text-xs font-medium text-[var(--lx-muted)]">
                  {isEs ? "Progreso estructurado por niveles CEFR" : isFr ? "Progression structurée selon le CECR" : "Structured CEFR English pathways"}
                </p>
              </div>
              <Badge variant="info">
                {courses.length} {isEs ? "activos" : isFr ? "actifs" : "Active"}
              </Badge>
            </div>

            {loading ? (
              <div role="status" aria-live="polite" aria-busy="true" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm space-y-4">
                <div className="h-5 w-44 animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                <div className="h-3 w-full animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                <div className="h-2 w-full animate-pulse rounded-full bg-[var(--lx-canvas)] motion-reduce:animate-none" />
                <span className="sr-only">Loading your learning paths...</span>
              </div>
            ) : courses.length === 0 ? (
              <Card
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm"
                title={isEs ? "¿Listo para comenzar?" : isFr ? "Prêt à commencer ?" : "Ready to begin your English journey?"}
              >
                <p className="mb-4 text-sm leading-relaxed text-[var(--lx-muted)]">
                  {isEs
                    ? "Toma la prueba de 3 minutos para descubrir tu nivel CEFR o inicia de inmediato con Inglés A1."
                    : isFr
                      ? "Passez le test de 3 minutes pour découvrir votre niveau CECR ou commencez dès maintenant avec l'anglais A1."
                      : "Take the 3-minute diagnostic placement to discover your starting CEFR level, or begin immediately with English A1 Foundations."}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="primary" onClick={() => router.push("/placement")}>
                    {isEs ? "Hacer prueba de 3 min" : isFr ? "Test de 3 min" : "Take 3-Min Placement Test"}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => router.push("/onboarding")}>
                    {isEs ? "Iniciar A1 →" : isFr ? "Démarrer A1 →" : "Start A1 Foundations →"}
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {courses.map(({ course, completedLessons, totalLessons, progressPercent, nextLesson }) => (
                  <Card
                    className="flex flex-col justify-between border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm"
                    key={course.id}
                    title={course.title}
                    subtitle={course.description}
                    action={<Badge variant="success">{isEs ? "Inscrito" : isFr ? "Inscrit" : "Enrolled"}</Badge>}
                  >
                    <div className="flex flex-1 flex-col justify-between space-y-4 pt-4">
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs font-bold text-[var(--lx-muted)]">
                          <span>{isEs ? "Progreso" : isFr ? "Progression" : "Progress"}</span>
                          <span>{progressPercent}%</span>
                        </div>
                        <ProgressBar value={progressPercent} />
                        <p className="text-[11px] text-[var(--lx-muted)]">
                          {completedLessons} / {totalLessons} {isEs ? "lecciones" : isFr ? "leçons" : "lessons"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        className="w-full"
                        disabled={!nextLesson}
                        onClick={() => nextLesson && router.push(`/learn/${course.id}/${nextLesson.id}`)}
                      >
                        {nextLesson
                          ? isEs ? "Continuar →" : isFr ? "Reprendre →" : "Continue →"
                          : totalLessons > 0 && completedLessons >= totalLessons
                            ? isEs ? "Curso completado ✓" : isFr ? "Cours terminé ✓" : "Course Complete ✓"
                            : isEs ? "Lecciones próximamente" : isFr ? "Leçons à venir" : "Lessons Coming Soon"}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Tier 4: Progressive 2-Tab Footer */}
          <section className="space-y-4" aria-label={isEs ? "Explorar más" : isFr ? "Explorer plus" : "More learning resources"}>
            <div role="tablist" aria-label={isEs ? "Secciones adicionales" : isFr ? "Sections supplémentaires" : "Additional sections"} className="flex flex-wrap gap-2 border-b border-[var(--lx-border)] pb-2">
              <Button
                type="button"
                variant="unstyled"
                role="tab"
                id="tab-tracks"
                aria-selected={activeFooterTab === "tracks"}
                aria-controls="panel-tracks"
                onClick={() => setActiveFooterTab("tracks")}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  activeFooterTab === "tracks"
                    ? "bg-[var(--lx-primary)] text-white"
                    : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {isEs ? "Práctica oral y rutas" : isFr ? "Pratique orale et parcours" : "Speaking & Career Tracks"}
              </Button>
              <Button
                type="button"
                variant="unstyled"
                role="tab"
                id="tab-milestones"
                aria-selected={activeFooterTab === "milestones"}
                aria-controls="panel-milestones"
                onClick={() => setActiveFooterTab("milestones")}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  activeFooterTab === "milestones"
                    ? "bg-[var(--lx-primary)] text-white"
                    : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {isEs ? "Logros y portafolio" : isFr ? "Étapes et portfolio" : "Milestones & Portfolio"}
              </Button>
            </div>

            {activeFooterTab === "tracks" ? (
              <div id="panel-tracks" role="tabpanel" aria-labelledby="tab-tracks" className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <CoachPracticeCard />
                <SpecializedTracksCard userCefrLevel={resolvedCefrLevel ?? "A1"} />
                <div className="xl:col-span-2">
                  <FutureEducatorBridgeCard
                    cefrLevel={resolvedCefrLevel}
                    isUltraOrGuided={isUltraOrGuided}
                  />
                </div>
              </div>
            ) : (
              <div id="panel-milestones" role="tabpanel" aria-labelledby="tab-milestones" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <VisualStreakTracker
                  streakDays={gamification?.streakDays ?? 0}
                  lastActivityAt={gamification?.lastActivityAt}
                  activityTimestamps={activityTimestamps}
                  dailyTimeBudgetMinutes={intelligence.learnerContext?.summary?.dailyTimeBudgetMinutes ?? null}
                  loading={loading}
                  onStartPractice={handleStartFirstLesson}
                />
                <MilestoneAchievementsCard
                  completedLessonsCount={totalCompletedLessons}
                  streakDays={gamification?.streakDays ?? 0}
                  totalPoints={gamification?.totalPoints ?? 0}
                  hasCompletedCourse={hasCompletedCourse}
                  onStartLesson={handleStartFirstLesson}
                />
                <div className="lg:col-span-2">
                  <SignatureExperiencePanel enabled={Boolean(currentUser)} compact />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <DashboardTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />
    </div>
  );
}

