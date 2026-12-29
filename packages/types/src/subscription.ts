/** Individual commercial tiers. Business is an organization-contract model, not an individual tier. */
export type CanonicalSubscriptionTier = "basic" | "plus" | "ultra";
export type LegacySubscriptionTier = "BASIC" | "PLUS" | "ULTRA";
export type SubscriptionTier = CanonicalSubscriptionTier | LegacySubscriptionTier;
export type TierIdentifier = "basic" | "plus" | "ultra" | "business";

export type CommercialPlanKey =
  | "basic"
  | "learn_plus"
  | "coach_plus"
  | "ultra"
  | "guided_pod"
  | "guided_1on1_tactical"
  | "guided_1on1_intensive"
  | "school_student_upgrade"
  | "teach_starter"
  | "teach_pro"
  | "business";

export type ProductEntryPoint =
  | "LEARN"
  | "COACH"
  | "TEACH"
  | "ADMIN"
  | "STUDIO"
  | "INSIGHT";

export type BusinessCapability =
  | "live_streaming"
  | "premium_voice"
  | "cross_product_sync"
  | "offline_learning"
  | "capstone_evaluation"
  | "groups"
  | "assignments"
  | "analytics"
  | "reporting"
  | "role_management"
  | "audit"
  | "sso"
  | "data_export"
  | "teacher_admin_management"
  | "custom_curriculum"
  | "studio_authoring"
  | "branding"
  | "integrations";

export type BusinessProduct =
  | "LEARN"
  | "COACH"
  | "TEACH"
  | "ADMIN"
  | "INSIGHT"
  | "STUDIO";

export type EntitlementCapability =
  | "curriculum_access"
  | "coach_access"
  | "live_streaming"
  | "premium_voice"
  | "cross_product_sync"
  | "offline_learning"
  | "capstone_evaluation"
  | "teach_starter_access"
  | "teach_pro_access"
  | "teach_simulator"
  | "educator_teach_grant"
  | "career_tracks_full"
  | "career_tracks_coach_bpo_hospitality"
  | "groups"
  | "assignments"
  | "analytics"
  | "reporting"
  | "role_management"
  | "audit"
  | "sso"
  | "data_export"
  | "teacher_admin_management"
  | "custom_curriculum"
  | "studio_authoring"
  | "branding"
  | "integrations";

export interface ResolvedEntitlements {
  product: ProductEntryPoint;
  capabilities: EntitlementCapability[];
  monthlyAiTurns: number;
  monthlyVoiceMinutes: number;
  monthlyLiveVoiceMinutes?: number;
  chirp3HdVoiceMinutes?: number;
  offlineModulesAllowed: number;
  streamingAudioEnabled: boolean;
  allowCrossProductSync?: boolean;
  planKey?: CommercialPlanKey;
  source: "individual_tier" | "business_contract";
}

export interface BusinessUsageAllowance {
  monthlyAiTurns: number;
  monthlyVoiceMinutes: number;
  monthlyLiveVoiceMinutes?: number;
  chirp3HdVoiceMinutes?: number;
  learnerOrSeatAllowance?: number;
  perSeatMonthlyAiTurns?: number;
  perSeatMonthlyVoiceMinutes?: number;
  perSeatMonthlyLiveVoiceMinutes?: number;
}

export interface BusinessUsageRecord {
  organizationId: string;
  learnerId?: string;
  periodStart: string;
  periodEnd: string;
  aiTurnsUsed: number;
  voiceMinutesUsed: number;
}

export interface BusinessContract {
  model: "organization_contract";
  targetMarket: "small_medium";
  productAccess: BusinessProduct[];
  learnerOrSeatAllowance?: number;
  usageModel: "pooled_with_optional_individual_limits";
  capabilities: BusinessCapability[];
  support: "negotiated";
  customization: Array<
    "custom_curriculum" | "studio_authoring" | "branding" | "integrations"
  >;
  pricing: "contract_quote";
  usageAllowance?: BusinessUsageAllowance;
}

export interface PlanQuotas {
  maxAiTurns: number;
  maxVoiceMinutes: number;
  allowCrossProductSync: boolean;
  allowCapstones: boolean;
  allowOfflineCaching: boolean;
  tier?: SubscriptionTier;
  monthlyAiTurns: number;
  monthlyVoiceMinutes: number;
  monthlyLiveVoiceMinutes?: number;
  chirp3HdVoiceMinutes?: number;
  offlineModulesAllowed: number;
  streamingAudioEnabled: boolean;
  universalLearnerModelSync: boolean;
  cohortAnalyticsEnabled: boolean;
  premiumVoiceProducts?: ProductEntryPoint[];
}

const BASIC_QUOTAS: PlanQuotas = {
  tier: "basic",
  maxAiTurns: 40,
  maxVoiceMinutes: 25,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: false,
  monthlyAiTurns: 40,
  monthlyVoiceMinutes: 25,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 0,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: [],
};

const LEARN_PLUS_QUOTAS: PlanQuotas = {
  tier: "plus",
  maxAiTurns: 1000,
  maxVoiceMinutes: 60,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: true,
  monthlyAiTurns: 1000,
  monthlyVoiceMinutes: 60,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 1,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: [],
};

const COACH_PLUS_QUOTAS: PlanQuotas = {
  tier: "plus",
  maxAiTurns: 300,
  maxVoiceMinutes: 180,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: false,
  monthlyAiTurns: 300,
  monthlyVoiceMinutes: 180,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 180,
  offlineModulesAllowed: 0,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: ["COACH"],
};

/** Legacy Plus compatibility entry preserving monotonic basic < plus < ultra invariants. */
const PLUS_QUOTAS: PlanQuotas = {
  tier: "plus",
  maxAiTurns: 1000,
  maxVoiceMinutes: 180,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: true,
  monthlyAiTurns: 1000,
  monthlyVoiceMinutes: 180,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 180,
  offlineModulesAllowed: 1,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: ["COACH"],
};

const ULTRA_QUOTAS: PlanQuotas = {
  tier: "ultra",
  maxAiTurns: 2500,
  maxVoiceMinutes: 360,
  allowCrossProductSync: true,
  allowCapstones: true,
  allowOfflineCaching: true,
  monthlyAiTurns: 2500,
  monthlyVoiceMinutes: 360,
  monthlyLiveVoiceMinutes: 60,
  chirp3HdVoiceMinutes: 180,
  offlineModulesAllowed: 999,
  streamingAudioEnabled: true,
  universalLearnerModelSync: true,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: ["COACH"],
};

const SCHOOL_STUDENT_UPGRADE_QUOTAS: PlanQuotas = {
  maxAiTurns: 1000,
  maxVoiceMinutes: 150,
  allowCrossProductSync: true,
  allowCapstones: false,
  allowOfflineCaching: true,
  monthlyAiTurns: 1000,
  monthlyVoiceMinutes: 150,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 999,
  streamingAudioEnabled: false,
  universalLearnerModelSync: true,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: [],
};

const TEACH_STARTER_QUOTAS: PlanQuotas = {
  maxAiTurns: 25,
  maxVoiceMinutes: 0,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: false,
  monthlyAiTurns: 25,
  monthlyVoiceMinutes: 0,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 0,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: [],
};

const TEACH_PRO_QUOTAS: PlanQuotas = {
  maxAiTurns: 1000,
  maxVoiceMinutes: 60,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: false,
  monthlyAiTurns: 1000,
  monthlyVoiceMinutes: 60,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 0,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: false,
  premiumVoiceProducts: [],
};

const BUSINESS_DEFAULT_QUOTAS: PlanQuotas = {
  maxAiTurns: 0,
  maxVoiceMinutes: 0,
  allowCrossProductSync: false,
  allowCapstones: false,
  allowOfflineCaching: false,
  monthlyAiTurns: 0,
  monthlyVoiceMinutes: 0,
  monthlyLiveVoiceMinutes: 0,
  chirp3HdVoiceMinutes: 0,
  offlineModulesAllowed: 0,
  streamingAudioEnabled: false,
  universalLearnerModelSync: false,
  cohortAnalyticsEnabled: true,
  premiumVoiceProducts: [],
};

export const V2_PLAN_QUOTAS: Record<CommercialPlanKey, PlanQuotas> = {
  basic: BASIC_QUOTAS,
  learn_plus: LEARN_PLUS_QUOTAS,
  coach_plus: COACH_PLUS_QUOTAS,
  ultra: ULTRA_QUOTAS,
  guided_pod: { ...ULTRA_QUOTAS },
  guided_1on1_tactical: { ...ULTRA_QUOTAS },
  guided_1on1_intensive: { ...ULTRA_QUOTAS },
  school_student_upgrade: SCHOOL_STUDENT_UPGRADE_QUOTAS,
  teach_starter: TEACH_STARTER_QUOTAS,
  teach_pro: TEACH_PRO_QUOTAS,
  business: BUSINESS_DEFAULT_QUOTAS,
};

export const DEFAULT_TIER_QUOTAS: Record<SubscriptionTier, PlanQuotas> = {
  basic: BASIC_QUOTAS,
  BASIC: { ...BASIC_QUOTAS, tier: "BASIC" },
  plus: PLUS_QUOTAS,
  PLUS: { ...PLUS_QUOTAS, tier: "PLUS" },
  ultra: ULTRA_QUOTAS,
  ULTRA: { ...ULTRA_QUOTAS, tier: "ULTRA" },
};

export interface TierPricingPlan {
  id: "basic" | "plus" | "ultra";
  name: string;
  badge: string;
  priceMonthly: number;
  billingPeriod: string;
  annualPriceMonthly?: number;
  description: string;
  features: string[];
  highlighted: boolean;
  ctaText: string;
  ctaHref: string;
}

export const LUREXA_PRICING_PLANS: Record<
  "basic" | "plus" | "ultra",
  TierPricingPlan
> = {
  basic: {
    id: "basic",
    name: "Lurexa Basic",
    badge: "STARTER",
    priceMonthly: 0,
    annualPriceMonthly: 0,
    billingPeriod: "/mo",
    description: "Core foundational lessons, placement, and intro speaking practice for individual learners.",
    features: [
      "English A1 Foundation trial modules",
      "Adaptive placement diagnostic",
      "40 AI tutor turns/mo",
      "25 voice minutes/mo (natural guided spoken playback)",
    ],
    highlighted: false,
    ctaText: "Get Started Free →",
    ctaHref: "/register?plan=basic",
  },
  plus: {
    id: "plus",
    name: "Lurexa Plus",
    badge: "MOST POPULAR",
    priceMonthly: 12.99,
    annualPriceMonthly: 10.83,
    billingPeriod: "/mo",
    description:
      "Dedicated single-product mastery: choose Learn Plus ($12.99/mo · RD$430/mo) or Coach Plus ($14.99/mo · RD$490/mo).",
    features: [
      "Learn Plus: 1,000 AI turns/mo, 60 Google Neural2 voice mins/mo & 1 offline module",
      "Coach Plus: 300 AI turns/mo, 180 Google Cloud TTS Chirp 3: HD voice mins/mo",
      "Coach Plus includes BPO & Hospitality speaking packs",
      "Targeted Dominican-to-English transfer remediation drills",
    ],
    highlighted: true,
    ctaText: "Choose Learn or Coach Plus →",
    ctaHref: "/register?plan=plus",
  },
  ultra: {
    id: "ultra",
    name: "Lurexa Ultra",
    badge: "ALL ACCESS",
    priceMonthly: 24.99,
    annualPriceMonthly: 20.83,
    billingPeriod: "/mo",
    description:
      "Full Learn + Coach access with all 6 Career Tracks, Google Cloud TTS Chirp 3: HD + Neural2, and Gemini Live real-time voice.",
    features: [
      "Full Learn + Coach access + all 6 Career & Industry Tracks",
      "2,500 AI turns/mo & 360 voice mins/mo (180m Chirp 3: HD + 180m Neural2)",
      "Up to 60 mins/mo Gemini Live real-time conversational voice",
      "Universal Learner Model: real-time Coach ↔ Learn error sync",
      "Unlimited offline module downloads & B1/B2 Capstone evaluation",
    ],
    highlighted: false,
    ctaText: "Upgrade to Ultra →",
    ctaHref: "/register?plan=ultra",
  },
};

export const V2_FX_DOP_PER_USD = 61.42;

export interface V2PppPricingEntry {
  planKey: CommercialPlanKey;
  name: string;
  products: ProductEntryPoint[];
  drMonthlyDop: number | null;
  drAnnualMonthlyDop: number | null;
  usMonthlyUsd: number | null;
  usAnnualMonthlyUsd: number | null;
  pricingModel: "free" | "subscription" | "institutional_addon" | "contract_quote";
  speechSummary: string;
  summary: string;
}

export const V2_PPP_PRICING_CATALOG: Record<CommercialPlanKey, V2PppPricingEntry> = {
  basic: {
    planKey: "basic",
    name: "Lurexa Basic",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 0,
    drAnnualMonthlyDop: 0,
    usMonthlyUsd: 0,
    usAnnualMonthlyUsd: 0,
    pricingModel: "free",
    speechSummary: "Google Cloud TTS Neural2 (25 mins/mo)",
    summary: "Free diagnostic placement, A1 trial modules, 40 AI turns/mo, and 25 Neural2 voice mins/mo.",
  },
  learn_plus: {
    planKey: "learn_plus",
    name: "Lurexa Learn Plus",
    products: ["LEARN"],
    drMonthlyDop: 430,
    drAnnualMonthlyDop: 358,
    usMonthlyUsd: 12.99,
    usAnnualMonthlyUsd: 10.83,
    pricingModel: "subscription",
    speechSummary: "Google Cloud TTS Neural2 (60 mins/mo)",
    summary: "Full structured A1–C2 Learn curriculum, 1,000 AI turns/mo, 60 Neural2 voice mins/mo, and 1 offline module.",
  },
  coach_plus: {
    planKey: "coach_plus",
    name: "Lurexa Coach Plus",
    products: ["COACH"],
    drMonthlyDop: 490,
    drAnnualMonthlyDop: 408,
    usMonthlyUsd: 14.99,
    usAnnualMonthlyUsd: 12.49,
    pricingModel: "subscription",
    speechSummary: "Google Cloud TTS Chirp 3: HD (180 mins/mo)",
    summary: "Full Coach speaking studio, 300 AI turns/mo, 180 Chirp 3: HD voice mins/mo, and BPO & Hospitality Coach packs.",
  },
  ultra: {
    planKey: "ultra",
    name: "Lurexa Ultra",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 800,
    drAnnualMonthlyDop: 667,
    usMonthlyUsd: 24.99,
    usAnnualMonthlyUsd: 20.83,
    pricingModel: "subscription",
    speechSummary: "180m Chirp 3: HD + 180m Neural2 + up to 60m/mo Gemini Live",
    summary: "Full Learn + Coach, all 6 Career Tracks, 2,500 AI turns/mo, 360 voice mins/mo, 60m Gemini Live, cross-product sync, and unlimited offline.",
  },
  guided_pod: {
    planKey: "guided_pod",
    name: "Lurexa Guided Pod",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 2400,
    drAnnualMonthlyDop: 2000,
    usMonthlyUsd: 59,
    usAnnualMonthlyUsd: 49,
    pricingModel: "subscription",
    speechSummary: "Full Ultra speech quotas + live small-group instructor pods",
    summary: "All Lurexa Ultra capabilities paired with weekly live small-group speaking pods.",
  },
  guided_1on1_tactical: {
    planKey: "guided_1on1_tactical",
    name: "Lurexa Guided 1-on-1 Tactical",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 4200,
    drAnnualMonthlyDop: 3500,
    usMonthlyUsd: 99,
    usAnnualMonthlyUsd: 82.5,
    pricingModel: "subscription",
    speechSummary: "Full Ultra speech quotas + 1-on-1 tactical human coaching",
    summary: "All Lurexa Ultra capabilities paired with scheduled 1-on-1 tactical human sessions.",
  },
  guided_1on1_intensive: {
    planKey: "guided_1on1_intensive",
    name: "Lurexa Guided 1-on-1 Intensive",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 7800,
    drAnnualMonthlyDop: 6500,
    usMonthlyUsd: 179,
    usAnnualMonthlyUsd: 149,
    pricingModel: "subscription",
    speechSummary: "Full Ultra speech quotas + intensive 1-on-1 human coaching",
    summary: "All Lurexa Ultra capabilities paired with high-frequency 1-on-1 human coaching.",
  },
  school_student_upgrade: {
    planKey: "school_student_upgrade",
    name: "School Student Upgrade",
    products: ["LEARN", "COACH"],
    drMonthlyDop: 300,
    drAnnualMonthlyDop: 250,
    usMonthlyUsd: null,
    usAnnualMonthlyUsd: null,
    pricingModel: "institutional_addon",
    speechSummary: "Google Cloud TTS Neural2 Cascaded (150 mins/mo; no Gemini Live)",
    summary: "Affordable DR student add-on: Learn + Coach, all 6 Career Tracks, cross-product sync, unlimited offline caching, 1,000 AI turns/mo, and 150 Neural2 voice mins/mo.",
  },
  teach_starter: {
    planKey: "teach_starter",
    name: "Lurexa Teach Starter",
    products: ["TEACH"],
    drMonthlyDop: 0,
    drAnnualMonthlyDop: 0,
    usMonthlyUsd: 0,
    usAnnualMonthlyUsd: 0,
    pricingModel: "free",
    speechSummary: "No paid speech allowance (25 AI simulator turns/mo)",
    summary: "Free educator entry tier for Lurexa Teach professional development and classroom simulator intro.",
  },
  teach_pro: {
    planKey: "teach_pro",
    name: "Lurexa Teach Pro",
    products: ["TEACH"],
    drMonthlyDop: 550,
    drAnnualMonthlyDop: 458,
    usMonthlyUsd: 14.99,
    usAnnualMonthlyUsd: 12.49,
    pricingModel: "subscription",
    speechSummary: "Google Cloud TTS Neural2 (60 mins/mo)",
    summary: "Full Lurexa Teach professional development, 1,000 AI turns/mo, 60 Neural2 voice mins/mo, and educator credential tracks.",
  },
  business: {
    planKey: "business",
    name: "Lurexa Business",
    products: ["LEARN", "COACH", "TEACH", "ADMIN", "INSIGHT", "STUDIO"],
    drMonthlyDop: null,
    drAnnualMonthlyDop: null,
    usMonthlyUsd: null,
    usAnnualMonthlyUsd: null,
    pricingModel: "contract_quote",
    speechSummary: "Pooled contract usage allowance",
    summary: "Institutional and workforce organization contracts with pooled usage, SSO, cohorts, analytics, and custom curricula.",
  },
};

export interface PlanPricing {
  tier: SubscriptionTier;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  targetProduct?: ProductEntryPoint;
  tagline: string;
  features: string[];
}

/**
 * Compatibility view over the canonical LUREXA_PRICING_PLANS definition above.
 * Keep pricing amounts/features in one source of truth; consumers that still
 * depend on this legacy shape can use this derived representation.
 */
export const SUBSCRIPTION_PRICING_PLANS: Record<SubscriptionTier, PlanPricing> = Object.fromEntries(
  Object.entries(LUREXA_PRICING_PLANS).flatMap(([key, plan]) => {
    const tier = key as CanonicalSubscriptionTier;
    const base = {
      monthlyPriceUsd: plan.priceMonthly,
      annualPriceUsd: (plan.annualPriceMonthly ?? plan.priceMonthly) * 12,
      tagline: plan.description,
      features: plan.features,
    };
    return [
      [tier, { tier, ...base }],
      [tier.toUpperCase(), { tier: tier.toUpperCase() as LegacySubscriptionTier, ...base }],
    ];
  }),
) as Record<SubscriptionTier, PlanPricing>;

export interface PlanRecommendation {
  recommendedTier: SubscriptionTier;
  reason: string;
  entryPoint: ProductEntryPoint;
  synergyBenefits: string[];
  trialQuotaRemaining: {
    voiceMinutes: number;
    aiTurns: number;
  };
}
