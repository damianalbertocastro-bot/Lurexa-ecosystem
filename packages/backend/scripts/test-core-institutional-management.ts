import { getServerFirebaseAuth, getServerFirestore } from "../src/firebase-admin.server";
import { CoreInstitutionalManagementService } from "../src/core/institutional-management.server";
import { bootstrapCoreAccount } from "../src/core/account-bootstrap.server";
import type { AuthenticatedActor } from "../src/course-platform.server";

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Core institutional integration failed: ${message}`);
  console.log(`✓ ${message}`);
}

async function expectFailure(run: () => Promise<unknown>, expected: string, message: string) {
  try {
    await run();
    throw new Error(`Expected failure containing "${expected}".`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    check(detail.includes(expected), message);
  }
}

async function createActor(label: string, emailVerified = true): Promise<AuthenticatedActor> {
  const email = `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
  const user = await getServerFirebaseAuth().createUser({
    email,
    emailVerified,
    password: "LurexaInstitutionTest123!",
  });
  await getServerFirestore().collection("users").doc(user.uid).set({
    uid: user.uid,
    email: user.email ?? email,
    status: "active",
  });
  return { uid: user.uid, email: user.email ?? email };
}

async function main() {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Auth and Firestore emulator hosts are required.");
  }
  const database = getServerFirestore();
  const owner = await createActor("owner");
  const secondOwner = await createActor("second-owner");
  const teacher = await createActor("teacher");
  const learner = await createActor("learner");
  const outsider = await createActor("outsider");
  const unverified = await createActor("unverified", false);
  const suspendedActor = await createActor("suspended-actor");
  await database.collection("users").doc(suspendedActor.uid).set({ status: "suspended" });
  await expectFailure(
    () => CoreInstitutionalManagementService.createOrganization(suspendedActor, {
      name: "Suspended Account Academy",
      slug: `suspended-account-${Date.now().toString(36)}`,
    }),
    "active initialized account",
    "suspended account cannot create a new organization",
  );

  const suffix = Date.now().toString(36);
  const organization = await CoreInstitutionalManagementService.createOrganization(owner, {
    name: "Institutional Test Academy",
    slug: `institution-test-${suffix}`,
  });
  const otherOrganization = await CoreInstitutionalManagementService.createOrganization(secondOwner, {
    name: "Separate Test Academy",
    slug: `separate-test-${suffix}`,
  });
  check(organization.ownerId === owner.uid, "organization creation assigns ownership to the authenticated actor");
  check(otherOrganization.id !== organization.id, "organizations are assigned distinct tenant identifiers");

  const teacherInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: teacher.email,
    role: "teacher",
  });
  const teacherMembership = await CoreInstitutionalManagementService.redeemInvitation(teacher, teacherInvite.code);
  check(teacherMembership.role === "teacher", "verified matching email redeems an organization invitation");

  const unverifiedInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: unverified.email,
    role: "student",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.redeemInvitation(unverified, unverifiedInvite.code),
    "verified account email",
    "unverified account cannot redeem an organization invitation",
  );
  await expectFailure(
    () => bootstrapCoreAccount(unverified, { intent: "student", inviteCode: unverifiedInvite.code }),
    "verified account email",
    "student signup bootstrap cannot bypass verified-email invitation redemption",
  );
  const unverifiedInviteSnapshot = await database.collection("invitations").doc(unverifiedInvite.id).get();
  check(!unverifiedInviteSnapshot.data()?.usedAt, "failed unverified redemption leaves the invitation unused");

  const uninitializedEmail = `uninitialized-${suffix}@example.test`;
  const uninitializedAuth = await getServerFirebaseAuth().createUser({
    email: uninitializedEmail, emailVerified: true, password: "LurexaInstitutionTest123!",
  });
  const uninitializedActor: AuthenticatedActor = { uid: uninitializedAuth.uid, email: uninitializedEmail };
  const uninitializedInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: uninitializedEmail, role: "student",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.redeemInvitation(uninitializedActor, uninitializedInvite.code),
    "active initialized account",
    "direct invitation redemption rejects authenticated users without an initialized Core profile",
  );

  const signupEmail = `bootstrap-student-${suffix}@example.test`;
  const signupAuth = await getServerFirebaseAuth().createUser({
    email: signupEmail, emailVerified: true, password: "LurexaInstitutionTest123!",
  });
  const signupActor: AuthenticatedActor = { uid: signupAuth.uid, email: signupEmail };
  const signupInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: signupEmail, role: "student",
  });
  const signupResult = await bootstrapCoreAccount(signupActor, { intent: "student", inviteCode: signupInvite.code });
  const initializedSignupProfile = await database.collection("users").doc(signupAuth.uid).get();
  check(Boolean(signupResult.organizationId) && initializedSignupProfile.exists
    && initializedSignupProfile.data()?.status === "active",
    "verified student signup initializes a least-privilege Core profile before authoritative invitation redemption");

  const suspendedTeacher = await createActor("suspended-teacher-entitlement");
  await database.collection("user-entitlements").doc(suspendedTeacher.uid).collection("products").doc("learn_teacher").set({
    userId: suspendedTeacher.uid,
    product: "learn_teacher",
    status: "suspended",
  });
  const suspendedTeacherInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: suspendedTeacher.email,
    role: "teacher",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.redeemInvitation(suspendedTeacher, suspendedTeacherInvite.code),
    "suspended teacher entitlement",
    "invitation redemption cannot reactivate a suspended teacher entitlement",
  );
  await CoreInstitutionalManagementService.revokeInvitation(owner, suspendedTeacherInvite.id);

  const learnerInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: learner.email,
    role: "student",
  });
  const learnerMembership = await CoreInstitutionalManagementService.redeemInvitation(learner, learnerInvite.code);
  check(learnerMembership.role === "student", "student invitation creates the expected organization membership");
  await expectFailure(
    () => CoreInstitutionalManagementService.redeemInvitation(learner, learnerInvite.code),
    "already used",
    "invitation redemption is single-use",
  );

  await expectFailure(
    () => CoreInstitutionalManagementService.changeMemberRole(owner, organization.id, {
      userId: owner.uid,
      role: "student",
    }),
    "owner membership can only be changed",
    "canonical organization owner cannot be changed through ordinary role management",
  );
  const staleIndexTarget = await createActor("stale-index-target");
  await database.collection("user-memberships").doc(staleIndexTarget.uid).collection("organizations").doc(organization.id).set({
    userId: staleIndexTarget.uid, orgId: organization.id, role: "student", status: "active",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.changeMemberRole(owner, organization.id, {
      userId: staleIndexTarget.uid,
      role: "teacher",
    }),
    "index is inconsistent",
    "stale membership index cannot be used to grant an organization role",
  );
  await CoreInstitutionalManagementService.changeMemberRole(owner, organization.id, {
    userId: teacher.uid,
    role: "admin",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.changeMemberRole(teacher, organization.id, {
      userId: learner.uid,
      role: "admin",
    }),
    "Only the organization owner",
    "an administrator cannot grant administrator privileges",
  );

  const cohort = await CoreInstitutionalManagementService.createOrganizationCohort(owner, organization.id, {
    name: "A1 Morning Cohort",
    description: "Institution-level grouping for the A1 pilot.",
  });
  await CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, learner.uid);
  await expectFailure(
    () => CoreInstitutionalManagementService.removeLearnerFromOrganizationCohort(owner, organization.id, cohort.id, outsider.uid),
    "not a member",
    "cohort removal rejects learners who are not currently members",
  );
  await CoreInstitutionalManagementService.removeLearnerFromOrganizationCohort(owner, organization.id, cohort.id, learner.uid);
  await CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, learner.uid);
  const suspendedLearnerId = `suspended_${suffix}`;
  await database.collection("organizations").doc(organization.id).collection("members").doc(suspendedLearnerId).set({
    userId: suspendedLearnerId, orgId: organization.id, role: "student", status: "suspended",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, suspendedLearnerId),
    "Only active student members",
    "suspended student cannot be added to an organization cohort",
  );
  const suspendedAccountLearnerId = `suspended_account_${suffix}`;
  await database.collection("users").doc(suspendedAccountLearnerId).set({ uid: suspendedAccountLearnerId, status: "suspended" });
  await database.collection("organizations").doc(organization.id).collection("members").doc(suspendedAccountLearnerId).set({
    userId: suspendedAccountLearnerId, orgId: organization.id, role: "student", status: "active",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, suspendedAccountLearnerId),
    "Only active student members",
    "suspended account cannot be added to an organization cohort despite active membership",
  );
  const snapshot = await CoreInstitutionalManagementService.getOrganizationManagementSnapshot(owner, organization.id);
  const auditPage = await CoreInstitutionalManagementService.getOrganizationAuditEvents(owner, organization.id, { limit: 100 });
  const firstAuditPage = await CoreInstitutionalManagementService.getOrganizationAuditEvents(owner, organization.id, { limit: 2 });
  check(firstAuditPage.events.length === 2 && firstAuditPage.hasMore && Boolean(firstAuditPage.nextCursor), "audit timeline returns bounded pages with a continuation cursor");
  const secondAuditPage = await CoreInstitutionalManagementService.getOrganizationAuditEvents(owner, organization.id, { limit: 2, cursor: firstAuditPage.nextCursor ?? undefined });
  check(secondAuditPage.events.length > 0 && secondAuditPage.events[0]?.id !== firstAuditPage.events[0]?.id, "audit timeline cursor advances without repeating the previous page's first event");
  check(auditPage.events.some((event) => event.eventType === "organization.cohort_member_added"), "cohort membership additions are recorded in the institutional audit timeline");
  check(auditPage.events.some((event) => event.eventType === "organization.cohort_member_removed"), "cohort membership removals are recorded in the institutional audit timeline");
  check(auditPage.events.some((event) => event.eventType === "organization.cohort_created"), "cohort creation is recorded in the institutional audit timeline");
  check(auditPage.events.some((event) => event.eventType === "organization.invitation_created"), "invitation creation is recorded in the institutional audit timeline");
  check(auditPage.events.some((event) => event.eventType === "organization.invitation_revoked"), "invitation revocation is recorded in the institutional audit timeline");
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationAuditEvents(outsider, organization.id, { limit: 25 }),
    "active member",
    "non-member cannot read institutional audit events",
  );
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationAuditEvents(owner, organization.id, { limit: 101 }),
    "between 1 and 100",
    "audit pagination enforces a bounded page size",
  );
  const firstMemberPage = await CoreInstitutionalManagementService.getOrganizationMembersPage(owner, organization.id, { limit: 2 });
  check(firstMemberPage.members.length === 2 && firstMemberPage.hasMore && Boolean(firstMemberPage.nextCursor),
    "institution member directory returns bounded pages and a continuation cursor");
  const secondMemberPage = await CoreInstitutionalManagementService.getOrganizationMembersPage(owner, organization.id, { limit: 2, cursor: firstMemberPage.nextCursor ?? undefined });
  check(secondMemberPage.members.length === 2 && secondMemberPage.members.every((member) => !firstMemberPage.members.some((first) => first.userId === member.userId)),
    "institution member cursor advances without duplicating the prior page");
  await database.collection("users").doc(learner.uid).update({ firstName: "Learner", lastName: "Example" });
  const learnerSearchPage = await CoreInstitutionalManagementService.getOrganizationMembersPage(owner, organization.id, { limit: 10, role: "student", status: "active", search: learner.uid.slice(0, 6) });
  check(learnerSearchPage.members.length === 1 && learnerSearchPage.members[0]?.userId === learner.uid
    && learnerSearchPage.members[0]?.email === learner.email
    && learnerSearchPage.members[0]?.displayName === "Learner Example",
    "member directory applies role, status and ID-prefix filters and enriches trusted profile identity");
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationMembersPage(outsider, organization.id, { limit: 25 }),
    "active member",
    "non-member cannot read the institution member directory",
  );
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationMembersPage(owner, organization.id, { limit: 101 }),
    "between 1 and 100",
    "member directory enforces a bounded page size",
  );
  const rosterPendingActor = await createActor("roster-pending");
  await CoreInstitutionalManagementService.createInvitation(owner, organization.id, { email: rosterPendingActor.email, role: "student" });
  const blockedRosterEmail = `blocked-roster-${suffix}@example.test`;
  const blockedPreview = await CoreInstitutionalManagementService.previewOrganizationRosterImport(owner, organization.id, [
    { email: learner.email, role: "student" },
    { email: rosterPendingActor.email, role: "student" },
    { email: `duplicate-${suffix}@example.test`, role: "student" },
    { email: `duplicate-${suffix}@example.test`, role: "teacher" },
    { email: blockedRosterEmail, role: "owner" },
    { email: "not-an-email", role: "student" },
  ]);
  check(!blockedPreview.canCommit && blockedPreview.rows.some((row) => row.status === "already_member")
    && blockedPreview.rows.some((row) => row.status === "pending_invitation")
    && blockedPreview.rows.some((row) => row.status === "duplicate_in_file")
    && blockedPreview.rows.some((row) => row.status === "invalid"),
    "roster preview identifies existing members, pending invitations, duplicate rows and invalid email or role data");
  await expectFailure(
    () => CoreInstitutionalManagementService.commitOrganizationRosterImport(owner, organization.id, [
      { email: blockedRosterEmail, role: "student" },
      { email: learner.email, role: "student" },
    ]),
    "contains invalid or conflicting rows",
    "roster commit rejects the entire batch when any row conflicts",
  );
  const blockedInvitationQuery = await database.collection("invitations").where("orgId", "==", organization.id).where("email", "==", blockedRosterEmail).get();
  check(blockedInvitationQuery.empty, "blocked roster commit creates no partial invitations");
  await expectFailure(
    () => CoreInstitutionalManagementService.previewOrganizationRosterImport(outsider, organization.id, [{ email: `unauthorized-${suffix}@example.test` }]),
    "active member",
    "non-member cannot preview an institutional roster import",
  );
  await expectFailure(
    () => CoreInstitutionalManagementService.previewOrganizationRosterImport(owner, organization.id, Array.from({ length: 101 }, (_, index) => ({ email: `row-${index}-${suffix}@example.test` }))),
    "between 1 and 100",
    "roster import enforces a maximum batch size of 100",
  );
  const validRosterRows = [
    { email: `bulk-student-${suffix}@example.test`, role: "student" },
    { email: `bulk-teacher-${suffix}@example.test`, role: "teacher" },
  ];
  const validRosterPreview = await CoreInstitutionalManagementService.previewOrganizationRosterImport(owner, organization.id, validRosterRows);
  check(validRosterPreview.canCommit && validRosterPreview.readyCount === 2, "valid roster preview approves all clean rows without creating invitations");
  const committedRoster = await CoreInstitutionalManagementService.commitOrganizationRosterImport(owner, organization.id, validRosterRows);
  check(committedRoster.createdCount === 2 && committedRoster.invitations.length === 2, "roster commit creates all approved invitations as one batch");
  const rosterAudit = await CoreInstitutionalManagementService.getOrganizationAuditEvents(owner, organization.id, { limit: 100 });
  check(rosterAudit.events.some((event) => event.eventType === "organization.roster_imported" && (event.metadata as Record<string, unknown>).createdCount === 2),
    "bulk roster import writes a single aggregate audit event with the committed count");
  check(snapshot.invitations.some((item) => item.id === teacherInvite.id && item.usedAt), "management snapshot includes redeemed invitation lifecycle state");
  check(snapshot.cohorts.some((item) => item.id === cohort.id && item.members.some((member) => member.userId === learner.uid)), "organization cohort membership is persisted and readable through Core");

  await expectFailure(
    () => CoreInstitutionalManagementService.createOrganizationCohort(outsider, organization.id, { name: "Unauthorized" }),
    "active member",
    "non-member cannot create an organization cohort",
  );
  await expectFailure(
    () => CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, outsider.uid),
    "Only active student members",
    "cohort membership cannot include a non-member",
  );
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationManagementSnapshot(secondOwner, organization.id),
    "active member",
    "cross-tenant administrator cannot read another institution's management snapshot",
  );

  await database.collection("users").doc(suspendedActor.uid).set({ status: "suspended", role: "teacher" });
  await database.collection("organizations").doc(organization.id).collection("members").doc(suspendedActor.uid).set({
    userId: suspendedActor.uid, orgId: organization.id, role: "admin", status: "active",
  });
  await database.collection("user-memberships").doc(suspendedActor.uid).collection("organizations").doc(organization.id).set({
    userId: suspendedActor.uid, orgId: organization.id, role: "admin", status: "active",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationManagementSnapshot(suspendedActor, organization.id),
    "active member",
    "suspended user account cannot manage an otherwise active organization",
  );

  await database.collection("organizations").doc(organization.id).update({ ownerId: secondOwner.uid });
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationManagementSnapshot(owner, organization.id),
    "ownership records are inconsistent",
    "membership owner role cannot override the canonical organization ownerId",
  );
  await database.collection("organizations").doc(organization.id).update({ ownerId: owner.uid });

  const suspendedOrgInvitee = await createActor("suspended-org-invitee");
  const suspendedOrgInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: suspendedOrgInvitee.email,
    role: "student",
  });
  await database.collection("organizations").doc(organization.id).update({ status: "suspended" });
  await expectFailure(
    () => CoreInstitutionalManagementService.redeemInvitation(suspendedOrgInvitee, suspendedOrgInvite.code),
    "not active",
    "invitation cannot be redeemed into a suspended organization",
  );
  await database.collection("organizations").doc(organization.id).update({ status: "active" });

  await database.collection("organizations").doc(organization.id).update({ status: "suspended" });
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationManagementSnapshot(owner, organization.id),
    "not active",
    "suspended institution blocks institutional management access",
  );
  await database.collection("organizations").doc(organization.id).update({ status: "active" });
  await CoreInstitutionalManagementService.transferOrganizationOwnership(owner, organization.id, teacher.uid);
  const transferredOrganization = await database.collection("organizations").doc(organization.id).get();
  const transferredOwnerSnapshot = await CoreInstitutionalManagementService.getOrganizationManagementSnapshot(teacher, organization.id);
  check(transferredOrganization.data()?.ownerId === teacher.uid
    && transferredOwnerSnapshot.actorRole === "owner",
    "ownership transfer atomically updates canonical ownerId and authoritative membership");
  const transferredMemberPage = await CoreInstitutionalManagementService.getOrganizationMembersPage(teacher, organization.id, { limit: 100, role: "admin" });
  check(transferredMemberPage.members.some((member) => member.userId === owner.uid && member.role === "admin"),
    "previous owner retains administrator access after controlled ownership transfer");
  const transferAuditPage = await CoreInstitutionalManagementService.getOrganizationAuditEvents(teacher, organization.id, { limit: 100 });
  check(transferAuditPage.events.some((event) => event.eventType === "organization.owner_transferred"
    && event.targetId === teacher.uid),
    "ownership transfer is recorded in the institutional audit timeline");
  await expectFailure(
    () => CoreInstitutionalManagementService.transferOrganizationOwnership(owner, organization.id, learner.uid),
    "Only the canonical active organization owner",
    "previous owner cannot initiate a second ownership transfer after relinquishing ownership",
  );

  console.log("Core institutional management emulator integration passed.");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
