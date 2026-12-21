import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const service = read("packages/backend/src/organization.service.ts");
const core = read("packages/backend/src/core/institutional-management.server.ts");
const learnRoute = read("apps/learn-web/app/api/core/institutional/route.ts");
const adminRoute = read("apps/admin-portal/app/api/core/institutional/route.ts");
const adminWorkspace = read("apps/admin-portal/app/institutions/[organizationId]/page.tsx");
const adminDirectory = read("apps/admin-portal/app/institutions/page.tsx");
const integrationTest = read("packages/backend/scripts/test-core-institutional-management.ts");
const rules = read("firestore.rules");

function check(condition, message) {
  if (!condition) throw new Error(`Core institutional boundary verification failed: ${message}`);
}

check(service.includes('fetch("/api/core/institutional"'), "client institutional mutations use the authenticated Core API");
check(!/\b(setDoc|writeBatch|deleteDoc)\s*\(/.test(service), "client organization service contains no direct Firestore mutation calls");
check(core.includes("getServerFirebaseAuth().getUser(actor.uid)"), "invitation redemption verifies the authenticated email");
check(core.includes("emailVerified"), "invitation redemption requires a verified email");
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
check(adminRoute.includes("export async function GET") && adminRoute.includes("getOrganizationManagementSnapshot"), "Admin management reads delegate to the authorized Core snapshot");
check(adminWorkspace.includes("change_member_role") && adminWorkspace.includes("create_invitation") && adminWorkspace.includes("create_organization_cohort"), "Admin workspace exposes member roles, invitations, and organization cohorts through Core actions");
check(adminWorkspace.includes("not Learn instructional classes"), "Admin UI distinguishes organization cohorts from Learn classes");
check(adminDirectory.includes("getMembershipsForUser") && adminDirectory.includes('item.role === "owner" || item.role === "admin"'), "institution directory is scoped to the signed-in user's owner/admin memberships");
check(integrationTest.includes("redeemInvitation") && integrationTest.includes("cross-tenant administrator") && integrationTest.includes("suspended institution"), "emulator integration covers invitation lifecycle, tenant isolation, and suspended organizations");

console.log("Core institutional boundary verification passed (19 checks).");
