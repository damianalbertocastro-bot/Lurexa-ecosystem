import { randomBytes } from "node:crypto";
import type {
  AgeEligibilityEvaluation,
  AgeTier,
  ConsentVerificationMethod,
  GuardianConsentRecord,
  GuardianConsentStatus,
  SchoolDpaRecord,
} from "@lurexa/types";
import { getServerFirestore } from "../firebase-admin.server";

const DOB_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_AGE_YEARS = 120;

export class MinorGovernanceError extends Error {
  public readonly statusCode: 400 | 403;
  public readonly code: string;

  constructor(message: string, options: { statusCode: 400 | 403; code: string }) {
    super(message);
    this.name = "MinorGovernanceError";
    this.statusCode = options.statusCode;
    this.code = options.code;
  }
}

export interface MinorGovernanceDocSnapshot {
  exists: boolean;
  id?: string;
  data(): Record<string, unknown> | undefined;
}

export interface MinorGovernanceDocRef {
  id?: string;
  get(): Promise<MinorGovernanceDocSnapshot>;
  set(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<unknown>;
}

export interface MinorGovernanceFirestoreLike {
  collection(name: string): {
    doc(id: string): MinorGovernanceDocRef;
    where(field: string, op: string, value: unknown): {
      get(): Promise<{
        empty: boolean;
        docs: Array<{ id: string; ref?: MinorGovernanceDocRef; data(): Record<string, unknown> }>;
      }>;
    };
  };
}

function getDb(override?: MinorGovernanceFirestoreLike): MinorGovernanceFirestoreLike {
  return override ?? (getServerFirestore() as unknown as MinorGovernanceFirestoreLike);
}

/**
 * Strictly validates YYYY-MM-DD calendar date and computes completed whole years as of `now` (UTC).
 */
export function calculateAgeYearsFromDob(dateOfBirthIso: string, now: Date = new Date()): number {
  const trimmed = dateOfBirthIso.trim();
  const match = DOB_REGEX.exec(trimmed);
  if (!match) {
    throw new MinorGovernanceError("Date of birth must be formatted as YYYY-MM-DD.", {
      statusCode: 400,
      code: "invalid_dob",
    });
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new MinorGovernanceError("Date of birth is not a valid calendar date.", {
      statusCode: 400,
      code: "invalid_dob",
    });
  }

  const dobDate = new Date(Date.UTC(year, month - 1, day));
  if (
    dobDate.getUTCFullYear() !== year
    || dobDate.getUTCMonth() !== month - 1
    || dobDate.getUTCDate() !== day
  ) {
    throw new MinorGovernanceError("Date of birth is not a valid calendar date.", {
      statusCode: 400,
      code: "invalid_dob",
    });
  }

  const nowYear = now.getUTCFullYear();
  const nowMonth = now.getUTCMonth() + 1;
  const nowDay = now.getUTCDate();

  if (dobDate.getTime() > Date.UTC(nowYear, nowMonth - 1, nowDay)) {
    throw new MinorGovernanceError("Date of birth cannot be in the future.", {
      statusCode: 400,
      code: "invalid_dob",
    });
  }

  let age = nowYear - year;
  if (nowMonth < month || (nowMonth === month && nowDay < day)) {
    age -= 1;
  }

  if (age < 0 || age > MAX_AGE_YEARS) {
    throw new MinorGovernanceError("Date of birth is outside supported bounds.", {
      statusCode: 400,
      code: "invalid_dob",
    });
  }

  return age;
}

export function classifyAgeTier(ageYears: number): AgeTier {
  if (ageYears < 10) return "blocked_under_10";
  if (ageYears <= 15) return "minor_10_15";
  if (ageYears <= 17) return "minor_16_17";
  return "adult_18_plus";
}

function isSchoolDpaCurrentlyActive(dpa: Partial<SchoolDpaRecord>, ageYears: number, now: Date): boolean {
  if (dpa.status !== "active") return false;
  if (typeof dpa.expiresAt === "string") {
    const expMs = Date.parse(dpa.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= now.getTime()) return false;
  } else {
    return false;
  }
  const minAge = typeof dpa.minAgeYears === "number" ? dpa.minAgeYears : 10;
  const maxAge = typeof dpa.maxAgeYears === "number" ? dpa.maxAgeYears : 17;
  return ageYears >= minAge && ageYears <= maxAge;
}

export function evaluateMinorEligibility(input: {
  ageYears: number;
  guardianConsents?: Array<Partial<GuardianConsentRecord> & { id?: string }>;
  schoolDpas?: Array<Partial<SchoolDpaRecord> & { id?: string }>;
  now?: Date;
}): AgeEligibilityEvaluation {
  const now = input.now ?? new Date();
  const ageTier = classifyAgeTier(input.ageYears);
  const consents = input.guardianConsents ?? [];
  const dpas = input.schoolDpas ?? [];

  if (ageTier === "blocked_under_10") {
    return {
      ageYears: input.ageYears,
      ageTier,
      isMinor: true,
      minorSafetyMode: true,
      canActivateFree: false,
      canPurchasePaid: false,
      consentStatus: "blocked",
      reason: "Lurexa accounts are not available for children under 10 years old.",
    };
  }

  if (ageTier === "adult_18_plus") {
    return {
      ageYears: input.ageYears,
      ageTier,
      isMinor: false,
      minorSafetyMode: false,
      canActivateFree: true,
      canPurchasePaid: true,
      consentStatus: "not_required",
    };
  }

  const activeDpa = dpas.find((dpa) => isSchoolDpaCurrentlyActive(dpa, input.ageYears, now));
  const verifiedConsent = consents.find(
    (consent) => consent.status === "verified" && consent.guardianConfirmed18Plus === true,
  );
  const verifiedPaidConsent = consents.find(
    (consent) =>
      consent.status === "verified"
      && consent.guardianConfirmed18Plus === true
      && consent.scope === "paid_and_free",
  );
  const hasPendingConsent = consents.some((consent) => consent.status === "pending");
  const hasRevokedConsent = consents.some((consent) => consent.status === "revoked");

  const hasConsentOrDpa = Boolean(activeDpa || verifiedConsent);
  const canPurchasePaid = Boolean(
    (activeDpa && activeDpa.allowsPaidTiers !== false)
    || verifiedPaidConsent,
  );

  let consentStatus: GuardianConsentStatus;
  if (hasConsentOrDpa) {
    consentStatus = "verified";
  } else if (hasPendingConsent) {
    consentStatus = "pending";
  } else if (hasRevokedConsent) {
    consentStatus = "revoked";
  } else {
    consentStatus = "pending";
  }

  if (ageTier === "minor_10_15") {
    return {
      ageYears: input.ageYears,
      ageTier,
      isMinor: true,
      minorSafetyMode: true,
      canActivateFree: hasConsentOrDpa,
      canPurchasePaid,
      consentStatus,
      ...(verifiedConsent?.id ? { matchedGuardianConsentId: verifiedConsent.id } : {}),
      ...(activeDpa?.id ? { matchedSchoolDpaId: activeDpa.id } : {}),
      ...(!hasConsentOrDpa
        ? { reason: "Learners aged 10–15 require an active School DPA or verified 18+ parent/guardian consent before account activation." }
        : !canPurchasePaid
          ? { reason: "Paid tiers for learners aged 10–15 require verified 18+ guardian consent covering paid tiers or an active School DPA." }
          : {}),
    };
  }

  // minor_16_17: free Basic self-initiation allowed under minor-safe guardrails; guardian/DPA required for paid tiers.
  return {
    ageYears: input.ageYears,
    ageTier,
    isMinor: true,
    minorSafetyMode: true,
    canActivateFree: true,
    canPurchasePaid,
    consentStatus: canPurchasePaid ? "verified" : hasRevokedConsent && !verifiedConsent ? "revoked" : hasConsentOrDpa ? "verified" : "pending",
    ...(verifiedConsent?.id ? { matchedGuardianConsentId: verifiedConsent.id } : {}),
    ...(activeDpa?.id ? { matchedSchoolDpaId: activeDpa.id } : {}),
    ...(!canPurchasePaid
      ? { reason: "Learners aged 16–17 can self-initiate free Basic access, but require verified 18+ guardian consent or an active School DPA for paid tiers." }
      : {}),
  };
}

export async function resolveLearnerConsentContext(
  userId: string,
  options?: {
    dateOfBirthOverride?: string;
    organizationId?: string | null;
    now?: Date;
    databaseOverride?: MinorGovernanceFirestoreLike;
  },
): Promise<{
  dateOfBirth: string | null;
  userExists: boolean;
  userStatus: string;
  eligibility: AgeEligibilityEvaluation | null;
  guardianConsents: GuardianConsentRecord[];
  schoolDpas: SchoolDpaRecord[];
}> {
  const db = getDb(options?.databaseOverride);
  const now = options?.now ?? new Date();

  const userSnap = await db.collection("users").doc(userId).get();
  const userData = userSnap.exists ? (userSnap.data() ?? {}) : {};
  const userStatus = typeof userData.status === "string" ? userData.status.trim().toLowerCase() : "active";

  const storedDob = typeof userData.dateOfBirth === "string" && userData.dateOfBirth.trim()
    ? userData.dateOfBirth.trim()
    : null;
  const effectiveDob = storedDob ?? (options?.dateOfBirthOverride?.trim() || null);

  const consentsSnap = await db.collection("guardian_consents").where("learnerId", "==", userId).get();
  const guardianConsents = consentsSnap.docs.map((doc) => ({
    ...(doc.data() as unknown as GuardianConsentRecord),
    id: (doc.data().id as string | undefined) ?? doc.id,
  }));

  const orgIds = new Set<string>();
  const userOrgId = typeof userData.organizationId === "string" ? userData.organizationId.trim() : "";
  if (userOrgId && userOrgId !== "individual" && userOrgId !== "lurexa-self-paced") {
    orgIds.add(userOrgId);
  }
  const extraOrgId = options?.organizationId?.trim();
  if (extraOrgId && extraOrgId !== "individual" && extraOrgId !== "lurexa-self-paced") {
    orgIds.add(extraOrgId);
  }

  const schoolDpas: SchoolDpaRecord[] = [];
  for (const orgId of orgIds) {
    const dpaSnap = await db.collection("school_dpa_records").where("organizationId", "==", orgId).get();
    for (const doc of dpaSnap.docs) {
      schoolDpas.push({
        ...(doc.data() as unknown as SchoolDpaRecord),
        id: (doc.data().id as string | undefined) ?? doc.id,
      });
    }
  }

  if (!effectiveDob) {
    return {
      dateOfBirth: null,
      userExists: userSnap.exists,
      userStatus,
      eligibility: null,
      guardianConsents,
      schoolDpas,
    };
  }

  const ageYears = calculateAgeYearsFromDob(effectiveDob, now);
  const eligibility = evaluateMinorEligibility({
    ageYears,
    guardianConsents,
    schoolDpas,
    now,
  });

  return {
    dateOfBirth: effectiveDob,
    userExists: userSnap.exists,
    userStatus,
    eligibility,
    guardianConsents,
    schoolDpas,
  };
}

export async function assertPaidCheckoutEligibility(input: {
  userId: string;
  dateOfBirth?: string;
  organizationId?: string | null;
  now?: Date;
  databaseOverride?: MinorGovernanceFirestoreLike;
}): Promise<AgeEligibilityEvaluation> {
  const db = getDb(input.databaseOverride);
  const now = input.now ?? new Date();
  const context = await resolveLearnerConsentContext(input.userId, {
    dateOfBirthOverride: input.dateOfBirth,
    organizationId: input.organizationId,
    now,
    databaseOverride: db,
  });

  // Never allow overwriting an already-stored dateOfBirth on paid checkout.
  const userRef = db.collection("users").doc(input.userId);
  const userSnap = await userRef.get();
  const existingStoredDob = userSnap.exists && typeof userSnap.data()?.dateOfBirth === "string"
    ? String(userSnap.data()?.dateOfBirth).trim()
    : "";

  if (!context.dateOfBirth || !context.eligibility) {
    throw new MinorGovernanceError(
      "Age verification (date of birth) is required before completing a paid checkout.",
      { statusCode: 403, code: "age_verification_required" },
    );
  }

  if (existingStoredDob && input.dateOfBirth && input.dateOfBirth.trim() !== existingStoredDob) {
    throw new MinorGovernanceError(
      "Date of birth is already verified on this account and cannot be altered during checkout.",
      { statusCode: 403, code: "dob_immutable" },
    );
  }

  // Persist first-time DOB submission alongside computed non-privileged projection
  if (!existingStoredDob && input.dateOfBirth) {
    const { eligibility } = context;
    const birthYear = Number(context.dateOfBirth.slice(0, 4));
    await userRef.set(
      {
        dateOfBirth: context.dateOfBirth,
        birthYear,
        ageTier: eligibility.ageTier,
        isMinor: eligibility.isMinor,
        minorSafetyMode: eligibility.minorSafetyMode,
        guardianConsentStatus: eligibility.consentStatus,
        paidCheckoutEligible: eligibility.canPurchasePaid,
        ageVerifiedAt: now.toISOString(),
        ...(eligibility.matchedGuardianConsentId ? { guardianConsentId: eligibility.matchedGuardianConsentId } : {}),
        ...(eligibility.matchedSchoolDpaId ? { schoolDpaId: eligibility.matchedSchoolDpaId } : {}),
        updatedAt: now.toISOString(),
      },
      { merge: true },
    );
  }

  const { eligibility } = context;
  if (eligibility.ageTier === "blocked_under_10") {
    throw new MinorGovernanceError(
      eligibility.reason ?? "Accounts for children under 10 years old are blocked.",
      { statusCode: 403, code: "age_blocked_under_10" },
    );
  }

  if (!eligibility.canPurchasePaid) {
    throw new MinorGovernanceError(
      eligibility.reason ?? "Verified 18+ guardian consent or an active School DPA is required for paid tiers.",
      {
        statusCode: 403,
        code: eligibility.ageTier === "minor_10_15"
          ? "guardian_consent_required_10_15"
          : "guardian_consent_required_paid_16_17",
      },
    );
  }

  return eligibility;
}

async function writeGovernanceAuditEvent(
  db: MinorGovernanceFirestoreLike,
  input: {
    eventType: string;
    actorId: string;
    targetId: string;
    metadata: Record<string, unknown>;
    nowIso: string;
  },
): Promise<void> {
  const id = `audit_gov_${Date.now()}_${randomBytes(4).toString("hex")}`;
  await db.collection("audit-events").doc(id).set({
    id,
    eventType: input.eventType,
    actorId: input.actorId,
    targetId: input.targetId,
    occurredAt: input.nowIso,
    source: "core_minor_governance",
    metadata: input.metadata,
  });
}

async function syncLearnerMinorProjection(
  db: MinorGovernanceFirestoreLike,
  learnerId: string,
  now: Date,
): Promise<AgeEligibilityEvaluation | null> {
  const context = await resolveLearnerConsentContext(learnerId, { now, databaseOverride: db });
  if (!context.eligibility) return null;

  const { eligibility } = context;
  const userRef = db.collection("users").doc(learnerId);
  const currentStatus = context.userStatus;
  let nextStatus = currentStatus;
  if (eligibility.ageTier === "blocked_under_10") {
    nextStatus = "suspended";
  } else if (eligibility.ageTier === "minor_10_15") {
    if (eligibility.canActivateFree && currentStatus === "pending_guardian_consent") {
      nextStatus = "active";
    } else if (!eligibility.canActivateFree && currentStatus !== "suspended" && currentStatus !== "deleted") {
      nextStatus = "pending_guardian_consent";
    }
  }

  await userRef.set(
    {
      ageTier: eligibility.ageTier,
      isMinor: eligibility.isMinor,
      minorSafetyMode: eligibility.minorSafetyMode,
      guardianConsentStatus: eligibility.consentStatus,
      paidCheckoutEligible: eligibility.canPurchasePaid,
      status: nextStatus,
      ...(eligibility.matchedGuardianConsentId ? { guardianConsentId: eligibility.matchedGuardianConsentId } : {}),
      ...(eligibility.matchedSchoolDpaId ? { schoolDpaId: eligibility.matchedSchoolDpaId } : {}),
      updatedAt: now.toISOString(),
    },
    { merge: true },
  );

  return eligibility;
}

export async function recordGuardianConsent(
  input: {
    learnerId: string;
    guardianName: string;
    guardianEmail: string;
    guardianRelationship?: string;
    guardianConfirmed18Plus: boolean;
    scope: "free_only" | "paid_and_free";
    status?: "pending" | "verified";
    verificationMethod: ConsentVerificationMethod;
    evidenceRef?: string;
    organizationId?: string;
    adminActorId: string;
    now?: Date;
    databaseOverride?: MinorGovernanceFirestoreLike;
  },
): Promise<GuardianConsentRecord> {
  const db = getDb(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const status = input.status ?? "verified";

  if (status === "verified" && input.guardianConfirmed18Plus !== true) {
    throw new MinorGovernanceError(
      "Verified guardian consent requires confirmation that the parent or legal guardian is 18 or older.",
      { statusCode: 400, code: "guardian_age_confirmation_required" },
    );
  }

  const id = `gc_${input.learnerId}_${randomBytes(4).toString("hex")}`;
  const record: GuardianConsentRecord = {
    id,
    learnerId: input.learnerId.trim(),
    guardianName: input.guardianName.trim(),
    guardianEmail: input.guardianEmail.trim().toLowerCase(),
    ...(input.guardianRelationship?.trim() ? { guardianRelationship: input.guardianRelationship.trim() } : {}),
    guardianConfirmed18Plus: input.guardianConfirmed18Plus,
    scope: input.scope,
    status,
    verificationMethod: input.verificationMethod,
    ...(input.evidenceRef?.trim() ? { evidenceRef: input.evidenceRef.trim() } : {}),
    ...(input.organizationId?.trim() ? { organizationId: input.organizationId.trim() } : {}),
    ...(status === "verified" ? { verifiedByAdminId: input.adminActorId, verifiedAt: nowIso } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await db.collection("guardian_consents").doc(id).set(record as unknown as Record<string, unknown>);
  await syncLearnerMinorProjection(db, record.learnerId, now);
  await writeGovernanceAuditEvent(db, {
    eventType: status === "verified" ? "minor.guardian_consent_verified" : "minor.guardian_consent_pending",
    actorId: input.adminActorId,
    targetId: record.learnerId,
    metadata: { consentId: id, scope: record.scope, verificationMethod: record.verificationMethod },
    nowIso,
  });

  return record;
}

export async function revokeGuardianConsent(input: {
  consentId: string;
  adminActorId: string;
  reason?: string;
  now?: Date;
  databaseOverride?: MinorGovernanceFirestoreLike;
}): Promise<GuardianConsentRecord> {
  const db = getDb(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const ref = db.collection("guardian_consents").doc(input.consentId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new MinorGovernanceError("Guardian consent record was not found.", {
      statusCode: 400,
      code: "consent_not_found",
    });
  }

  const existing = snap.data() as unknown as GuardianConsentRecord;
  const updated: GuardianConsentRecord = {
    ...existing,
    status: "revoked",
    revokedAt: nowIso,
    ...(input.reason?.trim() ? { revocationReason: input.reason.trim() } : {}),
    updatedAt: nowIso,
  };
  await ref.set(updated as unknown as Record<string, unknown>, { merge: true });
  await syncLearnerMinorProjection(db, existing.learnerId, now);
  await writeGovernanceAuditEvent(db, {
    eventType: "minor.guardian_consent_revoked",
    actorId: input.adminActorId,
    targetId: existing.learnerId,
    metadata: { consentId: existing.id, reason: input.reason?.trim() || null },
    nowIso,
  });
  return updated;
}

export async function recordSchoolDpa(input: {
  organizationId: string;
  schoolName: string;
  signatoryName: string;
  signatoryEmail: string;
  signatoryRole?: string;
  documentRef: string;
  minAgeYears?: number;
  maxAgeYears?: number;
  allowsPaidTiers?: boolean;
  signedAt: string;
  expiresAt: string;
  adminActorId: string;
  now?: Date;
  databaseOverride?: MinorGovernanceFirestoreLike;
}): Promise<SchoolDpaRecord> {
  const db = getDb(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const expMs = Date.parse(input.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= now.getTime()) {
    throw new MinorGovernanceError("School DPA expiresAt must be a valid future ISO timestamp.", {
      statusCode: 400,
      code: "invalid_dpa_expiration",
    });
  }

  const minAgeYears = input.minAgeYears ?? 10;
  const maxAgeYears = input.maxAgeYears ?? 17;
  if (minAgeYears < 10 || maxAgeYears > 17 || minAgeYears > maxAgeYears) {
    throw new MinorGovernanceError("School DPA age range must stay within 10–17 years old.", {
      statusCode: 400,
      code: "invalid_dpa_age_range",
    });
  }

  const id = `dpa_${input.organizationId.trim()}_${randomBytes(4).toString("hex")}`;
  const record: SchoolDpaRecord = {
    id,
    organizationId: input.organizationId.trim(),
    schoolName: input.schoolName.trim(),
    signatoryName: input.signatoryName.trim(),
    signatoryEmail: input.signatoryEmail.trim().toLowerCase(),
    ...(input.signatoryRole?.trim() ? { signatoryRole: input.signatoryRole.trim() } : {}),
    documentRef: input.documentRef.trim(),
    minAgeYears,
    maxAgeYears,
    allowsPaidTiers: input.allowsPaidTiers !== false,
    status: "active",
    signedAt: input.signedAt,
    expiresAt: input.expiresAt,
    recordedByAdminId: input.adminActorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await db.collection("school_dpa_records").doc(id).set(record as unknown as Record<string, unknown>);
  await db.collection("organizations").doc(record.organizationId).set(
    {
      schoolDpaStatus: "active",
      schoolDpaId: id,
      schoolDpaSignedAt: record.signedAt,
      minorsAuthorized: true,
      updatedAt: nowIso,
    },
    { merge: true },
  );
  await writeGovernanceAuditEvent(db, {
    eventType: "minor.school_dpa_recorded",
    actorId: input.adminActorId,
    targetId: record.organizationId,
    metadata: { dpaId: id, expiresAt: record.expiresAt, allowsPaidTiers: record.allowsPaidTiers },
    nowIso,
  });

  return record;
}

export async function revokeSchoolDpa(input: {
  dpaId: string;
  adminActorId: string;
  reason?: string;
  now?: Date;
  databaseOverride?: MinorGovernanceFirestoreLike;
}): Promise<SchoolDpaRecord> {
  const db = getDb(input.databaseOverride);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const ref = db.collection("school_dpa_records").doc(input.dpaId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new MinorGovernanceError("School DPA record was not found.", {
      statusCode: 400,
      code: "dpa_not_found",
    });
  }
  const existing = snap.data() as unknown as SchoolDpaRecord;
  const updated: SchoolDpaRecord = {
    ...existing,
    status: "revoked",
    revokedAt: nowIso,
    ...(input.reason?.trim() ? { revocationReason: input.reason.trim() } : {}),
    updatedAt: nowIso,
  };
  await ref.set(updated as unknown as Record<string, unknown>, { merge: true });
  await db.collection("organizations").doc(existing.organizationId).set(
    {
      schoolDpaStatus: "revoked",
      minorsAuthorized: false,
      updatedAt: nowIso,
    },
    { merge: true },
  );
  await writeGovernanceAuditEvent(db, {
    eventType: "minor.school_dpa_revoked",
    actorId: input.adminActorId,
    targetId: existing.organizationId,
    metadata: { dpaId: existing.id, reason: input.reason?.trim() || null },
    nowIso,
  });
  return updated;
}
