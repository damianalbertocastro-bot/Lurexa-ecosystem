import type {
  EducatorProfile,
  TeachAssessmentRequest,
  TeachAssessmentResult,
  TeachAssessmentReviewResult,
  TeachCefrLevel,
  VerifiedEducatorCompetency,
} from "@lurexa/types";
import {
  assertTeachActorScope,
  resolveTrustedTeachActor,
  type TrustedTeachActor,
} from "./core/teach-authz.server";
import { getServerFirestore } from "./firebase-admin.server";
import { TeachReviewServerService } from "./teach-review.server";

export type TrustedTeachAssessor = TrustedTeachActor;

function asAssessment(id: string, data: FirebaseFirestore.DocumentData): TeachAssessmentRequest {
  return { id, ...data } as TeachAssessmentRequest;
}

async function enrichAssessmentEducators(
  items: TeachAssessmentRequest[],
): Promise<TeachAssessmentRequest[]> {
  if (items.length === 0) return items;
  const database = getServerFirestore();
  const uniqueIds = Array.from(new Set(items.map((item) => item.userId)));
  const infoMap = new Map<string, { displayName?: string; email?: string }>();

  await Promise.all(
    uniqueIds.map(async (uid) => {
      try {
        const [edSnap, userSnap] = await Promise.all([
          database.collection("educatorProfiles").doc(uid).get(),
          database.collection("users").doc(uid).get(),
        ]);
        const edData = edSnap.exists ? edSnap.data() : undefined;
        const userData = userSnap.exists ? userSnap.data() : undefined;
        const displayName =
          (typeof edData?.displayName === "string" && edData.displayName.trim())
          || (typeof userData?.displayName === "string" && userData.displayName.trim())
          || undefined;
        const email =
          (typeof edData?.email === "string" && edData.email.trim())
          || (typeof userData?.email === "string" && userData.email.trim())
          || undefined;
        infoMap.set(uid, { displayName, email });
      } catch {
        // Non-blocking enrichment
      }
    }),
  );

  return items.map((item) => {
    const info = infoMap.get(item.userId);
    return {
      ...item,
      ...(info?.displayName ? { educatorDisplayName: info.displayName } : {}),
      ...(info?.email ? { educatorEmail: info.email } : {}),
    };
  });
}

export const TeachAssessmentServerService = {
  async authenticate(authorization: string | null): Promise<TrustedTeachAssessor> {
    return resolveTrustedTeachActor(authorization, "assessment");
  },

  async listPending(actor: TrustedTeachAssessor): Promise<TeachAssessmentRequest[]> {
    assertTeachActorScope(actor, "assessment");
    const snapshot = await getServerFirestore()
      .collection("teachAssessments")
      .where("status", "in", ["requested", "in_review"])
      .orderBy("requestedAt", "asc")
      .get();
    return enrichAssessmentEducators(snapshot.docs.map((item) => asAssessment(item.id, item.data())));
  },

  async completeAssessment(
    actor: TrustedTeachAssessor,
    assessmentId: string,
    input: {
      verifiedCefrLevel?: TeachCefrLevel;
      competencies: Array<{ id: string; name: string; level: number }>;
      summary: string;
      rubricVersion?: string;
    },
  ): Promise<TeachAssessmentReviewResult> {
    assertTeachActorScope(actor, "assessment");
    if (!input.summary.trim()) throw new Error("An assessment summary is required.");
    if (!input.verifiedCefrLevel && input.competencies.length === 0) {
      throw new Error("Record at least one verified assessment outcome.");
    }

    const database = getServerFirestore();
    const assessmentRef = database.collection("teachAssessments").doc(assessmentId);
    const resultRef = database.collection("teachAssessmentResults").doc(assessmentId);
    const timestamp = new Date().toISOString();

    const verifiedCompetencies: VerifiedEducatorCompetency[] = input.competencies.map((item) => ({
      id: item.id,
      name: item.name,
      level: Math.max(0, Math.min(5, item.level)),
      assessorId: actor.uid,
      assessmentId,
      verifiedAt: timestamp,
    }));

    const { assessment, result } = await database.runTransaction(async (transaction) => {
      // Phase 1: all reads before any writes
      const assessmentSnap = await transaction.get(assessmentRef);
      if (!assessmentSnap.exists) throw new Error("Assessment request not found.");
      const current = asAssessment(assessmentSnap.id, assessmentSnap.data()!);
      if (current.userId === actor.uid) {
        throw new Error("Assessors cannot verify their own professional assessment.");
      }
      if (!(["requested", "in_review"] as TeachAssessmentRequest["status"][]).includes(current.status)) {
        throw new Error("This assessment is no longer awaiting review.");
      }

      const profileRef = database.collection("educatorProfiles").doc(current.userId);
      const profileSnap = await transaction.get(profileRef);
      if (!profileSnap.exists) throw new Error("Educator profile not found.");

      const profile = { userId: current.userId, ...profileSnap.data() } as EducatorProfile;
      const merged = new Map((profile.verifiedCompetencies ?? []).map((item) => [item.id, item]));
      for (const competency of verifiedCompetencies) merged.set(competency.id, competency);

      const nextAssessment: TeachAssessmentRequest = {
        ...current,
        status: "completed",
        assessorId: actor.uid,
        startedAt: current.startedAt ?? timestamp,
        completedAt: timestamp,
        updatedAt: timestamp,
      };

      const nextResult: TeachAssessmentResult = {
        id: assessmentId,
        assessmentId,
        userId: current.userId,
        assessorId: actor.uid,
        ...(input.verifiedCefrLevel ? { verifiedCefrLevel: input.verifiedCefrLevel } : {}),
        verifiedCompetencies,
        summary: input.summary.trim(),
        rubricVersion: input.rubricVersion?.trim() || "teach-mvp-v1",
        completedAt: timestamp,
      };

      // Phase 2: atomic writes
      transaction.set(assessmentRef, nextAssessment, { merge: false });
      transaction.set(resultRef, nextResult, { merge: false });
      transaction.set(
        profileRef,
        {
          ...(input.verifiedCefrLevel ? { verifiedCefrLevel: input.verifiedCefrLevel } : {}),
          verifiedCompetencies: Array.from(merged.values()),
          updatedAt: timestamp,
        },
        { merge: true },
      );

      return { assessment: nextAssessment, result: nextResult };
    });

    const reconciled = await TeachReviewServerService.reconcileEducatorState(
      assessment.userId,
      `assessor:${actor.uid}`,
    );
    return { assessment, result, ...reconciled };
  },

  async rejectAssessment(
    actor: TrustedTeachAssessor,
    assessmentId: string,
    reason: string,
  ): Promise<TeachAssessmentRequest> {
    assertTeachActorScope(actor, "assessment");
    const trimmedReason = reason.trim();
    if (!trimmedReason) throw new Error("A rejection reason is required.");

    const database = getServerFirestore();
    const assessmentRef = database.collection("teachAssessments").doc(assessmentId);
    const timestamp = new Date().toISOString();

    return database.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(assessmentRef);
      if (!snapshot.exists) throw new Error("Assessment request not found.");
      const current = asAssessment(snapshot.id, snapshot.data()!);
      if (current.userId === actor.uid) {
        throw new Error("Assessors cannot reject their own professional assessment.");
      }
      if (!(["requested", "in_review"] as TeachAssessmentRequest["status"][]).includes(current.status)) {
        throw new Error("This assessment is no longer awaiting review.");
      }
      const next: TeachAssessmentRequest = {
        ...current,
        status: "rejected",
        assessorId: actor.uid,
        rejectionReason: trimmedReason,
        startedAt: current.startedAt ?? timestamp,
        completedAt: timestamp,
        updatedAt: timestamp,
      };
      transaction.set(assessmentRef, next, { merge: false });
      return next;
    });
  },
};
