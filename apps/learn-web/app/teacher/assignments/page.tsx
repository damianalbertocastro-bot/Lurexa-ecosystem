"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AuthService } from "@lurexa/backend";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

type CourseOption = { course: { id: string; title: string } };
type RosterLearner = { learnerId: string; displayName: string; courseId: string; enrollmentStatus: "active" | "completed" };
type LearnClass = { id: string; courseId: string; name: string; learnerIds: string[] };
type Assignment = { id: string; classId: string; title: string; status: string; dueDate: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await authenticatedFetch(url, init);
  const body = await response.json() as { data?: T; error?: string };
  if (!response.ok) throw new Error(body.error ?? "Learn classroom request failed.");
  return body.data !== undefined ? body.data : body as unknown as T;
}

export default function TeacherAssignmentsPage() {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [learners, setLearners] = useState<RosterLearner[]>([]);
  const [classes, setClasses] = useState<LearnClass[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courseId, setCourseId] = useState("");
  const [classId, setClassId] = useState("");
  const [className, setClassName] = useState("");
  const [selectedLearners, setSelectedLearners] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [targetLevel, setTargetLevel] = useState("A1");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const courseLearners = useMemo(() => learners.filter((learner) => learner.courseId === courseId && learner.enrollmentStatus === "active"), [learners, courseId]);

  const loadClasses = useCallback(async (selectedCourseId?: string) => {
    const query = selectedCourseId ? `?view=teacher-classes&courseId=${encodeURIComponent(selectedCourseId)}` : "?view=teacher-classes";
    const result = await api<LearnClass[]>(`/api/learn/classroom${query}`);
    setClasses(result);
    setClassId((current) => current && result.some((item) => item.id === current) ? current : result[0]?.id ?? "");
  }, []);

  const loadAssignments = useCallback(async (selectedClassId: string) => {
    if (!selectedClassId) { setAssignments([]); return; }
    setAssignments(await api<Assignment[]>(`/api/learn/classroom?view=class-assignments&classId=${encodeURIComponent(selectedClassId)}`));
  }, []);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) return;
      try {
        const [courseData, roster] = await Promise.all([
          api<CourseOption[]>("/api/learning?teacherDashboard=1"),
          api<{ courses: Array<{ courseId: string; learners: RosterLearner[] }> }>("/api/teacher/roster"),
        ]);
        setCourses(courseData);
        setLearners(roster.courses.flatMap((course) => course.learners));
        if (courseData[0]) setCourseId(courseData[0].course.id);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load your Learn classes.");
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => { void Promise.resolve().then(() => loadClasses(courseId)).catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load classes.")); }, [courseId, loadClasses]);
  useEffect(() => { void Promise.resolve().then(() => loadAssignments(classId)).catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load assignments.")); }, [classId, loadAssignments]);

  const createClass = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(null); setNotice(null);
    try {
      const created = await api<LearnClass>("/api/learn/classroom", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_class", courseId, name: className, learnerIds: selectedLearners }),
      });
      setClassName(""); setSelectedLearners([]); setClassId(created.id);
      await loadClasses(courseId);
      setNotice("Learn instructional class created.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to create class."); }
    finally { setBusy(false); }
  };

  const createAssignment = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(null); setNotice(null);
    try {
      const draft = await api<Assignment>("/api/learn/classroom", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_assignment", classId, title, instructions, dueDate: new Date(dueDate).toISOString(),
          description: "", targetType: "custom_prompt", targetRef: "", targetLevel,
          rubric: [{ id: "teacher-review", name: "Task completion", description: "Teacher-assessed completion and quality.", maxScore: 100, weight: 1 }],
        }),
      });
      await api<Assignment>("/api/learn/classroom", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish_assignment", assignmentId: draft.id }),
      });
      setTitle(""); setInstructions(""); setDueDate("");
      await loadAssignments(classId);
      setNotice("Assignment published to the selected Learn class.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to publish assignment."); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-10 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-5xl space-y-8">
        <header><p className="text-xs font-bold uppercase tracking-widest text-[var(--lx-primary)]">Learn · Teacher workspace</p><h1 className="mt-2 text-3xl font-bold">Classes and assignments</h1><p className="mt-2 text-sm text-[var(--lx-muted)]">Instructional classes and assignments are owned by Learn. Organization cohorts remain in Admin/Core.</p></header>
        {error ? <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
        <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <h2 className="text-xl font-bold">Create an instructional class</h2>
          <form onSubmit={createClass} className="space-y-4">
            <label className="block text-sm font-semibold">Course<select required value={courseId} onChange={(e) => { setCourseId(e.target.value); setSelectedLearners([]); }} className="mt-1 block w-full rounded-lg border p-3 bg-transparent">{courses.map((course) => <option key={course.course.id} value={course.course.id}>{course.course.title}</option>)}</select></label>
            <label className="block text-sm font-semibold">Class name<input required value={className} onChange={(e) => setClassName(e.target.value)} className="mt-1 block w-full rounded-lg border p-3 bg-transparent" /></label>
            <div><p className="mb-2 text-sm font-semibold">Enrolled learners</p><div className="max-h-48 space-y-2 overflow-auto">{courseLearners.map((learner) => <label key={learner.learnerId} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedLearners.includes(learner.learnerId)} onChange={(e) => setSelectedLearners((current) => e.target.checked ? [...current, learner.learnerId] : current.filter((id) => id !== learner.learnerId))} />{learner.displayName}</label>)}{courseLearners.length === 0 ? <p className="text-sm text-[var(--lx-muted)]">No enrolled learners are available for this course.</p> : null}</div></div>
            <button disabled={busy || !courseId || selectedLearners.length === 0} className="rounded-lg bg-[var(--lx-primary)] px-4 py-2 text-white disabled:opacity-50">{busy ? "Saving…" : "Create class"}</button>
          </form>
        </section>
        <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-4">
          <h2 className="text-xl font-bold">Create and publish an assignment</h2>
          <label className="block text-sm font-semibold">Learn class<select value={classId} onChange={(e) => setClassId(e.target.value)} className="mt-1 block w-full rounded-lg border p-3 bg-transparent"><option value="">Select a class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <form onSubmit={createAssignment} className="space-y-4">
            <label className="block text-sm font-semibold">Assignment title<input required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full rounded-lg border p-3 bg-transparent" /></label>
            <label className="block text-sm font-semibold">Instructions<textarea required value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={4} className="mt-1 block w-full rounded-lg border p-3 bg-transparent" /></label>
            <label className="block text-sm font-semibold">Target CEFR level<select value={targetLevel} onChange={(e) => setTargetLevel(e.target.value)} className="mt-1 block w-full rounded-lg border p-3 bg-transparent">{["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"].map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
            <label className="block text-sm font-semibold">Due date<input required type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 block w-full rounded-lg border p-3 bg-transparent" /></label>
            <button disabled={busy || !classId} className="rounded-lg bg-[var(--lx-primary)] px-4 py-2 text-white disabled:opacity-50">{busy ? "Publishing…" : "Publish assignment"}</button>
          </form>
        </section>
        <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 space-y-3">
          <h2 className="text-xl font-bold">Assignments in selected class</h2>
          {assignments.map((assignment) => <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--lx-border)] py-3"><div><p className="font-semibold">{assignment.title}</p><p className="text-xs text-[var(--lx-muted)]">Due {new Date(assignment.dueDate).toLocaleString()} · {assignment.status}</p></div><span className="text-xs text-[var(--lx-muted)]">Learn record</span></div>)}
          {assignments.length === 0 ? <p className="text-sm text-[var(--lx-muted)]">No assignments have been created for this class.</p> : null}
        </section>
      </div>
    </main>
  );
}
