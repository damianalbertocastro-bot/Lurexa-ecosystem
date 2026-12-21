"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService, EcosystemService, type AuthenticatedUser } from "@lurexa/backend";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";

export default function DeveloperAPIPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return AuthService.onUserChanged((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
  }, []);

  const handleGenerateKey = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await EcosystemService.generateAPIKey("org_institutional_demo", 2500);
      setIssuedKey(result.rawKey);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to issue API key.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-8">
        <div className="mx-auto max-w-4xl py-8">
          <AppLoadingState product="learn" />
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-8">
        <div className="mx-auto max-w-xl py-16">
          <Card title="Sign in required" subtitle="Institutional API keys require an authenticated Lurexa account.">
            <div className="pt-2">
              <Link
                href="/login?continue=/developer/api"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 text-sm font-bold text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
              >
                Sign in to Lurexa Learn →
              </Link>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--learn-canvas)] p-4 sm:p-8 text-[var(--lx-ink)]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-.06em] text-[var(--lx-ink)]">Build on Lurexa.</h1>
            <p className="mt-2 text-[var(--lx-muted)]">Use authorised contracts to connect your SIS or LMS responsibly.</p>
          </div>
          <Badge variant="success">v1.0 GraphQL / REST</Badge>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-semibold text-[var(--lx-destructive)]"
          >
            {error}
          </div>
        ) : null}

        <Card title="Institutional API Keys" subtitle="Authenticate server-to-server requests">
          <div className="space-y-4 pt-2">
            {!issuedKey ? (
              <Button variant="primary" onClick={handleGenerateKey} isLoading={loading}>
                + Generate Production API Key
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[var(--lx-muted)] uppercase">Your New API Token (Save immediately):</p>
                <div className="rounded-xl bg-[var(--color-brand-navy)] p-4 font-mono text-sm text-[var(--lx-accent)] overflow-x-auto">
                  {issuedKey}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card title="API Endpoints Reference">
          <div className="space-y-3 font-mono text-xs text-[var(--lx-muted)]">
            <div className="flex justify-between rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4">
              <span><strong className="text-[var(--lx-primary)]">POST</strong> /api/v1/students/sync</span>
              <span className="text-[var(--lx-muted)]">Sync SIS Rosters</span>
            </div>
            <div className="p-3 bg-[var(--lx-surface)] border border-[var(--lx-border)] rounded-lg flex justify-between">
              <span><strong className="text-[var(--lx-success)]">GET</strong> /api/v1/analytics/scores</span>
              <span className="text-[var(--lx-muted)]">Fetch Grades &amp; AI Insights</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
