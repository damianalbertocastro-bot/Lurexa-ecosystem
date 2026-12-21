import { CoursePlatformService, type AuthenticatedActor } from "../course-platform.server";

export type TeachActorScope = "evidence" | "assessment" | "approval";

export interface TrustedTeachActor {
  uid: string;
  email: string | null;
  role: string | null;
  isApprover: boolean;
  canReviewEvidence: boolean;
  canAssessEducators: boolean;
  teachReviewer: boolean;
  teachAssessor: boolean;
}

const APPROVER_ROLES = new Set(["super_admin", "admin", "superuser"]);

/**
 * Pure capability evaluator deriving Teach approval/review/assessment flags
 * strictly from verified Firebase custom claims.
 */
export function evaluateTeachActorCapabilities(actor: Pick<
  AuthenticatedActor,
  "uid" | "email" | "role" | "teachReviewer" | "teachAssessor"
>): TrustedTeachActor {
  const normalizedRole = typeof actor.role === "string" ? actor.role.trim().toLowerCase() : null;
  const isApprover = Boolean(normalizedRole && APPROVER_ROLES.has(normalizedRole));
  const teachReviewer = actor.teachReviewer === true;
  const teachAssessor = actor.teachAssessor === true;
  const canReviewEvidence = isApprover || normalizedRole === "reviewer" || teachReviewer;
  const canAssessEducators = isApprover || normalizedRole === "assessor" || teachAssessor;

  return {
    uid: actor.uid,
    email: actor.email ?? null,
    role: normalizedRole,
    isApprover,
    canReviewEvidence,
    canAssessEducators,
    teachReviewer,
    teachAssessor,
  };
}

export function assertTeachActorScope(
  actor: TrustedTeachActor,
  scope: TeachActorScope,
): void {
  if (scope === "evidence" && !actor.canReviewEvidence) {
    throw new Error("Trusted Teach reviewer access is required.");
  }
  if (scope === "assessment" && !actor.canAssessEducators) {
    throw new Error("Trusted Teach assessor access is required.");
  }
  if (scope === "approval" && !actor.isApprover) {
    throw new Error("Only superusers or platform admins can manage educator approvals.");
  }
}

/**
 * Authenticates via CoursePlatformService (Firebase Admin + WebCrypto fallback for Workers)
 * and authorizes the requested Teach governance scope using verified claims.
 */
export async function resolveTrustedTeachActor(
  authorization: string | null,
  scope: TeachActorScope,
): Promise<TrustedTeachActor> {
  const authenticated = await CoursePlatformService.authenticate(authorization);
  const resolved = evaluateTeachActorCapabilities(authenticated);
  assertTeachActorScope(resolved, scope);
  return resolved;
}
