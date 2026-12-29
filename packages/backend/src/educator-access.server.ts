import type {
  Course,
  EducatorAccessDecisionV1,
  EducatorBenefitEntitlementsV1,
  EducatorDevelopmentRecommendationV1,
  EducatorEntitlementV1,
  EducatorLevel,
  EducatorQualificationScopeV1,
  GuidedRosterEligibilityV1,
  TeachingAuthorizationV1,
} from "@lurexa/types";
import { getServerFirebaseAuth, getServerFirestore } from "./firebase-admin.server";

function stillValid(validUntil?: string | null): boolean {
  return !validUntil || validUntil > new Date().toISOString();
}

function entitlementActive(entitlement: EducatorEntitlementV1): boolean {
  return entitlement.status === "active" && stillValid(entitlement.expiresAt);
}

function qualificationActive(qualification: EducatorQualificationScopeV1): boolean {
  return qualification.status === "qualified" && stillValid(qualification.validUntil);
}

function authorizationActive(authorization: TeachingAuthorizationV1): boolean {
  return authorization.status === "active" && stillValid(authorization.validUntil);
}

async function readEntitlements(userId: string): Promise<EducatorEntitlementV1[]> {
  const snapshot = await getServerFirestore()
    .collection("user-entitlements")
    .doc(userId)
    .collection("products")
    .get();
  return snapshot.docs.map((document) => document.data() as EducatorEntitlementV1).filter(entitlementActive);
}

async function readQualifications(userId: string): Promise<EducatorQualificationScopeV1[]> {
  const snapshot = await getServerFirestore()
    .collection("educator-qualifications")
    .doc(userId)
    .collection("scopes")
    .get();
  return snapshot.docs.map((document) => document.data() as EducatorQualificationScopeV1).filter(qualificationActive);
}

async function readAuthorizations(userId: string): Promise<TeachingAuthorizationV1[]> {
  const snapshot = await getServerFirestore()
    .collection("teaching-authorizations")
    .doc(userId)
    .collection("grants")
    .get();
  return snapshot.docs.map((document) => document.data() as TeachingAuthorizationV1).filter(authorizationActive);
}

function qualificationSupportsAuthorization(
  qualification: EducatorQualificationScopeV1,
  authorization: TeachingAuthorizationV1,
): boolean {
  return qualification.id === authorization.qualificationId
    && qualification.subject === authorization.subject
    && authorization.levels.length > 0
    && authorization.levels.every((level) => qualification.levels.includes(level));
}

function qualificationSupportsCourse(qualification: EducatorQualificationScopeV1, course: Course): boolean {
  return qualification.subject === course.subject
    && (!course.level || qualification.levels.includes(course.level));
}

function courseMatchesAuthorization(course: Course, authorization: TeachingAuthorizationV1): boolean {
  if (authorization.organizationId !== course.orgId) return false;
  if (!authorization.courseIds.includes(course.id)) return false;
  if (authorization.subject !== course.subject) return false;
  return !course.level || authorization.levels.includes(course.level);
}

function developmentRecommendation(
  course: Course,
  reason: EducatorDevelopmentRecommendationV1["reason"],
): EducatorDevelopmentRecommendationV1 {
  if (reason === "obtain_teaching_authorization") {
    return {
      contractVersion: "1",
      targetSubject: course.subject,
      targetLevel: course.level ?? null,
      product: "teach",
      coachRecommended: false,
      reason,
      focusAreas: ["institution_authorization"],
      note: "Your qualification may support this teaching scope, but the institution must explicitly authorize you for this course before Learn Teacher Workspace access is granted.",
    };
  }

  return {
    contractVersion: "1",
    targetSubject: course.subject,
    targetLevel: course.level ?? null,
    product: "teach",
    coachRecommended: course.subject === "english",
    reason,
    focusAreas: ["language_proficiency", "methodology", "lesson_planning", "assessment", "instructional_practice"],
    note: course.level
      ? `Develop and demonstrate the professional competencies required to teach ${course.subject} at ${course.level}; Lurexa Teach should turn these gaps into a governed growth path.`
      : `Develop and demonstrate the professional competencies required for this ${course.subject} teaching scope; Lurexa Teach should turn these gaps into a governed growth path.`,
  };
}

export async function readVerifiedEducatorState(userId: string): Promise<{
  qualifications: EducatorQualificationScopeV1[];
  authorizations: TeachingAuthorizationV1[];
  linked: Array<{
    qualification: EducatorQualificationScopeV1;
    authorization: TeachingAuthorizationV1;
  }>;
}> {
  const [qualifications, authorizations] = await Promise.all([
    readQualifications(userId),
    readAuthorizations(userId),
  ]);

  const linked = authorizations.flatMap((authorization) => {
    const qualification = qualifications.find((candidate) =>
      qualificationSupportsAuthorization(candidate, authorization));
    return qualification ? [{ qualification, authorization }] : [];
  });

  return {
    qualifications,
    authorizations,
    linked,
  };
}

async function hasSuspendedEducatorStatus(userId: string): Promise<boolean> {
  try {
    const database = getServerFirestore();
    const [authSnapshot, qualSnapshot] = await Promise.all([
      database.collection("teaching-authorizations").doc(userId).collection("grants").get(),
      database.collection("educator-qualifications").doc(userId).collection("scopes").get(),
    ]);
    const hasSuspendedAuth = authSnapshot.docs.some((doc) => doc.data()?.status === "suspended");
    const hasSuspendedQual = qualSnapshot.docs.some((doc) => doc.data()?.status === "suspended");
    return hasSuspendedAuth || hasSuspendedQual;
  } catch {
    return false;
  }
}

export async function isTeachEducator(
  userId: string,
  databaseOverride?: Pick<ReturnType<typeof getServerFirestore>, "collection">,
): Promise<boolean> {
  try {
    const database = databaseOverride ?? getServerFirestore();
    const doc = await database.collection("educatorProfiles").doc(userId).get();
    if (!doc.exists) return false;
    const data = doc.data();
    return data?.status === "approved" && data?.approvedBy !== "system_auto";
  } catch {
    return false;
  }
}

async function isLearnTeacher(userId: string): Promise<boolean> {
  try {
    const database = getServerFirestore();
    const [membershipsSnapshot, userDoc, teacherProfileDoc] = await Promise.all([
      database.collection("user-memberships").doc(userId).collection("organizations").get(),
      database.collection("users").doc(userId).get(),
      database.collection("teacher-profiles").doc(userId).get(),
    ]);

    if (userDoc.exists) {
      const role = userDoc.data()?.role;
      if (role === "teacher" || role === "educator" || role === "admin" || role === "super_admin") {
        return true;
      }
    }

    if (teacherProfileDoc.exists) return true;

    // Cross-check authoritative organizations/{orgId}/members/{userId} for institutional teacher roles
    for (const membershipDoc of membershipsSnapshot.docs) {
      const orgId = membershipDoc.id;
      if (!orgId) continue;
      const memberSnap = await database
        .collection("organizations")
        .doc(orgId)
        .collection("members")
        .doc(userId)
        .get();
      if (!memberSnap.exists) continue;
      const authRole = memberSnap.data()?.role;
      if (authRole === "teacher" || authRole === "educator" || authRole === "owner" || authRole === "admin") {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * One Lurexa identity can enter Teach and full Coach without another signup.
 * A verified practicing educator receives these as educator benefits. Teach
 * candidates may also receive explicit Teach entitlement independently.
 * Educator accounts from Lurexa Teach or Lurexa Learn teacher accounts automatically
 * receive full Coach educator benefits.
 */
export async function getEducatorBenefitEntitlements(
  userId: string,
  context?: { email?: string | null },
): Promise<EducatorBenefitEntitlementsV1> {
  const [explicitEntitlements, educatorState, suspended, teachEducator, learnTeacher] = await Promise.all([
    readEntitlements(userId).catch(() => []),
    readVerifiedEducatorState(userId).catch(() => ({ qualifications: [], authorizations: [], linked: [] })),
    hasSuspendedEducatorStatus(userId),
    isTeachEducator(userId),
    isLearnTeacher(userId),
  ]);

  const has = (product: EducatorEntitlementV1["product"]) => explicitEntitlements.some((entry) => entry.product === product);
  const explicitTeach = has("teach");
  const explicitCoach = has("coach_full");
  const explicitLearnTeacher = has("learn_teacher");

  // Only allow dev heuristic when explicitly opted-in outside production
  let isDevEducator = false;
  if (
    !suspended &&
    process.env.NODE_ENV !== "production" &&
    process.env.LUREXA_ALLOW_DEV_EDUCATOR_HEURISTIC === "true"
  ) {
    let userEmail = context?.email;
    if (!userEmail) {
      try {
        const authUser = await getServerFirebaseAuth().getUser(userId);
        userEmail = authUser.email;
      } catch {
        // safe fallback
      }
    }
    isDevEducator =
      userId.toLowerCase().includes("teacher") ||
      userId.toLowerCase().includes("educator") ||
      Boolean(
        userEmail &&
          (/teacher|educator|profesor|maestro|instructor|faculty/i.test(userEmail) ||
            userEmail.endsWith("@lurexa.org") ||
            userEmail.endsWith("@lurexa.com")),
      );
  }

  const verifiedEducator =
    !suspended &&
    (educatorState.linked.length > 0 ||
      teachEducator ||
      learnTeacher ||
      explicitLearnTeacher ||
      isDevEducator);

  return {
    contractVersion: "1",
    userId,
    teach: verifiedEducator || explicitTeach,
    coachFull: verifiedEducator || explicitCoach,
    source: verifiedEducator
      ? "educator_benefit"
      : explicitTeach || explicitCoach
      ? "explicit_entitlement"
      : "none",
  };
}

export async function getEducatorAuthorizedCourseIds(input: {
  userId: string;
  organizationId: string;
}): Promise<string[]> {
  const educatorState = await readVerifiedEducatorState(input.userId);
  return [...new Set(educatorState.linked
    .filter(({ authorization }) => authorization.organizationId === input.organizationId)
    .flatMap(({ authorization }) => authorization.courseIds))];
}

/**
 * Course access is never inferred from organization role alone. It requires
 * product entitlement plus an active qualification that supports the course's
 * subject/level and an institution-issued authorization linked to that same
 * qualification. Denials return a governed development target for Teach/Mind.
 */
export async function getEducatorCourseAccessDecision(input: {
  userId: string;
  course: Course;
}): Promise<EducatorAccessDecisionV1> {
  const { userId, course } = input;
  const [entitlements, educatorState] = await Promise.all([
    readEntitlements(userId),
    readVerifiedEducatorState(userId),
  ]);
  const verifiedEducator = educatorState.linked.length > 0;
  const hasExplicit = (product: EducatorEntitlementV1["product"]) => entitlements.some((entry) => entry.product === product);
  const entitlement = {
    learnTeacher: verifiedEducator || hasExplicit("learn_teacher"),
    teach: verifiedEducator || hasExplicit("teach"),
    coachFull: verifiedEducator || hasExplicit("coach_full"),
  };

  if (!entitlement.learnTeacher) {
    return {
      contractVersion: "1",
      userId,
      organizationId: course.orgId,
      courseId: course.id,
      allowed: false,
      entitlement,
      qualification: null,
      authorization: null,
      reason: "missing_learn_teacher_entitlement",
      developmentRecommendation: developmentRecommendation(course, "build_qualification"),
    };
  }

  if (educatorState.qualifications.length === 0) {
    return {
      contractVersion: "1",
      userId,
      organizationId: course.orgId,
      courseId: course.id,
      allowed: false,
      entitlement,
      qualification: null,
      authorization: null,
      reason: "missing_qualification",
      developmentRecommendation: developmentRecommendation(course, "build_qualification"),
    };
  }

  const scopeQualification = educatorState.qualifications.find((qualification) => qualificationSupportsCourse(qualification, course)) ?? null;
  if (!scopeQualification) {
    return {
      contractVersion: "1",
      userId,
      organizationId: course.orgId,
      courseId: course.id,
      allowed: false,
      entitlement,
      qualification: educatorState.qualifications[0] ?? null,
      authorization: null,
      reason: "qualification_scope_mismatch",
      developmentRecommendation: developmentRecommendation(course, "extend_level_scope"),
    };
  }

  const courseAuthorization = educatorState.linked.find(({ authorization, qualification }) =>
    qualification.id === scopeQualification.id && courseMatchesAuthorization(course, authorization));
  if (!courseAuthorization) {
    const hasOrganizationGrant = educatorState.authorizations.some((authorization) => authorization.organizationId === course.orgId);
    return {
      contractVersion: "1",
      userId,
      organizationId: course.orgId,
      courseId: course.id,
      allowed: false,
      entitlement,
      qualification: scopeQualification,
      authorization: null,
      reason: hasOrganizationGrant ? "authorization_scope_mismatch" : "missing_teaching_authorization",
      developmentRecommendation: developmentRecommendation(course, "obtain_teaching_authorization"),
    };
  }

  return {
    contractVersion: "1",
    userId,
    organizationId: course.orgId,
    courseId: course.id,
    allowed: true,
    entitlement,
    qualification: courseAuthorization.qualification,
    authorization: courseAuthorization.authorization,
    reason: "authorized",
  };
}

const EDUCATOR_CEFR_RANK: Record<EducatorLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

/**
 * Pure dual-axis evaluator enforcing B2+ verified CEFR strictly for English-teaching
 * certification and Lurexa Guided rosters, while permitting B1+ educators to pursue
 * T1-T2 pedagogy micro-credentials.
 */
export function evaluateGuidedRosterEligibilityFromProfile(input: {
  userId: string;
  verifiedCefrLevel?: EducatorLevel | null;
  suspended?: boolean;
}): GuidedRosterEligibilityV1 {
  const verifiedCefrLevel = input.verifiedCefrLevel ?? null;
  if (input.suspended) {
    return {
      contractVersion: "1",
      userId: input.userId,
      verifiedCefrLevel,
      eligibleForGuidedRoster: false,
      eligibleForT1T2PedagogyMicroCredentials: false,
      reason: "suspended_educator",
      note: "Educator status is suspended; Guided roster and credential progression are paused.",
    };
  }
  if (!verifiedCefrLevel) {
    return {
      contractVersion: "1",
      userId: input.userId,
      verifiedCefrLevel: null,
      eligibleForGuidedRoster: false,
      eligibleForT1T2PedagogyMicroCredentials: false,
      reason: "missing_verified_cefr",
      note: "Complete a verified CEFR assessment. B1+ unlocks T1-T2 pedagogy micro-credentials; B2+ is required for Lurexa Guided rosters.",
    };
  }

  const rank = EDUCATOR_CEFR_RANK[verifiedCefrLevel];
  const eligibleForT1T2 = rank >= EDUCATOR_CEFR_RANK.B1;
  const eligibleForGuidedRoster = rank >= EDUCATOR_CEFR_RANK.B2;

  return {
    contractVersion: "1",
    userId: input.userId,
    verifiedCefrLevel,
    eligibleForGuidedRoster,
    eligibleForT1T2PedagogyMicroCredentials: eligibleForT1T2,
    reason: eligibleForGuidedRoster ? "eligible" : "cefr_below_b2_for_guided_roster",
    note: eligibleForGuidedRoster
      ? "Verified B2+ CEFR satisfies both T1-T2 pedagogy micro-credentials and Lurexa Guided roster language eligibility."
      : eligibleForT1T2
        ? "Verified B1 CEFR unlocks T1-T2 pedagogy micro-credentials. B2+ verified CEFR is strictly required for English-teaching certification and Lurexa Guided rosters."
        : "Verified CEFR must reach B1+ for T1-T2 pedagogy micro-credentials and B2+ for Lurexa Guided rosters.",
  };
}

export async function getGuidedRosterEligibility(userId: string): Promise<GuidedRosterEligibilityV1> {
  const [profileDoc, suspended] = await Promise.all([
    getServerFirestore().collection("educatorProfiles").doc(userId).get(),
    hasSuspendedEducatorStatus(userId),
  ]);
  const rawLevel = profileDoc.exists ? profileDoc.data()?.verifiedCefrLevel : null;
  const verifiedCefrLevel =
    typeof rawLevel === "string" && rawLevel in EDUCATOR_CEFR_RANK
      ? (rawLevel as EducatorLevel)
      : null;
  return evaluateGuidedRosterEligibilityFromProfile({
    userId,
    verifiedCefrLevel,
    suspended,
  });
}
