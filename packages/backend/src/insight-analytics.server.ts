import type { CefrLevel } from "@lurexa/types";

export interface CohortProgressionMetric {
  cohortId: string;
  totalLearners: number;
  averageCefrVelocityMonths: number;
  currentCefrDistribution: Record<CefrLevel, number>;
  retentionRatePercent: number;
  activeLearners7Days: number;
  atRiskLearnersCount: number;
}

export interface LearnerRiskProfile {
  learnerId: string;
  learnerName: string;
  riskScore: number; // 0 (healthy) to 100 (high risk of dropout)
  riskLevel: "low" | "medium" | "high";
  primaryRiskFactor: string;
  recommendedIntervention: string;
  lastActiveAt: string;
}

export class InsightAnalyticsService {
  /**
   * Computes high-level cohort academic progression metrics, CEFR velocity,
   * and retention rates from Core evidence.
   */
  /**
   * @deprecated This legacy helper returned fabricated CEFR, velocity, and retention
   * values. Insight must consume versioned, privacy-aware aggregates through its
   * authenticated reporting API. Until a cohort projection is materialized, fail closed.
   */
  public static async getCohortMetrics(
    organizationId: string,
    cohortId: string
  ): Promise<CohortProgressionMetric> {
    void organizationId;
    void cohortId;
    throw new Error("Cohort progression metrics are unavailable until a validated Insight projection exists.");
  }

  /**
   * Analyzes activity dormancy and formative assessment trends to compute early
   * retention risk profiles for teacher intervention.
   */
  public static calculateLearnerRisk(input: {
    learnerId: string;
    learnerName: string;
    daysSinceLastActivity: number;
    recentQuizAveragePercent: number;
    coachSessionCount30Days: number;
  }): LearnerRiskProfile {
    let riskScore = 0;

    if (input.daysSinceLastActivity > 14) {
      riskScore += 50;
    } else if (input.daysSinceLastActivity > 7) {
      riskScore += 25;
    }

    if (input.recentQuizAveragePercent < 60) {
      riskScore += 35;
    } else if (input.recentQuizAveragePercent < 75) {
      riskScore += 15;
    }

    if (input.coachSessionCount30Days === 0) {
      riskScore += 15;
    }

    riskScore = Math.min(100, riskScore);

    let riskLevel: LearnerRiskProfile["riskLevel"] = "low";
    let primaryRiskFactor = "Consistent engagement and strong performance.";
    let recommendedIntervention = "Continue self-paced progression.";

    if (riskScore >= 65) {
      riskLevel = "high";
      primaryRiskFactor = "Extended dormancy and declining formative check scores.";
      recommendedIntervention = "Schedule 1-on-1 teacher coaching check-in.";
    } else if (riskScore >= 35) {
      riskLevel = "medium";
      primaryRiskFactor = "Infrequent speaking practice and minor score drop.";
      recommendedIntervention = "Send personalized AI speaking practice prompt via Coach.";
    }

    const lastActiveDate = new Date(Date.now() - input.daysSinceLastActivity * 24 * 60 * 60 * 1000);

    return {
      learnerId: input.learnerId,
      learnerName: input.learnerName,
      riskScore,
      riskLevel,
      primaryRiskFactor,
      recommendedIntervention,
      lastActiveAt: lastActiveDate.toISOString(),
    };
  }
}
