"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { AuthService } from "@lurexa/backend";
import type {
  AvailabilitySlot,
  HumanCreditAccount,
  HumanCreditType,
  ScheduledSession,
  ScheduledSessionType,
} from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

interface PublicTeacherSummary {
  teacherId: string;
  displayName: string;
  timezone: string;
  minNoticeHours: number;
  bufferMinutes: number;
  maxPodSeats: number;
  active: boolean;
}

interface LearnerSchedulingResponse {
  teachers: PublicTeacherSummary[];
  slots: AvailabilitySlot[];
  slotsWarning?: string;
  sessions: ScheduledSession[];
  credits: HumanCreditAccount;
}

interface SessionTypeOption {
  id: ScheduledSessionType;
  label: string;
  durationMinutes: 25 | 50;
  creditType: HumanCreditType;
  description: string;
}

const SESSION_TYPE_OPTIONS: readonly SessionTypeOption[] = [
  {
    id: "guided_pod",
    label: "Guided Pod (50m)",
    durationMinutes: 50,
    creditType: "guided_pod",
    description: "Small-group live speaking pod (max 6 learners) led by a Lurexa educator.",
  },
  {
    id: "guided_1on1_tactical",
    label: "1:1 Tactical (25m)",
    durationMinutes: 25,
    creditType: "live_25m",
    description: "Focused 25-minute 1:1 pronunciation, fluency, or interview drill.",
  },
  {
    id: "guided_1on1_intensive",
    label: "1:1 Intensive (50m)",
    durationMinutes: 50,
    creditType: "live_50m",
    description: "Deep 50-minute 1:1 coaching session with Mind pre-class brief.",
  },
  {
    id: "live_pack_25m",
    label: "Live Pack (25m)",
    durationMinutes: 25,
    creditType: "live_25m",
    description: "Book a 25-minute 1:1 session from your Prepaid Live Coaching Pack.",
  },
  {
    id: "live_pack_50m",
    label: "Live Pack (50m)",
    durationMinutes: 50,
    creditType: "live_50m",
    description: "Book a 50-minute 1:1 session from your Prepaid Live Coaching Pack.",
  },
] as const;

const CREDIT_CARD_META: ReadonlyArray<{
  key: HumanCreditType;
  label: string;
  subtitle: string;
}> = [
  { key: "guided_pod", label: "Guided Pod", subtitle: "50-min small-group pods" },
  { key: "live_25m", label: "25-Min 1:1", subtitle: "Tactical & Live Pack 25m" },
  { key: "live_50m", label: "50-Min 1:1", subtitle: "Intensive & Live Pack 50m" },
  { key: "async_review", label: "Async Reviews", subtitle: "Educator audio/writing rubric" },
];

function formatSessionTypeLabel(sessionType: string): string {
  const found = SESSION_TYPE_OPTIONS.find((opt) => opt.id === sessionType);
  if (found) return found.label;
  return sessionType.replace(/_/g, " ");
}

function formatLocalDateTime(iso: string, timeZone: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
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

function formatSlotTimeRange(startIso: string, endIso: string, timeZone: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startIso} – ${endIso}`;
  }
  try {
    const timeFmt = new Intl.DateTimeFormat(undefined, {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
    });
    return `${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  } catch {
    return `${start.toLocaleTimeString()} – ${end.toLocaleTimeString()}`;
  }
}

function formatSlotDayHeading(startIso: string, timeZone: string): string {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return startIso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(start);
  } catch {
    return start.toDateString();
  }
}

function hoursUntil(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return (ms - Date.now()) / (60 * 60 * 1000);
}

function statusBadgeVariant(status: ScheduledSession["status"]): "default" | "success" | "warning" | "info" {
  if (status === "completed") return "success";
  if (status === "scheduled") return "info";
  if (status.includes("cancel")) return "warning";
  return "default";
}

export default function LearnerCoachingPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [teachers, setTeachers] = useState<PublicTeacherSummary[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [slotsWarning, setSlotsWarning] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ScheduledSession[]>([]);
  const [credits, setCredits] = useState<HumanCreditAccount | null>(null);

  const [selectedSessionType, setSelectedSessionType] =
    useState<ScheduledSessionType>("guided_1on1_tactical");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null);
  const [cancelingSessionId, setCancelingSessionId] = useState<string | null>(null);
  const [pendingCancelSessionId, setPendingCancelSessionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const localTimezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  const loadScheduling = useCallback(
    async (opts?: { teacherId?: string; sessionType?: ScheduledSessionType; silent?: boolean }) => {
      if (opts?.silent) {
        setLoadingSlots(true);
      } else {
        setLoading(true);
      }

      try {
        const params = new URLSearchParams();
        const resolvedTeacherId = opts?.teacherId ?? selectedTeacherId;
        const resolvedSessionType = opts?.sessionType ?? selectedSessionType;
        if (resolvedTeacherId) {
          params.set("teacherId", resolvedTeacherId);
          params.set("sessionType", resolvedSessionType);
        }

        const url = params.toString() ? `/api/scheduling?${params.toString()}` : "/api/scheduling";
        const response = await authenticatedFetch(url);
        const body = (await response.json().catch(() => ({}))) as Partial<LearnerSchedulingResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(body.error ?? "Unable to load live coaching availability.");
        }

        const nextTeachers = Array.isArray(body.teachers) ? body.teachers : [];
        setTeachers(nextTeachers);
        setSessions(Array.isArray(body.sessions) ? body.sessions : []);
        setCredits(body.credits ?? null);
        setSlots(Array.isArray(body.slots) ? body.slots : []);
        setSlotsWarning(body.slotsWarning ?? null);

        if (!resolvedTeacherId && nextTeachers.length > 0 && nextTeachers[0]) {
          const defaultTeacherId = nextTeachers[0].teacherId;
          setSelectedTeacherId(defaultTeacherId);
          setLoadingSlots(true);
          try {
            const slotParams = new URLSearchParams({
              teacherId: defaultTeacherId,
              sessionType: resolvedSessionType,
            });
            const slotResponse = await authenticatedFetch(`/api/scheduling?${slotParams.toString()}`);
            if (slotResponse.ok) {
              const slotBody = (await slotResponse.json().catch(() => ({}))) as Partial<LearnerSchedulingResponse>;
              setSlots(Array.isArray(slotBody.slots) ? slotBody.slots : []);
              setSlotsWarning(slotBody.slotsWarning ?? null);
            }
          } finally {
            setLoadingSlots(false);
          }
        }
      } catch (caught) {
        setFeedback({
          tone: "error",
          text: caught instanceof Error ? caught.message : "Unable to load coaching schedule.",
        });
      } finally {
        setLoading(false);
        setLoadingSlots(false);
      }
    },
    [selectedSessionType, selectedTeacherId],
  );

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (user) {
        setSignedIn(true);
        void loadScheduling();
      } else {
        setSignedIn(false);
        setLoading(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSessionType = (nextType: ScheduledSessionType) => {
    setSelectedSessionType(nextType);
    if (signedIn && selectedTeacherId) {
      void loadScheduling({
        teacherId: selectedTeacherId,
        sessionType: nextType,
        silent: true,
      });
    }
  };

  const handleSelectTeacher = (nextTeacherId: string) => {
    setSelectedTeacherId(nextTeacherId);
    if (signedIn && nextTeacherId) {
      void loadScheduling({
        teacherId: nextTeacherId,
        sessionType: selectedSessionType,
        silent: true,
      });
    }
  };

  const activeSessionOption = useMemo(
    () =>
      SESSION_TYPE_OPTIONS.find((option) => option.id === selectedSessionType) ??
      SESSION_TYPE_OPTIONS[0]!,
    [selectedSessionType],
  );

  const availableMatchingCredits =
    credits?.balances[activeSessionOption.creditType] ?? 0;

  const groupedSlots = useMemo(() => {
    const groups = new Map<string, AvailabilitySlot[]>();
    for (const slot of slots) {
      const heading = formatSlotDayHeading(slot.startsAtUtcIso, localTimezone);
      const existing = groups.get(heading) ?? [];
      existing.push(slot);
      groups.set(heading, existing);
    }
    return Array.from(groups.entries());
  }, [slots, localTimezone]);

  const teacherNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const teacher of teachers) {
      map.set(teacher.teacherId, teacher.displayName);
    }
    return map;
  }, [teachers]);

  const handleBookSlot = async (slot: AvailabilitySlot) => {
    if (availableMatchingCredits < 1) {
      setFeedback({
        tone: "info",
        text: `You need at least 1 ${activeSessionOption.creditType.replace(/_/g, " ")} credit to book ${activeSessionOption.label}. Top up on the Billing page first.`,
      });
      return;
    }

    setBookingSlotId(slot.slotId);
    setFeedback(null);
    try {
      const response = await authenticatedFetch("/api/scheduling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "book",
          teacherId: slot.teacherId,
          sessionType: selectedSessionType,
          startsAtUtcIso: slot.startsAtUtcIso,
        }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        session?: ScheduledSession;
        error?: string;
        calendarSyncWarning?: string;
      };

      if (response.status === 402) {
        setFeedback({
          tone: "info",
          text:
            body.error ??
            "No remaining sessions available for this session type. Visit Plans & Billing to purchase a Prepaid Live Coaching Pack.",
        });
        return;
      }

      if (response.status === 409) {
        setFeedback({
          tone: "error",
          text: "That slot was just booked by another learner. Available times have been refreshed.",
        });
        await loadScheduling({
          teacherId: selectedTeacherId,
          sessionType: selectedSessionType,
          silent: true,
        });
        return;
      }

      if (!response.ok) {
        throw new Error(body.error ?? "Unable to book live coaching session.");
      }

      setFeedback({
        tone: "success",
        text: `Booked ${activeSessionOption.label} for ${formatLocalDateTime(slot.startsAtUtcIso, localTimezone)}. 1 session reserved and your meeting link is ready below.`,
      });

      await loadScheduling({
        teacherId: selectedTeacherId,
        sessionType: selectedSessionType,
        silent: true,
      });
    } catch (caught) {
      setFeedback({
        tone: "error",
        text: caught instanceof Error ? caught.message : "Failed to book live session.",
      });
    } finally {
      setBookingSlotId(null);
    }
  };

  const handleCancelSession = async (session: ScheduledSession) => {
    setPendingCancelSessionId(null);
    setCancelingSessionId(session.id);
    setFeedback(null);
    try {
      const response = await authenticatedFetch("/api/scheduling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          sessionId: session.id,
          canceledBy: "student",
        }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        refundedCredit?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(body.error ?? "Unable to cancel session.");
      }

      setFeedback({
        tone: body.refundedCredit ? "success" : "info",
        text: body.refundedCredit
          ? "Session canceled (24+ hours notice) — your session entitlement has been restored."
          : "Session canceled (<24 hours notice) — booked session forfeited per Lurexa's 24-hour cancellation policy.",
      });

      await loadScheduling({
        teacherId: selectedTeacherId,
        sessionType: selectedSessionType,
        silent: true,
      });
    } catch (caught) {
      setFeedback({
        tone: "error",
        text: caught instanceof Error ? caught.message : "Failed to cancel session.",
      });
    } finally {
      setCancelingSessionId(null);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-[var(--lx-canvas)] px-4 py-10 text-[var(--lx-ink)] sm:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-[var(--lx-border)] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <ProductMark product="learn" size="sm" />
            </Link>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)] sm:text-3xl">
                Live Human Coaching
              </h1>
              <p className="text-xs text-[var(--lx-muted)]">
                Book Guided Pods and 1:1 sessions in your local timezone ({localTimezone}) using your Guided plan or Prepaid Live Coaching Pack.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/billing#prepaid-coaching-packs"
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
            >
              Buy Coaching Packs →
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-bold text-[var(--lx-ink)] shadow-sm transition hover:border-[var(--lx-secondary)]/50"
            >
              ← Dashboard
            </Link>
          </div>
        </header>

        {signedIn === false ? (
          <Card
            title="Sign in to book live human coaching"
            subtitle="Your available coaching sessions, Mind pre-class briefs, and scheduled meetings are tied to your Lurexa account."
            className="border border-[var(--lx-border)] bg-[var(--lx-surface)]"
          >
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/login?next=/coaching"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-black text-white shadow-sm"
              >
                Sign In to Continue →
              </Link>
              <Link
                href="/billing#prepaid-coaching-packs"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-sm font-bold text-[var(--lx-ink)]"
              >
                Explore Guided Plans &amp; Prepaid Live Coaching Packs
              </Link>
            </div>
          </Card>
        ) : (
          <>
            {feedback ? (
              <div
                role="alert"
                className={`flex items-center justify-between gap-4 rounded-2xl border p-4 text-xs font-semibold ${
                  feedback.tone === "success"
                    ? "border-[var(--lx-success)]/35 bg-[var(--lx-success-surface)] text-[var(--lx-success)]"
                    : feedback.tone === "error"
                      ? "border-[var(--lx-destructive)]/35 bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
                      : "border-[var(--lx-info)]/35 bg-[var(--lx-info-surface)] text-[var(--lx-ink)]"
                }`}
              >
                <span>{feedback.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="shrink-0 text-[11px] font-bold uppercase tracking-wider opacity-75 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {/* 1. Available Coaching Sessions & Reviews */}
            <section aria-labelledby="session-balances-heading">
              <Card
                title="1. Your Available Coaching Sessions & Reviews"
                subtitle="Sessions are reserved atomically on booking and restored automatically if you cancel 24+ hours before start time."
                action={
                  <Link
                    href="/billing#prepaid-coaching-packs"
                    className="text-xs font-extrabold text-[var(--lx-primary)] underline"
                  >
                    Buy Prepaid Live Coaching Packs →
                  </Link>
                }
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)]"
              >
                <div id="session-balances-heading" className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                  {CREDIT_CARD_META.map((item) => {
                    const count = credits?.balances[item.key] ?? 0;
                    const isRelevant = activeSessionOption.creditType === item.key;
                    return (
                      <div
                        key={item.key}
                        className={`rounded-2xl border p-4 ${
                          isRelevant
                            ? "border-[var(--lx-primary)] bg-[var(--lx-info-surface)]/40"
                            : "border-[var(--lx-border)] bg-[var(--lx-canvas)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                            {item.label}
                          </span>
                          {isRelevant ? <Badge variant="info">Selected</Badge> : null}
                        </div>
                        <p className="mt-2 text-3xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                          {loading ? "…" : count}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--lx-muted)]">{item.subtitle}</p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </section>

            {/* 2. Choose Session Type, Educator & Book a Slot */}
            <section aria-labelledby="book-slot-heading">
              <Card
                title="2. Book a Live Session"
                subtitle={`All open times are displayed in your browser timezone: ${localTimezone}`}
                action={
                  <Badge variant={availableMatchingCredits > 0 ? "success" : "warning"}>
                    {availableMatchingCredits} matching {availableMatchingCredits === 1 ? "session" : "sessions"}
                  </Badge>
                }
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)]"
              >
                <div id="book-slot-heading" className="space-y-6 pt-2">
                  {/* Session Type Selector */}
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      Step A · Choose Session Type
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                      {SESSION_TYPE_OPTIONS.map((option) => {
                        const selected = selectedSessionType === option.id;
                        const balanceForType = credits?.balances[option.creditType] ?? 0;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleSelectSessionType(option.id)}
                            className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                              selected
                                ? "border-[var(--lx-primary)] bg-[var(--lx-primary)] text-white shadow-sm"
                                : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/50"
                            }`}
                          >
                            <div>
                              <p className="text-xs font-black">{option.label}</p>
                              <p
                                className={`mt-1 text-[11px] leading-4 ${
                                  selected ? "text-white/85" : "text-[var(--lx-muted)]"
                                }`}
                              >
                                {option.description}
                              </p>
                            </div>
                            <p
                              className={`mt-2 text-[10px] font-bold uppercase tracking-wider ${
                                selected ? "text-white/90" : "text-[var(--lx-primary)]"
                              }`}
                            >
                              {balanceForType} available
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Teacher Selector */}
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      Step B · Choose an Available Lurexa Educator
                    </p>
                    {loading ? (
                      <div className="h-14 animate-pulse rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]" />
                    ) : teachers.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5 text-xs text-[var(--lx-muted)]">
                        No educators have published their live availability calendar yet. Check back soon or contact support via WhatsApp.
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {teachers.map((teacher) => {
                          const selected = selectedTeacherId === teacher.teacherId;
                          return (
                            <button
                              key={teacher.teacherId}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleSelectTeacher(teacher.teacherId)}
                              className={`rounded-2xl border p-3.5 text-left transition ${
                                selected
                                  ? "border-[var(--lx-primary)] bg-[var(--lx-info-surface)]/60 shadow-sm"
                                  : "border-[var(--lx-border)] bg-[var(--lx-canvas)] hover:border-[var(--lx-primary)]/40"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black text-[var(--lx-ink)]">
                                  {teacher.displayName}
                                </span>
                                {selected ? <Badge variant="info">Selected</Badge> : null}
                              </div>
                              <p className="mt-1 text-[11px] text-[var(--lx-muted)]">
                                Min notice: {teacher.minNoticeHours}h · Educator TZ: {teacher.timezone}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Available Slots */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
                        Step C · Pick a Time Slot ({localTimezone})
                      </p>
                      {availableMatchingCredits < 1 ? (
                        <Link
                          href="/billing#prepaid-coaching-packs"
                          className="text-xs font-extrabold text-[var(--lx-primary)] underline"
                        >
                          Need more sessions? Buy a Prepaid Live Coaching Pack →
                        </Link>
                      ) : null}
                    </div>

                    {slotsWarning ? (
                      <div className="rounded-2xl border border-[var(--lx-warning)]/35 bg-[var(--lx-warning-surface)]/50 p-4 text-xs text-[var(--lx-ink)]">
                        <p className="font-bold">Live calendar sync notice</p>
                        <p className="mt-1 text-[var(--lx-muted)]">{slotsWarning}</p>
                      </div>
                    ) : null}

                    {loadingSlots ? (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map((idx) => (
                          <div
                            key={idx}
                            className="h-16 animate-pulse rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]"
                          />
                        ))}
                      </div>
                    ) : groupedSlots.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-6 text-center text-xs text-[var(--lx-muted)]">
                        {selectedTeacherId
                          ? "No open bookable slots found in the next 14 days for this educator and session length."
                          : "Select an educator above to view open times."}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {groupedSlots.map(([dayLabel, daySlots]) => (
                          <div key={dayLabel} className="space-y-2">
                            <h3 className="text-xs font-black text-[var(--lx-ink)]">{dayLabel}</h3>
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                              {daySlots.map((slot) => (
                                <div
                                  key={slot.slotId}
                                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-3"
                                >
                                  <div>
                                    <p className="text-xs font-black text-[var(--lx-ink)]">
                                      {formatSlotTimeRange(
                                        slot.startsAtUtcIso,
                                        slot.endsAtUtcIso,
                                        localTimezone,
                                      )}
                                    </p>
                                    <p className="text-[11px] text-[var(--lx-muted)]">
                                      {slot.durationMinutes} min · {slot.teacherDisplayName ?? "Educator"}
                                    </p>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    disabled={bookingSlotId !== null || availableMatchingCredits < 1}
                                    isLoading={bookingSlotId === slot.slotId}
                                    onClick={() => void handleBookSlot(slot)}
                                  >
                                    Book
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </section>

            {/* 3. Upcoming & Recent Booked Sessions */}
            <section aria-labelledby="learner-sessions-heading">
              <Card
                title="3. Your Booked Live Sessions"
                subtitle="Cancellation policy: cancel 24+ hours before start for an automatic credit refund. Cancellations under 24 hours forfeit the credit."
                action={<Badge variant="info">{sessions.length} Total</Badge>}
                className="border border-[var(--lx-border)] bg-[var(--lx-surface)]"
              >
                <div id="learner-sessions-heading" className="space-y-3 pt-2">
                  {loading ? (
                    <div className="h-24 animate-pulse rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]" />
                  ) : sessions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-6 text-center text-xs text-[var(--lx-muted)]">
                      You have no booked live coaching sessions yet. Select a session type and time slot above to book your first live session.
                    </div>
                  ) : (
                    sessions.map((session) => {
                      const isScheduled = session.status === "scheduled";
                      const remainingHours = hoursUntil(session.startsAtUtcIso);
                      const qualifiesForRefund = remainingHours >= 24;
                      const educatorName =
                        teacherNameMap.get(session.teacherId) ?? "Lurexa Educator";

                      return (
                        <article
                          key={session.id}
                          className="flex flex-col gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="info">
                                {formatSessionTypeLabel(session.sessionType)}
                              </Badge>
                              <Badge variant={statusBadgeVariant(session.status)}>
                                {session.status.replace(/_/g, " ")}
                              </Badge>
                            </div>
                            <p className="text-sm font-black text-[var(--lx-ink)]">
                              {formatLocalDateTime(session.startsAtUtcIso, localTimezone)}
                            </p>
                            <p className="text-xs text-[var(--lx-muted)]">
                              Educator: {educatorName} · {session.durationMinutes} min · Credit used:{" "}
                              {session.creditTypeUsed.replace(/_/g, " ")}
                            </p>
                            {isScheduled ? (
                              <p className="text-[11px] font-semibold text-[var(--lx-muted)]">
                                {qualifiesForRefund
                                  ? "✓ Eligible for free 24-hour credit refund if canceled now."
                                  : "⚠ Less than 24 hours before start — canceling now forfeits the credit."}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {isScheduled && session.meetingUrl ? (
                              <a
                                href={session.meetingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                              >
                                Join Google Meet / Zoom ↗
                              </a>
                            ) : null}
                            {isScheduled ? (
                              pendingCancelSessionId === session.id ? (
                                <div
                                  role="alertdialog"
                                  aria-label="Confirm session cancellation"
                                  className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 space-y-2 text-xs text-[var(--lx-ink)] sm:w-auto"
                                >
                                  <p className="max-w-sm leading-5">
                                    {qualifiesForRefund
                                      ? "Cancel this session? Because it starts in 24+ hours, your session entitlement will be restored automatically."
                                      : "Cancel with less than 24 hours notice? Per Lurexa\u2019s 24-hour policy, late cancellations forfeit the booked session so your educator is still compensated."}
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      size="sm"
                                      disabled={cancelingSessionId !== null}
                                      isLoading={cancelingSessionId === session.id}
                                      onClick={() => void handleCancelSession(session)}
                                    >
                                      Confirm cancel
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="sm"
                                      disabled={cancelingSessionId !== null}
                                      onClick={() => setPendingCancelSessionId(null)}
                                    >
                                      Keep session
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  type="button"
                                  variant={qualifiesForRefund ? "secondary" : "destructive"}
                                  size="sm"
                                  disabled={cancelingSessionId !== null}
                                  isLoading={cancelingSessionId === session.id}
                                  onClick={() => setPendingCancelSessionId(session.id)}
                                >
                                  {qualifiesForRefund
                                    ? "Cancel (Refund Credit)"
                                    : "Cancel (Forfeit Credit)"}
                                </Button>
                              )
                            ) : null}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </Card>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
