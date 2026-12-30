"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { ShieldCheckIcon } from "@lurexa/ui/LurexaIcons";
import { useTeachAuth } from "./TeachAuthProvider";

const learnUrl = getEcosystemUrl("learn");
const coachUrl = getEcosystemUrl("coach");

export function TeachPrivate({ children }: { children: React.ReactNode }) {
  const {
    user,
    profile,
    canAccessTeach,
    entryPathway,
    requiresPlacementExam,
    isPendingApproval,
    isRejected,
    approverPreview,
    selectableInstitutions,
    loading,
    refreshProfile,
    lookupApproverForOrg,
    submitAccessRequest,
    logout,
  } = useTeachAuth();
  const router = useRouter();

  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [applicantTypeDraft, setApplicantTypeDraft] = useState<
    "learn_teacher" | "learn_student" | "institutional_educator" | null
  >(null);
  const [selectedOrgIdDraft, setSelectedOrgIdDraft] = useState<string | null>(null);
  const [institutionCode, setInstitutionCode] = useState("");
  const [teachingContextDraft, setTeachingContextDraft] = useState<string | null>(null);
  const [classesSummaryDraft, setClassesSummaryDraft] = useState<string | null>(null);
  const [motivationDraft, setMotivationDraft] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const displayName =
    displayNameDraft ??
    profile?.displayName ??
    user?.displayName ??
    user?.email?.split("@")[0] ??
    "";
  const applicantType =
    applicantTypeDraft ??
    profile?.accessRequest?.applicantType ??
    "learn_teacher";
  const selectedOrgId =
    selectedOrgIdDraft ??
    selectableInstitutions.find((inst) => inst.isUserMember)?.id ??
    "";
  const teachingContext =
    teachingContextDraft ??
    profile?.accessRequest?.teachingContext ??
    "";
  const classesSummary =
    classesSummaryDraft ??
    profile?.accessRequest?.classesSummary ??
    "";
  const motivation =
    motivationDraft ??
    profile?.accessRequest?.motivation ??
    "";

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="grid min-h-[55vh] place-items-center px-5 text-sm font-bold text-[var(--lx-muted)]" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-4 border-[var(--lx-primary)] border-t-transparent" />
          <span>Verifying educator credentials…</span>
        </div>
      </div>
    );
  }

  if (canAccessTeach) {
    return <>{children}</>;
  }

  // Branch 1: External Teach-only user -> B1+ 5-skill placement exam (no admin approval required)
  if (requiresPlacementExam || entryPathway === "teach_only_placement") {
    const prev = profile?.entryPlacement ?? null;
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-[75vh] max-w-[780px] flex-col items-center justify-center px-5 py-12">
        <div className="w-full rounded-[32px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-xl sm:p-12 space-y-6">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-[var(--lx-info-surface)] text-[var(--lx-info-text)]">
            <ShieldCheckIcon className="h-8 w-8" />
          </div>

          <div className="text-center space-y-2">
            <span className="inline-flex rounded-full bg-[var(--lx-info-surface)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--lx-info-text)]">
              No Admin Approval Required
            </span>
            <h2 className="text-2xl font-black text-[var(--lx-ink)] sm:text-3xl">
              {prev && !prev.meetsB1Requirement
                ? `Reach B1 to Unlock Teach (Provisional: ${prev.estimatedLevel})`
                : "Complete Your B1+ Entry Placement Exam"}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--lx-muted)] max-w-xl mx-auto">
              External educators joining Lurexa Teach take a 5-skill placement check covering{" "}
              <strong className="text-[var(--lx-ink)]">listening, vocabulary, grammar, reading, and speaking</strong>.
              Scoring B1 or higher unlocks Teach immediately.
            </p>
          </div>

          {prev && !prev.meetsB1Requirement ? (
            <div className="rounded-2xl border border-[var(--lx-warning)] bg-[var(--lx-warning-surface)]/40 p-5 space-y-4">
              <p className="text-xs leading-relaxed text-[var(--lx-ink)]">
                <strong>Lurexa Mind advice (provisional):</strong> {prev.mindAdvice.summary}
              </p>
              <div className="flex flex-wrap gap-2">
                {prev.weakestSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1 text-[10px] font-black uppercase text-[var(--lx-warning-text)]"
                  >
                    Focus: {skill}
                  </span>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {prev.mindAdvice.learnRecommendations.map((rec) => (
                  <a
                    key={`${rec.skill}-${rec.title}`}
                    href={rec.targetUrl || learnUrl}
                    className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-left transition hover:border-[var(--lx-primary)]"
                  >
                    <span className="block text-[10px] font-black uppercase text-[var(--lx-primary)]">
                      Learn · {rec.skill}
                    </span>
                    <span className="mt-0.5 block text-xs font-bold text-[var(--lx-ink)]">
                      {rec.title} <span aria-hidden="true">→</span>
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-[var(--lx-muted)]">
                      {rec.reason}
                    </span>
                  </a>
                ))}
                {prev.mindAdvice.coachRecommendations.map((rec) => (
                  <a
                    key={`${rec.focus}-${rec.title}`}
                    href={rec.targetUrl || coachUrl}
                    className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-3 text-left transition hover:border-[var(--lx-secondary)]"
                  >
                    <span className="block text-[10px] font-black uppercase text-[var(--lx-secondary)]">
                      Coach · Speaking
                    </span>
                    <span className="mt-0.5 block text-xs font-bold text-[var(--lx-ink)]">
                      {rec.title} <span aria-hidden="true">→</span>
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-[var(--lx-muted)]">
                      {rec.reason}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
            <Link
              href="/placement"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-black text-white hover:opacity-90 transition"
            >
              {prev && !prev.meetsB1Requirement ? "Retake B1 Entry Exam" : "Start B1+ Entry Placement Exam"}
            </Link>
            <a
              href={learnUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)] transition"
            >
              Practice in Lurexa Learn
            </a>
            <a
              href={coachUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-bold text-[var(--lx-ink)] hover:border-[var(--lx-secondary)] transition"
            >
              Practice in Lurexa Coach
            </a>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-transparent px-4 text-xs font-semibold text-[var(--lx-muted)] hover:text-[var(--lx-destructive-text)] transition"
            >
              Sign out
            </button>
          </div>

          <div className="border-t border-[var(--lx-border)] pt-4 text-center text-xs text-[var(--lx-muted)]">
            Signed in as <strong>{user.email}</strong>
          </div>
        </div>
      </main>
    );
  }

  // Branch 2: Pending review card with assigned approving admin info
  if (isPendingApproval) {
    const req = profile?.accessRequest;
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-[75vh] max-w-[720px] flex-col items-center justify-center px-5 py-12">
        <div className="w-full rounded-[32px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-8 shadow-xl sm:p-12 space-y-6">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)]">
            <ShieldCheckIcon className="h-8 w-8" />
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black text-[var(--lx-ink)] sm:text-3xl">
              Educator Access Pending Approval
            </h2>
            <p className="text-sm leading-relaxed text-[var(--lx-muted)]">
              Your Lurexa Teach access request has been submitted and routed to your designated approving administrator.
            </p>
          </div>

          <dl className="grid gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-left text-xs sm:grid-cols-2">
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">Approving Admin</dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)]">
                {req?.targetApproverLabel || approverPreview?.approverDisplayLabel || "Lurexa Super Admin"}
              </dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">Institution</dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)]">
                {req?.targetOrganizationName || "Independent (Lurexa Platform)"}
              </dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">Submitted</dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)]">
                {req?.submittedAt ? new Date(req.submittedAt).toLocaleString() : "Just now"}
              </dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">Applicant Role</dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)] capitalize">
                {(req?.applicantType ?? "learn_teacher").replace(/_/g, " ")}
              </dd>
            </div>
            {req?.teachingContext ? (
              <div className="sm:col-span-2 border-t border-[var(--lx-border)] pt-3">
                <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">Teaching Context</dt>
                <dd className="mt-1 text-[var(--lx-ink)]">{req.teachingContext}</dd>
              </div>
            ) : null}
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-black text-white hover:opacity-90 transition"
            >
              Check Approval Status
            </button>
            <a
              href={learnUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-6 text-sm font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)] transition"
            >
              Return to Lurexa Learn →
            </a>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-transparent px-4 text-xs font-semibold text-[var(--lx-muted)] hover:text-[var(--lx-destructive-text)] transition"
            >
              Sign out
            </button>
          </div>

          <div className="border-t border-[var(--lx-border)] pt-4 text-center text-xs text-[var(--lx-muted)]">
            Signed in as <strong>{user.email}</strong>
          </div>
        </div>
      </main>
    );
  }

  // Branch 3: Educator Access Request Form (not_requested OR rejected resubmission)
  const handleSelectOrg = async (orgId: string) => {
    setSelectedOrgIdDraft(orgId);
    setLookupMessage(null);
    setLookupBusy(true);
    try {
      const target = await lookupApproverForOrg(orgId || "");
      if (target) {
        setLookupMessage(`Assigned approver updated: ${target.approverDisplayLabel}`);
      }
    } finally {
      setLookupBusy(false);
    }
  };

  const handleLookupCode = async () => {
    if (!institutionCode.trim()) return;
    setLookupBusy(true);
    setLookupMessage(null);
    try {
      const target = await lookupApproverForOrg(institutionCode.trim());
      if (target?.organizationId) {
        setSelectedOrgIdDraft(target.organizationId);
        setLookupMessage(`Institution matched — request will go to: ${target.approverDisplayLabel}`);
      } else {
        setLookupMessage("No matching institution found; request will route to Lurexa Super Admin.");
      }
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    if (teachingContext.trim().length < 10) {
      setFormError("Please describe your current teaching role or classroom context (at least 10 characters).");
      return;
    }
    if (motivation.trim().length < 15) {
      setFormError("Please explain why you are requesting access to Lurexa Teach (at least 15 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitAccessRequest({
        displayName: displayName.trim() || undefined,
        applicantType,
        organizationId: selectedOrgId || null,
        institutionCode: institutionCode.trim() || null,
        teachingContext: teachingContext.trim(),
        classesSummary: classesSummary.trim() || undefined,
        motivation: motivation.trim(),
      });
      if (!res.ok) {
        setFormError(res.error || "Unable to submit your request. Please try again.");
      } else {
        setFormSuccess("Your educator access request has been submitted.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-[75vh] max-w-[780px] flex-col items-center justify-center px-5 py-12">
      <div className="w-full rounded-[32px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-xl sm:p-10 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div
            className={`grid size-14 place-items-center rounded-2xl ${
              isRejected
                ? "bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive-text)]"
                : "bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)]"
            }`}
          >
            <ShieldCheckIcon className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-black text-[var(--lx-ink)] sm:text-3xl">
            {isRejected ? "Update & Resubmit Educator Request" : "Request Access to Lurexa Teach"}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--lx-muted)] max-w-xl">
            Accounts registered in Lurexa Learn must submit this form for review before entering Lurexa Teach. Your assigned approving administrator is shown below.
          </p>
        </div>

        {isRejected && profile?.rejectionReason ? (
          <div role="alert" className="rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-xs font-bold text-[var(--lx-destructive-text)]">
            Previous review feedback: {profile.rejectionReason}
          </div>
        ) : null}

        {/* Assigned Approver Banner */}
        <div className="rounded-2xl border border-[var(--lx-primary)]/30 bg-[var(--lx-primary)]/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-primary)]">
              Assigned Approving Administrator
            </p>
            <p className="mt-1 text-sm font-black text-[var(--lx-ink)]">
              {lookupBusy
                ? "Checking approver…"
                : approverPreview?.approverDisplayLabel || "Lurexa Super Admin"}
            </p>
            <p className="mt-0.5 text-xs text-[var(--lx-muted)]">
              {approverPreview?.approverType === "institution_admin"
                ? `Routed to your institution administrator${approverPreview.organizationName ? ` at ${approverPreview.organizationName}` : ""}.`
                : "No distinct Institution Admin found for this selection — routed to Lurexa Super Admin."}
            </p>
          </div>
          <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--lx-ink)]">
            {approverPreview?.approverType === "institution_admin" ? "Institution Admin" : "Super Admin"}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
              Full Name
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayNameDraft(event.target.value)}
                required
                placeholder="e.g. Prof. Elena Morales"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
              />
            </label>

            <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
              Your Role in Lurexa
              <select
                value={applicantType}
                onChange={(event) =>
                  setApplicantTypeDraft(
                    event.target.value as "learn_teacher" | "learn_student" | "institutional_educator",
                  )
                }
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
              >
                <option value="learn_teacher">Lurexa Learn Teacher (with classes)</option>
                <option value="institutional_educator">School / Institutional Educator</option>
                <option value="learn_student">Lurexa Learn Student</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
              Institution Affiliation
              <select
                value={selectedOrgId}
                onChange={(event) => void handleSelectOrg(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
              >
                <option value="">Independent / No Institution (Super Admin)</option>
                {selectableInstitutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}{inst.isUserMember ? " (Your Institution)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <div className="block text-xs font-extrabold text-[var(--lx-ink)]">
              <label htmlFor="institution-code-input">Institution Code (Optional)</label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="institution-code-input"
                  type="text"
                  value={institutionCode}
                  onChange={(event) => setInstitutionCode(event.target.value)}
                  placeholder="e.g. escuela-norte"
                  className="min-h-11 flex-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
                />
                <button
                  type="button"
                  onClick={() => void handleLookupCode()}
                  disabled={lookupBusy || !institutionCode.trim()}
                  className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-xs font-black text-[var(--lx-ink)] hover:border-[var(--lx-primary)] disabled:opacity-50"
                >
                  Check
                </button>
              </div>
            </div>
          </div>

          {lookupMessage ? (
            <p className="text-xs font-semibold text-[var(--lx-primary)]">{lookupMessage}</p>
          ) : null}

          <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
            Teaching Role &amp; Context * (min 10 characters)
            <textarea
              value={teachingContext}
              onChange={(event) => setTeachingContextDraft(event.target.value)}
              rows={2}
              required
              minLength={10}
              placeholder="e.g. High school English teacher leading evening A2/B1 conversation groups."
              className="mt-1.5 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
            />
          </label>

          <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
            Classes or Cohorts You Teach (Optional)
            <input
              type="text"
              value={classesSummary}
              onChange={(event) => setClassesSummaryDraft(event.target.value)}
              placeholder="e.g. Grade 9 English A (28 students), Adult B1 Workshop"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
            />
          </label>

          <label className="block text-xs font-extrabold text-[var(--lx-ink)]">
            Why are you requesting access to Lurexa Teach? * (min 15 characters)
            <textarea
              value={motivation}
              onChange={(event) => setMotivationDraft(event.target.value)}
              rows={3}
              required
              minLength={15}
              placeholder="Explain the teaching skills, CEFR growth, or educator courses you want to pursue."
              className="mt-1.5 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 text-sm font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
            />
          </label>

          {formError ? (
            <p role="alert" className="rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-3.5 text-xs font-bold text-[var(--lx-destructive-text)]">
              {formError}
            </p>
          ) : null}

          {formSuccess ? (
            <p role="status" className="rounded-xl border border-[var(--lx-success)] bg-[var(--lx-success-surface)] p-3.5 text-xs font-bold text-[var(--lx-success-text)]">
              {formSuccess}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 text-sm font-black text-white hover:opacity-90 disabled:opacity-50 transition"
            >
              {submitting ? "Submitting Request…" : "Submit Educator Access Request"}
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={learnUrl}
                className="text-xs font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)] underline"
              >
                Return to Lurexa Learn
              </a>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-xs font-semibold text-[var(--lx-muted)] hover:text-[var(--lx-destructive-text)]"
              >
                Sign out
              </button>
            </div>
          </div>
        </form>

        <div className="border-t border-[var(--lx-border)] pt-4 text-center text-xs text-[var(--lx-muted)]">
          Signed in as <strong>{user.email}</strong>
        </div>
      </div>
    </main>
  );
}


