"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { Input } from "@lurexa/ui/Input";
import { AuthService } from "@lurexa/backend";
import {
  V2_FX_DOP_PER_USD,
  type ScheduledSession,
  type TeacherCalendarProfile,
  type TeacherPayoutEntry,
} from "@lurexa/types";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";
import { TeacherWorkspaceBanner } from "../components/TeacherWorkspaceBanner";

type MinNoticeHours = 12 | 24;

interface ScheduleProfileView extends Partial<TeacherCalendarProfile> {
  serviceAccountEmail?: string;
  bridgeStatus?: "connected" | "pending" | "not_configured";
}

interface BookedSessionView extends Omit<Partial<ScheduledSession>, "sessionType" | "status"> {
  id: string;
  sessionType: string;
  sessionTypeLabel?: string;
  title?: string;
  startTimeIso?: string;
  studentId?: string;
  studentName?: string;
  podCount?: number;
  maxSeats?: number;
  status: string;
  payoutDop?: number;
}

interface PayoutLedgerItemView extends Omit<Partial<TeacherPayoutEntry>, "status"> {
  id: string;
  sessionType?: string;
  occurredAtIso?: string;
  amountDop?: number;
  status: string;
  note?: string;
}

interface PayoutSummaryTotals {
  pendingCompletionDop: number;
  payableThisMonthDop: number;
  paidDop: number;
  monthLabel?: string;
}

interface TeacherSchedulingResponse {
  profile?: ScheduleProfileView | null;
  serviceAccountEmail?: string;
  sessions?: BookedSessionView[];
  payoutSummary?: Partial<PayoutSummaryTotals> | null;
  payoutLedger?: PayoutLedgerItemView[];
  ledger?: PayoutLedgerItemView[];
}

const DEFAULT_TIMEZONE = "America/Santo_Domingo";
const DEFAULT_SERVICE_ACCOUNT = "lurexa-scheduler@lurexa-platform.iam.gserviceaccount.com";

const COMMON_TIMEZONES = [
  "America/Santo_Domingo",
  "America/Puerto_Rico",
  "America/New_York",
  "America/Chicago",
  "America/Mexico_City",
  "America/Bogota",
  "UTC",
] as const;

const V2_PAYOUT_RATES = [
  {
    id: "guided_pod_50m",
    label: "Guided Pod 50m",
    rateDop: 550,
    bonusNote: "+RD$100 at 5–6 seats (RD$650 total)",
    unit: "per completed 50-min pod",
  },
  {
    id: "guided_1on1_tactical_25m",
    label: "1:1 Tactical 25m",
    rateDop: 225,
    bonusNote: "Focused sprint & speaking drills",
    unit: "per completed 25-min session",
  },
  {
    id: "guided_1on1_intensive_50m",
    label: "1:1 Intensive 50m",
    rateDop: 400,
    bonusNote: "Deep pronunciation & CEFR coaching",
    unit: "per completed 50-min session",
  },
  {
    id: "b2c_async_review",
    label: "B2C Async Review",
    rateDop: 50,
    bonusNote: "Structured audio/writing rubric review",
    unit: "per completed async review",
  },
] as const;

function formatDop(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString("en-US")}`;
}

function formatUsdFromDop(amountDop: number): string {
  return `$${(amountDop / V2_FX_DOP_PER_USD).toFixed(2)} USD`;
}

function formatSessionTypeLabel(sessionType: string, customLabel?: string): string {
  if (customLabel) return customLabel;
  const normalized = sessionType.trim().toLowerCase();
  if (normalized.includes("pod")) return "Guided Pod 50m";
  if (normalized.includes("tactical") || normalized === "live_pack_25m" || normalized.includes("25")) {
    return normalized.includes("pack") ? "Live Pack (25m)" : "1:1 Tactical 25m";
  }
  if (normalized.includes("intensive") || normalized === "live_pack_50m" || normalized.includes("50")) {
    return normalized.includes("pack") ? "Live Pack (50m)" : "1:1 Intensive 50m";
  }
  if (normalized.includes("async")) return "B2C Async Review";
  if (normalized.includes("pack")) return "Live Pack";
  return sessionType.replace(/_/g, " ");
}

function formatSessionDateTime(iso: string, timezone: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || DEFAULT_TIMEZONE,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(parsed);
  } catch {
    return parsed.toLocaleString();
  }
}

function sessionStatusBadgeVariant(status: string): "default" | "success" | "warning" | "info" {
  const normalized = status.toLowerCase();
  if (normalized === "completed") return "success";
  if (normalized.includes("cancel")) return "warning";
  if (normalized.includes("no_show")) return "default";
  return "info";
}

function isSessionClosed(status: string): boolean {
  const normalized = status.toLowerCase();
  return (
    normalized === "completed" ||
    normalized.includes("cancel") ||
    normalized.includes("no_show")
  );
}

function normalizeMinNoticeHours(value: unknown): MinNoticeHours {
  return value === 24 ? 24 : 12;
}

export default function TeacherSchedulePage() {
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);

  // Calendar bridge form state
  const [serviceAccountEmail, setServiceAccountEmail] = useState(DEFAULT_SERVICE_ACCOUNT);
  const [availabilityCalendarId, setAvailabilityCalendarId] = useState("");
  const [primaryCalendarEmail, setPrimaryCalendarEmail] = useState("");
  const [staticMeetingUrl, setStaticMeetingUrl] = useState("");
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [minNoticeHours, setMinNoticeHours] = useState<MinNoticeHours>(12);
  const [bridgeStatus, setBridgeStatus] = useState<"connected" | "pending" | "not_configured">("not_configured");
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedServiceEmail, setCopiedServiceEmail] = useState(false);

  // Sessions & payout ledger state
  const [sessions, setSessions] = useState<BookedSessionView[]>([]);
  const [payoutLedger, setPayoutLedger] = useState<PayoutLedgerItemView[]>([]);
  const [serverPayoutSummary, setServerPayoutSummary] = useState<Partial<PayoutSummaryTotals> | null>(null);
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);
  const [pendingSessionAction, setPendingSessionAction] = useState<{
    sessionId: string;
    kind: "cancel" | "no_show";
  } | null>(null);

  const showFeedback = useCallback((text: string, type: "success" | "error" | "info" = "info") => {
    setFeedback({ text, type });
  }, []);

  const loadScheduleData = useCallback(async () => {
    setLoading(true);
    setApiUnavailable(false);
    try {
      const response = await authenticatedFetch("/api/scheduling?role=teacher");
      if (response.status === 404 || response.status === 501) {
        setApiUnavailable(true);
        setSessions([]);
        setPayoutLedger([]);
        setServerPayoutSummary(null);
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Unable to load teacher scheduling data.");
      }

      const payload = (await response.json()) as TeacherSchedulingResponse;
      if (payload.serviceAccountEmail) {
        setServiceAccountEmail(payload.serviceAccountEmail);
      } else if (payload.profile?.serviceAccountEmail) {
        setServiceAccountEmail(payload.profile.serviceAccountEmail);
      }

      if (payload.profile) {
        setAvailabilityCalendarId(payload.profile.availabilityCalendarId ?? "");
        setPrimaryCalendarEmail(payload.profile.primaryCalendarEmail ?? "");
        setStaticMeetingUrl(payload.profile.staticMeetingUrl ?? "");
        setTimezone(payload.profile.timezone || DEFAULT_TIMEZONE);
        setMinNoticeHours(normalizeMinNoticeHours(payload.profile.minNoticeHours));
        setBridgeStatus(
          payload.profile.bridgeStatus ??
            (payload.profile.active || payload.profile.availabilityCalendarId
              ? "connected"
              : "not_configured"),
        );
      }

      setSessions(Array.isArray(payload.sessions) ? payload.sessions : []);
      const resolvedLedger = Array.isArray(payload.payoutLedger)
        ? payload.payoutLedger
        : Array.isArray(payload.ledger)
          ? payload.ledger
          : [];
      setPayoutLedger(resolvedLedger);
      setServerPayoutSummary(payload.payoutSummary ?? null);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to sync scheduling service.";
      setApiUnavailable(true);
      showFeedback(
        `${message} Calendar onboarding instructions and v2.0 payout rates remain available below.`,
        "info",
      );
    } finally {
      setLoading(false);
    }
  }, [showFeedback]);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (user) {
        if (user.email) {
          setPrimaryCalendarEmail((prev) => prev || user.email || "");
        }
        void loadScheduleData();
      } else {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, [loadScheduleData]);

  const payoutTotals = useMemo(() => {
    if (
      serverPayoutSummary &&
      (typeof serverPayoutSummary.pendingCompletionDop === "number" ||
        typeof serverPayoutSummary.payableThisMonthDop === "number" ||
        typeof serverPayoutSummary.paidDop === "number")
    ) {
      return {
        pendingCompletionDop: serverPayoutSummary.pendingCompletionDop ?? 0,
        payableThisMonthDop: serverPayoutSummary.payableThisMonthDop ?? 0,
        paidDop: serverPayoutSummary.paidDop ?? 0,
        monthLabel: serverPayoutSummary.monthLabel ?? "Current Billing Month",
      };
    }

    let pendingCompletionDop = 0;
    let payableThisMonthDop = 0;
    let paidDop = 0;

    for (const entry of payoutLedger) {
      const amount = entry.totalAmountDop ?? entry.amountDop ?? 0;
      const status = entry.status.toLowerCase();
      if (status === "pending_completion" || status === "pending") {
        pendingCompletionDop += amount;
      } else if (status === "payable" || status === "approved") {
        payableThisMonthDop += amount;
      } else if (status === "paid") {
        paidDop += amount;
      }
    }

    return {
      pendingCompletionDop,
      payableThisMonthDop,
      paidDop,
      monthLabel: payoutLedger[0]?.payoutMonth ?? "Current Billing Month",
    };
  }, [payoutLedger, serverPayoutSummary]);

  const handleCopyServiceAccount = async () => {
    try {
      await navigator.clipboard.writeText(serviceAccountEmail);
      setCopiedServiceEmail(true);
      showFeedback("Scheduler Service Account email copied to clipboard.", "success");
      setTimeout(() => setCopiedServiceEmail(false), 3000);
    } catch {
      showFeedback("Unable to copy automatically. Please highlight and copy the service account email.", "error");
    }
  };

  const handleSaveCalendarProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingProfile) return;

    const trimmedCalendarId = availabilityCalendarId.trim();
    const trimmedPrimaryEmail = primaryCalendarEmail.trim();
    const trimmedMeetingUrl = staticMeetingUrl.trim();
    const trimmedTimezone = timezone.trim() || DEFAULT_TIMEZONE;

    if (!trimmedCalendarId || !trimmedPrimaryEmail || !trimmedMeetingUrl) {
      showFeedback(
        "Please provide your Lurexa Availability Calendar ID, primary Google Calendar email, and static meeting URL.",
        "error",
      );
      return;
    }

    setSavingProfile(true);
    try {
      const response = await authenticatedFetch("/api/scheduling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_calendar_profile",
          availabilityCalendarId: trimmedCalendarId,
          primaryCalendarEmail: trimmedPrimaryEmail,
          staticMeetingUrl: trimmedMeetingUrl,
          timezone: trimmedTimezone,
          minNoticeHours,
        }),
      });

      if (response.status === 404 || response.status === 501) {
        setApiUnavailable(true);
        showFeedback(
          "Scheduling API endpoint (/api/scheduling) is not active yet in this environment. Your calendar setup steps are ready once enabled.",
          "info",
        );
        return;
      }

      const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Unable to save calendar bridge profile.");
      }

      setBridgeStatus("connected");
      showFeedback(
        body.message ?? "Zero-OAuth Google Calendar bridge profile saved successfully.",
        "success",
      );
      await loadScheduleData();
    } catch (caught) {
      showFeedback(
        caught instanceof Error ? caught.message : "Failed to save calendar bridge profile.",
        "error",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSessionMutation = async (
    session: BookedSessionView,
    kind: "complete" | "cancel" | "no_show",
  ) => {
    setPendingSessionAction(null);
    const mutationKey = `${session.id}:${kind}`;
    setActiveActionKey(mutationKey);

    try {
      const payload =
        kind === "complete"
          ? { action: "complete", sessionId: session.id }
          : kind === "no_show"
            ? { action: "cancel", sessionId: session.id, isNoShow: true }
            : { action: "cancel", sessionId: session.id, isNoShow: false };

      const response = await authenticatedFetch("/api/scheduling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 404 || response.status === 501) {
        setApiUnavailable(true);
        showFeedback(
          "Scheduling API endpoint (/api/scheduling) is not active yet in this environment.",
          "info",
        );
        return;
      }

      const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Unable to update session status.");
      }

      const successText =
        kind === "complete"
          ? "Session marked completed and recorded for payout."
          : kind === "no_show"
            ? "Session marked as Student No-Show — full session payout retained."
            : "Session cancelled — instant credit refund issued and WhatsApp reschedule alert queued.";
      showFeedback(body.message ?? successText, "success");
      await loadScheduleData();
    } catch (caught) {
      showFeedback(
        caught instanceof Error ? caught.message : "Unable to update session status.",
        "error",
      );
    } finally {
      setActiveActionKey(null);
    }
  };

  return (
    <>
      <TeacherWorkspaceBanner
        title="Live Schedule & Variable Payouts"
        subtitle="Manage your Zero-OAuth Google Calendar availability bridge, upcoming Guided Pods & 1:1 live sessions, and transparent monthly variable payouts inside the Lurexa Learn Teacher Workspace."
        breadcrumbs={[
          { label: "Learn Teacher Workspace", href: "/teacher/dashboard" },
          { label: "Live Schedule & Variable Payouts" },
        ]}
        actions={
          <>
            <Badge variant="info">Learn Teacher Workspace</Badge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void loadScheduleData()}
              isLoading={loading}
            >
              Refresh schedule
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {apiUnavailable && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--lx-info)]/30 bg-[var(--lx-info-surface)] p-4 text-sm text-[var(--lx-ink)]"
          >
            <p className="font-bold text-[var(--lx-info)]">
              Live scheduling backend synchronization pending activation
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">
              The <code className="rounded bg-[var(--lx-surface)] px-1 py-0.5 font-mono">/api/scheduling</code> service is not yet reachable in this environment. You can review the 5-minute Zero-OAuth Google Calendar setup guide and v2.0 variable payout schedule below; booked sessions and ledger totals will populate automatically once the API is active.
            </p>
          </div>
        )}

        {feedback && (
          <div
            role="alert"
            className={`flex items-center justify-between gap-4 rounded-2xl border p-4 text-sm font-semibold ${
              feedback.type === "success"
                ? "border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)] text-[var(--lx-success)]"
                : feedback.type === "error"
                  ? "border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
                  : "border-[var(--lx-info)]/30 bg-[var(--lx-info-surface)] text-[var(--lx-ink)]"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 text-xs font-bold uppercase tracking-wider opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Section 1: Zero-OAuth Google Calendar Bridge Setup */}
        <section aria-labelledby="calendar-bridge-heading">
          <Card
            className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
            title="1. Zero-OAuth Google Calendar Bridge Setup (Lurexa Availability)"
            subtitle="5-minute privacy-first setup — no Google OAuth password sharing or third-party booking seat fees"
            action={
              <Badge
                variant={
                  bridgeStatus === "connected"
                    ? "success"
                    : bridgeStatus === "pending"
                      ? "warning"
                      : "default"
                }
              >
                {bridgeStatus === "connected"
                  ? "Bridge Connected"
                  : bridgeStatus === "pending"
                    ? "Verification Pending"
                    : "Setup Required"}
              </Badge>
            }
          >
            <div id="calendar-bridge-heading" className="grid gap-6 pt-2 lg:grid-cols-5">
              {/* 5-Minute Onboarding Guide */}
              <div className="space-y-4 lg:col-span-2">
                <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                  5-Minute Teacher Onboarding Guide
                </p>

                <ol className="space-y-3 text-xs leading-5 text-[var(--lx-ink)]">
                  <li className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                    <p className="font-bold">Step 1 · Create &amp; share “Lurexa Availability”</p>
                    <p className="mt-1 text-[var(--lx-muted)]">
                      In Google Calendar, create a secondary calendar named{" "}
                      <strong className="text-[var(--lx-ink)]">Lurexa Availability</strong>, open{" "}
                      <em>Settings &amp; sharing</em>, and share it with{" "}
                      <strong className="text-[var(--lx-ink)]">Make changes to events</strong> permission for our Scheduler Service Account:
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-2">
                      <code className="break-all font-mono text-[11px] font-semibold text-[var(--lx-primary)]">
                        {serviceAccountEmail}
                      </code>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="ml-auto min-h-8 px-2.5 py-1 text-xs"
                        onClick={() => void handleCopyServiceAccount()}
                      >
                        {copiedServiceEmail ? "Copied ✓" : "Copy"}
                      </Button>
                    </div>
                  </li>

                  <li className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                    <p className="font-bold">Step 2 · Protect day-job conflicts privately</p>
                    <p className="mt-1 text-[var(--lx-muted)]">
                      Share your <strong className="text-[var(--lx-ink)]">primary Google Calendar</strong> with the same service account using{" "}
                      <strong className="text-[var(--lx-ink)]">See only free/busy (hide details)</strong>. Your personal &amp; day-job events auto-block slots privately without exposing event titles.
                    </p>
                  </li>

                  <li className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                    <p className="font-bold">Step 3 · Save your Calendar ID &amp; static meeting room</p>
                    <p className="mt-1 text-[var(--lx-muted)]">
                      Copy the Calendar ID from <em>Integrate calendar</em>, paste your permanent Google Meet or Zoom link, choose your timezone and minimum booking notice (12h or 24h), and save.
                    </p>
                  </li>
                </ol>
              </div>

              {/* Bridge Configuration Form */}
              <form
                onSubmit={(e) => void handleSaveCalendarProfile(e)}
                className="space-y-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-5 lg:col-span-3"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    id="availability-calendar-id"
                    label="Lurexa Availability Calendar ID"
                    type="text"
                    placeholder="c_1234abcd@group.calendar.google.com"
                    value={availabilityCalendarId}
                    onChange={(e) => setAvailabilityCalendarId(e.target.value)}
                    required
                  />
                  <Input
                    id="primary-calendar-email"
                    label="Primary Google Calendar Email (Free/Busy)"
                    type="email"
                    placeholder="teacher@gmail.com"
                    value={primaryCalendarEmail}
                    onChange={(e) => setPrimaryCalendarEmail(e.target.value)}
                    required
                  />
                </div>

                <Input
                  id="static-meeting-url"
                  label="Static Live Meeting URL (Google Meet or Zoom)"
                  type="url"
                  placeholder="https://meet.google.com/abc-defg-hij"
                  value={staticMeetingUrl}
                  onChange={(e) => setStaticMeetingUrl(e.target.value)}
                  required
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="teacher-timezone"
                      className="text-sm font-bold text-[var(--lx-ink)]"
                    >
                      Local Timezone
                    </label>
                    <select
                      id="teacher-timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2.5 text-sm text-[var(--lx-ink)] shadow-sm outline-none transition focus:border-[var(--lx-secondary)] focus:ring-4 focus:ring-[var(--lx-secondary)]/15"
                    >
                      {COMMON_TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                      {!COMMON_TIMEZONES.includes(timezone as (typeof COMMON_TIMEZONES)[number]) && (
                        <option value={timezone}>{timezone}</option>
                      )}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-bold text-[var(--lx-ink)]">
                      Minimum Booking Notice
                    </span>
                    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Minimum booking notice hours">
                      {([12, 24] as const).map((hours) => (
                        <button
                          key={hours}
                          type="button"
                          onClick={() => setMinNoticeHours(hours)}
                          aria-pressed={minNoticeHours === hours}
                          className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-bold transition ${
                            minNoticeHours === hours
                              ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white shadow-sm"
                              : "border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] hover:border-[var(--lx-secondary)]/50"
                          }`}
                        >
                          {hours} hours
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-[var(--lx-muted)]">
                    Saves directly via Core scheduling contract (<code className="font-mono">save_calendar_profile</code>).
                  </p>
                  <Button type="submit" variant="primary" isLoading={savingProfile}>
                    Save Calendar Bridge Profile
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </section>

        {/* Section 2: Upcoming Booked Live Sessions */}
        <section aria-labelledby="upcoming-sessions-heading">
          <Card
            className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
            title="2. Upcoming Booked Live Sessions"
            subtitle={`Displayed in your local timezone (${timezone}) with pre-class Lurexa Mind briefs and payout-safe attendance controls`}
            action={<Badge variant="info">{sessions.length} Booked</Badge>}
          >
            <div id="upcoming-sessions-heading" className="space-y-4 pt-2">
              {loading ? (
                <div role="status" aria-busy="true" className="space-y-3">
                  {[0, 1].map((slot) => (
                    <div
                      key={slot}
                      className="h-28 animate-pulse rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] motion-reduce:animate-none"
                    />
                  ))}
                  <span className="sr-only">Loading booked live sessions…</span>
                </div>
              ) : sessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/60 p-6 text-center">
                  <p className="text-sm font-bold text-[var(--lx-ink)]">
                    No upcoming live sessions booked yet
                  </p>
                  <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-[var(--lx-muted)]">
                    Once your <strong className="text-[var(--lx-ink)]">Lurexa Availability</strong> calendar is connected and has open availability blocks, learners on Guided Pod, 1:1 Tactical, 1:1 Intensive, or Live Packs will appear here with direct meeting links and pre-class Mind briefs.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sessions.map((session) => {
                    const meetingHref = session.meetingUrl || staticMeetingUrl || "";
                    const primaryStudentId = session.studentId ?? session.learnerIds?.[0];
                    const mindBriefHref = primaryStudentId
                      ? `/teacher/insights/${encodeURIComponent(primaryStudentId)}`
                      : "/teacher/insights";
                    const startIso = session.startsAtUtcIso ?? session.startTimeIso ?? "";
                    const learnerCount = session.podCount ?? session.learnerIds?.length;
                    const closed = isSessionClosed(session.status);
                    const isMutatingThis = activeActionKey?.startsWith(`${session.id}:`) ?? false;

                    return (
                      <article
                        key={session.id}
                        className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-4 sm:p-5"
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="info">
                                {formatSessionTypeLabel(session.sessionType, session.sessionTypeLabel)}
                              </Badge>
                              <Badge variant={sessionStatusBadgeVariant(session.status)}>
                                {session.status.replace(/_/g, " ")}
                              </Badge>
                              {typeof learnerCount === "number" && learnerCount > 0 ? (
                                <Badge variant="default">
                                  {learnerCount}
                                  {session.maxSeats ? ` / ${session.maxSeats}` : ""}{" "}
                                  {learnerCount === 1 ? "learner" : "learners"}
                                </Badge>
                              ) : null}
                            </div>

                            <h3 className="text-base font-bold text-[var(--lx-ink)]">
                              {session.title ||
                                session.studentName ||
                                formatSessionTypeLabel(session.sessionType, session.sessionTypeLabel)}
                            </h3>

                            <p className="text-xs font-semibold text-[var(--lx-muted)]">
                              {startIso ? formatSessionDateTime(startIso, timezone) : "Time pending"}
                              {session.studentName ? ` · Learner: ${session.studentName}` : ""}
                              {typeof session.payoutDop === "number"
                                ? ` · Est. payout: ${formatDop(session.payoutDop)} (${formatUsdFromDop(session.payoutDop)})`
                                : ""}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
                              {meetingHref ? (
                                <a
                                  href={meetingHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--lx-secondary)]/30 bg-[var(--lx-surface)] px-3 py-1.5 text-[var(--lx-secondary)] transition hover:border-[var(--lx-secondary)]"
                                >
                                  Join Google Meet / Zoom ↗
                                </a>
                              ) : (
                                <span className="text-[var(--lx-muted)]">
                                  Add a static meeting URL above to enable one-click launch
                                </span>
                              )}
                              <Link
                                href={mindBriefHref}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--lx-primary)]/30 bg-[var(--lx-surface)] px-3 py-1.5 text-[var(--lx-primary)] transition hover:border-[var(--lx-primary)]"
                              >
                                Open Pre-Class Mind Brief →
                              </Link>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2 lg:items-end">
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={closed || isMutatingThis}
                                isLoading={activeActionKey === `${session.id}:complete`}
                                onClick={() => void handleSessionMutation(session, "complete")}
                              >
                                ✓ Mark Completed
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={closed || isMutatingThis}
                                isLoading={activeActionKey === `${session.id}:cancel`}
                                onClick={() => setPendingSessionAction({ sessionId: session.id, kind: "cancel" })}
                              >
                                Cancel Session
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={closed || isMutatingThis}
                                isLoading={activeActionKey === `${session.id}:no_show`}
                                onClick={() => setPendingSessionAction({ sessionId: session.id, kind: "no_show" })}
                              >
                                Mark Student No-Show
                              </Button>
                            </div>
                            {pendingSessionAction?.sessionId === session.id ? (
                              <div
                                role="alertdialog"
                                aria-label={pendingSessionAction.kind === "cancel" ? "Confirm session cancellation" : "Confirm student no-show"}
                                className="w-full max-w-md rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 space-y-2 text-xs text-[var(--lx-ink)]"
                              >
                                <p className="leading-5">
                                  {pendingSessionAction.kind === "cancel"
                                    ? "Cancel this live session? The learner will receive an instant credit refund and a WhatsApp reschedule alert."
                                    : "Mark this session as a Student No-Show? Your full session payout will be retained in teacher_payout_ledger."}
                                </p>
                                <div className="flex flex-wrap gap-2 lg:justify-end">
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isMutatingThis}
                                    onClick={() => void handleSessionMutation(session, pendingSessionAction.kind)}
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={isMutatingThis}
                                    onClick={() => setPendingSessionAction(null)}
                                  >
                                    Dismiss
                                  </Button>
                                </div>
                              </div>
                            ) : null}
                            <p className="text-[11px] text-[var(--lx-muted)] lg:text-right">
                              Cancel issues instant credit refund + WhatsApp reschedule alert · Student No-Show retains full session payout.
                            </p>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </section>

        {/* Section 3: Monthly Variable Payout Tracker (teacher_payout_ledger) */}
        <section aria-labelledby="payout-tracker-heading">
          <Card
            className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
            title="3. Monthly Variable Payout Tracker (teacher_payout_ledger)"
            subtitle={`Transparent v2.0 variable payout schedule & live ledger summary · Reference FX: 1 USD = RD$${V2_FX_DOP_PER_USD.toFixed(2)}`}
            action={<Badge variant="success">{payoutTotals.monthLabel}</Badge>}
          >
            <div id="payout-tracker-heading" className="space-y-6 pt-2">
              {/* Summary Totals */}
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)]/60 p-4">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-warning)]">
                    Pending Completion
                  </p>
                  <p className="mt-2 text-2xl font-black text-[var(--lx-ink)]">
                    {formatDop(payoutTotals.pendingCompletionDop)}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--lx-muted)]">
                    {formatUsdFromDop(payoutTotals.pendingCompletionDop)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--lx-primary)]/30 bg-[var(--lx-info-surface)]/60 p-4">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                    Payable This Month
                  </p>
                  <p className="mt-2 text-2xl font-black text-[var(--lx-ink)]">
                    {formatDop(payoutTotals.payableThisMonthDop)}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--lx-muted)]">
                    {formatUsdFromDop(payoutTotals.payableThisMonthDop)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)]/60 p-4">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-success)]">
                    Paid
                  </p>
                  <p className="mt-2 text-2xl font-black text-[var(--lx-ink)]">
                    {formatDop(payoutTotals.paidDop)}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--lx-muted)]">
                    {formatUsdFromDop(payoutTotals.paidDop)}
                  </p>
                </div>
              </div>

              {/* Transparent v2.0 Variable Payout Schedule */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[var(--lx-ink)]">
                    v2.0 Variable Payout Schedule
                  </h3>
                  <span className="text-xs text-[var(--lx-muted)]">
                    1 USD = RD${V2_FX_DOP_PER_USD.toFixed(2)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {V2_PAYOUT_RATES.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4"
                    >
                      <p className="text-xs font-black text-[var(--lx-primary)]">{item.label}</p>
                      <p className="mt-1.5 text-xl font-black text-[var(--lx-ink)]">
                        {formatDop(item.rateDop)}
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--lx-muted)]">
                        {formatUsdFromDop(item.rateDop)} · {item.unit}
                      </p>
                      <p className="mt-2 text-[11px] leading-4 text-[var(--lx-ink)]">
                        {item.bonusNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent teacher_payout_ledger Entries */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-black text-[var(--lx-ink)]">
                  Recent Ledger Entries
                </h3>
                {payoutLedger.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/50 p-4 text-xs text-[var(--lx-muted)]">
                    No <code className="font-mono">teacher_payout_ledger</code> entries recorded yet for this period. Entries appear automatically as sessions are booked, completed, or marked Student No-Show.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--lx-border)] rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/40">
                    {payoutLedger.map((entry) => {
                      const amountDop = entry.totalAmountDop ?? entry.amountDop ?? 0;
                      const occurredAt = entry.createdAt ?? entry.occurredAtIso ?? "";
                      const workLabel = formatSessionTypeLabel(
                        entry.workType ?? entry.sessionType ?? "Live Session",
                      );
                      const noteText = entry.notes ?? entry.note;

                      return (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="text-sm font-bold text-[var(--lx-ink)]">
                              {workLabel}
                              {typeof entry.seatBonusDop === "number" && entry.seatBonusDop > 0
                                ? ` (+${formatDop(entry.seatBonusDop)} pod bonus)`
                                : ""}
                            </p>
                            <p className="text-xs text-[var(--lx-muted)]">
                              {occurredAt ? formatSessionDateTime(occurredAt, timezone) : "Pending timestamp"}
                              {noteText ? ` · ${noteText}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-sm font-black text-[var(--lx-ink)]">
                                {formatDop(amountDop)}
                              </p>
                              <p className="text-[11px] text-[var(--lx-muted)]">
                                {typeof entry.amountUsd === "number"
                                  ? `$${entry.amountUsd.toFixed(2)} USD`
                                  : formatUsdFromDop(amountDop)}
                              </p>
                            </div>
                            <Badge
                              variant={
                                entry.status === "paid"
                                  ? "success"
                                  : entry.status === "payable"
                                    ? "info"
                                    : "warning"
                              }
                            >
                              {entry.status.replace(/_/g, " ")}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </section>
      </div>
    </>
  );
}
