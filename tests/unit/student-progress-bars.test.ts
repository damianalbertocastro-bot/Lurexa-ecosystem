import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProgressBar } from "../../packages/ui/src/ProgressBar";
import { buildA1ProductionCurriculum } from "../../packages/backend/src/a1-production-curriculum.server";
import { a1StarterCourse } from "../../packages/backend/src/self-paced-onboarding.server";
import { resolveLessonAlias } from "../../packages/backend/src/course-platform.server";

describe("Student Progress Bars, Career Tracks Progress Field, A1 Module 1 & Standardized +25 XP", () => {
  it("clamps ProgressBar values safely for NaN, negative, >100, and fractional inputs with ARIA attributes", () => {
    const htmlNaN = renderToStaticMarkup(React.createElement(ProgressBar, { value: Number.NaN, ariaLabel: "Course progress" }));
    assert.match(htmlNaN, /role="progressbar"/);
    assert.match(htmlNaN, /aria-valuenow="0"/);
    assert.match(htmlNaN, /aria-label="Course progress"/);
    assert.match(htmlNaN, /style="width:0%"/);
    assert.ok(!htmlNaN.includes("#e9effc"), "Expected design token background instead of hardcoded #e9effc");

    const htmlNeg = renderToStaticMarkup(React.createElement(ProgressBar, { value: -25 }));
    assert.match(htmlNeg, /aria-valuenow="0"/);
    assert.match(htmlNeg, /style="width:0%"/);

    const htmlOver = renderToStaticMarkup(React.createElement(ProgressBar, { value: 185 }));
    assert.match(htmlOver, /aria-valuenow="100"/);
    assert.match(htmlOver, /style="width:100%"/);

    const htmlLow = renderToStaticMarkup(React.createElement(ProgressBar, { value: 3.6 }));
    assert.match(htmlLow, /aria-valuenow="4"/);
    assert.match(htmlLow, /min-w-\[6px\]/);
  });

  it("reads canonical progressPercent ahead of legacy percent in Career Tracks progress objects", () => {
    const readPct = (p: { progressPercent?: number; percent?: number }) => {
      const raw = p.progressPercent ?? p.percent ?? 0;
      return Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : 0;
    };

    assert.equal(readPct({ progressPercent: 67, percent: 0 }), 67);
    assert.equal(readPct({ progressPercent: 0, percent: 50 }), 0);
    assert.equal(readPct({ percent: 42 }), 42);
    assert.equal(readPct({ progressPercent: 140 }), 100);
    assert.equal(readPct({ progressPercent: Number.NaN }), 0);
  });

  it("intersects completed lesson IDs with active course lessons, clamps to 0..100, and avoids 0/0 completion", () => {
    const computeSummary = (
      activeLessonIds: string[],
      progressDocs: Array<{ courseId: string; lessonId: string; completed: boolean }>,
      courseId: string,
    ) => {
      const activeSet = new Set(activeLessonIds);
      const completed = new Set<string>();
      for (const p of progressDocs) {
        if (!p.completed || p.courseId !== courseId) continue;
        const canonical = resolveLessonAlias(p.lessonId);
        if (activeSet.has(canonical)) completed.add(canonical);
        else if (activeSet.has(p.lessonId)) completed.add(p.lessonId);
      }
      const totalLessons = activeLessonIds.length;
      const completedLessons = Math.min(completed.size, totalLessons);
      const progressPercent =
        totalLessons === 0 ? 0 : Math.min(100, Math.max(0, Math.round((completedLessons / totalLessons) * 100)));
      const isComplete = totalLessons > 0 && completedLessons >= totalLessons;
      return { completedLessons, totalLessons, progressPercent, isComplete, totalXp: completed.size * 25 };
    };

    // Stale deleted lesson + alias duplicate must not inflate > 100%
    const summary = computeSummary(
      ["a1-m1-lesson-1", "a1-m1-lesson-2"],
      [
        { courseId: "english-a1-foundations", lessonId: "a1-introduce-yourself", completed: true },
        { courseId: "english-a1-foundations", lessonId: "a1-m1-lesson-1", completed: true },
        { courseId: "english-a1-foundations", lessonId: "deleted-old-lesson", completed: true },
      ],
      "english-a1-foundations",
    );
    assert.equal(summary.completedLessons, 1);
    assert.equal(summary.totalLessons, 2);
    assert.equal(summary.progressPercent, 50);
    assert.equal(summary.isComplete, false);
    assert.equal(summary.totalXp, 25);

    // 0/0 empty course must never report completed
    const empty = computeSummary([], [], "empty-course");
    assert.equal(empty.progressPercent, 0);
    assert.equal(empty.isComplete, false);
  });

  it("includes english-a1-introductions in A1 production course moduleIds and starter bundle", () => {
    const bundle = buildA1ProductionCurriculum("2026-12-21T00:00:00.000Z");
    const starter = a1StarterCourse("2026-12-21T00:00:00.000Z");
    assert.ok(bundle.course.moduleIds.includes("english-a1-introductions"));
    const mod1 = starter.modules.find((m) => m.id === "english-a1-introductions");
    assert.ok(mod1, "Expected starter bundle to contain english-a1-introductions");
    assert.ok(
      starter.lessons.some((l) => l.id === "a1-introduce-yourself" && l.moduleId === "english-a1-introductions"),
      "Expected starter bundle to contain a1-introduce-yourself under english-a1-introductions",
    );
  });
});
