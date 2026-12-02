"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";

export interface VisualStreakTrackerProps {
  streakDays: number;
  lastActivityAt?: string | null;
  activityTimestamps?: string[];
  dailyTimeBudgetMinutes?: number | null;
  loading?: boolean;
  onStartPractice?: () => void;
}

interface DayState {
  dateKey: string;
  dayLabel: string;
  dayNumber: number;
  fullDateLabel: string;
  isToday: boolean;
  isCompleted: boolean;
  sessionCount: number;
}

const DAILY_BUDGET_TIERS = [5, 15, 30] as const;
const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calculateConsecutiveDays(activeKeys: Set<string>, today: Date): number {
  if (activeKeys.size === 0) return 0;

  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!activeKeys.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeKeys.has(toLocalDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeKeys.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const VisualStreakTracker: React.FC<VisualStreakTrackerProps> = ({
  streakDays,
  lastActivityAt = null,
  activityTimestamps = [],
  dailyTimeBudgetMinutes = null,
  loading = false,
  onStartPractice,
}) => {
  const router = useRouter();

  const {
    rollingDays,
    activeDaysLast7,
    effectiveStreakDays,
    hasRecordedActivity,
    latestActivityLabel,
  } = useMemo(() => {
    const today = new Date();
    const countsByDate = new Map<string, number>();
    let latestMs: number | null = null;

    const recordTimestamp = (iso: string | null | undefined) => {
      if (!iso) return;
      const parsedMs = Date.parse(iso);
      if (!Number.isFinite(parsedMs)) return;
      if (latestMs === null || parsedMs > latestMs) {
        latestMs = parsedMs;
      }
      const key = toLocalDateKey(new Date(parsedMs));
      countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
    };

    for (const timestamp of activityTimestamps) {
      recordTimestamp(timestamp);
    }
    if (lastActivityAt && countsByDate.size === 0) {
      recordTimestamp(lastActivityAt);
    } else if (lastActivityAt) {
      const parsedLast = Date.parse(lastActivityAt);
      if (Number.isFinite(parsedLast) && (latestMs === null || parsedLast > latestMs)) {
        latestMs = parsedLast;
      }
    }

    const activeDateKeys = new Set(countsByDate.keys());
    const derivedStreak = calculateConsecutiveDays(activeDateKeys, today);
    const verifiedStreak =
      activeDateKeys.size > 0
        ? Math.max(streakDays, derivedStreak)
        : Math.max(0, streakDays);

    const days: DayState[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const targetDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + offset,
      );
      const dateKey = toLocalDateKey(targetDate);
      const sessionCount = countsByDate.get(dateKey) ?? 0;

      days.push({
        dateKey,
        dayLabel: WEEKDAY_LETTERS[targetDate.getDay()] ?? "D",
        dayNumber: targetDate.getDate(),
        fullDateLabel: targetDate.toLocaleDateString(),
        isToday: offset === 0,
        isCompleted: sessionCount > 0,
        sessionCount,
      });
    }

    const activeCount = days.filter((day) => day.isCompleted).length;
    const hasActivity = verifiedStreak > 0 || activeDateKeys.size > 0;
    const latestLabel = latestMs !== null ? new Date(latestMs).toLocaleDateString() : null;

    return {
      rollingDays: days,
      activeDaysLast7: activeCount,
      effectiveStreakDays: verifiedStreak,
      hasRecordedActivity: hasActivity,
      latestActivityLabel: latestLabel,
    };
  }, [activityTimestamps, lastActivityAt, streakDays]);

  if (loading) {
    return (
      <Card
        className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
        title="Learning streak"
        subtitle="Verified 7-day practice activity"
      >
        <div className="space-y-4 pt-2" aria-busy="true" aria-label="Loading learning streak">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--lx-canvas)] motion-reduce:animate-none" />
            <div className="space-y-1.5 flex-1">
              <div className="h-5 w-24 animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
              <div className="h-3 w-36 animate-pulse rounded bg-[var(--lx-canvas)] motion-reduce:animate-none" />
            </div>
          </div>
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--lx-canvas)] motion-reduce:animate-none" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      className="border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]"
      title="Learning streak"
      subtitle="Verified 7-day practice activity"
      action={
        dailyTimeBudgetMinutes !== null ? (
          <Badge variant="info">{dailyTimeBudgetMinutes} min/day</Badge>
        ) : undefined
      }
    >
      <div className="space-y-4 pt-2">
        {!hasRecordedActivity ? (
          /* Honest zero-day state for new learners */
          <div className="space-y-4">
            <div className="rounded-2xl border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-center space-y-2">
              <p className="text-2xl font-black text-[var(--color-brand-navy)]">
                0 Days
              </p>
              <p className="text-sm font-bold text-[var(--lx-ink)]">
                Start your first practice session today
              </p>
              <p className="text-xs leading-relaxed text-[var(--lx-muted)]">
                Complete a lesson, placement check, or Coach speaking session to record your first active day.
              </p>
            </div>

            {/* Daily Time Budget Summary (5 / 15 / 30 min) */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/70 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--lx-muted)]">
                <span>Daily time budget</span>
                <span className="text-[var(--lx-ink)]">
                  {dailyTimeBudgetMinutes !== null
                    ? `${dailyTimeBudgetMinutes} min configured`
                    : "Choose your pace"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {DAILY_BUDGET_TIERS.map((minutes) => {
                  const isSelected = dailyTimeBudgetMinutes === minutes;
                  return (
                    <div
                      key={minutes}
                      className={`rounded-xl border px-2 py-1.5 text-xs font-extrabold ${
                        isSelected
                          ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] text-[var(--lx-primary)] shadow-sm"
                          : "border-[var(--lx-border)] bg-[var(--lx-surface)]/60 text-[var(--lx-muted)]"
                      }`}
                    >
                      {minutes} min
                    </div>
                  );
                })}
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full"
              onClick={() => {
                if (onStartPractice) {
                  onStartPractice();
                } else {
                  router.push("/placement");
                }
              }}
            >
              Start first session →
            </Button>
          </div>
        ) : (
          /* Real server-verified 7-day rolling practice activity */
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`text-3xl select-none ${
                    effectiveStreakDays > 0 ? "animate-float" : "opacity-60"
                  }`}
                >
                  🔥
                </span>
                <div>
                  <p className="text-2xl font-black text-[var(--lx-warning)]">
                    {effectiveStreakDays} {effectiveStreakDays === 1 ? "Day" : "Days"}
                  </p>
                  <p className="text-xs font-semibold text-[var(--lx-muted)]">
                    {activeDaysLast7} of 7 recent days active
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => router.push("/dashboard/streak")}
                aria-label="View full streak breakdown"
              >
                Details →
              </Button>
            </div>

            {/* Real 7-Day Rolling Window */}
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]/80 p-3">
              <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
                {rollingDays.map((day) => (
                  <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                      {day.dayLabel}
                    </span>

                    <div
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition-all duration-200 motion-reduce:transform-none ${
                        day.isCompleted
                          ? "animate-spring-pop bg-gradient-to-br from-[var(--lx-warning)] to-[var(--lx-primary)] text-white shadow-sm"
                          : day.isToday
                            ? "border-2 border-[var(--lx-primary)] bg-[var(--lx-surface)] text-[var(--lx-primary)] shadow-sm"
                            : "border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-muted)] opacity-75"
                      } ${day.isToday ? "ring-2 ring-[var(--lx-primary)]/25 ring-offset-1" : ""}`}
                      title={`${day.fullDateLabel} · ${
                        day.isCompleted
                          ? `${day.sessionCount} verified ${day.sessionCount === 1 ? "activity" : "activities"}`
                          : day.isToday
                            ? "Today · ready to practice"
                            : "No activity recorded"
                      }`}
                      aria-label={`${day.fullDateLabel}, ${
                        day.isCompleted
                          ? `${day.sessionCount} completed activities`
                          : day.isToday
                            ? "today, not yet practiced"
                            : "no practice recorded"
                      }`}
                    >
                      {day.isCompleted ? (
                        <span className="text-[11px] select-none" aria-hidden="true">
                          ✓
                        </span>
                      ) : (
                        <span>{day.dayNumber}</span>
                      )}

                      {day.isToday && !day.isCompleted && (
                        <span className="absolute -top-1 -right-0.5 flex h-2.5 w-2.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--lx-primary)] opacity-75 motion-reduce:animate-none" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--lx-primary)]" />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer: daily budget & latest verified activity */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--lx-muted)]">
              <span>
                {dailyTimeBudgetMinutes !== null
                  ? `Goal: ${dailyTimeBudgetMinutes} min/day`
                  : "Suggested pace: 5 · 15 · 30 min"}
              </span>
              {latestActivityLabel && (
                <span>Last activity: {latestActivityLabel}</span>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  );
};

