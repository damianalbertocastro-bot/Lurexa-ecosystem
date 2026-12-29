"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CoachShell } from "../components/CoachShell";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { ProgressBar } from "@lurexa/ui/ProgressBar";
import { PhoneticChip } from "@lurexa/ui/PhoneticChip";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { WelcomeTourModal, type WelcomeTourStep } from "@lurexa/ui/WelcomeTourModal";
import {
  AuthService,
  CAREER_TRACK_COACH_PACKS,
  COACH_PRACTICE_PACKS,
  type CoachPracticePack,
} from "@lurexa/backend";
import type { CefrLevel } from "@lurexa/types";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

/** Career Tracks whose Coach speaking packs are included in Coach Plus (Owner Decision A1). */
const COACH_PLUS_CAREER_TRACK_IDS = new Set<string>([
  "track-bpo-call-center",
  "track-tourism-hospitality",
]);

const CAREER_TRACK_FILTERS = [
  { id: "ALL", label: "All Career Tracks" },
  { id: "track-bpo-call-center", label: "BPO & CX" },
  { id: "track-tourism-hospitality", label: "Hospitality & Tourism" },
  { id: "track-software-engineering", label: "Software & Tech" },
  { id: "track-remote-ops-b2b-sales", label: "Remote Ops" },
  { id: "track-healthcare-medical-tourism", label: "Healthcare" },
  { id: "track-logistics-supply-chain", label: "Logistics" },
] as const;

interface OverviewRecommendation {
  phoneme: string;
  ipa: string;
  targetPattern: string;
  reason: string;
  suggestedWords: string[];
  estimatedMinutes: number;
  priority: "urgent" | "high" | "normal";
}

interface CoachOverviewPayload {
  learnerContext?: {
    proficiency?: { cefr?: CefrLevel };
  };
  dailyRecommendations?: OverviewRecommendation[];
  summary?: {
    totalCompletedSessions: number;
    masteredCount: number;
    practicingCount: number;
    strugglingCount: number;
    averageIntelligibility: number | null;
  };
}

const COACH_TOUR_STEPS: WelcomeTourStep[] = [
  {
    title: "Welcome to Lurexa Coach",
    badge: "Speaking Intelligence",
    icon: "🎙️",
    description:
      "Coach is your low-pressure environment for spoken English practice, real-time audio feedback, and conversational confidence.",
    tip: "You can practice freely at your own pace without fear of making mistakes.",
  },
  {
    title: "Intelligibility First",
    badge: "Authentic Voice",
    icon: "🎯",
    description:
      "We focus on acoustic clarity, natural pacing, and communicative ease—never forced accent erasure. Your unique voice matters.",
    tip: "Focus on clear syllable stress and consonant releases rather than sounding like a native speaker.",
  },
  {
    title: "Multi-L1 Spanish Transfer Focus",
    badge: "L1 Adaptation",
    icon: "🌎",
    description:
      "Targeted support for Dominican, Puerto Rican, Mexican, and Colombian Spanish speakers—addressing /s/ cluster onsets, final consonant codas, and vowel contrasts.",
    tip: "Open the Pronunciation Lab to train minimal pairs with neural audio across US, UK, AU, and IN accents.",
  },
  {
    title: "Spaced-Repetition Speech Queue",
    badge: "Long-Term Retention",
    icon: "⚡",
    description:
      "Coach tracks minimized Core evidence and surfaces phonemes just before you forget them.",
    tip: "Complete a short spoken session each day to build real mastery telemetry.",
  },
  {
    title: "Unified Ecosystem Progress",
    badge: "Single Learner Model",
    icon: "🔗",
    description:
      "Every completed Coach session updates your governed Learner Model in Core so Learn and Coach adapt together.",
    tip: "Choose any A1–C2 Speaking Pack or launch the Speaking Studio to start!",
  },
];

const COACH_TOUR_STORAGE_KEY = "lurexa_coach_tour_seen";

export default function CoachDashboardPage() {
  const router = useRouter();
  const [isGuest, setIsGuest] = useState(false);
  const [guestLessonsCompleted, setGuestLessonsCompleted] = useState(0);
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel | "ALL">("ALL");
  const userChangedLevelRef = useRef(false);
  const [selectedCareerTrack, setSelectedCareerTrack] = useState<string>("ALL");
  const urls = resolveLurexaPublicUrls();
  const [learnerCefr, setLearnerCefr] = useState<CefrLevel>("A1");
  const [overview, setOverview] = useState<CoachOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [isTourOpen, setIsTourOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      const guestStatus = AuthService.isGuestUser(user);
      setIsGuest(guestStatus);

      if (guestStatus && typeof window !== "undefined") {
        try {
          const guestData = window.sessionStorage.getItem("lurexa.coach.guest-session");
          if (guestData) {
            const parsed = JSON.parse(guestData) as { lessonsCompleted?: number };
            setGuestLessonsCompleted(parsed.lessonsCompleted || 0);
          }
        } catch {
          // safe
        }
      }

      if (user && !guestStatus) {
        try {
          const hasSeenTour = localStorage.getItem(COACH_TOUR_STORAGE_KEY);
          if (!hasSeenTour) setIsTourOpen(true);
        } catch {
          // ignore
        }

        try {
          const response = await authenticatedFetch("/api/coach/overview", { method: "GET" });
          if (response.ok) {
            const data = (await response.json()) as CoachOverviewPayload;
            setOverview(data);
            if (data.learnerContext?.proficiency?.cefr) {
              const detectedCefr = data.learnerContext.proficiency.cefr;
              setLearnerCefr(detectedCefr);
              if (!userChangedLevelRef.current) {
                setSelectedLevel(detectedCefr);
              }
            }
          }
        } catch {
          // Honest empty overview fallback
        }
      }
      setLoadingOverview(false);
    });

    return () => unsubscribe();
  }, []);

  const handleStartSession = (href: string) => {
    if (isGuest && guestLessonsCompleted >= 1) {
      router.push("/login?mode=register&guestUpgrade=true");
      return;
    }
    router.push(href);
  };

  const filteredPacks =
    selectedLevel === "ALL"
      ? COACH_PRACTICE_PACKS
      : COACH_PRACTICE_PACKS.filter((p: CoachPracticePack) => p.cefrLevel === selectedLevel);

  const filteredCareerPacks =
    selectedCareerTrack === "ALL"
      ? CAREER_TRACK_COACH_PACKS
      : CAREER_TRACK_COACH_PACKS.filter((p: CoachPracticePack) => p.trackId === selectedCareerTrack);

  const summary = overview?.summary;
  const recommendations = overview?.dailyRecommendations ?? [];
  const totalTrackedSounds =
    (summary?.masteredCount ?? 0) + (summary?.practicingCount ?? 0) + (summary?.strugglingCount ?? 0);
  const masteredPct = totalTrackedSounds > 0 ? Math.round(((summary?.masteredCount ?? 0) / totalTrackedSounds) * 100) : 0;
  const practicingPct = totalTrackedSounds > 0 ? Math.round(((summary?.practicingCount ?? 0) / totalTrackedSounds) * 100) : 0;
  const strugglingPct = totalTrackedSounds > 0 ? Math.round(((summary?.strugglingCount ?? 0) / totalTrackedSounds) * 100) : 0;

  return (
    <CoachShell active="Dashboard">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-5 py-8 sm:px-8 space-y-8">
        {isGuest && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/50 p-4 text-xs font-semibold text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div>
              <span className="font-black text-amber-800 dark:text-amber-300 block text-sm">
                🚀 Guest Demo Account ({guestLessonsCompleted >= 1 ? "0" : "1"} Free Session Remaining)
              </span>
              <span>
                {guestLessonsCompleted >= 1
                  ? "You have completed your free demo session. Create an account to save your Learner Model and unlock all 48 CEFR A1–C2 packs."
                  : "Enjoy 1 interactive speaking session. Sign up to save your Core evidence and unlock unlimited A1–C2 speaking practice."}
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
              onClick={() => router.push("/login?mode=register&guestUpgrade=true")}
            >
              Sign Up / Unlock Plans →
            </Button>
          </div>
        )}

        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-[32px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-9">
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--lx-accent)]" aria-hidden="true" />
                Adaptive Speaking &amp; Pronunciation Studio
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--lx-ink)]">
                Speak English with calm confidence.
              </h1>
              <p className="text-xs sm:text-sm text-[var(--lx-muted)] font-medium leading-relaxed">
                48 CEFR A1–C2 speaking scenarios, Spanish-to-English clarity tips, and real-time voice practice focused on being clearly understood.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 shadow-xs">
              <div className="text-center px-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">SESSIONS</p>
                <p className="text-xl sm:text-2xl font-extrabold text-[var(--lx-ink)]">
                  {summary?.totalCompletedSessions ?? 0}
                </p>
              </div>
              <div className="h-8 w-px bg-[var(--lx-border)]" />
              <div className="text-center px-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">CEFR LEVEL</p>
                <p className="text-xl sm:text-2xl font-extrabold text-[var(--lx-ink)]">{learnerCefr}</p>
              </div>
              <div className="h-8 w-px bg-[var(--lx-border)]" />
              <div className="text-center px-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary-text)]">CLARITY</p>
                <p className="text-xl sm:text-2xl font-extrabold text-[var(--lx-success-text)]">
                  {summary?.averageIntelligibility !== null && summary?.averageIntelligibility !== undefined
                    ? `${summary.averageIntelligibility}%`
                    : "Ready"}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <section className="space-y-8 lg:col-span-2">
            {/* Real Core-Backed Daily Speaking Practice Queue */}
            <Card
              className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-md"
              title="Today's Clarity Focus"
              subtitle="Personal Practice Queue built from your speaking sessions"
              action={<Badge variant="info">{recommendations.length > 0 ? `${recommendations.length} Targets` : "Ready"}</Badge>}
            >
              <div className="space-y-4 pt-2">
                {loadingOverview ? (
                  <p className="text-xs text-[var(--lx-muted)] animate-pulse">
                    Loading your personal speaking targets…
                  </p>
                ) : recommendations.length > 0 ? (
                  recommendations.map((rec) => (
                    <div
                      key={`${rec.phoneme}-${rec.targetPattern}`}
                      className={`rounded-2xl border p-4 ${
                        rec.priority === "urgent"
                          ? "border-[var(--lx-warning-text)]/30 bg-[var(--lx-warning-surface)]"
                          : rec.priority === "high"
                            ? "border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)]"
                            : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--lx-ink)]">
                          {rec.priority === "urgent" ? "Focus Next" : rec.priority === "high" ? "Keep Practicing" : "Stay Sharp"} · {rec.estimatedMinutes} min
                        </span>
                        <span className="text-xs font-mono font-bold text-[var(--lx-primary-text)]">
                          {rec.ipa}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[var(--lx-ink)]">
                        {rec.targetPattern}
                      </p>
                      <p className="mt-1 text-xs text-[var(--lx-muted)]">{rec.reason}</p>
                      {rec.suggestedWords.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {rec.suggestedWords.map((word) => (
                            <PhoneticChip key={word} ipa={rec.ipa} example={word} category="cluster" />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-xs leading-6 text-[var(--lx-muted)]">
                    <p className="font-bold text-[var(--lx-ink)]">
                      Record one short turn to unlock personalized tips.
                    </p>
                    <p className="mt-1">
                      Complete a quick Speaking Studio turn or take the A1–C2 Oral Check-In to build your personal Sound Clarity Progress queue.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    variant="primary"
                    onClick={() => handleStartSession("/practice")}
                    className="bg-[var(--lx-primary)] hover:brightness-110"
                  >
                    Open Speaking Studio
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => router.push("/pronunciation")}
                  >
                    Open Interactive Phonetics Lab →
                  </Button>
                </div>
              </div>
            </Card>

            {/* Career & Workplace Roleplay Packs */}
            <div id="career-packs" className="space-y-4">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--lx-ink)]">
                      Career &amp; Workplace Roleplay Packs ({filteredCareerPacks.length})
                    </h2>
                    <p className="text-xs font-medium text-[var(--lx-muted)]">
                      6 live Career Tracks — BPO &amp; Hospitality included in Coach Plus &amp; Ultra; Software, Remote Ops, Healthcare &amp; Logistics in Lurexa Ultra
                    </p>
                  </div>
                  <a
                    href={`${urls.learn}/billing`}
                    className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-primary)] hover:border-[var(--lx-primary)] transition"
                  >
                    Compare Plans →
                  </a>
                </div>

                {/* Track Filter Pill Bar */}
                <div className="flex flex-wrap gap-1.5">
                  {CAREER_TRACK_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setSelectedCareerTrack(filter.id)}
                      className={`rounded-full px-3 py-1 text-xs font-black transition ${
                        selectedCareerTrack === filter.id
                          ? "bg-[var(--lx-primary)] text-white shadow-sm"
                          : "bg-[var(--lx-surface)] text-[var(--lx-ink)] border border-[var(--lx-border)] hover:border-[var(--lx-primary)]"
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {filteredCareerPacks.map((pack: CoachPracticePack) => {
                  const isCoachPlusIncluded = Boolean(
                    pack.trackId && COACH_PLUS_CAREER_TRACK_IDS.has(pack.trackId),
                  );
                  return (
                    <Card
                      key={pack.id}
                      className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm transition-all hover:shadow-md flex flex-col justify-between"
                      title={pack.title}
                      subtitle={pack.subtitle}
                      action={
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Badge variant={isCoachPlusIncluded ? "success" : "warning"}>
                            {isCoachPlusIncluded ? "Coach Plus & Ultra" : "Lurexa Ultra"}
                          </Badge>
                          <Badge variant="info">{pack.cefrLevel}</Badge>
                        </div>
                      }
                    >
                      <div className="space-y-4 pt-2 flex-1 flex flex-col justify-between">
                        <p className="text-xs leading-relaxed text-[var(--lx-ink)] font-medium line-clamp-2">
                          {pack.description}
                        </p>

                        <div className="space-y-2 border-t border-[var(--lx-border)] pt-3">
                          <div className="flex items-center justify-between text-[11px] text-[var(--lx-muted)] font-bold">
                            <span>
                              Partner: <strong className="text-[var(--lx-ink)]">{pack.scenarioRole}</strong>
                            </span>
                            <span>{pack.suggestedTurns} Turns</span>
                          </div>

                          <div className="flex gap-2">
                            <Link
                              href={`/packs/${pack.id}`}
                              className="flex-1 inline-flex items-center justify-center rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-black text-white shadow-xs hover:opacity-95 transition"
                            >
                              Launch Career Pack 🎙️
                            </Link>
                            <Button
                              variant="secondary"
                              onClick={() => handleStartSession(`/practice?packId=${encodeURIComponent(pack.id)}`)}
                            >
                              Studio
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Practice Packs Explorer */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black tracking-tight text-[var(--lx-ink)]">
                    Speaking Practice Packs ({filteredPacks.length})
                  </h2>
                  <p className="text-xs font-medium text-[var(--lx-muted)]">
                    48 playable oral roleplays across CEFR A1–C2 with real multimodal voice evaluation
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(["ALL", "A1", "A2", "B1", "B2", "C1", "C2"] as const).map((lvl) => (
                    <Button
                      key={lvl}
                      type="button"
                      variant={selectedLevel === lvl ? "primary" : "secondary"}
                      aria-pressed={selectedLevel === lvl}
                      onClick={() => {
                        userChangedLevelRef.current = true;
                        setSelectedLevel(lvl);
                      }}
                      className="rounded-xl px-3 py-1 text-xs font-black transition"
                    >
                      {lvl}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {filteredPacks.map((pack: CoachPracticePack) => (
                  <Card
                    key={pack.id}
                    className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm transition-all hover:shadow-md flex flex-col justify-between"
                    title={pack.title}
                    subtitle={pack.subtitle}
                    action={<Badge variant="info">{pack.cefrLevel}</Badge>}
                  >
                    <div className="space-y-4 pt-2 flex-1 flex flex-col justify-between">
                      <p className="text-xs leading-relaxed text-[var(--lx-ink)] font-medium line-clamp-2">
                        {pack.description}
                      </p>

                      <div className="space-y-2 border-t border-[var(--lx-border)] pt-3">
                        <div className="flex items-center justify-between text-[11px] text-[var(--lx-muted)] font-bold">
                          <span>Partner: <strong className="text-[var(--lx-ink)]">{pack.scenarioRole}</strong></span>
                          <span>{pack.suggestedTurns} Turns</span>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            variant="primary"
                            className="flex-1"
                            onClick={() => handleStartSession(`/practice?packId=${encodeURIComponent(pack.id)}`)}
                          >
                            Start Speaking 🎙️
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => router.push(`/packs/${pack.id}`)}
                          >
                            Brief
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="space-y-6 lg:col-span-1">
            <Card
              className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm"
              title="Sound Clarity Progress"
              subtitle="Live Core Evidence Distribution"
            >
              <div className="space-y-4 pt-2">
                {totalTrackedSounds > 0 ? (
                  <>
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-emerald-700 dark:text-emerald-400">🟢 Mastered (14-day cycle)</span>
                        <span className="font-mono">{summary?.masteredCount ?? 0} Sounds</span>
                      </div>
                      <ProgressBar value={masteredPct} />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-amber-700 dark:text-amber-400">🟡 Practicing (3-day cycle)</span>
                        <span className="font-mono">{summary?.practicingCount ?? 0} Sounds</span>
                      </div>
                      <ProgressBar value={practicingPct} />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-rose-700 dark:text-rose-400">Active focus (1-day cycle)</span>
                        <span className="font-mono">{summary?.strugglingCount ?? 0} Sounds</span>
                      </div>
                      <ProgressBar value={strugglingPct} />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                    Your phoneme retention bars appear automatically once you complete your first scored speaking session.
                  </p>
                )}

                <div className="rounded-2xl bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)] leading-relaxed border border-[var(--lx-border)]">
                  <strong className="text-[var(--lx-ink)]">Pedagogical Guardrail:</strong> Coach targets phonemes that materially improve communicative intelligibility without accent erasure.
                </div>
              </div>
            </Card>

            <Card
              className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-sm"
              title="Oral Speaking Diagnostic"
              subtitle="Calibrate your CEFR A1–C2 oral profile"
            >
              <div className="space-y-3 pt-2">
                <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                  Take a 5-prompt oral diagnostic across A1–C2 with real microphone recording to get a provisional speaking placement.
                </p>
                <Button
                  variant="primary"
                  className="w-full bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950 font-black hover:brightness-105"
                  onClick={() => router.push("/placement")}
                >
                  Take Free Oral Placement 🎯
                </Button>
              </div>
            </Card>

            <Card
              className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-md"
              title="Connected Lurexa Workspace"
              subtitle="Continue learning across products"
            >
              <div className="space-y-3 pt-2">
                <a
                  href={urls.learn}
                  className="group flex items-center gap-3.5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 transition hover:bg-[var(--lx-surface)] hover:border-indigo-400"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] shadow-xs">
                    <ProductMark product="learn" compact size="sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-[var(--lx-ink)]">Open Learn ↗</p>
                    <p className="mt-0.5 text-[11px] text-[var(--lx-muted)] truncate">Resume interactive curriculum and lessons.</p>
                  </div>
                </a>

                <a
                  href={urls.teach}
                  className="group flex items-center gap-3.5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 transition hover:bg-[var(--lx-surface)] hover:border-violet-400"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] shadow-xs">
                    <ProductMark product="teach" compact size="sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-[var(--lx-ink)]">Open Teach ↗</p>
                    <p className="mt-0.5 text-[11px] text-[var(--lx-muted)] truncate">Educator training &amp; CEFR growth.</p>
                  </div>
                </a>

                <a
                  href={urls.ecosystem}
                  className="group flex items-center gap-3.5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 transition hover:bg-[var(--lx-surface)] hover:border-teal-400"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] shadow-xs">
                    <MasterMark compact size="sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-[var(--lx-ink)]">All Lurexa products ↗</p>
                    <p className="mt-0.5 text-[11px] text-[var(--lx-muted)] truncate">Platform tools, docs, and services.</p>
                  </div>
                </a>
              </div>
            </Card>
          </aside>
        </div>
      </main>

      <WelcomeTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
        storageKey={COACH_TOUR_STORAGE_KEY}
        productName="Lurexa Coach"
        steps={COACH_TOUR_STEPS}
      />
    </CoachShell>
  );
}
