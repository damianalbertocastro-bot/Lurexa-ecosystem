"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { Button } from "@lurexa/ui/button";
import { Badge } from "@lurexa/ui/Badge";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { getEcosystemUrl } from "@lurexa/config/domains";

const ecosystemUrl = getEcosystemUrl("root");

type TargetType = "placement" | "progress" | "evidence" | "course" | "user";

export default function MasterDataManagementPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [targetType, setTargetType] = useState<TargetType>("placement");
  const [targetId, setTargetId] = useState("");
  const [confirmPending, setConfirmPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login?continue=/data-management");
        return;
      }
      setAuthReady(true);
    });
  }, [router]);

  const handleRequestDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId.trim()) return;
    setError(null);
    setStatusMessage(null);
    setConfirmPending(true);
  };

  const handleExecuteDelete = async () => {
    if (!targetId.trim()) return;

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const user = AuthService.getCurrentUser();
      if (!user) throw new Error("Authentication required.");
      const token = await user.getIdToken();

      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ type: targetType, id: targetId.trim() }),
      });

      const data = (await res.json()) as { error?: string; success?: boolean };
      if (!res.ok) throw new Error(data.error || "Failed to execute deletion.");

      setStatusMessage(`✓ Successfully deleted/reset ${targetType} for ID "${targetId}".`);
      setTargetId("");
      setConfirmPending(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error executing deletion.");
      setConfirmPending(false);
    } finally {
      setLoading(false);
    }
  };

  if (!authReady) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
        <AppLoadingState product="admin" label="Verifying admin access…" />
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)]">
      {/* Top Header */}
      <section className="border-b border-[var(--lx-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-5">
            <a href={ecosystemUrl} rel="noreferrer" className="rounded-xl">
              <ProductMark product="admin" />
            </a>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">Superadmin</Badge>
              <Link href="/dashboard" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Overview
              </Link>
              <Link href="/users" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Users &amp; Profiles
              </Link>
              <Link href="/tools" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Ecosystem Tools
              </Link>
              <Link href="/data-management" className="rounded-xl border border-[var(--lx-destructive)]/40 bg-[var(--lx-destructive-surface)] px-3 py-1.5 text-xs font-black text-[var(--lx-destructive-text)]">
                Master Deletion
              </Link>
              <Link href="/profile" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Profile
              </Link>
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface-elevated)]" />
              <EcosystemDropdown currentApp="admin" />
              <Button
                type="button"
                variant="unstyled"
                onClick={async () => {
                  await AuthService.logout();
                  router.replace("/login");
                }}
                className="inline-flex min-h-10 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3.5 py-2 text-xs font-extrabold text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
              >
                Sign out
              </Button>
            </div>
          </header>

          <div className="mt-8">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-destructive-text)]">
              Platform Master Operations
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              Master Data &amp; File Deletion
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--lx-muted)]">
              Permanently delete or reset any test modification, learner attempt, diagnostic baseline, evidence submission, or created file across the entire ecosystem.
            </p>
          </div>
        </div>
      </section>

      {/* Main Panel */}
      <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8 space-y-6">
        {statusMessage && (
          <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-bold text-emerald-900 shadow-sm dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-bold text-rose-900 shadow-sm dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="rounded-3xl border border-rose-200 bg-[var(--lx-surface)] p-6 sm:p-8 shadow-sm space-y-6 dark:border-rose-900/60">
          <div className="border-b border-[var(--lx-border)] pb-4">
            <h2 className="text-lg font-black text-[var(--lx-ink)]">
              Targeted Entity Deletion &amp; Reset
            </h2>
            <p className="text-xs text-[var(--lx-muted)] mt-1">
              Select the category of record or file you wish to delete or reset.
            </p>
          </div>

          <form onSubmit={handleRequestDelete} className="space-y-5">
            <div>
              <p className="block text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-2">
                Entity Category
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {([
                  { id: "placement", label: "Placement Test", desc: "Reset diagnostic" },
                  { id: "progress", label: "Lesson Progress", desc: "Wipe scores" },
                  { id: "evidence", label: "Evidence Submissions", desc: "Delete artifacts" },
                  { id: "course", label: "Drafted Course", desc: "Remove course" },
                  { id: "user", label: "Full User Account", desc: "Purge account" },
                ] as Array<{ id: TargetType; label: string; desc: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={targetType === item.id}
                    onClick={() => {
                      setTargetType(item.id);
                      setConfirmPending(false);
                    }}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)] ${
                      targetType === item.id
                        ? "border-rose-600 bg-rose-50 text-rose-950 font-bold ring-2 ring-rose-500/20 dark:bg-rose-950/40 dark:text-rose-100"
                        : "border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] hover:border-[var(--lx-muted)]"
                    }`}
                  >
                    <span className="text-xs font-bold">{item.label}</span>
                    <span className="text-[10px] text-[var(--lx-muted)]">{item.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="target-record-id" className="block text-xs font-bold uppercase tracking-wider text-[var(--lx-muted)] mb-1.5">
                Target Record / User ID
              </label>
              <input
                id="target-record-id"
                type="text"
                required
                placeholder={
                  targetType === "user" || targetType === "placement"
                    ? "Enter User UID (e.g. from Users directory)"
                    : "Enter Record or Document ID"
                }
                value={targetId}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setConfirmPending(false);
                }}
                className="w-full min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3.5 text-xs font-mono font-medium text-[var(--lx-ink)] outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
              <p className="mt-1 text-[11px] text-[var(--lx-muted)]">
                {targetType === "placement"
                  ? "Resetting placement removes the test history for that user, allowing them to re-take the diagnostic test on Learn."
                  : targetType === "user"
                  ? "Permanently deletes the user from Firebase Authentication, Core profiles, and progress."
                  : "Permanently deletes the specified entity from Core Firestore."}
              </p>
            </div>

            {confirmPending ? (
              <div role="alertdialog" aria-labelledby="confirm-purge-heading" className="rounded-2xl border border-rose-400 bg-rose-50 p-4 space-y-3 dark:border-rose-700 dark:bg-rose-950/40">
                <p id="confirm-purge-heading" className="text-xs font-black text-rose-900 dark:text-rose-100">
                  Confirm permanent action: delete/reset {targetType.toUpperCase()} for ID “{targetId.trim()}”? This cannot be undone.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="unstyled"
                    disabled={loading}
                    onClick={() => void handleExecuteDelete()}
                    className="inline-flex min-h-10 items-center rounded-xl bg-rose-600 px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-rose-500 transition disabled:opacity-50"
                  >
                    {loading ? "Executing Deletion…" : "Confirm Permanent Deletion"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={loading}
                    onClick={() => setConfirmPending(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="submit"
                variant="unstyled"
                disabled={loading || !targetId.trim()}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-rose-600 py-3 text-xs font-black text-white hover:bg-rose-500 shadow-md transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {`Review & Delete / Reset ${targetType.toUpperCase()} →`}
              </Button>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}
