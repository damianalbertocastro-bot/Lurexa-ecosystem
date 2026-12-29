import type { SubscriptionTier } from "./subscription";

export type UserRole = "student" | "teacher" | "admin" | "super_admin" | "author";

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  defaultOrgId?: string;
  createdAt: string; // ISO String
  updatedAt: string;
}

export type PricingPlan = "free" | "basic" | "pro" | "business";

export interface Organization {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  plan: PricingPlan;
  settings: {
    allowSelfRegistration: boolean;
    aiQueryLimitPerStudent: number;
    offlineSyncEnabled: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export type MemberRole = "owner" | "admin" | "teacher" | "student";

export interface OrganizationMember {
  id: string;
  orgId: string;
  userId: string;
  role: MemberRole;
  invitationId?: string;
  joinedAt: string;
}

export interface Invitation {
  id: string;
  orgId: string;
  email: string;
  role: MemberRole;
  code: string;
  expiresAt: string;
  expiresAtMillis: number;
  usedAt?: string | null;
}

export type PrimaryLearningGoal = "academic" | "career" | "daily_conversation";
export type PreferredAccentDialect = "general_american" | "dominican" | "british" | "neutral_international";

export type SupportedLocale = "en" | "es" | "fr";

export type AgeTier =
  | "blocked_under_10"
  | "minor_10_15"
  | "minor_16_17"
  | "adult_18_plus";

export type GuardianConsentStatus =
  | "not_required"
  | "pending"
  | "verified"
  | "revoked"
  | "blocked";

export type ConsentVerificationMethod =
  | "guardian_written_form"
  | "guardian_whatsapp_verified"
  | "guardian_email_verified"
  | "school_dpa"
  | "admin_manual_review";

export interface GuardianConsentRecord {
  id: string;
  learnerId: string;
  guardianName: string;
  guardianEmail: string;
  guardianRelationship?: string;
  guardianConfirmed18Plus: boolean;
  scope: "free_only" | "paid_and_free";
  status: "pending" | "verified" | "revoked";
  verificationMethod: ConsentVerificationMethod;
  evidenceRef?: string;
  organizationId?: string;
  verifiedByAdminId?: string;
  verifiedAt?: string;
  revokedAt?: string;
  revocationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolDpaRecord {
  id: string;
  organizationId: string;
  schoolName: string;
  signatoryName: string;
  signatoryEmail: string;
  signatoryRole?: string;
  documentRef: string;
  minAgeYears: number;
  maxAgeYears: number;
  allowsPaidTiers: boolean;
  status: "active" | "revoked" | "expired";
  signedAt: string;
  expiresAt: string;
  recordedByAdminId?: string;
  revokedAt?: string;
  revocationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgeEligibilityEvaluation {
  ageYears: number;
  ageTier: AgeTier;
  isMinor: boolean;
  minorSafetyMode: boolean;
  canActivateFree: boolean;
  canPurchasePaid: boolean;
  consentStatus: GuardianConsentStatus;
  matchedGuardianConsentId?: string;
  matchedSchoolDpaId?: string;
  reason?: string;
}

export interface UserProfileDetails {
  id: string;
  email: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  headline?: string;
  targetCefrLevel?: string;
  primaryGoal?: PrimaryLearningGoal | string;
  preferredAccent?: PreferredAccentDialect | string;
  interests?: string[];
  nativeLanguage?: string;
  preferredLocale?: SupportedLocale;
  dailyTargetMinutes?: number;
  role?: UserRole;
  subscriptionTier?: SubscriptionTier;
  organizationId?: string;
  status?: string;
  ageTier?: AgeTier;
  isMinor?: boolean;
  guardianConsentStatus?: GuardianConsentStatus;
  minorSafetyMode?: boolean;
  paidCheckoutEligible?: boolean;
  unlockedModules?: string[];
  trialUsageLimits?: {
    maxAiTurns: number;
    maxVoiceMinutes: number;
  };
  createdAt: string;
  updatedAt: string;
}
