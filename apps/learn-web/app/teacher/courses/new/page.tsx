"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@lurexa/ui/Button";
import { Input } from "@lurexa/ui/Input";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Modal } from "@lurexa/ui/Modal";
import { AuthService, OrganizationService } from "@lurexa/backend";
import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { authenticatedFetch } from "../../../../lib/authenticated-fetch";
import { TeacherWorkspaceBanner } from "../../components/TeacherWorkspaceBanner";
import {
  buildActivityBlocks,
  LearningActivityEditor,
  readActivityDrafts,
  type ActivityDraft,
} from "./LearningActivityEditor";
import {
  buildLearningCapabilityBlocks,
  LearningCapabilityEditor,
  readLearningCapabilityDrafts,
  type CapabilityDraft,
} from "./LearningCapabilityEditor";

async function saveCourseChange<T>(body: Record<string, unknown>): Promise<T> {
  const response = await authenticatedFetch("/api/learning", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "Unable to save course changes.");
  return payload;
}

type ModuleSummary = { id: string; title: string };

type TeacherCoursePayload = Array<{
  course: Course;
  lessons: Array<{ moduleTitle: string; lesson: Lesson }>;
}> & { error?: string };

function CourseBuilderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedCourseId = searchParams.get("courseId");
  const requestedLessonId = searchParams.get("lessonId");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [modules, setModules] = useState<ModuleSummary[]>([]);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [activeCourseStatus, setActiveCourseStatus] = useState<Course["status"]>("draft");
  const [activeCourseReviewNotes, setActiveCourseReviewNotes] = useState<string | null>(null);
  const [activeCourseApproverLabel, setActiveCourseApproverLabel] = useState<string | null>(null);
  const [studioAuthorUrl, setStudioAuthorUrl] = useState<string>(
    `${process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL || "https://studio.lurexa.org"}/author`,
  );
  const [usedStudioObjectIds, setUsedStudioObjectIds] = useState<string[]>([]);
  const [submissionNotes, setSubmissionNotes] = useState("");

  const [aiTopic, setAiTopic] = useState("");
  const [aiCefr, setAiCefr] = useState<"A1" | "A2" | "B1" | "B2" | "C1" | "C2">("A2");
  const [aiCulturalContext, setAiCulturalContext] = useState<
    "dominican" | "caribbean" | "latin_american" | "global"
  >("dominican");
  const [aiL1Profile, setAiL1Profile] = useState<"es-DO" | "es-PR" | "es-MX" | "es-CO">("es-DO");
  const [aiActivityType, setAiActivityType] = useState<
    | "single_choice"
    | "short_response"
    | "cloze_dialogue"
    | "error_spotting"
    | "minimal_pair_discrimination"
    | "sentence_builder"
    | "mediation_relay"
    | "online_interaction"
    | "timed_fluency"
  >("single_choice");
  const [lastAiDeclaration, setLastAiDeclaration] = useState<{
    source: string;
    pedagogicalObjective: string;
    competencyIds: string[];
    expectedLearnerAction: string;
    feedbackBehavior: string;
    evidencePurpose: string;
    lintWarnings: string[];
  } | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  const [loading, setLoading] = useState(false);
  const [teacherContext, setTeacherContext] = useState<{ orgId: string; userId: string } | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleSummary | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonContent, setLessonContent] = useState("");
  const [activityDrafts, setActivityDrafts] = useState<ActivityDraft[]>([]);
  const [capabilityDrafts, setCapabilityDrafts] = useState<CapabilityDraft[]>([]);
  const [lessonsByModule, setLessonsByModule] = useState<Record<string, Lesson[]>>({});
  const [isSavingLesson, setIsSavingLesson] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pendingDeleteLesson, setPendingDeleteLesson] = useState<{ moduleId: string; lessonId: string } | null>(null);
  const [studioObjects, setStudioObjects] = useState<Array<{
    id: string;
    name: string;
    cefrLevel: string;
    pedagogicalObjective: string;
    competencyIds?: string[];
    promptPreview?: string;
    activity?: Record<string, unknown>;
  }>>([]);

  useEffect(() => {
    return AuthService.onUserChanged(async (user) => {
      if (!user) return;
      const memberships = await OrganizationService.getMembershipsForUser(user.uid);
      const membership = memberships.find((item) => ["owner", "admin", "teacher"].includes(item.role));
      if (membership) setTeacherContext({ orgId: membership.orgId, userId: user.uid });
      try {
        const previewRes = await authenticatedFetch(
          `/api/learning?courseApproverPreview=1${membership ? `&orgId=${encodeURIComponent(membership.orgId)}` : ""}`,
        );
        if (previewRes.ok) {
          const preview = (await previewRes.json()) as {
            approverTarget?: { approverDisplayLabel?: string };
            studioAccess?: { authorUrl?: string };
          };
          if (preview.approverTarget?.approverDisplayLabel) {
            setActiveCourseApproverLabel(preview.approverTarget.approverDisplayLabel);
          }
          if (preview.studioAccess?.authorUrl) {
            setStudioAuthorUrl(preview.studioAccess.authorUrl);
          }
        }
      } catch {
        // Non-blocking approver preview
      }
      try {
        const res = await authenticatedFetch("/api/studio/published");
        if (res.ok) {
          const data = (await res.json()) as { objects?: typeof studioObjects };
          setStudioObjects(data.objects ?? []);
        }
      } catch {
        // Optional published Studio catalog hydration
      }
    });
  }, []);

  useEffect(() => {
    if (!requestedCourseId) return;
    return AuthService.onUserChanged(async (user) => {
      if (!user) return;
      try {
        const response = await authenticatedFetch("/api/learning?teacherDashboard=1");
        const payload = await response.json() as TeacherCoursePayload;
        if (!response.ok) throw new Error(payload.error ?? "Unable to load this course.");
        const selected = payload.find((item) => item.course.id === requestedCourseId);
        if (!selected) throw new Error("Course not found or unavailable to this teacher.");

        setActiveCourseId(selected.course.id);
        setActiveCourseStatus(selected.course.status);
        setActiveCourseReviewNotes(selected.course.reviewNotes ?? null);
        if (selected.course.approvalTargetLabel) {
          setActiveCourseApproverLabel(selected.course.approvalTargetLabel);
        }
        if (Array.isArray(selected.course.studioObjectIds)) {
          setUsedStudioObjectIds(selected.course.studioObjectIds);
        }
        setTitle(selected.course.title);
        setDescription(selected.course.description);

        const grouped = selected.lessons.reduce<Record<string, Lesson[]>>((current, entry) => ({
          ...current,
          [entry.lesson.moduleId]: [...(current[entry.lesson.moduleId] ?? []), entry.lesson],
        }), {});
        setLessonsByModule(grouped);

        const moduleNames = new Map(selected.lessons.map((entry) => [entry.lesson.moduleId, entry.moduleTitle]));
        setModules([...moduleNames.entries()].map(([id, moduleTitle]) => ({ id, title: moduleTitle })));

        if (requestedLessonId) {
          const requested = selected.lessons.find((entry) => entry.lesson.id === requestedLessonId)?.lesson;
          if (!requested) throw new Error("Lesson not found in this course.");
          openLessonEditor({ id: requested.moduleId, title: moduleNames.get(requested.moduleId) ?? "Module" }, requested);
        }
      } catch (error: unknown) {
        setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Unable to load this course." });
      }
    });
  }, [requestedCourseId, requestedLessonId]);

  function openLessonEditor(module: ModuleSummary, lesson?: Lesson) {
    setActiveModule(module);
    setEditingLesson(lesson ?? null);
    setLessonTitle(lesson?.title ?? "");
    setLessonContent(String(lesson?.contentBlocks.find((block) => block.type === "text")?.data.text ?? ""));
    setActivityDrafts(lesson ? readActivityDrafts(lesson) : []);
    setCapabilityDrafts(lesson ? readLearningCapabilityDrafts(lesson) : []);
    setAiTopic(lesson?.title ?? "");
  }

  function closeLessonEditor() {
    setActiveModule(null);
    setEditingLesson(null);
    setLessonTitle("");
    setLessonContent("");
    setActivityDrafts([]);
    setCapabilityDrafts([]);
  }

  function importStudioObject(obj: (typeof studioObjects)[number]) {
    const act = (obj.activity ?? {}) as Record<string, unknown>;
    const newDraft: ActivityDraft = {
      id: crypto.randomUUID(),
      order: activityDrafts.length + 10,
      type: (typeof act.type === "string" ? act.type : "short_response") as ActivityDraft["type"],
      stage: "GUIDED_PRACTICE",
      title: obj.name,
      instructions: typeof act.instructions === "string" ? act.instructions : obj.pedagogicalObjective,
      prompt: typeof act.prompt === "string" ? act.prompt : obj.promptPreview ?? obj.pedagogicalObjective,
      options: Array.isArray(act.options) ? act.options.map(String).join("\n") : "",
      correctAnswers: Array.isArray(act.correctAnswers) ? act.correctAnswers.map(String).join("\n") : "",
      explanation: typeof act.explanation === "string" ? act.explanation : "",
      competencyIds: (obj.competencyIds ?? []).join(", ") || `EN.${obj.cefrLevel}.STUDIO`,
      estimatedMinutes: 4,
      preservedRaw: act.type ? act : undefined,
    };
    setActivityDrafts((prev) => [...prev, newDraft]);
    setUsedStudioObjectIds((prev) => (prev.includes(obj.id) ? prev : [...prev, obj.id]));
  }

  async function handleGenerateWithStudioAi() {
    if (aiTopic.trim().length < 3) {
      setStatusMessage({ tone: "error", text: "Enter a lesson topic (at least 3 characters) to generate with Studio AI." });
      return;
    }
    setIsGeneratingAi(true);
    setStatusMessage(null);
    try {
      const response = await authenticatedFetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          cefrLevel: aiCefr,
          activityType: aiActivityType,
          l1ProfileIds: [aiL1Profile],
          culturalContext: aiCulturalContext,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        source?: string;
        lintReport?: {
          passed?: boolean;
          warnings?: string[];
        };
        draft?: {
          name?: string;
          canDoStatement?: string;
          pedagogicalObjective?: string;
          expectedLearnerAction?: string;
          feedbackBehavior?: string;
          evidencePurpose?: string;
          promptPreview?: string;
          l1TransferNotes?: string;
          competencyIds?: string[];
          activity?: {
            type?: string;
            title?: string;
            instructions?: string;
            prompt?: string;
            options?: string[];
            correctAnswers?: string[];
            explanation?: string;
            competencyIds?: string[];
          };
        };
      };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error || "Unable to generate lesson draft with Studio AI.");
      }

      const d = payload.draft;
      const compIds = d.activity?.competencyIds ?? d.competencyIds ?? [`EN.${aiCefr}.COMM`];
      const objective = d.pedagogicalObjective || `Build ${aiCefr} communicative control around ${aiTopic.trim()}.`;
      const learnerAction = d.expectedLearnerAction || "Complete the interactive prompt and review formative feedback.";
      const feedbackBehavior = d.feedbackBehavior || "Confirm meaning first and offer one clear intelligibility-first tip.";
      const evidencePurpose = d.evidencePurpose || "practice";
      const lintWarnings = Array.isArray(payload.lintReport?.warnings)
        ? payload.lintReport.warnings.filter((w): w is string => typeof w === "string")
        : [];

      setLastAiDeclaration({
        source: payload.source === "mind_ai" ? "Lurexa Mind AI" : "Structured Template",
        pedagogicalObjective: objective,
        competencyIds: compIds,
        expectedLearnerAction: learnerAction,
        feedbackBehavior,
        evidencePurpose,
        lintWarnings,
      });

      if (!lessonTitle.trim()) {
        setLessonTitle(d.name || `${aiCefr}: ${aiTopic.trim()}`);
      }
      const sections = [
        d.canDoStatement ? `Can-Do Goal (${aiCefr}): ${d.canDoStatement}` : "",
        `Objective: ${objective}`,
        `Competencies: ${compIds.join(", ")}`,
        `Expected Learner Action: ${learnerAction}`,
        `Feedback Behavior: ${feedbackBehavior}`,
        `Evidence Purpose: ${evidencePurpose}`,
        d.promptPreview ? `Practice Scenario:\n${d.promptPreview}` : "",
        d.l1TransferNotes ? `L1 Transfer Note (${aiL1Profile} → English):\n${d.l1TransferNotes}` : "",
      ].filter(Boolean);
      setLessonContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${sections.join("\n\n")}` : sections.join("\n\n")));

      if (d.activity) {
        const act = d.activity;
        const combinedInstructions = act.instructions && act.instructions.trim() !== learnerAction.trim()
          ? `${act.instructions.trim()} (${learnerAction})`
          : learnerAction;
        const combinedExplanation = act.explanation && act.explanation.trim() !== feedbackBehavior.trim()
          ? `${act.explanation.trim()} — Feedback: ${feedbackBehavior}`
          : feedbackBehavior;
        const nextDraft: ActivityDraft = {
          id: crypto.randomUUID(),
          order: activityDrafts.length + 10,
          type: (act.type || aiActivityType) as ActivityDraft["type"],
          stage: "GUIDED_PRACTICE",
          title: act.title || d.name || `${aiCefr} Practice: ${aiTopic.trim()}`,
          instructions: combinedInstructions,
          prompt: act.prompt || d.promptPreview || aiTopic.trim(),
          options: Array.isArray(act.options) ? act.options.join("\n") : "",
          correctAnswers: Array.isArray(act.correctAnswers) ? act.correctAnswers.join("\n") : "",
          explanation: combinedExplanation,
          competencyIds: compIds.join(", "),
          estimatedMinutes: 4,
        };
        setActivityDrafts((prev) => [...prev, nextDraft]);
      }

      setStatusMessage({
        tone: "success",
        text: `Studio AI draft generated (${payload.source === "mind_ai" ? "Lurexa Mind AI" : "Structured Template"}). Review and edit pedagogical declarations before saving.`,
      });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to generate with Studio AI." });
    } finally {
      setIsGeneratingAi(false);
    }
  }

  async function handleCreateCourse(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setStatusMessage(null);
    try {
      if (!teacherContext) throw new Error("A teacher organization is required.");
      const course = await saveCourseChange<Course>({ action: "createCourse", title, description, subject: "english" });
      setActiveCourseId(course.id);
      setActiveCourseStatus(course.status);
      setStatusMessage({ tone: "success", text: "Course draft created! Add modules and use Studio AI to author lessons." });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to create course." });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveLesson(event: React.FormEvent) {
    event.preventDefault();
    if (!activeModule || !lessonTitle.trim() || !lessonContent.trim()) return;
    setIsSavingLesson(true);
    setStatusMessage(null);
    try {
      const textBlock: ContentBlock = {
        id: editingLesson?.contentBlocks.find((block) => block.type === "text")?.id ?? crypto.randomUUID(),
        type: "text",
        data: { text: lessonContent.trim() },
        order: 1,
      };
      // Preserve any non-text, non-interactive blocks (e.g. vocabulary, video, audio) untouched
      const preservedOtherBlocks = (editingLesson?.contentBlocks ?? []).filter(
        (block) => block.type !== "text" && block.type !== "interactive"
      );
      const contentBlocks = [
        textBlock,
        ...preservedOtherBlocks,
        ...buildActivityBlocks(activityDrafts),
        ...buildLearningCapabilityBlocks(capabilityDrafts),
      ].sort((first, second) => first.order - second.order);
      const estimatedMinutes = Math.max(5, Math.round(
        3
        + activityDrafts.reduce((sum, item) => sum + item.estimatedMinutes, 0)
        + capabilityDrafts.reduce((sum, item) => sum + item.estimatedMinutes, 0),
      ));

      const lesson = editingLesson
        ? await saveCourseChange<Lesson>({ action: "updateLesson", lessonId: editingLesson.id, title: lessonTitle.trim(), contentBlocks })
        : await saveCourseChange<Lesson>({
            action: "saveLesson",
            moduleId: activeModule.id,
            title: lessonTitle.trim(),
            contentBlocks,
            order: (lessonsByModule[activeModule.id]?.length ?? 0) + 1,
            estimatedMinutes,
          });

      setLessonsByModule((current) => ({
        ...current,
        [activeModule.id]: editingLesson
          ? (current[activeModule.id] ?? []).map((item) => item.id === lesson.id ? lesson : item)
          : [...(current[activeModule.id] ?? []), lesson],
      }));
      closeLessonEditor();
      setStatusMessage({ tone: "success", text: editingLesson ? "Lesson updated." : "Lesson saved." });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to save lesson." });
    } finally {
      setIsSavingLesson(false);
    }
  }

  async function handleDeleteLesson(moduleId: string, lesson: Lesson) {
    setPendingDeleteLesson(null);
    setStatusMessage(null);
    try {
      await saveCourseChange<{ ok: true }>({ action: "deleteLesson", lessonId: lesson.id });
      setLessonsByModule((current) => ({
        ...current,
        [moduleId]: (current[moduleId] ?? []).filter((item) => item.id !== lesson.id),
      }));
      setStatusMessage({ tone: "success", text: `Deleted lesson “${lesson.title}”.` });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to delete lesson." });
    }
  }

  async function handleSubmitForApproval() {
    if (!activeCourseId) return;
    setIsSubmittingApproval(true);
    setStatusMessage(null);
    try {
      const response = await saveCourseChange<{
        course: Course;
        approverTarget: { approverDisplayLabel: string };
      }>({
        action: "submitCourseForApproval",
        courseId: activeCourseId,
        submissionNotes: submissionNotes.trim() || undefined,
        studioObjectIds: usedStudioObjectIds.length > 0 ? usedStudioObjectIds : undefined,
      });
      setActiveCourseStatus(response.course.status);
      setActiveCourseApproverLabel(response.approverTarget.approverDisplayLabel);
      setStatusMessage({
        tone: "success",
        text: `Course submitted for approval to ${response.approverTarget.approverDisplayLabel}. It will be published once approved.`,
      });
    } catch (error: unknown) {
      setStatusMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Failed to submit course for approval.",
      });
    } finally {
      setIsSubmittingApproval(false);
    }
  }

  async function handleAddModule() {
    if (!activeCourseId || !newModuleTitle.trim()) return;
    setStatusMessage(null);
    try {
      const createdModule = await saveCourseChange<Module>({
        action: "addModule",
        courseId: activeCourseId,
        title: newModuleTitle.trim(),
        order: modules.length + 1,
      });
      setModules((current) => [...current, { id: createdModule.id, title: createdModule.title }]);
      setNewModuleTitle("");
      setStatusMessage({ tone: "success", text: `Added module “${createdModule.title}”.` });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to add module." });
    }
  }

  const courseStatusBadge =
    activeCourseStatus === "published"
      ? { variant: "success" as const, label: "Published" }
      : activeCourseStatus === "pending_approval"
        ? { variant: "info" as const, label: "Pending Approval" }
        : activeCourseStatus === "changes_requested"
          ? { variant: "danger" as const, label: "Changes Requested" }
          : { variant: "warning" as const, label: activeCourseId ? "Draft" : "Unsaved" };

  return (
    <>
      <TeacherWorkspaceBanner
        title="Course Builder"
        subtitle="Design modules, lessons, and activities with Lurexa Studio AI, then submit for approval."
        breadcrumbs={[{ label: "Dashboard", href: "/teacher/dashboard" }, { label: "Courses", href: "/teacher/courses" }, { label: "Builder" }]}
        actions={
          <>
            <Badge variant={courseStatusBadge.variant}>{courseStatusBadge.label}</Badge>
            <a
              href={studioAuthorUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]"
            >
              Open Lurexa Studio ↗
            </a>
            {activeCourseId && activeCourseStatus !== "published" ? (
              <Button variant="primary" onClick={handleSubmitForApproval} isLoading={isSubmittingApproval}>
                {activeCourseStatus === "pending_approval" ? "Resubmit for Approval" : "Submit Course for Approval"}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => router.push("/teacher/courses")}>Return to courses</Button>
          </>
        }
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {statusMessage ? (
          <div
            role={statusMessage.tone === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm font-semibold ${
              statusMessage.tone === "error"
                ? "border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
                : "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-100"
            }`}
          >
            <span>{statusMessage.text}</span>
            <button type="button" onClick={() => setStatusMessage(null)} className="text-xs font-bold underline">Dismiss</button>
          </div>
        ) : null}

        {activeCourseStatus === "changes_requested" && activeCourseReviewNotes ? (
          <div role="alert" className="rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-semibold text-[var(--lx-destructive-text)]">
            Reviewer requested changes: {activeCourseReviewNotes}
          </div>
        ) : null}

        {/* Approval governance & Studio access strip */}
        <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-black uppercase tracking-wider text-[var(--lx-primary)]">
              Course Approval Routing
            </p>
            <p className="text-[var(--lx-muted)]">
              Once your modules and lessons are ready, this course is reviewed by{" "}
              <strong className="text-[var(--lx-ink)]">{activeCourseApproverLabel || "your Institution Admin or Lurexa Super Admin"}</strong>{" "}
              before publishing to learners (self-approval is disabled).
            </p>
          </div>
          <a
            href={studioAuthorUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-xl border border-[var(--lx-primary)]/40 bg-[var(--lx-primary)]/10 px-3.5 py-2 font-black text-[var(--lx-primary)] hover:bg-[var(--lx-primary)]/15"
          >
            Launch Studio AI Workspace ↗
          </a>
        </div>

        <Card title="1. Course Overview" subtitle="General course configuration">
          <form onSubmit={handleCreateCourse} className="space-y-4 pt-2">
            <Input label="Course Title" placeholder="e.g. English B1 — Conversational Basics" value={title} onChange={(event) => setTitle(event.target.value)} disabled={Boolean(activeCourseId)} required />
            <Input label="Description" placeholder="Summary of learning goals..." value={description} onChange={(event) => setDescription(event.target.value)} disabled={Boolean(activeCourseId)} required />
            {!activeCourseId ? <Button type="submit" variant="primary" isLoading={loading}>Create Course Shell</Button> : null}
          </form>
        </Card>

        {activeCourseId ? (
          <Card title="2. Course Modules" subtitle="Organize lessons into sequential modules">
            <div className="space-y-4 pt-2">
              <div className="flex gap-3">
                <Input placeholder="Module title" value={newModuleTitle} onChange={(event) => setNewModuleTitle(event.target.value)} />
                <Button variant="secondary" onClick={handleAddModule}>+ Add Module</Button>
              </div>

              <div className="space-y-3 pt-4">
                {modules.map((module, index) => (
                  <section key={module.id} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--lx-primary)]">Module {index + 1}</span>
                        <h2 className="font-semibold text-[var(--lx-ink)]">{module.title}</h2>
                        <p className="text-xs text-[var(--lx-muted)]">{lessonsByModule[module.id]?.length ?? 0} lesson(s)</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => openLessonEditor(module)}>+ Add Lesson</Button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {(lessonsByModule[module.id] ?? []).map((lesson) => (
                        <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lx-border)] pt-3 text-sm">
                          <span className="text-[var(--lx-ink)]">{lesson.title}</span>
                          <span className="flex flex-wrap items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => openLessonEditor(module, lesson)}>Edit</Button>
                            {pendingDeleteLesson?.lessonId === lesson.id ? (
                              <span role="group" aria-label={`Confirm deleting lesson ${lesson.title}`} className="flex items-center gap-2">
                                <Button variant="destructive" size="sm" onClick={() => void handleDeleteLesson(module.id, lesson)}>Confirm delete</Button>
                                <Button variant="secondary" size="sm" onClick={() => setPendingDeleteLesson(null)}>Cancel</Button>
                              </span>
                            ) : (
                              <Button variant="destructive" size="sm" onClick={() => setPendingDeleteLesson({ moduleId: module.id, lessonId: lesson.id })}>Delete</Button>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </Card>
        ) : null}

        {activeCourseId && activeCourseStatus !== "published" ? (
          <Card
            title="3. Submit for Approval"
            subtitle={`Assigned reviewer: ${activeCourseApproverLabel || "Institution Admin or Lurexa Super Admin"}`}
          >
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-bold text-[var(--lx-muted)]">
                Submission Notes for Reviewer (optional)
                <textarea
                  value={submissionNotes}
                  onChange={(event) => setSubmissionNotes(event.target.value)}
                  rows={2}
                  placeholder="e.g. Covers A2 listening & speaking basics for Cohort B; includes Studio AI activities."
                  className="mt-1.5 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-sm text-[var(--lx-ink)]"
                />
              </label>
              <Button variant="primary" onClick={handleSubmitForApproval} isLoading={isSubmittingApproval}>
                {activeCourseStatus === "pending_approval" ? "Resubmit Course for Approval" : "Submit Course for Approval"}
              </Button>
            </div>
          </Card>
        ) : null}
      </div>

      <Modal
        isOpen={activeModule !== null}
        onClose={closeLessonEditor}
        title={activeModule ? `${editingLesson ? "Edit" : "Add"} lesson ${editingLesson ? "in" : "to"} ${activeModule.title}` : "Add lesson"}
      >
        <form onSubmit={handleSaveLesson} className="space-y-4">
          {/* Inline Studio AI Lesson & Activity Assistant */}
          <div className="rounded-xl border border-[var(--lx-primary)]/30 bg-[var(--lx-primary)]/5 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-[var(--lx-primary)]">
                Studio AI Lesson &amp; Activity Assistant (Lurexa Mind)
              </p>
              <a
                href={studioAuthorUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-[var(--lx-secondary)] underline"
              >
                Full Studio ↗
              </a>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                aria-label="Lesson topic for Studio AI"
                value={aiTopic}
                onChange={(event) => setAiTopic(event.target.value)}
                placeholder="Topic (e.g. Ordering at a café)"
                className="sm:col-span-3 min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 text-xs font-medium text-[var(--lx-ink)]"
              />
              <select
                value={aiCefr}
                onChange={(event) => setAiCefr(event.target.value as typeof aiCefr)}
                aria-label="Target CEFR level"
                className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 text-xs font-semibold text-[var(--lx-ink)]"
              >
                <option value="A1">CEFR A1</option>
                <option value="A2">CEFR A2</option>
                <option value="B1">CEFR B1</option>
                <option value="B2">CEFR B2</option>
                <option value="C1">CEFR C1</option>
                <option value="C2">CEFR C2</option>
              </select>
              <select
                value={aiCulturalContext}
                onChange={(event) => setAiCulturalContext(event.target.value as typeof aiCulturalContext)}
                aria-label="Cultural context"
                className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 text-xs font-semibold text-[var(--lx-ink)]"
              >
                <option value="dominican">Dominican Context</option>
                <option value="caribbean">Caribbean Context</option>
                <option value="latin_american">Latin American</option>
                <option value="global">Global / International</option>
              </select>
              <select
                value={aiL1Profile}
                onChange={(event) => setAiL1Profile(event.target.value as typeof aiL1Profile)}
                aria-label="Learner L1 profile"
                className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 text-xs font-semibold text-[var(--lx-ink)]"
              >
                <option value="es-DO">L1: Dominican Spanish (es-DO)</option>
                <option value="es-PR">L1: Puerto Rican Spanish (es-PR)</option>
                <option value="es-MX">L1: Mexican Spanish (es-MX)</option>
                <option value="es-CO">L1: Colombian Spanish (es-CO)</option>
              </select>
              <select
                value={aiActivityType}
                onChange={(event) => setAiActivityType(event.target.value as typeof aiActivityType)}
                aria-label="Activity type"
                className="sm:col-span-2 min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-2.5 text-xs font-semibold text-[var(--lx-ink)]"
              >
                <option value="single_choice">Single Choice</option>
                <option value="short_response">Short Response</option>
                <option value="cloze_dialogue">Cloze Dialogue</option>
                <option value="error_spotting">Error Spotting</option>
                <option value="minimal_pair_discrimination">Minimal Pair Discrimination (Phonetics)</option>
                <option value="sentence_builder">Sentence Builder</option>
                <option value="mediation_relay">Mediation Relay</option>
                <option value="online_interaction">Online Interaction</option>
                <option value="timed_fluency">Timed Fluency</option>
              </select>
              <Button
                type="button"
                size="sm"
                variant="primary"
                isLoading={isGeneratingAi}
                onClick={() => void handleGenerateWithStudioAi()}
              >
                Generate Draft
              </Button>
            </div>
            {lastAiDeclaration ? (
              <div className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-[11px] space-y-1 text-[var(--lx-ink)]">
                <p className="font-black text-[var(--lx-primary)]">
                  Pedagogical Declaration ({lastAiDeclaration.source})
                </p>
                <p><strong>Objective:</strong> {lastAiDeclaration.pedagogicalObjective}</p>
                <p><strong>Competencies:</strong> {lastAiDeclaration.competencyIds.join(", ")}</p>
                <p><strong>Expected Action:</strong> {lastAiDeclaration.expectedLearnerAction}</p>
                <p><strong>Feedback Behavior:</strong> {lastAiDeclaration.feedbackBehavior}</p>
                <p><strong>Evidence Purpose:</strong> {lastAiDeclaration.evidencePurpose}</p>
                {lastAiDeclaration.lintWarnings.length > 0 ? (
                  <p className="text-[var(--lx-warning-text)] font-semibold">
                    CEFR lint notes: {lastAiDeclaration.lintWarnings.join(" · ")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <Input label="Lesson title" value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} required />
          <label className="block text-sm font-medium text-[var(--lx-muted)]">
            Lesson content
            <textarea className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[var(--lx-ink)]" value={lessonContent} onChange={(event) => setLessonContent(event.target.value)} rows={8} required />
          </label>

          {studioObjects.length > 0 ? (
            <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 space-y-2">
              <p className="text-xs font-bold text-[var(--lx-ink)]">
                Import Published Lurexa Studio Knowledge Object ({studioObjects.length} available)
              </p>
              <div className="flex flex-wrap gap-2">
                {studioObjects.slice(0, 6).map((obj) => (
                  <Button
                    key={obj.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => importStudioObject(obj)}
                  >
                    + [{obj.cefrLevel}] {obj.name}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <LearningActivityEditor drafts={activityDrafts} onChange={setActivityDrafts} />
          <LearningCapabilityEditor drafts={capabilityDrafts} onChange={setCapabilityDrafts} />

          <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs leading-5 text-[var(--lx-muted)]">
            Lesson content is validated again on the trusted server boundary. Advanced capabilities cannot supply provider models, API credentials, arbitrary system prompts, or storage configuration.
          </div>
          <Button type="submit" className="w-full" isLoading={isSavingLesson}>{editingLesson ? "Save changes" : "Save lesson"}</Button>
        </form>
      </Modal>
    </>
  );
}

export default function CourseBuilderPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-[var(--lx-muted)]">Loading course builder…</div>}>
      <CourseBuilderContent />
    </Suspense>
  );
}
