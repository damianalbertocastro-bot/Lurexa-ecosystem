"use client";

import { useEffect, useRef } from "react";
import { AuthService } from "@lurexa/backend";
import { useLocale, type SupportedLocale } from "@lurexa/i18n";
import { resolveDefaultLearnerUiLocale, type LearnerUiLocale } from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

interface LearnerLocaleSummary {
  uiLocale?: LearnerUiLocale | null;
  uiLocaleOverride?: boolean;
  recommendedUiLocale?: LearnerUiLocale | null;
  l1Profile?: {
    language?: string | null;
    variety?: string | null;
  };
  proficiencyEstimate?: {
    cefr?: string | null;
  } | null;
}

export async function persistLearnerUiLocale(
  nextLocale: SupportedLocale,
  options?: { uiLocaleOverride?: boolean },
): Promise<void> {
  if (nextLocale !== "es" && nextLocale !== "en") return;
  if (!AuthService.getCurrentUser()) return;
  try {
    await authenticatedFetch("/api/learner-context", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uiLocale: nextLocale,
        uiLocaleOverride: options?.uiLocaleOverride ?? true,
      }),
    });
  } catch {
    // Non-fatal: local cookie/localStorage preference still remains active
  }
}

/**
 * Syncs UI chrome locale strictly for signed-in learners based on Core CEFR + L1 + override.
 * Unauthenticated marketing and onboarding routes remain untouched so default entry stays in English.
 */
export function LearnerLocaleSync() {
  const { setLocale } = useLocale();
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (!user) {
        syncedUidRef.current = null;
        return;
      }
      if (syncedUidRef.current === user.uid) return;
      syncedUidRef.current = user.uid;

      void authenticatedFetch(
        `/api/learner-context?learnerId=${encodeURIComponent(user.uid)}&domain=proficiency&domain=preference&includeSummary=1`,
      )
        .then(async (response) => {
          if (!active || !response.ok) return;
          const payload = (await response.json()) as {
            context?: { proficiency?: { cefr?: string | null } };
            summary?: LearnerLocaleSummary | null;
          };
          if (!active || !payload.summary) return;
          const summary = payload.summary;
          const resolved =
            summary.recommendedUiLocale === "es" || summary.recommendedUiLocale === "en"
              ? summary.recommendedUiLocale
              : resolveDefaultLearnerUiLocale({
                  cefrLevel: summary.proficiencyEstimate?.cefr ?? payload.context?.proficiency?.cefr ?? null,
                  sourceLanguage: summary.l1Profile?.variety ?? summary.l1Profile?.language ?? null,
                  uiLocale: summary.uiLocale ?? null,
                  uiLocaleOverride: summary.uiLocaleOverride === true,
                });
          setLocale(resolved, { refresh: false });
        })
        .catch(() => {
          // Non-fatal: retain current locale cookie/state
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [setLocale]);

  return null;
}
