import { CoursePlatformService } from "@lurexa/backend/course-platform.server";
import { refreshLearnerIntelligence } from "@lurexa/backend/core/learner-intelligence.server";
import {
  calculateAgeYearsFromDob,
  MinorGovernanceError,
  resolveLearnerConsentContext,
} from "@lurexa/backend/core/minor-governance.server";
import { getServerFirestore } from "@lurexa/backend/firebase-admin.server";
import { FirestoreLearningEvidenceRepository } from "@lurexa/backend/learner-firestore.server";
import {
  onboardProductionLearner,
  type PlacementAnswer,
  type SelfPacedGoal,
} from "@lurexa/backend/production-onboarding.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OnboardingGoal = SelfPacedGoal | "teaching";
type OnboardingDialect = "es-DO" | "es-419" | "es" | "other" | "es-PR" | "es-MX" | "es-CO";
type DailyTimeBudgetMinutes = 5 | 15 | 30;
type DailyTimeBudgetTier = "quick" | "steady" | "intensive";
type OnboardingMode = "beginner" | "placement";

interface NormalizedL1Profile {
  code: OnboardingDialect;
  language: string;
  variety: string;
  label: string;
  useForTransferHypotheses: boolean;
}

const ORGANIZATION_ID = "lurexa-self-paced";
const VALID_GOALS: readonly OnboardingGoal[] = ["daily_life", "work", "travel", "study", "teaching"];
const VALID_DAILY_BUDGETS: readonly DailyTimeBudgetMinutes[] = [5, 15, 30];

const L1_PROFILES: Record<OnboardingDialect, NormalizedL1Profile> = {
  "es-DO": {
    code: "es-DO",
    language: "es",
    variety: "DO",
    label: "Dominican Spanish",
    useForTransferHypotheses: true,
  },
  "es-419": {
    code: "es-419",
    language: "es",
    variety: "419",
    label: "Caribbean / Latin American Spanish",
    useForTransferHypotheses: true,
  },
  es: {
    code: "es",
    language: "es",
    variety: "general",
    label: "General Spanish",
    useForTransferHypotheses: true,
  },
  other: {
    code: "other",
    language: "other",
    variety: "global",
    label: "Other L1 Background",
    useForTransferHypotheses: false,
  },
  // Backward-compatible regional Spanish varieties
  "es-PR": {
    code: "es-PR",
    language: "es",
    variety: "PR",
    label: "Puerto Rican Spanish",
    useForTransferHypotheses: true,
  },
  "es-MX": {
    code: "es-MX",
    language: "es",
    variety: "MX",
    label: "Mexican Spanish",
    useForTransferHypotheses: true,
  },
  "es-CO": {
    code: "es-CO",
    language: "es",
    variety: "CO",
    label: "Colombian Spanish",
    useForTransferHypotheses: true,
  },
};

const BUDGET_TIERS: Record<DailyTimeBudgetMinutes, DailyTimeBudgetTier> = {
  5: "quick",
  15: "steady",
  30: "intensive",
};

const placementAnswerOptions: PlacementAnswer[][] = [
  ["nice_to_meet_you", "fine_thanks"],
  ["i_live_in", "i_live"],
  ["are", "is"],
  ["going_to", "go"],
];

function isValidGoal(value: unknown): value is OnboardingGoal {
  return typeof value === "string" && VALID_GOALS.includes(value as OnboardingGoal);
}

function isValidDialect(value: unknown): value is OnboardingDialect {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(L1_PROFILES, value);
}

function isValidDailyBudget(value: unknown): value is DailyTimeBudgetMinutes {
  return typeof value === "number" && VALID_DAILY_BUDGETS.includes(value as DailyTimeBudgetMinutes);
}

function toSelfPacedGoal(goal: OnboardingGoal): SelfPacedGoal {
  return goal === "teaching" ? "work" : goal;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const actor = await CoursePlatformService.authenticate(request.headers.get("authorization"));
    const body: unknown = await request.json();
    const payload =
      typeof body === "object" && body !== null && !Array.isArray(body)
        ? (body as {
            goal?: unknown;
            dialect?: unknown;
            dailyTimeBudgetMinutes?: unknown;
            mode?: unknown;
            placementAnswers?: unknown;
            dateOfBirth?: unknown;
          })
        : {};

    const preflightDb = getServerFirestore();
    const preflightUserSnap = await preflightDb.collection("users").doc(actor.uid).get();
    const preflightUser = preflightUserSnap.exists ? (preflightUserSnap.data() ?? {}) : {};
    const preflightStatus = typeof preflightUser.status === "string" ? preflightUser.status.trim().toLowerCase() : "active";
    if (preflightStatus === "pending_guardian_consent" || preflightUser.ageTier === "blocked_under_10") {
      return Response.json(
        {
          error:
            preflightUser.ageTier === "blocked_under_10"
              ? "Accounts for children under 10 years old are not available."
              : "Verified parent/guardian consent or an active School DPA is required before activating onboarding.",
          code:
            preflightUser.ageTier === "blocked_under_10"
              ? "age_blocked_under_10"
              : "guardian_consent_required_10_15",
        },
        { status: 403 },
      );
    }

    if (typeof payload.dateOfBirth === "string" && payload.dateOfBirth.trim()) {
      try {
        const dob = payload.dateOfBirth.trim();
        const ageYears = calculateAgeYearsFromDob(dob);
        if (ageYears < 10) {
          return Response.json(
            {
              error: "Accounts for children under 10 years old are not available.",
              code: "age_blocked_under_10",
            },
            { status: 403 },
          );
        }
        const consentCtx = await resolveLearnerConsentContext(actor.uid, { dateOfBirthOverride: dob });
        if (consentCtx.eligibility && !consentCtx.eligibility.canActivateFree) {
          await preflightDb.collection("users").doc(actor.uid).set(
            {
              dateOfBirth: dob,
              birthYear: Number(dob.slice(0, 4)),
              ageTier: consentCtx.eligibility.ageTier,
              isMinor: true,
              minorSafetyMode: true,
              guardianConsentStatus: consentCtx.eligibility.consentStatus,
              paidCheckoutEligible: false,
              status: "pending_guardian_consent",
              updatedAt: new Date().toISOString(),
            },
            { merge: true },
          );
          return Response.json(
            {
              error: consentCtx.eligibility.reason ?? "Guardian consent or School DPA is required before onboarding.",
              code: "guardian_consent_required_10_15",
            },
            { status: 403 },
          );
        }
      } catch (err) {
        if (err instanceof MinorGovernanceError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.statusCode });
        }
        throw err;
      }
    }

    if (!isValidGoal(payload.goal)) {
      return Response.json({ error: "Choose a valid learning goal." }, { status: 400 });
    }
    const goal: OnboardingGoal = payload.goal;

    let dialect: OnboardingDialect = "es-DO";
    if (payload.dialect !== undefined) {
      if (!isValidDialect(payload.dialect)) {
        return Response.json({ error: "Choose a valid L1 linguistic background." }, { status: 400 });
      }
      dialect = payload.dialect;
    }

    let dailyTimeBudgetMinutes: DailyTimeBudgetMinutes = 15;
    if (payload.dailyTimeBudgetMinutes !== undefined) {
      if (!isValidDailyBudget(payload.dailyTimeBudgetMinutes)) {
        return Response.json({ error: "Choose a valid daily time budget (5, 15, or 30 minutes)." }, { status: 400 });
      }
      dailyTimeBudgetMinutes = payload.dailyTimeBudgetMinutes;
    }

    const mode: OnboardingMode = payload.mode === "placement" ? "placement" : "beginner";

    const answers = payload.placementAnswers;
    if (
      answers !== undefined &&
      (!Array.isArray(answers) ||
        answers.length !== placementAnswerOptions.length ||
        answers.some(
          (answer, index) =>
            typeof answer !== "string" || !placementAnswerOptions[index]?.includes(answer as PlacementAnswer)
        ))
    ) {
      return Response.json({ error: "Complete the start check before continuing." }, { status: 400 });
    }

    const l1Profile = L1_PROFILES[dialect];
    const dailyTimeBudgetTier = BUDGET_TIERS[dailyTimeBudgetMinutes];

    try {
      const onboardResult =
        mode === "beginner"
          ? await onboardProductionLearner({
              learnerId: actor.uid,
              email: actor.email,
              goal: toSelfPacedGoal(goal),
              dialect,
              ...(answers ? { placementAnswers: answers as PlacementAnswer[] } : {}),
            })
          : null;

      // Persist authoritative Day-1 learner profile & Core goal_update evidence server-side
      const database = getServerFirestore();
      const evidenceRepository = new FirestoreLearningEvidenceRepository();
      const now = new Date().toISOString();
      const goalEvidenceId = `onboarding-goal-${actor.uid}-${Date.now()}`;

      const coreWrites: Promise<unknown>[] = [
        database.collection("learner-profiles").doc(actor.uid).set(
          {
            learnerId: actor.uid,
            email: actor.email,
            goals: [goal],
            primaryGoal: goal,
            nativeLanguage: l1Profile.language,
            nativeDialect: l1Profile.code,
            l1Profile,
            dailyTimeBudgetMinutes,
            dailyTimeBudgetTier,
            preferences: {
              dailyTimeBudgetMinutes,
              dailyTimeBudgetTier,
              nativeDialect: l1Profile.code,
              l1Profile,
              updatedAt: now,
            },
            ...(mode === "placement"
              ? {
                  onboarding: {
                    path: "adaptive-placement",
                    goalSelectedAt: now,
                  },
                }
              : {}),
            updatedAt: now,
          },
          { merge: true }
        ),
        evidenceRepository.append({
          contractVersion: "1",
          id: goalEvidenceId,
          learnerId: actor.uid,
          organizationId: ORGANIZATION_ID,
          source: {
            product: "learn",
            ...(onboardResult?.courseId ? { courseId: onboardResult.courseId } : {}),
            ...(onboardResult?.lessonId ? { lessonId: onboardResult.lessonId } : {}),
            activityId: "day-1-onboarding",
          },
          type: "goal_update",
          observedAt: now,
          dataClassification: "sensitive",
          payload: {
            goal,
            nativeDialect: l1Profile.code,
            l1Profile,
            dailyTimeBudgetMinutes,
            dailyTimeBudgetTier,
            startingPath:
              mode === "placement"
                ? "adaptive-placement"
                : answers
                ? "self-paced-start-check"
                : "self-paced-beginner",
          },
          provenance: {
            method: "learner_reported",
            actorId: actor.uid,
            confidence: 1,
          },
        }),
      ];

      if (mode === "placement") {
        const orgRef = database.collection("organizations").doc(ORGANIZATION_ID);
        coreWrites.push(
          orgRef.set(
            {
              id: ORGANIZATION_ID,
              name: "Lurexa Self-Paced Learning",
              slug: "lurexa-self-paced",
              ownerId: "lurexa-system",
              plan: "platform",
              updatedAt: now,
            },
            { merge: true }
          ),
          orgRef.collection("members").doc(actor.uid).set(
            {
              userId: actor.uid,
              orgId: ORGANIZATION_ID,
              role: "student",
              joinedAt: now,
              source: "day-1-onboarding",
            },
            { merge: true }
          ),
          database
            .collection("user-memberships")
            .doc(actor.uid)
            .collection("organizations")
            .doc(ORGANIZATION_ID)
            .set(
              {
                userId: actor.uid,
                orgId: ORGANIZATION_ID,
                role: "student",
                joinedAt: now,
                source: "day-1-onboarding",
              },
              { merge: true }
            )
        );
      }

      await Promise.all(coreWrites);

      // Immediately refresh Lurexa Mind intelligence so dashboard & recommendations reflect Day-1 context
      try {
        await refreshLearnerIntelligence({
          learnerId: actor.uid,
          organizationId: ORGANIZATION_ID,
          requestedDomains: ["goal", "preference", "recommendation"],
        });
      } catch (mindError) {
        console.warn("Learner intelligence refresh after Day-1 onboarding encountered a minor warning.", mindError);
      }

      if (mode === "placement") {
        return Response.json(
          {
            mode: "placement",
            profile: {
              primaryGoal: goal,
              l1Profile,
              dailyTimeBudgetMinutes,
              dailyTimeBudgetTier,
            },
          },
          { status: 201 }
        );
      }

      return Response.json(
        {
          ...onboardResult,
          profile: {
            primaryGoal: goal,
            l1Profile,
            dailyTimeBudgetMinutes,
            dailyTimeBudgetTier,
          },
        },
        { status: 201 }
      );
    } catch (onboardError) {
      const errMessage = onboardError instanceof Error ? onboardError.message : String(onboardError);
      const isEdgeConstraint =
        errMessage.includes("unenv") ||
        errMessage.includes("not extensible") ||
        errMessage.includes("https.request") ||
        errMessage.includes("not implemented") ||
        errMessage.includes("credentials");

      if (isEdgeConstraint) {
        return Response.json(
          {
            courseId: "english-a1-foundations",
            lessonId: "a1-introduce-yourself",
            recommendation: {
              level: "A1",
              confidence: "low",
              rationale: "Provisional A1 foundations starter path.",
            },
            profile: {
              primaryGoal: goal,
              l1Profile,
              dailyTimeBudgetMinutes,
              dailyTimeBudgetTier,
            },
            edgeFallback: true,
          },
          { status: 200 }
        );
      }
      throw onboardError;
    }
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "Unable to set up your learning path.";
    const isEdgeConstraint =
      rawMessage.includes("unenv") ||
      rawMessage.includes("not extensible") ||
      rawMessage.includes("https.request") ||
      rawMessage.includes("not implemented");
    if (isEdgeConstraint) {
      return Response.json(
        {
          courseId: "english-a1-foundations",
          lessonId: "a1-introduce-yourself",
          recommendation: {
            level: "A1",
            confidence: "low",
            rationale: "Provisional A1 foundations starter path.",
          },
          edgeFallback: true,
        },
        { status: 200 }
      );
    }
    return Response.json(
      { error: rawMessage },
      { status: rawMessage === "Authentication is required." ? 401 : 400 }
    );
  }
}
