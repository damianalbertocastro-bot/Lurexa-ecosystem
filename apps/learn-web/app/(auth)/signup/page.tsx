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
    },
  ): Promise<{ primaryLearnRoute?: string }> => {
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
      error?: string;
    };
    if (!response.ok) {
      throw new Error(body.error || "Could not finish setting up your workspace.");
    }
    if (body.claimsUpdated) {
      await user.getIdToken(true);
    }
    return { primaryLearnRoute: body.context?.primaryLearnRoute };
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

    const { primaryLearnRoute } = await runServerBootstrap(user, {
      intent: data.mode === "teacher" ? "educator" : "student",
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      orgName: data.mode === "teacher" ? data.orgName : undefined,
      inviteCode: data.mode === "student" && data.studentPath === "class" ? data.inviteCode : undefined,
    });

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
      const { primaryLearnRoute } = await runServerBootstrap(user, {
        intent: mode === "teacher" ? "educator" : "student",
        firstName: user.displayName?.split(" ")[0] || undefined,
        lastName: user.displayName?.split(" ").slice(1).join(" ") || undefined,
      });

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
