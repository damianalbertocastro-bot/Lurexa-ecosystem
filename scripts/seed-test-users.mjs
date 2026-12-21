#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const backendRequire = createRequire(path.resolve(process.cwd(), "packages", "backend", "package.json"));
const { cert, getApps, initializeApp } = backendRequire("firebase-admin/app");
const { getAuth } = backendRequire("firebase-admin/auth");
const { FieldValue, getFirestore } = backendRequire("firebase-admin/firestore");

function readServiceAccount() {
  const envJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (envJson) {
    try {
      return JSON.parse(envJson.replace(/^\uFEFF/, ""));
    } catch {
      // safe fallback
    }
  }

  const candidates = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    path.join(process.cwd(), "service-account.json"),
    path.join(process.cwd(), "service-account.json.json"),
    path.join(process.cwd(), "apps", "learn-web", "service-account.json"),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      try {
        const content = fs.readFileSync(candidate, "utf8").replace(/^\uFEFF/, "").trim();
        const parsed = JSON.parse(content);
        if (parsed.project_id && parsed.client_email && parsed.private_key) {
          return parsed;
        }
      } catch {
        // safe fallback
      }
    }
  }

  return null;
}

function initFirebase() {
  if (getApps().length > 0) {
    const existing = getApps()[0];
    return { auth: getAuth(existing), firestore: getFirestore(existing) };
  }

  const sa = readServiceAccount();
  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

  let app;
  if (sa) {
    app = initializeApp({
      credential: cert({
        projectId: sa.project_id,
        clientEmail: sa.client_email,
        privateKey: sa.private_key.replace(/\\n/g, "\n"),
      }),
      projectId: sa.project_id,
    });
  } else if (isEmulator || process.env.GCLOUD_PROJECT) {
    const projectId = process.env.GCLOUD_PROJECT || "lurexa-app";
    app = initializeApp({ projectId });
  } else {
    throw new Error(
      "Unable to initialize Firebase Admin. Please configure FIREBASE_SERVICE_ACCOUNT_JSON or place service-account.json in the repository.",
    );
  }

  return { auth: getAuth(app), firestore: getFirestore(app) };
}

const ORG_ID = "org_lurexa_alpha";
const COURSE_ID = "org-alpha-english-a1";
const MODULE_ID = "org-alpha-a1-m1";
const LESSON_ID = "org-alpha-a1-l1";
const ALL_CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const EXPIRES_AT = "2027-12-31T23:59:59.000Z";

const ULTRA_CAPABILITIES = [
  "lesson_access",
  "ai_tutor",
  "pronunciation_practice",
  "speaking_studio",
  "career_tracks",
  "cross_product_sync",
  "live_audio",
  "offline_modules",
];

const TEACH_PRO_CAPABILITIES = [
  "teach_courses",
  "teach_simulator",
  "teach_portfolio",
  "teach_peer_review",
  "teach_credentials",
];

const TEST_USERS = [
  // 5 Students (learner1 is the single all-access QA account incl. TEACH Pro)
  ...Array.from({ length: 5 }, (_, i) => {
    const index = i + 1;
    const isAllAccessQa = index === 1;
    return {
      email: `learner${index}@lurexa.org`,
      password: "LurexaLearner2026!",
      displayName: isAllAccessQa ? "Test Learner 1 (All-Access QA)" : `Test Learner ${index}`,
      role: "student",
      orgRole: "student",
      subscriptionTier: "ultra",
      planKey: "ultra",
      organizationId: ORG_ID,
      unlockedModules: ["ALL"],
      status: "active",
      includeTeachPro: isAllAccessQa,
    };
  }),
  // 2 Teachers (Ultra + Teach Pro + Learn Teacher Workspace)
  {
    email: "teacher1@lurexa.org",
    password: "LurexaTeacher2026!",
    displayName: "Test Teacher 1",
    role: "teacher",
    orgRole: "teacher",
    subscriptionTier: "ultra",
    planKey: "ultra",
    organizationId: ORG_ID,
    unlockedModules: ["ALL"],
    status: "active",
    includeTeachPro: true,
  },
  {
    email: "teacher2@lurexa.org",
    password: "LurexaTeacher2026!",
    displayName: "Test Teacher 2",
    role: "teacher",
    orgRole: "teacher",
    subscriptionTier: "ultra",
    planKey: "ultra",
    organizationId: ORG_ID,
    unlockedModules: ["ALL"],
    status: "active",
    includeTeachPro: true,
  },
];

async function seedAlphaOrganization(firestore, nowIso) {
  await firestore.collection("organizations").doc(ORG_ID).set(
    {
      id: ORG_ID,
      name: "Lurexa Alpha Academy",
      plan: "business",
      status: "active",
      updatedAt: nowIso,
    },
    { merge: true },
  );

  await firestore.collection("courses").doc(COURSE_ID).set(
    {
      id: COURSE_ID,
      orgId: ORG_ID,
      title: "Alpha Academy English A1",
      description: "Seeded cohort course for QA verification across Learn Teacher and Learner workspaces.",
      subject: "english",
      level: "A1",
      status: "published",
      updatedAt: nowIso,
    },
    { merge: true },
  );

  await firestore.collection("modules").doc(MODULE_ID).set(
    {
      id: MODULE_ID,
      courseId: COURSE_ID,
      orgId: ORG_ID,
      title: "Module 1: Introductions & Daily Routines",
      order: 1,
      status: "published",
      updatedAt: nowIso,
    },
    { merge: true },
  );

  await firestore.collection("lessons").doc(LESSON_ID).set(
    {
      id: LESSON_ID,
      courseId: COURSE_ID,
      moduleId: MODULE_ID,
      orgId: ORG_ID,
      title: "Lesson 1: Introducing Yourself",
      order: 1,
      status: "published",
      updatedAt: nowIso,
    },
    { merge: true },
  );
}

async function seedBillingEntitlements(firestore, uid, includeTeachPro, nowIso) {
  const base = {
    customerId: `seed_${uid}`,
    userId: uid,
    organizationId: ORG_ID,
    effectiveAt: nowIso,
    expiresAt: EXPIRES_AT,
    source: "educator_benefit",
    status: "active",
    updatedAt: nowIso,
  };

  await firestore.collection("billing_entitlements").doc(`seed_${uid}_LEARN`).set(
    {
      ...base,
      id: `seed_${uid}_LEARN`,
      product: "LEARN",
      tier: "ultra",
      planKey: "ultra",
      capabilities: ULTRA_CAPABILITIES,
      monthlyAiTurns: 2500,
      monthlyVoiceMinutes: 360,
      monthlyLiveVoiceMinutes: 60,
      chirp3HdVoiceMinutes: 180,
      offlineModulesAllowed: -1,
      streamingAudioEnabled: true,
      allowCrossProductSync: true,
    },
    { merge: true },
  );

  await firestore.collection("billing_entitlements").doc(`seed_${uid}_COACH`).set(
    {
      ...base,
      id: `seed_${uid}_COACH`,
      product: "COACH",
      tier: "ultra",
      planKey: "ultra",
      capabilities: ULTRA_CAPABILITIES,
      monthlyAiTurns: 2500,
      monthlyVoiceMinutes: 360,
      monthlyLiveVoiceMinutes: 60,
      chirp3HdVoiceMinutes: 180,
      offlineModulesAllowed: -1,
      streamingAudioEnabled: true,
      allowCrossProductSync: true,
    },
    { merge: true },
  );

  if (includeTeachPro) {
    await firestore.collection("billing_entitlements").doc(`seed_${uid}_TEACH`).set(
      {
        ...base,
        id: `seed_${uid}_TEACH`,
        product: "TEACH",
        tier: "plus",
        planKey: "teach_pro",
        capabilities: TEACH_PRO_CAPABILITIES,
        monthlyAiTurns: 1000,
        monthlyVoiceMinutes: 60,
        monthlyLiveVoiceMinutes: 0,
        chirp3HdVoiceMinutes: 0,
        offlineModulesAllowed: 0,
        streamingAudioEnabled: true,
        allowCrossProductSync: false,
      },
      { merge: true },
    );
  }
}

async function seedUser(auth, firestore, targetUser, nowIso) {
  let uid = null;
  let isNew = false;

  try {
    const existing = await auth.getUserByEmail(targetUser.email);
    uid = existing.uid;
    await auth.updateUser(uid, {
      password: targetUser.password,
      displayName: targetUser.displayName,
      emailVerified: true,
    });
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      const created = await auth.createUser({
        email: targetUser.email,
        password: targetUser.password,
        displayName: targetUser.displayName,
        emailVerified: true,
      });
      uid = created.uid;
      isNew = true;
    } else {
      throw error;
    }
  }

  const isTeacher = targetUser.role === "teacher";

  // 1. Set Custom Claims
  await auth.setCustomUserClaims(uid, {
    role: targetUser.role,
    subscriptionTier: targetUser.subscriptionTier,
    organizationId: targetUser.organizationId,
  });

  // 2. Authoritative Firestore Core /users/{uid} document
  const userDocRef = firestore.collection("users").doc(uid);
  const docSnap = await userDocRef.get();

  await userDocRef.set(
    {
      uid,
      id: uid,
      email: targetUser.email,
      displayName: targetUser.displayName,
      role: targetUser.role,
      ...(isTeacher ? { isTeacher: true, isEducator: true } : {}),
      subscriptionTier: targetUser.subscriptionTier,
      planKey: targetUser.planKey,
      subscribedProduct: null,
      subscriptionProduct: null,
      status: targetUser.status,
      organizationId: targetUser.organizationId,
      unlockedModules: targetUser.unlockedModules,
      updatedAt: FieldValue.serverTimestamp(),
      ...(!docSnap.exists ? { createdAt: FieldValue.serverTimestamp() } : {}),
    },
    { merge: true },
  );

  // 3. Authoritative Organization membership + mirror
  await Promise.all([
    firestore.collection("organizations").doc(ORG_ID).collection("members").doc(uid).set(
      {
        userId: uid,
        orgId: ORG_ID,
        role: targetUser.orgRole,
        status: "active",
        updatedAt: nowIso,
      },
      { merge: true },
    ),
    firestore.collection("user-memberships").doc(uid).collection("organizations").doc(ORG_ID).set(
      {
        userId: uid,
        orgId: ORG_ID,
        role: targetUser.orgRole,
        status: "active",
        updatedAt: nowIso,
      },
      { merge: true },
    ),
  ]);

  // 4. Canonical billing_entitlements projections
  await seedBillingEntitlements(firestore, uid, targetUser.includeTeachPro, nowIso);

  // 5. Role-specific educator or learner records
  if (isTeacher || targetUser.includeTeachPro) {
    await firestore.collection("educatorProfiles").doc(uid).set(
      {
        userId: uid,
        email: targetUser.email,
        displayName: targetUser.displayName,
        organizationId: ORG_ID,
        status: "approved",
        approvedBy: "seed-test-users",
        cefrLevel: "C1",
        verifiedCefrLevel: "C1",
        updatedAt: nowIso,
      },
      { merge: true },
    );
  }

  if (isTeacher) {
    const qualificationId = `qual_alpha_english_${uid}`;
    await Promise.all([
      firestore.collection("user-entitlements").doc(uid).collection("products").doc("learn_teacher").set(
        {
          contractVersion: "1",
          userId: uid,
          product: "learn_teacher",
          status: "active",
          source: "educator_benefit",
          grantedAt: nowIso,
          expiresAt: EXPIRES_AT,
        },
        { merge: true },
      ),
      firestore.collection("educator-qualifications").doc(uid).collection("scopes").doc(qualificationId).set(
        {
          contractVersion: "1",
          id: qualificationId,
          userId: uid,
          status: "qualified",
          subject: "english",
          levels: ALL_CEFR_LEVELS,
          methodologyCompetencyIds: ["T1-M1"],
          planningCompetencyIds: ["T2-M1"],
          assessmentCompetencyIds: ["T4-M1"],
          practiceEvidenceRefs: ["seed-alpha-verified"],
          languageProficiencyLevel: "C1",
          evidenceRefs: ["seed-alpha-verified"],
          provenance: {
            method: "governed_rule",
            actorId: "seed-test-users",
            policyVersion: "v2.0",
          },
          issuedAt: nowIso,
          validUntil: EXPIRES_AT,
        },
        { merge: true },
      ),
      firestore.collection("teaching-authorizations").doc(uid).collection("grants").doc(`auth_alpha_${uid}`).set(
        {
          contractVersion: "1",
          id: `auth_alpha_${uid}`,
          userId: uid,
          status: "active",
          organizationId: ORG_ID,
          courseIds: [COURSE_ID],
          subject: "english",
          levels: ALL_CEFR_LEVELS,
          qualificationId,
          grantedBy: "seed-test-users",
          grantedAt: nowIso,
          validUntil: EXPIRES_AT,
        },
        { merge: true },
      ),
    ]);
  } else {
    await firestore.collection("course-enrollments").doc(COURSE_ID).collection("learners").doc(uid).set(
      {
        courseId: COURSE_ID,
        organizationId: ORG_ID,
        learnerId: uid,
        displayName: targetUser.displayName,
        status: "active",
        enrolledAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true },
    );
  }

  console.log(
    `  ${isNew ? "✓ Created" : "✓ Updated"}: ${targetUser.email} (${targetUser.role}, ${targetUser.subscriptionTier}${targetUser.includeTeachPro ? " + Teach Pro" : ""}) [UID: ${uid}]`,
  );
  return { uid, email: targetUser.email, role: targetUser.role };
}

async function run() {
  console.log("\n=======================================================");
  console.log("🌱 LUREXA TEST USER & CREDENTIAL SEEDING ENGINE (v2.0)");
  console.log("=======================================================\n");

  const { auth, firestore } = initFirebase();
  const nowIso = new Date().toISOString();
  console.log(`Connected to Firebase project: ${auth.app.options.projectId || "default"}\n`);

  await seedAlphaOrganization(firestore, nowIso);

  const results = [];
  for (const user of TEST_USERS) {
    const result = await seedUser(auth, firestore, user, nowIso);
    results.push(result);
  }

  console.log(`\n🎉 Successfully provisioned ${results.length} QA accounts in ${ORG_ID}!`);
  console.log("   • 5 Students: learner1@lurexa.org (All-Access QA incl. Teach Pro) -> learner5@lurexa.org");
  console.log("   • 2 Teachers: teacher1@lurexa.org, teacher2@lurexa.org (Ultra + Teach Pro + Learn Teacher Workspace)");
  console.log(`   • Organization: ${ORG_ID} | Course: ${COURSE_ID}\n`);
}

run().catch((err) => {
  console.error("\n❌ Fatal error seeding test users:", err);
  process.exit(1);
});
