"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import type { TeacherInterventionBrief } from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";

function readError(payload: unknown, fallback: string): string {
  if (typeof payload === "object" && payload !== null && !Array.isArray(payload)) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string") return error;
  }
  return fallback;
}

const DISMISS_KEY = "lurexa_teacher_banner_dismissed";

export function TeacherGuidanceBanner() {
  const pathname = usePathname();
  const router = useRouter();
  const [guidance, setGuidance] = useState<TeacherInterventionBrief | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (pathname !== "/dashboard") return;
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setGuidance(null);
        return;
      }
      try {
        if (typeof window !== "undefined" && window.sessionStorage.getItem(DISMISS_KEY) === "1") {
          setDismissed(true);
          return;
        }
        const response = await authenticatedFetch("/api/learning/teacher-intervention?learner=1");
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(readError(body, "Unable to load teacher guidance."));
        const items = body as TeacherInterventionBrief[];
        setGuidance(items[0] ?? null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load teacher guidance.");
      }
    });
    return unsubscribe;
  }, [pathname]);

  if (pathname !== "/dashboard" || dismissed || !guidance) return null;

  const currentGuidance = guidance;
  const response = currentGuidance.response;
  if (!response) return null;

  const lessonHref = currentGuidance.recentLessonId
    ? `/learn/${currentGuidance.courseId}/${currentGuidance.recentLessonId}`
    : null;

  function dismissForNow() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  }

  async function acknowledge() {
    if (closing) return;
    setClosing(true);
    setError(null);
    try {
      const result = await authenticatedFetch("/api/learning/teacher-intervention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acknowledge", interventionId: currentGuidance.id }),
      });
      const body: unknown = await result.json();
      if (!result.ok) throw new Error(readError(body, "Unable to mark teacher guidance as reviewed."));
      setGuidance(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to mark teacher guidance as reviewed.");
    } finally {
      setClosing(false);
    }
  }

  return (
    <aside className="rounded-3xl border border-emerald-200 bg-[var(--lx-surface)] p-5 shadow-sm dark:border-emerald-800/60" aria-live="polite">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-emerald-700 dark:text-emerald-300">Teacher guidance</p>
          <h2 className="mt-1.5 text-lg font-bold text-[var(--lx-ink)]">Your teacher sent a next step.</h2>
          <p className="mt-1.5 text-sm leading-6 text-[var(--lx-muted)]">{response.teacherNote}</p>
          <div className="mt-3 rounded-2xl border border-emerald-200/70 bg-emerald-50 p-3.5 dark:border-emerald-800/50 dark:bg-emerald-950/35">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">Recommended action</p>
            <p className="mt-1 text-sm font-semibold text-[var(--lx-ink)]">{response.recommendedAction}</p>
            <p className="mt-1 text-xs text-[var(--lx-muted)]">Priority: {response.priority}</p>
          </div>
          {error ? <p className="mt-3 text-sm font-medium text-rose-700 dark:text-rose-300" role="alert">{error}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:max-w-[230px] sm:justify-end">
          {lessonHref ? (
            <Button type="button" variant="primary" size="sm" onClick={() => router.push(lessonHref)}>
              Open recommended lesson
            </Button>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={() => void acknowledge()} disabled={closing}>
            {closing ? "Saving…" : "Mark as reviewed"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={dismissForNow}>
            Dismiss for now
          </Button>
        </div>
      </div>
    </aside>
  );
}
