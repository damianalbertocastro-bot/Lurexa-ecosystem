import { getServerFirestore } from "../firebase-admin.server";
import {
  resolveCanonicalCommercialEntitlements,
  type CanonicalEntitlementDbLike,
  type CanonicalEntitlementDocRef,
  type CanonicalEntitlementDocSnapshot,
} from "../capability-enforcement.server";
import type {
  CommercialPlanKey,
  ProductEntryPoint,
  SubscriptionTier,
} from "@lurexa/types";

export interface QuotaTransactionLike {
  get(ref: unknown): Promise<CanonicalEntitlementDocSnapshot>;
  set(ref: unknown, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
}

export interface QuotaFirestoreLike extends CanonicalEntitlementDbLike {
  collection(name: string): {
    doc(id: string): CanonicalEntitlementDocRef & {
      set?(data: Record<string, unknown>, options?: { merge?: boolean }): Promise<unknown>;
    };
    where(field: string, op: string, value: unknown): {
      get(): Promise<{
        empty: boolean;
        docs: Array<{ id?: string; data(): Record<string, unknown> }>;
      }>;
    };
  };
  runTransaction<T>(fn: (tx: QuotaTransactionLike) => Promise<T>): Promise<T>;
}

export interface QuotaCheckRequest {
  actorId: string;
  usageType: "voice_minutes" | "ai_turns" | "offline_modules" | "streaming_audio";
  unitsToConsume?: number;
  product?: ProductEntryPoint;
  organizationId?: string;
  moduleId?: string;
  databaseOverride?: QuotaFirestoreLike;
}

export interface QuotaCheckResult {
  allowed: boolean;
  activeTier: SubscriptionTier;
  planKey?: CommercialPlanKey;
  currentUsage: number;
  voiceMinutesUsedBefore?: number;
  chirp3HdVoiceMinutes?: number;
  limit: number;
  remaining: number;
  quotaExceeded: boolean;
  message?: string;
}

function toLegacyTier(tier: string): SubscriptionTier {
  const upper = tier.trim().toUpperCase();
  if (upper === "ULTRA") return "ULTRA";
  if (upper === "PLUS") return "PLUS";
  return "BASIC";
}

export class QuotaEnforcementServerService {
  /**
   * Helper to get current YYYY-MM key for monthly rolling ledger
   */
  private static getMonthKey(): string {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }

  /**
   * Atomically verifies and consumes quota usage for a learner inside a Firestore transaction.
   * Always fails closed on invalid input or persistence errors.
   */
  public static async assertAndConsumeQuota(
    request: QuotaCheckRequest,
  ): Promise<QuotaCheckResult> {
    const units = request.unitsToConsume ?? 1;
    if (typeof units !== "number" || !Number.isFinite(units) || units <= 0) {
      return {
        allowed: false,
        activeTier: "BASIC",
        currentUsage: 0,
        limit: 0,
        remaining: 0,
        quotaExceeded: false,
        message: "Invalid quota consumption units.",
      };
    }

    if (!request.actorId || !request.actorId.trim()) {
      return {
        allowed: false,
        activeTier: "BASIC",
        currentUsage: 0,
        limit: 0,
        remaining: 0,
        quotaExceeded: false,
        message: "Authenticated actorId is required for quota verification.",
      };
    }

    const product: ProductEntryPoint =
      request.product ?? (request.usageType === "streaming_audio" ? "COACH" : "LEARN");

    try {
      const database: QuotaFirestoreLike =
        request.databaseOverride ?? (getServerFirestore() as unknown as QuotaFirestoreLike);

      // 1. Resolve canonical entitlements (billing_entitlements, BusinessContract, Educator grants)
      const entitlements = await resolveCanonicalCommercialEntitlements({
        learnerId: request.actorId,
        product,
        organizationId: request.organizationId,
        enforceOrgMembership: false,
        databaseOverride: database,
      });

      const activeTier = toLegacyTier(entitlements.effectiveTier);
      const planKey = entitlements.planKey;
      const monthKey = this.getMonthKey();
      const ledgerDocRef = database
        .collection("usage-ledgers")
        .doc(`${request.actorId}_${monthKey}`);

      // 2. Atomically read, verify limits, and persist ledger increment inside runTransaction
      return await database.runTransaction(async (tx) => {
        const ledgerSnap = await tx.get(ledgerDocRef);
        const data = ledgerSnap.exists ? (ledgerSnap.data() ?? {}) : {};

        const currentAiTurns =
          typeof data.aiTurnsUsed === "number" && Number.isFinite(data.aiTurnsUsed)
            ? data.aiTurnsUsed
            : 0;
        const currentVoiceMinutes =
          typeof data.voiceMinutesUsed === "number" && Number.isFinite(data.voiceMinutesUsed)
            ? data.voiceMinutesUsed
            : 0;
        const currentLiveVoiceMinutes =
          typeof data.liveVoiceMinutesUsed === "number" && Number.isFinite(data.liveVoiceMinutesUsed)
            ? data.liveVoiceMinutesUsed
            : 0;
        const offlineModuleIds: string[] = Array.isArray(data.offlineModuleIds)
          ? data.offlineModuleIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
          : [];
        const currentOfflineModules =
          typeof data.offlineModulesUsed === "number" && Number.isFinite(data.offlineModulesUsed)
            ? Math.max(data.offlineModulesUsed, offlineModuleIds.length)
            : offlineModuleIds.length;

        const nowIso = new Date().toISOString();

        if (request.usageType === "ai_turns") {
          const limit = entitlements.monthlyAiTurns;
          if (currentAiTurns + units > limit) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentAiTurns,
              limit,
              remaining: Math.max(0, limit - currentAiTurns),
              quotaExceeded: true,
              message: `Monthly AI turns limit reached (${currentAiTurns}/${limit} on ${planKey} plan). Upgrade for expanded learning quotas.`,
            };
          }
          const nextUsage = currentAiTurns + units;
          tx.set(
            ledgerDocRef,
            {
              learnerId: request.actorId,
              monthKey,
              aiTurnsUsed: nextUsage,
              updatedAt: nowIso,
            },
            { merge: true },
          );
          return {
            allowed: true,
            activeTier,
            planKey,
            currentUsage: nextUsage,
            limit,
            remaining: Math.max(0, limit - nextUsage),
            quotaExceeded: false,
          };
        }

        if (request.usageType === "voice_minutes") {
          const limit = entitlements.monthlyVoiceMinutes;
          const chirp3Limit = entitlements.chirp3HdVoiceMinutes ?? 0;
          if (currentVoiceMinutes + units > limit) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentVoiceMinutes,
              voiceMinutesUsedBefore: currentVoiceMinutes,
              chirp3HdVoiceMinutes: chirp3Limit,
              limit,
              remaining: Math.max(0, limit - currentVoiceMinutes),
              quotaExceeded: true,
              message: `Monthly voice minutes limit reached (${currentVoiceMinutes}/${limit} on ${planKey} plan). Upgrade for expanded voice quotas.`,
            };
          }
          const nextUsage = currentVoiceMinutes + units;
          tx.set(
            ledgerDocRef,
            {
              learnerId: request.actorId,
              monthKey,
              voiceMinutesUsed: nextUsage,
              updatedAt: nowIso,
            },
            { merge: true },
          );
          return {
            allowed: true,
            activeTier,
            planKey,
            currentUsage: nextUsage,
            voiceMinutesUsedBefore: currentVoiceMinutes,
            chirp3HdVoiceMinutes: chirp3Limit,
            limit,
            remaining: Math.max(0, limit - nextUsage),
            quotaExceeded: false,
          };
        }

        if (request.usageType === "streaming_audio") {
          const liveLimit = entitlements.monthlyLiveVoiceMinutes ?? 0;
          const totalVoiceLimit = entitlements.monthlyVoiceMinutes;

          if (!entitlements.streamingAudioEnabled || liveLimit <= 0) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentLiveVoiceMinutes,
              limit: 0,
              remaining: 0,
              quotaExceeded: true,
              message: `Gemini Live streaming audio is not available on the ${planKey} plan. Upgrade to Lurexa Ultra or Guided for live real-time voice.`,
            };
          }

          if (currentLiveVoiceMinutes + units > liveLimit) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentLiveVoiceMinutes,
              limit: liveLimit,
              remaining: Math.max(0, liveLimit - currentLiveVoiceMinutes),
              quotaExceeded: true,
              message: `Monthly live voice limit reached (${currentLiveVoiceMinutes}/${liveLimit} mins on ${planKey} plan). Cascaded Coach voice remains available within your monthly voice quota.`,
            };
          }

          if (currentVoiceMinutes + units > totalVoiceLimit) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentVoiceMinutes,
              limit: totalVoiceLimit,
              remaining: Math.max(0, totalVoiceLimit - currentVoiceMinutes),
              quotaExceeded: true,
              message: `Monthly total voice limit reached (${currentVoiceMinutes}/${totalVoiceLimit} mins on ${planKey} plan).`,
            };
          }

          const nextLiveUsage = currentLiveVoiceMinutes + units;
          const nextVoiceUsage = currentVoiceMinutes + units;
          tx.set(
            ledgerDocRef,
            {
              learnerId: request.actorId,
              monthKey,
              liveVoiceMinutesUsed: nextLiveUsage,
              voiceMinutesUsed: nextVoiceUsage,
              updatedAt: nowIso,
            },
            { merge: true },
          );
          return {
            allowed: true,
            activeTier,
            planKey,
            currentUsage: nextLiveUsage,
            voiceMinutesUsedBefore: currentVoiceMinutes,
            chirp3HdVoiceMinutes: entitlements.chirp3HdVoiceMinutes ?? 0,
            limit: liveLimit,
            remaining: Math.max(0, liveLimit - nextLiveUsage),
            quotaExceeded: false,
          };
        }

        // usageType === "offline_modules"
        const offlineLimit = entitlements.offlineModulesAllowed;
        const normalizedModuleId = request.moduleId?.trim();

        if (normalizedModuleId && offlineModuleIds.includes(normalizedModuleId)) {
          if (offlineLimit <= 0) {
            return {
              allowed: false,
              activeTier,
              planKey,
              currentUsage: currentOfflineModules,
              limit: 0,
              remaining: 0,
              quotaExceeded: true,
              message: `Offline module downloads are not included on the ${planKey} plan.`,
            };
          }
          return {
            allowed: true,
            activeTier,
            planKey,
            currentUsage: currentOfflineModules,
            limit: offlineLimit,
            remaining: Math.max(0, offlineLimit - currentOfflineModules),
            quotaExceeded: false,
          };
        }

        if (currentOfflineModules + units > offlineLimit) {
          return {
            allowed: false,
            activeTier,
            planKey,
            currentUsage: currentOfflineModules,
            limit: offlineLimit,
            remaining: Math.max(0, offlineLimit - currentOfflineModules),
            quotaExceeded: true,
            message: `Offline module limit reached (${currentOfflineModules}/${offlineLimit} on ${planKey} plan). Upgrade for unlimited offline module downloads.`,
          };
        }

        const nextModuleIds = normalizedModuleId
          ? Array.from(new Set([...offlineModuleIds, normalizedModuleId]))
          : offlineModuleIds;
        const nextOfflineCount = normalizedModuleId
          ? Math.max(currentOfflineModules + units, nextModuleIds.length)
          : currentOfflineModules + units;

        tx.set(
          ledgerDocRef,
          {
            learnerId: request.actorId,
            monthKey,
            offlineModulesUsed: nextOfflineCount,
            offlineModuleIds: nextModuleIds,
            updatedAt: nowIso,
          },
          { merge: true },
        );

        return {
          allowed: true,
          activeTier,
          planKey,
          currentUsage: nextOfflineCount,
          limit: offlineLimit,
          remaining: Math.max(0, offlineLimit - nextOfflineCount),
          quotaExceeded: false,
        };
      });
    } catch (error) {
      console.error("[QuotaEnforcementServerService] Quota verification failed closed:", {
        actorId: request.actorId,
        product,
        usageType: request.usageType,
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        allowed: false,
        activeTier: "BASIC",
        currentUsage: 0,
        limit: 0,
        remaining: 0,
        quotaExceeded: false,
        message: "Quota verification failed; please try again.",
      };
    }
  }
}
