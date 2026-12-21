import Link from "next/link";
import { resolveLurexaPublicUrls } from "@lurexa/config";
import { V2_FX_DOP_PER_USD } from "@lurexa/types";
import { TeacherWorkspaceBanner } from "../components/TeacherWorkspaceBanner";

export default function TeacherBillingPage() {
  const productUrls = resolveLurexaPublicUrls();

  return (
    <>
      <TeacherWorkspaceBanner
        title="Institutional Billing & Educator Payouts"
        subtitle="School contracts are governed through Lurexa Admin & Paddle Billing v2 — manage your live session variable payouts in Live Schedule."
        breadcrumbs={[
          { label: "Learn Teacher Workspace", href: "/teacher/dashboard" },
          { label: "Billing & Payouts" },
        ]}
      />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Online Variable Payouts Card */}
        <section className="rounded-[30px] border-2 border-[var(--lx-primary)]/30 bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-[var(--lx-info-surface)] px-3 py-1 text-xs font-black uppercase tracking-[.14em] text-[var(--lx-primary)]">
                Online Live Coaching Payouts · Commercial v2.0
              </span>
              <h1 className="text-2xl font-black tracking-tight text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)] sm:text-3xl">
                Track your variable educator payouts in Live Schedule
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-[var(--lx-muted)]">
                Every completed Guided Pod, 1:1 coaching session, and B2C asynchronous review is recorded automatically in Core&apos;s{" "}
                <code className="rounded bg-[var(--lx-canvas)] px-1.5 py-0.5 font-mono text-xs text-[var(--lx-ink)]">
                  teacher_payout_ledger
                </code>{" "}
                at our transparent DOP-anchored rates (reference FX: 1 USD = RD${V2_FX_DOP_PER_USD.toFixed(2)}).
              </p>
            </div>
            <Link
              href="/teacher/schedule"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:opacity-95"
            >
              Open Live Schedule &amp; Payouts →
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Guided Pod (50m)", rate: "RD$550", note: "+RD$100 bonus at 5–6 seats (RD$650)" },
              { label: "1:1 Tactical (25m)", rate: "RD$225", note: "Per completed 25-min live session" },
              { label: "1:1 Intensive (50m)", rate: "RD$400", note: "Per completed 50-min live session" },
              { label: "B2C Async Review", rate: "RD$50", note: "Per completed audio/writing review" },
            ].map((item) => (
              <article
                key={item.label}
                className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4"
              >
                <p className="text-xs font-black text-[var(--lx-primary)]">{item.label}</p>
                <p className="mt-1.5 text-2xl font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                  {item.rate}
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">{item.note}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Institutional Contracts (Lurexa Admin + Paddle Billing v2) */}
        <section className="rounded-[30px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-black uppercase tracking-[.14em] text-[var(--lx-muted)]">
              Billing preview · no payment processing
            </span>
            <span className="inline-flex rounded-full bg-[var(--lx-canvas)] px-3 py-1 text-xs font-black uppercase tracking-[.14em] text-[var(--lx-muted)]">
              Institutional Governance · Lurexa Admin &amp; Paddle Billing v2
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-black tracking-tight text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
            School &amp; Business contracts are managed in Lurexa Admin
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
            Institutional subscriptions, pooled AI/voice usage allowances, seat allocations, and Paddle Billing v2 invoices are governed centrally by your organization&apos;s billing administrator inside{" "}
            <strong className="text-[var(--lx-ink)]">Lurexa Admin</strong>. Teacher workspace accounts inside Lurexa Learn do not directly modify institutional contracts or payment methods.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              [
                "Institutional Contracts",
                "Managed in Lurexa Admin via Paddle Billing v2 with signed webhook reconciliation and Core entitlement snapshots.",
              ],
              [
                "Verified Educator Benefits",
                "Verified school educators receive governed Lurexa Coach Full access and eligible Lurexa Teach grants through Core.",
              ],
              [
                "Individual Plans & Prepaid Coaching Packs",
                "Learners and independent educators can manage personal subscriptions, Prepaid Live Coaching Packs, or Async Teacher Review Packs on the main Billing page.",
              ],
            ].map(([title, description]) => (
              <article
                key={title}
                className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5"
              >
                <h3 className="font-black text-[var(--color-brand-navy)] dark:text-[var(--lx-ink)]">
                  {title}
                </h3>
                <p className="mt-2 text-xs leading-6 text-[var(--lx-muted)]">{description}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/teacher/schedule"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-brand-navy)] px-5 py-2.5 text-sm font-black text-white shadow-sm transition hover:opacity-95"
            >
              View Variable Payouts (/teacher/schedule) →
            </Link>
            <a
              href={productUrls.admin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40"
            >
              Open Lurexa Admin ↗
            </a>
            <Link
              href="/billing"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-4 py-2.5 text-sm font-bold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40"
            >
              Individual Plans &amp; Coaching Packs
            </Link>
            <Link
              href="/teacher/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-sm font-bold text-[var(--lx-muted)] transition hover:text-[var(--lx-ink)]"
            >
              ← Return to Teacher Workspace
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
