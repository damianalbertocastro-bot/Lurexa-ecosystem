/* eslint-disable no-undef, turbo/no-undeclared-env-vars */

import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const projectId = process.env.GCLOUD_PROJECT ?? "lurexa-app";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("FIRESTORE_EMULATOR_HOST is required. Run this through Firebase emulators:exec.");
}

const app = initializeApp({ projectId }, `learn-progress-rules-${Date.now()}`);
const database = getFirestore(app);

async function createUser(label) {
  const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`,
      password: "LurexaTest123!",
      returnSecureToken: true,
    }),
  });
  if (!response.ok) throw new Error(`Unable to create emulator user: ${await response.text()}`);
  return response.json();
}

function documentUrl(collection, documentId, updateMask) {
  const base = `http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/${collection}/${documentId}`;
  if (!updateMask?.length) return base;
  const query = updateMask.map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`).join("&");
  return `${base}?${query}`;
}

async function firestoreRequest(token, method, collection, documentId, body, updateMask) {
  return fetch(documentUrl(collection, documentId, updateMask), {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function assertStatus(response, expected, description) {
  if (response.status !== expected) {
    throw new Error(`${description}: expected HTTP ${expected}, received ${response.status}.`);
  }
  console.log(`✓ ${description}`);
}

try {
  const owner = await createUser("owner");
  const other = await createUser("other");
  const suspendedUser = await createUser("suspended");
  const progressId = `${owner.localId}_lesson-a1-intro`;
  const suspendedProgressId = `${suspendedUser.localId}_lesson-a1-intro`;
  const evidenceId = `learn_${owner.localId}_lesson-a1-intro_quiz-1_1`;
  const insightId = `mind_next_step_${owner.localId}_lurexa-self-paced`;
  const tutorSessionId = `tutor_${owner.localId}`;
  const spokenEvidenceId = `spoken_${owner.localId}`;
  const retrievalId = `retrieval_${owner.localId}`;
  const interventionId = `intervention_${owner.localId}`;
  const now = new Date().toISOString();

  await Promise.all([
    database.collection("users").doc(owner.localId).set({
      id: owner.localId,
      uid: owner.localId,
      displayName: "Active Learner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    }),
    database.collection("users").doc(other.localId).set({
      id: other.localId,
      uid: other.localId,
      displayName: "Other Learner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    }),
    database.collection("users").doc(suspendedUser.localId).set({
      id: suspendedUser.localId,
      uid: suspendedUser.localId,
      displayName: "Suspended Learner",
      status: "suspended",
      createdAt: now,
      updatedAt: now,
    }),
  ]);

  await database.collection("progress").doc(progressId).set({
    id: progressId,
    studentId: owner.localId,
    lessonId: "lesson-a1-intro",
    moduleId: "module-a1-1",
    courseId: "course-a1",
    completed: false,
    status: "in_progress",
    startedAt: now,
    timeSpentSeconds: 0,
    attempts: [],
    lastAccessedAt: now,
  });

  await database.collection("progress").doc(suspendedProgressId).set({
    id: suspendedProgressId,
    studentId: suspendedUser.localId,
    lessonId: "lesson-a1-intro",
    moduleId: "module-a1-1",
    courseId: "course-a1",
    completed: false,
    status: "in_progress",
    startedAt: now,
    timeSpentSeconds: 0,
    attempts: [],
    lastAccessedAt: now,
  });

  await database.collection("learning-evidence").doc(evidenceId).set({
    contractVersion: "1",
    id: evidenceId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    source: {
      product: "learn",
      courseId: "course-a1",
      lessonId: "lesson-a1-intro",
      activityId: "quiz-1",
    },
    type: "assessment_result",
    observedAt: now,
    dataClassification: "standard",
    payload: { correct: true, attemptNumber: 1 },
    provenance: { method: "system_observed", actorId: owner.localId },
  });

  await database.collection("learner-insights").doc(insightId).set({
    id: insightId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    domain: "recommendation",
    summary: "Continue with supported practice.",
    confidence: 0.7,
    basedOnEvidenceIds: [evidenceId],
    data: {
      kind: "recommendation",
      actions: ["Continue"],
      recommendations: [{
        outcome: "continue",
        label: "Continue",
        reason: "Recent evidence supports normal continuation.",
        courseId: "course-a1",
        lessonId: "lesson-a1-intro",
      }],
      interpretationVersion: "learn-next-step-v1",
    },
    generatedAt: now,
  });

  await database.collection("learn-tutor-sessions").doc(tutorSessionId).set({
    id: tutorSessionId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    courseId: "course-a1",
    lessonId: "lesson-a1-intro",
    activityId: "roleplay-1",
    status: "active",
    transcript: [],
    provider: null,
    createdAt: now,
    updatedAt: now,
  });
  await database.collection("spoken-evidence").doc(spokenEvidenceId).set({
    id: spokenEvidenceId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    courseId: "course-a1",
    lessonId: "lesson-a1-intro",
    activityId: "speaking-1",
    storagePath: "server-only",
    observedAt: now,
  });
  await database.collection("retrieval-schedules").doc(retrievalId).set({
    id: retrievalId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    courseId: "course-a1",
    lessonId: "lesson-a1-intro",
    dueAt: now,
    status: "scheduled",
  });
  await database.collection("teacher-interventions").doc(interventionId).set({
    id: interventionId,
    learnerId: owner.localId,
    organizationId: "lurexa-self-paced",
    courseId: "course-a1",
    status: "open",
    createdAt: now,
  });

  assertStatus(
    await firestoreRequest(owner.idToken, "GET", "progress", progressId),
    200,
    "learner can read their own progress"
  );
  assertStatus(
    await firestoreRequest(suspendedUser.idToken, "GET", "progress", suspendedProgressId),
    403,
    "suspended learner cannot read progress"
  );
  assertStatus(
    await firestoreRequest(other.idToken, "GET", "progress", progressId),
    403,
    "another learner cannot read progress"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "progress", progressId, {
      fields: { completed: { booleanValue: true } },
    }),
    403,
    "learner clients cannot forge trusted progress writes"
  );
  assertStatus(
    await firestoreRequest(other.idToken, "PATCH", "progress", progressId, {
      fields: { completed: { booleanValue: true } },
    }),
    403,
    "another learner cannot write progress"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "GET", "learning-evidence", evidenceId),
    403,
    "learning evidence remains server-only even for its learner"
  );
  assertStatus(
    await firestoreRequest(other.idToken, "GET", "learning-evidence", evidenceId),
    403,
    "another learner cannot read learning evidence"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "GET", "learner-insights", insightId),
    403,
    "Mind recommendations remain behind the trusted Core read boundary"
  );
  assertStatus(
    await firestoreRequest(other.idToken, "GET", "learner-insights", insightId),
    403,
    "another learner cannot read persisted Mind recommendations"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "learner-insights", insightId, {
      fields: { summary: { stringValue: "Forged recommendation" } },
    }),
    403,
    "learner clients cannot manufacture trusted Mind recommendations"
  );

  // Seed & verify all server-only collections (403 GET + 403 PATCH)
  const serverOnlyFixtures = [
    ["learn-tutor-sessions", tutorSessionId, { learnerId: owner.localId }],
    ["spoken-evidence", spokenEvidenceId, { learnerId: owner.localId }],
    ["retrieval-schedules", retrievalId, { learnerId: owner.localId }],
    ["teacher-interventions", interventionId, { learnerId: owner.localId }],
    ["learner-profiles", owner.localId, { learnerId: owner.localId, nativeDialect: "es-DO" }],
    ["learners", owner.localId, { id: owner.localId, cefrLevel: "A1" }],
    ["mind-suggestions", `ms_${owner.localId}`, { learnerId: owner.localId, teacherId: other.localId }],
    ["mind_suggestion_calibration", `cal_${owner.localId}`, { teacherId: owner.localId }],
    ["human_credits", `hc_${owner.localId}`, { userId: owner.localId, balance: 2 }],
    ["human_credit_ledger", `hcl_${owner.localId}`, { userId: owner.localId, delta: 2 }],
    ["teacher_payout_ledger", `tp_${owner.localId}`, { teacherId: owner.localId, amount: 0 }],
    ["billing_entitlements", `ent_${owner.localId}`, { userId: owner.localId, tier: "basic", status: "active" }],
    ["billing_subscriptions", `sub_${owner.localId}`, { userId: owner.localId, status: "active" }],
    ["billing_invoices", `inv_${owner.localId}`, { userId: owner.localId, status: "pending_verification" }],
    ["billing_payments", `pay_${owner.localId}`, { userId: owner.localId, amount: 300 }],
    ["billing_webhook_events", `evt_${owner.localId}`, { processed: true }],
    ["billing_manual_grants_audit", `mga_${owner.localId}`, { userId: owner.localId }],
    ["billing_trials", `tr_${owner.localId}`, { userId: owner.localId }],
    ["whatsapp_retention_log", `wa_${owner.localId}`, { userId: owner.localId }],
    ["guardian_consents", `gc_${owner.localId}`, { learnerId: owner.localId, status: "verified" }],
    ["school_dpa_records", `dpa_${owner.localId}`, { organizationId: "org_test", status: "active" }],
    ["organization-slugs", `slug-${Date.now()}`, { orgId: "org_test" }],
    ["audit-events", `audit_${owner.localId}`, { actorId: owner.localId, eventType: "test" }],
  ];

  for (const [collection, id, payload] of serverOnlyFixtures) {
    await database.collection(collection).doc(id).set({ ...payload, updatedAt: now });
  }

  for (const [collection, id] of serverOnlyFixtures) {
    assertStatus(
      await firestoreRequest(owner.idToken, "GET", collection, id),
      403,
      `${collection} is not directly readable by clients`
    );
    assertStatus(
      await firestoreRequest(owner.idToken, "PATCH", collection, id, { fields: { forged: { booleanValue: true } } }),
      403,
      `${collection} cannot be forged by clients`
    );
  }

  // /users/{uid} privilege lockdown, bounds, and suspended-user write denial
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "users", owner.localId, {
      fields: { displayName: { stringValue: "Updated Learner" } },
    }, ["displayName"]),
    200,
    "active user can update bounded displayName"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "users", owner.localId, {
      fields: { displayName: { stringValue: "X".repeat(121) } },
    }, ["displayName"]),
    403,
    "oversized displayName (>120 chars) is rejected"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "users", owner.localId, {
      fields: {
        interests: {
          arrayValue: {
            values: Array.from({ length: 31 }, (_, i) => ({ stringValue: `interest-${i}` })),
          },
        },
      },
    }, ["interests"]),
    403,
    "oversized interests list (>30 items) is rejected"
  );
  for (const [field, value] of [
    ["role", { stringValue: "super_admin" }],
    ["subscriptionTier", { stringValue: "ultra" }],
    ["ageTier", { stringValue: "adult_18_plus" }],
    ["guardianConsentStatus", { stringValue: "verified" }],
    ["dateOfBirth", { stringValue: "1990-01-01" }],
    ["paidCheckoutEligible", { booleanValue: true }],
  ]) {
    assertStatus(
      await firestoreRequest(owner.idToken, "PATCH", "users", owner.localId, {
        fields: { [field]: value },
      }, [field]),
      403,
      `users/${field} privileged field cannot be written by client`
    );
  }
  assertStatus(
    await firestoreRequest(suspendedUser.idToken, "PATCH", "users", suspendedUser.localId, {
      fields: { displayName: { stringValue: "Blocked Edit" } },
    }, ["displayName"]),
    403,
    "suspended user cannot mutate their users profile"
  );

  // /educatorProfiles/{uid} bounds & privileged field checks
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "educatorProfiles", owner.localId, {
      fields: {
        userId: { stringValue: owner.localId },
        displayName: { stringValue: "Prof. Ana" },
        headline: { stringValue: "English Educator" },
      },
    }, ["userId", "displayName", "headline"]),
    200,
    "active user can create/update bounded educatorProfile"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "educatorProfiles", owner.localId, {
      fields: {
        userId: { stringValue: owner.localId },
        verifiedCefrLevel: { stringValue: "C2" },
      },
    }, ["userId", "verifiedCefrLevel"]),
    403,
    "educatorProfiles privileged field verifiedCefrLevel is rejected"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "educatorProfiles", owner.localId, {
      fields: {
        userId: { stringValue: owner.localId },
        headline: { stringValue: "H".repeat(241) },
      },
    }, ["userId", "headline"]),
    403,
    "educatorProfiles oversized headline (>240 chars) is rejected"
  );

  // /teachCommunityPosts/{postId} bounds & ownership checks
  const validPostId = `post_valid_${Date.now()}`;
  const oversizedPostId = `post_big_${Date.now()}`;
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "teachCommunityPosts", validPostId, {
      fields: {
        userId: { stringValue: owner.localId },
        authorName: { stringValue: "Prof. Ana" },
        title: { stringValue: "Speaking tip" },
        body: { stringValue: "Keep feedback encouraging and intelligibility-focused." },
        createdAt: { stringValue: now },
        updatedAt: { stringValue: now },
      },
    }),
    200,
    "active user can create bounded teachCommunityPost"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "teachCommunityPosts", oversizedPostId, {
      fields: {
        userId: { stringValue: owner.localId },
        authorName: { stringValue: "Prof. Ana" },
        title: { stringValue: "Too big" },
        body: { stringValue: "B".repeat(5001) },
        createdAt: { stringValue: now },
        updatedAt: { stringValue: now },
      },
    }),
    403,
    "teachCommunityPost oversized body (>5000 chars) is rejected"
  );
  assertStatus(
    await firestoreRequest(other.idToken, "PATCH", "teachCommunityPosts", validPostId, {
      fields: {
        title: { stringValue: "Hijacked title" },
      },
    }, ["title"]),
    403,
    "another user cannot overwrite someone else's teachCommunityPost"
  );

  // /teachCommunityPosts/{postId}/replies/{replyId} peer replies & forgery checks
  const peerReplyId = `reply_peer_${Date.now()}`;
  const forgedReplyId = `reply_forged_${Date.now()}`;
  assertStatus(
    await firestoreRequest(
      other.idToken,
      "PATCH",
      `teachCommunityPosts/${validPostId}/replies`,
      peerReplyId,
      {
        fields: {
          id: { stringValue: peerReplyId },
          userId: { stringValue: other.localId },
          authorName: { stringValue: "Peer Educator" },
          glow: { stringValue: "Clear oral model." },
          grow: { stringValue: "" },
          nextMove: { stringValue: "Add one CCQ." },
          createdAt: { stringValue: now },
        },
      },
    ),
    200,
    "active peer educator can create a reply in teachCommunityPosts/{postId}/replies"
  );
  assertStatus(
    await firestoreRequest(
      other.idToken,
      "PATCH",
      `teachCommunityPosts/${validPostId}/replies`,
      forgedReplyId,
      {
        fields: {
          id: { stringValue: forgedReplyId },
          userId: { stringValue: owner.localId },
          authorName: { stringValue: "Impersonated" },
          glow: { stringValue: "Fake glow" },
          grow: { stringValue: "" },
          nextMove: { stringValue: "" },
          createdAt: { stringValue: now },
        },
      },
    ),
    403,
    "peer educator cannot forge another userId in a reply"
  );
  assertStatus(
    await firestoreRequest(
      owner.idToken,
      "PATCH",
      `teachCommunityPosts/${validPostId}/replies`,
      peerReplyId,
      {
        fields: { glow: { stringValue: "Tampered by post owner" } },
      },
      ["glow"],
    ),
    403,
    "post owner cannot overwrite a peer's reply"
  );
  assertStatus(
    await firestoreRequest(
      owner.idToken,
      "DELETE",
      `teachCommunityPosts/${validPostId}/replies`,
      peerReplyId,
    ),
    403,
    "post owner cannot delete a peer's reply"
  );

  // /teachEnrollments/{enrollmentId} ID-squatting and self-completion checks
  const validEnrollmentId = `${owner.localId}_course-t1`;
  assertStatus(
    await firestoreRequest(other.idToken, "PATCH", "teachEnrollments", validEnrollmentId, {
      fields: {
        id: { stringValue: validEnrollmentId },
        userId: { stringValue: other.localId },
        courseId: { stringValue: "course-t1" },
        status: { stringValue: "active" },
        completedModuleIds: { arrayValue: { values: [] } },
        progressPercent: { integerValue: "0" },
        enrolledAt: { stringValue: now },
        updatedAt: { stringValue: now },
      },
    }),
    403,
    "another user cannot squat victim's deterministic teachEnrollments document ID"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "teachEnrollments", validEnrollmentId, {
      fields: {
        id: { stringValue: validEnrollmentId },
        userId: { stringValue: owner.localId },
        courseId: { stringValue: "course-t1" },
        status: { stringValue: "active" },
        completedModuleIds: { arrayValue: { values: [] } },
        progressPercent: { integerValue: "0" },
        enrolledAt: { stringValue: now },
        updatedAt: { stringValue: now },
      },
    }),
    200,
    "active user can create their own bounded teachEnrollment at progressPercent 0"
  );
  assertStatus(
    await firestoreRequest(owner.idToken, "PATCH", "teachEnrollments", validEnrollmentId, {
      fields: { progressPercent: { integerValue: "100" } },
    }, ["progressPercent"]),
    403,
    "client cannot self-complete teachEnrollment progressPercent to 100"
  );

  console.log("Learn progress, server-only governance/billing/Mind, bounds & ownership Firestore rule checks passed.");
} finally {
  await database.terminate();
  await deleteApp(app);
}
