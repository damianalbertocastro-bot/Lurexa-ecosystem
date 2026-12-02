import type {
  CefrLevel,
  CompetencyLifecycleSummary,
  Course,
  EnrichedCefrInsightData,
  EnrichedLearnerContext,
  EnrichedLearnerContextResponse,
  EnrichedLearningTargetsInsightData,
  LearnerContextPurpose,
  LearnerContextRequest,
  LearnerDomain,
  LearnerInsight,
  LearnerPattern,
  LearnerRecommendationAction,
  LearningEvidence,
  LinguisticTransferPattern,
  SevenEnglishSkill,
  SkillProficiencyEstimate,
  StudentProgress,
} from "@lurexa/types";
import { SEVEN_ENGLISH_SKILLS } from "@lurexa/types";
import { getEducatorCourseAccessDecision } from "./educator-access.server";
import { getServerFirestore } from "./firebase-admin.server";
import {
  FirestoreLearnerInsightRepository,
  FirestoreLearningEvidenceRepository,
} from "./learner-firestore.server";
import {
  computeCompetencyLifecycleStates,
  extractNumericScoreFromEvidence,
  inferSkillsFromEvidence,
} from "./mind-learning-intelligence.server";

export type ScopedLearnerContext = EnrichedLearnerContextResponse;

const allowedDomains: LearnerDomain[] = [
  "proficiency",
  "curriculum",
  "grammar",
  "vocabulary",
  "pronunciation",
  "fluency",
  "goal",
  "preference",
  "recommendation",
];

const allowedPurposesByProduct: Record<LearnerContextRequest["requestingProduct"], readonly LearnerContextPurpose[]> = {
  learn: ["learn_adaptive_practice", "teacher_instructional_support"],
  coach: ["coach_session_adaptation"],
  teach: [],
  admin: [],
  insight: [],
  studio: [],
};

function assertProductPurpose(request: LearnerContextRequest): void {
  if (!allowedPurposesByProduct[request.requestingProduct].includes(request.purpose)) {
    throw new Error("The requesting product is not authorized for this learner-context purpose.");
  }
}

async function readMembership(userId: string, organizationId: string): Promise<{ role?: string } | null> {
  const snapshot = await getServerFirestore()
    .collection("user-memberships")
    .doc(userId)
    .collection("organizations")
    .doc(organizationId)
    .get();
  return snapshot.exists ? snapshot.data() as { role?: string } : null;
}

async function readCourse(courseId: string): Promise<Course> {
  const snapshot = await getServerFirestore().collection("courses").doc(courseId).get();
  if (!snapshot.exists) throw new Error("The requested Learn course does not exist.");
  return { id: snapshot.id, ...snapshot.data() } as Course;
}

async function authorizeContextRead(input: { actorId: string; request: LearnerContextRequest }): Promise<void> {
  const { actorId, request } = input;
  if (actorId === request.learnerId) {
    if (request.organizationId && !await readMembership(request.learnerId, request.organizationId)) {
      throw new Error("The learner is not a member of the requested organization.");
    }
    return;
  }

  if (request.purpose !== "teacher_instructional_support" || request.requestingProduct !== "learn") {
    throw new Error("Delegated learner context is not authorized for this product and purpose.");
  }
  if (!request.organizationId || !request.courseId) {
    throw new Error("Delegated instructional support requires explicit organization and course boundaries.");
  }

  const [actorMembership, learnerMembership, course] = await Promise.all([
    readMembership(actorId, request.organizationId),
    readMembership(request.learnerId, request.organizationId),
    readCourse(request.courseId),
  ]);
  if (!actorMembership?.role || !["owner", "admin", "teacher"].includes(actorMembership.role)) {
    throw new Error("An educator organization membership is required for delegated instructional support.");
  }
  if (learnerMembership?.role !== "student") {
    throw new Error("The supported learner must be a student member of the requested organization.");
  }
  if (course.orgId !== request.organizationId) {
    throw new Error("The requested course does not belong to the authorized organization.");
  }

  const decision = await getEducatorCourseAccessDecision({ userId: actorId, course });
  if (!decision.allowed) {
    throw new Error(`Teacher instructional support requires qualification-linked authorization for this exact course (${decision.reason}).`);
  }
}

function latestInsight(insights: LearnerInsight[], kind: NonNullable<LearnerInsight["data"]>["kind"]): LearnerInsight | undefined {
  return insights
    .filter((insight) => insight.data?.kind === kind)
    .sort((first, second) => second.generatedAt.localeCompare(first.generatedAt))[0];
}

function pushUnique(target: string[], values: string[]): void {
  for (const value of values) if (!target.includes(value)) target.push(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readSafeGoalSlugsFromEvidence(evidence: LearningEvidence[]): string[] {
  const goals: string[] = [];
  const goalEntries = evidence
    .filter((entry) => entry.type === "goal_update")
    .sort((first, second) => second.observedAt.localeCompare(first.observedAt));

  for (const entry of goalEntries) {
    const payload = asRecord(entry.payload);
    if (!payload) continue;
    if (typeof payload.goal === "string" && payload.goal.trim().length > 0 && payload.goal.trim().length <= 64) {
      pushUnique(goals, [payload.goal.trim()]);
    }
    if (Array.isArray(payload.goals)) {
      for (const item of payload.goals) {
        if (typeof item === "string" && item.trim().length > 0 && item.trim().length <= 64) {
          pushUnique(goals, [item.trim()]);
        }
      }
    }
  }
  return goals;
}

function estimateCefrFromScore(score: number, anchor?: CefrLevel): CefrLevel {
  if (anchor && score >= 55 && score <= 85) return anchor;
  if (score >= 90) return anchor && anchor !== "PRE_A1" && anchor !== "A1" ? anchor : "B1";
  if (score >= 75) return anchor ?? "A2";
  if (score >= 50) return anchor ?? "A1";
  return "PRE_A1";
}

function buildEvidenceRefsBySkill(
  evidence: LearningEvidence[],
  cefrInsight?: LearnerInsight,
): Partial<Record<SevenEnglishSkill, string[]>> {
  const refs: Partial<Record<SevenEnglishSkill, string[]>> = {};

  for (const entry of evidence) {
    const skills = inferSkillsFromEvidence(entry);
    for (const skill of skills) {
      refs[skill] ??= [];
      if (refs[skill]!.length < 20) {
        pushUnique(refs[skill]!, [entry.id]);
      }
    }
  }

  const cefrData = cefrInsight?.data?.kind === "cefr_estimate"
    ? (cefrInsight.data as EnrichedCefrInsightData)
    : undefined;

  if (cefrData?.skillBreakdown && cefrInsight) {
    for (const skill of Object.keys(cefrData.skillBreakdown) as SevenEnglishSkill[]) {
      if (!refs[skill] || refs[skill]!.length === 0) {
        refs[skill] = cefrInsight.basedOnEvidenceIds.slice(0, 20);
      }
    }
  }

  return refs;
}

function buildSkillEstimates(
  evidence: LearningEvidence[],
  cefrInsight: LearnerInsight | undefined,
  evidenceRefsBySkill: Partial<Record<SevenEnglishSkill, string[]>>,
): Partial<Record<SevenEnglishSkill, SkillProficiencyEstimate>> {
  const estimates: Partial<Record<SevenEnglishSkill, SkillProficiencyEstimate>> = {};
  const cefrData = cefrInsight?.data?.kind === "cefr_estimate"
    ? (cefrInsight.data as EnrichedCefrInsightData)
    : undefined;
  const anchorLevel = cefrData?.level;
  const insightBreakdown = cefrData?.skillBreakdown;

  // Also compute safe numerical averages per skill from scoped evidence
  const evidenceScores = new Map<SevenEnglishSkill, { sum: number; count: number; latestAt: string }>();
  for (const entry of evidence) {
    const score = extractNumericScoreFromEvidence(entry);
    if (score === null) continue;
    const skills = inferSkillsFromEvidence(entry);
    for (const skill of skills) {
      const current = evidenceScores.get(skill) ?? { sum: 0, count: 0, latestAt: entry.observedAt };
      current.sum += score;
      current.count += 1;
      if (entry.observedAt > current.latestAt) current.latestAt = entry.observedAt;
      evidenceScores.set(skill, current);
    }
  }

  for (const skill of SEVEN_ENGLISH_SKILLS) {
    const breakdownScore = insightBreakdown?.[skill];
    const evidenceAgg = evidenceScores.get(skill);
    if (breakdownScore === undefined && !evidenceAgg) continue;

    const score =
      breakdownScore !== undefined
        ? breakdownScore
        : Math.round(evidenceAgg!.sum / evidenceAgg!.count);
    const skillEvidenceIds = evidenceRefsBySkill[skill] ?? [];
    const confidence =
      breakdownScore !== undefined
        ? Math.min(0.95, Math.max(cefrInsight?.confidence ?? 0.72, 0.55))
        : Math.min(0.85, 0.45 + (evidenceAgg?.count ?? 0) * 0.08);
    const updatedAt = evidenceAgg?.latestAt ?? cefrInsight?.generatedAt ?? new Date().toISOString();

    estimates[skill] = {
      skill,
      score,
      cefr: estimateCefrFromScore(score, anchorLevel),
      confidence: Math.round(confidence * 100) / 100,
      evidenceIds: skillEvidenceIds,
      updatedAt,
    };
  }

  return estimates;
}

function buildMinimizedL1TransferPatterns(
  recurringPatterns: LearnerPattern[],
  evidence: LearningEvidence[],
): LinguisticTransferPattern[] {
  const byPattern = new Map<string, LinguisticTransferPattern>();

  for (const pattern of recurringPatterns) {
    if (pattern.domain !== "pronunciation" && pattern.domain !== "fluency") continue;
    byPattern.set(pattern.id, {
      phonemeOrPattern: pattern.id,
      domain: pattern.domain,
      intelligibilityScore: Math.round(Math.max(0.3, 1 - (pattern.confidence ?? 0.6) * 0.4) * 100) / 100,
      frequency: 2,
      lastObserved: pattern.updatedAt ?? new Date().toISOString(),
    });
  }

  // Safely aggregate structured pattern tags from scoped evidence without exposing raw transcripts/utterances
  const chronological = evidence
    .slice()
    .sort((first, second) => first.observedAt.localeCompare(second.observedAt));

  for (const entry of chronological) {
    const payload = asRecord(entry.payload);
    if (!payload) continue;
    const intelligibility =
      typeof payload.intelligibilityScore === "number"
        ? payload.intelligibilityScore
        : typeof payload.overallIntelligibilityScore === "number"
          ? payload.overallIntelligibilityScore
          : 0.65;

    const slugs: string[] = [];
    for (const key of ["l1TransferPatternsDetected", "detectedTransferPatterns"] as const) {
      const value = payload[key];
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === "string" && item.trim().length > 0 && item.trim().length <= 64) {
            slugs.push(item.trim());
          }
        }
      }
    }
    if (Array.isArray(payload.transferHighlights)) {
      for (const highlight of payload.transferHighlights) {
        const obj = asRecord(highlight);
        if (obj && typeof obj.category === "string" && obj.category.trim().length > 0) {
          slugs.push(obj.category.trim());
        }
      }
    }

    for (const slug of slugs) {
      const existing = byPattern.get(slug);
      if (existing) {
        existing.frequency += 1;
        existing.intelligibilityScore = Math.round(((existing.intelligibilityScore + intelligibility) / 2) * 100) / 100;
        if (entry.observedAt > existing.lastObserved) existing.lastObserved = entry.observedAt;
        if (!existing.firstObserved || entry.observedAt < existing.firstObserved) {
          existing.firstObserved = entry.observedAt;
        }
      } else {
        byPattern.set(slug, {
          phonemeOrPattern: slug,
          domain: "pronunciation",
          intelligibilityScore: Math.round(intelligibility * 100) / 100,
          frequency: 1,
          firstObserved: entry.observedAt,
          lastObserved: entry.observedAt,
        });
      }
    }
  }

  return [...byPattern.values()].sort((first, second) => second.frequency - first.frequency);
}

function scopeEvidence(
  evidence: LearningEvidence[],
  organizationId: string | null,
  courseId?: string,
): LearningEvidence[] {
  return evidence.filter((entry) => {
    if (organizationId ? entry.organizationId !== organizationId : entry.organizationId) return false;
    if (courseId && entry.source.courseId !== courseId) return false;
    return true;
  });
}

function scopeInsights(
  insights: LearnerInsight[],
  organizationId: string | null,
  request: LearnerContextRequest,
): LearnerInsight[] {
  return insights.filter((entry) => {
    if (organizationId ? entry.organizationId !== organizationId : entry.organizationId) return false;
    const scoped = entry as LearnerInsight & { scope?: { purposes?: unknown; products?: unknown } };
    if (!scoped.scope) return true;
    return Array.isArray(scoped.scope.purposes)
      && scoped.scope.purposes.includes(request.purpose)
      && Array.isArray(scoped.scope.products)
      && scoped.scope.products.includes(request.requestingProduct);
  });
}

/**
 * Pure Core projection helper: builds the purpose-scoped, minimized
 * EnrichedLearnerContextResponse from already-authorized tenant/course-bounded
 * evidence and active approved insights. Excludes all raw responses & PII.
 */
export function projectScopedLearnerContext(input: {
  request: LearnerContextRequest;
  activeOrganizationId: string | null;
  delegatedTeacher: boolean;
  domains: LearnerDomain[];
  evidence: LearningEvidence[];
  insights: LearnerInsight[];
  declaredGoals: string[];
  latestProgress?: StudentProgress;
}): ScopedLearnerContext {
  const {
    request,
    activeOrganizationId,
    delegatedTeacher,
    domains,
    evidence,
    insights,
    declaredGoals,
    latestProgress,
  } = input;

  const domainSet = new Set(domains);
  const filteredInsights = insights.filter((insight) => domainSet.has(insight.domain));

  const goalInsight = latestInsight(filteredInsights, "goals");
  const evidenceGoals = readSafeGoalSlugsFromEvidence(evidence);
  const goals: string[] = [];
  if (goalInsight?.data?.kind === "goals") pushUnique(goals, goalInsight.data.goals);
  pushUnique(goals, evidenceGoals);
  pushUnique(goals, declaredGoals);

  const context: EnrichedLearnerContext = {
    learnerId: request.learnerId,
    ...(activeOrganizationId ? { organizationId: activeOrganizationId } : {}),
    generatedAt: new Date().toISOString(),
  };

  if (domainSet.has("goal") && goals.length > 0 && !delegatedTeacher) context.goals = goals;

  if (domainSet.has("curriculum") && latestProgress) {
    context.curriculum = {
      courseId: latestProgress.courseId,
      moduleId: latestProgress.moduleId,
      lessonId: latestProgress.lessonId,
      updatedAt: latestProgress.lastAccessedAt,
    };
  }

  const proficiencyInsight = latestInsight(filteredInsights, "cefr_estimate");
  const evidenceRefsBySkill = buildEvidenceRefsBySkill(evidence, proficiencyInsight);
  if (Object.keys(evidenceRefsBySkill).length > 0) {
    context.evidenceRefsBySkill = evidenceRefsBySkill;
  }

  if (domainSet.has("proficiency") && proficiencyInsight?.data?.kind === "cefr_estimate") {
    const cefrData = proficiencyInsight.data as EnrichedCefrInsightData;
    const skillEstimates = buildSkillEstimates(evidence, proficiencyInsight, evidenceRefsBySkill);
    context.proficiency = {
      cefr: cefrData.level,
      confidence: cefrData.confidence ?? proficiencyInsight.confidence,
      ...(cefrData.overallScorePercent !== undefined ? { overallScorePercent: cefrData.overallScorePercent } : {}),
      ...(cefrData.isProvisional !== undefined ? { isProvisional: cefrData.isProvisional } : {}),
      ...(Object.keys(skillEstimates).length > 0 ? { skillEstimates } : {}),
      updatedAt: proficiencyInsight.generatedAt,
    };
  }

  const targets: NonNullable<EnrichedLearnerContext["activeTargets"]> = {};
  const insightCompetencyStates = new Map<string, CompetencyLifecycleSummary>();

  for (const insight of filteredInsights) {
    if (insight.data?.kind !== "learning_targets") continue;
    const targetData = insight.data as EnrichedLearningTargetsInsightData;
    if (targetData.domain === "grammar") {
      targets.grammar ??= [];
      pushUnique(targets.grammar, targetData.targets);
    }
    if (targetData.domain === "vocabulary") {
      targets.vocabulary ??= [];
      pushUnique(targets.vocabulary, targetData.targets);
    }
    if (targetData.domain === "pronunciation") {
      targets.pronunciation ??= [];
      pushUnique(targets.pronunciation, targetData.targets);
    }
    if (targetData.domain === "fluency") {
      targets.fluency ??= [];
      pushUnique(targets.fluency, targetData.targets);
    }
    if (Array.isArray(targetData.competencyStates)) {
      for (const comp of targetData.competencyStates) {
        insightCompetencyStates.set(comp.competencyId, comp);
      }
    }
  }
  if (Object.keys(targets).length > 0) context.activeTargets = targets;

  const wantsSkillOrCurriculum =
    domainSet.has("proficiency")
    || domainSet.has("curriculum")
    || domainSet.has("grammar")
    || domainSet.has("vocabulary")
    || domainSet.has("pronunciation")
    || domainSet.has("fluency");

  if (wantsSkillOrCurriculum) {
    const computedStates = computeCompetencyLifecycleStates(evidence);
    const mergedStates: Record<string, CompetencyLifecycleSummary> = {};
    for (const [id, summary] of insightCompetencyStates.entries()) {
      mergedStates[id] = summary;
    }
    for (const summary of computedStates) {
      mergedStates[summary.competencyId] = summary;
    }
    if (Object.keys(mergedStates).length > 0) {
      context.competencyStates = mergedStates;
    }
  }

  const recurringPatterns: LearnerPattern[] = filteredInsights
    .flatMap((insight) => insight.data?.kind === "recurring_pattern" ? [insight.data.pattern] : [])
    .sort((first, second) => (second.confidence ?? 0) - (first.confidence ?? 0));
  if (recurringPatterns.length > 0) context.recurringPatterns = recurringPatterns;

  if (domainSet.has("pronunciation") || domainSet.has("fluency")) {
    const l1TransferPatterns = buildMinimizedL1TransferPatterns(recurringPatterns, evidence);
    if (l1TransferPatterns.length > 0) {
      context.l1TransferPatterns = l1TransferPatterns;
    }
  }

  if (domainSet.has("curriculum") || domainSet.has("recommendation")) {
    const guidanceSummaries = insights
      .filter((entry) => (entry as LearnerInsight & { type?: unknown }).type === "adaptation_guidance")
      .sort((first, second) => second.generatedAt.localeCompare(first.generatedAt))
      .map((entry) => entry.summary)
      .filter((summary, index, list) => Boolean(summary) && list.indexOf(summary) === index)
      .slice(0, 3);
    if (guidanceSummaries.length > 0) {
      context.adaptationGuidance = guidanceSummaries;
    }
  }

  if (domainSet.has("recommendation")) {
    const recommendationInsight = latestInsight(filteredInsights, "recommendation");
    if (recommendationInsight?.data?.kind === "recommendation") {
      const recommendations: LearnerRecommendationAction[] = recommendationInsight.data.recommendations ?? recommendationInsight.data.actions.map((label) => ({
        outcome: "reinforce",
        label,
        reason: recommendationInsight.summary,
      }));
      if (recommendations.length > 0) context.recommendations = recommendations.slice(0, 3);
    }
  }

  const recentActivityIds = evidence
    .slice()
    .sort((first, second) => second.observedAt.localeCompare(first.observedAt))
    .flatMap((entry) => entry.source.activityId ? [entry.source.activityId] : [])
    .filter((id, index, values) => values.indexOf(id) === index)
    .slice(0, 10);
  if (recentActivityIds.length > 0) context.recentActivityIds = recentActivityIds;

  const recentEvidence = evidence
    .slice()
    .sort((first, second) => second.observedAt.localeCompare(first.observedAt));

  return {
    contractVersion: "1",
    purpose: request.purpose,
    context,
    evidenceSummary: {
      recentEvidenceTypes: [...new Set(recentEvidence.map((entry) => entry.type))].slice(0, 10),
      latestEvidenceAt: recentEvidence[0]?.observedAt ?? null,
    },
    limitations: [
      "Context is purpose-scoped and excludes raw learner responses.",
      request.organizationId
        ? "Organization-scoped intelligence is pinned to the explicitly authorized organization boundary."
        : "Organization-scoped intelligence follows the learner's most recently accessed Learn course and is not mixed across institutions implicitly.",
      delegatedTeacher
        ? "Delegated instructional support is pinned to the explicitly authorized course; broader organization-level derived insights are withheld until derived-insight provenance supports course scope."
        : "Self-service context follows the requesting learner's authorized product purpose.",
      "Proficiency is returned only when an active, evidence-backed CEFR insight exists.",
      "Recommendations are revisable next-step guidance, not mastery or proficiency determinations.",
      "Recent activity is evidence of participation, not a mastery determination.",
      "Legacy Learn evidence is normalized at the repository boundary until its producer is migrated.",
    ],
  };
}

/**
 * Trusted Core read boundary for learner context. Self-service remains the
 * default. The only v1 delegated read is Lurexa Learn teacher instructional
 * support, explicitly organization- and course-scoped. A membership role is
 * affiliation, not sufficient authority: every delegated educator requires an
 * active qualification linked to a teaching authorization for the exact course.
 * Lurexa Teach has no delegated student-context entitlement.
 */
export async function getScopedLearnerContext(input: {
  actorId: string;
  request: LearnerContextRequest;
}): Promise<ScopedLearnerContext> {
  const { request } = input;
  assertProductPurpose(request);
  await authorizeContextRead(input);

  const domains = request.domains.filter((domain) => allowedDomains.includes(domain));
  const database = getServerFirestore();
  const evidenceRepository = new FirestoreLearningEvidenceRepository();
  const insightRepository = new FirestoreLearnerInsightRepository();

  const [progressSnapshot, allEvidence, allInsights, profileSnapshot] = await Promise.all([
    database.collection("progress").where("studentId", "==", request.learnerId).get(),
    evidenceRepository.listByLearner(request.learnerId),
    insightRepository.listActiveByLearner(request.learnerId),
    database.collection("learner-profiles").doc(request.learnerId).get(),
  ]);

  const allProgress = progressSnapshot.docs
    .map((snapshot) => snapshot.data() as StudentProgress)
    .sort((first, second) => second.lastAccessedAt.localeCompare(first.lastAccessedAt));

  let activeOrganizationId: string | null = request.organizationId ?? null;
  let progress = allProgress;
  if (request.courseId) {
    progress = allProgress.filter((record) => record.courseId === request.courseId);
  } else if (request.organizationId) {
    const organizationCourses = await database.collection("courses").where("orgId", "==", request.organizationId).get();
    const courseIds = new Set(organizationCourses.docs.map((document) => document.id));
    progress = allProgress.filter((record) => courseIds.has(record.courseId));
  } else {
    const latestProgress = allProgress[0];
    const latestCourseSnapshot = latestProgress
      ? await database.collection("courses").doc(latestProgress.courseId).get()
      : null;
    activeOrganizationId = latestCourseSnapshot?.exists && typeof latestCourseSnapshot.data()?.orgId === "string"
      ? latestCourseSnapshot.data()!.orgId as string
      : null;
  }

  const latestProgress = progress[0];
  const delegatedTeacher = request.purpose === "teacher_instructional_support" && input.actorId !== request.learnerId;
  const evidence = scopeEvidence(allEvidence, activeOrganizationId, delegatedTeacher ? request.courseId : undefined);
  const insights = delegatedTeacher
    ? []
    : scopeInsights(allInsights, activeOrganizationId, request);

  const profile = profileSnapshot.exists ? profileSnapshot.data() as { goals?: unknown } : null;
  const declaredGoals = Array.isArray(profile?.goals)
    ? profile.goals.filter((goal): goal is string => typeof goal === "string")
    : [];

  return projectScopedLearnerContext({
    request,
    activeOrganizationId,
    delegatedTeacher,
    domains,
    evidence,
    insights,
    declaredGoals,
    latestProgress,
  });
}
