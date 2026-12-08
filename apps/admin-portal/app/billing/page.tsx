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
import { useToast } from "@lurexa/ui/Toast";
import { useSoundEffects } from "@lurexa/ui/useSoundEffects";
import { AuthService } from "@lurexa/backend";
import type {
  AdminBillingAccount,
  CommercialEntitlementSnapshot,
  CommercialPlanKey,
} from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";

const PROFILE_LABELS: Record<string, string> = {
  free_community: "Community",
  standard_institutional: "Campus Standard",
  campus_pro: "Campus Pro",
  enterprise_legacy_migration: "Legacy Enterprise (migration)",
};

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

export default function AdminBillingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { playClick, playSuccess } = useSoundEffects();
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

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      void loadBillingData();
      void loadManualGrants();
    });
  }, [loadBillingData, loadManualGrants, router]);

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
      await loadManualGrants(grantUserIdFilter);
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
      await loadManualGrants(grantUserIdFilter);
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
        title: result.failures.length ? "Migration completed with exceptions" : "Legacy billing migrated",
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
      setAccounts((prev) => prev.map((account) =>
        account.organizationId === result.account.organizationId ? result.account : account,
      ));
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
        description: err instanceof Error ? err.message : "Could not update the canonical billing record.",
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredAccounts = useMemo(() => accounts.filter((account) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = !query ||
      account.organizationName.toLowerCase().includes(query) ||
      account.contactEmail.toLowerCase().includes(query);
    const matchesModel = modelFilter === "all" || account.commercialModel === modelFilter;
    return matchesSearch && matchesModel;
  }), [accounts, searchQuery, modelFilter]);

  const totalSeats = accounts.reduce((sum, account) => sum + account.seatAllowance, 0);
  const usedSeats = accounts.reduce((sum, account) => sum + account.usedSeats, 0);
  const migratedCount = accounts.filter((account) => account.migratedFromLegacy).length;
  const synchronizedInvoices = accounts.reduce((sum, account) => sum + account.invoices.length, 0);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      <section className="border-b border-white/10 bg-gradient-to-br from-[var(--color-brand-navy)] via-[var(--color-brand-navy-light)] to-[var(--lx-secondary)] text-white">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-5">
            <Link href="/" className="rounded-xl"><ProductMark product="admin" inverse /></Link>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-indigo-100 transition hover:bg-white/10 hover:text-white">Overview</Link>
              <Link href="/billing" className="rounded-xl bg-white/20 px-3 py-1.5 text-xs font-black text-white">Billing &amp; Licenses</Link>
              <ThemeToggle />
              <EcosystemDropdown currentApp="admin" inverse />
            </div>
          </header>
          <div className="mt-10 max-w-3xl pb-6">
            <p className="text-[10px] font-extrabold tracking-[.2em] text-[var(--lx-accent)]">CORE COMMERCIAL BILLING</p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-.05em] sm:text-5xl">Canonical Billing &amp; Entitlements</h1>
            <p className="mt-3 text-sm leading-6 text-indigo-100">
              This view reads Core-owned commercial records and activates audited manual grants for DR bank transfers, school student upgrades, and educator benefits.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
        {error ? (
          <Card title="Billing synchronization notice">
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
            <Button type="button" className="mt-3" variant="secondary" onClick={() => void loadBillingData()}>Retry</Button>
          </Card>
        ) : null}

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

        <Card title="Legacy migration" subtitle="Move legacy organization billing fields into the Core-owned canonical billing record before provider commerce is enabled.">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--lx-ink)]">{migratedCount} of {accounts.length} accounts expose a canonical migration record.</p>
              <p className="mt-1 text-xs text-[var(--lx-muted)]">The migration preserves the legacy source marker and does not invent provider invoices, prices, or payment methods.</p>
            </div>
            <Button type="button" variant="primary" onClick={() => void migrateLegacyBilling()} isLoading={migrating}>
              Migrate Legacy Billing
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[
            ["Contracted Seats", totalSeats.toLocaleString(), `${usedSeats.toLocaleString()} currently used`],
            ["Organizations", accounts.length.toLocaleString(), `${accounts.filter((a) => a.status === "active").length} active`],
            ["Business Contracts", accounts.filter((a) => a.commercialModel === "business").length.toLocaleString(), "Quote-based commercial model"],
            ["Synced Invoices", synchronizedInvoices.toLocaleString(), "Provider invoices only; no fabricated records"],
          ].map(([label, value, detail]) => (
            <div key={label} className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-[.15em] text-[var(--lx-muted)]">{label}</p>
              <b className="mt-2 block text-3xl tracking-tight text-[var(--lx-ink)]">{value}</b>
              <p className="mt-1 text-xs text-[var(--lx-muted)]">{detail}</p>
            </div>
          ))}
        </div>

        <Card title="Organization billing accounts" subtitle="Products, capabilities, quotas, invoices and payments are shown from the canonical commercial model.">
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
                <Button key={model} type="button" onClick={() => setModelFilter(model)} className={`rounded-xl px-3 py-1.5 text-xs font-extrabold capitalize ${modelFilter === model ? "bg-[var(--lx-primary)] text-white" : "bg-[var(--lx-canvas)] text-[var(--lx-muted)]"}`}>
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
                {filteredAccounts.length ? filteredAccounts.map((account) => {
                  const percentUsed = account.seatAllowance ? Math.round((account.usedSeats / account.seatAllowance) * 100) : 0;
                  return (
                    <tr key={account.organizationId} className="transition hover:bg-[var(--lx-canvas)]/60">
                      <td className="px-4 py-4">
                        <p className="font-extrabold">{account.organizationName}</p>
                        <p className="text-xs text-[var(--lx-muted)]">{account.contactEmail || "No billing contact synchronized"}</p>
                        {account.migratedFromLegacy ? <span className="mt-1 inline-block text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">legacy migrated</span> : null}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold capitalize">{account.commercialModel}</p>
                        {account.institutionalProfile ? <p className="text-xs text-[var(--lx-muted)]">{PROFILE_LABELS[account.institutionalProfile] ?? account.institutionalProfile}</p> : null}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex max-w-[280px] flex-wrap gap-1">
                          {account.productAccess.map((product) => <span key={product} className="rounded-full bg-indigo-500/10 px-2 py-1 text-[10px] font-black">{product}</span>)}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-bold">{account.usedSeats.toLocaleString()} / {account.seatAllowance.toLocaleString()}</span>
                        <span className="ml-1 text-xs text-[var(--lx-muted)]">({percentUsed}%)</span>
                      </td>
                      <td className="px-4 py-4"><Badge variant={account.status === "active" ? "success" : "warning"}>{account.status}</Badge></td>
                      <td className="px-4 py-4 text-xs text-[var(--lx-muted)]">{account.invoices.length} synchronized</td>
                      <td className="px-4 py-4 text-right">
                        <Button variant="secondary" size="sm" onClick={() => { setEditingAccount(account); setNewSeats(account.seatAllowance); }}>
                          Manage seats
                        </Button>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-sm font-semibold text-[var(--lx-muted)]">{loading ? "Loading accounts…" : "No matching billing accounts found."}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {editingAccount ? (
        <Modal isOpen={true} onClose={() => setEditingAccount(null)} title={`Manage seats: ${editingAccount.organizationName}`}>
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">Commercial authority</p>
              <p className="mt-1 text-sm font-bold">{editingAccount.commercialModel} · {editingAccount.institutionalProfile ? (PROFILE_LABELS[editingAccount.institutionalProfile] ?? editingAccount.institutionalProfile) : "Business contract"}</p>
              <p className="mt-1 text-xs text-[var(--lx-muted)]">Seat allowance is a canonical contract field. It is not a price calculation.</p>
            </div>
            <Input
              label="Contracted learner / seat allowance"
              type="number"
              min={editingAccount.usedSeats}
              value={String(newSeats)}
              onChange={(e) => setNewSeats(Math.max(editingAccount.usedSeats, parseInt(e.target.value, 10) || 0))}
            />
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="secondary" onClick={() => setEditingAccount(null)} disabled={saving}>Cancel</Button>
              <Button variant="primary" onClick={() => void handleSaveSeats()} isLoading={saving}>Save canonical allowance</Button>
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
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs space-y-1">
              <p className="font-bold text-[var(--lx-ink)]">
                User UID: <span className="font-mono">{revokingGrant.userId ?? revokingGrant.customerId}</span>
              </p>
              <p className="text-[var(--lx-muted)]">
                Plan: <strong>{revokingGrant.planKey ?? revokingGrant.tier}</strong> ({revokingGrant.product})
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
    </main>
  );
}
