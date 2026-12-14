import type {
  BusinessContract,
  BusinessUsageRecord,
  CommercialPlanKey,
  EntitlementCapability,
  PlanQuotas,
  ProductEntryPoint,
  ResolvedEntitlements,
  SubscriptionTier,
} from "@lurexa/types";
import { DEFAULT_TIER_QUOTAS, V2_PLAN_QUOTAS } from "@lurexa/types";

const PRODUCT_CAPABILITIES: Record<ProductEntryPoint, EntitlementCapability[]> = {
  LEARN: ["curriculum_access", "offline_learning"],
  COACH: ["coach_access"],
  TEACH: ["teach_starter_access", "teach_pro_access", "teach_simulator"],
  ADMIN: [],
  STUDIO: [],
  INSIGHT: [],
};

const TIER_HIERARCHY: Record<string, number> = {
  basic: 1,
  teach_starter: 1,
  plus: 2,
  learn_plus: 2,
  coach_plus: 2,
  teach_pro: 2,
  school_student_upgrade: 2,
  ultra: 3,
  guided_pod: 3,
  guided_1on1_tactical: 3,
  guided_1on1_intensive: 3,
};

const DEFAULT_TRIAL_MODULES = ["A1.M1", "A1.M2", "A1.M3"];

const COMMERCIAL_PLAN_KEYS: ReadonlySet<CommercialPlanKey> = new Set<CommercialPlanKey>([
  "basic",
  "learn_plus",
  "coach_plus",
  "ultra",
  "guided_pod",
  "guided_1on1_tactical",
  "guided_1on1_intensive",
  "school_student_upgrade",
  "teach_starter",
  "teach_pro",
  "business",
]);

function normalizePlanKey(raw?: CommercialPlanKey | string | null): CommercialPlanKey | null {
  if (!raw) return null;
  const lower = String(raw).trim().toLowerCase() as CommercialPlanKey;
  return COMMERCIAL_PLAN_KEYS.has(lower) ? lower : null;
}

function isGuidedPlanKey(planKey?: CommercialPlanKey | string | null): boolean {
  const normalized = normalizePlanKey(planKey);
  return (
    normalized === "guided_pod"
    || normalized === "guided_1on1_tactical"
    || normalized === "guided_1on1_intensive"
  );
}

function buildBasicEntitlements(product: ProductEntryPoint): ResolvedEntitlements {
  if (product === "TEACH") {
    const q = V2_PLAN_QUOTAS.teach_starter;
    return {
      product,
      capabilities: ["teach_starter_access", "teach_simulator"],
      monthlyAiTurns: q.monthlyAiTurns,
      monthlyVoiceMinutes: q.monthlyVoiceMinutes,
      monthlyLiveVoiceMinutes: 0,
      chirp3HdVoiceMinutes: 0,
      offlineModulesAllowed: 0,
      streamingAudioEnabled: false,
      allowCrossProductSync: false,
      planKey: "teach_starter",
      source: "individual_tier",
    };
  }

  const q = V2_PLAN_QUOTAS.basic;
  const capabilities: EntitlementCapability[] =
    product === "LEARN"
      ? ["curriculum_access"]
      : product === "COACH"
        ? ["coach_access"]
        : [];

  return {
    product,
    capabilities,
    monthlyAiTurns: product === "LEARN" || product === "COACH" ? q.monthlyAiTurns : 0,
    monthlyVoiceMinutes: product === "LEARN" || product === "COACH" ? q.monthlyVoiceMinutes : 0,
    monthlyLiveVoiceMinutes: 0,
    chirp3HdVoiceMinutes: 0,
    offlineModulesAllowed: 0,
    streamingAudioEnabled: false,
    allowCrossProductSync: false,
    planKey: "basic",
    source: "individual_tier",
  };
}

/**
 * Authoritative subscription and entitlement evaluation service for Lurexa Core & Mind.
 */
export const SubscriptionService = {
  /**
   * Evaluates whether a user's subscription tier or commercial plan key satisfies or exceeds the required tier.
   */
  hasTierAccess(
    userTier?: SubscriptionTier | CommercialPlanKey | string | null,
    requiredTier: SubscriptionTier | CommercialPlanKey = "basic",
  ): boolean {
    if (!userTier) return false;
    const userRank = TIER_HIERARCHY[String(userTier).toLowerCase()] ?? 0;
    const requiredRank = TIER_HIERARCHY[String(requiredTier).toLowerCase()] ?? 1;
    return userRank >= requiredRank;
  },

  /**
   * Retrieves calibrated plan quotas for a subscription tier or CommercialPlanKey.
   */
  getPlanQuotas(tier: SubscriptionTier | CommercialPlanKey = "basic"): PlanQuotas {
    const lower = String(tier).trim().toLowerCase();
    const v2Key = normalizePlanKey(lower);
    const quotas = v2Key
      ? V2_PLAN_QUOTAS[v2Key]
      : DEFAULT_TIER_QUOTAS[lower as SubscriptionTier] ?? DEFAULT_TIER_QUOTAS.basic;
    return {
      tier: quotas.tier,
      maxAiTurns: quotas.maxAiTurns ?? quotas.monthlyAiTurns ?? 40,
      maxVoiceMinutes: quotas.maxVoiceMinutes ?? quotas.monthlyVoiceMinutes ?? 15,
      allowCrossProductSync: quotas.allowCrossProductSync ?? false,
      allowCapstones: quotas.allowCapstones ?? false,
      allowOfflineCaching: quotas.allowOfflineCaching ?? false,
      monthlyAiTurns: quotas.monthlyAiTurns,
      monthlyVoiceMinutes: quotas.monthlyVoiceMinutes,
      monthlyLiveVoiceMinutes: quotas.monthlyLiveVoiceMinutes ?? 0,
      chirp3HdVoiceMinutes: quotas.chirp3HdVoiceMinutes ?? 0,
      offlineModulesAllowed: quotas.offlineModulesAllowed,
      streamingAudioEnabled: quotas.streamingAudioEnabled,
      universalLearnerModelSync: quotas.universalLearnerModelSync,
      cohortAnalyticsEnabled: quotas.cohortAnalyticsEnabled,
      premiumVoiceProducts: quotas.premiumVoiceProducts,
    };
  },

  /**
   * Resolves product-specific capabilities from the canonical commercial contract.
   * Business contracts are organization-scoped; individual tiers remain strictly product-scoped.
   */
  resolveEntitlements(input: {
    tier?: SubscriptionTier | string | null;
    planKey?: CommercialPlanKey | string | null;
    product: ProductEntryPoint;
    subscribedProduct?: ProductEntryPoint | null;
    businessContract?: BusinessContract | null;
  }): ResolvedEntitlements {
    if (input.businessContract) {
      const contract = input.businessContract;
      const productAllowed = contract.productAccess.includes(
        input.product as BusinessContract["productAccess"][number],
      );
      const capabilities = productAllowed
        ? Array.from(
            new Set<EntitlementCapability>([
              ...(contract.capabilities as EntitlementCapability[]),
              ...(input.product === "LEARN"
                ? (["curriculum_access", "career_tracks_full"] as const)
                : []),
              ...(input.product === "COACH"
                ? ([
                    "coach_access",
                    "career_tracks_full",
                    "career_tracks_coach_bpo_hospitality",
                  ] as const)
                : []),
              ...(input.product === "TEACH" ? PRODUCT_CAPABILITIES.TEACH : []),
            ]),
          )
        : [];
      const hasLiveCapability = productAllowed && contract.capabilities.includes("live_streaming");
      const hasPremiumVoice = productAllowed && contract.capabilities.includes("premium_voice");
      const allowanceVoice = contract.usageAllowance?.monthlyVoiceMinutes ?? 0;

      return {
        product: input.product,
        capabilities,
        monthlyAiTurns: productAllowed ? (contract.usageAllowance?.monthlyAiTurns ?? 0) : 0,
        monthlyVoiceMinutes: productAllowed ? allowanceVoice : 0,
        monthlyLiveVoiceMinutes: hasLiveCapability
          ? (contract.usageAllowance?.monthlyLiveVoiceMinutes ?? Math.min(allowanceVoice, 60))
          : 0,
        chirp3HdVoiceMinutes: hasPremiumVoice
          ? (contract.usageAllowance?.chirp3HdVoiceMinutes ?? allowanceVoice)
          : 0,
        offlineModulesAllowed: productAllowed ? Number.MAX_SAFE_INTEGER : 0,
        streamingAudioEnabled: hasLiveCapability,
        allowCrossProductSync:
          productAllowed && contract.capabilities.includes("cross_product_sync"),
        planKey: "business",
        source: "business_contract",
      };
    }

    const explicitPlanKey = normalizePlanKey(input.planKey);
    const tier = String(input.tier ?? "basic").trim().toLowerCase();

    // 1. School Student Upgrade (RD$300/mo): Learn + Coach + all 6 Career Tracks + cross-product sync + Neural2 (0 live, 0 Chirp3)
    if (explicitPlanKey === "school_student_upgrade") {
      if (input.product !== "LEARN" && input.product !== "COACH") {
        return buildBasicEntitlements(input.product);
      }
      const q = V2_PLAN_QUOTAS.school_student_upgrade;
      const capabilities: EntitlementCapability[] =
        input.product === "LEARN"
          ? ["curriculum_access", "career_tracks_full", "cross_product_sync", "offline_learning"]
          : [
              "coach_access",
              "career_tracks_full",
              "career_tracks_coach_bpo_hospitality",
              "cross_product_sync",
              "offline_learning",
            ];
      return {
        product: input.product,
        capabilities,
        monthlyAiTurns: q.monthlyAiTurns,
        monthlyVoiceMinutes: q.monthlyVoiceMinutes,
        monthlyLiveVoiceMinutes: 0,
        chirp3HdVoiceMinutes: 0,
        offlineModulesAllowed: q.offlineModulesAllowed,
        streamingAudioEnabled: false,
        allowCrossProductSync: true,
        planKey: "school_student_upgrade",
        source: "individual_tier",
      };
    }

    // 2. Ultra & Guided plans (Learn + Coach + all 6 Career Tracks + cross-product sync + 60m live + 180m Chirp3)
    if (
      explicitPlanKey === "ultra"
      || isGuidedPlanKey(explicitPlanKey)
      || (!explicitPlanKey && tier === "ultra")
    ) {
      if (input.product !== "LEARN" && input.product !== "COACH") {
        return buildBasicEntitlements(input.product);
      }
      const effectivePlanKey: CommercialPlanKey =
        explicitPlanKey && (explicitPlanKey === "ultra" || isGuidedPlanKey(explicitPlanKey))
          ? explicitPlanKey
          : "ultra";
      const q = V2_PLAN_QUOTAS[effectivePlanKey];
      const capabilities: EntitlementCapability[] =
        input.product === "LEARN"
          ? [
              "curriculum_access",
              "career_tracks_full",
              "cross_product_sync",
              "capstone_evaluation",
              "offline_learning",
              "premium_voice",
            ]
          : [
              "coach_access",
              "career_tracks_full",
              "career_tracks_coach_bpo_hospitality",
              "cross_product_sync",
              "capstone_evaluation",
              "offline_learning",
              "premium_voice",
              "live_streaming",
            ];
      return {
        product: input.product,
        capabilities,
        monthlyAiTurns: q.monthlyAiTurns,
        monthlyVoiceMinutes: q.monthlyVoiceMinutes,
        monthlyLiveVoiceMinutes: q.monthlyLiveVoiceMinutes ?? 60,
        chirp3HdVoiceMinutes: q.chirp3HdVoiceMinutes ?? 180,
        offlineModulesAllowed: q.offlineModulesAllowed,
        streamingAudioEnabled: true,
        allowCrossProductSync: true,
        planKey: effectivePlanKey,
        source: "individual_tier",
      };
    }

    // 3. Teach Starter & Teach Pro (strictly scoped to TEACH)
    if (explicitPlanKey === "teach_pro") {
      if (input.product !== "TEACH") {
        return buildBasicEntitlements(input.product);
      }
      const q = V2_PLAN_QUOTAS.teach_pro;
      return {
        product: "TEACH",
        capabilities: [...PRODUCT_CAPABILITIES.TEACH],
        monthlyAiTurns: q.monthlyAiTurns,
        monthlyVoiceMinutes: q.monthlyVoiceMinutes,
        monthlyLiveVoiceMinutes: 0,
        chirp3HdVoiceMinutes: 0,
        offlineModulesAllowed: 0,
        streamingAudioEnabled: false,
        allowCrossProductSync: false,
        planKey: "teach_pro",
        source: "individual_tier",
      };
    }

    if (explicitPlanKey === "teach_starter") {
      return buildBasicEntitlements(input.product);
    }

    // 4. Explicit Learn Plus & Coach Plus (strictly product-scoped)
    if (explicitPlanKey === "learn_plus") {
      if (input.product !== "LEARN") {
        return buildBasicEntitlements(input.product);
      }
      const q = V2_PLAN_QUOTAS.learn_plus;
      return {
        product: "LEARN",
        capabilities: ["curriculum_access", "offline_learning"],
        monthlyAiTurns: q.monthlyAiTurns,
        monthlyVoiceMinutes: q.monthlyVoiceMinutes,
        monthlyLiveVoiceMinutes: 0,
        chirp3HdVoiceMinutes: 0,
        offlineModulesAllowed: q.offlineModulesAllowed,
        streamingAudioEnabled: false,
        allowCrossProductSync: false,
        planKey: "learn_plus",
        source: "individual_tier",
      };
    }

    if (explicitPlanKey === "coach_plus") {
      if (input.product !== "COACH") {
        return buildBasicEntitlements(input.product);
      }
      const q = V2_PLAN_QUOTAS.coach_plus;
      return {
        product: "COACH",
        capabilities: ["coach_access", "career_tracks_coach_bpo_hospitality", "premium_voice"],
        monthlyAiTurns: q.monthlyAiTurns,
        monthlyVoiceMinutes: q.monthlyVoiceMinutes,
        monthlyLiveVoiceMinutes: 0,
        chirp3HdVoiceMinutes: q.chirp3HdVoiceMinutes ?? 180,
        offlineModulesAllowed: 0,
        streamingAudioEnabled: false,
        allowCrossProductSync: false,
        planKey: "coach_plus",
        source: "individual_tier",
      };
    }

    // 5. Legacy `tier === "plus"` with strict subscribedProduct enforcement
    if (!explicitPlanKey && tier === "plus") {
      if (input.subscribedProduct && input.subscribedProduct !== input.product) {
        return buildBasicEntitlements(input.product);
      }
      if (input.product === "LEARN") {
        const q = V2_PLAN_QUOTAS.learn_plus;
        return {
          product: "LEARN",
          capabilities: ["curriculum_access", "offline_learning"],
          monthlyAiTurns: q.monthlyAiTurns,
          monthlyVoiceMinutes: q.monthlyVoiceMinutes,
          monthlyLiveVoiceMinutes: 0,
          chirp3HdVoiceMinutes: 0,
          offlineModulesAllowed: q.offlineModulesAllowed,
          streamingAudioEnabled: false,
          allowCrossProductSync: false,
          planKey: "learn_plus",
          source: "individual_tier",
        };
      }
      if (input.product === "COACH") {
        const q = V2_PLAN_QUOTAS.coach_plus;
        return {
          product: "COACH",
          capabilities: ["coach_access", "career_tracks_coach_bpo_hospitality", "premium_voice"],
          monthlyAiTurns: q.monthlyAiTurns,
          monthlyVoiceMinutes: q.monthlyVoiceMinutes,
          monthlyLiveVoiceMinutes: 0,
          chirp3HdVoiceMinutes: q.chirp3HdVoiceMinutes ?? 180,
          offlineModulesAllowed: 0,
          streamingAudioEnabled: false,
          allowCrossProductSync: false,
          planKey: "coach_plus",
          source: "individual_tier",
        };
      }
      if (input.product === "TEACH" && input.subscribedProduct === "TEACH") {
        const q = V2_PLAN_QUOTAS.teach_pro;
        return {
          product: "TEACH",
          capabilities: [...PRODUCT_CAPABILITIES.TEACH],
          monthlyAiTurns: q.monthlyAiTurns,
          monthlyVoiceMinutes: q.monthlyVoiceMinutes,
          monthlyLiveVoiceMinutes: 0,
          chirp3HdVoiceMinutes: 0,
          offlineModulesAllowed: 0,
          streamingAudioEnabled: false,
          allowCrossProductSync: false,
          planKey: "teach_pro",
          source: "individual_tier",
        };
      }
      return buildBasicEntitlements(input.product);
    }

    // 6. Basic / default fallback
    return buildBasicEntitlements(input.product);
  },

  /** Returns pooled Business usage remaining for the current contract period. */
  getBusinessUsageRemaining(input: { contract: BusinessContract; usage: BusinessUsageRecord }): { aiTurns: number; voiceMinutes: number } {
    const allowance = input.contract.usageAllowance;
    if (!allowance) return { aiTurns: Number.POSITIVE_INFINITY, voiceMinutes: Number.POSITIVE_INFINITY };
    return {
      aiTurns: Math.max(0, allowance.monthlyAiTurns - input.usage.aiTurnsUsed),
      voiceMinutes: Math.max(0, allowance.monthlyVoiceMinutes - input.usage.voiceMinutesUsed),
    };
  },

  /** Checks a proposed pooled Business usage increment before runtime enforcement. */
  canConsumeBusinessUsage(input: { contract: BusinessContract; usage: BusinessUsageRecord; aiTurns?: number; voiceMinutes?: number }): boolean {
    const remaining = this.getBusinessUsageRemaining(input);
    return (input.aiTurns ?? 0) <= remaining.aiTurns && (input.voiceMinutes ?? 0) <= remaining.voiceMinutes;
  },

  /**
   * Verifies if a given module is unlocked for the user's active tier/planKey or explicit module entitlements.
   * Strictly prevents Coach Plus or Teach subscriptions from unlocking Learn modules.
   */
  isModuleUnlocked(
    userTier: SubscriptionTier = "basic",
    moduleId: string,
    unlockedModules?: string[] | null,
    options?: {
      product?: ProductEntryPoint;
      subscribedProduct?: ProductEntryPoint | null;
      planKey?: CommercialPlanKey | string | null;
      hasBusinessAccess?: boolean;
    },
  ): boolean {
    // 1. Explicit full unlock entitlement
    if (unlockedModules?.includes("ALL")) {
      return true;
    }

    // 2. Explicit module grant
    if (unlockedModules?.includes(moduleId)) {
      return true;
    }

    // 3. Institutional Business access
    if (options?.hasBusinessAccess) {
      return true;
    }

    const targetProduct = options?.product ?? "LEARN";
    const planKey = normalizePlanKey(options?.planKey);

    // 4. PlanKey-aware evaluation
    if (planKey) {
      if (
        planKey === "ultra"
        || isGuidedPlanKey(planKey)
        || planKey === "school_student_upgrade"
      ) {
        return targetProduct === "LEARN" || targetProduct === "COACH"
          ? true
          : DEFAULT_TRIAL_MODULES.includes(moduleId);
      }
      if (planKey === "learn_plus") {
        return targetProduct === "LEARN" ? true : DEFAULT_TRIAL_MODULES.includes(moduleId);
      }
      if (planKey === "coach_plus") {
        return targetProduct === "COACH" ? true : DEFAULT_TRIAL_MODULES.includes(moduleId);
      }
      if (planKey === "teach_pro") {
        return targetProduct === "TEACH" ? true : DEFAULT_TRIAL_MODULES.includes(moduleId);
      }
      return DEFAULT_TRIAL_MODULES.includes(moduleId);
    }

    // 5. Ultra unlocks all standard individual curriculum modules.
    if (this.hasTierAccess(userTier, "ultra")) {
      return true;
    }

    // 6. Plus tier unlocks standard modules ONLY for the subscribed product
    if (this.hasTierAccess(userTier, "plus")) {
      if (options?.subscribedProduct && options.subscribedProduct !== targetProduct) {
        return DEFAULT_TRIAL_MODULES.includes(moduleId);
      }
      return true;
    }

    // 7. Basic tier defaults to calibrated trial modules
    return DEFAULT_TRIAL_MODULES.includes(moduleId);
  },

  /**
   * Whether the user tier allows Capstone modules (requires Ultra or Guided).
   */
  canAccessCapstones(userTier?: SubscriptionTier | CommercialPlanKey | string | null): boolean {
    return this.hasTierAccess(userTier, "ultra");
  },

  /**
   * Whether the user tier/planKey permits Universal Learner Model cross-product sync (Learn <-> Coach).
   */
  canSyncCrossProduct(userTier?: SubscriptionTier | CommercialPlanKey | string | null): boolean {
    const planKey = normalizePlanKey(userTier);
    if (planKey === "school_student_upgrade") return true;
    return this.hasTierAccess(userTier, "ultra");
  },

  /**
   * Whether the user tier/planKey permits offline caching and PWA module downloads.
   */
  canDownloadOffline(userTier?: SubscriptionTier | CommercialPlanKey | string | null): boolean {
    const planKey = normalizePlanKey(userTier);
    if (planKey === "coach_plus" || planKey === "teach_starter" || planKey === "teach_pro") {
      return false;
    }
    if (planKey === "learn_plus" || planKey === "school_student_upgrade") {
      return true;
    }
    return this.hasTierAccess(userTier, "plus");
  },
};
