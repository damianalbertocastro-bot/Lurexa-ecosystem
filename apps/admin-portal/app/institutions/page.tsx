"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService, OrganizationService } from "@lurexa/backend";
import type { OrganizationMember } from "@lurexa/types";

export default function InstitutionWorkspacesPage() {
  const router = useRouter();
  const [memberships, setMemberships] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => AuthService.onUserChanged((user) => {
    if (!user) {
      router.replace("/login");
      return;
    }
    setLoading(true);
    void OrganizationService.getMembershipsForUser(user.uid)
      .then((items) => setMemberships(items.filter((item) => item.role === "owner" || item.role === "admin")))
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to load your institution memberships."))
      .finally(() => setLoading(false));
  }), [router]);

  return (
    <main className="min-h-screen bg-[var(--lx-canvas)] px-5 py-10 text-[var(--lx-ink)] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/dashboard" className="text-sm font-bold text-[var(--lx-primary)] hover:underline">← Platform operations</Link>
        <p className="mt-8 text-[10px] font-black uppercase tracking-[.18em] text-[var(--lx-secondary)]">Lurexa Admin</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Institution workspaces</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">Manage the institutions where your account has an owner or administrator membership. Core verifies your role again before showing or changing institutional records.</p>
        {loading ? <p role="status" className="mt-8 text-sm text-[var(--lx-muted)]">Loading your institution memberships…</p> : null}
        {error ? <p role="alert" className="mt-8 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">{error}</p> : null}
        {!loading && !error && memberships.length === 0 ? <div className="mt-8 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-sm text-[var(--lx-muted)]">No institution memberships are associated with this account.</div> : null}
        <div className="mt-8 grid gap-4">
          {memberships.map((membership) => (
            <Link key={membership.orgId} href={`/institutions/${encodeURIComponent(membership.orgId)}`} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 transition hover:border-[var(--lx-primary)]">
              <div><p className="font-mono text-xs text-[var(--lx-muted)]">{membership.orgId}</p><p className="mt-1 text-sm font-bold">Institution workspace</p></div>
              <div className="flex items-center gap-3"><span className="rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-bold capitalize">{membership.role}</span><span className="text-sm font-black text-[var(--lx-primary)]">Manage →</span></div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
