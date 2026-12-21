"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";

type Goal = "work" | "daily_life" | "study" | "teaching";
type StartingPoint = "beginner" | "placement";
type Dialect = "es-DO" | "es-419" | "es" | "other";
type DailyTimeBudgetMinutes = 5 | 15 | 30;

const onboardingIntentKey = "lurexa_onboarding_intent";

const goalOptions: Array<{ value: Goal; label: string; description: string; icon: string }> = [
  {
    value: "work",
    label: "Work & Career",
    description: "Communicate clearly in meetings, client calls, interviews, and global workplace settings.",
    icon: "💼",
  },
  {
    value: "daily_life",
    label: "Travel & Everyday Life",
    description: "Navigate travel, daily conversations, and real-world situations with confidence.",
    icon: "✈️",
  },
  {
    value: "study",
    label: "Academic & Exams",
    description: "Build structured reading, writing, and speaking control for university or proficiency exams.",
    icon: "🎓",
  },
  {
    value: "teaching",
    label: "Teaching & Professional English",
    description: "Refine classroom English, pedagogical clarity, and high-register professional communication.",
    icon: "🧑‍🏫",
  },
];

const dialectOptions: Array<{ value: Dialect; codeLabel: string; label: string; description: string; icon: string }> = [
  {
    value: "es-DO",
    codeLabel: "es-DO",
    label: "Dominican Spanish",
    description: "Tailors phonetics to Caribbean rhythm, final consonant clarity, initial /s/ clusters, and natural transfer tips.",
    icon: "🇩🇴",
  },
  {
    value: "es-419",
    codeLabel: "es-419",
    label: "Caribbean / Latin American Spanish",
    description: "Adapts vowel contrasts, consonant articulation, and false-cognate notes for regional Spanish speakers.",
    icon: "🌎",
  },
  {
    value: "es",
    codeLabel: "es",
    label: "General Spanish",
    description: "Calibrated for Spanish-to-English grammar transfer, stress-timed rhythm, and pronunciation clarity.",
    icon: "🗣️",
  },
  {
    value: "other",
    codeLabel: "other",
    label: "Other L1 Background",
    description: "Uses international English intelligibility benchmarks without Spanish-specific transfer assumptions.",
    icon: "🌐",
  },
];

const dailyBudgetOptions: Array<{
  minutes: DailyTimeBudgetMinutes;
  tierLabel: string;
  headline: string;
  description: string;
  badge?: string;
}> = [
  {
    minutes: 5,
    tierLabel: "Quick",
    headline: "5 min / day",
    description: "Bite-sized daily retrieval and pronunciation check-ins to protect momentum.",
  },
  {
    minutes: 15,
    tierLabel: "Steady",
    headline: "15 min / day",
    description: "Balanced lesson progression with listening, speaking, and applied practice.",
    badge: "Recommended",
  },
  {
    minutes: 30,
    tierLabel: "Intensive",
    headline: "30 min / day",
    description: "Accelerated CEFR growth with deeper roleplay, Coach speaking, and Create & Apply tasks.",
  },
];

function readOnboardingIntent(
  value: string | null
): {
  goal: Goal;
  startingPoint: StartingPoint;
  dialect: Dialect;
  dailyTimeBudgetMinutes: DailyTimeBudgetMinutes;
} | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const candidate = parsed as {
      goal?: unknown;
      startingPoint?: unknown;
      dialect?: unknown;
      dailyTimeBudgetMinutes?: unknown;
    };
    const goal = goalOptions.find((option) => option.value === candidate.goal)?.value ?? "work";
    const dialect = dialectOptions.find((opt) => opt.value === candidate.dialect)?.value ?? "es-DO";
    const dailyTimeBudgetMinutes =
      dailyBudgetOptions.find((opt) => opt.minutes === candidate.dailyTimeBudgetMinutes)?.minutes ?? 15;
    const startingPoint = candidate.startingPoint === "placement" ? "placement" : "beginner";
    return { goal, startingPoint, dialect, dailyTimeBudgetMinutes };
  } catch {
    return null;
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const [goal, setGoal] = useState<Goal>("work");
  const [dialect, setDialect] = useState<Dialect>("es-DO");
  const [dailyTimeBudgetMinutes, setDailyTimeBudgetMinutes] = useState<DailyTimeBudgetMinutes>(15);
  const [startingPoint, setStartingPoint] = useState<StartingPoint>("beginner");
  const [currentUser, setCurrentUser] = useState<unknown | null>(null);
  const [ready, setReady] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      const intent = readOnboardingIntent(window.localStorage.getItem(onboardingIntentKey));
      if (intent) {
        setGoal(intent.goal);
        setDialect(intent.dialect);
        setDailyTimeBudgetMinutes(intent.dailyTimeBudgetMinutes);
        setStartingPoint(intent.startingPoint);
      }
      setCurrentUser(user);
      setReady(true);
    });
  }, []);

  async function handleStart() {
    if (currentUser && !policyAccepted) {
      setError(
        "Please confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms, Privacy, and Refund Policies to continue.",
      );
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const intentPayload = {
        goal,
        dialect,
        dailyTimeBudgetMinutes,
        startingPoint,
      };

      if (!currentUser) {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(onboardingIntentKey, JSON.stringify(intentPayload));
        }
        const returnUrl =
          startingPoint === "placement"
            ? `/placement?goal=${goal}&dialect=${dialect}&budget=${dailyTimeBudgetMinutes}&autostart=1`
            : "/onboarding";
        router.push(`/signup?returnUrl=${encodeURIComponent(returnUrl)}`);
        return;
      }

      // Persist Day-1 Goal, L1 Profile, and Daily Time Budget strictly server-side under Core
      const response = await authenticatedFetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal,
          dialect,
          dailyTimeBudgetMinutes,
          mode: startingPoint,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      const payload = contentType.includes("application/json")
        ? ((await response.json()) as {
            courseId?: string;
            lessonId?: string;
            recommendation?: { level: "A1" | "A2" };
            error?: string;
          })
        : {};

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to save your personalized onboarding profile.");
      }

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(onboardingIntentKey);
      }

      if (startingPoint === "placement") {
        router.push(`/placement?goal=${goal}&dialect=${dialect}&budget=${dailyTimeBudgetMinutes}&autostart=1`);
        return;
      }

      const courseId = payload.courseId ?? "english-a1-foundations";
      const lessonId = payload.lessonId ?? "a1-introduce-yourself";
      const startingLevel = payload.recommendation?.level ?? "A1";
      router.replace(`/learn/${courseId}/${lessonId}?startingLevel=${startingLevel}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to launch your learning path. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-[var(--learn-canvas)] p-8 text-[var(--lx-muted)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm font-semibold">Preparing your learning path…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--learn-canvas)] px-4 py-10 sm:px-8">
      <section className="mx-auto max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
          <span>🚀</span>
          DAY-1 PERSONALIZATION
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
          What do you want English to help you do?
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--lx-muted)]">
          Lurexa Core &amp; Mind calibrate your dashboard, examples, pronunciation guidance, and daily pacing around your goal, L1 background, and schedule from Day 1.
        </p>

        {/* 1. Primary Learning Goal */}
        <div className="mt-10 space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            1. What is your primary learning goal?
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {goalOptions.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-[var(--lx-focus-ring,#1d5add)] focus-within:ring-offset-2 ${
                  goal === option.value
                    ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-md ring-2 ring-[var(--lx-primary)]/20"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40"
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="goal"
                  value={option.value}
                  checked={goal === option.value}
                  onChange={() => setGoal(option.value)}
                />
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{option.icon}</span>
                  <span className="font-bold text-[var(--lx-ink)]">{option.label}</span>
                </div>
                <span className="mt-2 block text-xs leading-5 text-[var(--lx-muted)]">
                  {option.description}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* 2. L1 Linguistic Background / Dialect */}
        <div className="mt-10 space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            2. What is your L1 linguistic background / dialect?
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {dialectOptions.map((opt) => (
              <label
                key={opt.value}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-[var(--lx-focus-ring,#1d5add)] focus-within:ring-offset-2 ${
                  dialect === opt.value
                    ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-md ring-2 ring-[var(--lx-primary)]/20"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40"
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="dialect"
                  value={opt.value}
                  checked={dialect === opt.value}
                  onChange={() => setDialect(opt.value)}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{opt.icon}</span>
                    <span className="font-bold text-[var(--lx-ink)]">{opt.label}</span>
                  </div>
                  <span className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5 text-[10px] font-bold text-[var(--lx-muted)]">
                    {opt.codeLabel}
                  </span>
                </div>
                <span className="mt-2 block text-xs leading-5 text-[var(--lx-muted)]">
                  {opt.description}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* 3. Daily Time Budget */}
        <div className="mt-10 space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            3. How much time can you practice each day?
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {dailyBudgetOptions.map((opt) => (
              <label
                key={opt.minutes}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-[var(--lx-focus-ring,#1d5add)] focus-within:ring-offset-2 ${
                  dailyTimeBudgetMinutes === opt.minutes
                    ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-md ring-2 ring-[var(--lx-primary)]/20"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/40"
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="daily-time-budget"
                  value={opt.minutes}
                  checked={dailyTimeBudgetMinutes === opt.minutes}
                  onChange={() => setDailyTimeBudgetMinutes(opt.minutes)}
                />
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-[var(--lx-ink)]">{opt.headline}</span>
                    <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                      {opt.tierLabel}
                    </span>
                  </div>
                  {opt.badge ? (
                    <span className="mt-1 inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      ✦ {opt.badge}
                    </span>
                  ) : null}
                </div>
                <span className="mt-2 block text-xs leading-5 text-[var(--lx-muted)]">
                  {opt.description}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* 4. Starting Path Selection (L-PDA Placement vs A1 Foundations) */}
        <div className="mt-10 space-y-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            4. Where should we start?
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* OPTION A: Placement Test (Recommended for anyone with prior knowledge) */}
            <label
              className={`relative flex cursor-pointer flex-col justify-between rounded-3xl border p-6 transition focus-within:ring-2 focus-within:ring-[var(--lx-focus-ring,#1d5add)] focus-within:ring-offset-2 ${
                startingPoint === "placement"
                  ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-lg ring-2 ring-[var(--lx-primary)]/25"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/50"
              }`}
            >
              <input
                className="sr-only"
                type="radio"
                name="starting-point"
                checked={startingPoint === "placement"}
                onChange={() => setStartingPoint("placement")}
              />
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-emerald-800">
                    🎯 Recommended
                  </span>
                  <span className="text-2xl">🧠</span>
                </div>
                <h3 className="mt-3 text-lg font-black text-[var(--lx-ink)]">
                  I know some English
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
                  Take our adaptive <strong>Placement &amp; Diagnostic Assessment (L-PDA)</strong> across A1–C2 with an optional 30-second speaking &amp; writing micro-probe.
                </p>
                <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)] space-y-1">
                  <p className="font-bold text-[var(--lx-ink)]">✦ Multi-Skill Calibration (A1–C2)</p>
                  <p>Respects prior knowledge and places you directly into your optimal level.</p>
                </div>
              </div>
            </label>

            {/* OPTION B: Absolute Beginner */}
            <label
              className={`relative flex cursor-pointer flex-col justify-between rounded-3xl border p-6 transition focus-within:ring-2 focus-within:ring-[var(--lx-focus-ring,#1d5add)] focus-within:ring-offset-2 ${
                startingPoint === "beginner"
                  ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-lg ring-2 ring-[var(--lx-primary)]/25"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:border-[var(--lx-primary)]/50"
              }`}
            >
              <input
                className="sr-only"
                type="radio"
                name="starting-point"
                checked={startingPoint === "beginner"}
                onChange={() => setStartingPoint("beginner")}
              />
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-indigo-700">
                    A1 Foundations
                  </span>
                  <span className="text-2xl">🌱</span>
                </div>
                <h3 className="mt-3 text-lg font-black text-[var(--lx-ink)]">
                  I’m new to English
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
                  Start from the absolute basics with practical A1 Foundations: real greetings, introducing yourself, and core conversational phrases.
                </p>
                <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)] space-y-1">
                  <p className="font-bold text-[var(--lx-ink)]">✦ Lesson 1: Real Introductions</p>
                  <p>Step-by-step interactive exercises paced to your {dailyTimeBudgetMinutes}-minute daily plan.</p>
                </div>
              </div>
            </label>
          </div>
        </div>

        {currentUser ? (
          <div className="mt-6">
            <PolicyConsentCheckbox
              id="onboarding-policy-consent"
              mode="signup"
              checked={policyAccepted}
              onChange={setPolicyAccepted}
              required
            />
          </div>
        ) : null}

        {error ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800" role="alert">
            {error}
          </div>
        ) : null}

        {/* Action Panel */}
        <div className="mt-10 rounded-3xl border border-white/10 bg-slate-950 bg-gradient-to-br from-slate-950 via-[var(--lx-primary-deep,var(--lx-primary))] to-[var(--lx-primary)] p-7 text-white shadow-xl sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-cyan-300">
                {startingPoint === "placement" ? "🎯 Diagnostic Placement" : "🌱 Foundations Starting Point"} · {dailyTimeBudgetMinutes} min/day
              </p>
              <h3 className="mt-1 text-xl font-black">
                {startingPoint === "placement"
                  ? "Launch Placement & Diagnostic Assessment (L-PDA)"
                  : "Begin Lesson 1: Introduce Yourself"}
              </h3>
              <p className="mt-1 text-xs text-indigo-100 max-w-lg leading-relaxed">
                {startingPoint === "placement"
                  ? "Saves your Day-1 goal, L1 profile, and daily budget to Lurexa Core, then adapts across A1–C2 to calibrate your Learner Model."
                  : "Saves your personalized Day-1 profile to Lurexa Core and opens your first structured lesson."}
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              onClick={handleStart}
              disabled={submitting}
              className="whitespace-nowrap rounded-2xl px-7 py-4 text-sm font-black shadow-lg transition hover:brightness-110"
            >
              {submitting
                ? "Saving & Launching…"
                : startingPoint === "placement"
                ? "Start Placement Test (L-PDA)"
                : "Start my A1 lesson"}
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
