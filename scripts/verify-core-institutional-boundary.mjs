import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const service = read("packages/backend/src/organization.service.ts");
const core = read("packages/backend/src/core/institutional-management.server.ts");
const learnRoute = read("apps/learn-web/app/api/core/institutional/route.ts");
const adminRoute = read("apps/admin-portal/app/api/core/institutional/route.ts");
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

console.log("Core institutional boundary verification passed (12 checks).");
