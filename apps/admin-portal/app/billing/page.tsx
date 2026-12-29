"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@lurexa/ui/button";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";
import { Modal } from "@lurexa/ui/Modal";
import { Input } from "@lurexa/ui/Input";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { useToast } from "@lurexa/ui/Toast";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { AuthService } from "@lurexa/backend";
import type {
  AdminBillingAccount,
  BillingReconciliationIssue,
  CommercialEntitlementSnapshot,
  CommercialPlanKey,
  TeacherCalendarProfile,
  TeacherPayoutEntry,
} from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

const PROFILE_LABELS: Record<string, string> = {
  free_community: "Community",
  standard_institutional: "Campus Standard",
  campus_pro: "Campus Pro",
  enterprise_legacy_migration: "Legacy Enterprise (migration)",
};

type BillingOpsTab =
  | "all"
  | "grants_renewals"
  | "paddle"
  | "teachers"
  | "institutional";

type ManualGrantSourceOption =
  | "manual_bank_transfer"
  | "school_student_upgrade"
  | "educator_benefit"
  | "trial_grant";

interface ManualGrantPlanOption {
  planKey: CommercialPlanKey;
  label: string;
  defaultAmountDop: number;
  defaultSource: ManualGrantSourceOption;
}

interface PaddleReconcileResult {
  provider: "paddle" | "stripe";
  checked: number;
  issues: BillingReconciliationIssue[];
  reconciledAt: string;
}

type RenewalStage = "day_26" | "day_29" | "expired";

interface BankRenewalReminderItem {
  entitlementId: string;
  userId: string;
  userEmail?: string;
  source: "manual_bank_transfer" | "school_student_upgrade";
  planKey?: CommercialPlanKey;
  planLabel: string;
  referenceCode: string;
  amountDop: number;
  expiresAt?: string;
  expiresAtIso: string;
  daysRemaining: number;
  stage: RenewalStage;
  whatsAppUrl: string;
}

interface TeacherPayoutGroupSummary {
  teacherId: string;
  displayName: string;
  pendingCount: number;
  pendingDop: number;
  pendingUsd: number;
  payableCount: number;
  payableDop: number;
  payableUsd: number;
  paidCount: number;
  paidDop: number;
  paidUsd: number;
  voidedCount: number;
}

const MANUAL_GRANT_PLAN_OPTIONS: readonly ManualGrantPlanOption[] = [
  {
    planKey: "school_student_upgrade",
    label: "School Student Upgrade (RD$300/mo)",
    defaultAmountDop: 300,
    defaultSource: "school_student_upgrade",
  },
  {
    planKey: "learn_plus",
    label: "Lurexa Learn Plus (RD$430/mo)",
    defaultAmountDop: 430,
    defaultSource: "manual_bank_transfer",
  },
  {
    planKey: "coach_plus",
    label: "Lurexa Coach Plus (RD$490/mo)",
    defaultAmountDop: 490,
    defaultSource: "manual_bank_transfer",
  },
  {
    planKey: "ultra",
    label: "Lurexa Ultra (RD$800/mo)",
    defaultAmountDop: 800,
    defaultSource: "manual_bank_transfer",
  },
  {
    planKey: "teach_pro",
    label: "Lurexa Teach Pro (RD$550/mo)",
    defaultAmountDop: 550,
    defaultSource: "educator_benefit",
  },
  {
    planKey: "guided_pod",
    label: "Lurexa Guided Pod (RD$2,400/mo)",
    defaultAmountDop: 2400,
    defaultSource: "manual_bank_transfer",
  },
  {
    planKey: "guided_1on1_tactical",
    label: "Lurexa Guided 1-on-1 Tactical (RD$4,200/mo)",
    defaultAmountDop: 4200,
    defaultSource: "manual_bank_transfer",
  },
  {
    planKey: "guided_1on1_intensive",
    label: "Lurexa Guided 1-on-1 Intensive (RD$7,800/mo)",
    defaultAmountDop: 7800,
    defaultSource: "manual_bank_transfer",
  },
];

const MANUAL_GRANT_SOURCE_LABELS: Record<ManualGrantSourceOption, string> = {
  manual_bank_transfer: "DR Local Bank Transfer",
  school_student_upgrade: "School Student Upgrade (RD$300)",
  educator_benefit: "Educator Benefit Grant",
  trial_grant: "Trial / Promo Grant",
};

function getCurrentPayoutMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTimeWithClock(iso?: string): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDop(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString("en-US")}`;
}

function formatUsd(amount: number): string {
  return `$${(Math.round(amount * 100) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function isSafeHttpsUrl(value?: string): boolean {
  return typeof value === "string" && value.startsWith("https://");
}

function formatDaysRemainingLabel(stage: RenewalStage, daysRemaining: number): string {
  if (stage === "expired") {
    const daysAgo = Math.max(1, Math.round(Math.abs(daysRemaining)));
    return `Expired ${daysAgo}d ago`;
  }
  const rounded = Math.max(0, Math.ceil(daysRemaining));
  return rounded <= 1 ? "Expires within 24h" : `${rounded} days left`;
}

export default function AdminBillingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { playClick, playSuccess } = useSoundEffects();
  const [authReady, setAuthReady] = useState(false);

  // Active operations tab ("all" preserves every panel visible on initial load)
  const [activeTab, setActiveTab] = useState<BillingOpsTab>("all");

  // Institutional Org Billing state
  const [accounts, setAccounts] = useState<AdminBillingAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [modelFilter, setModelFilter] = useState("all");
  const [editingAccount, setEditingAccount] = useState<AdminBillingAccount | null>(null);
  const [newSeats, setNewSeats] = useState(0);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);

  // Manual Entitlement Grant state
  const [manualGrants, setManualGrants] = useState<CommercialEntitlementSnapshot[]>([]);
  const [grantsLoading, setGrantsLoading] = useState(true);
  const [grantsError, setGrantsError] = useState<string | null>(null);
  const [grantUserIdFilter, setGrantUserIdFilter] = useState("");
  const [grantUserId, setGrantUserId] = useState("");
  const [grantPlanKey, setGrantPlanKey] = useState<CommercialPlanKey>("school_student_upgrade");
  const [grantSource, setGrantSource] = useState<ManualGrantSourceOption>("school_student_upgrade");
  const [grantDurationDays, setGrantDurationDays] = useState("30");
  const [grantReferenceCode, setGrantReferenceCode] = useState("");
  const [grantAmountPaid, setGrantAmountPaid] = useState("300");
  const [grantCurrency, setGrantCurrency] = useState<"DOP" | "USD">("DOP");
  const [grantNotes, setGrantNotes] = useState("");
  const [grantSubmitting, setGrantSubmitting] = useState(false);
  const [revokingGrant, setRevokingGrant] = useState<CommercialEntitlementSnapshot | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeSubmitting, setRevokeSubmitting] = useState(false);

  // Paddle Billing v2 Reconciliation state
  const [reconcileCustomerId, setReconcileCustomerId] = useState("");
  const [reconcileLoading, setReconcileLoading] = useState(false);
  const [reconcileError, setReconcileError] = useState<string | null>(null);
  const [reconcileResult, setReconcileResult] = useState<PaddleReconcileResult | null>(null);

  // Day 26 & Day 29 DR Bank Renewal Reminders state
  const [reminders, setReminders] = useState<BankRenewalReminderItem[]>([]);
  const [remindersGeneratedAt, setRemindersGeneratedAt] = useState<string | null>(null);
  const [remindersLoading, setRemindersLoading] = useState(true);
  const [remindersError, setRemindersError] = useState<string | null>(null);

  // Teacher Calendar Bridge & Monthly Variable Payout Settlement state
  const [payoutMonth, setPayoutMonth] = useState<string>(getCurrentPayoutMonth);
  const [calendarProfiles, setCalendarProfiles] = useState<TeacherCalendarProfile[]>([]);
  const [teacherPayouts, setTeacherPayouts] = useState<TeacherPayoutEntry[]>([]);
  const [serviceAccountEmail, setServiceAccountEmail] = useState("");
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  // Quick Add / Update Teacher Calendar Profile form state
  const [profileTeacherId, setProfileTeacherId] = useState("");
  const [profileDisplayName, setProfileDisplayName] = useState("");
  const [profileAvailabilityCalendarId, setProfileAvailabilityCalendarId] = useState("");
  const [profilePrimaryCalendarEmail, setProfilePrimaryCalendarEmail] = useState("");
  const [profileStaticMeetingUrl, setProfileStaticMeetingUrl] = useState("");
  const [profileTimezone, setProfileTimezone] = useState("America/Santo_Domingo");
  const [profileMinNoticeHours, setProfileMinNoticeHours] = useState("12");
  const [profileBufferMinutes, setProfileBufferMinutes] = useState("10");
  const [profileMaxPodSeats, setProfileMaxPodSeats] = useState("6");
  const [profileActive, setProfileActive] = useState(true);
  const [profileSubmitting, setProfileSubmitting] = useState(false);

  // Monthly Payout Settlement modal state
  const [settlingTeacher, setSettlingTeacher] = useState<TeacherPayoutGroupSummary | null>(null);
  const [settlementNotes, setSettlementNotes] = useState("");
  const [settlementSubmitting, setSettlementSubmitting] = useState(false);

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/admin/billing");
      if (!response.ok) throw new Error("Unable to load canonical billing accounts.");
      const data = (await response.json()) as { accounts: AdminBillingAccount[] };
      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load billing data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadManualGrants = useCallback(async (userIdFilter?: string) => {
    setGrantsLoading(true);
    setGrantsError(null);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (userIdFilter?.trim()) {
        params.set("userId", userIdFilter.trim());
      }
      const response = await authenticatedFetch(
        `/api/admin/entitlements/manual-grant?${params.toString()}`,
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "Unable to load manual entitlement grants.");
      }
      const data = (await response.json()) as { grants: CommercialEntitlementSnapshot[] };
      setManualGrants(data.grants || []);
    } catch (err) {
      setGrantsError(err instanceof Error ? err.message : "Unable to load manual grants.");
    } finally {
      setGrantsLoading(false);
    }
  }, []);

  const loadRenewalReminders = useCallback(async () => {
    setRemindersLoading(true);
    setRemindersError(null);
    try {
      const response = await authenticatedFetch("/api/admin/retention/reminders");
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        reminders?: BankRenewalReminderItem[];
        generatedAt?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Unable to load due bank renewal reminders.");
      }
      setReminders(payload.reminders ?? []);
      setRemindersGeneratedAt(payload.generatedAt ?? null);
    } catch (err) {
      setRemindersError(
        err instanceof Error ? err.message : "Unable to load renewal reminders.",
      );
    } finally {
      setRemindersLoading(false);
    }
  }, []);

  const loadTeacherCalendarAndPayouts = useCallback(async (month: string) => {
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const params = new URLSearchParams();
      if (month.trim()) {
        params.set("payoutMonth", month.trim());
      }
      const response = await authenticatedFetch(
        `/api/admin/teachers/calendar?${params.toString()}`,
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        profiles?: TeacherCalendarProfile[];
        payouts?: TeacherPayoutEntry[];
        serviceAccountEmail?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Unable to load teacher calendar profiles and payouts.");
      }
      setCalendarProfiles(payload.profiles ?? []);
      setTeacherPayouts(payload.payouts ?? []);
      setServiceAccountEmail(payload.serviceAccountEmail ?? "");
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : "Unable to load teacher calendar data.",
      );
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login?continue=/billing");
        return;
      }
      setAuthReady(true);
      void loadBillingData();
      void loadManualGrants();
      void loadRenewalReminders();
      void loadTeacherCalendarAndPayouts(payoutMonth);
    });
  }, [
    loadBillingData,
    loadManualGrants,
    loadRenewalReminders,
    loadTeacherCalendarAndPayouts,
    payoutMonth,
    router,
  ]);

  const handleRunPaddleReconciliation = async () => {
    setReconcileLoading(true);
    setReconcileError(null);
    try {
      playClick();
      const body: { customerId?: string } = {};
      if (reconcileCustomerId.trim()) {
        body.customerId = reconcileCustomerId.trim();
      }
      const response = await authenticatedFetch("/api/admin/billing/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<PaddleReconcileResult> & {
        error?: string;
        code?: string;
      };
      if (!response.ok) {
        throw new Error(
          payload.error || "Paddle billing reconciliation failed. Check server configuration.",
        );
      }
      const normalized: PaddleReconcileResult = {
        provider: payload.provider ?? "paddle",
        checked: typeof payload.checked === "number" ? payload.checked : 0,
        issues: Array.isArray(payload.issues) ? payload.issues : [],
        reconciledAt: payload.reconciledAt ?? new Date().toISOString(),
      };
      setReconcileResult(normalized);
      playSuccess();
      toast({
        variant: normalized.issues.length > 0 ? "info" : "success",
        title:
          normalized.issues.length > 0
            ? `Paddle reconciliation found ${normalized.issues.length} issue(s)`
            : "Paddle Billing v2 is in sync",
        description: `Checked ${normalized.checked} canonical Core billing record(s).`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to run Paddle billing reconciliation.";
      setReconcileError(message);
      toast({
        variant: "error",
        title: "Paddle Reconciliation Error",
        description: message,
      });
    } finally {
      setReconcileLoading(false);
    }
  };

  const handlePlanChange = (nextPlanKey: CommercialPlanKey) => {
    setGrantPlanKey(nextPlanKey);
    const option = MANUAL_GRANT_PLAN_OPTIONS.find((item) => item.planKey === nextPlanKey);
    if (option) {
      setGrantSource(option.defaultSource);
      if (grantCurrency === "DOP") {
        setGrantAmountPaid(String(option.defaultAmountDop));
      }
    }
  };

  const handleActivateManualGrant = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUid = grantUserId.trim();
    if (!trimmedUid) {
      toast({
        variant: "error",
        title: "User UID required",
        description: "Enter the learner or educator Firebase UID before activating.",
      });
      return;
    }

    const parsedDuration = Number.parseInt(grantDurationDays, 10);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      toast({
        variant: "error",
        title: "Invalid duration",
        description: "Duration must be a positive number of days.",
      });
      return;
    }

    const parsedAmount =
      grantAmountPaid.trim() === "" ? undefined : Number.parseFloat(grantAmountPaid);
    if (parsedAmount !== undefined && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      toast({
        variant: "error",
        title: "Invalid amount",
        description: "Amount paid must be a valid non-negative number.",
      });
      return;
    }

    setGrantSubmitting(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/entitlements/manual-grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grant",
          userId: trimmedUid,
          planKey: grantPlanKey,
          source: grantSource,
          durationDays: parsedDuration,
          referenceCode: grantReferenceCode.trim() || undefined,
          amountPaid: parsedAmount,
          currency: grantCurrency,
          notes: grantNotes.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        grant?: { grantId: string; expiresAt: string };
      };
      if (!response.ok) {
        throw new Error(payload.error || "Failed to activate manual entitlement.");
      }

      playSuccess();
      toast({
        variant: "success",
        title: "Entitlement activated",
        description: `Granted ${grantPlanKey} to ${trimmedUid} until ${formatDateTime(payload.grant?.expiresAt)}.`,
      });
      setGrantUserId("");
      setGrantReferenceCode("");
      setGrantNotes("");
      await Promise.all([loadManualGrants(grantUserIdFilter), loadRenewalReminders()]);
    } catch (err) {
      toast({
        variant: "error",
        title: "Activation failed",
        description: err instanceof Error ? err.message : "Could not grant manual entitlement.",
      });
    } finally {
      setGrantSubmitting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokingGrant?.id) return;
    const trimmedReason = revokeReason.trim();
    if (!trimmedReason) {
      toast({
        variant: "error",
        title: "Revocation reason required",
        description: "Provide an audit reason before revoking this entitlement.",
      });
      return;
    }

    setRevokeSubmitting(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/entitlements/manual-grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          entitlementId: revokingGrant.id,
          reason: trimmedReason,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Failed to revoke manual entitlement.");
      }
      playSuccess();
      toast({
        variant: "success",
        title: "Entitlement revoked",
        description: `Revoked ${revokingGrant.planKey ?? revokingGrant.product} for ${revokingGrant.userId ?? revokingGrant.customerId}.`,
      });
      setRevokingGrant(null);
      setRevokeReason("");
      await Promise.all([loadManualGrants(grantUserIdFilter), loadRenewalReminders()]);
    } catch (err) {
      toast({
        variant: "error",
        title: "Revocation failed",
        description: err instanceof Error ? err.message : "Unable to revoke entitlement.",
      });
    } finally {
      setRevokeSubmitting(false);
    }
  };

  const handleEditProfile = (profile: TeacherCalendarProfile) => {
    setProfileTeacherId(profile.teacherId);
    setProfileDisplayName(profile.displayName);
    setProfileAvailabilityCalendarId(profile.availabilityCalendarId);
    setProfilePrimaryCalendarEmail(profile.primaryCalendarEmail);
    setProfileStaticMeetingUrl(profile.staticMeetingUrl);
    setProfileTimezone(profile.timezone || "America/Santo_Domingo");
    setProfileMinNoticeHours(String(profile.minNoticeHours));
    setProfileBufferMinutes(String(profile.bufferMinutes));
    setProfileMaxPodSeats(String(profile.maxPodSeats));
    setProfileActive(profile.active);
  };

  const handleSaveTeacherProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profileTeacherId.trim() || !profileDisplayName.trim()) {
      toast({
        variant: "error",
        title: "Missing teacher details",
        description: "Teacher ID and display name are required.",
      });
      return;
    }
    if (!profileStaticMeetingUrl.trim().startsWith("https://")) {
      toast({
        variant: "error",
        title: "Invalid meeting URL",
        description: "Static Meet/Zoom URL must start with https://.",
      });
      return;
    }

    setProfileSubmitting(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/teachers/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_profile",
          teacherId: profileTeacherId.trim(),
          displayName: profileDisplayName.trim(),
          availabilityCalendarId: profileAvailabilityCalendarId.trim(),
          primaryCalendarEmail: profilePrimaryCalendarEmail.trim(),
          staticMeetingUrl: profileStaticMeetingUrl.trim(),
          timezone: profileTimezone.trim() || "America/Santo_Domingo",
          minNoticeHours: Number.parseInt(profileMinNoticeHours, 10) || 12,
          bufferMinutes: Number.parseInt(profileBufferMinutes, 10) || 10,
          maxPodSeats: Number.parseInt(profileMaxPodSeats, 10) || 6,
          active: profileActive,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        profile?: TeacherCalendarProfile;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Unable to save teacher calendar profile.");
      }

      playSuccess();
      toast({
        variant: "success",
        title: "Teacher calendar profile saved",
        description: `Synced calendar bridge for ${payload.profile?.displayName ?? profileDisplayName.trim()}.`,
      });
      setProfileTeacherId("");
      setProfileDisplayName("");
      setProfileAvailabilityCalendarId("");
      setProfilePrimaryCalendarEmail("");
      setProfileStaticMeetingUrl("");
      setProfileTimezone("America/Santo_Domingo");
      setProfileMinNoticeHours("12");
      setProfileBufferMinutes("10");
      setProfileMaxPodSeats("6");
      setProfileActive(true);
      await loadTeacherCalendarAndPayouts(payoutMonth);
    } catch (err) {
      toast({
        variant: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save teacher calendar profile.",
      });
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleConfirmMonthlySettlement = async () => {
    if (!settlingTeacher) return;
    setSettlementSubmitting(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/teachers/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "settle_monthly_payouts",
          teacherId: settlingTeacher.teacherId,
          payoutMonth,
          notes: settlementNotes.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        settlement?: {
          settledCount: number;
          totalAmountDop: number;
          totalAmountUsd: number;
        };
      };
      if (!response.ok) {
        throw new Error(payload.error || "Failed to settle monthly payouts.");
      }

      playSuccess();
      toast({
        variant: "success",
        title: "Monthly payouts settled",
        description: `Settled ${payload.settlement?.settledCount ?? 0} entry(ies) totaling ${formatDop(payload.settlement?.totalAmountDop ?? 0)} (${formatUsd(payload.settlement?.totalAmountUsd ?? 0)}) for ${settlingTeacher.displayName}.`,
      });
      setSettlingTeacher(null);
      setSettlementNotes("");
      await loadTeacherCalendarAndPayouts(payoutMonth);
    } catch (err) {
      toast({
        variant: "error",
        title: "Settlement failed",
        description: err instanceof Error ? err.message : "Unable to settle monthly payouts.",
      });
    } finally {
      setSettlementSubmitting(false);
    }
  };

  const migrateLegacyBilling = async () => {
    setMigrating(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/billing", { method: "POST" });
      if (!response.ok) throw new Error("Legacy billing migration failed.");
      const result = (await response.json()) as {
        migrated: number;
        alreadyCanonical: number;
        skipped: number;
        failures: Array<{ organizationId: string; reason: string }>;
      };
      await loadBillingData();
      playSuccess();
      toast({
        variant: result.failures.length ? "info" : "success",
        title: result.failures.length
          ? "Migration completed with exceptions"
          : "Legacy billing migrated",
        description: `${result.migrated} migrated, ${result.alreadyCanonical} already canonical, ${result.skipped} skipped, ${result.failures.length} failed.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Migration Failed",
        description: err instanceof Error ? err.message : "Unable to migrate legacy billing.",
      });
    } finally {
      setMigrating(false);
    }
  };

  const handleSaveSeats = async () => {
    if (!editingAccount) return;
    setSaving(true);
    try {
      playClick();
      const response = await authenticatedFetch("/api/admin/billing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: editingAccount.organizationId,
          allocatedSeats: newSeats,
        }),
      });
      if (!response.ok) throw new Error("Failed to update the canonical seat allowance.");
      const result = (await response.json()) as { account: AdminBillingAccount };
      setAccounts((prev) =>
        prev.map((account) =>
          account.organizationId === result.account.organizationId ? result.account : account,
        ),
      );
      playSuccess();
      toast({
        variant: "success",
        title: "Seat allowance updated",
        description: `${editingAccount.organizationName} now has ${newSeats.toLocaleString()} contracted seats.`,
      });
      setEditingAccount(null);
    } catch (err) {
      toast({
        variant: "error",
        title: "Update Failed",
        description:
          err instanceof Error ? err.message : "Could not update the canonical billing record.",
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !query ||
          account.organizationName.toLowerCase().includes(query) ||
          account.contactEmail.toLowerCase().includes(query);
        const matchesModel = modelFilter === "all" || account.commercialModel === modelFilter;
        return matchesSearch && matchesModel;
      }),
    [accounts, searchQuery, modelFilter],
  );

  const payoutTotals = useMemo(() => {
    return teacherPayouts.reduce(
      (acc, entry) => {
        if (entry.status === "pending_completion") {
          acc.pendingDop += entry.totalAmountDop;
          acc.pendingUsd += entry.amountUsd;
          acc.pendingCount += 1;
        } else if (entry.status === "payable") {
          acc.payableDop += entry.totalAmountDop;
          acc.payableUsd += entry.amountUsd;
          acc.payableCount += 1;
        } else if (entry.status === "paid") {
          acc.paidDop += entry.totalAmountDop;
          acc.paidUsd += entry.amountUsd;
          acc.paidCount += 1;
        }
        return acc;
      },
      {
        pendingDop: 0,
        pendingUsd: 0,
        pendingCount: 0,
        payableDop: 0,
        payableUsd: 0,
        payableCount: 0,
        paidDop: 0,
        paidUsd: 0,
        paidCount: 0,
      },
    );
  }, [teacherPayouts]);

  const teacherPayoutGroups = useMemo<TeacherPayoutGroupSummary[]>(() => {
    const profileMap = new Map<string, string>();
    for (const profile of calendarProfiles) {
      profileMap.set(profile.teacherId, profile.displayName);
    }

    const groups = new Map<string, TeacherPayoutGroupSummary>();
    for (const entry of teacherPayouts) {
      let group = groups.get(entry.teacherId);
      if (!group) {
        group = {
          teacherId: entry.teacherId,
          displayName: profileMap.get(entry.teacherId) ?? entry.teacherId,
          pendingCount: 0,
          pendingDop: 0,
          pendingUsd: 0,
          payableCount: 0,
          payableDop: 0,
          payableUsd: 0,
          paidCount: 0,
          paidDop: 0,
          paidUsd: 0,
          voidedCount: 0,
        };
        groups.set(entry.teacherId, group);
      }

      if (entry.status === "pending_completion") {
        group.pendingCount += 1;
        group.pendingDop += entry.totalAmountDop;
        group.pendingUsd += entry.amountUsd;
      } else if (entry.status === "payable") {
        group.payableCount += 1;
        group.payableDop += entry.totalAmountDop;
        group.payableUsd += entry.amountUsd;
      } else if (entry.status === "paid") {
        group.paidCount += 1;
        group.paidDop += entry.totalAmountDop;
        group.paidUsd += entry.amountUsd;
      } else {
        group.voidedCount += 1;
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (b.payableDop !== a.payableDop) return b.payableDop - a.payableDop;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [calendarProfiles, teacherPayouts]);

  const reminderStageCounts = useMemo(() => {
    return reminders.reduce(
      (acc, item) => {
        if (item.stage === "day_29") acc.day29 += 1;
        else if (item.stage === "expired") acc.expired += 1;
        else acc.day26 += 1;
        return acc;
      },
      { day29: 0, expired: 0, day26: 0 },
    );
  }, [reminders]);

  const totalSeats = accounts.reduce((sum, account) => sum + account.seatAllowance, 0);
  const usedSeats = accounts.reduce((sum, account) => sum + account.usedSeats, 0);
  const migratedCount = accounts.filter((account) => account.migratedFromLegacy).length;
  const synchronizedInvoices = accounts.reduce((sum, account) => sum + account.invoices.length, 0);

  const showGrantsAndRenewals = activeTab === "all" || activeTab === "grants_renewals";
  const showPaddleReconcile = activeTab === "all" || activeTab === "paddle";
  const showTeacherCalendar = activeTab === "all" || activeTab === "teachers";
  const showInstitutional = activeTab === "all" || activeTab === "institutional";

  if (!authReady) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
        <AppLoadingState product="admin" label="Verifying admin access…" />
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      <section className="border-b border-[var(--lx-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-5">
            <Link href="/" className="rounded-xl">
              <ProductMark product="admin" />
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] transition hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]"
              >
                Overview
              </Link>
              <Link
                href="/billing"
                className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white"
              >
                Billing &amp; Licenses
              </Link>
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
              <EcosystemDropdown currentApp="admin" />
            </div>
          </header>
          <div className="mt-10 max-w-3xl pb-6">
            <p className="text-[10px] font-extrabold tracking-[.2em] text-[var(--lx-primary-text)]">
              CORE COMMERCIAL BILLING
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.035em] text-[var(--lx-ink)] sm:text-5xl">
              Canonical Billing &amp; Entitlements
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
              Manage Core-owned commercial records, Paddle Billing v2 reconciliation, DR bank transfer manual grants &amp; WhatsApp renewal ops, and Teacher Calendar Bridge monthly payroll settlement.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
        <div
          role="tablist"
          aria-label="Billing operations sections"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-2 shadow-sm"
        >
          {(
            [
              { id: "all", label: "All Operations" },
              {
                id: "grants_renewals",
                label: "Manual Grants & Renewals",
                count: reminders.length > 0 ? reminders.length : undefined,
              },
              {
                id: "paddle",
                label: "Paddle Reconciliation",
                count:
                  reconcileResult && reconcileResult.issues.length > 0
                    ? reconcileResult.issues.length
                    : undefined,
              },
              {
                id: "teachers",
                label: "Teacher Calendar & Payouts",
                count: calendarProfiles.length > 0 ? calendarProfiles.length : undefined,
              },
              {
                id: "institutional",
                label: "Institutional Billing",
                count: accounts.length > 0 ? accounts.length : undefined,
              },
            ] as Array<{ id: BillingOpsTab; label: string; count?: number }>
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  playClick();
                  setActiveTab(tab.id);
                }}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] ${
                  selected
                    ? "bg-[var(--lx-primary)] text-white shadow-sm"
                    : "bg-transparent text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-[var(--lx-canvas)] text-[var(--lx-ink)]"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {error && showInstitutional ? (
          <Card title="Billing synchronization notice">
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
            <Button
              type="button"
              className="mt-3"
              variant="secondary"
              onClick={() => void loadBillingData()}
            >
              Retry
            </Button>
          </Card>
        ) : null}

        {showPaddleReconcile ? (
          <Card
            title="Paddle Billing v2 Reconciliation"
            subtitle="Compare Core canonical subscriptions, invoices, payments, and entitlements against live Paddle Billing v2 state."
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 max-w-md">
                <Input
                  label="Customer ID Filter (optional)"
                  type="text"
                  placeholder="e.g. ctm_... or canonical customerId (blank = all)"
                  value={reconcileCustomerId}
                  onChange={(e) => setReconcileCustomerId(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="primary"
                isLoading={reconcileLoading}
                onClick={() => void handleRunPaddleReconciliation()}
                className="shrink-0"
              >
                Run Paddle Reconciliation
              </Button>
            </div>

            {reconcileError ? (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200"
              >
                <p className="font-extrabold">Reconciliation could not complete</p>
                <p className="mt-1 leading-5">{reconcileError}</p>
                {reconcileError.includes("PADDLE_API_KEY") ? (
                  <p className="mt-1.5 text-[11px] opacity-90">
                    Configure <code className="font-mono font-bold">PADDLE_API_KEY</code> and{" "}
                    <code className="font-mono font-bold">PADDLE_ENVIRONMENT</code> in your runtime environment to enable live Paddle Billing v2 API reconciliation.
                  </p>
                ) : null}
              </div>
            ) : null}

            {reconcileResult ? (
              <div className="mt-5 space-y-4 border-t border-[var(--lx-border)] pt-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                      Records Checked
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[var(--lx-ink)]">
                      {reconcileResult.checked.toLocaleString("en-US")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                      Drift Issues
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <p className="text-2xl font-extrabold text-[var(--lx-ink)]">
                        {reconcileResult.issues.length.toLocaleString("en-US")}
                      </p>
                      <Badge variant={reconcileResult.issues.length === 0 ? "success" : "warning"}>
                        {reconcileResult.issues.length === 0 ? "In Sync" : "Needs Review"}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                      Reconciled At
                    </p>
                    <p className="mt-1.5 text-sm font-bold text-[var(--lx-ink)]">
                      {formatDateTimeWithClock(reconcileResult.reconciledAt)}
                    </p>
                  </div>
                </div>

                {reconcileResult.issues.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--lx-success)]/25 bg-[var(--lx-success-surface)] p-4 text-xs font-semibold text-[var(--lx-success)]">
                    No drift detected between Core canonical billing records and Paddle Billing v2.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                        <tr>
                          <th className="px-4 py-3">Entity</th>
                          <th className="px-4 py-3">Entity ID</th>
                          <th className="px-4 py-3">Issue Code</th>
                          <th className="px-4 py-3">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                        {reconcileResult.issues.map((item, idx) => (
                          <tr
                            key={`${item.entity}-${item.entityId}-${item.code}-${idx}`}
                            className="transition hover:bg-[var(--lx-canvas)]/60"
                          >
                            <td className="px-4 py-3">
                              <Badge variant="info">{item.entity}</Badge>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[var(--lx-ink)]">
                              {item.entityId}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="warning">{item.code}</Badge>
                            </td>
                            <td className="px-4 py-3 text-xs text-[var(--lx-muted)]">
                              {item.details}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </Card>
        ) : null}

        {showGrantsAndRenewals ? (
          <Card
            title="Day 26 & Day 29 DR Bank Renewal Reminders (WhatsApp)"
            subtitle="High-priority local Dominican bank transfer and RD$300 School Student Upgrade renewals ready for 1-tap WhatsApp outreach."
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void loadRenewalReminders()}
                isLoading={remindersLoading}
              >
                Refresh
              </Button>
            }
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="warning">
                  Day 29 (Final 24h): {reminderStageCounts.day29}
                </Badge>
                <Badge
                  variant="default"
                  className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                >
                  Expired: {reminderStageCounts.expired}
                </Badge>
                <Badge variant="info">
                  Day 26 (4 Days Left): {reminderStageCounts.day26}
                </Badge>
              </div>
              {remindersGeneratedAt ? (
                <p className="text-[11px] font-semibold text-[var(--lx-muted)]">
                  Updated {formatDateTimeWithClock(remindersGeneratedAt)}
                </p>
              ) : null}
            </div>

            {remindersError ? (
              <p role="alert" className="mb-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {remindersError}
              </p>
            ) : null}

            <div className="overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                  <tr>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">User ID</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Reference Code</th>
                    <th className="px-4 py-3">Amount (DOP)</th>
                    <th className="px-4 py-3">Expires At</th>
                    <th className="px-4 py-3 text-right">WhatsApp Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                  {reminders.length > 0 ? (
                    reminders.map((reminder) => {
                      const expiryValue = reminder.expiresAt ?? reminder.expiresAtIso;
                      return (
                        <tr
                          key={reminder.entitlementId}
                          className="transition hover:bg-[var(--lx-canvas)]/60"
                        >
                          <td className="px-4 py-3">
                            {reminder.stage === "day_29" ? (
                              <Badge variant="warning">Day 29 (Final 24h)</Badge>
                            ) : reminder.stage === "expired" ? (
                              <Badge
                                variant="default"
                                className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              >
                                Expired
                              </Badge>
                            ) : (
                              <Badge variant="info">Day 26 (4 Days Left)</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-bold text-[var(--lx-ink)]">
                              {reminder.userId}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {reminder.userEmail ?? reminder.source}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-extrabold text-[var(--lx-ink)]">
                              {reminder.planLabel}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {reminder.source === "school_student_upgrade"
                                ? "School Student Upgrade"
                                : "DR Bank Transfer"}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[var(--lx-ink)]">
                            {reminder.referenceCode}
                          </td>
                          <td className="px-4 py-3 text-xs font-extrabold text-[var(--lx-ink)]">
                            {formatDop(reminder.amountDop)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-semibold text-[var(--lx-ink)]">
                              {formatDateTime(expiryValue)}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {formatDaysRemainingLabel(reminder.stage, reminder.daysRemaining)}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isSafeHttpsUrl(reminder.whatsAppUrl) ? (
                              <a
                                href={reminder.whatsAppUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => playClick()}
                                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                              >
                                Send WhatsApp Reminder
                              </a>
                            ) : (
                              <span className="text-xs text-[var(--lx-muted)]">Unavailable</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs font-semibold text-[var(--lx-muted)]"
                      >
                        {remindersLoading
                          ? "Scanning active DR bank transfers for Day 26 & Day 29 renewals…"
                          : "No Day 26, Day 29, or recently expired bank transfer renewals due right now."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        {showGrantsAndRenewals ? (
          <Card
            title="Manual Entitlement Grants (DR Bank / School Student Upgrade RD$300 / Educator Grant)"
            subtitle="Verify local Dominican bank transfers or educator eligibility and write canonical Core entitlements with immutable audit records."
          >
            <form onSubmit={(e) => void handleActivateManualGrant(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Input
                  label="User UID"
                  type="text"
                  required
                  placeholder="e.g. Firebase UID"
                  value={grantUserId}
                  onChange={(e) => setGrantUserId(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="manual-grant-plan"
                    className="text-xs font-bold text-[var(--lx-ink)]"
                  >
                    Plan
                  </label>
                  <select
                    id="manual-grant-plan"
                    value={grantPlanKey}
                    onChange={(e) => handlePlanChange(e.target.value as CommercialPlanKey)}
                    className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2 text-sm font-medium text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)]"
                  >
                    {MANUAL_GRANT_PLAN_OPTIONS.map((option) => (
                      <option key={option.planKey} value={option.planKey}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="manual-grant-source"
                    className="text-xs font-bold text-[var(--lx-ink)]"
                  >
                    Source
                  </label>
                  <select
                    id="manual-grant-source"
                    value={grantSource}
                    onChange={(e) => setGrantSource(e.target.value as ManualGrantSourceOption)}
                    className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2 text-sm font-medium text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)]"
                  >
                    {(Object.keys(MANUAL_GRANT_SOURCE_LABELS) as ManualGrantSourceOption[]).map(
                      (sourceKey) => (
                        <option key={sourceKey} value={sourceKey}>
                          {MANUAL_GRANT_SOURCE_LABELS[sourceKey]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <Input
                  label="Duration (days)"
                  type="number"
                  min={1}
                  max={3650}
                  required
                  value={grantDurationDays}
                  onChange={(e) => setGrantDurationDays(e.target.value)}
                />

                <Input
                  label="Bank Reference Code"
                  type="text"
                  placeholder="LRX-XXXXXX-STU300"
                  value={grantReferenceCode}
                  onChange={(e) => setGrantReferenceCode(e.target.value)}
                />

                <Input
                  label="Amount Paid"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="300"
                  value={grantAmountPaid}
                  onChange={(e) => setGrantAmountPaid(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="manual-grant-currency"
                    className="text-xs font-bold text-[var(--lx-ink)]"
                  >
                    Currency
                  </label>
                  <select
                    id="manual-grant-currency"
                    value={grantCurrency}
                    onChange={(e) => setGrantCurrency(e.target.value as "DOP" | "USD")}
                    className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2 text-sm font-medium text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)]"
                  >
                    <option value="DOP">DOP (RD$)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Input
                    label="Audit Notes (optional)"
                    type="text"
                    placeholder="e.g. Verified Banreservas receipt via WhatsApp"
                    value={grantNotes}
                    onChange={(e) => setGrantNotes(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={grantSubmitting}
                  className="shrink-0"
                >
                  Activate Entitlement
                </Button>
              </div>
            </form>

            <div className="mt-8 border-t border-[var(--lx-border)] pt-6">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--lx-ink)]">
                    Recent Manual Entitlement Grants
                  </h3>
                  <p className="text-xs text-[var(--lx-muted)]">
                    Canonical Core grants stored in `billing_entitlements` with immutable audit history.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    aria-label="Filter manual grants by User UID"
                    placeholder="Filter by User UID…"
                    value={grantUserIdFilter}
                    onChange={(e) => setGrantUserIdFilter(e.target.value)}
                    className="w-56 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void loadManualGrants(grantUserIdFilter)}
                    isLoading={grantsLoading}
                  >
                    Refresh
                  </Button>
                </div>
              </div>

              {grantsError ? (
                <p role="alert" className="mb-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {grantsError}
                </p>
              ) : null}

              <div className="overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                    <tr>
                      <th className="px-4 py-3">User ID</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Reference Code</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Expires At</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                    {manualGrants.length ? (
                      manualGrants.map((grant) => (
                        <tr
                          key={grant.id ?? `${grant.userId}-${grant.product}-${grant.updatedAt}`}
                          className="transition hover:bg-[var(--lx-canvas)]/60"
                        >
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-bold text-[var(--lx-ink)]">
                              {grant.userId ?? grant.customerId}
                            </p>
                            {grant.notes ? (
                              <p className="mt-0.5 max-w-[220px] truncate text-[11px] text-[var(--lx-muted)]">
                                {grant.notes}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-extrabold">{grant.planKey ?? grant.tier ?? "—"}</p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {grant.product}
                              {typeof grant.amountPaid === "number"
                                ? ` · ${grant.currency === "USD" ? "$" : "RD$"}${grant.amountPaid.toLocaleString("en-US")}`
                                : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--lx-muted)]">
                            {grant.source}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            {grant.referenceCode ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                grant.status === "active"
                                  ? "success"
                                  : grant.status === "revoked"
                                    ? "default"
                                    : "warning"
                              }
                            >
                              {grant.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--lx-muted)]">
                            {formatDateTime(grant.expiresAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {grant.status === "active" && grant.id ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setRevokingGrant(grant);
                                  setRevokeReason("");
                                }}
                              >
                                Revoke
                              </Button>
                            ) : (
                              <span className="text-xs text-[var(--lx-muted)]">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-xs font-semibold text-[var(--lx-muted)]"
                        >
                          {grantsLoading
                            ? "Loading manual grants…"
                            : "No manual entitlement grants recorded yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        ) : null}

        {showTeacherCalendar ? (
          <Card
            title="Teacher Calendar Bridge & Monthly Variable Payout Settlement"
            subtitle="Configure Zero-OAuth Google Calendar availability profiles and settle monthly DOP/USD variable teacher balances alongside school payroll."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="payout-month-picker" className="sr-only">
                  Payout Month
                </label>
                <input
                  id="payout-month-picker"
                  type="month"
                  value={payoutMonth}
                  onChange={(e) => {
                    const nextMonth = e.target.value;
                    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(nextMonth)) {
                      setPayoutMonth(nextMonth);
                    }
                  }}
                  className="min-h-10 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadTeacherCalendarAndPayouts(payoutMonth)}
                  isLoading={calendarLoading}
                >
                  Refresh
                </Button>
              </div>
            }
          >
            <div className="mb-5 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs">
              <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                Google Calendar Service Account
              </p>
              {serviceAccountEmail ? (
                <p className="mt-1 font-mono font-bold text-[var(--lx-ink)]">
                  {serviceAccountEmail}
                </p>
              ) : (
                <p className="mt-1 text-[var(--lx-muted)]">
                  Set <code className="font-mono font-bold">GOOGLE_CALENDAR_SERVICE_ACCOUNT_EMAIL</code> to display the shared calendar bridge identity here.
                </p>
              )}
            </div>

            {calendarError ? (
              <p role="alert" className="mb-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {calendarError}
              </p>
            ) : null}

            {/* Monthly Payout Ledger Totals */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
                <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                  Pending Completion ({payoutMonth})
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--lx-ink)]">
                  {formatDop(payoutTotals.pendingDop)}
                </p>
                <p className="mt-1 text-xs text-[var(--lx-muted)]">
                  {formatUsd(payoutTotals.pendingUsd)} USD · {payoutTotals.pendingCount} session(s)
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--lx-warning)]/30 bg-[var(--lx-warning-surface)] p-5">
                <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-warning)]">
                  Payable — Ready for Payroll ({payoutMonth})
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--lx-ink)]">
                  {formatDop(payoutTotals.payableDop)}
                </p>
                <p className="mt-1 text-xs text-[var(--lx-muted)]">
                  {formatUsd(payoutTotals.payableUsd)} USD · {payoutTotals.payableCount} entry(ies)
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--lx-success)]/30 bg-[var(--lx-success-surface)] p-5">
                <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-success)]">
                  Paid / Settled ({payoutMonth})
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--lx-ink)]">
                  {formatDop(payoutTotals.paidDop)}
                </p>
                <p className="mt-1 text-xs text-[var(--lx-muted)]">
                  {formatUsd(payoutTotals.paidUsd)} USD · {payoutTotals.paidCount} entry(ies)
                </p>
              </div>
            </div>

            {/* Grouped Teacher Monthly Variable Payout Settlement Table */}
            <div className="mt-6">
              <h3 className="text-sm font-extrabold text-[var(--lx-ink)]">
                Monthly Teacher Variable Payout Ledger ({payoutMonth})
              </h3>
              <p className="mt-0.5 text-xs text-[var(--lx-muted)]">
                Grouped by teacher from `teacher_payout_ledger`. Settle payable balances once paid alongside school payroll.
              </p>

              <div className="mt-3 overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                    <tr>
                      <th className="px-4 py-3">Teacher</th>
                      <th className="px-4 py-3">Pending</th>
                      <th className="px-4 py-3">Payable</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3 text-right">Payroll Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                    {teacherPayoutGroups.length > 0 ? (
                      teacherPayoutGroups.map((group) => (
                        <tr
                          key={group.teacherId}
                          className="transition hover:bg-[var(--lx-canvas)]/60"
                        >
                          <td className="px-4 py-3">
                            <p className="text-xs font-extrabold text-[var(--lx-ink)]">
                              {group.displayName}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--lx-muted)]">
                              {group.teacherId}
                              {group.voidedCount > 0 ? ` · ${group.voidedCount} voided` : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-bold text-[var(--lx-ink)]">
                              {formatDop(group.pendingDop)}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {formatUsd(group.pendingUsd)} ({group.pendingCount})
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-extrabold text-[var(--lx-ink)]">
                              {formatDop(group.payableDop)}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {formatUsd(group.payableUsd)} ({group.payableCount})
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-bold text-[var(--lx-success)]">
                              {formatDop(group.paidDop)}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {formatUsd(group.paidUsd)} ({group.paidCount})
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {group.payableCount > 0 ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setSettlingTeacher(group);
                                  setSettlementNotes("");
                                }}
                              >
                                Settle Monthly Payouts
                              </Button>
                            ) : (
                              <Badge variant={group.paidCount > 0 ? "success" : "default"}>
                                {group.paidCount > 0 ? "Settled" : "No Payable Balance"}
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-xs font-semibold text-[var(--lx-muted)]"
                        >
                          {calendarLoading
                            ? `Loading payout ledger for ${payoutMonth}…`
                            : `No variable teacher payout entries recorded for ${payoutMonth}.`}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Synced Teacher Calendar Profiles */}
            <div className="mt-8 border-t border-[var(--lx-border)] pt-6">
              <h3 className="text-sm font-extrabold text-[var(--lx-ink)]">
                Synced Teacher Calendar Profiles
              </h3>
              <p className="mt-0.5 text-xs text-[var(--lx-muted)]">
                Active Google Calendar bridge profiles connecting `Lurexa Availability` sub-calendars and static Meet/Zoom URLs.
              </p>

              <div className="mt-3 overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                <table className="w-full min-w-[960px] text-left text-sm">
                  <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                    <tr>
                      <th className="px-4 py-3">Teacher</th>
                      <th className="px-4 py-3">Lurexa Availability ID</th>
                      <th className="px-4 py-3">Primary Email</th>
                      <th className="px-4 py-3">Meet / Zoom URL</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                    {calendarProfiles.length > 0 ? (
                      calendarProfiles.map((profile) => (
                        <tr
                          key={profile.teacherId}
                          className="transition hover:bg-[var(--lx-canvas)]/60"
                        >
                          <td className="px-4 py-3">
                            <p className="text-xs font-extrabold text-[var(--lx-ink)]">
                              {profile.displayName}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--lx-muted)]">
                              {profile.teacherId} · {profile.timezone}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="max-w-[220px] truncate font-mono text-xs text-[var(--lx-ink)]">
                              {profile.availabilityCalendarId}
                            </p>
                            <p className="text-[11px] text-[var(--lx-muted)]">
                              {profile.minNoticeHours}h notice · {profile.bufferMinutes}m buffer · max{" "}
                              {profile.maxPodSeats} seats
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--lx-muted)]">
                            {profile.primaryCalendarEmail}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {isSafeHttpsUrl(profile.staticMeetingUrl) ? (
                              <a
                                href={profile.staticMeetingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-[var(--lx-primary)] underline decoration-dotted underline-offset-2"
                              >
                                Open Room
                              </a>
                            ) : (
                              <span className="text-[var(--lx-muted)]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={profile.active ? "success" : "default"}>
                              {profile.active ? "Active" : "Paused"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => handleEditProfile(profile)}
                            >
                              Edit
                            </Button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-xs font-semibold text-[var(--lx-muted)]"
                        >
                          {calendarLoading
                            ? "Loading teacher calendar profiles…"
                            : "No teacher calendar profiles synced yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Quick Add / Update Teacher Calendar Profile Form */}
              <form
                onSubmit={(e) => void handleSaveTeacherProfile(e)}
                className="mt-6 space-y-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5"
              >
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-[.12em] text-[var(--lx-ink)]">
                    Add / Update Teacher Calendar Profile
                  </h4>
                  <p className="mt-0.5 text-xs text-[var(--lx-muted)]">
                    Links a teacher UID to their shared Google Calendar availability sub-calendar and permanent meeting room.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <Input
                    label="Teacher UID"
                    type="text"
                    required
                    placeholder="e.g. teacher-uid-123"
                    value={profileTeacherId}
                    onChange={(e) => setProfileTeacherId(e.target.value)}
                  />
                  <Input
                    label="Display Name"
                    type="text"
                    required
                    placeholder="e.g. Prof. Ana Martinez"
                    value={profileDisplayName}
                    onChange={(e) => setProfileDisplayName(e.target.value)}
                  />
                  <Input
                    label="Primary Calendar Email"
                    type="email"
                    required
                    placeholder="ana@school.edu.do"
                    value={profilePrimaryCalendarEmail}
                    onChange={(e) => setProfilePrimaryCalendarEmail(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    label="Lurexa Availability Calendar ID"
                    type="text"
                    required
                    placeholder="c_...@group.calendar.google.com"
                    value={profileAvailabilityCalendarId}
                    onChange={(e) => setProfileAvailabilityCalendarId(e.target.value)}
                  />
                  <Input
                    label="Static Meet / Zoom URL (https://)"
                    type="url"
                    required
                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                    value={profileStaticMeetingUrl}
                    onChange={(e) => setProfileStaticMeetingUrl(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                  <Input
                    label="Timezone"
                    type="text"
                    required
                    value={profileTimezone}
                    onChange={(e) => setProfileTimezone(e.target.value)}
                  />
                  <Input
                    label="Min Notice (hrs)"
                    type="number"
                    min={0}
                    max={168}
                    required
                    value={profileMinNoticeHours}
                    onChange={(e) => setProfileMinNoticeHours(e.target.value)}
                  />
                  <Input
                    label="Buffer (min)"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={profileBufferMinutes}
                    onChange={(e) => setProfileBufferMinutes(e.target.value)}
                  />
                  <Input
                    label="Max Pod Seats"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={profileMaxPodSeats}
                    onChange={(e) => setProfileMaxPodSeats(e.target.value)}
                  />
                  <div className="flex flex-col justify-end gap-1.5">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 text-xs font-bold text-[var(--lx-ink)]">
                      <input
                        type="checkbox"
                        checked={profileActive}
                        onChange={(e) => setProfileActive(e.target.checked)}
                        className="h-4 w-4 rounded accent-[var(--lx-primary)]"
                      />
                      <span>Profile Active</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" isLoading={profileSubmitting}>
                    Save Teacher Profile
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        ) : null}

        {showInstitutional ? (
          <>
            <Card
              title="Legacy migration"
              subtitle="Move legacy organization billing fields into the Core-owned canonical billing record before provider commerce is enabled."
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[var(--lx-ink)]">
                    {migratedCount} of {accounts.length} accounts expose a canonical migration record.
                  </p>
                  <p className="mt-1 text-xs text-[var(--lx-muted)]">
                    The migration preserves the legacy source marker and does not invent provider invoices, prices, or payment methods.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void migrateLegacyBilling()}
                  isLoading={migrating}
                >
                  Migrate Legacy Billing
                </Button>
              </div>
            </Card>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {[
                [
                  "Contracted Seats",
                  totalSeats.toLocaleString(),
                  `${usedSeats.toLocaleString()} currently used`,
                ],
                [
                  "Organizations",
                  accounts.length.toLocaleString(),
                  `${accounts.filter((a) => a.status === "active").length} active`,
                ],
                [
                  "Business Contracts",
                  accounts.filter((a) => a.commercialModel === "business").length.toLocaleString(),
                  "Quote-based commercial model",
                ],
                [
                  "Synced Invoices",
                  synchronizedInvoices.toLocaleString(),
                  "Provider invoices only; no fabricated records",
                ],
              ].map(([label, value, detail]) => (
                <div
                  key={label}
                  className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm"
                >
                  <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">
                    {label}
                  </p>
                  <b className="mt-2 block text-3xl tracking-tight text-[var(--lx-ink)]">
                    {value}
                  </b>
                  <p className="mt-1 text-xs text-[var(--lx-muted)]">{detail}</p>
                </div>
              ))}
            </div>

            <Card
              title="Organization billing accounts"
              subtitle="Products, capabilities, quotas, invoices and payments are shown from the canonical commercial model."
            >
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Input
                  type="text"
                  aria-label="Search organization or billing email"
                  placeholder="Search organization or billing email…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full max-w-sm rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-1"
                />
                <div className="flex gap-1.5">
                  {["all", "campus", "business"].map((model) => (
                    <Button
                      key={model}
                      type="button"
                      onClick={() => setModelFilter(model)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-extrabold capitalize ${
                        modelFilter === model
                          ? "bg-[var(--lx-primary)] text-white"
                          : "bg-[var(--lx-canvas)] text-[var(--lx-muted)]"
                      }`}
                    >
                      {model}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[10px] font-black uppercase tracking-[.13em] text-[var(--lx-muted)]">
                    <tr>
                      <th className="px-4 py-3">Organization</th>
                      <th className="px-4 py-3">Commercial model</th>
                      <th className="px-4 py-3">Products</th>
                      <th className="px-4 py-3">Seats</th>
                      <th className="px-4 py-3">Billing state</th>
                      <th className="px-4 py-3">Invoices</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--lx-border)] bg-[var(--lx-surface)]">
                    {filteredAccounts.length ? (
                      filteredAccounts.map((account) => {
                        const percentUsed = account.seatAllowance
                          ? Math.round((account.usedSeats / account.seatAllowance) * 100)
                          : 0;
                        return (
                          <tr
                            key={account.organizationId}
                            className="transition hover:bg-[var(--lx-canvas)]/60"
                          >
                            <td className="px-4 py-4">
                              <p className="font-extrabold">{account.organizationName}</p>
                              <p className="text-xs text-[var(--lx-muted)]">
                                {account.contactEmail || "No billing contact synchronized"}
                              </p>
                              {account.migratedFromLegacy ? (
                                <span className="mt-1 inline-block text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                                  legacy migrated
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold capitalize">{account.commercialModel}</p>
                              {account.institutionalProfile ? (
                                <p className="text-xs text-[var(--lx-muted)]">
                                  {PROFILE_LABELS[account.institutionalProfile] ??
                                    account.institutionalProfile}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex max-w-[280px] flex-wrap gap-1">
                                {account.productAccess.map((product) => (
                                  <span
                                    key={product}
                                    className="rounded-full bg-indigo-500/10 px-2 py-1 text-[10px] font-black"
                                  >
                                    {product}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <span className="font-bold">
                                {account.usedSeats.toLocaleString()} /{" "}
                                {account.seatAllowance.toLocaleString()}
                              </span>
                              <span className="ml-1 text-xs text-[var(--lx-muted)]">
                                ({percentUsed}%)
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              <Badge variant={account.status === "active" ? "success" : "warning"}>
                                {account.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-4 text-xs text-[var(--lx-muted)]">
                              {account.invoices.length} synchronized
                            </td>
                            <td className="px-4 py-4 text-right">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setEditingAccount(account);
                                  setNewSeats(account.seatAllowance);
                                }}
                              >
                                Manage seats
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-sm font-semibold text-[var(--lx-muted)]"
                        >
                          {loading ? "Loading accounts…" : "No matching billing accounts found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : null}
      </div>

      {editingAccount ? (
        <Modal
          isOpen={true}
          onClose={() => setEditingAccount(null)}
          title={`Manage seats: ${editingAccount.organizationName}`}
        >
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                Commercial authority
              </p>
              <p className="mt-1 text-sm font-bold">
                {editingAccount.commercialModel} ·{" "}
                {editingAccount.institutionalProfile
                  ? (PROFILE_LABELS[editingAccount.institutionalProfile] ??
                    editingAccount.institutionalProfile)
                  : "Business contract"}
              </p>
              <p className="mt-1 text-xs text-[var(--lx-muted)]">
                Seat allowance is a canonical contract field. It is not a price calculation.
              </p>
            </div>
            <Input
              label="Contracted learner / seat allowance"
              type="number"
              min={editingAccount.usedSeats}
              value={String(newSeats)}
              onChange={(e) =>
                setNewSeats(Math.max(editingAccount.usedSeats, parseInt(e.target.value, 10) || 0))
              }
            />
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="secondary" onClick={() => setEditingAccount(null)} disabled={saving}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleSaveSeats()}
                isLoading={saving}
              >
                Save canonical allowance
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {revokingGrant ? (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!revokeSubmitting) {
              setRevokingGrant(null);
              setRevokeReason("");
            }
          }}
          title="Revoke Manual Entitlement"
        >
          <div className="space-y-4 pt-2">
            <div className="space-y-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs">
              <p className="font-bold text-[var(--lx-ink)]">
                User UID:{" "}
                <span className="font-mono">{revokingGrant.userId ?? revokingGrant.customerId}</span>
              </p>
              <p className="text-[var(--lx-muted)]">
                Plan: <strong>{revokingGrant.planKey ?? revokingGrant.tier}</strong> (
                {revokingGrant.product})
                {revokingGrant.referenceCode ? ` · Ref: ${revokingGrant.referenceCode}` : ""}
              </p>
              <p className="text-[var(--lx-muted)]">
                Revoking downgrades the user&apos;s compatibility tier projection to Basic and records an immutable audit event.
              </p>
            </div>
            <Input
              label="Audit reason for revocation"
              type="text"
              required
              placeholder="e.g. Duplicate transfer, refund issued, or expired cohort"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRevokingGrant(null);
                  setRevokeReason("");
                }}
                disabled={revokeSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => void handleConfirmRevoke()}
                isLoading={revokeSubmitting}
              >
                Confirm Revoke
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {settlingTeacher ? (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!settlementSubmitting) {
              setSettlingTeacher(null);
              setSettlementNotes("");
            }
          }}
          title={`Settle Monthly Payouts (${payoutMonth})`}
        >
          <div className="space-y-4 pt-2">
            <div className="space-y-1 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs">
              <p className="font-bold text-[var(--lx-ink)]">
                Teacher: {settlingTeacher.displayName}{" "}
                <span className="font-mono text-[var(--lx-muted)]">
                  ({settlingTeacher.teacherId})
                </span>
              </p>
              <p className="text-[var(--lx-muted)]">
                Payable balance:{" "}
                <strong className="text-[var(--lx-ink)]">
                  {formatDop(settlingTeacher.payableDop)}
                </strong>{" "}
                ({formatUsd(settlingTeacher.payableUsd)} USD) across{" "}
                <strong>{settlingTeacher.payableCount}</strong> payable ledger entry(ies).
              </p>
              <p className="text-[var(--lx-muted)]">
                All `payable` entries for {payoutMonth} will atomically transition to `paid` with your verified superadmin audit stamp.
              </p>
            </div>
            <Input
              label="Payroll Transfer Reference / Notes (optional)"
              type="text"
              placeholder="e.g. Included in October school payroll transfer #4821"
              value={settlementNotes}
              onChange={(e) => setSettlementNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSettlingTeacher(null);
                  setSettlementNotes("");
                }}
                disabled={settlementSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => void handleConfirmMonthlySettlement()}
                isLoading={settlementSubmitting}
              >
                Confirm Settlement
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </main>
  );
}
