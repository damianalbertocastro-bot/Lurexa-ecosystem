"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { Button } from "@lurexa/ui/button";
import { Badge } from "@lurexa/ui/Badge";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { getEcosystemUrl } from "@lurexa/config/domains";

const ecosystemUrl = getEcosystemUrl("root");

type EditableRole = "student" | "teacher" | "educator" | "author" | "reviewer" | "assessor" | "admin";
type EditableOrgRole = "" | "owner" | "admin" | "teacher" | "student";

interface EcosystemUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: string;
  organizationId?: string | null;
  teachReviewer?: boolean;
  teachAssessor?: boolean;
  educatorQualificationReviewer?: boolean;
  cefrLevel?: string;
  profileType: string;
  createdAt?: string;
}

export default function AdminUsersPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useState<EcosystemUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<EcosystemUser | null>(null);
  const [editingUser, setEditingUser] = useState<EcosystemUser | null>(null);
  const [editRole, setEditRole] = useState<EditableRole>("student");
  const [editOrgId, setEditOrgId] = useState("");
  const [editOrgRole, setEditOrgRole] = useState<EditableOrgRole>("");
  const [editTeachReviewer, setEditTeachReviewer] = useState(false);
  const [editTeachAssessor, setEditTeachAssessor] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = AuthService.getCurrentUser();
      if (!user) {
        router.replace("/login?continue=/users");
        return;
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = (await res.json()) as { users?: EcosystemUser[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to load users.");
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading users.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const unsub = AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login?continue=/users");
        return;
      }
      setAuthReady(true);
      void loadUsers();
    });
    return unsub;
  }, [loadUsers, router]);

  function openEditModal(targetUser: EcosystemUser) {
    const allowed: EditableRole[] = ["student", "teacher", "educator", "author", "reviewer", "assessor", "admin"];
    const nextRole = allowed.includes(targetUser.role as EditableRole)
      ? (targetUser.role as EditableRole)
      : "student";
    setEditingUser(targetUser);
    setEditRole(nextRole);
    setEditOrgId(targetUser.organizationId ?? "");
    setEditOrgRole("");
    setEditTeachReviewer(Boolean(targetUser.teachReviewer));
    setEditTeachAssessor(Boolean(targetUser.teachAssessor));
    setError(null);
  }

  async function handleSaveUserAccess() {
    if (!editingUser) return;
    setSavingEdit(true);
    setStatusMessage(null);
    setError(null);
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return;
      const token = await user.getIdToken();
      const payload: Record<string, unknown> = {
        uid: editingUser.uid,
        organizationId: editOrgId.trim() || null,
        teachReviewer: editTeachReviewer,
        teachAssessor: editTeachAssessor,
      };
      if (editingUser.role !== "super_admin") {
        payload.role = editRole;
      }
      if (editOrgId.trim() && editOrgRole) {
        payload.orgRole = editOrgRole;
      }

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update user access.");
      }

      setStatusMessage(
        `Updated access claims for ${editingUser.email || editingUser.uid}. The user should sign out/in or refresh their session token to pick up claim updates.`,
      );
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error updating user access.");
    } finally {
      setSavingEdit(false);
    }
  }

  const handleDeleteUser = async (targetUser: EcosystemUser) => {
    setDeletingId(targetUser.uid);
    setStatusMessage(null);
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ type: "user", id: targetUser.uid }),
      });
      if (res.ok) {
        setStatusMessage(`User ${targetUser.email || targetUser.uid} deleted successfully.`);
        setConfirmDeleteUser(null);
        await loadUsers();
      } else {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Failed to delete user.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error deleting user.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleResetPlacement = async (targetUser: EcosystemUser) => {
    setDeletingId(targetUser.uid);
    setStatusMessage(null);
    setError(null);
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ type: "placement", id: targetUser.uid }),
      });
      if (res.ok) {
        setStatusMessage(`Diagnostic placement reset for ${targetUser.email || targetUser.uid}. User can now retake test.`);
        await loadUsers();
      } else {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Failed to reset placement.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error resetting placement.");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = users.filter((u) => {
    const matchesSearch =
      !search.trim() ||
      (u.email && u.email.toLowerCase().includes(search.toLowerCase())) ||
      (u.displayName && u.displayName.toLowerCase().includes(search.toLowerCase())) ||
      (u.organizationId && u.organizationId.toLowerCase().includes(search.toLowerCase())) ||
      u.uid.toLowerCase().includes(search.toLowerCase());
    const matchesRole =
      roleFilter === "all"
      || u.role === roleFilter
      || u.profileType === roleFilter
      || (roleFilter === "teach_reviewer" && u.teachReviewer === true)
      || (roleFilter === "teach_assessor" && u.teachAssessor === true);
    return matchesSearch && matchesRole;
  });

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
              <Link href="/users" className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white">
                Users &amp; Profiles
              </Link>
              <Link href="/educators" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Educators
              </Link>
              <Link href="/tools" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Ecosystem Tools
              </Link>
              <Link href="/data-management" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-destructive-text)] hover:bg-[var(--lx-destructive-surface)]">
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
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--lx-primary-text)]">
              Superadmin Central Directory
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              Ecosystem User Profiles
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--lx-muted)]">
              Inspect roles, organization memberships, and delegated Teach reviewer or assessor claims across Learn, Coach, Teach, Insight, and Studio.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 space-y-6">
        {statusMessage && (
          <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-bold text-emerald-900 shadow-sm animate-fade-slide-up dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-bold text-rose-900 shadow-sm dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Search by name, email, org, or UID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-10 w-72 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-medium text-[var(--lx-ink)] outline-none focus:border-[var(--lx-primary)]"
            />
            <select
              aria-label="Filter users by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="min-h-10 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-bold text-[var(--lx-ink)] outline-none"
            >
              <option value="all">All Roles</option>
              <option value="super_admin">Superadmin</option>
              <option value="admin">Admin</option>
              <option value="teacher">Teacher</option>
              <option value="educator">Educator</option>
              <option value="author">Author</option>
              <option value="reviewer">Reviewer</option>
              <option value="assessor">Assessor</option>
              <option value="teach_reviewer">Teach Reviewer Claim</option>
              <option value="teach_assessor">Teach Assessor Claim</option>
              <option value="student">Student / Learner</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--lx-muted)]">
              Total Users: <strong>{filtered.length}</strong>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void loadUsers()}
              className="text-xs font-bold text-[var(--lx-primary)]"
            >
              Refresh
            </Button>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-hidden rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-xs">
          {loading ? (
            <div className="p-12 text-center text-xs font-bold text-[var(--lx-muted)]">
              Loading ecosystem user directory…
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-xs text-[var(--lx-muted)]">
              No matching user profiles found.
            </div>
          ) : (
            <div className="divide-y divide-[var(--lx-border)]">
              {filtered.map((u) => (
                <article
                  key={u.uid}
                  className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 hover:bg-[var(--lx-canvas)] transition"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-sm font-bold text-[var(--lx-ink)]">
                        {u.displayName || u.email?.split("@")[0] || "Unnamed User"}
                      </b>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                          u.role === "super_admin"
                            ? "bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-700/60"
                            : u.role === "teacher" || u.role === "educator" || u.profileType === "educator"
                            ? "bg-teal-100 text-teal-900 border border-teal-300 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-700/60"
                            : "bg-[var(--lx-canvas)] text-[var(--lx-ink)] border border-[var(--lx-border)]"
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.organizationId && (
                        <span className="rounded-full bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2 py-0.5 text-[10px] font-bold text-[var(--lx-ink)]">
                          Org: {u.organizationId}
                        </span>
                      )}
                      {u.teachReviewer && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60">
                          Teach Reviewer
                        </span>
                      )}
                      {u.teachAssessor && (
                        <span className="rounded-full bg-amber-50 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/60">
                          Teach Assessor
                        </span>
                      )}
                      {u.cefrLevel && (
                        <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-700/60">
                          CEFR: {u.cefrLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--lx-muted)]">
                      {u.email || "No email"} · UID: <code className="font-mono text-[11px]">{u.uid}</code>
                      {u.createdAt ? ` · Joined: ${new Date(u.createdAt).toLocaleDateString()}` : ""}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditModal(u)}
                      className="rounded-xl text-xs font-bold"
                    >
                      Edit Access
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleResetPlacement(u)}
                      disabled={deletingId === u.uid}
                      className="rounded-xl text-xs font-bold text-[var(--lx-primary)] hover:bg-[var(--lx-primary)]/10"
                    >
                      Reset Placement
                    </Button>

                    {u.role !== "super_admin" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setConfirmDeleteUser(u)}
                        disabled={deletingId === u.uid}
                        className="rounded-xl bg-[var(--lx-destructive-surface)] border border-rose-500/30 text-xs font-bold text-[var(--lx-destructive-text)] hover:bg-rose-500/20"
                      >
                        Delete User
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Access Editor Modal */}
        {editingUser && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-3xl bg-[var(--lx-surface)] p-6 shadow-2xl border border-[var(--lx-border)] space-y-4">
              <div>
                <h3 className="text-lg font-black text-[var(--lx-ink)]">
                  Edit Access: {editingUser.displayName || editingUser.email}
                </h3>
                <p className="mt-1 text-xs text-[var(--lx-muted)]">
                  Platform <code>super_admin</code> elevation remains CLI-only. Delegated Teach reviewer and assessor claims allow trusted teachers to inspect Teach queues without full admin rights.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="editRole" className="mb-1 block text-xs font-bold text-[var(--lx-ink)]">
                    Platform Role
                  </label>
                  <select
                    id="editRole"
                    value={editRole}
                    disabled={editingUser.role === "super_admin"}
                    onChange={(e) => setEditRole(e.target.value as EditableRole)}
                    className="min-h-10 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-bold text-[var(--lx-ink)] disabled:opacity-60"
                  >
                    {editingUser.role === "super_admin" ? (
                      <option value="super_admin">super_admin (locked)</option>
                    ) : (
                      <>
                        <option value="student">student</option>
                        <option value="teacher">teacher</option>
                        <option value="educator">educator</option>
                        <option value="author">author</option>
                        <option value="reviewer">reviewer</option>
                        <option value="assessor">assessor</option>
                        <option value="admin">admin</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="editOrgId" className="mb-1 block text-xs font-bold text-[var(--lx-ink)]">
                      Organization ID
                    </label>
                    <input
                      id="editOrgId"
                      type="text"
                      value={editOrgId}
                      onChange={(e) => setEditOrgId(e.target.value)}
                      placeholder="org_lurexa_alpha"
                      className="min-h-10 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs text-[var(--lx-ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="editOrgRole" className="mb-1 block text-xs font-bold text-[var(--lx-ink)]">
                      Org Membership Role (optional)
                    </label>
                    <select
                      id="editOrgRole"
                      value={editOrgRole}
                      onChange={(e) => setEditOrgRole(e.target.value as EditableOrgRole)}
                      className="min-h-10 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-xs font-bold text-[var(--lx-ink)]"
                    >
                      <option value="">Leave unchanged</option>
                      <option value="owner">owner</option>
                      <option value="admin">admin</option>
                      <option value="teacher">teacher</option>
                      <option value="student">student</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 space-y-2.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                    Delegated Teach Review Claims
                  </p>
                  <label className="flex items-center gap-2.5 text-xs font-bold text-[var(--lx-ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editTeachReviewer}
                      onChange={(e) => setEditTeachReviewer(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--lx-primary)]"
                    />
                    <span>Teach Evidence Reviewer (<code>teachReviewer</code>) — access <code>/review</code></span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs font-bold text-[var(--lx-ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editTeachAssessor}
                      onChange={(e) => setEditTeachAssessor(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--lx-primary)]"
                    />
                    <span>Teach CEFR Assessor (<code>teachAssessor</code>) — access <code>/assessment/review</code></span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingUser(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  isLoading={savingEdit}
                  onClick={() => void handleSaveUserAccess()}
                >
                  Save Access Claims
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {confirmDeleteUser && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-[var(--lx-surface)] p-6 shadow-2xl border border-[var(--lx-border)] space-y-4">
              <h3 className="text-lg font-black text-rose-600">
                Confirm Deletion: {confirmDeleteUser.displayName || confirmDeleteUser.email}
              </h3>
              <p className="text-xs text-[var(--lx-muted)] leading-relaxed">
                As Superadmin, this action will completely delete this user from Firebase Auth, Core profiles, progress records, and evidence submissions across the entire ecosystem. This action is irreversible.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteUser(null)}
                  className="text-xs font-bold text-[var(--lx-muted)]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleDeleteUser(confirmDeleteUser)}
                  className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-black text-white hover:bg-rose-500"
                >
                  Yes, Permanently Delete
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
