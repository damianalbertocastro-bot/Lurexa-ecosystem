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
import { useLocale, useTranslation } from "@lurexa/i18n";

function readSafeContinueTo(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function CoachLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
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
        setError(
          cause instanceof Error
            ? cause.message
            : isEs
              ? "Error al iniciar sesión con Google."
              : isFr
                ? "Échec de la connexion avec Google."
                : "Google sign-in failed.",
        );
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
        isEs
          ? "Confirma tu elegibilidad de edad (18+, o 13–17 con permiso parental o escolar) y acepta nuestros Términos, Privacidad y Política de Reembolsos."
          : isFr
            ? "Veuillez confirmer votre âge (18+, ou 13–17 avec accord parental ou scolaire) et accepter nos Conditions, Confidentialité et Politique de remboursement."
            : "Please confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms, Privacy, and Refund Policies.",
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
        setError(
          isEs
            ? "Este correo ya pertenece a una cuenta Lurexa. Inicia sesión con esa misma cuenta."
            : isFr
              ? "Cet e-mail appartient déjà à un compte Lurexa. Connectez-vous avec ce même compte."
              : "This email already belongs to a Lurexa account. Sign in with your same Lurexa account instead.",
        );
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : mode === "login"
              ? isEs
                ? "No se pudo iniciar sesión con tu cuenta Lurexa. Verifica tus credenciales."
                : isFr
                  ? "Impossible de vous connecter avec votre compte Lurexa. Vérifiez vos identifiants."
                  : "Unable to sign in with your same Lurexa account. Please verify your credentials."
              : isEs
                ? "No se pudo crear tu cuenta. Inténtalo de nuevo."
                : isFr
                  ? "Impossible de créer votre compte. Veuillez réessayer."
                  : "Unable to create your account. Please try again.",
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
      setError(
        err instanceof Error
          ? err.message
          : isEs
            ? "No se pudo iniciar el acceso de demostración."
            : isFr
              ? "Impossible d'ouvrir l'accès démo."
              : "Unable to initialize demo guest access.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="relative min-h-screen bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-surface)] to-[var(--lx-surface)] flex flex-col justify-center pt-5 pb-12 sm:py-12 px-4 sm:px-6 lg:px-8">
      {/* Top Utility Controls */}
      <div className="mb-6 self-end sm:mb-0 sm:fixed sm:right-6 sm:top-6 z-20 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block transition-transform hover:scale-105">
          <ProductMark product="coach" size="lg" />
        </Link>
        <p className="mt-4 text-[11px] font-black uppercase tracking-[0.2em] text-[var(--lx-primary)]">
          {isEs ? "Una Identidad Lurexa" : isFr ? "Une identité Lurexa" : "One Lurexa Identity"}
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
          {mode === "login"
            ? isEs
              ? "Continúa tu camino oral"
              : isFr
                ? "Poursuivez votre progression orale"
                : "Continue your speaking journey"
            : isEs
              ? "Crea tu cuenta Lurexa"
              : isFr
                ? "Créez votre compte Lurexa"
                : "Create your Lurexa account"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[var(--lx-muted)] max-w-sm mx-auto">
          {mode === "login"
            ? isEs
              ? "Inicia sesión con la misma cuenta Lurexa que usas en Learn y Teach. No necesitas otra cuenta."
              : isFr
                ? "Connectez-vous avec votre compte Lurexa existant (Learn et Teach). Aucun second compte requis."
                : "Sign in with your existing same Lurexa account across Learn and Teach. No second account is required."
            : isEs
              ? "Una sola cuenta conecta tu práctica en Coach, Learn y Teach."
              : isFr
                ? "Un seul compte relie votre pratique entre Coach, Learn et Teach."
                : "One account connects your practice across Coach, Learn, and Teach."}
        </p>

        {placementPending && (
          <div className="mt-4 rounded-2xl border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-3.5 text-xs font-semibold text-[var(--lx-ink)] text-left shadow-xs">
            <span className="font-bold text-[var(--lx-primary-text)] block mb-0.5">
              {isEs
                ? "Diagnóstico oral completado"
                : isFr
                  ? "Diagnostic oral terminé"
                  : "Spoken Placement Completed"}
            </span>
            {isEs
              ? "Inicia sesión o crea tu cuenta Lurexa para ver, guardar y sincronizar tus resultados oficiales."
              : isFr
                ? "Connectez-vous ou créez votre compte Lurexa pour enregistrer et synchroniser vos résultats officiels."
                : "Sign in or create your Lurexa account to view, save, and sync your official oral diagnostic results."}
          </div>
        )}

        {guestUpgrade && (
          <div className="mt-4 rounded-2xl border border-[var(--lx-warning-text)]/25 bg-[var(--lx-warning-surface)] p-3.5 text-xs font-semibold text-[var(--lx-ink)] text-left shadow-xs">
            <span className="font-bold text-[var(--lx-warning-text)] block mb-0.5">
              {isEs
                ? "Lección de demostración completada"
                : isFr
                  ? "Leçon de démonstration terminée"
                  : "Free Demo Lesson Completed"}
            </span>
            {isEs
              ? "Crea tu cuenta completa de Lurexa para desbloquear packs continuos, minutos de voz y planes disponibles."
              : isFr
                ? "Créez votre compte complet Lurexa pour accéder aux packs continus, minutes de voix et abonnements."
                : "Create your full Lurexa account to unlock continuous practice packs, voice minutes, and available subscription plans."}
          </div>
        )}
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 sm:p-9 shadow-[var(--lx-card-shadow)]">
          <div className="mb-5 space-y-3">
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              isLoading={googleLoading}
              disabled={loading || googleLoading}
            />
            <PolicyConsentCheckbox mode="oauth_notice" className="text-center" />
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-[var(--lx-border)]" aria-hidden="true" />
              <span className="shrink-0 text-center text-[11px] font-bold text-[var(--lx-muted)]">
                {t("actions.orContinueWithEmail", "or continue with email")}
              </span>
              <div className="h-px flex-1 bg-[var(--lx-border)]" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--lx-destructive-text)]/25 bg-[var(--lx-destructive-surface)] p-3.5 text-xs font-semibold text-[var(--lx-destructive-text)]"
              >
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--lx-ink)] mb-1.5">
                {isEs ? "Correo electrónico" : isFr ? "Adresse e-mail" : "Email address"}
              </label>
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isEs ? "tu@ejemplo.com" : isFr ? "vous@exemple.com" : "you@example.com"}
                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] outline-none transition focus:border-[var(--lx-primary)] focus:bg-[var(--lx-surface)] focus:ring-4 focus:ring-[var(--lx-primary)]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--lx-ink)] mb-1.5">
                {isEs ? "Contraseña" : isFr ? "Mot de passe" : "Password"}
              </label>
              <Input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--lx-ink)] placeholder:text-[var(--lx-muted)] outline-none transition focus:border-[var(--lx-primary)] focus:bg-[var(--lx-surface)] focus:ring-4 focus:ring-[var(--lx-primary)]/15"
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
              className="w-full rounded-xl bg-[var(--lx-primary)] py-3 text-xs font-bold uppercase tracking-wider text-white shadow-md transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
            >
              {loading
                ? isEs
                  ? "Procesando…"
                  : isFr
                    ? "Traitement…"
                    : "Working…"
                : mode === "login"
                  ? isEs
                    ? "Entrar a Coach"
                    : isFr
                      ? "Se connecter à Coach"
                      : "Sign In to Coach"
                  : isEs
                    ? "Crear cuenta Lurexa"
                    : isFr
                      ? "Créer un compte Lurexa"
                      : "Create Lurexa Account"}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Button
              type="button"
              variant="unstyled"
              onClick={() => {
                setError(null);
                setMode(mode === "login" ? "register" : "login");
              }}
              className="text-xs font-bold text-[var(--lx-primary-text)] hover:underline"
            >
              {mode === "login"
                ? isEs
                  ? "¿Nuevo en Lurexa? Crea una cuenta"
                  : isFr
                    ? "Nouveau sur Lurexa ? Créer un compte"
                    : "New to Lurexa? Create an account"
                : isEs
                  ? "¿Ya tienes cuenta en Learn, Teach o Coach? Inicia sesión"
                  : isFr
                    ? "Déjà un compte Learn, Teach ou Coach ? Se connecter"
                    : "Already have a Learn, Teach, or Coach account? Sign in"}
            </Button>
          </div>

          <div className="mt-6 border-t border-[var(--lx-border)] pt-6">
            <Button
              type="button"
              onClick={handleDemoAccess}
              disabled={loading}
              className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] py-2.5 text-xs font-bold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)] active:scale-[0.98]"
            >
              {isEs
                ? "Acceso rápido de prueba (Invitado)"
                : isFr
                  ? "Accès démo rapide (Invité)"
                  : "Quick Demo Access (Guest Learner)"}
            </Button>
          </div>

          <div className="mt-6 text-center text-xs text-[var(--lx-muted)]">
            <span>
              {isEs
                ? "¿Quieres probar tu nivel oral primero? "
                : isFr
                  ? "Envie de tester votre niveau oral d'abord ? "
                  : "Want to test your English speaking level first? "}
            </span>
            <Link href="/placement" className="font-bold text-[var(--lx-primary)] hover:underline">
              {isEs
                ? "Tomar diagnóstico oral gratis"
                : isFr
                  ? "Passer le placement oral gratuit"
                  : "Take Free Speaking Placement"}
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
