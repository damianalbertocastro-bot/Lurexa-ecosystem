"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { Modal } from "@lurexa/ui/Modal";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

type Member = { userId: string; displayName: string; email: string; role: string; status: string; joinedAt: string };
type Invitation = { id: string; email: string; role: "student" | "teacher"; expiresAt: string; usedAt: string | null };
type Cohort = {
  id: string; name: string; description: string; status: "active" | "archived";
  createdAt: string; members: Array<{ userId: string; joinedAt: string }>;
};
type Snapshot = {
  organization: { id: string; name: string; slug: string; status: string };
  actorRole: "owner" | "admin";
  invitations: Invitation[];
  cohorts: Cohort[];
};
type AuditEvent = { id: string; eventType: string; actorId: string; targetId: string; occurredAt: string; source: string; metadata: Record<string, unknown> };
type AuditPage = { events: AuditEvent[]; hasMore: boolean; nextCursor: string | null };
type ApiResponse<T> = { data?: T; error?: string };
type RosterPreview = { rows: Array<{ rowNumber: number; email: string; role: string; status: string; message: string }>; canCommit: boolean; readyCount: number };

function errorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
    return payload.error;
  }
  return fallback;
}

function MemberDirectory(props: {
  organizationId: string;
  actorRole: "owner" | "admin";
  saving: boolean;
  mutate: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
  onTransfer: (member: Member) => void;
  refreshKey: number;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<string | null>>([]);
  const [pageStartCursor, setPageStartCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async (nextCursor: string | null, resetHistory = false) => {
    try {
      const query = new URLSearchParams({ organizationId: props.organizationId, resource: "members", limit: "25" });
      if (nextCursor) query.set("cursor", nextCursor);
      if (roleFilter) query.set("role", roleFilter);
      if (statusFilter) query.set("status", statusFilter);
      if (appliedSearch) query.set("search", appliedSearch);
      const response = await authenticatedFetch("/api/core/institutional?" + query.toString(), { cache: "no-store" });
      setLoadError(null);
      const payload = await response.json() as ApiResponse<{ members: Member[]; hasMore: boolean; nextCursor: string | null }>;
      if (!response.ok || !payload.data) throw new Error(errorMessage(payload, "Unable to load institution members."));
      setMembers(payload.data.members);
      setRoleDrafts(Object.fromEntries(payload.data.members.map((member) => [member.userId, member.role])));
      setCursor(payload.data.nextCursor);
      setHasMore(payload.data.hasMore);
      if (resetHistory) { setHistory([]); setPageStartCursor(null); }
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Unable to load institution members.");
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, props.organizationId, roleFilter, statusFilter]);

  useEffect(() => { void Promise.resolve().then(() => load(null, true)); }, [load, props.refreshKey]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setAppliedSearch(search.trim());
    setHistory([]);
    setPageStartCursor(null);
  }

  return (
    <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
      <h2 className="text-lg font-black">People and membership roles</h2>
      <p className="mt-1 text-sm text-[var(--lx-muted)]">Core owns membership records and authorizes every role change. Only the current owner can grant administrator access or transfer ownership.</p>
      <form onSubmit={applyFilters} className="mt-5 grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_180px_auto]">
        <label className="text-xs font-bold">Search member ID<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Enter an ID prefix" className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Role<select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm"><option value="">All roles</option><option value="owner">Owner</option><option value="admin">Admin</option><option value="teacher">Teacher</option><option value="student">Student</option></select></label>
        <label className="text-xs font-bold">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="inactive">Inactive</option><option value="removed">Removed</option><option value="disabled">Disabled</option><option value="deleted">Deleted</option><option value="revoked">Revoked</option></select></label>
        <button type="submit" disabled={loading} className="self-end rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Apply filters</button>
      </form>
      {loadError ? <p role="alert" className="mt-3 text-sm text-rose-700">{loadError}</p> : null}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead><tr className="border-b border-[var(--lx-border)] text-xs uppercase text-[var(--lx-muted)]"><th className="py-3">Member</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Action</th></tr></thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.userId} className="border-b border-[var(--lx-border)]/70">
                <td className="py-3"><p className="font-semibold">{member.displayName || "Name not provided"}</p><code className="text-xs text-[var(--lx-muted)]">{member.userId}</code></td>
                <td className="text-xs">{member.email || "Email unavailable"}</td>
                <td><select aria-label={"Role for " + member.userId} value={roleDrafts[member.userId] ?? member.role} disabled={member.role === "owner" || props.saving} onChange={(event) => setRoleDrafts((current) => ({ ...current, [member.userId]: event.target.value }))} className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-2"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin" disabled={props.actorRole !== "owner"}>Admin (owner only)</option></select></td>
                <td className="capitalize">{member.status}</td>
                <td>{member.joinedAt ? new Date(member.joinedAt).toLocaleDateString() : "—"}</td>
                <td><div className="flex flex-wrap gap-2">
                  <button type="button" disabled={props.saving || member.role === "owner" || roleDrafts[member.userId] === member.role} onClick={() => void props.mutate("change_member_role", { userId: member.userId, role: roleDrafts[member.userId] })} className="rounded-lg bg-[var(--lx-primary)] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Save role</button>
                  {props.actorRole === "owner" && member.role === "admin" ? <button type="button" disabled={props.saving} onClick={() => props.onTransfer(member)} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Transfer ownership</button> : null}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loading ? <p role="status" className="mt-3 text-xs text-[var(--lx-muted)]">Loading members…</p> : null}
      {!loading && members.length === 0 ? <p className="mt-4 text-sm text-[var(--lx-muted)]">No members match these filters.</p> : null}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--lx-muted)]">Showing up to 25 members per page. Search matches member ID prefixes.</p>
        <div className="flex gap-2">
          <button type="button" disabled={loading || history.length === 0} onClick={() => { const previous = history[history.length - 1] ?? null; setHistory((items) => items.slice(0, -1)); setPageStartCursor(previous); setLoading(true); void load(previous); }} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button>
          <button type="button" disabled={loading || !hasMore || !cursor} onClick={() => { setHistory((items) => [...items, pageStartCursor]); setPageStartCursor(cursor); setLoading(true); void load(cursor); }} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}

export default function InstitutionalManagementPage() {
  const params = useParams<{ organizationId: string }>();
  const organizationId = params.organizationId;
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"student" | "teacher">("student");
  const [rosterText, setRosterText] = useState("");
  const [rosterRows, setRosterRows] = useState<Array<{ email: string; role: string }>>([]);
  const [rosterPreview, setRosterPreview] = useState<RosterPreview | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [cohortName, setCohortName] = useState("");
  const [cohortDescription, setCohortDescription] = useState("");
  const [learnerDrafts, setLearnerDrafts] = useState<Record<string, string>>({});
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [auditCursor, setAuditCursor] = useState<string | null>(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [pendingOwnerTransfer, setPendingOwnerTransfer] = useState<Member | null>(null);
  const [memberRefreshKey, setMemberRefreshKey] = useState(0);

  const loadAuditEvents = useCallback(async (cursor?: string, append = false) => {
    if (!organizationId) return;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const query = new URLSearchParams({ organizationId, limit: "25" });
      if (cursor) query.set("cursor", cursor);
      const response = await authenticatedFetch(`/api/core/institutional/audit?${query.toString()}`, { cache: "no-store" });
      const payload = await response.json() as ApiResponse<AuditPage>;
      if (!response.ok || !payload.data) throw new Error(errorMessage(payload, "Unable to load the audit timeline."));
      setAuditEvents((current) => append ? [...current, ...payload.data!.events] : payload.data!.events);
      setAuditCursor(payload.data.nextCursor);
      setAuditHasMore(payload.data.hasMore);
    } catch (caught) {
      setAuditError(caught instanceof Error ? caught.message : "Unable to load the audit timeline.");
    } finally {
      setAuditLoading(false);
    }
  }, [organizationId]);

  const loadSnapshot = useCallback(async () => {
    if (!organizationId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch(
        `/api/core/institutional?organizationId=${encodeURIComponent(organizationId)}`,
        { cache: "no-store" },
      );
      const payload = await response.json() as ApiResponse<Snapshot>;
      if (!response.ok || !payload.data) throw new Error(errorMessage(payload, "Unable to load institution management."));
      setSnapshot(payload.data);
      await loadAuditEvents();
    } catch (caught) {
      setSnapshot(null);
      setError(caught instanceof Error ? caught.message : "Unable to load institution management.");
    } finally {
      setLoading(false);
    }
  }, [loadAuditEvents, organizationId]);

  useEffect(() => AuthService.onUserChanged((user) => {
    if (!user) {
      router.replace("/login");
      return;
    }
    void loadSnapshot();
  }), [loadSnapshot, router]);

  async function mutate(action: string, fields: Record<string, unknown>): Promise<boolean> {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await authenticatedFetch("/api/core/institutional", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, organizationId, ...fields }),
      });
      const payload = await response.json() as ApiResponse<unknown>;
      if (!response.ok) throw new Error(errorMessage(payload, "The institutional operation failed."));
      setNotice("Changes saved through Lurexa Core.");
      await loadSnapshot();
      setMemberRefreshKey((value) => value + 1);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The institutional operation failed.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function parseRosterInput(): Array<{ email: string; role: string }> {
    const lines = rosterText.split(/\\r?\\n/).map((line) => line.trim()).filter(Boolean);
    const contentLines = lines[0]?.toLowerCase().replace(/\\s/g, "") === "email,role" ? lines.slice(1) : lines;
    return contentLines.map((line) => {
      const [email = "", role = "student"] = line.split(",").map((value) => value.trim());
      return { email, role: role || "student" };
    });
  }

  async function previewRosterImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRosterLoading(true);
    setRosterError(null);
    setRosterPreview(null);
    try {
      const rows = parseRosterInput();
      if (rows.length === 0 || rows.length > 100) throw new Error("Paste between 1 and 100 roster rows.");
      setRosterRows(rows);
      const response = await authenticatedFetch("/api/core/institutional", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview_organization_roster_import", organizationId, rows }),
      });
      const payload = await response.json() as ApiResponse<RosterPreview>;
      if (!response.ok || !payload.data) throw new Error(errorMessage(payload, "Unable to preview this roster."));
      setRosterPreview(payload.data);
    } catch (caught) {
      setRosterError(caught instanceof Error ? caught.message : "Unable to preview this roster.");
    } finally {
      setRosterLoading(false);
    }
  }

  async function commitRosterImport() {
    if (!rosterPreview?.canCommit || rosterRows.length === 0) return;
    setRosterLoading(true);
    setRosterError(null);
    try {
      const success = await mutate("commit_organization_roster_import", { rows: rosterRows });
      if (success) { setRosterText(""); setRosterRows([]); setRosterPreview(null); }
      else setRosterError("The roster was not committed. Review the operation error and generate a fresh preview.");
    } finally {
      setRosterLoading(false);
    }
  }
  async function submitInvitation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutate("create_invitation", { email: inviteEmail, role: inviteRole });
    setInviteEmail("");
  }

  async function submitCohort(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutate("create_organization_cohort", { name: cohortName, description: cohortDescription });
    setCohortName("");
    setCohortDescription("");
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-[var(--lx-canvas)] p-6 text-sm font-semibold text-[var(--lx-muted)]">Loading Core-authorized institution data…</main>;
  }

  if (!snapshot) {
    return (
      <main className="mx-auto min-h-screen max-w-3xl bg-[var(--lx-canvas)] px-5 py-12 text-[var(--lx-ink)]">
        <Link href="/institutions" className="text-sm font-bold text-[var(--lx-primary)] hover:underline">← Institution workspaces</Link>
        <section className="mt-8 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
          <h1 className="text-xl font-black">Institution access unavailable</h1>
          <p role="alert" className="mt-3 text-sm text-[var(--lx-warning)]">{error ?? "You do not have permission to manage this institution."}</p>
          <button type="button" onClick={() => void loadSnapshot()} className="mt-5 rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-sm font-bold text-white">Try again</button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-8 text-[var(--lx-ink)] sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/institutions" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">← Institution workspaces</Link>
            <p className="mt-5 text-[10px] font-black uppercase tracking-[.18em] text-[var(--lx-secondary)]">Lurexa Admin · Institution administration</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight">{snapshot.organization.name}</h1>
            <p className="mt-2 text-sm text-[var(--lx-muted)]">Organization ID: <code>{snapshot.organization.id}</code> · Your role: <strong>{snapshot.actorRole}</strong></p>
          </div>
          <span className="rounded-full border border-[var(--lx-border)] px-3 py-1.5 text-xs font-bold capitalize">{snapshot.organization.status}</span>
        </header>

        {error ? <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">{error}</div> : null}
        {notice ? <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div> : null}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5"><p className="text-xs font-bold uppercase text-[var(--lx-muted)]">Member directory</p><p className="mt-2 text-sm font-bold">Cursor-paginated</p></div>
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5"><p className="text-xs font-bold uppercase text-[var(--lx-muted)]">Invitations</p><p className="mt-2 text-3xl font-black">{snapshot.invitations.filter((item) => !item.usedAt).length}</p></div>
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5"><p className="text-xs font-bold uppercase text-[var(--lx-muted)]">Organization cohorts</p><p className="mt-2 text-3xl font-black">{snapshot.cohorts.filter((item) => item.status === "active").length}</p></div>
        </section>

        <MemberDirectory organizationId={organizationId} actorRole={snapshot.actorRole} saving={saving} mutate={mutate} onTransfer={setPendingOwnerTransfer} refreshKey={memberRefreshKey} />

        {snapshot.actorRole === "owner" || snapshot.actorRole === "admin" ? (
          <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <h2 className="text-lg font-black">Bulk roster import</h2>
            <p className="mt-1 text-sm text-[var(--lx-muted)]">Paste one email per line, or use email,role. Role defaults to student. Maximum 100 rows. Preview checks duplicates, existing members and pending invitations before any write occurs.</p>
            <form onSubmit={previewRosterImport} className="mt-4 space-y-3">
              <label className="block text-xs font-bold">Roster data<textarea value={rosterText} onChange={(event) => { setRosterText(event.target.value); setRosterPreview(null); }} rows={7} placeholder={"email,role\nlearner@example.com,student\nteacher@example.com,teacher"} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 font-mono text-xs" /></label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={rosterLoading || saving} className="rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{rosterLoading ? "Checking roster…" : "Validate and preview"}</button>
                {rosterPreview ? <button type="button" disabled={rosterLoading || saving || !rosterPreview.canCommit} onClick={() => void commitRosterImport()} className="rounded-xl border border-[var(--lx-primary)] px-4 py-2.5 text-sm font-bold text-[var(--lx-primary)] disabled:opacity-40">Commit {rosterPreview.readyCount} invitations</button> : null}
              </div>
            </form>
            {rosterError ? <p role="alert" className="mt-3 text-sm text-rose-700">{rosterError}</p> : null}
            {rosterPreview ? (
              <div className="mt-5">
                <p role="status" className="text-sm font-bold">{rosterPreview.canCommit ? "All rows passed validation. Review and confirm the import." : "Import blocked. Resolve every flagged row and preview again."} {rosterPreview.readyCount} of {rosterPreview.rows.length} ready.</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead><tr className="border-b border-[var(--lx-border)] text-[var(--lx-muted)]"><th className="py-2">Row</th><th>Email</th><th>Role</th><th>Result</th><th>Details</th></tr></thead>
                    <tbody>{rosterPreview.rows.map((row) => (
                      <tr key={row.rowNumber} className="border-b border-[var(--lx-border)]/70">
                        <td className="py-2">{row.rowNumber}</td><td>{row.email || "—"}</td><td className="capitalize">{row.role}</td>
                        <td className={row.status === "ready" ? "font-bold text-emerald-700" : "font-bold text-rose-700"}>{row.status.replaceAll("_", " ")}</td><td>{row.message}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <h2 className="text-lg font-black">Invite a member</h2>
            <p className="mt-1 text-sm text-[var(--lx-muted)]">Invitations expire after seven days and can only be redeemed by the matching verified email address.</p>
            <form onSubmit={submitInvitation} className="mt-5 space-y-3">
              <label className="block text-xs font-bold">Email address<input required type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-bold">Role<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as "student" | "teacher")} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm"><option value="student">Student</option><option value="teacher">Teacher</option></select></label>
              <button disabled={saving} className="rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Create invitation</button>
            </form>
            <div className="mt-6 space-y-3">
              {snapshot.invitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--lx-border)] p-3">
                  <div><p className="text-sm font-bold">{invitation.email}</p><p className="text-xs text-[var(--lx-muted)]">{invitation.role} · expires {new Date(invitation.expiresAt).toLocaleDateString()} · {invitation.usedAt ? "Redeemed" : "Pending"}</p></div>
                  {!invitation.usedAt ? <button type="button" disabled={saving} onClick={() => void mutate("revoke_invitation", { invitationId: invitation.id })} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Revoke</button> : null}
                </div>
              ))}
              {snapshot.invitations.length === 0 ? <p className="text-sm text-[var(--lx-muted)]">No invitations yet.</p> : null}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
            <h2 className="text-lg font-black">Organization cohorts</h2>
            <p className="mt-1 text-sm text-[var(--lx-muted)]">These are institution-level groups owned by Core/Admin, not Learn instructional classes.</p>
            <form onSubmit={submitCohort} className="mt-5 space-y-3">
              <label className="block text-xs font-bold">Cohort name<input required value={cohortName} onChange={(event) => setCohortName(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-bold">Description (optional)<textarea value={cohortDescription} onChange={(event) => setCohortDescription(event.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2.5 text-sm" /></label>
              <button disabled={saving} className="rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Create cohort</button>
            </form>
            <div className="mt-6 space-y-4">
              {snapshot.cohorts.map((cohort) => (
                <div key={cohort.id} className="rounded-xl border border-[var(--lx-border)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="font-bold">{cohort.name}</h3><p className="text-xs text-[var(--lx-muted)]">{cohort.description || "No description"} · {cohort.members.length} members · {cohort.status}</p></div>
                    <button type="button" disabled={saving} onClick={() => void mutate("update_organization_cohort", { cohortId: cohort.id, status: cohort.status === "active" ? "archived" : "active" })} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">{cohort.status === "active" ? "Archive" : "Reactivate"}</button>
                  </div>
                  {cohort.status === "active" ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <input aria-label={`Learner ID for ${cohort.name}`} value={learnerDrafts[cohort.id] ?? ""} onChange={(event) => setLearnerDrafts((current) => ({ ...current, [cohort.id]: event.target.value }))} placeholder="Student member ID" className="min-w-0 flex-1 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs" />
                      <button type="button" disabled={saving || !learnerDrafts[cohort.id]?.trim()} onClick={() => void mutate("add_learner_to_organization_cohort", { cohortId: cohort.id, userId: learnerDrafts[cohort.id].trim() })} className="rounded-lg bg-[var(--lx-primary)] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Add learner</button>
                    </div>
                  ) : null}
                  {cohort.members.map((member) => <div key={member.userId} className="mt-2 flex items-center justify-between gap-2 text-xs"><code>{member.userId}</code><button type="button" disabled={saving} onClick={() => void mutate("remove_learner_from_organization_cohort", { cohortId: cohort.id, userId: member.userId })} className="font-bold text-rose-700 disabled:opacity-40">Remove</button></div>)}
                </div>
              ))}
              {snapshot.cohorts.length === 0 ? <p className="text-sm text-[var(--lx-muted)]">No organization cohorts created yet.</p> : null}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">Institutional audit timeline</h2>
              <p className="mt-1 text-sm text-[var(--lx-muted)]">Core records administrative events for this institution. Access is limited to owners and administrators.</p>
            </div>
            <button type="button" disabled={auditLoading} onClick={() => void loadAuditEvents()} className="rounded-lg border border-[var(--lx-border)] px-3 py-2 text-xs font-bold disabled:opacity-40">Refresh</button>
          </div>
          {auditError ? <p role="alert" className="mt-4 text-sm text-rose-700">{auditError}</p> : null}
          <ol className="mt-5 space-y-3">
            {auditEvents.map((event) => (
              <li key={event.id} className="rounded-xl border border-[var(--lx-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-bold">{event.eventType.replaceAll(".", " ")}</p>
                  <time className="text-xs text-[var(--lx-muted)]" dateTime={event.occurredAt}>{event.occurredAt ? new Date(event.occurredAt).toLocaleString() : "Time unavailable"}</time>
                </div>
                <p className="mt-2 text-xs text-[var(--lx-muted)]">Actor: <code>{event.actorId || "Unknown"}</code> · Target: <code>{event.targetId || "—"}</code> · Source: {event.source || "—"}</p>
                {Object.keys(event.metadata).length ? <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--lx-canvas)] p-2 text-[11px]">{JSON.stringify(event.metadata, null, 2)}</pre> : null}
              </li>
            ))}
          </ol>
          {!auditEvents.length && !auditLoading && !auditError ? <p className="mt-4 text-sm text-[var(--lx-muted)]">No institutional audit events have been recorded yet.</p> : null}
          {auditHasMore ? <button type="button" disabled={auditLoading || !auditCursor} onClick={() => void loadAuditEvents(auditCursor ?? undefined, true)} className="mt-4 rounded-lg bg-[var(--lx-primary)] px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{auditLoading ? "Loading…" : "Load older events"}</button> : null}
        </section>
        <Modal isOpen={Boolean(pendingOwnerTransfer)} onClose={() => setPendingOwnerTransfer(null)} title="Transfer institution ownership?">
          {pendingOwnerTransfer ? (
            <>
              <p className="text-sm text-[var(--lx-muted)]">
                Transfer ownership of {snapshot.organization.name} to this administrator ({pendingOwnerTransfer.userId})? You will become an administrator and retain institution access. This action is recorded in the Core audit timeline.
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setPendingOwnerTransfer(null)} className="rounded-xl border border-[var(--lx-border)] px-4 py-2 text-sm font-bold">Cancel</button>
                <button type="button" disabled={saving} onClick={() => {
                  const targetUserId = pendingOwnerTransfer.userId;
                  setPendingOwnerTransfer(null);
                  void mutate("transfer_organization_ownership", { userId: targetUserId });
                }} className="rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Confirm transfer</button>
              </div>
            </>
          ) : null}
        </Modal>
      </div>
    </main>
  );
}
