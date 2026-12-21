"use client";

import React, { Suspense, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { AuthService } from "@lurexa/backend";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { GoogleSignInButton } from "@lurexa/ui/GoogleSignInButton";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";
import { useTranslation } from "@lurexa/i18n";

function readSafeContinueTo(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function CoachLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const placementPending = searchParams.get("placementPending") === "true";
  const guestUpgrade = searchParams.get("guestUpgrade") === "true";

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);

    try {
      await AuthService.loginWithGoogle();
      const continueTo = readSafeContinueTo(searchParams.get("continue"));
      router.replace(continueTo || "/dashboard");
    } catch (cause: unknown) {
      if (!AuthService.isPopupDismissedError(cause)) {
        setError(cause instanceof Error ? cause.message : "Google sign-in failed.");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    if (mode === "register" && !policyAccepted) {
      setError(
        "Please confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms, Privacy, and Refund Policies.",
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (mode === "login") {
        await AuthService.login(email, password);
      } else {
        await AuthService.register(email, password);
      }

      const continueTo = readSafeContinueTo(searchParams.get("continue"));
      router.replace(continueTo || "/dashboard");
    } catch (cause) {
      const code =
        typeof cause === "object" && cause !== null && "code" in cause
          ? String((cause as { code?: unknown }).code)
          : "";
      if (code === "auth/email-already-in-use") {
        setError("This email already belongs to a Lurexa account. Sign in with your same Lurexa account instead.");
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : mode === "login"
            ? "Unable to sign in with your same Lurexa account. Please verify your credentials."
            : "Unable to create your account. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = async () => {
    setLoading(true);
    setError(null);
    try {
      const guest = await AuthService.loginGuest();
      if (typeof window !== "undefined") {
        const existing = window.sessionStorage.getItem("lurexa.coach.guest-session");
        const parsed = existing ? JSON.parse(existing) : {};
        window.sessionStorage.setItem(
          "lurexa.coach.guest-session",
          JSON.stringify({
            ...parsed,
            isGuest: true,
            uid: parsed.uid || guest.uid,
            lessonsCompleted: parsed.lessonsCompleted || 0,
            maxAllowedLessons: 1,
            startedAt: parsed.startedAt || new Date().toISOString(),
          })
        );
      }
      const continueTo = readSafeContinueTo(searchParams.get("continue"));
      router.replace(continueTo || "/dashboard?guest=true");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to initialize demo guest access.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="relative min-h-screen bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-surface)] to-[var(--lx-surface)] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Top Utility Controls */}
      <div className="fixed right-6 top-6 z-20 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block transition-transform hover:scale-105">
          <ProductMark product="coach" size="lg" />
        </Link>
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.2em] text-[var(--lx-primary)]">
          One Lurexa Identity
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-[-0.04em] text-slate-900">
          {mode === "login" ? "Continue your speaking journey" : "Create your Lurexa account"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-slate-600 max-w-sm mx-auto">
          {mode === "login"
            ? "Sign in with your existing same Lurexa account across Learn and Teach. No second account is required."
            : "One account connects your practice across Coach, Learn, and Teach."}
        </p>

        {placementPending && (
          <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/90 p-3.5 text-xs font-semibold text-indigo-950 text-left shadow-xs">
            <span className="font-black text-indigo-700 block mb-0.5">🎙️ Spoken Placement Completed!</span>
            Sign in or create your Lurexa account to view, save, and sync your official oral diagnostic results.
          </div>
        )}

        {guestUpgrade && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs font-semibold text-amber-950 text-left shadow-xs">
            <span className="font-black text-amber-700 block mb-0.5">🚀 Free Demo Lesson Completed</span>
            Create your full Lurexa account to unlock continuous practice packs, voice minutes, and available subscription plans.
          </div>
        )}
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-3xl border border-[var(--lx-border)] bg-white p-7 sm:p-9 shadow-[0_24px_70px_rgba(31,50,120,0.1)]">
          <div className="mb-5 space-y-3">
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              isLoading={googleLoading}
              disabled={loading || googleLoading}
            />
            <PolicyConsentCheckbox mode="oauth_notice" className="text-center" />
            <div className="relative flex items-center justify-center pt-1">
              <div className="w-full border-t border-slate-200" />
              <span className="relative bg-white px-3 text-[11px] font-bold text-slate-500">
                {t("actions.orContinueWithEmail", "or continue with email")}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 font-semibold"
              >
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Email address
              </label>
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[var(--lx-primary)] focus:bg-white focus:ring-4 focus:ring-[var(--lx-primary)]/10"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Password
              </label>
              <Input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[var(--lx-primary)] focus:bg-white focus:ring-4 focus:ring-[var(--lx-primary)]/10"
              />
            </div>

            {mode === "register" && (
              <PolicyConsentCheckbox
                id="coach-signup-policy-consent"
                mode="signup"
                checked={policyAccepted}
                onChange={setPolicyAccepted}
                required
              />
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)] py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-purple-500/20 transition hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
            >
              {loading
                ? "Working…"
                : mode === "login"
                ? "Sign In to Coach"
                : "Create Lurexa Account"}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === "login" ? "register" : "login");
              }}
              className="text-xs font-bold text-[var(--lx-secondary)] hover:underline"
            >
              {mode === "login"
                ? "New to Lurexa? Create an account"
                : "Already have a Learn, Teach, or Coach account? Sign in"}
            </Button>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-6">
            <Button
              type="button"
              onClick={handleDemoAccess}
              disabled={loading}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 active:scale-[0.98]"
            >
              🚀 Quick Demo Access (Guest Learner)
            </Button>
          </div>

          <div className="mt-6 text-center text-xs text-slate-500">
            <span>Want to test your English speaking level first? </span>
            <Link href="/placement" className="font-bold text-[var(--lx-primary)] hover:underline">
              Take Free Speaking Placement
            </Link>
          </div>
        </div>
        <div className="mt-6 flex justify-center">
          <LegalFooter variant="inline" className="justify-center" />
        </div>
      </div>
    </main>
  );
}

export default function CoachLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--lx-surface)] flex items-center justify-center p-8 text-sm text-slate-600">
          Loading Coach sign in…
        </div>
      }
    >
      <CoachLoginForm />
    </Suspense>
  );
}
