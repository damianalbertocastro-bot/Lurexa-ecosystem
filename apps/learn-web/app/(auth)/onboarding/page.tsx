"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { useLocale } from "@lurexa/i18n";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";

type Goal = "work" | "daily_life" | "study" | "teaching";
type StartingPoint = "beginner" | "placement";
type Dialect = "es-DO" | "es-419" | "es" | "other";
type DailyTimeBudgetMinutes = 5 | 15 | 30;

const onboardingIntentKey = "lurexa_onboarding_intent";
const policyConsentKey = "lurexa_policy_consent_v1";

function getGoalOptions(isEs: boolean, isFr: boolean): Array<{ value: Goal; label: string; description: string; icon: string }> {
  return [
    {
      value: "work",
      label: isEs ? "Trabajo y carrera" : isFr ? "Travail et carrière" : "Work & Career",
      description: isEs
        ? "Comunícate con claridad en reuniones, llamadas, entrevistas y entornos profesionales."
        : isFr
          ? "Communiquez clairement en réunion, appel client, entretien et milieu professionnel."
          : "Communicate clearly in meetings, client calls, interviews, and global workplace settings.",
      icon: "💼",
    },
    {
      value: "daily_life",
      label: isEs ? "Viajes y vida diaria" : isFr ? "Voyages et quotidien" : "Travel & Everyday Life",
      description: isEs
        ? "Desenvuélvete con confianza en viajes, conversaciones cotidianas y situaciones reales."
        : isFr
          ? "Gérez les voyages, conversations courantes et situations du quotidien avec assurance."
          : "Navigate travel, daily conversations, and real-world situations with confidence.",
      icon: "✈️",
    },
    {
      value: "study",
      label: isEs ? "Estudios y exámenes" : isFr ? "Études et examens" : "Academic & Exams",
      description: isEs
        ? "Fortalece lectura, escritura y expresión oral para la universidad o exámenes de idioma."
        : isFr
          ? "Renforcez lecture, écriture et oral pour l'université ou les examens de langue."
          : "Build structured reading, writing, and speaking control for university or proficiency exams.",
      icon: "🎓",
    },
    {
      value: "teaching",
      label: isEs ? "Enseñanza e inglés profesional" : isFr ? "Enseignement et anglais pro" : "Teaching & Professional English",
      description: isEs
        ? "Perfecciona el inglés de aula, la claridad pedagógica y la comunicación profesional."
        : isFr
          ? "Affinez l'anglais de classe, la clarté pédagogique et la communication professionnelle."
          : "Refine classroom English, pedagogical clarity, and high-register professional communication.",
      icon: "🧑‍🏫",
    },
  ];
}

function getDialectOptions(isEs: boolean, isFr: boolean): Array<{ value: Dialect; codeLabel: string; label: string; description: string; icon: string }> {
  return [
    {
      value: "es-DO",
      codeLabel: "es-DO",
      label: isEs ? "Español dominicano" : isFr ? "Espagnol dominicain" : "Dominican Spanish",
      description: isEs
        ? "Adapta la fonética al ritmo caribeño, consonantes finales y grupos iniciales con /s/."
        : isFr
          ? "Adapte la phonétique au rythme caribéen, consonnes finales et groupes initiaux en /s/."
          : "Tailors phonetics to Caribbean rhythm, final consonant clarity, initial /s/ clusters, and natural transfer tips.",
      icon: "🇩🇴",
    },
    {
      value: "es-419",
      codeLabel: "es-419",
      label: isEs ? "Español caribeño / latinoamericano" : isFr ? "Espagnol latino-américain" : "Caribbean / Latin American Spanish",
      description: isEs
        ? "Ajusta contrastes vocálicos, consonantes y falsos cognados del español regional."
        : isFr
          ? "Ajuste les contrastes vocaliques, consonnes et faux-amis régionaux."
          : "Adapts vowel contrasts, consonant articulation, and false-cognate notes for regional Spanish speakers.",
      icon: "🌎",
    },
    {
      value: "es",
      codeLabel: "es",
      label: isEs ? "Español general" : isFr ? "Espagnol général" : "General Spanish",
      description: isEs
        ? "Calibrado para gramática, ritmo acentual y claridad de pronunciación."
        : isFr
          ? "Calibré pour la grammaire, le rythme accentuel et la clarté de prononciation."
          : "Calibrated for Spanish-to-English grammar transfer, stress-timed rhythm, and pronunciation clarity.",
      icon: "🗣️",
    },
    {
      value: "other",
      codeLabel: "other",
      label: isEs ? "Otro idioma base" : isFr ? "Autre langue maternelle" : "Other L1 Background",
      description: isEs
        ? "Usa referencias internacionales de inteligibilidad sin supuestos específicos de español."
        : isFr
          ? "Utilise des repères internationaux d'intelligibilité sans hypothèses propres à l'espagnol."
          : "Uses international English intelligibility benchmarks without Spanish-specific transfer assumptions.",
      icon: "🌐",
    },
  ];
}

function getDailyBudgetOptions(isEs: boolean, isFr: boolean): Array<{
  minutes: DailyTimeBudgetMinutes;
  tierLabel: string;
  headline: string;
  description: string;
  badge?: string;
}> {
  return [
    {
      minutes: 5,
      tierLabel: isEs ? "Rápido" : isFr ? "Rapide" : "Quick",
      headline: isEs ? "5 min / día" : isFr ? "5 min / jour" : "5 min / day",
      description: isEs
        ? "Repasos breves y práctica rápida de pronunciación para mantener el hábito."
        : isFr
          ? "Rappels rapides et exercices de prononciation pour garder le rythme."
          : "Bite-sized daily retrieval and pronunciation check-ins to protect momentum.",
    },
    {
      minutes: 15,
      tierLabel: isEs ? "Constante" : isFr ? "Régulier" : "Steady",
      headline: isEs ? "15 min / día" : isFr ? "15 min / jour" : "15 min / day",
      description: isEs
        ? "Avance equilibrado con escucha, habla y práctica aplicada cada día."
        : isFr
          ? "Progression équilibrée avec écoute, oral et pratique appliquée."
          : "Balanced lesson progression with listening, speaking, and applied practice.",
      badge: isEs ? "Recomendado" : isFr ? "Recommandé" : "Recommended",
    },
    {
      minutes: 30,
      tierLabel: isEs ? "Intensivo" : isFr ? "Intensif" : "Intensive",
      headline: isEs ? "30 min / día" : isFr ? "30 min / jour" : "30 min / day",
      description: isEs
        ? "Progreso acelerado con juegos de rol, Coach y proyectos prácticos."
        : isFr
          ? "Progression accélérée avec jeux de rôle, Coach et tâches pratiques."
          : "Accelerated CEFR growth with deeper roleplay, Coach speaking, and Create & Apply tasks.",
    },
  ];
}

const VALID_GOALS: Goal[] = ["work", "daily_life", "study", "teaching"];
const VALID_DIALECTS: Dialect[] = ["es-DO", "es-419", "es", "other"];
const VALID_BUDGETS: DailyTimeBudgetMinutes[] = [5, 15, 30];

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
    const goal = VALID_GOALS.includes(candidate.goal as Goal) ? (candidate.goal as Goal) : "work";
    const dialect = VALID_DIALECTS.includes(candidate.dialect as Dialect) ? (candidate.dialect as Dialect) : "es-DO";
    const dailyTimeBudgetMinutes = VALID_BUDGETS.includes(candidate.dailyTimeBudgetMinutes as DailyTimeBudgetMinutes)
      ? (candidate.dailyTimeBudgetMinutes as DailyTimeBudgetMinutes)
      : 15;
    const startingPoint = candidate.startingPoint === "placement" ? "placement" : "beginner";
    return { goal, startingPoint, dialect, dailyTimeBudgetMinutes };
  } catch {
    return null;
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const goalOptions = getGoalOptions(isEs, isFr);
  const dialectOptions = getDialectOptions(isEs, isFr);
  const dailyBudgetOptions = getDailyBudgetOptions(isEs, isFr);

  const [goal, setGoal] = useState<Goal>("work");
  const [dialect, setDialect] = useState<Dialect>("es-DO");
  const [dailyTimeBudgetMinutes, setDailyTimeBudgetMinutes] = useState<DailyTimeBudgetMinutes>(15);
  const [startingPoint, setStartingPoint] = useState<StartingPoint>("beginner");
  const [currentUser, setCurrentUser] = useState<unknown | null>(null);
  const [ready, setReady] = useState(false);
  const [consentRecordedPreviously, setConsentRecordedPreviously] = useState(false);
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
      const existingConsent = window.localStorage.getItem(policyConsentKey);
      if (existingConsent) {
        setConsentRecordedPreviously(true);
        setPolicyAccepted(true);
      }
      setCurrentUser(user);
      setReady(true);
    });
  }, []);

  async function handleStart() {
    if (currentUser && !policyAccepted) {
      setError(
        isEs
          ? "Confirma la elegibilidad de edad y acepta nuestros Términos, Privacidad y Reembolsos para continuar."
          : isFr
            ? "Confirmez l'éligibilité d'âge et acceptez nos Conditions, Confidentialité et Remboursements pour continuer."
            : "Please confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms, Privacy, and Refund Policies to continue.",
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

      if (typeof window !== "undefined" && policyAccepted && !consentRecordedPreviously) {
        try {
          window.localStorage.setItem(policyConsentKey, new Date().toISOString());
        } catch {
          // Ignore storage quota errors
        }
      }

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
          <p className="text-sm font-semibold">
            {isEs ? "Preparando tu ruta de aprendizaje…" : isFr ? "Préparation de votre parcours…" : "Preparing your learning path…"}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--learn-canvas)] px-4 py-10 sm:px-8">
      <section className="mx-auto max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/50 dark:text-indigo-200 whitespace-nowrap shrink-0">
          <span>🚀</span>
          {isEs ? "TU PLAN DESDE EL DÍA 1" : isFr ? "VOTRE PLAN DÈS LE JOUR 1" : "DAY-1 PERSONALIZATION"}
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
          {isEs
            ? "¿Para qué quieres usar el inglés?"
            : isFr
              ? "Que souhaitez-vous accomplir en anglais ?"
              : "What do you want English to help you do?"}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--lx-muted)]">
          {isEs
            ? "Adaptamos tus lecciones, ejemplos, consejos de pronunciación y ritmo diario a tu meta y horario desde el primer día."
            : isFr
              ? "Nous adaptons vos leçons, exemples, conseils de prononciation et rythme quotidien à votre objectif dès le premier jour."
              : "We tailor your lessons, examples, pronunciation tips, and daily pace around your goal, language background, and schedule from Day 1."}
        </p>

        {/* 1. Primary Learning Goal */}
        <div className="mt-10 space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            {isEs ? "1. ¿Cuál es tu meta principal?" : isFr ? "1. Quel est votre objectif principal ?" : "1. What is your primary learning goal?"}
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
            {isEs ? "2. ¿Cuál es tu idioma o variante base?" : isFr ? "2. Quelle est votre langue d'origine ?" : "2. What is your home language background?"}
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
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl shrink-0">{opt.icon}</span>
                    <span className="font-bold text-[var(--lx-ink)]">{opt.label}</span>
                  </div>
                  <span className="whitespace-nowrap shrink-0 rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5 text-[10px] font-bold text-[var(--lx-muted)]">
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
            {isEs ? "3. ¿Cuánto tiempo puedes practicar al día?" : isFr ? "3. Combien de temps pouvez-vous pratiquer par jour ?" : "3. How much time can you practice each day?"}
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
                    <span className="whitespace-nowrap shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/50 dark:text-indigo-200">
                      {opt.tierLabel}
                    </span>
                  </div>
                  {opt.badge ? (
                    <span className="mt-1 inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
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

        {/* 4. Starting Path Selection */}
        <div className="mt-10 space-y-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--lx-ink)]">
            {isEs ? "4. ¿Por dónde empezamos?" : isFr ? "4. Par où commencer ?" : "4. Where should we start?"}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* OPTION A: Placement Check */}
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
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                    🎯 {isEs ? "Recomendado" : isFr ? "Recommandé" : "Recommended"}
                  </span>
                  <span className="text-2xl">🧠</span>
                </div>
                <h3 className="mt-3 text-lg font-black text-[var(--lx-ink)]">
                  {isEs ? "Ya sé algo de inglés" : isFr ? "Je connais déjà un peu d'anglais" : "I know some English"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
                  {isEs
                    ? "Toma nuestra prueba adaptativa de nivel (A1–C2) con una breve muestra opcional de habla y escritura."
                    : isFr
                      ? "Passez notre test de niveau adaptatif (A1–C2) avec un court échantillon oral et écrit facultatif."
                      : "Take our quick adaptive level check across A1–C2 with an optional 30-second speaking and writing sample."}
                </p>
                <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)] space-y-1">
                  <p className="font-bold text-[var(--lx-ink)]">
                    ✦ {isEs ? "Ubicación por habilidades (A1–C2)" : isFr ? "Positionnement multi-compétences (A1–C2)" : "Multi-Skill Placement (A1–C2)"}
                  </p>
                  <p>
                    {isEs
                      ? "Respeta tu conocimiento previo y te ubica en el punto exacto."
                      : isFr
                        ? "Respecte vos acquis et vous place au niveau adapté."
                        : "Respects prior knowledge and places you directly into your optimal level."}
                  </p>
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
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/50 dark:text-indigo-200">
                    {isEs ? "Bases A1" : isFr ? "Bases A1" : "A1 Foundations"}
                  </span>
                  <span className="text-2xl">🌱</span>
                </div>
                <h3 className="mt-3 text-lg font-black text-[var(--lx-ink)]">
                  {isEs ? "Soy nuevo en inglés" : isFr ? "Je débute en anglais" : "I’m new to English"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--lx-muted)]">
                  {isEs
                    ? "Empieza desde lo esencial: saludos reales, presentarte y frases útiles para el día a día."
                    : isFr
                      ? "Commencez par l'essentiel : salutations, se présenter et phrases utiles du quotidien."
                      : "Start from the basics with practical A1 Foundations: real greetings, introducing yourself, and core phrases."}
                </p>
                <div className="mt-4 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[11px] text-[var(--lx-muted)] space-y-1">
                  <p className="font-bold text-[var(--lx-ink)]">
                    ✦ {isEs ? "Lección 1: Presentaciones reales" : isFr ? "Leçon 1 : Se présenter" : "Lesson 1: Real Introductions"}
                  </p>
                  <p>
                    {isEs
                      ? `Ejercicios interactivos adaptados a tu plan de ${dailyTimeBudgetMinutes} min al día.`
                      : isFr
                        ? `Exercices interactifs adaptés à votre plan de ${dailyTimeBudgetMinutes} min par jour.`
                        : `Step-by-step interactive exercises paced to your ${dailyTimeBudgetMinutes}-minute daily plan.`}
                  </p>
                </div>
              </div>
            </label>
          </div>
        </div>

        {currentUser ? (
          consentRecordedPreviously ? (
            <p className="mt-6 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-3 text-xs font-medium text-[var(--lx-muted)]">
              ✓ {isEs
                ? "Consentimiento de edad y políticas registrado en tu cuenta."
                : isFr
                  ? "Consentement d'âge et politiques déjà enregistré sur votre compte."
                  : "Age eligibility and policy acceptance already recorded for your account."}
            </p>
          ) : (
            <div className="mt-6">
              <PolicyConsentCheckbox
                id="onboarding-policy-consent"
                mode="signup"
                checked={policyAccepted}
                onChange={setPolicyAccepted}
                required
              />
            </div>
          )
        ) : null}

        {error ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200" role="alert">
            {error}
          </div>
        ) : null}

        {/* Action Panel */}
        <div className="mt-10 rounded-3xl border border-white/10 bg-slate-950 bg-gradient-to-br from-slate-950 via-[var(--lx-primary-deep,var(--lx-primary))] to-[var(--lx-primary)] p-7 text-white shadow-xl sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-cyan-300">
                {startingPoint === "placement"
                  ? isEs ? "🎯 Prueba de nivel" : isFr ? "🎯 Test de niveau" : "🎯 Level Check"
                  : isEs ? "🌱 Inicio desde bases" : isFr ? "🌱 Point de départ A1" : "🌱 Foundations Start"}{" "}
                · {dailyTimeBudgetMinutes} min/{isEs ? "día" : isFr ? "jour" : "day"}
              </p>
              <h3 className="mt-1 text-xl font-black">
                {startingPoint === "placement"
                  ? isEs
                    ? "Comenzar prueba de nivel"
                    : isFr
                      ? "Lancer le test de niveau"
                      : "Start your adaptive level check"
                  : isEs
                    ? "Empezar Lección 1: Presentarte"
                    : isFr
                      ? "Commencer la leçon 1 : Se présenter"
                      : "Begin Lesson 1: Introduce Yourself"}
              </h3>
              <p className="mt-1 text-xs text-indigo-100 max-w-lg leading-relaxed">
                {startingPoint === "placement"
                  ? isEs
                    ? "Guardamos tu meta, variante y horario y calibramos tu punto de partida entre A1 y C2."
                    : isFr
                      ? "Nous enregistrons votre objectif et votre rythme, puis calibrons votre point de départ entre A1 et C2."
                      : "Saves your goal, language preference, and daily pace, then finds your best starting point from A1 to C2."
                  : isEs
                    ? "Guardamos tu plan personalizado y abrimos tu primera lección."
                    : isFr
                      ? "Nous enregistrons votre plan personnalisé et ouvrons votre première leçon."
                      : "Saves your personalized plan and opens your first structured lesson."}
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
                ? isEs ? "Guardando…" : isFr ? "Enregistrement…" : "Saving & Launching…"
                : startingPoint === "placement"
                  ? isEs ? "Empezar prueba de nivel" : isFr ? "Commencer le test" : "Start level check"
                  : isEs ? "Empezar mi lección A1" : isFr ? "Commencer ma leçon A1" : "Start my A1 lesson"}
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
