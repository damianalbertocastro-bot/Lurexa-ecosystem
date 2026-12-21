import { createHash } from "node:crypto";
import type {
  EducatorProfile,
  TeachCredentialAward,
  TeachCredentialDefinition,
  TeachEnrollment,
  TeachEvidenceReviewDecision,
  TeachEvidenceReviewResult,
  TeachEvidenceSubmission,
  TeachPublicCredentialRecord,
  TeachRecommendation,
} from "@lurexa/types";
import {
  assertTeachActorScope,
  resolveTrustedTeachActor,
  type TrustedTeachActor,
} from "./core/teach-authz.server";
import { getServerFirestore } from "./firebase-admin.server";
import { TEACH_MVP_CREDENTIALS } from "./teach-catalog";
import { evaluateTeachCredential } from "./teach-credential";
import { resolveTeachCommercialAccess } from "./teach-entitlements.server";
import { TeachMindService } from "./teach-mind.service";

export type TrustedTeachReviewer = TrustedTeachActor;
export type TeachEvidenceQueueFilter = "submitted" | "verified" | "rejected" | "all";

function asEvidence(id: string, data: FirebaseFirestore.DocumentData): TeachEvidenceSubmission {
  return { id, ...data } as TeachEvidenceSubmission;
}
function asEnrollment(id: string, data: FirebaseFirestore.DocumentData): TeachEnrollment {
  return { id, ...data } as TeachEnrollment;
}
function asAward(id: string, data: FirebaseFirestore.DocumentData): TeachCredentialAward {
  return { id, ...data } as TeachCredentialAward;
}
function asDefinition(id: string, data: FirebaseFirestore.DocumentData): TeachCredentialDefinition {
  return { id, ...data } as TeachCredentialDefinition;
}

async function enrichEducatorMetadata<T extends { userId: string }>(
  items: T[],
): Promise<Array<T & { educatorDisplayName?: string; educatorEmail?: string }>> {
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
        // Non-blocking metadata enrichment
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

async function loadCredentialDefinitions(): Promise<TeachCredentialDefinition[]> {
  const snapshot = await getServerFirestore().collection("teachCredentialDefinitions").where("active", "==", true).get();
  if (!snapshot.empty) return snapshot.docs.map((item) => asDefinition(item.id, item.data()));
  return TEACH_MVP_CREDENTIALS;
}

function matchingEvidenceIds(definition: TeachCredentialDefinition, evidence: TeachEvidenceSubmission[]): string[] {
  const competencyIds = definition.requirements
    .filter((requirement) => requirement.type === "verified-evidence" && requirement.competencyId)
    .map((requirement) => requirement.competencyId!);
  return evidence
    .filter((item) => item.status === "verified")
    .filter((item) => competencyIds.length === 0 || item.competencyIds.some((id) => competencyIds.includes(id)))
    .map((item) => item.id);
}

function verificationCode(userId: string, credentialId: string): string {
  const digest = createHash("sha256").update(`${userId}:${credentialId}`).digest("hex").slice(0, 16).toUpperCase();
  return `LTX-${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}-${digest.slice(12, 16)}`;
}

function credentialRecommendation(userId: string, awards: TeachCredentialAward[], sourceEvidenceIds: string[]): TeachRecommendation {
  const award = awards[0]!;
  return {
    id: `teach-mvp-${userId}`,
    userId,
    title: awards.length === 1 ? "You earned a new professional credential." : `You earned ${awards.length} new professional credentials.`,
    rationale: `Verified professional evidence now satisfies the requirements for ${award.credentialId}${awards.length > 1 ? " and additional credentials" : ""}. Your next step should build on that demonstrated capability.`,
    actionLabel: "View credentials",
    actionHref: "/certifications",
    priority: "high",
    status: "active",
    sourceEvidenceIds,
    createdAt: new Date().toISOString(),
  };
}

export function commercialGateCredentialRecommendation(
  userId: string,
  blockedCredentialIds: string[],
  sourceEvidenceIds: string[],
): TeachRecommendation {
  return {
    id: `teach-mvp-${userId}`,
    userId,
    title:
      blockedCredentialIds.length === 1
        ? "Upgrade to Teach Pro to issue your verified credential."
        : `Upgrade to Teach Pro to issue ${blockedCredentialIds.length} verified credentials.`,
    rationale: `Verified professional evidence now satisfies ${blockedCredentialIds.join(", ")}. Activate Lurexa Teach Pro, Teach for Schools, or a verified educator grant to mint your public LTX verification code.`,
    actionLabel: "View Teach Pro plans",
    actionHref: "/billing",
    priority: "high",
    status: "active",
    sourceEvidenceIds,
    createdAt: new Date().toISOString(),
  };
}

function rejectedEvidenceRecommendation(userId: string, evidence: TeachEvidenceSubmission): TeachRecommendation {
  return {
    id: `teach-mvp-${userId}`,
    userId,
    title: "Revise your professional evidence before resubmitting.",
    rationale: evidence.reviewerNote || "The submitted evidence needs another iteration before it can be verified as professional evidence.",
    actionLabel: "Review evidence portfolio",
    actionHref: "/growth",
    priority: "high",
    status: "active",
    sourceEvidenceIds: [evidence.id],
    createdAt: new Date().toISOString(),
  };
}

export const TeachReviewServerService = {
  async authenticate(authorization: string | null): Promise<TrustedTeachReviewer> {
    return resolveTrustedTeachActor(authorization, "evidence");
  },

  async listSubmittedEvidence(
    actor: TrustedTeachReviewer,
    status: TeachEvidenceQueueFilter = "submitted",
  ): Promise<TeachEvidenceSubmission[]> {
    assertTeachActorScope(actor, "evidence");
    const collectionRef = getServerFirestore().collection("teachEvidence");
    const snapshot =
      status === "all"
        ? await collectionRef.limit(150).get()
        : await collectionRef.where("status", "==", status).orderBy("createdAt", "asc").get();

    const rows = snapshot.docs.map((item) => asEvidence(item.id, item.data()));
    if (status === "all") {
      rows.sort((a, b) => (b.reviewedAt ?? b.createdAt).localeCompare(a.reviewedAt ?? a.createdAt));
    }
    return enrichEducatorMetadata(rows);
  },

  async reconcileEducatorState(userId: string, actorId = "system:teach-credential-engine") {
    const database = getServerFirestore();
    const [profileSnapshot, enrollmentSnapshot, evidenceSnapshot, awardSnapshot, definitions, commercialAccess] = await Promise.all([
      database.collection("educatorProfiles").doc(userId).get(),
      database.collection("teachEnrollments").where("userId", "==", userId).get(),
      database.collection("teachEvidence").where("userId", "==", userId).get(),
      database.collection("teachCredentialAwards").where("userId", "==", userId).get(),
      loadCredentialDefinitions(),
      resolveTeachCommercialAccess({ userId }),
    ]);
    const profile = profileSnapshot.exists ? ({ userId, ...profileSnapshot.data() } as EducatorProfile) : null;
    const enrollments = enrollmentSnapshot.docs.map((item) => asEnrollment(item.id, item.data()));
    const evidence = evidenceSnapshot.docs.map((item) => asEvidence(item.id, item.data()));
    const existingAwards = awardSnapshot.docs.map((item) => asAward(item.id, item.data()));
    const existingCredentialIds = new Set(existingAwards.map((item) => item.credentialId));
    const timestamp = new Date().toISOString();
    const newlyAwardedCredentials: TeachCredentialAward[] = [];
    const publicRecords: TeachPublicCredentialRecord[] = [];
    const eligibleDefinitions = definitions.filter(
      (definition) =>
        !existingCredentialIds.has(definition.id)
        && evaluateTeachCredential(definition, profile, enrollments, evidence).eligible,
    );

    const blockedByCommercialTier = !commercialAccess.canIssueCredentials;
    const blockedCredentialIds = blockedByCommercialTier
      ? eligibleDefinitions.map((definition) => definition.id)
      : [];
    const commercialGateNote = blockedByCommercialTier
      ? blockedCredentialIds.length > 0
        ? "Your verified evidence satisfies credential requirements, but issuing public LTX verification codes requires Lurexa Teach Pro, Teach for Schools, or a verified educator grant."
        : "Public LTX credential issuance requires Lurexa Teach Pro, Teach for Schools, or a verified educator grant."
      : undefined;

    if (!blockedByCommercialTier) {
      for (const definition of eligibleDefinitions) {
        const id = `${userId}_${definition.id}`;
        const code = verificationCode(userId, definition.id);
        newlyAwardedCredentials.push({
          id,
          credentialId: definition.id,
          userId,
          awardedAt: timestamp,
          awardedBy: actorId,
          evidenceIds: matchingEvidenceIds(definition, evidence),
          verificationCode: code,
        });
        publicRecords.push({
          verificationCode: code,
          credentialId: definition.id,
          credentialName: definition.name,
          credentialDescription: definition.description,
          educatorDisplayName: profile?.displayName ?? "Lurexa educator",
          issuer: "Lurexa Learning Technologies",
          awardedAt: timestamp,
          status: "valid",
        });
      }
    }

    let recommendation: TeachRecommendation | null = null;
    if (profile) {
      if (newlyAwardedCredentials.length > 0) {
        recommendation = credentialRecommendation(
          userId,
          newlyAwardedCredentials,
          Array.from(new Set(newlyAwardedCredentials.flatMap((award) => award.evidenceIds))),
        );
      } else if (blockedByCommercialTier && blockedCredentialIds.length > 0) {
        const blockedEvidenceIds = Array.from(
          new Set(eligibleDefinitions.flatMap((definition) => matchingEvidenceIds(definition, evidence))),
        );
        recommendation = commercialGateCredentialRecommendation(userId, blockedCredentialIds, blockedEvidenceIds);
      } else {
        recommendation = TeachMindService.recommendNextStep(profile, enrollments, evidence);
      }
    }

    const batch = database.batch();
    for (const award of newlyAwardedCredentials) batch.set(database.collection("teachCredentialAwards").doc(award.id), award, { merge: false });
    for (const record of publicRecords) batch.set(database.collection("teachPublicCredentials").doc(record.verificationCode), record, { merge: false });
    if (recommendation) batch.set(database.collection("teachRecommendations").doc(recommendation.id), recommendation, { merge: false });
    if (newlyAwardedCredentials.length > 0 || recommendation) await batch.commit();
    return {
      newlyAwardedCredentials,
      recommendation,
      blockedByCommercialTier,
      blockedCredentialIds,
      ...(commercialGateNote ? { commercialGateNote } : {}),
    };
  },

  async getPublicCredential(code: string): Promise<TeachPublicCredentialRecord | null> {
    const snapshot = await getServerFirestore().collection("teachPublicCredentials").doc(code.trim().toUpperCase()).get();
    return snapshot.exists ? (snapshot.data() as TeachPublicCredentialRecord) : null;
  },

  async reviewEvidence(
    actor: TrustedTeachReviewer,
    evidenceId: string,
    decision: TeachEvidenceReviewDecision,
    reviewerNote: string,
  ): Promise<TeachEvidenceReviewResult> {
    assertTeachActorScope(actor, "evidence");
    if (!reviewerNote.trim()) throw new Error("A reviewer note is required.");
    const database = getServerFirestore();
    const evidenceRef = database.collection("teachEvidence").doc(evidenceId);
    const timestamp = new Date().toISOString();
    const reviewedEvidence = await database.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(evidenceRef);
      if (!snapshot.exists) throw new Error("Evidence submission not found.");
      const evidence = asEvidence(snapshot.id, snapshot.data()!);
      if (evidence.status !== "submitted") throw new Error("Only submitted evidence can be reviewed.");
      if (evidence.userId === actor.uid) throw new Error("Reviewers cannot verify their own professional evidence.");
      const next: TeachEvidenceSubmission = {
        ...evidence,
        status: decision,
        reviewerId: actor.uid,
        reviewerNote: reviewerNote.trim(),
        reviewedAt: timestamp,
        updatedAt: timestamp,
        ...(decision === "verified" ? { verifiedAt: timestamp } : {}),
      };
      transaction.set(evidenceRef, next, { merge: false });
      return next;
    });
    if (decision === "rejected") {
      const recommendation = rejectedEvidenceRecommendation(reviewedEvidence.userId, reviewedEvidence);
      await database.collection("teachRecommendations").doc(recommendation.id).set(recommendation, { merge: false });
      return { evidence: reviewedEvidence, newlyAwardedCredentials: [], recommendation };
    }
    const reconciled = await this.reconcileEducatorState(reviewedEvidence.userId, "system:teach-credential-engine");
    return { evidence: reviewedEvidence, ...reconciled };
  },
};
