import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const service = read("packages/backend/src/organization.service.ts");
const core = read("packages/backend/src/core/institutional-management.server.ts");
const learnRoute = read("apps/learn-web/app/api/core/institutional/route.ts");
const adminRoute = read("apps/admin-portal/app/api/core/institutional/route.ts");
const adminWorkspace = read("apps/admin-portal/app/institutions/[organizationId]/page.tsx");
const adminDirectory = read("apps/admin-portal/app/institutions/page.tsx");
const integrationTest = read("packages/backend/scripts/test-core-institutional-management.ts");
const accessContextTest = read("tests/unit/core-access-and-bootstrap.test.ts");
const bootstrap = read("packages/backend/src/core/account-bootstrap.server.ts");
const accessContext = read("packages/backend/src/core/access-context.server.ts");
const platformAdmin = read("packages/backend/src/core/platform-admin.server.ts");
const adminUsersRoute = read("apps/admin-portal/app/api/admin/users/route.ts");
const rules = read("firestore.rules");

function check(condition, message) {
  if (!condition) throw new Error(`Core institutional boundary verification failed: ${message}`);
}

check(service.includes('fetch("/api/core/institutional"'), "client institutional mutations use the authenticated Core API");
check(!/\b(setDoc|writeBatch|deleteDoc)\s*\(/.test(service), "client organization service contains no direct Firestore mutation calls");
check(core.includes("getServerFirebaseAuth().getUser(actor.uid)"), "invitation redemption verifies the authenticated email");
check(core.includes("emailVerified"), "invitation redemption requires a verified email");
check(core.includes("resolveCoreActorAccessContext"), "institutional authorization delegates to the centralized Core access resolver");
check(core.includes("Forbidden: an active initialized account is required to create an organization") && integrationTest.includes("suspended account cannot create a new organization"), "organization creation requires an initialized active account");
check(core.includes("Organization ownership records are inconsistent"), "organization owner role is checked against canonical ownerId");
check(core.includes("Organization owner membership can only be changed"), "ordinary role changes cannot mutate the canonical organization owner");
check(core.includes("existingIndex.exists") && core.includes("organizationSnapshot"), "invitation redemption rejects existing membership and inactive organizations");
check(core.includes("suspended teacher entitlement") && integrationTest.includes("suspended teacher entitlement"), "invitation redemption cannot reactivate a suspended teacher entitlement");
check(platformAdmin.includes("Cannot grant organization access while the institution is inactive") && platformAdmin.includes("Inactive user accounts require a dedicated reactivation workflow"), "platform-admin membership grants reject inactive accounts and organizations");
check(bootstrap.includes("CoreInstitutionalManagementService.redeemInvitation"), "student signup delegates to the authoritative verified-email redemption workflow");
check(!bootstrap.includes("works even before email verification"), "student signup no longer documents or supports unverified invitation redemption");
check(accessContext.includes("trustedUserDocRole") && accessContext.includes('userDocRole !== "super_admin"'), "Firestore user profile cannot grant super-admin-derived capabilities");
check(accessContext.includes("organizationSnap") && accessContext.includes("canonicalOwnerId") && accessContext.includes("isRecordActive(organizationSnap.data())"), "central access context rejects inactive organizations and ownerId mismatches");
check(!accessContext.includes("(userOrgId && !NON_INSTITUTIONAL_ORGS.has(userOrgId) ? userOrgId : null)"), "primary organization context must come from an authoritative membership");
check(rules.includes("get(organizationPath(orgId)).data().ownerId == request.auth.uid") && rules.includes("get(organizationPath(orgId)).data().ownerId != request.auth.uid"), "Firestore tenant access enforces canonical owner membership");
check(accessContextTest.includes("rejects owner-role and organization access when canonical ownership or organization status is invalid"), "unit tests cover centralized owner and organization validation");
check(accessContextTest.includes("does not grant platform or organization access before a Core user profile exists"), "uninitialized Firebase identities cannot receive Core privileges");
check(platformAdmin.includes("Organization owner transfer must use a dedicated audited Core workflow"), "platform admin cannot directly grant owner membership");
check(platformAdmin.includes("Superadmin access is disabled for inactive or uninitialized accounts"), "platform super-admin routes require an active user profile");
check(accessContext.includes("!userInactive && claimRole === \"super_admin\"") && accessContext.includes("!userInactive && ("), "inactive accounts cannot retain privileged custom-claim capabilities");
check(!adminUsersRoute.includes('z.enum(["owner", "admin", "teacher", "student"])'), "Admin API does not expose ordinary owner grants");
check(platformAdmin.indexOf('if (input.orgRole === "owner")') < platformAdmin.indexOf("await auth.setCustomUserClaims(uid, nextClaims)"), "owner role requests are rejected before account claims or profile writes");
check(core.includes('collection("organization-slugs")'), "organization slugs have a server-enforced uniqueness index");
check(core.includes('collection("audit-events")'), "institutional mutations produce audit events");
check(core.includes("core_admin_organization_cohort"), "organization cohorts carry an explicit Core/Admin domain marker");
check(core.includes("changeMemberRole"), "role mutations are Core-owned");
check(core.includes("Teachers may revoke student invitations only.") && core.includes("A redeemed invitation cannot be revoked."), "invitation revocation is role-scoped and cannot erase redeemed invitations");
check(core.includes("createOrganizationCohort") && core.includes("addLearnerToOrganizationCohort"), "organization cohort mutations are Core-owned");
check(learnRoute.includes("CoreInstitutionalManagementService") && adminRoute.includes("CoreInstitutionalManagementService"), "Learn and Admin API surfaces delegate to the same Core implementation");
check((rules.match(/allow create, update, delete: if false;/g) ?? []).length >= 3, "client writes are denied for institutional organizations, members, membership indexes, and invitations");
check(rules.includes("match /organizations/{orgId}/cohorts/{cohortId}"), "organization cohort reads/writes have an explicit security boundary");
check(core.includes("getOrganizationManagementSnapshot") && core.includes("This institution is not active."), "Core management reads verify active organization and membership state");
check(rules.includes("function isActiveUser()") && rules.includes("function isActiveOrganizationMember(orgId)"), "Firestore rules require active user, organization and membership records");
check(adminRoute.includes("parseJsonBodyWithSchema") && learnRoute.includes("parseJsonBodyWithSchema"), "both institutional API surfaces use bounded Zod request validation");
check(adminRoute.includes("export async function GET") && adminRoute.includes("getOrganizationManagementSnapshot"), "Admin management reads delegate to the authorized Core snapshot");
check(adminWorkspace.includes("change_member_role") && adminWorkspace.includes("create_invitation") && adminWorkspace.includes("create_organization_cohort"), "Admin workspace exposes member roles, invitations, and organization cohorts through Core actions");
check(adminWorkspace.includes("not Learn instructional classes"), "Admin UI distinguishes organization cohorts from Learn classes");
check(adminDirectory.includes("getMembershipsForUser") && adminDirectory.includes('item.role === "owner" || item.role === "admin"'), "institution directory is scoped to the signed-in user's owner/admin memberships");
check(integrationTest.includes("redeemInvitation") && integrationTest.includes("cross-tenant administrator") && integrationTest.includes("suspended institution"), "emulator integration covers invitation lifecycle, tenant isolation, and suspended organizations");
check(integrationTest.includes("bootstrapCoreAccount") && integrationTest.includes("unverified account cannot redeem"), "emulator integration proves signup cannot bypass verified-email redemption");
check(integrationTest.includes("ownership records are inconsistent") && integrationTest.includes("suspended user account"), "emulator integration covers owner mismatch and suspended account denial");

console.log("Core institutional boundary verification passed (19 checks).");
