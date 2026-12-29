import type {
  AdminOrgOverview,
  AIConversation,
  Organization,
  PlatformAdminSnapshot,
  PlatformMetricsSummary,
  PlatformOrganizationStatusUpdate,
  StudentProgress,
} from "@lurexa/types";
import { FieldValue } from "firebase-admin/firestore";
import { getServerFirebaseAuth, getServerFirestore, getServerStorageBucket } from "../firebase-admin.server";
import { deleteR2Object, deleteR2Prefix } from "../r2-storage.server";
import { buildCanonicalOrganizationBillingRecord } from "../billing/legacy-billing-migration";
import type { AdminBillingAccount, CanonicalOrganizationBillingRecord, CommercialInvoice, CommercialPayment, LegacyBillingMigrationResult } from "@lurexa/types";

const FIRESTORE_DELETE_BATCH_LIMIT = 400;

async function deleteQueryDocuments(
  database: FirebaseFirestore.Firestore,
  query: FirebaseFirestore.Query,
): Promise<number> {
  const snapshot = await query.get();
  if (snapshot.empty) return 0;

  let deleted = 0;
  for (let index = 0; index < snapshot.docs.length; index += FIRESTORE_DELETE_BATCH_LIMIT) {
    const batch = database.batch();
    const slice = snapshot.docs.slice(index, index + FIRESTORE_DELETE_BATCH_LIMIT);
    for (const doc of slice) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += slice.length;
  }
  return deleted;
}

function asOrganization(
  id: string,
  value: FirebaseFirestore.DocumentData,
): Organization & { status?: unknown } {
  return { id, ...value } as Organization & { status?: unknown };
}

function safeIsoMillis(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function requireSuperAdmin(authorization: string | null): Promise<void> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentication is required.");
  }

  const token = await getServerFirebaseAuth().verifyIdToken(authorization.slice(7));
  if (token.role !== "super_admin") {
    throw new Error("Superadmin access is required.");
  }

  const userSnapshot = await getServerFirestore().collection("users").doc(token.uid).get();
  const accountStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();
  if (!userSnapshot.exists || ["suspended", "revoked", "inactive", "removed", "disabled", "deleted", "pending_guardian_consent"].includes(accountStatus)) {
    throw new Error("Superadmin access is disabled for inactive or uninitialized accounts.");
  }
}

function safeAudioPathSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 160);
}

export interface PurgeAudioAssetsResult {
  r2ObjectsDeleted: number;
  gcsObjectsDeleted: number;
  r2PrefixSwept: boolean;
  gcsPrefixSwept: boolean;
  errors: string[];
}

export interface PurgeAudioDependencies {
  deleteR2ObjectFn?: (key: string) => Promise<boolean>;
  deleteR2PrefixFn?: (prefix: string) => Promise<{ deletedCount: number }>;
  deleteGcsObjectFn?: (key: string) => Promise<boolean>;
  deleteGcsPrefixFn?: (prefix: string) => Promise<{ deletedCount: number }>;
}

export async function purgeUserAudioAssets(
  input: {
    userId?: string;
    records: Array<{ storagePath?: string | null; storageProvider?: string | null }>;
  },
  deps: PurgeAudioDependencies = {},
): Promise<PurgeAudioAssetsResult> {
  const result: PurgeAudioAssetsResult = {
    r2ObjectsDeleted: 0,
    gcsObjectsDeleted: 0,
    r2PrefixSwept: false,
    gcsPrefixSwept: false,
    errors: [],
  };

  const deleteR2Obj = deps.deleteR2ObjectFn ?? deleteR2Object;
  const deleteR2Pref = deps.deleteR2PrefixFn ?? deleteR2Prefix;
  const deleteGcsObj =
    deps.deleteGcsObjectFn
    ?? (async (key: string) => {
      await getServerStorageBucket().file(key).delete({ ignoreNotFound: true });
      return true;
    });
  const deleteGcsPref =
    deps.deleteGcsPrefixFn
    ?? (async (prefix: string) => {
      await getServerStorageBucket().deleteFiles({ prefix, force: true });
      return { deletedCount: 1 };
    });

  const seenPaths = new Set<string>();
  for (const record of input.records) {
    const storagePath = typeof record.storagePath === "string" ? record.storagePath.trim() : "";
    if (!storagePath || storagePath === "server-only" || seenPaths.has(storagePath)) continue;
    seenPaths.add(storagePath);

    const provider = typeof record.storageProvider === "string" ? record.storageProvider.toLowerCase() : "";
    if (provider === "r2" || !provider) {
      try {
        const deleted = await deleteR2Obj(storagePath);
        if (deleted) result.r2ObjectsDeleted += 1;
      } catch (err) {
        result.errors.push(`r2_object:${storagePath}:${err instanceof Error ? err.message : "unknown"}`);
      }
    }
    if (provider === "gcs" || !provider) {
      try {
        const deleted = await deleteGcsObj(storagePath);
        if (deleted) result.gcsObjectsDeleted += 1;
      } catch (err) {
        result.errors.push(`gcs_object:${storagePath}:${err instanceof Error ? err.message : "unknown"}`);
      }
    }
  }

  if (input.userId) {
    const prefix = `spoken-evidence/${safeAudioPathSegment(input.userId)}/`;
    try {
      const swept = await deleteR2Pref(prefix);
      result.r2ObjectsDeleted += swept.deletedCount;
      result.r2PrefixSwept = true;
    } catch (err) {
      result.errors.push(`r2_prefix:${prefix}:${err instanceof Error ? err.message : "unknown"}`);
    }
    try {
      const swept = await deleteGcsPref(prefix);
      result.gcsObjectsDeleted += swept.deletedCount;
      result.gcsPrefixSwept = true;
    } catch (err) {
      result.errors.push(`gcs_prefix:${prefix}:${err instanceof Error ? err.message : "unknown"}`);
    }
  }

  return result;
}

export interface PurgeUserFirestoreLike {
  collection(name: string): {
    doc(id: string): {
      get(): Promise<{ exists: boolean; id?: string; data(): Record<string, unknown> | undefined }>;
      delete(): Promise<unknown>;
      collection?(sub: string): {
        doc(subId: string): {
          get?(): Promise<{ exists: boolean; id?: string; data(): Record<string, unknown> | undefined }>;
          delete(): Promise<unknown>;
        };
        get(): Promise<{
          empty?: boolean;
          docs: Array<{ id: string; ref: { delete(): Promise<unknown> }; data(): Record<string, unknown> }>;
        }>;
      };
    };
    where(field: string, op: string, value: unknown): {
      get(): Promise<{
        empty: boolean;
        docs: Array<{ id: string; ref: { delete(): Promise<unknown> }; data(): Record<string, unknown> }>;
      }>;
    };
  };
  batch(): {
    delete(ref: unknown): unknown;
    commit(): Promise<unknown>;
  };
}

export async function purgeUserEcosystemData(
  database: PurgeUserFirestoreLike,
  userId: string,
  audioDeps?: PurgeAudioDependencies,
): Promise<{
  purgedAudio: PurgeAudioAssetsResult;
  purgedCollections: Record<string, number>;
}> {
  const purgedCollections: Record<string, number> = {};

  const spokenSnap = await database.collection("spoken-evidence").where("learnerId", "==", userId).get();
  const audioRecords = spokenSnap.docs.map((doc) => {
    const data = doc.data();
    return {
      storagePath: typeof data.storagePath === "string" ? data.storagePath : null,
      storageProvider: typeof data.storageProvider === "string" ? data.storageProvider : null,
    };
  });

  const purgedAudio = await purgeUserAudioAssets({ userId, records: audioRecords }, audioDeps);

  const deleteByQuery = async (label: string, collectionName: string, field: string) => {
    const snap = await database.collection(collectionName).where(field, "==", userId).get();
    if (!snap.empty) {
      for (let i = 0; i < snap.docs.length; i += FIRESTORE_DELETE_BATCH_LIMIT) {
        const batch = database.batch();
        for (const doc of snap.docs.slice(i, i + FIRESTORE_DELETE_BATCH_LIMIT)) {
          batch.delete(doc.ref);
        }
        await batch.commit();
      }
      purgedCollections[label] = (purgedCollections[label] ?? 0) + snap.docs.length;
    }
  };

  // Delete single root docs
  const rootCollections = ["users", "learners", "learner-profiles", "educatorProfiles"] as const;
  await Promise.all(
    rootCollections.map(async (col) => {
      await database.collection(col).doc(userId).delete();
      purgedCollections[col] = (purgedCollections[col] ?? 0) + 1;
    }),
  );

  // Clean up subcollections: user-memberships (plus non-owner org member docs) & user-entitlements
  const userMembershipsCol = database.collection("user-memberships").doc(userId).collection?.("organizations");
  if (userMembershipsCol) {
    const memSnap = await userMembershipsCol.get();
    let membershipsDeleted = 0;
    for (const memDoc of memSnap.docs) {
      const memData = memDoc.data();
      const orgId = typeof memData.orgId === "string" && memData.orgId.trim() ? memData.orgId.trim() : memDoc.id;
      if (orgId && memData.role !== "owner") {
        const orgMemberRef = database.collection("organizations").doc(orgId).collection?.("members").doc(userId);
        if (orgMemberRef) {
          await orgMemberRef.delete().catch(() => undefined);
        }
      }
      await memDoc.ref.delete();
      membershipsDeleted += 1;
    }
    if (membershipsDeleted > 0) {
      purgedCollections["user-memberships"] = membershipsDeleted;
    }
  }

  const userEntitlementsCol = database.collection("user-entitlements").doc(userId).collection?.("products");
  if (userEntitlementsCol) {
    const entSnap = await userEntitlementsCol.get();
    for (const entDoc of entSnap.docs) {
      await entDoc.ref.delete();
    }
    if (entSnap.docs.length > 0) {
      purgedCollections["user-entitlements"] = entSnap.docs.length;
    }
  }

  await Promise.all([
    deleteByQuery("progress", "progress", "studentId"),
    deleteByQuery("learning-evidence", "learning-evidence", "learnerId"),
    deleteByQuery("spoken-evidence", "spoken-evidence", "learnerId"),
    deleteByQuery("learner-insights", "learner-insights", "learnerId"),
    deleteByQuery("coach-sessions", "coach-sessions", "learnerId"),
    deleteByQuery("learn-tutor-sessions", "learn-tutor-sessions", "learnerId"),
    deleteByQuery("retrieval-schedules", "retrieval-schedules", "learnerId"),
    deleteByQuery("teacher-interventions", "teacher-interventions", "learnerId"),
    deleteByQuery("mind-suggestions", "mind-suggestions", "learnerId"),
    deleteByQuery("mind-suggestions", "mind-suggestions", "teacherId"),
    deleteByQuery("mind_suggestion_calibration", "mind_suggestion_calibration", "teacherId"),
    deleteByQuery("mind_suggestion_calibration", "mind_suggestion_calibration", "learnerId"),
    deleteByQuery("whatsapp_retention_log", "whatsapp_retention_log", "userId"),
    deleteByQuery("whatsapp_retention_log", "whatsapp_retention_log", "learnerId"),
    deleteByQuery("guardian_consents", "guardian_consents", "learnerId"),
    deleteByQuery("billing_trials", "billing_trials", "userId"),
    deleteByQuery("billing_entitlements", "billing_entitlements", "userId"),
    deleteByQuery("teachEnrollments", "teachEnrollments", "userId"),
    deleteByQuery("teachEvidence", "teachEvidence", "userId"),
    deleteByQuery("teachAssessments", "teachAssessments", "userId"),
    deleteByQuery("teachAssessmentResults", "teachAssessmentResults", "userId"),
    deleteByQuery("teachCredentialAwards", "teachCredentialAwards", "userId"),
    deleteByQuery("teachRecommendations", "teachRecommendations", "userId"),
  ]);

  return { purgedAudio, purgedCollections };
}

async function organizationOverview(
  id: string,
  value: FirebaseFirestore.DocumentData,
): Promise<AdminOrgOverview> {
  const organization = asOrganization(id, value);
  const students = await getServerFirestore()
    .collection("organizations")
    .doc(id)
    .collection("members")
    .where("role", "==", "student")
    .get();

  return {
    id,
    name: organization.name,
    plan: organization.plan,
    studentCount: students.size,
    status: organization.status === "suspended" ? "suspended" : "active",
    createdAt: organization.createdAt,
  };
}

function platformMetrics(input: {
  progress: StudentProgress[];
  organizations: number;
  conversations: AIConversation[];
  now: Date;
}): PlatformMetricsSummary {
  const cutoff = input.now.getTime() - (30 * 24 * 60 * 60 * 1_000);
  const activeLearners = new Set(
    input.progress
      .filter((entry) => {
        const lastActive = safeIsoMillis(entry.lastAccessedAt);
        return lastActive !== null && lastActive >= cutoff;
      })
      .map((entry) => entry.studentId),
  );
  const totalAITokensRecorded = input.conversations.reduce(
    (total, conversation) => total + (Number.isFinite(conversation.tokenCount) ? conversation.tokenCount : 0),
    0,
  );

  return {
    activeLearnersMonthly: activeLearners.size,
    totalOrganizations: input.organizations,
    totalAITokensRecorded,
    monthlyRecurringRevenue: null,
    systemErrorRatePercent: null,
    generatedAt: input.now.toISOString(),
    limitations: [
      "Monthly active learners are derived from trusted lesson progress recorded in the last 30 days.",
      "AI token usage includes only conversations that recorded tokenCount in the trusted conversation record.",
      "Recurring revenue is unavailable until a Core-owned billing projection is implemented.",
      "System error rate is unavailable until production telemetry is instrumented through a trusted observability projection.",
      "This MVP projection scans current trusted collections and should move to maintained aggregates before high-volume scale.",
    ],
  };
}

export const PlatformAdminService = {
  async getSnapshot(authorization: string | null): Promise<PlatformAdminSnapshot> {
    await requireSuperAdmin(authorization);

    const database = getServerFirestore();
    const [organizationsSnapshot, progressSnapshot, conversationsSnapshot] = await Promise.all([
      database.collection("organizations").get(),
      database.collection("progress").get(),
      database.collection("ai_conversations").get(),
    ]);

    const organizations = await Promise.all(
      organizationsSnapshot.docs.map((snapshot) => organizationOverview(snapshot.id, snapshot.data())),
    );
    organizations.sort((first, second) => second.createdAt.localeCompare(first.createdAt));

    return {
      metrics: platformMetrics({
        progress: progressSnapshot.docs.map((snapshot) => snapshot.data() as StudentProgress),
        organizations: organizationsSnapshot.size,
        conversations: conversationsSnapshot.docs.map((snapshot) => snapshot.data() as AIConversation),
        now: new Date(),
      }),
      organizations,
    };
  },

  async updateOrganizationStatus(
    authorization: string | null,
    input: PlatformOrganizationStatusUpdate,
  ): Promise<AdminOrgOverview> {
    await requireSuperAdmin(authorization);

    if (!input.organizationId.trim()) throw new Error("Organization id is required.");
    if (input.status !== "active" && input.status !== "suspended") {
      throw new Error("Organization status is invalid.");
    }

    const database = getServerFirestore();
    const reference = database.collection("organizations").doc(input.organizationId);
    const snapshot = await reference.get();
    if (!snapshot.exists) throw new Error("Organization not found.");

    await reference.update({
      status: input.status,
      updatedAt: new Date().toISOString(),
    });

    return organizationOverview(snapshot.id, {
      ...snapshot.data()!,
      status: input.status,
    });
  },

  async getInstitutionalBillingAccounts(
    authorization: string | null,
  ): Promise<AdminBillingAccount[]> {
    await requireSuperAdmin(authorization);
    const database = getServerFirestore();
    const organizationsSnapshot = await database.collection("organizations").get();

    const accounts = await Promise.all(organizationsSnapshot.docs.map(async (doc): Promise<AdminBillingAccount | null> => {
      const data = doc.data();
      const canonical = data.billing as CanonicalOrganizationBillingRecord | undefined;
      const projection = canonical ?? buildCanonicalOrganizationBillingRecord(doc.id, data);
      const membersSnapshot = await database
        .collection("organizations").doc(doc.id).collection("members")
        .where("role", "==", "student").get();
      const usedSeats = membersSnapshot.size;

      if (!projection) return null;
      const invoicesSnapshot = await database.collection("billing_invoices")
        .where("customerId", "==", projection.customerId).get();
      const paymentsSnapshot = await database.collection("billing_payments")
        .where("customerId", "==", projection.customerId).get();

      const account: AdminBillingAccount = {
        customerId: projection.customerId,
        organizationId: doc.id,
        organizationName: data.name || "Unnamed Institution",
        contactEmail: data.contactEmail || "",
        commercialModel: projection.commercialModel,
        institutionalProfile: projection.institutionalProfile,
        status: projection.status,
        billingInterval: projection.billingInterval,
        currentPeriodStart: projection.currentPeriodStart,
        currentPeriodEnd: projection.currentPeriodEnd,
        seatAllowance: projection.seatAllowance,
        usedSeats,
        productAccess: projection.productAccess,
        capabilities: projection.capabilities,
        businessContract: projection.businessContract,
        invoices: invoicesSnapshot.docs.map((invoice) => invoice.data() as unknown as CommercialInvoice),
        payments: paymentsSnapshot.docs.map((payment) => payment.data() as unknown as CommercialPayment),
        providerCustomerId: projection.providerCustomerId,
        providerSubscriptionId: projection.providerSubscriptionId,
        migratedFromLegacy: Boolean(projection.migratedFrom),
      };
      return account;
    }));

    return accounts.filter((account): account is AdminBillingAccount => account !== null);
  },

  async migrateLegacyBillingAccounts(
    authorization: string | null,
  ): Promise<LegacyBillingMigrationResult> {
    await requireSuperAdmin(authorization);
    const database = getServerFirestore();
    const organizationsSnapshot = await database.collection("organizations").get();
    const result: LegacyBillingMigrationResult = { migrated: 0, alreadyCanonical: 0, skipped: 0, failures: [] };

    for (const doc of organizationsSnapshot.docs) {
      const data = doc.data();
      if (data.billing?.schemaVersion === 1) {
        result.alreadyCanonical += 1;
        continue;
      }
      const record = buildCanonicalOrganizationBillingRecord(doc.id, data);
      if (!record) {
        result.skipped += 1;
        continue;
      }
      try {
        await doc.ref.set({
          billing: record,
          billingMigration: {
            status: "migrated",
            migratedAt: record.migratedFrom?.migratedAt,
            source: "legacy_organization_fields",
          },
          updatedAt: new Date().toISOString(),
        }, { merge: true });
        result.migrated += 1;
      } catch (error) {
        result.failures.push({
          organizationId: doc.id,
          reason: error instanceof Error ? error.message : "Unknown migration failure",
        });
      }
    }
    return result;
  },

  async updateInstitutionalBillingSeats(
    authorization: string | null,
    input: { organizationId: string; allocatedSeats: number },
  ): Promise<AdminBillingAccount> {
    await requireSuperAdmin(authorization);
    if (!Number.isInteger(input.allocatedSeats) || input.allocatedSeats < 0) {
      throw new Error("Seat allowance must be a non-negative integer.");
    }
    const database = getServerFirestore();
    const docRef = database.collection("organizations").doc(input.organizationId);
    const snapshot = await docRef.get();
    if (!snapshot.exists) throw new Error("Organization not found.");

    const data = snapshot.data()!;
    const current = (data.billing as CanonicalOrganizationBillingRecord | undefined)
      ?? buildCanonicalOrganizationBillingRecord(input.organizationId, data);
    if (!current) throw new Error("Organization has no migratable canonical billing record.");

    const next: CanonicalOrganizationBillingRecord = {
      ...current,
      seatAllowance: input.allocatedSeats,
      businessContract: current.businessContract
        ? { ...current.businessContract, learnerOrSeatAllowance: input.allocatedSeats }
        : undefined,
    };
    await docRef.set({ billing: next, updatedAt: new Date().toISOString() }, { merge: true });
    const updated = await this.getInstitutionalBillingAccounts(authorization);
    const account = updated.find((entry) => entry.organizationId === input.organizationId);
    if (!account) throw new Error("Unable to retrieve updated billing account.");
    return account;
  },

  /**
   * HTTP superadmin bootstrap is permanently disabled to prevent unauthenticated
   * account takeover. Operators must use the authenticated CLI:
   * `pnpm admin:grant-superadmin`.
   */
  async bootstrapSuperadmin(
    _email: string,
    _password: string,
  ): Promise<{ success: boolean; uid: string; email: string }> {
    void _email;
    void _password;
    throw new Error(
      "HTTP superadmin bootstrap is disabled. Use the authenticated CLI: pnpm admin:grant-superadmin",
    );
  },

  /**
   * Lists all users across the ecosystem (Learners, Educators, Campus Admins, Superadmins).
   */
  async listAllEcosystemUsers(authorization: string | null): Promise<Array<{
    uid: string;
    email: string | null;
    displayName: string | null;
    role: string;
    organizationId?: string | null;
    teachReviewer?: boolean;
    teachAssessor?: boolean;
    educatorQualificationReviewer?: boolean;
    cefrLevel?: string;
    profileType: string;
    createdAt?: string;
  }>> {
    await requireSuperAdmin(authorization);
    const database = getServerFirestore();
    const auth = getServerFirebaseAuth();

    const usersList: Array<{
      uid: string;
      email: string | null;
      displayName: string | null;
      role: string;
      organizationId?: string | null;
      teachReviewer?: boolean;
      teachAssessor?: boolean;
      educatorQualificationReviewer?: boolean;
      cefrLevel?: string;
      profileType: string;
      createdAt?: string;
    }> = [];

    // 1. Fetch from Firebase Auth
    try {
      const listAuth = await auth.listUsers(100);
      listAuth.users.forEach((u) => {
        const claims = (u.customClaims ?? {}) as Record<string, unknown>;
        const claimRole = typeof claims.role === "string" ? claims.role : "";
        usersList.push({
          uid: u.uid,
          email: u.email ?? null,
          displayName: u.displayName ?? null,
          role: claimRole || "student",
          organizationId: typeof claims.organizationId === "string" ? claims.organizationId : null,
          teachReviewer: claims.teachReviewer === true,
          teachAssessor: claims.teachAssessor === true,
          educatorQualificationReviewer: claims.educatorQualificationReviewer === true,
          profileType: claimRole || "user",
          createdAt: u.metadata.creationTime,
        });
      });
    } catch {
      // Fallback to Firestore users
    }

    // 2. Augment from Firestore users, educatorProfiles & learner-profiles
    const [usersSnap, educatorSnap, learnerSnap] = await Promise.all([
      database.collection("users").get(),
      database.collection("educatorProfiles").get(),
      database.collection("learner-profiles").get(),
    ]);

    const userDocMap = new Map<string, FirebaseFirestore.DocumentData>();
    usersSnap.docs.forEach((d) => userDocMap.set(d.id, d.data()));

    const educatorMap = new Map<string, FirebaseFirestore.DocumentData>();
    educatorSnap.docs.forEach((d) => educatorMap.set(d.id, d.data()));

    const learnerMap = new Map<string, FirebaseFirestore.DocumentData>();
    learnerSnap.docs.forEach((d) => learnerMap.set(d.id, d.data()));

    usersList.forEach((u) => {
      const userDoc = userDocMap.get(u.uid);
      if (userDoc) {
        if (!u.displayName && typeof userDoc.displayName === "string") {
          u.displayName = userDoc.displayName;
        }
        if (u.role === "student" && typeof userDoc.role === "string" && userDoc.role.trim()) {
          u.role = userDoc.role.trim();
        }
        if (!u.organizationId && typeof userDoc.organizationId === "string") {
          u.organizationId = userDoc.organizationId;
        }
      }
      if (educatorMap.has(u.uid)) {
        const ed = educatorMap.get(u.uid)!;
        if (u.role !== "super_admin") {
          u.profileType = "educator";
        }
        if (ed.verifiedCefrLevel || ed.cefrLevel) {
          u.cefrLevel = ed.verifiedCefrLevel || ed.cefrLevel;
        }
      }
      if (learnerMap.has(u.uid)) {
        const lp = learnerMap.get(u.uid)!;
        if (!u.cefrLevel && lp.cefrLevel) u.cefrLevel = lp.cefrLevel;
      }
    });

    return usersList;
  },

  /**
   * Superadmin-governed role, organization membership, and delegated Teach reviewer/assessor updater.
   * Explicitly forbids HTTP elevation to `super_admin` (must remain CLI-only via `pnpm admin:grant-superadmin`).
   */
  async updateEcosystemUserAccess(
    authorization: string | null,
    input: {
      uid: string;
      role?: "student" | "teacher" | "educator" | "author" | "reviewer" | "assessor" | "admin";
      organizationId?: string | null;
      orgRole?: "owner" | "admin" | "teacher" | "student";
      teachReviewer?: boolean;
      teachAssessor?: boolean;
    },
  ): Promise<{
    uid: string;
    role: string;
    organizationId: string | null;
    teachReviewer: boolean;
    teachAssessor: boolean;
  }> {
    await requireSuperAdmin(authorization);
    const uid = input.uid.trim();
    if (!uid || uid.includes("/") || uid.includes("..")) {
      throw new Error("Valid target uid is required.");
    }
    const allowedRoles = new Set([
      "student",
      "teacher",
      "educator",
      "author",
      "reviewer",
      "assessor",
      "admin",
    ]);
    if (input.role && !allowedRoles.has(input.role)) {
      throw new Error("Invalid role. Superadmin elevation is disabled over HTTP.");
    }

    const auth = getServerFirebaseAuth();
    const database = getServerFirestore();
    const targetUser = await auth.getUser(uid);
    const existingClaims = (targetUser.customClaims ?? {}) as Record<string, unknown>;
    const currentRole = typeof existingClaims.role === "string" ? existingClaims.role : "student";
    // Never allow HTTP mutation to overwrite an existing super_admin role claim
    const nextRole = currentRole === "super_admin" ? "super_admin" : (input.role ?? currentRole);
    const nextTeachReviewer =
      typeof input.teachReviewer === "boolean"
        ? input.teachReviewer
        : existingClaims.teachReviewer === true;
    const nextTeachAssessor =
      typeof input.teachAssessor === "boolean"
        ? input.teachAssessor
        : existingClaims.teachAssessor === true;
    const nextOrgId =
      input.organizationId === undefined
        ? (typeof existingClaims.organizationId === "string" ? existingClaims.organizationId : null)
        : (input.organizationId?.trim() || null);

    if (nextOrgId && (nextOrgId.includes("/") || nextOrgId.includes(".."))) {
      throw new Error("Invalid organizationId.");
    }

    // Validate institutional mutations before changing Firebase Auth claims or user records.
    if (input.orgRole === "owner") {
      throw new Error("Organization owner transfer must use a dedicated audited Core workflow.");
    }
    if (nextOrgId && input.orgRole) {
      const organizationRef = database.collection("organizations").doc(nextOrgId);
      const memberRef = organizationRef.collection("members").doc(uid);
      const indexRef = database.collection("user-memberships").doc(uid).collection("organizations").doc(nextOrgId);
      const userRef = database.collection("users").doc(uid);
      const [organizationSnapshot, existingMemberSnapshot, existingIndexSnapshot, userSnapshot] = await Promise.all([
        organizationRef.get(),
        memberRef.get(),
        indexRef.get(),
        userRef.get(),
      ]);
      if (!organizationSnapshot.exists) throw new Error("Organization not found.");
      const organizationStatus = String(organizationSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (["suspended", "revoked", "inactive", "removed", "disabled", "deleted"].includes(organizationStatus)) {
        throw new Error("Cannot grant organization access while the institution is inactive.");
      }
      if (!userSnapshot.exists) {
        throw new Error("Cannot grant institutional access to an uninitialized account.");
      }
      const userStatus = String(userSnapshot.data()?.status ?? "active").trim().toLowerCase();
      if (["suspended", "revoked", "inactive", "removed", "disabled", "deleted"].includes(userStatus)) {
        throw new Error("Inactive user accounts require a dedicated reactivation workflow.");
      }
      if (organizationSnapshot.data()?.ownerId === uid
        || existingMemberSnapshot.data()?.role === "owner"
        || existingIndexSnapshot.data()?.role === "owner") {
        throw new Error("Organization owner membership can only be changed through a dedicated audited Core workflow.");
      }
      if (existingMemberSnapshot.exists && ["suspended", "revoked", "inactive", "removed", "disabled", "deleted"].includes(String(existingMemberSnapshot.data()?.status ?? "active").toLowerCase())) {
        throw new Error("Inactive organization membership requires a dedicated reactivation workflow.");
      }
      if (existingIndexSnapshot.exists && !existingMemberSnapshot.exists) {
        throw new Error("Organization membership index is inconsistent; reconcile it before granting access.");
      }
    }

    const nextClaims: Record<string, unknown> = {
      ...existingClaims,
      role: nextRole,
      teachReviewer: nextTeachReviewer,
      teachAssessor: nextTeachAssessor,
      ...(nextOrgId ? { organizationId: nextOrgId } : {}),
    };
    await auth.setCustomUserClaims(uid, nextClaims);

    const nowIso = new Date().toISOString();
    const isTeacherRole = nextRole === "teacher" || nextRole === "educator" || nextRole === "admin" || nextRole === "super_admin";
    await database.collection("users").doc(uid).set({
      role: nextRole,
      ...(isTeacherRole ? { isTeacher: true, isEducator: true } : {}),
      ...(nextOrgId ? { organizationId: nextOrgId } : {}),
      updatedAt: nowIso,
    }, { merge: true });

    if (nextOrgId && input.orgRole) {
      const batch = database.batch();
      batch.set(
        database.collection("organizations").doc(nextOrgId).collection("members").doc(uid),
        { userId: uid, orgId: nextOrgId, role: input.orgRole, status: "active", updatedAt: nowIso },
        { merge: true },
      );
      batch.set(
        database.collection("user-memberships").doc(uid).collection("organizations").doc(nextOrgId),
        { userId: uid, orgId: nextOrgId, role: input.orgRole, status: "active", updatedAt: nowIso },
        { merge: true },
      );
      await batch.commit();
    }

    return {
      uid,
      role: nextRole,
      organizationId: nextOrgId,
      teachReviewer: nextTeachReviewer,
      teachAssessor: nextTeachAssessor,
    };
  },

  /**
   * Deletes or resets an ecosystem entity (user, progress, placement, evidence, course).
   */
  async deleteEcosystemEntity(
    authorization: string | null,
    input: { type: "user" | "progress" | "placement" | "evidence" | "course"; id: string }
  ): Promise<{
    success: boolean;
    type: string;
    id: string;
    purgedAudio?: PurgeAudioAssetsResult;
    purgedCollections?: Record<string, number>;
  }> {
    await requireSuperAdmin(authorization);
    const database = getServerFirestore();
    const auth = getServerFirebaseAuth();

    const entityId = input.id.trim();
    if (!entityId) {
      throw new Error("Entity id is required.");
    }

    if (input.type === "user") {
      try {
        await auth.deleteUser(entityId);
      } catch {
        // Ignore if user not in auth
      }
      const { purgedAudio, purgedCollections } = await purgeUserEcosystemData(
        database as unknown as PurgeUserFirestoreLike,
        entityId,
      );
      return { success: true, type: "user", id: entityId, purgedAudio, purgedCollections };
    }

    if (input.type === "placement") {
      // Reset placement test results across actual learner documents so learner can retake diagnostic
      const timestamp = new Date().toISOString();
      await Promise.all([
        database.collection("learners").doc(entityId).set(
          {
            placement: FieldValue.delete(),
            updatedAt: timestamp,
          },
          { merge: true },
        ),
        database.collection("learner-profiles").doc(entityId).set(
          {
            placement: { completed: false },
            updatedAt: timestamp,
          },
          { merge: true },
        ),
      ]);
      return { success: true, type: "placement", id: entityId };
    }

    if (input.type === "progress") {
      await Promise.all([
        deleteQueryDocuments(
          database,
          database.collection("progress").where("studentId", "==", entityId),
        ),
        database.collection("progress").doc(entityId).delete(),
      ]);
      return { success: true, type: "progress", id: entityId };
    }

    if (input.type === "evidence") {
      const [singleSpokenSnap, learnerSpokenSnap] = await Promise.all([
        database.collection("spoken-evidence").doc(entityId).get(),
        database.collection("spoken-evidence").where("learnerId", "==", entityId).get(),
      ]);
      const audioRecords: Array<{ storagePath?: string | null; storageProvider?: string | null }> = [];
      if (singleSpokenSnap.exists) {
        const d = singleSpokenSnap.data() ?? {};
        audioRecords.push({
          storagePath: typeof d.storagePath === "string" ? d.storagePath : null,
          storageProvider: typeof d.storageProvider === "string" ? d.storageProvider : null,
        });
      }
      for (const doc of learnerSpokenSnap.docs) {
        const d = doc.data();
        audioRecords.push({
          storagePath: typeof d.storagePath === "string" ? d.storagePath : null,
          storageProvider: typeof d.storageProvider === "string" ? d.storageProvider : null,
        });
      }

      const purgedAudio = await purgeUserAudioAssets({
        userId: learnerSpokenSnap.empty ? undefined : entityId,
        records: audioRecords,
      });

      const [mindDeleted] = await Promise.all([
        deleteQueryDocuments(
          database,
          database.collection("mind-suggestions").where("learnerId", "==", entityId),
        ),
        database.collection("learning-evidence").doc(entityId).delete(),
        database.collection("spoken-evidence").doc(entityId).delete(),
        deleteQueryDocuments(
          database,
          database.collection("learning-evidence").where("learnerId", "==", entityId),
        ),
        deleteQueryDocuments(
          database,
          database.collection("spoken-evidence").where("learnerId", "==", entityId),
        ),
        deleteQueryDocuments(
          database,
          database.collection("learner-insights").where("learnerId", "==", entityId),
        ),
      ]);
      return {
        success: true,
        type: "evidence",
        id: entityId,
        purgedAudio,
        purgedCollections: {
          "mind-suggestions": mindDeleted,
          "spoken-evidence": (singleSpokenSnap.exists ? 1 : 0) + learnerSpokenSnap.size,
        },
      };
    }

    if (input.type === "course") {
      await database.collection("courses").doc(entityId).delete();
      return { success: true, type: "course", id: entityId };
    }

    throw new Error(`Unsupported entity deletion type: ${input.type}`);
  },
};

