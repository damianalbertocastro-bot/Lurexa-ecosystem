"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CoachShell } from "../components/CoachShell";
import { Card } from "@lurexa/ui/Card";
import { ProgressBar } from "@lurexa/ui/ProgressBar";
import { AuthService, UserService, type AuthenticatedUser } from "@lurexa/backend";
import {
  StandardProfileView,
  type StandardProfileData,
} from "@lurexa/ui/StandardProfileView";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

export default function CoachProfilePage() {
  const router = useRouter();
  const urls = resolveLurexaPublicUrls();
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [profileData, setProfileData] = useState<StandardProfileData | null>(null);
  const [sessionsCompleted, setSessionsCompleted] = useState<number>(0);
  const [intelligibility, setIntelligibility] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = AuthService.onUserChanged(async (currentUser) => {
      setUser(currentUser);
      const guest = AuthService.isGuestUser(currentUser);

      if (currentUser) {
        try {
          const profile = await UserService.getUserProfile(currentUser.uid);
          if (profile) {
            setProfileData({
              id: profile.id,
              email: profile.email,
              displayName: profile.displayName,
              firstName: profile.firstName,
              lastName: profile.lastName,
              phone: profile.phone,
              avatarUrl: profile.avatarUrl,
              targetCefrLevel: profile.targetCefrLevel || "B1",
              primaryGoal: profile.primaryGoal || "daily_conversation",
              preferredAccent: profile.preferredAccent || "dominican",
              interests: profile.interests,
              role: profile.role || (guest ? "guest" : "student"),
              accountTypeLabel: guest ? "GUEST COACH SESSION" : "SPEAKING & PRONUNCIATION PROFILE",
            });
          } else {
            setProfileData({
              id: currentUser.uid,
              email: currentUser.email || "",
              displayName: currentUser.displayName || (guest ? "Guest Learner" : "Learner"),
              targetCefrLevel: "B1",
              primaryGoal: "daily_conversation",
              preferredAccent: "dominican",
              role: guest ? "guest" : "student",
              accountTypeLabel: guest ? "GUEST COACH SESSION" : "SPEAKING & PRONUNCIATION PROFILE",
            });
          }

          if (!guest) {
            const overviewRes = await authenticatedFetch("/api/coach/overview", { method: "GET" });
            if (overviewRes.ok) {
              const overview = (await overviewRes.json()) as {
                summary?: {
                  totalCompletedSessions?: number;
                  averageIntelligibility?: number | null;
                };
              };
              setSessionsCompleted(overview.summary?.totalCompletedSessions ?? 0);
              setIntelligibility(overview.summary?.averageIntelligibility ?? null);
            }
          }
        } catch {
          setProfileData({
            id: currentUser.uid,
            email: currentUser.email || "",
            displayName: currentUser.displayName || (guest ? "Guest Learner" : "Learner"),
            role: guest ? "guest" : "student",
            accountTypeLabel: guest ? "GUEST COACH SESSION" : "SPEAKING & PRONUNCIATION PROFILE",
          });
        }
      } else {
        router.replace("/login?continue=/profile");
      }
      setLoading(false);
    });

    return () => unsub();
  }, [router]);

  const handleSaveProfile = async (updated: Partial<StandardProfileData>) => {
    if (!user) return;
    const response = await authenticatedFetch("/api/coach/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: updated.displayName,
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone,
        targetCefrLevel: updated.targetCefrLevel,
        primaryGoal: updated.primaryGoal,
        preferredAccent: updated.preferredAccent,
        interests: updated.interests,
      }),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error ?? "Unable to update speaking profile.");
    }
    setProfileData((prev) => (prev ? { ...prev, ...updated } : null));
  };

  const handleSignOut = async () => {
    await AuthService.logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <CoachShell active="Profile">
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-16 text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-[var(--lx-muted)]">Loading speaking profile...</p>
        </main>
      </CoachShell>
    );
  }

  if (!profileData) {
    return null;
  }

  return (
    <CoachShell active="Profile">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        <StandardProfileView
          profile={profileData}
          userType="student"
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
          ecosystemLinks={[
            {
              label: "Practice English in Speaking Studio",
              href: "/practice",
              icon: "🎙️",
            },
            {
              label: "Interactive Multi-L1 Phonetics Lab",
              href: "/pronunciation",
              icon: "🗣️",
            },
            {
              label: "Lurexa Learn Interactive Dashboard",
              href: `${urls.learn}/dashboard`,
              icon: "📚",
            },
          ]}
          stats={[
            {
              label: "Intelligibility",
              value: intelligibility !== null ? `${intelligibility}%` : "Unmeasured",
              description: "Measured from Core acoustic evidence",
            },
            {
              label: "Sessions Completed",
              value: sessionsCompleted,
              description: "Governed Coach sessions logged",
            },
            {
              label: "Target Level",
              value: profileData.targetCefrLevel || "B1",
              description: "Spoken CEFR target",
            },
          ]}
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 pt-2">
            <Card
              title="Acoustic Intelligibility"
              subtitle="Multi-L1 Spanish Speech Model"
              className="flex flex-col justify-between border-[var(--lx-border)] bg-[var(--lx-surface)]"
            >
              <div className="space-y-3 pt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-black text-[var(--lx-ink)]">
                    {intelligibility !== null ? `${intelligibility}%` : "—"}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">
                    {intelligibility !== null ? "Measured Clarity" : "Take a session to measure"}
                  </span>
                </div>
                <ProgressBar value={intelligibility ?? 0} />
                <p className="text-[11px] leading-relaxed text-[var(--lx-muted)] font-medium">
                  Coach focuses on communicative intelligibility and natural rhythm without accent erasure.
                </p>
              </div>
            </Card>

            <Card
              title="Speaking Sessions & History"
              subtitle="Governed Practice Volume"
              className="flex flex-col justify-between border-[var(--lx-border)] bg-[var(--lx-surface)]"
            >
              <div className="space-y-3 pt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-black text-[var(--lx-ink)]">
                    {sessionsCompleted}
                  </span>
                  <span className="text-xs font-bold text-[var(--lx-primary)]">Sessions Logged</span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--lx-muted)] font-medium">
                  Consistent spoken retrieval strengthens articulation clarity across CEFR levels.
                </p>
                <Link
                  href="/history"
                  className="mt-2 inline-flex items-center text-xs font-bold text-[var(--lx-primary)] hover:underline"
                >
                  View Speaking History →
                </Link>
              </div>
            </Card>
          </div>
        </StandardProfileView>
      </main>
    </CoachShell>
  );
}
