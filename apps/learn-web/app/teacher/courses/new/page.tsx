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
  const [isPublishing, setIsPublishing] = useState(false);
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
  }

  async function handleCreateCourse(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setStatusMessage(null);
    try {
      if (!teacherContext) throw new Error("A teacher organization is required.");
      const course = await saveCourseChange<Course>({ action: "createCourse", title, description, subject: "english" });
      setActiveCourseId(course.id);
      setStatusMessage({ tone: "success", text: "Course draft created successfully!" });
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

  async function handlePublish() {
    if (!activeCourseId) return;
    setIsPublishing(true);
    setStatusMessage(null);
    try {
      await saveCourseChange<{ ok: true }>({ action: "publishCourse", courseId: activeCourseId });
      setStatusMessage({ tone: "success", text: "Course published. Students in your organization can now access it." });
    } catch (error: unknown) {
      setStatusMessage({ tone: "error", text: error instanceof Error ? error.message : "Failed to publish course." });
    } finally {
      setIsPublishing(false);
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

  return (
    <>
      <TeacherWorkspaceBanner
        title="Course Builder"
        subtitle="Design modules, lessons, evidence, and AI-assisted learning experiences."
        breadcrumbs={[{ label: "Dashboard", href: "/teacher/dashboard" }, { label: "Courses", href: "/teacher/courses" }, { label: "Builder" }]}
        actions={
          <>
            <Badge variant={activeCourseId ? "success" : "warning"}>{activeCourseId ? "Draft Created" : "Unsaved"}</Badge>
            {activeCourseId ? <Button variant="primary" onClick={handlePublish} isLoading={isPublishing}>Publish Course</Button> : null}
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
      </div>

      <Modal
        isOpen={activeModule !== null}
        onClose={closeLessonEditor}
        title={activeModule ? `${editingLesson ? "Edit" : "Add"} lesson ${editingLesson ? "in" : "to"} ${activeModule.title}` : "Add lesson"}
      >
        <form onSubmit={handleSaveLesson} className="space-y-4">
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
