"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthService, StudioAuthoringService, type AuthenticatedUser } from "@lurexa/backend";
import type { CefrLevel } from "@lurexa/types";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { StudioShell } from "../components/StudioShell";

const CEFR_LEVELS: CefrLevel[] = ["PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"];

export default function CefrLinterToolPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [targetCefr, setTargetCefr] = useState<CefrLevel>("A1");
  const [inputText, setInputText] = useState(
    "Hello! My name is Juan and I live in Santo Domingo. I want to learn English to speak with friends."
  );

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
  }, []);

  const report = useMemo(() => {
    return StudioAuthoringService.lintCefrLinguistics(inputText, targetCefr);
  }, [inputText, targetCefr]);

  if (authLoading) {
    return (
      <StudioShell active="CEFR Linter">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8">
          <AppLoadingState product="studio" />
        </div>
      </StudioShell>
    );
  }

  if (!currentUser) {
    return (
      <StudioShell active="CEFR Linter">
        <div className="mx-auto max-w-xl px-5 py-16 text-center space-y-4">
          <Card className="p-8 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
            <h1 className="text-2xl font-black text-[var(--lx-ink)]">Sign in to Lurexa Studio</h1>
            <p className="text-sm text-[var(--lx-muted)]">
              The CEFR Linguistic Diagnostic Linter requires an authenticated Lurexa author, reviewer, or admin account.
            </p>
            <Link
              href="/login?continue=/linter"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 text-sm font-black text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign In to Studio →
            </Link>
          </Card>
        </div>
      </StudioShell>
    );
  }

  return (
    <StudioShell active="CEFR Linter">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">
                ← Studio Dashboard
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs text-[var(--lx-muted)]">CEFR Linter</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
              CEFR Linguistic Diagnostic Linter
            </h1>
            <p className="text-xs sm:text-sm text-[var(--lx-muted)]">
              Paste any English lesson prompt, dialogue, or assessment script to evaluate CEFR band alignment, syntactic density, and out-of-level vocabulary.
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Text Input & Target CEFR */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="p-6 sm:p-8 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)] space-y-5">
              <div className="flex items-center justify-between">
                <label htmlFor="diagnostic-target" className="text-xs font-bold text-[var(--lx-ink)]">
                  Target Benchmark CEFR Level
                </label>
                <select
                  id="diagnostic-target"
                  value={targetCefr}
                  onChange={(e) => setTargetCefr(e.target.value as CefrLevel)}
                  className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-1.5 text-xs font-bold text-[var(--lx-ink)]"
                >
                  {CEFR_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="diagnostic-text" className="text-xs font-bold text-[var(--lx-ink)]">
                  Input Text for Analysis
                </label>
                <textarea
                  id="diagnostic-text"
                  rows={8}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Paste lesson sentences, listening passages, or oral exam prompts here..."
                  className="w-full rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs font-mono text-[var(--lx-ink)] leading-relaxed focus:border-[var(--lx-primary)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 text-[11px] text-[var(--lx-muted)] font-medium border-t border-[var(--lx-border)]">
                <span>Characters: {inputText.length}</span>
                <span>Words: {report.totalWords}</span>
              </div>
            </Card>
          </div>

          {/* Right Column: Diagnostic Report */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-6 sm:p-8 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)] space-y-6">
              <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-4">
                <h2 className="text-base font-black text-[var(--lx-ink)]">Diagnostic Verdict</h2>
                <Badge
                  variant={report.isApproved ? "success" : "warning"}
                  className="text-xs font-bold uppercase"
                >
                  {report.isApproved ? "Aligned ✓" : "Review Level ⚠"}
                </Badge>
              </div>

              {/* Score Grid */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                    Measured CEFR
                  </span>
                  <p className="mt-1 text-2xl font-black text-[var(--lx-primary)]">
                    {report.calculatedCefrScore}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                    Words / Sent
                  </span>
                  <p className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                    {report.averageWordsPerSentence ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lx-muted)]">
                    Complexity
                  </span>
                  <p className="mt-1 text-2xl font-black text-[var(--lx-ink)]">
                    {Math.round(report.syntacticComplexityScore * 100)}
                  </p>
                </div>
              </div>

              {report.accentErasureFlags && report.accentErasureFlags.length > 0 ? (
                <div className="rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-xs font-bold text-[var(--lx-destructive)]">
                  ✕ {report.accentErasureFlags[0]}
                </div>
              ) : null}

              {/* Vocabulary Frequency Breakdown */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-[var(--lx-ink)]">Vocabulary Level Distribution</span>
                <div className="space-y-2">
                  {Object.entries(report.vocabularyBandPercentages).map(([lvl, pct]) => (
                    <div key={lvl} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[var(--lx-muted)]">{lvl.replace("_", "/")}:</span>
                      <span className="font-bold text-[var(--lx-ink)]">{pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Out-of-Level Warnings */}
              {report.outOfLevelWords.length > 0 ? (
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2">
                  <span className="text-xs font-bold text-[var(--lx-warning)]">
                    ⚠ Detected Words Above {targetCefr}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {report.outOfLevelWords.map((w, idx) => (
                      <Badge key={idx} variant="warning" className="font-mono text-[10px]">
                        {w}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs font-semibold text-[var(--lx-primary)]">
                  ✓ Lexical band aligned with {targetCefr}.
                </div>
              )}

              {/* Multi-L1 Transfer Risks & Recommendations */}
              {report.detectedL1Risks && report.detectedL1Risks.length > 0 ? (
                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-1.5 text-xs">
                  <span className="font-bold text-[var(--lx-ink)]">Multi-L1 Transfer Signals:</span>
                  {report.detectedL1Risks.map((risk) => (
                    <p key={risk} className="text-[11px] text-[var(--lx-muted)]">• {risk}</p>
                  ))}
                </div>
              ) : null}

              <div className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--lx-ink)]">Pedagogical Recommendations</span>
                {report.recommendations.map((rec) => (
                  <p key={rec} className="text-[11px] text-[var(--lx-muted)]">→ {rec}</p>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </StudioShell>
  );
}
