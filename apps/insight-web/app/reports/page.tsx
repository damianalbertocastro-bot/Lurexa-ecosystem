"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService, InstitutionalAnalyticsService } from "@lurexa/backend";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";
import { InsightShell } from "../components/InsightShell";

export default function ReportsPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      setAuthRequired(!user);
      setAuthLoading(false);
    });
  }, []);

  const handleDownload = (title: string) => {
    setDownloading(title);
    try {
      const analytics = InstitutionalAnalyticsService.getCohortAnalytics("uasd-santo-domingo");
      const csvContent = InstitutionalAnalyticsService.exportCohortComplianceCsv(analytics);
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to export report:", e);
    } finally {
      setTimeout(() => setDownloading(null), 600);
    }
  };

  return (
    <InsightShell active="Milestone Reports">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-xs font-semibold text-[var(--lx-primary)] hover:underline">
                ← Overview
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs font-medium text-[var(--lx-muted)]">Milestone Reports</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--lx-ink)]">
              CEFR Growth &amp; Institutional Milestone Reports
            </h1>
            <p className="text-xs sm:text-sm text-[var(--lx-muted)]">
              Exportable longitudinal reports for accreditation, institutional stakeholders, and academic leadership.
            </p>
          </div>
        </section>

        {authLoading ? (
          <AppLoadingState product="insight" />
        ) : authRequired ? (
          <Card className="p-8 space-y-4">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">
              Sign in with an Institutional Account
            </h2>
            <p className="text-sm text-[var(--lx-muted)]">
              Lurexa Insight restricts milestone report exports to authenticated organization managers, teachers, analysts, or admins.
            </p>
            <Link
              href="/login?continue=/reports"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign in to Lurexa Insight →
            </Link>
          </Card>
        ) : (
          /* Reports Grid */
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                title: "Q3 2026 Institutional CEFR Growth Audit",
                description:
                  "Full longitudinal progression tracking across A1, A2, and B1 cohorts with speaking onset gain analysis.",
                date: "August 2026",
                format: "PDF / CSV",
              },
              {
                title: "Dominican Spanish Phonological Remediation Study",
                description:
                  "Evidence correlation between Lurexa Coach voice practice and reduction in coda /s/-weakening.",
                date: "August 2026",
                format: "PDF / JSON",
              },
              {
                title: "Educator PD Milestone & T1-T5 Certification Census",
                description:
                  "Teacher development hours, classroom observation ratings, and credential verification metrics.",
                date: "July 2026",
                format: "PDF",
              },
              {
                title: "Multi-Modal Diagnostic & Placement Calibration Log",
                description:
                  "Diagnostic accuracy validation across 1,200+ initial learner placement assessments.",
                date: "June 2026",
                format: "CSV / Parquet",
              },
            ].map((report, i) => (
              <Card
                key={i}
                className="space-y-4 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">{report.date}</span>
                  <Badge variant="default" className="font-mono text-[11px]">
                    {report.format}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-base font-bold text-[var(--lx-ink)]">{report.title}</h2>
                  <p className="mt-1 text-xs text-[var(--lx-muted)] leading-relaxed">{report.description}</p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(report.title)}
                    disabled={downloading === report.title}
                    className="min-h-10 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2 text-xs font-semibold text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)] transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                  >
                    {downloading === report.title ? "Generating Data..." : "Export Report Data ↓"}
                  </button>
                </div>
              </Card>
            ))}
          </section>
        )}
      </div>
    </InsightShell>
  );
}
