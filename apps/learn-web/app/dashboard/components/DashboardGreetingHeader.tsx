"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@lurexa/ui/Avatar";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { useLocale } from "@lurexa/i18n";
import type { AuthenticatedUser } from "@lurexa/backend";
import { Button } from "@lurexa/ui/button";

interface DashboardGreetingHeaderProps {
  user: AuthenticatedUser | null;
  streakDays: number;
  totalPoints: number;
  cefrLevel?: string | null;
  onOpenTour?: () => void;
}

export function getTimeOfDayGreeting(date: Date = new Date(), locale: string = "en"): string {
  const hour = date.getHours();
  if (locale === "es") {
    if (hour < 12) return "Buenos días";
    if (hour < 18) return "Buenas tardes";
    return "Buenas noches";
  }
  if (locale === "fr") {
    if (hour < 12) return "Bonjour";
    if (hour < 18) return "Bon après-midi";
    return "Bonsoir";
  }
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function getDisplayName(user: AuthenticatedUser | null): string {
  if (!user) return "Learner";
  if (user.displayName && user.displayName.trim().length > 0) {
    return user.displayName.trim();
  }
  if (user.email && user.email.trim().length > 0) {
    const emailPrefix = user.email.split("@")[0] || "Learner";
    return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
  }
  return "Learner";
}

export const DashboardGreetingHeader: React.FC<DashboardGreetingHeaderProps> = ({
  user,
  streakDays,
  totalPoints,
  cefrLevel,
  onOpenTour,
}) => {
  const router = useRouter();
  const { locale } = useLocale();
  const { playClick } = useSoundEffects();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const greeting = useMemo(() => getTimeOfDayGreeting(new Date(), locale), [locale]);
  const displayName = useMemo(() => getDisplayName(user), [user]);

  return (
    <header className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Left: Avatar + Greeting & CEFR Standing */}
        <div className="flex items-center gap-4 min-w-0">
          <Avatar
            src={user?.photoURL}
            name={user?.displayName || user?.email}
            size="lg"
            online={true}
          />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
                {greeting}
              </span>
              {cefrLevel ? (
                <span className="whitespace-nowrap shrink-0 rounded-full border border-[var(--lx-primary)]/25 bg-[var(--lx-canvas)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--lx-primary)]">
                  CEFR {cefrLevel}
                </span>
              ) : null}
              {onOpenTour ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenTour}
                  className="h-6 rounded-full px-2 text-[11px] font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  aria-label={isEs ? "Abrir guía rápida" : isFr ? "Ouvrir la visite guidée" : "Open guided onboarding tour"}
                >
                  {isEs ? "Guía" : isFr ? "Guide" : "Tour"}
                </Button>
              ) : null}
            </div>
            <h1 className="mt-0.5 truncate text-2xl font-black tracking-tight text-[var(--lx-ink)] sm:text-3xl">
              {displayName}
            </h1>
          </div>
        </div>

        {/* Right: Quiet Streak & Points Links */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="min-h-10 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-left"
            onClick={() => {
              playClick();
              router.push("/dashboard/streak");
            }}
            aria-label={
              isEs
                ? `Ver racha: ${streakDays} días`
                : isFr
                  ? `Voir la série : ${streakDays} jours`
                  : `View streak details: ${streakDays} day streak`
            }
          >
            <span aria-hidden="true">🔥</span>
            <span className="ml-1.5 font-extrabold text-[var(--lx-ink)]">
              {streakDays}{" "}
              {isEs
                ? streakDays === 1 ? "día" : "días"
                : isFr
                  ? streakDays === 1 ? "jour" : "jours"
                  : streakDays === 1 ? "day" : "days"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-10 rounded-xl border border-[var(--lx-border)] px-3.5 text-left text-xs font-bold text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            onClick={() => {
              playClick();
              router.push("/dashboard/points");
            }}
            aria-label={
              isEs
                ? `Ver puntos: ${totalPoints}`
                : isFr
                  ? `Voir les points : ${totalPoints}`
                  : `View points & rewards: ${totalPoints} points`
            }
          >
            {totalPoints} {isEs ? "pts" : "pts"}
          </Button>
        </div>
      </div>
    </header>
  );
};
