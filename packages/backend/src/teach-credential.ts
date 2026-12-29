import type {
  EducatorProfile,
  TeachCredentialAward,
  TeachCredentialDefinition,
  TeachDualAxisReadiness,
  TeachEnrollment,
  TeachEvidenceSubmission,
} from "@lurexa/types";

const cefrRank = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 } as const;

const PEDAGOGY_MICRO_CREDENTIAL_FALLBACK_IDS = new Set([
  "t1-the-first-coherent-lesson",
  "t2-pronunciation-clearer-instruction",
]);

export function evaluateTeachCredential(
  definition: TeachCredentialDefinition,
  profile: EducatorProfile | null,
  enrollments: TeachEnrollment[],
  evidence: TeachEvidenceSubmission[],
) {
  const requirementResults = definition.requirements.map((requirement) => {
    if (requirement.type === "course-completion") {
      const met = enrollments.some((item) => item.courseId === requirement.courseId && item.status === "completed");
      return { requirementId: requirement.id, met };
    }

    if (requirement.type === "verified-evidence") {
      const verified = evidence.filter((item) =>
        item.status === "verified"
        && (!requirement.competencyId || item.competencyIds.includes(requirement.competencyId)),
      );
      return { requirementId: requirement.id, met: verified.length >= (requirement.minimumCount ?? 1) };
    }

    if (requirement.type === "competency-level") {
      const competency = profile?.verifiedCompetencies?.find((item) => item.id === requirement.competencyId);
      return { requirementId: requirement.id, met: (competency?.level ?? 0) >= (requirement.minimumLevel ?? 1) };
    }

    if (requirement.type === "cefr-level") {
      const current = profile?.verifiedCefrLevel ? cefrRank[profile.verifiedCefrLevel] : 0;
      const target = requirement.cefrLevel ? cefrRank[requirement.cefrLevel] : 0;
      return { requirementId: requirement.id, met: current >= target };
    }

    return { requirementId: requirement.id, met: false };
  });

  return {
    eligible: requirementResults.every((item) => item.met),
    requirements: requirementResults,
  };
}

/**
 * Evaluates the two decoupled Lurexa Teach axes:
 * 1. B1+ Pedagogy Micro-Credentials (T1-T2)
 * 2. B2+ English-Teaching Certifications & Lurexa Guided Live Coaching Roster
 */
export function evaluateDualAxisTeachReadiness(
  profile: EducatorProfile | null,
  awards: TeachCredentialAward[] = [],
  definitions: TeachCredentialDefinition[] = [],
): TeachDualAxisReadiness {
  const verifiedCefrLevel = profile?.verifiedCefrLevel ?? null;
  const rank = verifiedCefrLevel ? cefrRank[verifiedCefrLevel] : 0;
  const definitionById = new Map(definitions.map((def) => [def.id, def]));

  const isPedagogyMicroCredential = (credentialId: string): boolean => {
    const def = definitionById.get(credentialId);
    if (def?.credentialTrack) return def.credentialTrack === "pedagogy_micro_credential";
    return PEDAGOGY_MICRO_CREDENTIAL_FALLBACK_IDS.has(credentialId);
  };

  const pedagogyEarned: string[] = [];
  const englishCertEarned: string[] = [];
  for (const award of awards) {
    if (isPedagogyMicroCredential(award.credentialId)) {
      pedagogyEarned.push(award.credentialId);
    } else {
      englishCertEarned.push(award.credentialId);
    }
  }

  return {
    verifiedCefrLevel,
    pedagogyMicroCredentials: {
      minimumCefr: "B1",
      eligibleForT1T2: rank >= 3,
      earnedCredentialIds: pedagogyEarned,
    },
    englishTeachingAndGuidedRoster: {
      minimumCefr: "B2",
      verifiedCefrMet: rank >= 4,
      eligibleForEnglishTeachingCertification: rank >= 4,
      eligibleForGuidedRoster: rank >= 4,
      earnedCredentialIds: englishCertEarned,
    },
  };
}
