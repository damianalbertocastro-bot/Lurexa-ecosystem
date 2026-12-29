"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TeachService } from "@lurexa/backend";
import type { EducatorProfile, TeachCourse, TeachEnrollment } from "@lurexa/types";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { TeachShell } from "../components/TeachShell";
import { TeachPrivate } from "../components/TeachPrivate";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { teachAuthenticatedFetch } from "../../lib/authenticated-fetch";

const TEACH_STARTER_PREVIEW_COURSE_ID = "t1-the-first-coherent-lesson";

type TeachCommercialTier =
  | "teach_starter"
  | "teach_pro"
  | "teach_for_schools"
  | "educator_teach_grant";

const filters = ["all", "english-proficiency", "teaching-practice", "assessment", "ai-digital", "course-design"] as const;
const filterLabel: Record<(typeof filters)[number], string> = { all: "For you", "english-proficiency": "English growth", "teaching-practice": "Teaching practice", assessment: "Assessment", "ai-digital": "Technology", "course-design": "Course design" };

export default function CoursesPage() {
  const { user } = useTeachAuth();
  const [courses, setCourses] = useState<TeachCourse[]>([]);
  const [enrollments, setEnrollments] = useState<TeachEnrollment[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [profile, setProfile] = useState<EducatorProfile | null>(null);
  const [commercialTier, setCommercialTier] = useState<TeachCommercialTier>("teach_starter");
  const [ultraDiscountEligible, setUltraDiscountEligible] = useState(false);
  const [busyCourse, setBusyCourse] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Load published catalog immediately so all 5 categories are accessible to independent learners
    (async () => {
      try {
        const nextCourses = await TeachService.listPublishedCourses();
        const seen = new Set<string>();
        const uniqueCourses = nextCourses.filter((course) => {
          if (seen.has(course.id)) return false;
          seen.add(course.id);
          return true;
        });
        setCourses(uniqueCourses);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load professional learning.");
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [nextEnrollments, nextProfile, entitlementsRes] = await Promise.all([
          TeachService.listEnrollments(user.uid).catch(() => []),
          TeachService.getEducatorProfile(user.uid).catch(() => null),
          teachAuthenticatedFetch("/api/teach/entitlements", { cache: "no-store" }).catch(() => null),
        ]);
        if (!active) return;
        setEnrollments(nextEnrollments);
        setProfile(nextProfile);
        if (entitlementsRes && entitlementsRes.ok) {
          const payload = (await entitlementsRes.json()) as {
            access?: {
              tier?: TeachCommercialTier;
              ultraBridgeDiscountEligible?: boolean;
            };
          };
          if (!active) return;
          if (payload.access?.tier) {
            setCommercialTier(payload.access.tier);
          }
          setUltraDiscountEligible(payload.access?.ultraBridgeDiscountEligible === true);
        }
      } catch {
        // user-specific data fallbacks
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const effectiveTier: TeachCommercialTier = user ? commercialTier : "teach_starter";
  const isStarter = effectiveTier === "teach_starter";

  const visible = useMemo(() => {
    if (filter === "all") {
      // Prioritize recommended courses if educator has CEFR standing from diagnostic
      if (profile?.cefrLevel) {
        return [...courses].sort((a, b) => {
          const aMatch = a.cefrTarget === profile.cefrLevel ? -1 : 0;
          const bMatch = b.cefrTarget === profile.cefrLevel ? -1 : 0;
          return aMatch - bMatch;
        });
      }
      return courses;
    }
    return courses.filter((course) => course.track === filter);
  }, [courses, filter, profile]);
  const enrollmentFor = (courseId: string) => enrollments.find((item) => item.courseId === courseId);

  const enroll = async (courseId: string) => {
    if (!user) return;
    setBusyCourse(courseId);
    setError("");
    try {
      const enrollment = await TeachService.enroll(user.uid, courseId);
      setEnrollments((current) => current.some((item) => item.id === enrollment.id) ? current : [...current, enrollment]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enrollment failed.");
    } finally {
      setBusyCourse(null);
    }
  };

  return (
    <TeachShell active="Learning">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
          <section className="grid gap-7 lg:grid-cols-[1fr_.8fr] lg:items-end">
            <div>
              <p className="text-[11px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">PROFESSIONAL LEARNING</p>
              <h1 className="mt-3 max-w-3xl text-4xl font-black tracking-[-.055em] sm:text-6xl">Courses that end in capability, not just completion.</h1>
            </div>
            <p className="max-w-xl text-base leading-7 text-[var(--lx-muted)]">Every learning path connects knowledge to practice, reflection, evidence, and the educator profile. Enrollment and progress now persist to your Lurexa account.</p>
          </section>

          {isStarter ? (
            <section className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[var(--lx-card-shadow)]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="warning">Teach Starter</Badge>
                  {ultraDiscountEligible ? (
                    <Badge variant="success">25% Ultra Bridge Discount Unlocked</Badge>
                  ) : null}
                </div>
                <p className="text-sm font-bold text-[var(--lx-ink)]">
                  T1 Module 1 is unlocked as your free Starter Preview. Upgrade to Lurexa Teach Pro to unlock T1 Modules 2–4, all 6 PD courses, and verified LTX credentials.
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

          {error && <p role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-slate-900 shadow-xs dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">{error}</p>}
          
          <section className="mt-9 flex flex-wrap gap-2">
            {filters.map((item) => (
              <Button key={item} onClick={() => setFilter(item)} className={`min-h-11 rounded-full border px-4 text-sm font-extrabold ${filter === item ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white" : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)]"}`}>
                {filterLabel[item]}
              </Button>
            ))}
          </section>

          <section className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((course, i) => {
              const enrollment = enrollmentFor(course.id);
              const isT1 = course.id === TEACH_STARTER_PREVIEW_COURSE_ID;
              const isLockedByStarter = isStarter && !isT1;

              return (
                <article key={course.id} className="group flex min-h-[320px] flex-col rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] transition hover:-translate-y-1 hover:shadow-[0_20px_38px_rgba(32,52,128,.1)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`h-2 w-16 rounded-full ${i % 3 === 0 ? "bg-[var(--lx-primary)]" : i % 3 === 1 ? "bg-[var(--lx-secondary)]" : "bg-[var(--lx-accent)]"}`} />
                    {isStarter && isT1 ? (
                      <Badge variant="info">Starter Preview</Badge>
                    ) : isLockedByStarter ? (
                      <Badge variant="warning">🔒 Teach Pro</Badge>
                    ) : null}
                  </div>
                  <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[.15em] text-[var(--lx-muted)]">{filterLabel[course.track]}</p>
                  <h2 className="mt-2 text-2xl font-black tracking-[-.04em]">{course.title}</h2>
                  <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">{course.description}</p>
                  {isStarter && isT1 ? (
                    <p className="mt-3 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-semibold text-[var(--lx-muted)]">
                      Module 1 is included in <strong className="text-[var(--lx-ink)]">Starter Preview</strong>. Modules 2–{course.modules.length} unlock with{" "}
                      <Link href="/billing" className="font-extrabold text-[var(--lx-primary)] underline">
                        Teach Pro
                      </Link>
                      .
                    </p>
                  ) : null}
                  <div className="mt-auto pt-6">
                    {enrollment && !isLockedByStarter && (
                      <div className="mb-4">
                        <div className="h-2 overflow-hidden rounded-full bg-[var(--lx-canvas)]">
                          <div className="h-full rounded-full bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-accent)]" style={{ width: `${enrollment.progressPercent}%` }} />
                        </div>
                        <p className="mt-2 text-xs font-extrabold text-[var(--lx-muted)]">{enrollment.progressPercent}% complete</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold text-[var(--lx-muted)]">{course.modules.length} modules</span>
                      {isLockedByStarter ? (
                        <Link
                          href="/billing"
                          className="inline-flex min-h-11 items-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-4 text-xs font-extrabold text-white shadow-xs transition hover:opacity-90"
                        >
                          Upgrade to Teach Pro →
                        </Link>
                      ) : enrollment ? (
                        <Link href={`/courses/${course.id}`} className="inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-canvas)] px-4 text-sm font-extrabold text-[var(--lx-primary)]">Continue →</Link>
                      ) : (
                        <Button disabled={busyCourse === course.id} onClick={() => enroll(course.id)} className="min-h-11 rounded-xl bg-[var(--lx-primary)] px-4 text-sm font-extrabold text-white hover:opacity-90 disabled:opacity-60">{busyCourse === course.id ? "Enrolling…" : isStarter && isT1 ? "Start Preview" : "Enroll"}</Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {!visible.length && <div className="mt-8 rounded-[28px] border border-dashed border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 text-center text-sm text-[var(--lx-muted)]">No courses match this filter yet.</div>}
          <section className="mt-12 rounded-[30px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-[10px] font-black tracking-[.18em] text-[var(--lx-primary-text)]">PERSONALIZED PATHWAYS</p>
                <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)]">Your profile should decide what comes next.</h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">English level, goals, completed learning, verified evidence, and professional interests become inputs for Lurexa Mind recommendations.</p>
              </div>
              <Link
                href="/growth"
                className="inline-flex min-h-12 items-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-extrabold text-white shadow-md transition hover:opacity-95"
              >
                View my growth map →
              </Link>
            </div>
          </section>
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}
