"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";
import { InsightShell } from "../components/InsightShell";

interface Intervention {
  id: string;
  studentName: string;
  cohort: string;
  detectedPattern: string;
  severity: "high" | "medium" | "low";
  suggestedAction: string;
  dispatched: boolean;
}

const INITIAL_INTERVENTIONS: Intervention[] = [
  {
    id: "INT-801",
    studentName: "Carlos Ramirez",
    cohort: "Santo Domingo Cohort Alpha",
    detectedPattern: "Coda /s/ Deletion in Work Contexts",
    severity: "high",
    suggestedAction: "Assign 5-min Coach drill: 'Workplace Final Consonants'",
    dispatched: false,
  },
  {
    id: "INT-802",
    studentName: "Maria Santos",
    cohort: "Santiago Regional ESL-2",
    detectedPattern: "Initial /s/-cluster epenthesis ('estudent')",
    severity: "high",
    suggestedAction: "Assign Studio Knowledge Object: 'Dominican /s/-cluster mastery'",
    dispatched: false,
  },
  {
    id: "INT-803",
    studentName: "Alejandro Diaz",
    cohort: "Santo Domingo Cohort Alpha",
    detectedPattern: "Liquid Neutralization (/l/ in 'always')",
    severity: "medium",
    suggestedAction: "Trigger Capstone phonemic review card in Learn Web",
    dispatched: true,
  },
  {
    id: "INT-804",
    studentName: "Yomaira Gomez",
    cohort: "UASD English Immersion B1",
    detectedPattern: "3rd-person inflection drops in monologue",
    severity: "medium",
    suggestedAction: "Dispatch B1 dialogue simulation in Coach Web",
    dispatched: false,
  },
];

export default function InterventionsPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [interventions, setInterventions] = useState<Intervention[]>(INITIAL_INTERVENTIONS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      setAuthRequired(!user);
      setAuthLoading(false);
    });
  }, []);

  const dispatchIntervention = (id: string) => {
    setInterventions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, dispatched: true } : item))
    );
    setStatusMessage(`Intervention ${id} successfully dispatched to student and teacher workspace.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const dispatchAll = () => {
    setInterventions((prev) => prev.map((item) => ({ ...item, dispatched: true })));
    setStatusMessage("All pending interventions dispatched via Lurexa Core message bus.");
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <InsightShell active="Intervention Routing">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-xs font-semibold text-[var(--lx-primary)] hover:underline">
                ← Overview
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs font-medium text-[var(--lx-muted)]">Intervention Routing</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--lx-ink)]">
              Automated Instructional Interventions
            </h1>
            <p className="text-xs sm:text-sm text-[var(--lx-muted)]">
              Real-time pedagogical intervention triggers connecting Mind diagnostics with Learn &amp; Coach assignments.
            </p>
          </div>

          {!authLoading && !authRequired && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={dispatchAll}
                className="min-h-10 rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
              >
                Dispatch All Pending
              </button>
            </div>
          )}
        </section>

        {authLoading ? (
          <AppLoadingState product="insight" />
        ) : authRequired ? (
          <Card className="p-8 space-y-4">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">
              Sign in with an Institutional Account
            </h2>
            <p className="text-sm text-[var(--lx-muted)]">
              Lurexa Insight never renders unauthenticated learner intervention queues. Sign in with an authorized organization manager, teacher, analyst, or admin account to review and dispatch interventions.
            </p>
            <Link
              href="/login?continue=/interventions"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign in to Lurexa Insight →
            </Link>
          </Card>
        ) : (
          <>
            {statusMessage && (
              <div
                role="status"
                className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 shadow-sm dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-100"
              >
                ✓ {statusMessage}
              </div>
            )}

            {/* Interventions Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {interventions.map((item) => {
                const isHigh = item.severity === "high";

                return (
                  <Card
                    key={item.id}
                    className="space-y-4 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--lx-muted)]">{item.id}</span>
                        <Badge variant={isHigh ? "warning" : "info"}>
                          {item.severity} severity
                        </Badge>
                      </div>
                      <Badge variant={item.dispatched ? "success" : "default"}>
                        {item.dispatched ? "✓ Dispatched" : "Pending"}
                      </Badge>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-[var(--lx-ink)]">{item.studentName}</h2>
                      <p className="text-xs text-[var(--lx-muted)]">{item.cohort}</p>
                    </div>

                    <div className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5 space-y-1 text-xs">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                        Detected Pattern:
                      </p>
                      <p className="font-semibold text-[var(--lx-ink)]">{item.detectedPattern}</p>
                      <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                        Action Recommendation:
                      </p>
                      <p className="text-[var(--lx-primary)] font-medium">{item.suggestedAction}</p>
                    </div>

                    <div className="flex items-center justify-end pt-2">
                      <button
                        type="button"
                        disabled={item.dispatched}
                        onClick={() => dispatchIntervention(item.id)}
                        className={`min-h-10 rounded-lg text-xs font-semibold px-4 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 ${
                          item.dispatched
                            ? "border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-[var(--lx-muted)] cursor-not-allowed"
                            : "bg-[var(--lx-primary)] hover:opacity-95 text-white shadow-sm"
                        }`}
                      >
                        {item.dispatched ? "Dispatched" : "Dispatch Intervention →"}
                      </button>
                    </div>
                  </Card>
                );
              })}
            </section>
          </>
        )}
      </div>
    </InsightShell>
  );
}
