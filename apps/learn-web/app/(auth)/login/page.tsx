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
import { useLocale, useTranslation } from "@lurexa/i18n";
import { AuthService, OrganizationService } from "@lurexa/backend";
import { LurexaLearnLogo } from "../../components/LurexaLearnLogo";

function readSafeContinueTo(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const resolvePostLoginRoute = async (user: NonNullable<ReturnType<typeof AuthService.getCurrentUser>>): Promise<string> => {
    const continueTo = readSafeContinueTo(
      searchParams.get("continue") ?? searchParams.get("returnUrl") ?? searchParams.get("next")
    );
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
      const continueTo = readSafeContinueTo(
        searchParams.get("continue") ?? searchParams.get("returnUrl") ?? searchParams.get("next")
      );

      if (isNewUser) {
        router.replace(continueTo || "/onboarding");
        return;
      }

      const target = await resolvePostLoginRoute(user);
      router.replace(target);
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
      setError(
        error instanceof Error
          ? error.message
          : isEs
            ? "Correo o contraseña inválidos."
            : isFr
              ? "Adresse e-mail ou mot de passe invalide."
              : "Invalid email or password.",
      );
    } finally {
      setLoading(false);
    }
  };

  const activeContinueTo = readSafeContinueTo(
    searchParams.get("continue") ?? searchParams.get("returnUrl") ?? searchParams.get("next")
  );
  const signupHref = activeContinueTo
    ? `/signup?continue=${encodeURIComponent(activeContinueTo)}`
    : "/signup";
  const educatorSignupHref = activeContinueTo
    ? `/signup?role=educator&continue=${encodeURIComponent(activeContinueTo)}`
    : "/signup?role=educator";

  return (
    <main id="main-content" tabIndex={-1} className="relative grid min-h-screen lg:grid-cols-2 bg-[var(--lx-canvas)]">
      {/* Top Utility Controls */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs sm:right-6 sm:top-6">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
      </div>

      {/* Left Brand Panel — hidden on mobile */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--lx-border)] bg-[var(--lx-surface-tint)] p-12 text-[var(--lx-ink)] lg:flex">
        <div className="relative z-10">
          <LurexaLearnLogo />
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3.5 py-1 text-xs font-bold text-[var(--lx-primary-text)] shadow-2xs">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--lx-accent)]" />
            {isEs
              ? "Un Aprendiz. Un Modelo Evolutivo."
              : isFr
                ? "Un apprenant. Un modèle évolutif."
                : "One Learner. One Evolving Model."}
          </div>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-[var(--lx-ink)] sm:text-4xl">
            {isEs
              ? "Retoma tu aprendizaje justo donde lo dejaste."
              : isFr
                ? "Reprenez votre apprentissage exactement là où vous l'avez laissé."
                : "Pick up your learning right where you left off."}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--lx-muted)]">
            {isEs
              ? "Cada práctica, conversación y evaluación fortalece tu ruta personal en todo el ecosistema Lurexa."
              : isFr
                ? "Chaque exercice, session orale et évaluation renforce votre parcours personnel dans tout l'écosystème Lurexa."
                : "Every practice turn, conversational session, and assessment strengthens your personal path across the Lurexa ecosystem."}
          </p>

          <div className="flex items-center gap-4 border-t border-[var(--lx-surface-tint-border)] pt-4 text-xs text-[var(--lx-muted)]">
            <div>
              <p className="font-bold text-[var(--lx-ink)]">
                {isEs ? "Alineado al MCER" : isFr ? "Aligné CECRL" : "CEFR Aligned"}
              </p>
              <p>{isEs ? "Niveles A1 a C2" : isFr ? "Niveaux A1 à C2" : "Levels A1 through C2"}</p>
            </div>
            <div className="h-8 w-px bg-[var(--lx-surface-tint-border)]" />
            <div>
              <p className="font-bold text-[var(--lx-ink)]">
                {isEs ? "Retroalimentación inmediata" : isFr ? "Retour instantané" : "Instant Feedback"}
              </p>
              <p>{isEs ? "Claridad oral y fonética" : isFr ? "Clarté orale et phonétique" : "Speech & phonetic clarity"}</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[var(--lx-muted)]">
          © {new Date().getFullYear()} Lurexa Learning Technologies
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col items-center justify-center px-6 pb-8 pt-20 sm:px-12 sm:pb-12 sm:pt-20 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden flex justify-center mb-6">
            <LurexaLearnLogo />
          </div>

          <Card
            title={isEs ? "Bienvenido de nuevo" : isFr ? "Bon retour" : "Welcome back"}
            subtitle={
              isEs
                ? "Inicia sesión para continuar tu ruta de aprendizaje personalizada."
                : isFr
                  ? "Connectez-vous pour poursuivre votre parcours d'apprentissage personnalisé."
                  : "Sign in to continue your personalized learning journey."
            }
            className="border-[var(--lx-border)] p-8 shadow-[var(--lx-card-shadow)]"
          >
            <div className="space-y-3 pt-1">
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

            <form onSubmit={handleLogin} className="space-y-4 pt-3">
              <Input
                id="email"
                label={isEs ? "Correo electrónico" : isFr ? "Adresse e-mail" : "Email Address"}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isEs ? "tu@colegio.edu" : isFr ? "vous@ecole.edu" : "you@school.edu"}
                required
              />

              <Input
                id="password"
                label={isEs ? "Contraseña" : isFr ? "Mot de passe" : "Password"}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />

              {error && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                {isEs ? "Iniciar sesión" : isFr ? "Se connecter" : "Sign In"}
              </Button>

              <div className="space-y-2 text-center text-xs text-[var(--lx-muted)] pt-3 border-t border-[var(--lx-border)]">
                <p>
                  {isEs ? "¿No tienes cuenta? " : isFr ? "Pas encore de compte ? " : "Don't have an account? "}
                  <Link href={signupHref} className="font-bold text-[var(--lx-primary)] hover:underline">
                    {isEs
                      ? "Crear cuenta de estudiante"
                      : isFr
                        ? "Créer un compte apprenant"
                        : "Create student account"}
                  </Link>
                </p>
                <p>
                  {isEs ? "¿Docente? " : isFr ? "Enseignant ? " : "Educator? "}
                  <Link href={educatorSignupHref} className="font-bold text-[var(--lx-secondary)] hover:underline">
                    {isEs
                      ? "Registro al portal docente"
                      : isFr
                        ? "Inscription au portail éducateur"
                        : "Educator portal registration"}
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
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--lx-canvas)] p-8 text-sm text-[var(--lx-muted)]">Loading sign in…</div>}>
      <LoginForm />
    </Suspense>
  );
}
