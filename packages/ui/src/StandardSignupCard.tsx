"use client";

import React, { useEffect, useState } from "react";
import { Button } from "./button";
import { Input } from "./Input";
import { Card } from "./card";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { PolicyConsentCheckbox } from "./PolicyConsentCheckbox";
import { useLocale, useTranslation } from "@lurexa/i18n";

export interface StandardSignupPayload {
  mode: "student" | "teacher";
  firstName: string;
  lastName: string;
  phone?: string;
  email: string;
  password?: string;
  orgName?: string;
  studentPath?: "self-paced" | "class";
  inviteCode?: string;
  policyAccepted?: boolean;
}

export interface StandardSignupCardProps {
  title?: string;
  subtitle?: string;
  defaultMode?: "student" | "teacher";
  showModeToggle?: boolean;
  onRegister: (data: StandardSignupPayload) => Promise<void>;
  onGoogleSignIn?: (mode: "student" | "teacher") => Promise<void>;
  loginUrl?: string;
  className?: string;
}

export function StandardSignupCard({
  title,
  subtitle,
  defaultMode = "student",
  showModeToggle = true,
  onRegister,
  onGoogleSignIn,
  loginUrl = "/login",
  className = "",
}: StandardSignupCardProps) {
  const [mode, setMode] = useState<"teacher" | "student">(defaultMode);
  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [studentPath, setStudentPath] = useState<"self-paced" | "class">("self-paced");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { locale } = useLocale();
  const { t } = useTranslation();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [googleLoading, setGoogleLoading] = useState(false);

  const resolvedTitle =
    title ??
    (isEs
      ? "Inicia tu ruta en Lurexa."
      : isFr
        ? "Commencez votre parcours Lurexa."
        : "Start your Lurexa path.");
  const resolvedSubtitle =
    subtitle ??
    (isEs
      ? "Únete a una clase o crea tu espacio docente."
      : isFr
        ? "Rejoignez une classe ou créez votre espace enseignant."
        : "Join a class or create your educator space.");

  const handleGoogleClick = async () => {
    if (!onGoogleSignIn) return;
    setGoogleLoading(true);
    setError("");
    try {
      await onGoogleSignIn(mode);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : isEs
            ? "Error al iniciar sesión con Google."
            : isFr
              ? "Échec de la connexion avec Google."
              : "Google sign-in failed.",
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!policyAccepted) {
        throw new Error(
          isEs
            ? "Confirma tu elegibilidad de edad (18+, o 13–17 con autorización de padre/tutor o escuela) y acepta nuestros Términos, Privacidad y Política de Reembolsos."
            : isFr
              ? "Veuillez confirmer votre éligibilité d'âge (18+, ou 13–17 avec accord parental ou scolaire) et accepter nos Conditions, Confidentialité et Politique de remboursement."
              : "Please confirm age eligibility (18+, or 13–17 with parent/guardian or school consent) and accept our Terms, Privacy, and Refund Policies.",
        );
      }

      if (mode === "student" && studentPath === "class" && !inviteCode.trim()) {
        throw new Error(
          isEs
            ? "Se requiere el código de invitación para unirse a una clase."
            : isFr
              ? "Un code d'invitation est requis pour rejoindre une classe."
              : "Invitation code is required to join a class.",
        );
      }

      const resolvedOrgName =
        mode === "teacher"
          ? orgName.trim() || `${firstName.trim() || (isEs ? "Educador" : isFr ? "Éducateur" : "Educator")}'s Workspace`
          : undefined;

      await onRegister({
        mode,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
        email: email.trim(),
        password,
        orgName: resolvedOrgName,
        studentPath: mode === "student" ? studentPath : undefined,
        inviteCode: mode === "student" && studentPath === "class" ? inviteCode.trim() : undefined,
        policyAccepted: true,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : isEs
            ? "Ocurrió un error durante el registro."
            : isFr
              ? "Une erreur est survenue lors de l'inscription."
              : "An error occurred during sign up.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      title={resolvedTitle}
      subtitle={resolvedSubtitle}
      className={`w-full max-w-md border-[var(--lx-border)] p-7 sm:p-8 shadow-xl ${className}`}
    >
      {showModeToggle && (
        <div className="mb-6 flex rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "student"}
            className={`flex-1 rounded-lg py-2.5 text-xs transition-all duration-200 ${
              mode === "student"
                ? "bg-white font-black text-[var(--lx-primary)] shadow-sm dark:bg-slate-800 dark:text-white"
                : "font-semibold text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
            onClick={() => {
              setMode("student");
              setError("");
            }}
          >
            {isEs ? "Soy estudiante" : isFr ? "Je suis apprenant" : "I am a Student"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "teacher"}
            className={`flex-1 rounded-lg py-2.5 text-xs transition-all duration-200 ${
              mode === "teacher"
                ? "bg-white font-black text-[var(--lx-primary)] shadow-sm dark:bg-slate-800 dark:text-white"
                : "font-semibold text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
            }`}
            onClick={() => {
              setMode("teacher");
              setError("");
            }}
          >
            {isEs ? "Soy educador" : isFr ? "Je suis éducateur" : "I am an Educator"}
          </button>
        </div>
      )}

      {onGoogleSignIn && (
        <div className="mb-5 space-y-3">
          <GoogleSignInButton
            onClick={handleGoogleClick}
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
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="first-name"
            label={isEs ? "Nombre" : isFr ? "Prénom" : "First Name"}
            type="text"
            placeholder={isEs ? "ej. María" : isFr ? "ex. Marie" : "e.g. Maria"}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
            className="text-black dark:text-white"
          />
          <Input
            id="last-name"
            label={isEs ? "Apellido" : isFr ? "Nom" : "Last Name"}
            type="text"
            placeholder={isEs ? "ej. Santos" : isFr ? "ex. Martin" : "e.g. Santos"}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
            className="text-black dark:text-white"
          />
        </div>

        <Input
          id="phone"
          label={isEs ? "Número de teléfono" : isFr ? "Numéro de téléphone" : "Phone Number"}
          type="tel"
          placeholder={isEs ? "ej. +1 (809) 555-0123" : isFr ? "ex. +1 (809) 555-0123" : "e.g. +1 (809) 555-0123"}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="text-black dark:text-white"
        />

        <Input
          id="email"
          label={isEs ? "Correo electrónico" : isFr ? "Adresse e-mail" : "Email Address"}
          type="email"
          autoComplete="email"
          placeholder={isEs ? "tu@dominio.com" : isFr ? "vous@domaine.com" : "you@domain.com"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="text-black dark:text-white"
        />

        <Input
          id="password"
          label={isEs ? "Contraseña" : isFr ? "Mot de passe" : "Password"}
          type="password"
          autoComplete="new-password"
          placeholder={isEs ? "Mínimo 6 caracteres" : isFr ? "Au moins 6 caractères" : "At least 6 characters"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="text-black dark:text-white"
        />

        {mode === "teacher" ? (
          <Input
            id="organization-name"
            label={
              isEs
                ? "Escuela o institución (opcional)"
                : isFr
                  ? "École ou établissement (facultatif)"
                  : "School or Institution Name (Optional)"
            }
            placeholder={
              isEs
                ? "ej. Colegio Lincoln o deja vacío si eres tutor independiente"
                : isFr
                  ? "ex. Lycée Lincoln ou laisser vide si indépendant"
                  : "e.g. Lincoln High School or leave blank for independent tutor"
            }
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className="text-black dark:text-white"
          />
        ) : (
          <div className="space-y-3 pt-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--lx-ink)]">
              {isEs ? "¿Cómo empezarás?" : isFr ? "Comment commencez-vous ?" : "How are you starting?"}
            </p>
            <label
              className={`block cursor-pointer rounded-2xl border p-3.5 transition ${
                studentPath === "self-paced"
                  ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/5 ring-1 ring-[var(--lx-primary)]"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:bg-[var(--lx-canvas)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="student-path"
                  checked={studentPath === "self-paced"}
                  onChange={() => setStudentPath("self-paced")}
                  className="accent-[var(--lx-primary)]"
                />
                <span className="text-xs font-extrabold text-[var(--lx-ink)]">
                  {isEs ? "Aprender de forma independiente" : isFr ? "Apprendre en autonomie" : "Learn independently"}
                </span>
              </div>
              <span className="mt-1 block pl-5 text-[11px] leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Inicia una ruta de inglés a tu ritmo sin código de clase."
                  : isFr
                    ? "Démarrez un parcours d'anglais à votre rythme sans code de classe."
                    : "Start a self-paced English path with no class code."}
              </span>
            </label>

            <label
              className={`block cursor-pointer rounded-2xl border p-3.5 transition ${
                studentPath === "class"
                  ? "border-[var(--lx-primary)] bg-[var(--lx-primary)]/5 ring-1 ring-[var(--lx-primary)]"
                  : "border-[var(--lx-border)] bg-[var(--lx-surface)] hover:bg-[var(--lx-canvas)]"
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="student-path"
                  checked={studentPath === "class"}
                  onChange={() => setStudentPath("class")}
                  className="accent-[var(--lx-primary)]"
                />
                <span className="text-xs font-extrabold text-[var(--lx-ink)]">
                  {isEs ? "Unirme a una clase" : isFr ? "Rejoindre une classe" : "Join a teacher's class"}
                </span>
              </div>
              <span className="mt-1 block pl-5 text-[11px] leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Usa el código de invitación que te entregó tu docente."
                  : isFr
                    ? "Utilisez le code d'invitation fourni par votre enseignant."
                    : "Use the invitation code your teacher gave you."}
              </span>
            </label>

            {studentPath === "class" && (
              <Input
                id="invite-code"
                label={isEs ? "Código de clase (6 caracteres)" : isFr ? "Code de classe (6 caractères)" : "6-Character Class Code"}
                placeholder={isEs ? "ej. X7K9PQ" : isFr ? "ex. X7K9PQ" : "e.g. X7K9PQ"}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                required
                className="text-black dark:text-white uppercase font-mono tracking-widest"
              />
            )}
          </div>
        )}

        <PolicyConsentCheckbox
          id="signup-policy-consent"
          mode="signup"
          checked={policyAccepted}
          onChange={setPolicyAccepted}
          required
        />

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          className="w-full font-bold"
          disabled={loading}
        >
          {loading
            ? isEs
              ? "Creando cuenta…"
              : isFr
                ? "Création du compte…"
                : "Creating account…"
            : mode === "teacher"
              ? isEs
                ? "Crear cuenta docente →"
                : isFr
                  ? "Créer un compte éducateur →"
                  : "Create Educator Account →"
              : studentPath === "self-paced"
                ? isEs
                  ? "Crear ruta de aprendizaje →"
                  : isFr
                    ? "Créer mon parcours →"
                    : "Create Learning Path →"
                : isEs
                  ? "Unirse a la clase →"
                  : isFr
                    ? "Rejoindre la classe →"
                    : "Join Class & Start →"}
        </Button>

        {loginUrl && (
          <p className="pt-2 text-center text-xs text-[var(--lx-muted)]">
            {isEs
              ? "¿Ya tienes una cuenta Lurexa? "
              : isFr
                ? "Vous avez déjà un compte Lurexa ? "
                : "Already have a Lurexa account? "}
            <a
              href={loginUrl}
              className="font-extrabold text-[var(--lx-primary)] hover:underline"
            >
              {t("nav.signIn", "Sign In")}
            </a>
          </p>
        )}
      </form>
    </Card>
  );
}
