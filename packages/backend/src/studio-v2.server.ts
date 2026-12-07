import type {
  CefrLevel,
  CefrLinguisticValidationReportV1,
  EnglishSkill,
  KnowledgeObjectStatus,
  LearningActivity,
  LearningActivityType,
  StudioCefrCompanionMode,
  StudioKnowledgeObjectV2,
  StudioL1ProfileCode,
} from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import type { AuthenticatedActor } from "./course-platform.server";
import { AIGateway } from "./mind/ai-gateway.server";
import { StudioAuthoringService } from "./studio-authoring.service";

const STUDIO_COLLECTION = "studio-knowledge-objects";
const ALLOWED_AUTHOR_ROLES = new Set(["author", "teacher", "admin", "super_admin", "owner"]);
const ALLOWED_REVIEWER_ROLES = new Set(["reviewer", "admin", "super_admin", "owner"]);
const ALLOWED_CEFR = new Set<CefrLevel>(["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"]);
const ALLOWED_ACTIVITY_TYPES = new Set<LearningActivityType>([
  "single_choice",
  "multiple_selection",
  "sentence_builder",
  "short_response",
  "minimal_pair_discrimination",
  "cloze_dialogue",
  "error_spotting",
  "mediation_relay",
  "online_interaction",
  "timed_fluency",
]);

export interface StudioActorAccess {
  canAuthor: boolean;
  canReview: boolean;
  organizationId: string;
  role: string;
}

export function incrementSemverMinor(current?: string): string {
  if (!current) return "1.0.0";
  const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return "1.1.0";
  return `${match[1]}.${Number(match[2]) + 1}.0`;
}

export function incrementSemverMajor(current?: string): string {
  if (!current) return "2.0.0";
  const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return "2.0.0";
  return `${Number(match[1]) + 1}.0.0`;
}

export async function resolveStudioActorAccess(actor: AuthenticatedActor): Promise<StudioActorAccess> {
  const database = getServerFirestore();
  const userSnap = await database.collection("users").doc(actor.uid).get();
  const userRole = typeof userSnap.data()?.role === "string" ? userSnap.data()!.role : "";
  let bestRole = userRole;
  let orgId = "org-lurexa-global";

  const memberships = await database.collection("user-memberships").doc(actor.uid).collection("organizations").get();
  for (const doc of memberships.docs) {
    const memberSnap = await database.collection("organizations").doc(doc.id).collection("members").doc(actor.uid).get();
    const memberRole = typeof memberSnap.data()?.role === "string" ? memberSnap.data()!.role : "";
    if (memberSnap.exists && memberRole) {
      orgId = doc.id;
      if (ALLOWED_REVIEWER_ROLES.has(memberRole) || !ALLOWED_AUTHOR_ROLES.has(bestRole)) {
        bestRole = memberRole;
      }
    }
  }

  return {
    canAuthor: ALLOWED_AUTHOR_ROLES.has(bestRole),
    canReview: ALLOWED_REVIEWER_ROLES.has(bestRole),
    organizationId: orgId,
    role: bestRole || "student",
  };
}

export function validateStudioV2Payload(input: Partial<StudioKnowledgeObjectV2>): {
  valid: boolean;
  errors: string[];
  lintReport: CefrLinguisticValidationReportV1;
} {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 3) errors.push("name must be at least 3 characters.");
  if (!input.cefrLevel || !ALLOWED_CEFR.has(input.cefrLevel)) errors.push("cefrLevel must be PRE_A1 through C2.");
  if (!input.pedagogicalObjective || input.pedagogicalObjective.trim().length < 10) {
    errors.push("pedagogicalObjective (AGENTS.md AI/pedagogical declaration) is required (min 10 chars).");
  }
  if (!input.expectedLearnerAction || input.expectedLearnerAction.trim().length < 5) {
    errors.push("expectedLearnerAction is required.");
  }
  if (!input.feedbackBehavior || input.feedbackBehavior.trim().length < 5) {
    errors.push("feedbackBehavior is required.");
  }
  if (!input.competencyIds || input.competencyIds.length === 0) {
    errors.push("At least one stable competencyId is required.");
  }
  if (input.activity && !ALLOWED_ACTIVITY_TYPES.has(input.activity.type)) {
    errors.push(`Unsupported LearningActivity type: ${String(input.activity.type)}`);
  }

  const promptForLint =
    input.promptPreview?.trim() ||
    input.activity?.prompt?.trim() ||
    input.canDoStatement?.trim() ||
    input.pedagogicalObjective?.trim() ||
    "";
  const lintReport = StudioAuthoringService.lintCefrLinguistics(
    promptForLint,
    (input.cefrLevel && ALLOWED_CEFR.has(input.cefrLevel) ? input.cefrLevel : "A1") as CefrLevel
  );

  // Validate option/answer integrity when an objective single/multiple/sentence activity is attached
  if (
    input.activity &&
    (input.activity.type === "single_choice" ||
      input.activity.type === "multiple_selection" ||
      input.activity.type === "sentence_builder")
  ) {
    const opts = input.activity.options ?? [];
    const ans = input.activity.correctAnswers ?? [];
    if (opts.length > 0 && ans.some((a) => !opts.includes(a))) {
      errors.push("Activity answer key contains a value not present in options.");
      lintReport.answerIntegrityIssues = [...(lintReport.answerIntegrityIssues ?? []), "Correct answer missing from options list."];
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    lintReport,
  };
}

export const StudioV2ServerService = {
  async listObjects(
    actor: AuthenticatedActor,
    options?: { publishedOnly?: boolean; cefrLevel?: CefrLevel }
  ): Promise<{ objects: StudioKnowledgeObjectV2[]; access: StudioActorAccess }> {
    const access = await resolveStudioActorAccess(actor);
    if (!options?.publishedOnly && !access.canAuthor) {
      throw new Error("Lurexa Studio authoring access requires an authorized educator, author, or admin role.");
    }

    const database = getServerFirestore();
    const snapshot = await database.collection(STUDIO_COLLECTION).orderBy("updatedAt", "desc").limit(120).get();
    const all = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as StudioKnowledgeObjectV2);

    const visible = all.filter((item) => {
      if (options?.cefrLevel && item.cefrLevel !== options.cefrLevel) return false;
      if (options?.publishedOnly) return item.status === "published";
      // Org-scoped visibility: own org items + published ecosystem catalog + super_admin/owner all
      if (access.role === "super_admin" || access.role === "owner") return true;
      return item.status === "published" || item.organizationId === access.organizationId || item.authorUid === actor.uid;
    });

    return { objects: visible, access };
  },

  async upsertDraft(
    actor: AuthenticatedActor,
    rawBody: Record<string, unknown>
  ): Promise<{ object: StudioKnowledgeObjectV2; lintReport: CefrLinguisticValidationReportV1; created: boolean }> {
    const access = await resolveStudioActorAccess(actor);
    if (!access.canAuthor) {
      throw new Error("Lurexa Studio authoring access requires an authorized educator, author, or admin role.");
    }

    const rawId = typeof rawBody.id === "string" ? rawBody.id.trim() : "";
    if (rawId && !/^[A-Za-z0-9_:-]{3,96}$/.test(rawId)) {
      throw new Error("Invalid Knowledge Object ID.");
    }

    const cefrLevel = (typeof rawBody.cefrLevel === "string" ? rawBody.cefrLevel.trim().toUpperCase() : "A1") as CefrLevel;
    const skills = Array.isArray(rawBody.skills)
      ? (rawBody.skills.filter((s): s is EnglishSkill => typeof s === "string") as EnglishSkill[])
      : (["speaking", "vocabulary"] as EnglishSkill[]);
    const competencyIds = Array.isArray(rawBody.competencyIds)
      ? rawBody.competencyIds.filter((c): c is string => typeof c === "string" && c.trim().length > 0).slice(0, 20)
      : ["EN.A1.SPEAK.GENERAL"];
    const l1ProfileIds = Array.isArray(rawBody.l1ProfileIds)
      ? (rawBody.l1ProfileIds.filter((x): x is StudioL1ProfileCode =>
          ["es-DO", "es-PR", "es-MX", "es-CO"].includes(String(x))
        ) as StudioL1ProfileCode[])
      : (["es-DO"] as StudioL1ProfileCode[]);
    const cefrModes = Array.isArray(rawBody.cefrModes)
      ? (rawBody.cefrModes.filter((x): x is StudioCefrCompanionMode =>
          ["MED", "ONLINE", "PLURI"].includes(String(x))
        ) as StudioCefrCompanionMode[])
      : [];

    const candidate: Partial<StudioKnowledgeObjectV2> = {
      name: typeof rawBody.name === "string" ? rawBody.name.trim().slice(0, 160) : "",
      cefrLevel,
      domain: (["phonology", "grammar", "lexicon", "pragmatics", "discourse"].includes(String(rawBody.domain))
        ? rawBody.domain
        : "vocabulary" === rawBody.domain
          ? "lexicon"
          : "phonology") as StudioKnowledgeObjectV2["domain"],
      skills: skills.length > 0 ? skills : ["speaking"],
      competencyIds,
      canDoStatement:
        typeof rawBody.canDoStatement === "string" && rawBody.canDoStatement.trim()
          ? rawBody.canDoStatement.trim().slice(0, 300)
          : `Can complete ${cefrLevel} communicative tasks accurately.`,
      pacingMode: (["core", "extended", "both"].includes(String(rawBody.pacingMode))
        ? rawBody.pacingMode
        : "core") as StudioKnowledgeObjectV2["pacingMode"],
      coreEstimatedMinutes:
        typeof rawBody.coreEstimatedMinutes === "number" && Number.isFinite(rawBody.coreEstimatedMinutes)
          ? Math.max(1, Math.min(60, Math.round(rawBody.coreEstimatedMinutes)))
          : 5,
      culturalContext: (["dominican", "caribbean", "latin_american", "global"].includes(String(rawBody.culturalContext))
        ? rawBody.culturalContext
        : "dominican") as StudioKnowledgeObjectV2["culturalContext"],
      l1ProfileIds: l1ProfileIds.length > 0 ? l1ProfileIds : ["es-DO"],
      cefrModes,
      pedagogicalObjective:
        typeof rawBody.pedagogicalObjective === "string" ? rawBody.pedagogicalObjective.trim().slice(0, 600) : "",
      expectedLearnerAction:
        typeof rawBody.expectedLearnerAction === "string" && rawBody.expectedLearnerAction.trim()
          ? rawBody.expectedLearnerAction.trim().slice(0, 300)
          : "Produce or select the target English form accurately in context.",
      feedbackBehavior:
        typeof rawBody.feedbackBehavior === "string" && rawBody.feedbackBehavior.trim()
          ? rawBody.feedbackBehavior.trim().slice(0, 300)
          : "Provide immediate, confidence-safe formative feedback and intelligibility cues.",
      evidencePurpose: (["diagnostic", "practice", "mastery_check", "remediation"].includes(String(rawBody.evidencePurpose))
        ? rawBody.evidencePurpose
        : "practice") as StudioKnowledgeObjectV2["evidencePurpose"],
      activity: rawBody.activity as LearningActivity | undefined,
      capability: rawBody.capability as StudioKnowledgeObjectV2["capability"],
      promptPreview:
        typeof rawBody.promptPreview === "string"
          ? rawBody.promptPreview.trim().slice(0, 1200)
          : typeof (rawBody.activity as { prompt?: string } | undefined)?.prompt === "string"
            ? (rawBody.activity as { prompt: string }).prompt.trim().slice(0, 1200)
            : "",
      l1TransferNotes: typeof rawBody.l1TransferNotes === "string" ? rawBody.l1TransferNotes.trim().slice(0, 500) : undefined,
    };

    const validation = validateStudioV2Payload(candidate);
    if (!validation.valid) {
      throw new Error(`Studio Knowledge Object validation failed: ${validation.errors.join(" ")}`);
    }

    const database = getServerFirestore();
    const docId = rawId || `ko_${cefrLevel.toLowerCase()}_${Date.now().toString(36)}_${actor.uid.slice(0, 6)}`;
    const ref = database.collection(STUDIO_COLLECTION).doc(docId);
    const existingSnap = await ref.get();
    const now = new Date().toISOString();

    if (existingSnap.exists) {
      const existing = existingSnap.data() as StudioKnowledgeObjectV2;
      // Prevent IDOR: only original author or reviewer/admin may update an existing draft
      if (existing.authorUid && existing.authorUid !== actor.uid && !access.canReview) {
        throw new Error("You do not have permission to overwrite another author's Knowledge Object.");
      }
      // Immutability guardrail: published objects can NEVER be mutated in place
      if (existing.status === "published") {
        throw new Error(
          "Published Knowledge Objects are immutable. Use the version-fork transition action to create a new draft version."
        );
      }
    }

    // Authors can only save as draft or in_review on POST; approving/publishing requires /transition with reviewer RBAC
    const requestedStatus = rawBody.status === "in_review" ? "in_review" : "draft";
    const version = existingSnap.exists
      ? incrementSemverMinor(typeof existingSnap.data()?.version === "string" ? existingSnap.data()!.version : "1.0.0")
      : "1.0.0";

    const record: StudioKnowledgeObjectV2 = {
      contractVersion: "2",
      id: docId,
      organizationId: access.organizationId,
      name: candidate.name!,
      version,
      status: requestedStatus,
      cefrLevel: candidate.cefrLevel!,
      domain: candidate.domain!,
      skills: candidate.skills!,
      competencyIds: candidate.competencyIds!,
      canDoStatement: candidate.canDoStatement!,
      pacingMode: candidate.pacingMode!,
      coreEstimatedMinutes: candidate.coreEstimatedMinutes!,
      culturalContext: candidate.culturalContext!,
      l1ProfileIds: candidate.l1ProfileIds!,
      cefrModes: candidate.cefrModes!,
      pedagogicalObjective: candidate.pedagogicalObjective!,
      expectedLearnerAction: candidate.expectedLearnerAction!,
      feedbackBehavior: candidate.feedbackBehavior!,
      evidencePurpose: candidate.evidencePurpose!,
      ...(candidate.activity ? { activity: candidate.activity } : {}),
      ...(candidate.capability ? { capability: candidate.capability } : {}),
      promptPreview: candidate.promptPreview!,
      ...(candidate.l1TransferNotes ? { l1TransferNotes: candidate.l1TransferNotes } : {}),
      authorUid: existingSnap.exists && existingSnap.data()?.authorUid ? String(existingSnap.data()!.authorUid) : actor.uid,
      createdAt: existingSnap.exists && typeof existingSnap.data()?.createdAt === "string" ? existingSnap.data()!.createdAt : now,
      updatedAt: now,
    };

    await ref.set(record, { merge: false });
    await ref.collection("versions").doc(version).set(record, { merge: false });

    return { object: record, lintReport: validation.lintReport, created: !existingSnap.exists };
  },

  async transitionStatus(
    actor: AuthenticatedActor,
    id: string,
    targetAction: "submit_review" | "approve" | "publish" | "fork_new_version",
    reviewNotes?: string
  ): Promise<StudioKnowledgeObjectV2> {
    const access = await resolveStudioActorAccess(actor);
    if (!access.canAuthor) {
      throw new Error("Lurexa Studio access is required.");
    }

    const database = getServerFirestore();
    const ref = database.collection(STUDIO_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new Error("Knowledge Object not found.");
    }
    const current = { id: snap.id, ...snap.data() } as StudioKnowledgeObjectV2;
    const now = new Date().toISOString();

    if (targetAction === "submit_review") {
      if (current.authorUid !== actor.uid && !access.canReview) {
        throw new Error("Only the author or a reviewer may submit this Knowledge Object for review.");
      }
      if (current.status !== "draft") {
        throw new Error("Only draft Knowledge Objects can be submitted for review.");
      }
      const updated: StudioKnowledgeObjectV2 = { ...current, status: "in_review", updatedAt: now };
      await ref.set(updated, { merge: false });
      return updated;
    }

    if (targetAction === "fork_new_version") {
      const forkedVersion = incrementSemverMajor(current.version);
      const forkedId = `${current.id}_v${forkedVersion.split(".")[0]}`;
      const forked: StudioKnowledgeObjectV2 = {
        ...current,
        id: forkedId,
        version: forkedVersion,
        status: "draft",
        authorUid: actor.uid,
        reviewerUid: undefined,
        reviewNotes: undefined,
        publishedAt: undefined,
        createdAt: now,
        updatedAt: now,
      };
      const forkedRef = database.collection(STUDIO_COLLECTION).doc(forkedId);
      await forkedRef.set(forked, { merge: false });
      await forkedRef.collection("versions").doc(forkedVersion).set(forked, { merge: false });
      return forked;
    }

    // approve or publish require strict reviewer RBAC
    if (!access.canReview) {
      throw new Error("Reviewer or admin role is required to approve or publish Knowledge Objects.");
    }

    const nextStatus: KnowledgeObjectStatus = targetAction === "approve" ? "approved" : "published";
    const nextVersion =
      targetAction === "publish" ? incrementSemverMinor(current.version) : current.version;
    const updated: StudioKnowledgeObjectV2 = {
      ...current,
      version: nextVersion,
      status: nextStatus,
      reviewerUid: actor.uid,
      reviewNotes: reviewNotes?.trim() || "Verified against CEFR competency & L1 intelligibility rubric.",
      ...(targetAction === "publish" ? { publishedAt: now } : {}),
      updatedAt: now,
    };

    await ref.set(updated, { merge: false });
    await ref.collection("versions").doc(nextVersion).set(updated, { merge: false });
    return updated;
  },

  /**
   * Mind-Backed AI Authoring Copilot enforcing all 5 AGENTS.md AI-content declarations + CEFR linting.
   */
  async generateDraftWithMind(
    actor: AuthenticatedActor,
    input: {
      topic: string;
      cefrLevel: CefrLevel;
      activityType: LearningActivityType;
      l1ProfileIds: StudioL1ProfileCode[];
      culturalContext: StudioKnowledgeObjectV2["culturalContext"];
      cefrModes?: StudioCefrCompanionMode[];
    }
  ): Promise<{ draft: Partial<StudioKnowledgeObjectV2>; lintReport: CefrLinguisticValidationReportV1; source: "mind_ai" | "template_fallback" }> {
    const access = await resolveStudioActorAccess(actor);
    if (!access.canAuthor) {
      throw new Error("Lurexa Studio authoring access is required to use the Mind AI Copilot.");
    }

    const topic = input.topic.trim();
    if (topic.length < 3) throw new Error("Provide a topic (at least 3 characters) for the Mind AI Copilot.");
    const cefr = ALLOWED_CEFR.has(input.cefrLevel) ? input.cefrLevel : "A1";
    const actType = ALLOWED_ACTIVITY_TYPES.has(input.activityType) ? input.activityType : "single_choice";
    const l1List = input.l1ProfileIds.length > 0 ? input.l1ProfileIds : (["es-DO"] as StudioL1ProfileCode[]);

    const prompt = [
      "You are Lurexa Mind's CEFR Curriculum Authoring Copilot for Lurexa Studio.",
      `Topic: ${topic}`,
      `Target CEFR: ${cefr}`,
      `Activity Type: ${actType}`,
      `Cultural Context: ${input.culturalContext}`,
      `Target Spanish L1 Profiles: ${l1List.join(", ")}`,
      `CEFR Companion Volume Modes: ${(input.cefrModes ?? []).join(", ") || "INTERACTION"}`,
      "",
      "Rules:",
      "- Optimize for communicative intelligibility — NEVER accent erasure.",
      "- Strictly calibrate vocabulary and sentence length to the target CEFR level.",
      "- Declare all 5 mandatory Lurexa pedagogical fields: pedagogicalObjective, competencyIds, expectedLearnerAction, feedbackBehavior, evidencePurpose.",
      "",
      'Return ONLY valid JSON: {"name":"...","canDoStatement":"...","pedagogicalObjective":"...","competencyIds":["EN.A1..."],"expectedLearnerAction":"...","feedbackBehavior":"...","evidencePurpose":"practice","promptPreview":"...","instructions":"...","options":["...","...","..."],"correctAnswers":["..."],"explanation":"...","l1TransferNotes":"..."}',
    ].join("\n");

    let draft: Partial<StudioKnowledgeObjectV2>;
    let source: "mind_ai" | "template_fallback" = "template_fallback";

    try {
      const aiRes = await AIGateway.execute({
        capabilityId: "studio_ai_copilot",
        product: "STUDIO",
        task: "lesson_generation",
        actorId: actor.uid,
        learnerId: actor.uid,
        organizationId: access.organizationId,
        cefr,
        systemInstruction:
          "You are Lurexa Mind's CEFR Curriculum Authoring Copilot. Always return strict JSON declaring objective, competencyIds, expectedLearnerAction, feedbackBehavior, and evidencePurpose. Optimize for intelligibility, never accent erasure.",
        input: prompt,
        responseMimeType: "application/json",
      });
      const parsed = JSON.parse(aiRes.text.trim()) as Record<string, unknown>;
      const options = Array.isArray(parsed.options)
        ? parsed.options.filter((o): o is string => typeof o === "string" && o.trim().length > 0)
        : ["Option A", "Option B", "Option C"];
      const correctAnswers = Array.isArray(parsed.correctAnswers)
        ? parsed.correctAnswers.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
        : [options[0]!];
      const promptPreview = typeof parsed.promptPreview === "string" ? parsed.promptPreview : `Practice ${topic} at CEFR ${cefr}.`;
      const competencyIds = Array.isArray(parsed.competencyIds) && parsed.competencyIds.length > 0
        ? parsed.competencyIds.map(String)
        : [`EN.${cefr}.SPEAK.${topic.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 18)}`];

      draft = {
        name: typeof parsed.name === "string" ? parsed.name : `${cefr}: ${topic}`,
        cefrLevel: cefr,
        domain: "pragmatics",
        skills: ["speaking", "listening", "vocabulary"],
        competencyIds,
        canDoStatement: typeof parsed.canDoStatement === "string" ? parsed.canDoStatement : `Can communicate about ${topic} at ${cefr} level.`,
        pacingMode: "core",
        coreEstimatedMinutes: 5,
        culturalContext: input.culturalContext,
        l1ProfileIds: l1List,
        cefrModes: input.cefrModes ?? [],
        pedagogicalObjective:
          typeof parsed.pedagogicalObjective === "string"
            ? parsed.pedagogicalObjective
            : `Build ${cefr} communicative control around ${topic}.`,
        expectedLearnerAction:
          typeof parsed.expectedLearnerAction === "string"
            ? parsed.expectedLearnerAction
            : "Complete the interactive prompt and review formative feedback.",
        feedbackBehavior:
          typeof parsed.feedbackBehavior === "string"
            ? parsed.feedbackBehavior
            : "Confirm meaning first and offer one clear intelligibility-first tip.",
        evidencePurpose: "practice",
        promptPreview,
        l1TransferNotes: typeof parsed.l1TransferNotes === "string" ? parsed.l1TransferNotes : undefined,
        activity: {
          schemaVersion: "1",
          type: actType,
          stage: "GUIDED_PRACTICE",
          title: typeof parsed.name === "string" ? parsed.name : `${cefr}: ${topic}`,
          instructions: typeof parsed.instructions === "string" ? parsed.instructions : "Choose or build the most natural English response.",
          prompt: promptPreview,
          ...(actType !== "short_response" ? { options, correctAnswers } : {}),
          explanation: typeof parsed.explanation === "string" ? parsed.explanation : "Clear, natural communicative choice.",
          competencyIds,
          estimatedMinutes: 4,
          required: true,
        },
      };
      source = "mind_ai";
    } catch {
      const compId = `EN.${cefr}.COMM.${topic.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 18)}`;
      const promptPreview = `Respond naturally in a ${input.culturalContext} conversation about ${topic}.`;
      draft = {
        name: `${cefr} Studio Object: ${topic}`,
        cefrLevel: cefr,
        domain: "pragmatics",
        skills: ["speaking", "listening", "vocabulary"],
        competencyIds: [compId],
        canDoStatement: `Can exchange clear information about ${topic} at CEFR ${cefr}.`,
        pacingMode: "core",
        coreEstimatedMinutes: 5,
        culturalContext: input.culturalContext,
        l1ProfileIds: l1List,
        cefrModes: input.cefrModes ?? [],
        pedagogicalObjective: `Develop intelligible ${cefr} communication around ${topic} with L1-aware scaffolding.`,
        expectedLearnerAction: "Respond to the prompt using clear vocabulary and target sentence patterns.",
        feedbackBehavior: "Deliver immediate formative explanation focused on meaning and intelligibility.",
        evidencePurpose: "practice",
        promptPreview,
        l1TransferNotes: `Tailored for ${l1List.join(", ")} speakers: monitor final consonant closure and natural rhythm.`,
        activity: {
          schemaVersion: "1",
          type: actType,
          stage: "GUIDED_PRACTICE",
          title: `${cefr} Practice: ${topic}`,
          instructions: "Select or produce the clearest English response for this scenario.",
          prompt: promptPreview,
          ...(actType !== "short_response"
            ? {
                options: [
                  `Could you help me with ${topic} today?`,
                  `I need help ${topic} yesterday.`,
                  `Help ${topic} no possible.`,
                ],
                correctAnswers: [`Could you help me with ${topic} today?`],
              }
            : {}),
          explanation: "Polite, intelligible phrasing suited for communicative clarity.",
          competencyIds: [compId],
          estimatedMinutes: 4,
          required: true,
        },
      };
    }

    const lintReport = StudioAuthoringService.lintCefrLinguistics(draft.promptPreview ?? "", cefr);
    return { draft, lintReport, source };
  },
};
