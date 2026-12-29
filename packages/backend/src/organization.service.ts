import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import { Organization, OrganizationMember, Invitation } from "@lurexa/types";

async function institutionalMutation<T>(payload: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in is required.");
  const token = await user.getIdToken();
  const response = await fetch("/api/core/institutional", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const result = await response.json() as { data?: T; error?: string };
  if (!response.ok) throw new Error(result.error ?? "Institutional operation failed.");
  if (result.data === undefined) throw new Error("Institutional API returned an invalid response.");
  return result.data;
}

export const OrganizationService = {
  /** Institutional mutations are executed by the authenticated Core server boundary. */
  async createOrganization(name: string, slug: string, ownerUserId: string): Promise<Organization> {
    if (!auth.currentUser || auth.currentUser.uid !== ownerUserId) {
      throw new Error("The authenticated user must create their own organization.");
    }
    return institutionalMutation<Organization>({ action: "create_organization", name, slug });
  },

  async createInvitation(
    orgId: string,
    email: string,
    role: "teacher" | "student" = "student"
  ): Promise<Invitation> {
    return institutionalMutation<Invitation>({
      action: "create_invitation",
      organizationId: orgId,
      email,
      role,
    });
  },

  async joinViaCode(userId: string, email: string, code: string): Promise<OrganizationMember> {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== userId) {
      throw new Error("The authenticated user can only redeem an invitation for their own account.");
    }
    if (currentUser.email && currentUser.email.toLowerCase() !== email.toLowerCase()) {
      throw new Error("The invitation email must match the authenticated account.");
    }
    return institutionalMutation<OrganizationMember>({ action: "redeem_invitation", code });
  },

  async getInvitationsForOrganization(
    orgId: string,
    options?: { role?: "student" | "teacher" | "admin" },
  ): Promise<Invitation[]> {
    const invitationsQuery = options?.role
      ? query(
          collection(db, "invitations"),
          where("orgId", "==", orgId),
          where("role", "==", options.role),
        )
      : query(collection(db, "invitations"), where("orgId", "==", orgId));
    const invitations = await getDocs(invitationsQuery);

    return invitations.docs
      .map((invitation) => invitation.data() as Invitation)
      .sort((first, second) => second.expiresAtMillis - first.expiresAtMillis);
  },

  async revokeInvitation(invitationId: string): Promise<void> {
    await institutionalMutation<{ success: boolean }>({
      action: "revoke_invitation",
      invitationId,
    });
  },

  async changeMemberRole(orgId: string, userId: string, role: "admin" | "teacher" | "student"): Promise<void> {
    await institutionalMutation<{ success: boolean }>({
      action: "change_member_role",
      organizationId: orgId,
      userId,
      role,
    });
  },

  async createOrganizationCohort(orgId: string, name: string, description?: string) {
    return institutionalMutation<{ id: string; organizationId: string; name: string; description?: string; status: "active" | "archived" }>(
      { action: "create_organization_cohort", organizationId: orgId, name, description },
    );
  },

  async updateOrganizationCohort(orgId: string, cohortId: string, input: { name?: string; description?: string; status?: "active" | "archived" }): Promise<void> {
    await institutionalMutation<{ success: boolean }>({
      action: "update_organization_cohort", organizationId: orgId, cohortId, ...input,
    });
  },

  async addLearnerToOrganizationCohort(orgId: string, cohortId: string, userId: string): Promise<void> {
    await institutionalMutation<{ success: boolean }>({
      action: "add_learner_to_organization_cohort", organizationId: orgId, cohortId, userId,
    });
  },

  async removeLearnerFromOrganizationCohort(orgId: string, cohortId: string, userId: string): Promise<void> {
    await institutionalMutation<{ success: boolean }>({
      action: "remove_learner_from_organization_cohort", organizationId: orgId, cohortId, userId,
    });
  },

  async getMembershipsForUser(userId: string): Promise<OrganizationMember[]> {
    const memberships = await getDocs(collection(db, "user-memberships", userId, "organizations"));

    return memberships.docs.map((member) => member.data() as OrganizationMember);
  },
};
