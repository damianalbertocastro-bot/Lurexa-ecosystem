"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { Button } from "@lurexa/ui/button";
import { Card } from "@lurexa/ui/card";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { Input } from "@lurexa/ui/Input";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { GoogleSignInButton } from "@lurexa/ui/GoogleSignInButton";
import { useTranslation } from "@lurexa/i18n";

export default function AdminLoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolveRedirectForUser(user: Awaited<ReturnType<typeof AuthService.login>>): Promise<string> {
    const token = await user.getIdToken();
    const res = await fetch("/api/admin/session", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const session = (await res.json().catch(() => ({}))) as {
      scope?: "super_admin" | "institution_admin" | "denied";
      canAccessPlatformOps?: boolean;
      canAccessApprovals?: boolean;
      error?: string;
    };

    if (!res.ok || !session.canAccessApprovals) {
      await AuthService.logout();
      throw new Error(
        session.error ||
          "This account does not have Lurexa Super Admin or Institution Admin approval privileges.",
      );
    }

    if (session.scope === "super_admin" && session.canAccessPlatformOps) {
      return "/dashboard";
    }
    return "/approvals";
  }

  async function handleGoogleSignIn(): Promise<void> {
    setGoogleLoading(true);
    setError(null);

    try {
      const { user } = await AuthService.loginWithGoogle();
      const destination = await resolveRedirectForUser(user);
      router.replace(destination);
    } catch (caught: unknown) {
      if (!AuthService.isPopupDismissedError(caught)) {
        setError(caught instanceof Error ? caught.message : "Unable to complete Google sign-in.");
      }
    } finally {
      setGoogleLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const user = await AuthService.login(email.trim(), password);
      const destination = await resolveRedirectForUser(user);
      router.replace(destination);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to complete sign-in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="relative grid min-h-screen place-items-center bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-canvas)] to-[var(--lx-surface)] px-5 py-10 text-[var(--lx-ink)]">
      {/* Top Utility Controls */}
      <div className="fixed right-6 top-6 z-20 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
      </div>

      <div className="w-full max-w-md">
        <div className="mb-7 flex flex-col items-center justify-center gap-2">
          <ProductMark product="admin" />
          <span className="rounded-full bg-[var(--lx-info-surface)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--lx-info-text)]">
            Platform &amp; Institution Administration
          </span>
        </div>

        <Card
          title="Sign in to Lurexa Admin"
          subtitle="Super Admins have full platform access. Verified Institution Admins sign in strictly to review their organization's Teach and Course approvals."
          titleClassName="text-[var(--lx-ink)]"
        >
          <div className="mb-4 space-y-3">
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              isLoading={googleLoading}
              disabled={loading || googleLoading}
            />
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-[var(--lx-border)]" aria-hidden="true" />
              <span className="shrink-0 text-center text-[11px] font-bold text-[var(--lx-muted)]">
                {t("actions.orContinueWithEmail", "or continue with email")}
              </span>
              <div className="h-px flex-1 bg-[var(--lx-border)]" aria-hidden="true" />
            </div>
          </div>

          <form className="space-y-4 pt-2" onSubmit={(event) => void submit(event)}>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--color-brand-navy)] dark:text-white">
                Administrator Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="admin@lurexa.org"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-white px-3.5 text-sm text-[var(--color-brand-navy)] outline-none transition focus:border-[var(--lx-primary)] focus:ring-4 focus:ring-[var(--lx-primary)]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--color-brand-navy)] dark:text-white">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-[var(--lx-border)] bg-white px-3.5 text-sm text-[var(--color-brand-navy)] outline-none transition focus:border-[var(--lx-primary)] focus:ring-4 focus:ring-[var(--lx-primary)]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-bold text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800">
                {error}
              </p>
            ) : null}

            <Button className="w-full font-bold" type="submit" disabled={loading}>
              {loading ? "Signing in…" : "Sign in to Admin Portal"}
            </Button>
          </form>

          <p className="mt-5 text-[11px] leading-4 text-[var(--lx-muted)]">
            Super Admin privileges are provisioned exclusively via authenticated CLI (<code>pnpm admin:grant-superadmin</code>). Verified Institution Admins receive scoped access to their organization&apos;s approval queues only.
          </p>
        </Card>
      </div>
    </main>
  );
}
