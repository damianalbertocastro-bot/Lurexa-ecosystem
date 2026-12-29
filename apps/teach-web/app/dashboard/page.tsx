"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TeachMindService, TeachService } from "@lurexa/backend";
import type { TeachEnrollment, TeachEvidenceSubmission, TeachRecommendation } from "@lurexa/types";
import { TeachShell } from "../components/TeachShell";
import { TeachPrivate } from "../components/TeachPrivate";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { WelcomeTourModal, type WelcomeTourStep } from "@lurexa/ui/WelcomeTourModal";
import { MicIcon } from "@lurexa/ui/LurexaIcons";

const TEACH_TOUR_STEPS: WelcomeTourStep[] = [
  {
    title: "Welcome to Lurexa Teach",
    badge: "Educator Growth",
    icon: "🎓",
    description:
      "Teach is your independent workspace for professional CEFR English advancement, classroom pedagogy, micro-credentials, and educator community.",
    tip: "One educator profile connects your verified English proficiency and pedagogical evidence across your entire career.",
  },
  {
    title: "Classroom Diagnostic Assessment (T-PDA)",
    badge: "Oral Diagnostic",
    icon: "🎙️",
    description:
      "Verify your English proficiency across authentic teaching tasks—including activity staging, formative recasting, and phonological intelligibility rationale.",
    tip: "Complete the diagnostic assessment to establish your starting CEFR benchmark (B1–C2).",
  },
  {
    title: "Verified Credentials (T1–T5)",
    badge: "Professional Proof",
    icon: "🏅",
    description:
      "Earn tiered credentials recognizing foundational English instruction, pronunciation pedagogy, and communicative leadership.",
    tip: "Credential awards generate verifiable digital certificates accessible to academic institutions.",
  },
  {
    title: "Evidence-Informed Next Steps",
    badge: "Lurexa Mind",
    icon: "🧠",
    description:
      "Lurexa Mind analyzes your learning submissions, student insights, and teaching goals to recommend high-impact professional development modules.",
    tip: "Follow the 'Next Best Step' guidance on your dashboard to target high-leverage teaching skills.",
  },
  {
    title: "Educator Community & Collaboration",
    badge: "Peer Exchange",
    icon: "🤝",
    description:
      "Collaborate with fellow educators, share lesson adaptations for Dominican and Hispanic learners, and participate in teaching challenges.",
    tip: "You're all set! Explore available professional courses or launch your oral diagnostic.",
  },
];

const TEACH_TOUR_STORAGE_KEY = "lurexa_teach_tour_seen";

export default function DashboardPage() {
  const { user, profile } = useTeachAuth();
  const [enrollments, setEnrollments] = useState<TeachEnrollment[]>([]);
  const [evidence, setEvidence] = useState<TeachEvidenceSubmission[]>([]);
  const [recommendations, setRecommendations] = useState<TeachRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTourOpen, setIsTourOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return !localStorage.getItem(TEACH_TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!user) return;

    (async () => {
      try {
        const [nextEnrollments, nextEvidence, nextRecommendations] = await Promise.all([
          TeachService.listEnrollments(user.uid),
          TeachService.listEvidence(user.uid),
          TeachService.listRecommendations(user.uid).catch(() => []),
        ]);
        setEnrollments(nextEnrollments);
        setEvidence(nextEvidence);
        setRecommendations(nextRecommendations);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const activeEnrollment = useMemo(() => enrollments.find((item) => item.status === "active") ?? enrollments[0], [enrollments]);
  const verifiedEvidence = evidence.filter((item) => item.status === "verified").length;
  const submittedEvidence = evidence.filter((item) => item.status === "submitted").length;
  const englishLabel = profile?.verifiedCefrLevel ?? profile?.cefrLevel ?? "Set level";
  const englishBadge = profile?.verifiedCefrLevel ? "Verified" : profile?.cefrLevel ? "Provisional" : null;
  const target = profile?.targetCefrLevel ? `Target ${profile.targetCefrLevel}` : "Choose a target level";
  const mind = useMemo(() => recommendations[0] ?? (profile ? TeachMindService.recommendNextStep(profile, enrollments, evidence) : null), [recommendations, profile, enrollments, evidence]);

  return (
    <TeachShell active="Dashboard">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">
                  MY PROFESSIONAL GROWTH
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsTourOpen(true)}
                  className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-0.5 text-[11px] font-bold text-[var(--lx-primary)] hover:bg-[var(--lx-canvas)]"
                >
                  ✦ Welcome Tour
                </Button>
              </div>
              <h1 className="mt-3 text-4xl font-black tracking-[-.055em] sm:text-5xl">
                Welcome back, {profile?.displayName || "educator"}.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--lx-muted)]">
                Your learning, evidence, credentials, and community activity now persist in one educator profile.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/assessment/diagnostic"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 text-sm font-extrabold text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)]"
              >
                <MicIcon className="h-4 w-4 text-[var(--lx-primary-text)]" />
                <span>Oral Diagnostic (T-PDA)</span>
              </Link>
              <Link
                href="/courses"
                className="inline-flex min-h-12 items-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-sm font-extrabold text-white shadow-md hover:brightness-105"
              >
                Continue learning →
              </Link>
            </div>
          </div>

          {/* Diagnostic Placement Card for Unassessed Educators */}
          {!profile?.cefrLevel && !profile?.verifiedCefrLevel && !loading && (
            <section className="rounded-[30px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary-text)]">
                    Initial Assessment Recommended
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold text-[var(--lx-ink)] sm:text-3xl">
                    Establish Your Professional English &amp; Teaching Benchmark
                  </h2>
                  <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--lx-muted)]">
                    Take the 5-task Diagnostic Assessment to test instructional staging, formative error recasting, Dominican L1 transfer pedagogy, and AI literacy. Courses will be automatically assigned to your level.
                  </p>
                </div>
                <Link
                  href="/assessment/diagnostic"
                  className="inline-flex min-h-12 items-center rounded-2xl bg-[var(--lx-primary)] px-6 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 active:scale-95"
                >
                  Start Educator Placement Test →
                </Link>
              </div>
            </section>
          )}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "English level", value: englishLabel, detail: target, badge: englishBadge },
              { label: "Active learning", value: activeEnrollment ? `${activeEnrollment.progressPercent}%` : "Not enrolled", detail: activeEnrollment ? "Current course progress" : "Choose a professional course", badge: null },
              { label: "Evidence", value: String(evidence.length), detail: `${verifiedEvidence} verified · ${submittedEvidence} awaiting review`, badge: null },
              { label: "Community", value: String(profile?.communityContributionScore ?? 0), detail: "Community reflections", badge: null },
            ].map((card) => (
              <article
                key={card.label}
                className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[var(--lx-muted)]">{card.label}</p>
                  {card.badge && !loading && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        card.badge === "Verified"
                          ? "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)]"
                          : "bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)]"
                      }`}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>
                <b className="mt-3 block text-3xl tracking-[-.05em]">{loading ? "—" : card.value}</b>
                <p className="mt-2 text-sm font-bold text-[var(--lx-muted)]">{card.detail}</p>
              </article>
            ))}
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary-text)]">CURRENT PATH</p>
              <h2 className="mt-3 text-2xl font-black tracking-[-.04em]">
                {activeEnrollment ? "Your current professional learning path" : "Start a professional learning path"}
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">
                Teach connects course progress to evidence and the persistent educator profile rather than treating completion as the final outcome.
              </p>
              <div className="mt-7 h-3 overflow-hidden rounded-full bg-[var(--lx-canvas)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--lx-primary)] via-[var(--lx-secondary)] to-[var(--lx-accent)]"
                  style={{ width: `${activeEnrollment?.progressPercent ?? 0}%` }}
                />
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 text-sm">
                <b>{activeEnrollment ? `${activeEnrollment.progressPercent}% complete` : "No active enrollment"}</b>
                <Link href="/courses" className="font-extrabold text-[var(--lx-secondary)]">Browse learning →</Link>
              </div>
            </article>

            <article className="rounded-[28px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)]">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary-text)]">LUREXA MIND · NEXT BEST STEP</p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-[-0.025em] text-[var(--lx-ink)]">
                {mind?.title ?? "Build enough evidence for a personalized next step."}
              </h2>
              <p className="mt-4 text-sm leading-6 text-[var(--lx-muted)]">
                {mind?.rationale ?? "As you complete learning, submit evidence, and set goals, Lurexa Mind can recommend the next highest-value action."}
              </p>
              <a
                href={mind?.actionHref ?? "/growth"}
                className="mt-7 inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-4 text-sm font-extrabold text-white shadow-md transition hover:opacity-95"
              >
                {mind?.actionLabel ?? "Update growth profile"} →
              </a>
              {recommendations.length === 0 && mind && (
                <p className="mt-3 text-[11px] font-bold text-[var(--lx-muted)]">
                  MVP recommendation generated from current authorized Teach state.
                </p>
              )}
            </article>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[var(--lx-card-shadow)]">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">EVIDENCE PIPELINE</p>
              <h2 className="mt-2 text-2xl font-black">Professional growth with proof.</h2>
              {evidence.length ? (
                evidence.slice(0, 3).map((item) => (
                  <div key={item.id} className="mt-5 border-t border-[var(--lx-border)] pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <b>{item.title}</b>
                        <p className="mt-1 text-xs text-[var(--lx-muted)]">{item.type.replaceAll("-", " ")}</p>
                      </div>
                      <span className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-3 py-1.5 text-xs font-extrabold capitalize text-[var(--lx-primary)]">
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="mt-5 rounded-2xl bg-[var(--lx-canvas)] p-5 text-sm leading-6 text-[var(--lx-muted)]">
                  No evidence yet. Submit a classroom artifact, reflection, practice simulation, or eligible peer contribution from your growth profile.
                </p>
              )}
              <Link href="/growth" className="mt-5 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-secondary)]">
                Manage evidence →
              </Link>
            </article>

            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[var(--lx-card-shadow)]">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">COMMUNITY & GROWTH</p>
              <h2 className="mt-2 text-2xl font-black">Professional learning includes contribution.</h2>
              <p className="mt-4 text-sm leading-6 text-[var(--lx-muted)]">
                Join topic-focused circles, exchange classroom evidence, and build a professional record that can support selected competency requirements.
              </p>
              <Link href="/community" className="mt-5 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-secondary)]">
                Go to community →
              </Link>
            </article>
          </section>
        </main>

        <WelcomeTourModal
          isOpen={isTourOpen}
          onClose={() => setIsTourOpen(false)}
          storageKey={TEACH_TOUR_STORAGE_KEY}
          productName="Lurexa Teach"
          steps={TEACH_TOUR_STEPS}
        />
      </TeachPrivate>
    </TeachShell>
  );
}
