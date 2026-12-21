"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@lurexa/ui/Button";
import { Input } from "@lurexa/ui/Input";
import { Card } from "@lurexa/ui/Card";
import { GoogleSignInButton } from "@lurexa/ui/GoogleSignInButton";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";
import { useTranslation } from "@lurexa/i18n";
import { AuthService, OrganizationService } from "@lurexa/backend";
import { LurexaLearnLogo } from "../../components/LurexaLearnLogo";

function readSafeContinueTo(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const resolvePostLoginRoute = async (user: NonNullable<ReturnType<typeof AuthService.getCurrentUser>>): Promise<string> => {
    const continueTo = readSafeContinueTo(searchParams.get("continue") ?? searchParams.get("next"));
    if (continueTo) return continueTo;

    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/auth/session-context", {
        headers: { authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      if (response.ok) {
        const ctx = (await response.json()) as { primaryLearnRoute?: string };
        if (ctx.primaryLearnRoute === "/teacher/dashboard" || ctx.primaryLearnRoute === "/dashboard") {
          return ctx.primaryLearnRoute;
        }
      }
    } catch {
      // Fallback to claims + memberships below
    }

    const claims = await AuthService.getUserClaims(user);
    const memberships = await OrganizationService.getMembershipsForUser(user.uid);
    const isTeacher = memberships.some((membership) =>
      ["owner", "admin", "teacher"].includes(membership.role),
    );
    if (claims.role === "teacher" || claims.role === "admin" || claims.role === "super_admin" || isTeacher) {
      return "/teacher/dashboard";
    }
    return "/dashboard";
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError("");

    try {
      const { user, isNewUser } = await AuthService.loginWithGoogle();
      const continueTo = readSafeContinueTo(searchParams.get("continue") ?? searchParams.get("next"));

      if (isNewUser) {
        router.replace(continueTo || "/onboarding");
        return;
      }

      const target = await resolvePostLoginRoute(user);
      router.replace(target);
    } catch (cause: unknown) {
      if (!AuthService.isPopupDismissedError(cause)) {
        setError(cause instanceof Error ? cause.message : "Google sign-in failed.");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 1. Authenticate credentials
      const user = await AuthService.login(email, password);

      // 2. Resolve canonical Core post-login route
      const target = await resolvePostLoginRoute(user);
      router.replace(target);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2 bg-[var(--lx-canvas)]">
      {/* Top Utility Controls */}
      <div className="fixed right-6 top-6 z-30 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
      </div>

      {/* Left Brand Panel — hidden on mobile */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:flex">
        {/* Ambient Glows */}
        <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-20 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-10 right-10 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl" />

        <div className="relative z-10">
          <LurexaLearnLogo inverse />
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3.5 py-1 text-xs font-bold text-sky-300 backdrop-blur-md">
            <span>✨</span> One Learner. One Evolving Model.
          </div>
          <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            Pick up your learning right where you left off.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Every practice turn, conversational session, and assessment strengthens your personal path across the Lurexa ecosystem.
          </p>

          <div className="flex items-center gap-4 pt-4 border-t border-white/10 text-xs text-[var(--lx-muted)]">
            <div>
              <p className="font-bold text-white">CEFR Aligned</p>
              <p>Levels A1 through C2</p>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div>
              <p className="font-bold text-white">Instant Feedback</p>
              <p>Speech & phonetic clarity</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[var(--lx-muted)]">
          © {new Date().getFullYear()} Lurexa Learning Technologies
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden flex justify-center mb-6">
            <LurexaLearnLogo />
          </div>

          <Card
            title="Welcome back"
            subtitle="Sign in to continue your personalized learning journey."
            className="border-[var(--lx-border)] p-8 shadow-[var(--lx-card-shadow)]"
          >
            <div className="space-y-3 pt-1">
              <GoogleSignInButton
                onClick={handleGoogleLogin}
                isLoading={googleLoading}
                disabled={loading || googleLoading}
              />
              <PolicyConsentCheckbox mode="oauth_notice" className="text-center" />
              <div className="relative flex items-center justify-center pt-1">
                <div className="w-full border-t border-[var(--lx-border)]" />
                <span className="relative bg-[var(--lx-surface)] px-3 text-[11px] font-bold text-[var(--lx-muted)]">
                  {t("actions.orContinueWithEmail", "or continue with email")}
                </span>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4 pt-3">
              <Input
                id="email"
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@school.edu"
                required
              />

              <Input
                id="password"
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />

              {error && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                Sign In
              </Button>

              <div className="space-y-2 text-center text-xs text-[var(--lx-muted)] pt-3 border-t border-[var(--lx-border)]">
                <p>
                  Don&apos;t have an account?{" "}
                  <Link href="/signup" className="font-bold text-[var(--lx-primary)] hover:underline">
                    Create student account
                  </Link>
                </p>
                <p>
                  Educator?{" "}
                  <Link href="/signup?role=educator" className="font-bold text-[var(--lx-secondary)] hover:underline">
                    Educator portal registration
                  </Link>
                </p>
              </div>
            </form>
          </Card>

          <div className="flex justify-center pt-2">
            <LegalFooter variant="inline" className="justify-center" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--lx-canvas)] p-8 text-sm text-[var(--lx-muted)]">Loading sign in…</div>}>
      <LoginForm />
    </Suspense>
  );
}
