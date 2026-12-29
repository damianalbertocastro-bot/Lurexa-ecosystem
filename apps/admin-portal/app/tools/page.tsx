"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthService } from "@lurexa/backend";
import { ProductMark, type LurexaProduct } from "@lurexa/ui/ProductMark";
import { Button } from "@lurexa/ui/button";
import { Badge } from "@lurexa/ui/Badge";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { getEcosystemUrl } from "@lurexa/config/domains";

const ecosystemUrl = getEcosystemUrl("root");
const learnUrl = getEcosystemUrl("learn");
const coachUrl = getEcosystemUrl("coach");
const teachUrl = getEcosystemUrl("teach");
const insightUrl = getEcosystemUrl("insight");
const studioUrl = getEcosystemUrl("studio");
const adminUrl = getEcosystemUrl("admin");

const PRODUCTS: Array<{
  id: LurexaProduct;
  name: string;
  url: string;
  desc: string;
  roleCapability: string;
  quickLinks?: Array<{ label: string; href: string }>;
}> = [
  {
    id: "learn",
    name: "Lurexa Learn",
    url: learnUrl,
    desc: "Primary learner platform: A1–C2 interactive lessons, roleplay simulator, diagnostic placement test, and teacher delivery.",
    roleCapability: "Access all courses, preview lessons, test placement diagnostics, and oversee classes.",
    quickLinks: [
      { label: "Teacher Workspace", href: `${learnUrl}/teacher/dashboard` },
      { label: "Billing", href: `${learnUrl}/billing` },
    ],
  },
  {
    id: "coach",
    name: "Lurexa Coach",
    url: coachUrl,
    desc: "AI spoken English & pronunciation coach: Live acoustic speech analyzer, phonetics workouts, Dominican L1 transfer remediation.",
    roleCapability: "Access speaking acoustic studio, test voice probes, and inspect phonemic diagnostic profiles.",
  },
  {
    id: "teach",
    name: "Lurexa Teach",
    url: teachUrl,
    desc: "Educator professional development: Teacher diagnostic placement, CEFR growth courses, T1–T5 credentials, and educator approvals.",
    roleCapability: "Review educator approval requests, inspect teacher growth trajectories, and award credentials.",
    quickLinks: [
      { label: "Evidence Review Queue", href: `${teachUrl}/review` },
      { label: "Assessment Review Queue", href: `${teachUrl}/assessment/review` },
      { label: "Educator Approvals", href: `${teachUrl}/admin/approvals` },
    ],
  },
  {
    id: "insight",
    name: "Lurexa Insight",
    url: insightUrl,
    desc: "Institutional learning intelligence: Campus cohort analytics, proficiency progression tracking, and privacy-preserved metrics.",
    roleCapability: "View platform-wide institutional analytics, macro CEFR distribution, and campus engagement metrics.",
  },
  {
    id: "studio",
    name: "Lurexa Studio",
    url: studioUrl,
    desc: "Curriculum authoring & instructional design: Knowledge Object builder, lesson schema generator, publication pipelines.",
    roleCapability: "Create and publish official ecosystem curriculum, modify modules, and review drafted knowledge objects.",
  },
  {
    id: "admin",
    name: "Lurexa Admin",
    url: adminUrl,
    desc: "Ecosystem master operations: User directory, master data pruning, tenant license billing, and platform audit logs.",
    roleCapability: "Full root authority: user management, data reset, file deletion, and platform governance.",
    quickLinks: [
      { label: "Educators Directory", href: "/educators" },
      { label: "Educator Review", href: "/educators/review" },
    ],
  },
];

export default function AdminToolsPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      if (!user) {
        router.replace("/login?continue=/tools");
        return;
      }
      setAuthReady(true);
    });
  }, [router]);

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
              <Link href="/educators" className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--lx-muted)] hover:bg-[var(--lx-surface)] hover:text-[var(--lx-ink)]">
                Educators
              </Link>
              <Link href="/tools" className="rounded-xl bg-[var(--lx-primary)] px-3 py-1.5 text-xs font-black text-white">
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
              Platform Master Launchpad
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
              Ecosystem Tools &amp; Products
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--lx-muted)]">
              As Superadmin, your authenticated session carries sovereign root authority across all products and Teach review queues in the Lurexa ecosystem.
            </p>
          </div>
        </div>
      </section>

      {/* Grid of Products */}
      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((prod) => (
            <article
              key={prod.id}
              className="flex flex-col justify-between rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm transition hover:border-[var(--lx-primary)]/50 hover:shadow-md"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <ProductMark product={prod.id} />
                  <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                    Superadmin SSO
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-black text-[var(--lx-ink)]">{prod.name}</h2>
                  <p className="mt-1 text-xs text-[var(--lx-muted)] leading-relaxed">{prod.desc}</p>
                </div>

                <div className="rounded-2xl bg-[var(--lx-canvas)] p-3 border border-[var(--lx-border)]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-primary)]">
                    Superadmin Authority:
                  </p>
                  <p className="mt-1 text-xs text-[var(--lx-ink)]">{prod.roleCapability}</p>
                </div>

                {prod.quickLinks?.length ? (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                      Direct Review &amp; Ops Queues
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {prod.quickLinks.map((ql) =>
                        ql.href.startsWith("/") ? (
                          <Link
                            key={ql.href}
                            href={ql.href}
                            className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2.5 py-1 text-[11px] font-bold text-[var(--lx-primary)] transition hover:border-[var(--lx-primary)]"
                          >
                            {ql.label}
                          </Link>
                        ) : (
                          <a
                            key={ql.href}
                            href={ql.href}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2.5 py-1 text-[11px] font-bold text-[var(--lx-primary)] transition hover:border-[var(--lx-primary)]"
                          >
                            {ql.label} ↗
                          </a>
                        ),
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="pt-6">
                <a
                  href={prod.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-indigo-500 hover:to-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                >
                  Open {prod.name} ↗
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
