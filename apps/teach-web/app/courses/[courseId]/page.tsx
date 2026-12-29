"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { TeachService } from "@lurexa/backend";
import type {
  TeachCourse,
  TeachEnrollment,
  TeachModuleInteractiveBlock,
} from "@lurexa/types";
import { TeachShell } from "../../components/TeachShell";
import { TeachPrivate } from "../../components/TeachPrivate";
import { useTeachAuth } from "../../components/TeachAuthProvider";
import { ClassroomSimulatorPanel } from "../../components/ClassroomSimulatorPanel";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { teachAuthenticatedFetch } from "../../../lib/authenticated-fetch";

const TEACH_STARTER_PREVIEW_COURSE_ID = "t1-the-first-coherent-lesson";

type TeachCommercialTier =
  | "teach_starter"
  | "teach_pro"
  | "teach_for_schools"
  | "educator_teach_grant";

export function InteractiveTeachCoursePlayer({ forcedCourseId }: { forcedCourseId?: string }) {
  const params = useParams<{ courseId?: string }>();
  const resolvedCourseId = forcedCourseId ?? params?.courseId ?? "";
  const { user } = useTeachAuth();
  const { playSuccess, playAchievement } = useSoundEffects();

  const [course, setCourse] = useState<TeachCourse | null>(null);
  const [enrollment, setEnrollment] = useState<TeachEnrollment | null>(null);
  const [commercialTier, setCommercialTier] = useState<TeachCommercialTier>("teach_starter");
  const [ultraDiscountEligible, setUltraDiscountEligible] = useState(false);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [awardNotice, setAwardNotice] = useState<string | null>(null);
  const [commercialGateNotice, setCommercialGateNotice] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [stageOrderInputs, setStageOrderInputs] = useState<Record<string, string>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const persistDrillState = (
    nextOptions: Record<string, string>,
    nextStages: Record<string, string>,
  ) => {
    if (typeof window === "undefined" || !resolvedCourseId) return;
    try {
      window.localStorage.setItem(
        `lurexa_teach_drills_${resolvedCourseId}`,
        JSON.stringify({ selectedOptions: nextOptions, stageOrderInputs: nextStages }),
      );
    } catch {
      // localStorage unavailable
    }
  };

  useEffect(() => {
    if (!user || !resolvedCourseId) return;
    (async () => {
      try {
        const [nextCourse, enrollments, entitlementsRes] = await Promise.all([
          TeachService.getCourse(resolvedCourseId),
          TeachService.listEnrollments(user.uid),
          teachAuthenticatedFetch("/api/teach/entitlements", { cache: "no-store" }).catch(() => null),
        ]);
        let resolvedTier: TeachCommercialTier = "teach_starter";
        if (entitlementsRes && entitlementsRes.ok) {
          const payload = (await entitlementsRes.json()) as {
            access?: {
              tier?: TeachCommercialTier;
              ultraBridgeDiscountEligible?: boolean;
            };
          };
          if (payload.access?.tier) {
            resolvedTier = payload.access.tier;
          }
          setUltraDiscountEligible(payload.access?.ultraBridgeDiscountEligible === true);
        }
        setCommercialTier(resolvedTier);
        setCourse(nextCourse);
        setEnrollment(enrollments.find((item) => item.courseId === resolvedCourseId) ?? null);
        if (typeof window !== "undefined") {
          try {
            const raw = window.localStorage.getItem(`lurexa_teach_drills_${resolvedCourseId}`);
            if (raw) {
              const saved = JSON.parse(raw) as {
                selectedOptions?: Record<string, string>;
                stageOrderInputs?: Record<string, string>;
              };
              if (saved.selectedOptions && typeof saved.selectedOptions === "object") {
                setSelectedOptions(saved.selectedOptions);
              }
              if (saved.stageOrderInputs && typeof saved.stageOrderInputs === "object") {
                setStageOrderInputs(saved.stageOrderInputs);
              }
            }
          } catch {
            // ignore corrupted storage
          }
        }
        if (nextCourse?.modules.length) {
          const sorted = [...nextCourse.modules].sort((a, b) => a.order - b.order);
          const canExpandFirst =
            resolvedTier !== "teach_starter"
            || nextCourse.id === TEACH_STARTER_PREVIEW_COURSE_ID;
          setActiveModuleId(canExpandFirst ? (sorted[0]?.id ?? null) : null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load this course.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, resolvedCourseId]);

  const completed = useMemo(() => new Set(enrollment?.completedModuleIds ?? []), [enrollment]);
  const isStarter = commercialTier === "teach_starter";

  const playTeachAudio = async (
    text: string,
    accentLocale: "en-US" | "en-GB" | "en-AU" | "en-IN",
    blockId: string,
    slow = false
  ) => {
    setPlayingAudioId(blockId);
    setError("");
    try {
      const response = await teachAuthenticatedFetch("/api/teach/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, accentLocale, slow }),
      });
      const payload = (await response.json()) as {
        audioBase64?: string;
        contentType?: string;
        error?: string;
      };
      if (!response.ok || !payload.audioBase64) {
        throw new Error(payload.error ?? "Neural classroom audio is currently unavailable.");
      }
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(`data:${payload.contentType ?? "audio/mpeg"};base64,${payload.audioBase64}`);
      audioRef.current = audio;
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to play classroom audio.");
    } finally {
      setPlayingAudioId(null);
    }
  };

  const toggleModule = async (moduleId: string) => {
    if (!course) return;
    const isCompleting = !completed.has(moduleId);

    if (isCompleting) {
      const targetModule = course.modules.find((m) => m.id === moduleId);
      const moduleBlocks = targetModule?.blocks ?? [];
      const missingDrill = moduleBlocks.find(
        (b) => b.type === "error_diagnosis_drill" && !selectedOptions[b.id],
      );
      if (missingDrill) {
        setActiveModuleId(moduleId);
        setError(`Complete the diagnosis drill "${missingDrill.title}" before marking this module complete.`);
        return;
      }
      const missingStage = moduleBlocks.find(
        (b) => b.type === "lesson_stage_builder" && (stageOrderInputs[b.id] ?? "").trim().length < 10,
      );
      if (missingStage) {
        setActiveModuleId(moduleId);
        setError(`Draft your CCQ / stage plan (at least 10 characters) in "${missingStage.title}" before marking this module complete.`);
        return;
      }
    }

    setSaving(moduleId);
    setError("");
    setAwardNotice(null);
    setCommercialGateNotice(null);

    try {
      const response = await teachAuthenticatedFetch("/api/teach/course-progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id,
          moduleId,
          completed: isCompleting,
        }),
      });
      const payload = (await response.json()) as {
        enrollment?: TeachEnrollment;
        newlyAwardedCredentials?: Array<{ credentialId: string; verificationCode?: string }>;
        blockedByCommercialTier?: boolean;
        commercialGateNote?: string;
        code?: string;
        error?: string;
      };
      if (response.status === 403 && payload.code === "teach_pro_required") {
        setError(
          payload.error
          ?? "Upgrade to Lurexa Teach Pro to unlock this module and save progress.",
        );
        return;
      }
      if (!response.ok || !payload.enrollment) {
        throw new Error(payload.error ?? "Progress could not be saved.");
      }

      setEnrollment(payload.enrollment);
      if (payload.newlyAwardedCredentials && payload.newlyAwardedCredentials.length > 0) {
        const codes = payload.newlyAwardedCredentials
          .map((c) => `${c.credentialId}${c.verificationCode ? ` (${c.verificationCode})` : ""}`)
          .join(", ");
        setAwardNotice(`Credential automatically awarded via Core: ${codes}`);
      } else if (payload.blockedByCommercialTier && payload.commercialGateNote) {
        setCommercialGateNotice(payload.commercialGateNote);
      }
      if (isCompleting) {
        if (payload.enrollment.progressPercent === 100) {
          playAchievement();
        } else {
          playSuccess();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Progress could not be saved.");
    } finally {
      setSaving(null);
    }
  };

  const renderBlock = (block: TeachModuleInteractiveBlock, moduleId: string) => {
    if (block.type === "concept_brief") {
      return (
        <div key={block.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[var(--lx-ink)]">{block.title}</h4>
            {block.cefrCompanionFocus ? (
              <span className="rounded-full bg-[var(--lx-primary)]/10 px-2.5 py-0.5 text-[10px] font-black text-[var(--lx-primary)]">
                CEFR Companion · {block.cefrCompanionFocus}
              </span>
            ) : null}
          </div>
          <p className="text-xs leading-6 text-[var(--lx-muted)]">{block.summary}</p>
          <ul className="space-y-1.5 text-xs text-[var(--lx-ink)]">
            {block.keyTakeaways.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="text-[var(--lx-primary)] font-black">•</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (block.type === "classroom_audio_model") {
      return (
        <div key={block.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
                CLASSROOM AUDIO MODEL · {block.accentLocale}
              </p>
              <h4 className="text-sm font-black text-[var(--lx-ink)]">{block.title}</h4>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={playingAudioId !== null}
                onClick={() => void playTeachAudio(block.transcript, block.accentLocale, block.id, false)}
              >
                {playingAudioId === block.id ? "Playing…" : "🔊 Listen (1.0×)"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={playingAudioId !== null}
                onClick={() => void playTeachAudio(block.transcript, block.accentLocale, `${block.id}-slow`, true)}
              >
                0.8× Slow
              </Button>
            </div>
          </div>
          <blockquote className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3.5 text-xs italic text-[var(--lx-ink)]">
            “{block.transcript}”
          </blockquote>
          <p className="text-xs text-[var(--lx-muted)]">
            <strong>Notice:</strong> {block.noticePrompt}
          </p>
        </div>
      );
    }

    if (block.type === "error_diagnosis_drill") {
      const pickedId = selectedOptions[block.id];
      const picked = block.options.find((o) => o.id === pickedId);
      return (
        <div key={block.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
            PEDAGOGICAL DIAGNOSIS DRILL · {block.learnerProfile}
          </p>
          <h4 className="text-sm font-black text-[var(--lx-ink)]">{block.title}</h4>
          <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-xs font-semibold text-[var(--lx-ink)]">
            Classroom Moment: “{block.learnerUtterance}”
          </p>
          <p className="text-xs font-bold text-[var(--lx-muted)]">{block.prompt}</p>
          <div className="space-y-2">
            {block.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedOptions((prev) => {
                    const next = { ...prev, [block.id]: opt.id };
                    persistDrillState(next, stageOrderInputs);
                    return next;
                  });
                }}
                className={`w-full rounded-xl border p-3 text-left text-xs font-semibold transition ${
                  pickedId === opt.id
                    ? opt.isCorrect
                      ? "border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100"
                      : "border-rose-500 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-100"
                    : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {picked ? (
            <p className="rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] p-3 text-xs font-medium text-[var(--lx-ink)]">
              <strong>{picked.isCorrect ? "✓ Strong Pedagogical Choice:" : "⚠ Reconsider:"}</strong> {picked.rationale}
            </p>
          ) : null}
        </div>
      );
    }

    if (block.type === "l1_contrastive_lab") {
      return (
        <div key={block.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
            MULTI-L1 CONTRASTIVE PHONOLOGY LAB · {block.l1Code}
          </p>
          <h4 className="text-sm font-black text-[var(--lx-ink)]">{block.title}</h4>
          <p className="text-xs text-[var(--lx-muted)]">{block.featureName}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="sm"
              onClick={() => void playTeachAudio(block.wordA, "en-US", `${block.id}-a`)}
            >
              🔊 {block.wordA} ({block.ipaA})
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void playTeachAudio(block.wordB, "en-US", `${block.id}-b`)}
            >
              🔊 {block.wordB} ({block.ipaB})
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void playTeachAudio(`${block.wordA}. ${block.wordB}.`, "en-US", `${block.id}-ab`, true)}
            >
              Slow Contrast (0.8×)
            </Button>
          </div>
          <p className="rounded-xl bg-[var(--lx-surface)] border border-[var(--lx-border)] p-3 text-xs text-[var(--lx-ink)]">
            <strong>Classroom Coaching Cue:</strong> {block.teachingCue}
          </p>
        </div>
      );
    }

    if (block.type === "lesson_stage_builder") {
      return (
        <div key={block.id} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
            LESSON STAGE BUILDER · CEFR {block.targetCefr}
          </p>
          <h4 className="text-sm font-black text-[var(--lx-ink)]">{block.title}</h4>
          <p className="text-xs text-[var(--lx-muted)]">{block.scenario}</p>
          <div className="flex flex-wrap gap-2">
            {block.requiredStages.map((stage, i) => (
              <span
                key={stage}
                className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1 text-xs font-bold text-[var(--lx-ink)]"
              >
                {i + 1}. {stage}
              </span>
            ))}
          </div>
          <textarea
            rows={2}
            value={stageOrderInputs[block.id] ?? ""}
            onChange={(e) => {
              const value = e.target.value;
              setStageOrderInputs((prev) => {
                const next = { ...prev, [block.id]: value };
                persistDrillState(selectedOptions, next);
                return next;
              });
            }}
            placeholder={`Draft your CCQ (e.g. "${block.exampleCcq}") and how you keep TTT ≤ 35%…`}
            className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-xs text-[var(--lx-ink)]"
          />
        </div>
      );
    }

    if (block.type === "micro_teaching_sim") {
      return (
        <ClassroomSimulatorPanel
          key={block.id}
          courseId={course?.id}
          moduleId={moduleId}
          scenarioId={block.scenarioId}
          learnerPersona={block.learnerPersona}
          learnerL1={block.learnerL1}
          targetCefr={block.targetCefr}
          openingLearnerUtterance={block.openingLearnerUtterance}
          teacherGoal={block.teacherGoal}
          competencyIds={course?.competencyIds}
          evidenceTitle={`${course?.title ?? "Teach"} — ${block.title}`}
        />
      );
    }

    return null;
  };

  const sortedModules = useMemo(
    () => (course ? [...course.modules].sort((a, b) => a.order - b.order) : []),
    [course]
  );

  return (
    <TeachShell active="Learning">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1220px] px-5 py-10 sm:px-8">
          {loading ? (
            <div role="status" className="py-20 text-center text-sm font-bold text-[var(--lx-muted)]">
              Loading interactive course…
            </div>
          ) : !course ? (
            <div className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8">
              <h1 className="text-2xl font-black">Course not found</h1>
              <Link href="/courses" className="mt-4 inline-flex text-sm font-extrabold text-[var(--lx-secondary)]">
                Back to professional learning →
              </Link>
            </div>
          ) : (
            <>
              <section className="rounded-[34px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
                  <span>{course.track.replaceAll("-", " ")}</span>
                  {course.epgDomain ? <span>· {course.epgDomain}</span> : null}
                  {course.pathway ? <span>· {course.pathway} pathway</span> : null}
                </div>
                <h1 className="mt-3 max-w-4xl text-3xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)] sm:text-5xl">
                  {course.title}
                </h1>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">{course.description}</p>
                <div className="mt-6">
                  <div className="h-3 overflow-hidden rounded-full bg-[var(--lx-border)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)] transition-all"
                      style={{ width: `${enrollment?.progressPercent ?? 0}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[var(--lx-muted)]">
                    <span>{enrollment?.progressPercent ?? 0}% complete (Server-Governed Core Enrollment)</span>
                    {course.id === "t1-the-first-coherent-lesson" ? (
                      <Link
                        href="/courses/t1-the-first-coherent-lesson/capstone"
                        className="rounded-xl bg-[var(--lx-primary)] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95"
                      >
                        Open T1 Capstone Defense →
                      </Link>
                    ) : null}
                  </div>
                </div>
              </section>

              {isStarter ? (
                <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[var(--lx-card-shadow)]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning">Teach Starter</Badge>
                      {course.id === TEACH_STARTER_PREVIEW_COURSE_ID ? (
                        <Badge variant="info">Starter Preview · Module 1 Unlocked</Badge>
                      ) : (
                        <Badge variant="warning">🔒 Teach Pro Required</Badge>
                      )}
                      {ultraDiscountEligible ? (
                        <Badge variant="success">25% Ultra Bridge Discount Unlocked</Badge>
                      ) : null}
                    </div>
                    <p className="text-xs font-bold leading-5 text-[var(--lx-ink)]">
                      {course.id === TEACH_STARTER_PREVIEW_COURSE_ID
                        ? "Module 1 is unlocked free in Teach Starter. Upgrade to Lurexa Teach Pro to unlock Modules 2–4, simulator voice minutes, and verified LTX credential issuance."
                        : "This professional development course is unlocked with Lurexa Teach Pro, Teach for Schools, or a verified educator grant."}
                    </p>
                  </div>
                  <Link
                    href="/billing"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                  >
                    Upgrade to Teach Pro →
                  </Link>
                </section>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-5 rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-bold text-[var(--lx-destructive)]"
                >
                  {error}
                </p>
              ) : null}

              {awardNotice ? (
                <p
                  role="status"
                  className="mt-5 rounded-2xl border border-emerald-400 bg-emerald-50 p-4 text-sm font-bold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  🎉 {awardNotice}
                </p>
              ) : null}

              {commercialGateNotice ? (
                <div
                  role="status"
                  className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-[var(--lx-warning-surface)] p-4 text-sm font-bold text-[var(--lx-ink)]"
                >
                  <span>{commercialGateNotice}</span>
                  <Link
                    href="/billing"
                    className="inline-flex min-h-10 items-center rounded-xl bg-[var(--lx-primary)] px-4 text-xs font-extrabold text-white"
                  >
                    Upgrade to Teach Pro →
                  </Link>
                </div>
              ) : null}

              <section className="mt-7 grid gap-6 lg:grid-cols-[1fr_.34fr]">
                <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-7 space-y-6">
                  <div>
                    <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                      INTERACTIVE LEARNING SEQUENCE
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                      Modules, Drills &amp; Classroom Simulations
                    </h2>
                  </div>

                  {sortedModules.map((module, moduleIndex) => {
                    const isStarterPreviewModule =
                      isStarter
                      && course.id === TEACH_STARTER_PREVIEW_COURSE_ID
                      && moduleIndex === 0;
                    const isModuleLocked =
                      isStarter
                      && !(course.id === TEACH_STARTER_PREVIEW_COURSE_ID && moduleIndex === 0);
                    const isExpanded = !isModuleLocked && activeModuleId === module.id;
                    const isDone = completed.has(module.id);

                    return (
                      <div key={module.id} className="border-t border-[var(--lx-border)] pt-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex items-start gap-4 flex-1 min-w-0">
                            {isModuleLocked ? (
                              <span
                                aria-label="Locked — requires Teach Pro"
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-sm font-black text-[var(--lx-muted)]"
                              >
                                🔒
                              </span>
                            ) : (
                              <Button
                                type="button"
                                variant="unstyled"
                                onClick={() => void toggleModule(module.id)}
                                disabled={saving === module.id}
                                aria-pressed={isDone}
                                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border text-sm font-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                                  isDone
                                    ? "border-[var(--lx-success)] bg-emerald-500/10 text-[var(--lx-success)]"
                                    : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-primary)]"
                                }`}
                              >
                                {saving === module.id ? "…" : isDone ? "✓" : module.order}
                              </Button>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {isModuleLocked ? (
                                  <h3 className="text-lg font-black text-[var(--lx-muted)]">
                                    {module.title}
                                  </h3>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setActiveModuleId(isExpanded ? null : module.id)}
                                    className="text-left group"
                                  >
                                    <h3 className="text-lg font-black text-[var(--lx-ink)] group-hover:text-[var(--lx-primary)]">
                                      {module.title}
                                    </h3>
                                  </button>
                                )}
                                {isStarterPreviewModule ? (
                                  <Badge variant="info">Starter Preview</Badge>
                                ) : null}
                                {isModuleLocked ? (
                                  <Badge variant="warning">🔒 Teach Pro</Badge>
                                ) : null}
                              </div>
                              <p className="mt-1 text-xs leading-6 text-[var(--lx-muted)]">
                                {module.description ||
                                  (isModuleLocked
                                    ? "Unlock this module's interactive drills, classroom simulations, and Core progress tracking with Lurexa Teach Pro."
                                    : "Complete the interactive drills and micro-teaching practice below, then mark this module complete.")}
                              </p>
                            </div>
                          </div>

                          {isModuleLocked ? (
                            <Link
                              href="/billing"
                              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-4 text-xs font-extrabold text-white shadow-xs transition hover:opacity-90"
                            >
                              Upgrade to Teach Pro →
                            </Link>
                          ) : (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setActiveModuleId(isExpanded ? null : module.id)}
                            >
                              {isExpanded ? "Hide Activities" : `Open Activities (${module.blocks?.length ?? 0})`}
                            </Button>
                          )}
                        </div>

                        {isExpanded && module.blocks && module.blocks.length > 0 ? (
                          <div className="space-y-4 pl-0 sm:pl-14">
                            {module.blocks.map((block) => renderBlock(block, module.id))}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              <Button
                                type="button"
                                variant="primary"
                                disabled={saving === module.id}
                                onClick={() => void toggleModule(module.id)}
                              >
                                {isDone ? "✓ Module Completed (Click to undo)" : "Mark Module Complete →"}
                              </Button>
                              {module.evidenceRequired ? (
                                <Link
                                  href={`/growth?courseId=${course.id}&moduleId=${module.id}`}
                                  className="text-xs font-extrabold text-[var(--lx-secondary)] hover:underline"
                                >
                                  Or upload external portfolio artifact →
                                </Link>
                              ) : null}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </article>

                <aside className="space-y-5">
                  <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
                    <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                      EDUCATOR CAPABILITIES
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {course.competencyIds.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-primary)]"
                        >
                          {item.replaceAll("-", " ")}
                        </span>
                      ))}
                    </div>
                  </article>

                  <article className="rounded-[28px] border border-amber-300 bg-[var(--lx-warning-surface)] p-6">
                    <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-warning)]">
                      COMPLETION &amp; CREDENTIAL RULE
                    </p>
                    <p className="mt-3 text-xs leading-6 text-[var(--lx-ink)]">
                      Module completion is recorded through Core&apos;s server API and automatically checks credential eligibility. Evidence-required credentials still require human mentor verification of submitted portfolio evidence — automated simulations never self-certify.
                    </p>
                  </article>
                </aside>
              </section>
            </>
          )}
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}

export default function CourseRuntimePage() {
  return <InteractiveTeachCoursePlayer />;
}
