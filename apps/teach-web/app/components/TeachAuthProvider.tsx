"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AuthService } from "@lurexa/backend";
import type { AuthenticatedUser } from "@lurexa/backend";
import type {
  EducatorProfile,
  TeachAccessApproverTarget,
  TeachEntryPathway,
  TeachSelectableInstitution,
} from "@lurexa/types";

export interface SubmitTeachAccessRequestInput {
  displayName?: string;
  applicantType: "learn_teacher" | "learn_student" | "institutional_educator";
  organizationId?: string | null;
  institutionCode?: string | null;
  teachingContext: string;
  classesSummary?: string;
  motivation: string;
}

export interface SubmitTeachAccessRequestResult {
  ok: boolean;
  error?: string;
}

type TeachAuthContextValue = {
  user: AuthenticatedUser | null;
  profile: EducatorProfile | null;
  canAccessTeach: boolean;
  entryPathway: TeachEntryPathway | null;
  requiresApprovalForm: boolean;
  requiresPlacementExam: boolean;
  isPendingApproval: boolean;
  isRejected: boolean;
  isApprover: boolean;
  canReviewEvidence: boolean;
  canAssessEducators: boolean;
  approverPreview: TeachAccessApproverTarget | null;
  selectableInstitutions: TeachSelectableInstitution[];
  loading: boolean;
  refreshProfile: () => Promise<void>;
  lookupApproverForOrg: (orgIdOrCode: string) => Promise<TeachAccessApproverTarget | null>;
  submitAccessRequest: (input: SubmitTeachAccessRequestInput) => Promise<SubmitTeachAccessRequestResult>;
  logout: () => Promise<void>;
};

const TeachAuthContext = createContext<TeachAuthContextValue | null>(null);

export function TeachAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [profile, setProfile] = useState<EducatorProfile | null>(null);
  const [canAccessTeach, setCanAccessTeach] = useState(false);
  const [entryPathway, setEntryPathway] = useState<TeachEntryPathway | null>(null);
  const [requiresApprovalForm, setRequiresApprovalForm] = useState(false);
  const [requiresPlacementExam, setRequiresPlacementExam] = useState(false);
  const [isApprover, setIsApprover] = useState(false);
  const [canReviewEvidence, setCanReviewEvidence] = useState(false);
  const [canAssessEducators, setCanAssessEducators] = useState(false);
  const [approverPreview, setApproverPreview] = useState<TeachAccessApproverTarget | null>(null);
  const [selectableInstitutions, setSelectableInstitutions] = useState<TeachSelectableInstitution[]>([]);
  const [loading, setLoading] = useState(true);

  const clearState = useCallback(() => {
    setProfile(null);
    setCanAccessTeach(false);
    setEntryPathway(null);
    setRequiresApprovalForm(false);
    setRequiresPlacementExam(false);
    setIsApprover(false);
    setCanReviewEvidence(false);
    setCanAssessEducators(false);
    setApproverPreview(null);
    setSelectableInstitutions([]);
  }, []);

  const loadProfile = useCallback(async (activeUser: AuthenticatedUser) => {
    try {
      const token = await activeUser.getIdToken();
      const response = await fetch("/api/teach/approval", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as {
          profile: EducatorProfile;
          canAccessTeach: boolean;
          entryPathway?: TeachEntryPathway;
          requiresApprovalForm?: boolean;
          requiresPlacementExam?: boolean;
          isApprover?: boolean;
          canReviewEvidence?: boolean;
          canAssessEducators?: boolean;
          approverPreview?: TeachAccessApproverTarget | null;
          selectableInstitutions?: TeachSelectableInstitution[];
        };
        const approver = Boolean(data.isApprover);
        setProfile(data.profile);
        setCanAccessTeach(data.canAccessTeach);
        setEntryPathway(data.entryPathway ?? data.profile?.entryPathway ?? null);
        setRequiresApprovalForm(Boolean(data.requiresApprovalForm));
        setRequiresPlacementExam(Boolean(data.requiresPlacementExam));
        setIsApprover(approver);
        setCanReviewEvidence(Boolean(data.canReviewEvidence ?? approver));
        setCanAssessEducators(Boolean(data.canAssessEducators ?? approver));
        setApproverPreview(data.approverPreview ?? null);
        setSelectableInstitutions(data.selectableInstitutions ?? []);
      } else {
        clearState();
      }
    } catch {
      clearState();
    }
  }, [clearState]);

  const lookupApproverForOrg = useCallback(
    async (orgIdOrCode: string): Promise<TeachAccessApproverTarget | null> => {
      if (!user) return null;
      try {
        const token = await user.getIdToken();
        const res = await fetch(
          `/api/teach/approval?lookupOrg=${encodeURIComponent(orgIdOrCode.trim())}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          },
        );
        if (!res.ok) return null;
        const data = (await res.json()) as { approverTarget?: TeachAccessApproverTarget };
        if (data.approverTarget) {
          setApproverPreview(data.approverTarget);
          return data.approverTarget;
        }
        return null;
      } catch {
        return null;
      }
    },
    [user],
  );

  const submitAccessRequest = useCallback(
    async (input: SubmitTeachAccessRequestInput): Promise<SubmitTeachAccessRequestResult> => {
      if (!user) {
        return { ok: false, error: "You must be signed in to submit an access request." };
      }
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/teach/approval", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "requestAccess",
            ...input,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          profile?: EducatorProfile;
          approverTarget?: TeachAccessApproverTarget;
        };
        if (!response.ok) {
          return {
            ok: false,
            error: data.error || "Unable to submit your educator access request. Please check your entries and try again.",
          };
        }
        if (data.approverTarget) {
          setApproverPreview(data.approverTarget);
        }
        await loadProfile(user);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Network error submitting request.",
        };
      }
    },
    [user, loadProfile],
  );

  useEffect(() => AuthService.onUserChanged(async (nextUser) => {
    setUser(nextUser);
    clearState();
    try {
      if (nextUser) await loadProfile(nextUser);
    } finally {
      setLoading(false);
    }
  }), [clearState, loadProfile]);

  const value = useMemo<TeachAuthContextValue>(() => ({
    user,
    profile,
    canAccessTeach,
    entryPathway,
    requiresApprovalForm,
    requiresPlacementExam,
    isPendingApproval: profile?.status === "pending_approval" && Boolean(profile.requestSubmitted || profile.accessRequest),
    isRejected: profile?.status === "rejected",
    isApprover,
    canReviewEvidence,
    canAssessEducators,
    approverPreview,
    selectableInstitutions,
    loading,
    refreshProfile: async () => { if (user) await loadProfile(user); },
    lookupApproverForOrg,
    submitAccessRequest,
    logout: async () => { await AuthService.logout(); },
  }), [
    user,
    profile,
    canAccessTeach,
    entryPathway,
    requiresApprovalForm,
    requiresPlacementExam,
    isApprover,
    canReviewEvidence,
    canAssessEducators,
    approverPreview,
    selectableInstitutions,
    loading,
    loadProfile,
    lookupApproverForOrg,
    submitAccessRequest,
  ]);

  return <TeachAuthContext.Provider value={value}>{children}</TeachAuthContext.Provider>;
}

export function useTeachAuth() {
  const context = useContext(TeachAuthContext);
  if (!context) throw new Error("useTeachAuth must be used within TeachAuthProvider");
  return context;
}
