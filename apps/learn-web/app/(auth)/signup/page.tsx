"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthService, OrganizationService } from "@lurexa/backend";
import { LurexaLearnLogo } from "../../components/LurexaLearnLogo";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { StandardSignupCard, StandardSignupPayload } from "@lurexa/ui/StandardSignupCard";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { useLocale } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");

function readSafeContinueTo(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const continueTo = readSafeContinueTo(
    searchParams.get("continue") ?? searchParams.get("returnUrl") ?? searchParams.get("next")
  );

  const handleRegister = async (data: StandardSignupPayload) => {
    // 1. Register User in Firebase Auth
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
          })
        );
      } catch {
        // Ignore storage quota errors
      }
    }

    // 2. Process Organization Assignment
    if (data.mode === "teacher") {
      if (!data.orgName) throw new Error("Organization name is required.");
      const slug = data.orgName.toLowerCase().replace(/[^a-z0-9]/g, "-");
      await OrganizationService.createOrganization(data.orgName, slug, user.uid);
    } else if (data.studentPath === "class") {
      if (!data.inviteCode) throw new Error("Invitation code is required.");
      await OrganizationService.joinViaCode(user.uid, user.email ?? data.email, data.inviteCode);
    }

    if (continueTo) {
      router.replace(continueTo);
      return;
    }

    router.replace(
      data.mode === "teacher"
        ? "/teacher/dashboard"
        : data.studentPath === "self-paced"
          ? "/onboarding"
          : "/dashboard"
    );
  };

  const handleGoogleRegister = async () => {
    try {
      const { user, isNewUser } = await AuthService.loginWithGoogle();
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem("lurexa_policy_consent_v1", new Date().toISOString());
        } catch {
          // Ignore storage quota errors
        }
      }
      if (continueTo) {
        router.replace(continueTo);
        return;
      }
      if (isNewUser) {
        router.replace("/onboarding");
      } else {
        const claims = await AuthService.getUserClaims(user);
        if (claims.role === "teacher" || claims.role === "admin") {
          router.replace("/teacher/dashboard");
        } else {
          router.replace("/dashboard");
        }
      }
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
        defaultMode="student"
        showModeToggle={true}
        onRegister={handleRegister}
        onGoogleSignIn={handleGoogleRegister}
        loginUrl={continueTo ? `/login?continue=${encodeURIComponent(continueTo)}` : "/login"}
      />
      <div className="mt-6 flex justify-center">
        <LegalFooter variant="inline" className="justify-center" />
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupContent />
    </Suspense>
  );
}

