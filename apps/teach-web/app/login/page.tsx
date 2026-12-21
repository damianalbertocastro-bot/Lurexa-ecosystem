"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { GoogleSignInButton } from "@lurexa/ui/GoogleSignInButton";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PolicyConsentCheckbox } from "@lurexa/ui/PolicyConsentCheckbox";
import { useLocale, useTranslation } from "@lurexa/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [mode, setMode] = useState<"login" | "register">("login");
  const [accountType, setAccountType] = useState<"independent" | "institutional">("independent");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [teachingFocus, setTeachingFocus] = useState("secondary-english");
  const [cefrGoal, setCefrGoal] = useState("C1");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState("");

  const persistEducatorOnboardingProfile = async () => {
    try {
      const currentUser = AuthService.getCurrentUser();
      const token = currentUser ? await currentUser.getIdToken() : null;
      if (!token) return;
      await fetch("/api/teach/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(fullName.trim() ? { displayName: fullName.trim() } : {}),
          targetCefrLevel: cefrGoal,
          teachingFocus,
          accountType,
        }),
      });
    } catch {
      // Non-blocking profile seed
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleBusy(true);
    setError("");
    try {
      const { isNewUser } = await AuthService.loginWithGoogle();
      if (mode === "register" || isNewUser) {
        await persistEducatorOnboardingProfile();
      }
      if (mode === "register" || (isNewUser && accountType === "independent")) {
        router.replace("/assessment/diagnostic?onboarding=1");
      } else {
        router.replace("/dashboard");
      }
    } catch (err: unknown) {
      if (!AuthService.isPopupDismissedError(err)) {
        setError(
          err instanceof Error
            ? err.message
            : isEs
              ? "No se pudo completar el inicio con Google."
              : isFr
                ? "Impossible de finaliser la connexion Google."
                : "We could not complete Google sign-in.",
        );
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mode === "register" && !policyAccepted) {
      setError(
        isEs
          ? "Confirma tu elegibilidad de edad (18+) y acepta nuestros Términos de Servicio, Política de Privacidad y Política de Reembolsos."
          : isFr
            ? "Veuillez confirmer votre âge (18+) et accepter nos Conditions d'utilisation, Politique de confidentialité et Politique de remboursement."
            : "Please confirm age eligibility (18+) and accept our Terms of Service, Privacy Policy, and Refund Policy.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await AuthService.login(email, password);
        router.replace("/dashboard");
      } else {
        await AuthService.register(email, password);
        await persistEducatorOnboardingProfile();
        if (accountType === "independent") {
          router.replace("/assessment/diagnostic?onboarding=1");
        } else {
          router.replace("/dashboard");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEs
            ? "No pudimos completar esa solicitud."
            : isFr
              ? "Impossible de traiter cette demande."
              : "We could not complete that request.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="relative grid min-h-screen place-items-center bg-[var(--lx-canvas)] px-5 py-10">
      {/* Top Utility Controls */}
      <div className="fixed right-6 top-6 z-20 flex items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md p-1 shadow-2xs">
        <LanguageSelector variant="segmented" compact />
        <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
        <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-canvas)]" />
      </div>

      <section className="w-full max-w-lg rounded-[30px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7 shadow-[0_24px_70px_rgba(31,50,120,.12)] sm:p-9">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 cursor-pointer transition-all duration-200 hover:opacity-85 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--lx-primary)] rounded-xl p-1.5"
          aria-label="Return to Lurexa Teach home"
        >
          <ProductMark product="teach" className="transition-transform group-hover:scale-[1.02]" />
        </Link>
        <p className="mt-8 text-[10px] font-black tracking-[.18em] text-[var(--lx-primary)]">
          {isEs
            ? "ESPACIO DE DESARROLLO PROFESIONAL"
            : isFr
              ? "ESPACE DE DÉVELOPPEMENT PROFESSIONNEL"
              : "PROFESSIONAL GROWTH SPACE"}
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-[-.05em] text-[var(--lx-ink)]">
          {mode === "login"
            ? isEs
              ? "Continúa con tu cuenta Lurexa."
              : isFr
                ? "Continuez avec votre compte Lurexa."
                : "Continue with your Lurexa account."
            : isEs
              ? "Inicia tu trayectoria docente en Lurexa."
              : isFr
                ? "Commencez votre parcours éducateur Lurexa."
                : "Start your Lurexa educator journey."}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
          {mode === "login"
            ? isEs
              ? "¿Ya enseñas en Lurexa Learn? Usa la misma cuenta: no necesitas registrarte de nuevo. Tu formación queda conectada a tu identidad Lurexa."
              : isFr
                ? "Vous enseignez déjà sur Lurexa Learn ? Utilisez le même compte : aucune seconde inscription requise."
                : "Already teach in Lurexa Learn? Use the same account—no second Teach registration is required. Your professional learning stays connected to your Lurexa identity."
            : isEs
              ? "Crea tu perfil docente profesional para acceder a formación personalizada, diagnósticos y credenciales verificadas."
              : isFr
                ? "Créez votre profil enseignant pour accéder aux parcours personnalisés, diagnostics et certificats vérifiés."
                : "Create your professional educator profile to unlock personalized pedagogical development, diagnostic benchmarks, and verified credentials."}
        </p>

        <div className="mt-7 mb-5 space-y-3">
          <GoogleSignInButton
            onClick={handleGoogleLogin}
            isLoading={googleBusy}
            disabled={busy || googleBusy}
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

        <form className="mt-5 space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <>
              {/* Account Pathway Selection */}
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)] mb-2.5">
                  {isEs ? "Tipo de perfil docente" : isFr ? "Type de profil enseignant" : "Educator Profile Type"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType("independent")}
                    className={`rounded-xl border p-3 text-left transition ${
                      accountType === "independent"
                        ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-xs"
                        : "border-[var(--lx-border)] bg-[var(--lx-canvas)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <span className="block text-xs font-black text-[var(--lx-ink)]">
                      {isEs ? "🌟 Docente independiente" : isFr ? "🌟 Éducateur indépendant" : "🌟 Independent Educator"}
                    </span>
                    <span className="mt-1 block text-[11px] text-[var(--lx-muted)]">
                      {isEs
                        ? "Diagnóstico de nivel y asignación de cursos según perfil."
                        : isFr
                          ? "Test diagnostique et attribution de parcours selon le niveau."
                          : "Diagnostic placement test & level-based course assignment."}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccountType("institutional")}
                    className={`rounded-xl border p-3 text-left transition ${
                      accountType === "institutional"
                        ? "border-[var(--lx-primary)] bg-[var(--lx-surface)] shadow-xs"
                        : "border-[var(--lx-border)] bg-[var(--lx-canvas)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <span className="block text-xs font-black text-[var(--lx-ink)]">
                      {isEs ? "🏫 Escuela / Campus" : isFr ? "🏫 École / Campus" : "🏫 School / Campus"}
                    </span>
                    <span className="mt-1 block text-[11px] text-[var(--lx-muted)]">
                      {isEs
                        ? "Afiliado a una escuela o campus universitario asociado."
                        : isFr
                          ? "Affilié à une école ou un campus universitaire partenaire."
                          : "Affiliated with a partner school or university campus."}
                    </span>
                  </button>
                </div>
              </div>

              <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
                {isEs ? "Nombre completo" : isFr ? "Nom complet" : "Full Name"}
                <Input
                  type="text"
                  required
                  placeholder={isEs ? "ej. Prof. María Santos" : isFr ? "ex. Prof. Marie Martin" : "e.g. Professor Maria Santos"}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-sm font-semibold text-[var(--lx-ink)] outline-none focus:border-[var(--lx-secondary)] focus:ring-4 focus:ring-[var(--lx-secondary)]/10"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
                  {isEs ? "Enfoque docente" : isFr ? "Domaine d'enseignement" : "Teaching Focus"}
                  <select
                    value={teachingFocus}
                    onChange={(e) => setTeachingFocus(e.target.value)}
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-sm font-semibold text-[var(--lx-ink)] outline-none focus:border-[var(--lx-secondary)]"
                  >
                    <option value="primary-esl">{isEs ? "Primaria / ESL inicial" : isFr ? "Primaire / ESL" : "Primary / Elementary ESL"}</option>
                    <option value="secondary-english">{isEs ? "Secundaria / Inglés escolar" : isFr ? "Secondaire / Lycée" : "Secondary English / High School"}</option>
                    <option value="higher-ed">{isEs ? "Educación superior / Universidad" : isFr ? "Supérieur / Université" : "Higher Education / University"}</option>
                    <option value="bilingual-immersion">{isEs ? "Bilingüe / Inmersión dual" : isFr ? "Bilingue / Immersion" : "Bilingual / Dual Immersion"}</option>
                    <option value="adult-business">{isEs ? "Adultos / Inglés ejecutivo" : isFr ? "Adultes / Anglais pro" : "Adult / Business English"}</option>
                  </select>
                </label>

                <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
                  {isEs ? "Meta MCER" : isFr ? "Objectif CECRL" : "Target CEFR Goal"}
                  <select
                    value={cefrGoal}
                    onChange={(e) => setCefrGoal(e.target.value)}
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-sm font-semibold text-[var(--lx-ink)] outline-none focus:border-[var(--lx-secondary)]"
                  >
                    <option value="B2">B2 ({isEs ? "Intermedio alto" : isFr ? "Intermédiaire avancé" : "Vantage / Upper Intermediate"})</option>
                    <option value="C1">C1 ({isEs ? "Competencia operativa eficaz" : isFr ? "Autonome / Efficace" : "Effective Operational Proficiency"})</option>
                    <option value="C2">C2 ({isEs ? "Dominio / Inteligibilidad plena" : isFr ? "Maîtrise complète" : "Mastery / Native Intelligibility"})</option>
                  </select>
                </label>
              </div>
            </>
          )}

          <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
            {isEs ? "Correo electrónico" : isFr ? "E-mail" : "Email"}
            <Input
              type="email"
              required
              placeholder={isEs ? "tu@institucion.edu" : isFr ? "vous@etablissement.edu" : "you@institution.edu"}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-sm font-semibold text-[var(--lx-ink)] outline-none focus:border-[var(--lx-secondary)] focus:ring-4 focus:ring-[var(--lx-secondary)]/10"
            />
          </label>

          <label className="block text-xs font-extrabold text-[var(--lx-muted)]">
            {isEs ? "Contraseña" : isFr ? "Mot de passe" : "Password"}
            <Input
              type="password"
              required
              minLength={6}
              placeholder="••••••••"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 text-sm font-semibold text-[var(--lx-ink)] outline-none focus:border-[var(--lx-secondary)] focus:ring-4 focus:ring-[var(--lx-secondary)]/10"
            />
          </label>

          {mode === "register" && (
            <PolicyConsentCheckbox
              id="teach-signup-policy-consent"
              mode="signup"
              checked={policyAccepted}
              onChange={setPolicyAccepted}
              required
            />
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-bold text-slate-900 shadow-xs dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-sm font-extrabold text-white shadow-md transition hover:brightness-105 disabled:opacity-60"
          >
            {busy
              ? isEs
                ? "Procesando…"
                : isFr
                  ? "Traitement…"
                  : "Working…"
              : mode === "login"
                ? isEs
                  ? "Entrar a Lurexa Teach"
                  : isFr
                    ? "Accéder à Lurexa Teach"
                    : "Enter Lurexa Teach"
                : accountType === "independent"
                  ? isEs
                    ? "Crear perfil e iniciar diagnóstico →"
                    : isFr
                      ? "Créer mon profil et démarrer le diagnostic →"
                      : "Create Profile & Start Diagnostic Placement →"
                  : isEs
                    ? "Crear perfil docente"
                    : isFr
                      ? "Créer le profil enseignant"
                      : "Create Educator Profile"}
          </Button>
        </form>

        <Button
          type="button"
          variant="unstyled"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
          className="mt-5 min-h-11 w-full text-sm font-extrabold text-[var(--lx-secondary)] hover:underline"
        >
          {mode === "login"
            ? isEs
              ? "¿Nuevo en Lurexa? Crea una cuenta docente"
              : isFr
                ? "Nouveau sur Lurexa ? Créer un compte enseignant"
                : "New to all of Lurexa? Create an educator account"
            : isEs
              ? "¿Ya usas algún producto Lurexa? Inicia sesión"
              : isFr
                ? "Déjà utilisateur Lurexa ? Se connecter"
                : "Already use any Lurexa product? Sign in"}
        </Button>

        <div className="mt-5 flex justify-center border-t border-[var(--lx-border)] pt-4">
          <LegalFooter variant="inline" className="justify-center" />
        </div>
      </section>
    </main>
  );
}
