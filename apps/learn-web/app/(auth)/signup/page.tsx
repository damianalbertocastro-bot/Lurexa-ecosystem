"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { LurexaLearnLogo } from "../../components/LurexaLearnLogo";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { StandardSignupCard, StandardSignupPayload } from "@lurexa/ui/StandardSignupCard";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");

function readSafeReturnPath(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [pendingConsentEmail, setPendingConsentEmail] = React.useState<string | null>(null);

  const rawRole = (searchParams.get("role") ?? "").trim().toLowerCase();
  const defaultMode: "student" | "teacher" =
    rawRole === "educator" || rawRole === "teacher" ? "teacher" : "student";
  const safeReturnUrl = readSafeReturnPath(
    searchParams.get("returnUrl") ?? searchParams.get("continue") ?? searchParams.get("next"),
  );

  const runServerBootstrap = async (
    user: NonNullable<ReturnType<typeof AuthService.getCurrentUser>>,
    payload: {
      intent: "student" | "educator";
      firstName?: string;
      lastName?: string;
      phone?: string;
      orgName?: string;
      inviteCode?: string;
      dateOfBirth?: string;
      guardianName?: string;
      guardianEmail?: string;
      policyAccepted?: boolean;
    },
  ): Promise<{ primaryLearnRoute?: string; canActivateFree?: boolean }> => {
    const token = await user.getIdToken();
    const response = await fetch("/api/auth/bootstrap", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as {
      context?: { primaryLearnRoute?: string };
      claimsUpdated?: boolean;
      eligibility?: { canActivateFree?: boolean };
      error?: string;
    };
    if (!response.ok) {
      throw new Error(body.error || "Could not finish setting up your workspace.");
    }
    if (body.claimsUpdated) {
      await user.getIdToken(true);
    }
    return {
      primaryLearnRoute: body.context?.primaryLearnRoute,
      canActivateFree: body.eligibility?.canActivateFree,
    };
  };

  const handleRegister = async (data: StandardSignupPayload) => {
    const user = await AuthService.register(data.email, data.password || "");

    // Store basic profile details & policy consent timestamp
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("lurexa_policy_consent_v1", new Date().toISOString());
        window.localStorage.setItem(
          "lurexa_user_profile",
          JSON.stringify({
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
          }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }

    const { primaryLearnRoute, canActivateFree } = await runServerBootstrap(user, {
      intent: data.mode === "teacher" ? "educator" : "student",
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      orgName: data.mode === "teacher" ? data.orgName : undefined,
      inviteCode: data.mode === "student" && data.studentPath === "class" ? data.inviteCode : undefined,
      dateOfBirth: data.dateOfBirth,
      guardianName: data.guardianName,
      guardianEmail: data.guardianEmail,
      policyAccepted: data.policyAccepted,
    });

    if (canActivateFree === false) {
      setPendingConsentEmail(data.guardianEmail ?? data.email);
      return;
    }

    if (data.mode === "teacher" || primaryLearnRoute === "/teacher/dashboard") {
      router.replace(safeReturnUrl && safeReturnUrl.startsWith("/teacher") ? safeReturnUrl : "/teacher/dashboard");
      return;
    }

    if (safeReturnUrl) {
      router.replace(safeReturnUrl);
      return;
    }

    router.replace(data.studentPath === "self-paced" ? "/onboarding" : "/dashboard");
  };

  const handleGoogleRegister = async (mode: "student" | "teacher") => {
    try {
      const { user, isNewUser } = await AuthService.loginWithGoogle();
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem("lurexa_policy_consent_v1", new Date().toISOString());
        } catch {
          // Ignore storage quota errors
        }
      }
      const { primaryLearnRoute, canActivateFree } = await runServerBootstrap(user, {
        intent: mode === "teacher" ? "educator" : "student",
        firstName: user.displayName?.split(" ")[0] || undefined,
        lastName: user.displayName?.split(" ").slice(1).join(" ") || undefined,
        policyAccepted: true,
      });

      if (canActivateFree === false) {
        setPendingConsentEmail(user.email ?? "");
        return;
      }

      if (mode === "teacher" || primaryLearnRoute === "/teacher/dashboard") {
        router.replace(safeReturnUrl && safeReturnUrl.startsWith("/teacher") ? safeReturnUrl : "/teacher/dashboard");
        return;
      }

      if (safeReturnUrl) {
        router.replace(safeReturnUrl);
        return;
      }

      router.replace(isNewUser ? "/onboarding" : "/dashboard");
    } catch (cause: unknown) {
      if (!AuthService.isPopupDismissedError(cause)) {
        throw cause;
      }
    }
  };

  if (pendingConsentEmail !== null) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--learn-canvas)] p-4 sm:p-8">
        <div className="mb-7">
          <LurexaLearnLogo href={ecosystemUrl} />
        </div>
        <div className="w-full max-w-md rounded-3xl border border-amber-300 bg-amber-50 p-7 text-center shadow-xl dark:border-amber-800 dark:bg-amber-950/40">
          <h1 className="text-xl font-black text-amber-950 dark:text-amber-100">
            {isEs
              ? "Esperando consentimiento verificable"
              : isFr
                ? "En attente du consentement vérifiable"
                : "Pending guardian or school consent"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-amber-900 dark:text-amber-200">
            {isEs
              ? `Para estudiantes de 10 a 15 años, tu cuenta se activará cuando un padre/madre o tutor mayor de 18 años o tu escuela con DPA activo verifique el consentimiento.${pendingConsentEmail ? ` Contacto registrado: ${pendingConsentEmail}.` : ""}`
              : isFr
                ? `Pour les apprenants de 10 à 15 ans, votre compte sera activé dès qu'un parent/tuteur de 18 ans et plus ou une école couverte par un DPA actif aura vérifié le consentement.${pendingConsentEmail ? ` Contact enregistré : ${pendingConsentEmail}.` : ""}`
                : `For learners aged 10–15, your account will activate once an 18+ parent/legal guardian or an authorized school under an active DPA verifies consent.${pendingConsentEmail ? ` Contact recorded: ${pendingConsentEmail}.` : ""}`}
          </p>
          <a
            href="/login"
            className="mt-6 inline-flex rounded-xl bg-[var(--lx-primary)] px-5 py-2.5 text-sm font-bold text-white"
          >
            {isEs ? "Volver al inicio de sesión" : isFr ? "Retour à la connexion" : "Return to Sign In"}
          </a>
        </div>
        <div className="mt-6 flex justify-center">
          <LegalFooter variant="inline" className="justify-center" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--learn-canvas)] p-4 sm:p-8">
      <div className="mb-7">
        <LurexaLearnLogo href={ecosystemUrl} />
      </div>
      <StandardSignupCard
        title={
          isEs
            ? "Inicia tu ruta en Lurexa."
            : isFr
              ? "Commencez votre parcours Lurexa."
              : "Start your Lurexa path."
        }
        subtitle={
          isEs
            ? "Únete a una clase o crea tu espacio docente."
            : isFr
              ? "Rejoignez une classe ou créez votre espace enseignant."
              : "Join a class or create your educator space."
        }
        defaultMode={defaultMode}
        showModeToggle={true}
        onRegister={handleRegister}
        onGoogleSignIn={handleGoogleRegister}
        loginUrl={safeReturnUrl ? `/login?continue=${encodeURIComponent(safeReturnUrl)}` : "/login"}
      />
      <div className="mt-6 flex justify-center">
        <LegalFooter variant="inline" className="justify-center" />
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--learn-canvas)] p-8 text-center text-sm text-[var(--lx-muted)]">Loading sign-up…</div>}>
      <SignupContent />
    </Suspense>
  );
}
