import { getServerFirebaseAuth, getServerFirestore } from "../src/firebase-admin.server";
import { CoreInstitutionalManagementService } from "../src/core/institutional-management.server";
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

async function createActor(label: string): Promise<AuthenticatedActor> {
  const email = `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
  const user = await getServerFirebaseAuth().createUser({
    email,
    emailVerified: true,
    password: "LurexaInstitutionTest123!",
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

  const teacherInvite = await CoreInstitutionalManagementService.createInvitation(owner, organization.id, {
    email: teacher.email,
    role: "teacher",
  });
  const teacherMembership = await CoreInstitutionalManagementService.redeemInvitation(teacher, teacherInvite.code);
  check(teacherMembership.role === "teacher", "verified matching email redeems an organization invitation");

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
  const suspendedLearnerId = `suspended_${suffix}`;
  await database.collection("organizations").doc(organization.id).collection("members").doc(suspendedLearnerId).set({
    userId: suspendedLearnerId, orgId: organization.id, role: "student", status: "suspended",
  });
  await expectFailure(
    () => CoreInstitutionalManagementService.addLearnerToOrganizationCohort(owner, organization.id, cohort.id, suspendedLearnerId),
    "Only active student members",
    "suspended student cannot be added to an organization cohort",
  );
  const snapshot = await CoreInstitutionalManagementService.getOrganizationManagementSnapshot(owner, organization.id);
  check(snapshot.members.length === 3, "authorized management snapshot returns only the organization's members");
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

  await database.collection("organizations").doc(organization.id).update({ status: "suspended" });
  await expectFailure(
    () => CoreInstitutionalManagementService.getOrganizationManagementSnapshot(owner, organization.id),
    "not active",
    "suspended institution blocks institutional management access",
  );

  console.log("Core institutional management emulator integration passed.");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
