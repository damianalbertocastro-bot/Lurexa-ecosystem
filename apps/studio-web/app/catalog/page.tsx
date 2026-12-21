"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AuthService, type AuthenticatedUser } from "@lurexa/backend";
import type { CefrLevel, StudioKnowledgeObjectV2 } from "@lurexa/types";
import { AppLoadingState } from "@lurexa/ui/AppLoadingState";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";
import { StudioShell } from "../components/StudioShell";
import { studioAuthenticatedFetch } from "../../lib/authenticated-fetch";

const CEFR_FILTER_OPTIONS: (CefrLevel | "ALL")[] = ["ALL", "PRE_A1", "A1", "A2", "B1", "B2", "C1", "C2"];

export default function StudioCatalogPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [objects, setObjects] = useState<StudioKnowledgeObjectV2[]>([]);
  const [canReview, setCanReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedCefr, setSelectedCefr] = useState<CefrLevel | "ALL">("ALL");
  const [selectedDomain, setSelectedDomain] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refreshObjects = useCallback(async () => {
    try {
      const response = await studioAuthenticatedFetch("/api/knowledge-objects", { method: "GET" });
      const payload = (await response.json()) as {
        objects?: StudioKnowledgeObjectV2[];
        access?: { canReview?: boolean };
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Sign in with an authorized Studio account to view the catalog.");
      }
      setObjects(payload.objects ?? []);
      setCanReview(Boolean(payload.access?.canReview));
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to load Knowledge Objects from Core.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = AuthService.onUserChanged((user) => {
      if (!active) return;
      setCurrentUser(user);
      setAuthLoading(false);
      if (!user) {
        setObjects([]);
        setCanReview(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      setStatusMessage(null);
      void studioAuthenticatedFetch("/api/knowledge-objects", { method: "GET" })
        .then(async (response) => {
          const payload = (await response.json()) as {
            objects?: StudioKnowledgeObjectV2[];
            access?: { canReview?: boolean };
            error?: string;
          };
          if (!active) return;
          if (!response.ok) {
            throw new Error(payload.error ?? "Sign in with an authorized Studio account to view the catalog.");
          }
          setObjects(payload.objects ?? []);
          setCanReview(Boolean(payload.access?.canReview));
        })
        .catch((err) => {
          if (!active) return;
          setStatusMessage({
            type: "error",
            text: err instanceof Error ? err.message : "Unable to load Knowledge Objects from Core.",
          });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const runTransition = async (
    id: string,
    action: "submit_review" | "approve" | "publish" | "fork_new_version"
  ) => {
    setBusyId(id);
    setStatusMessage(null);
    try {
      const response = await studioAuthenticatedFetch(`/api/knowledge-objects/${encodeURIComponent(id)}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json()) as { object?: StudioKnowledgeObjectV2; error?: string };
      if (!response.ok || !payload.object) {
        throw new Error(payload.error ?? "Status transition denied.");
      }
      setStatusMessage({
        type: "success",
        text: `Updated "${payload.object.name}" → ${payload.object.status} (v${payload.object.version}).`,
      });
      await refreshObjects();
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Transition failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) {
    return (
      <StudioShell active="Governed Catalog">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8">
          <AppLoadingState product="studio" />
        </div>
      </StudioShell>
    );
  }

  if (!currentUser) {
    return (
      <StudioShell active="Governed Catalog">
        <div className="mx-auto max-w-xl px-5 py-16 text-center space-y-4">
          <Card className="p-8 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
            <h1 className="text-2xl font-black text-[var(--lx-ink)]">Sign in to Lurexa Studio</h1>
            <p className="text-sm text-[var(--lx-muted)]">
              Access to the governed Knowledge Object catalog requires an authenticated Lurexa author, reviewer, or admin account.
            </p>
            <Link
              href="/login?continue=/catalog"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-6 py-3 text-sm font-black text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              Sign In to Studio →
            </Link>
          </Card>
        </div>
      </StudioShell>
    );
  }

  const filtered = objects.filter((ko) => {
    if (selectedCefr !== "ALL" && ko.cefrLevel !== selectedCefr) return false;
    if (selectedDomain !== "ALL" && ko.domain !== selectedDomain) return false;
    if (statusFilter !== "ALL" && ko.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ko.name.toLowerCase().includes(q) ||
        (ko.pedagogicalObjective ?? "").toLowerCase().includes(q) ||
        (ko.promptPreview ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <StudioShell active="Governed Catalog">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">
                ← Studio Dashboard
              </Link>
              <span className="text-[var(--lx-muted)]">/</span>
              <span className="text-xs text-[var(--lx-muted)]">Governed Catalog</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
              Governed Knowledge Object Catalog
            </h1>
            <p className="text-xs sm:text-sm text-[var(--lx-muted)]">
              Persistent Core Firestore objects with author/reviewer RBAC separation, immutable published snapshots, and live Learn &amp; Coach consumption.
            </p>
          </div>
          <Link
            href="/author"
            className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white shadow-xs transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
          >
            + Author New Object
          </Link>
        </section>

        {statusMessage && (
          <div
            role="status"
            className={`rounded-2xl border p-4 text-xs font-bold ${
              statusMessage.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive)]"
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Filter Bar */}
        <Card className="p-4 sm:p-5 border-[var(--lx-border)] bg-[var(--lx-surface)]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              aria-label="Search knowledge objects"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, objective, or prompt…"
              className="text-xs"
            />
            <select
              aria-label="Filter by CEFR level"
              value={selectedCefr}
              onChange={(e) => setSelectedCefr(e.target.value as CefrLevel | "ALL")}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)]"
            >
              {CEFR_FILTER_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>CEFR: {lvl}</option>
              ))}
            </select>
            <select
              aria-label="Filter by domain"
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)]"
            >
              <option value="ALL">All Domains</option>
              <option value="phonology">Phonology</option>
              <option value="grammar">Grammar</option>
              <option value="lexicon">Lexicon</option>
              <option value="pragmatics">Pragmatics</option>
              <option value="discourse">Discourse</option>
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)]"
            >
              <option value="ALL">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="in_review">In Review</option>
              <option value="approved">Approved</option>
              <option value="published">Published (Immutable)</option>
            </select>
          </div>
        </Card>

        {loading ? (
          <AppLoadingState product="studio" />
        ) : filtered.length === 0 ? (
          <Card className="p-8 text-center border-[var(--lx-border)] bg-[var(--lx-surface)] text-xs text-[var(--lx-muted)]">
            No governed Knowledge Objects match your current filter. Create one in the Author Workbench.
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((ko) => (
              <Card key={ko.id} className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="info">{ko.cefrLevel}</Badge>
                      <Badge variant={ko.status === "published" ? "success" : "warning"}>
                        {ko.status} · v{ko.version}
                      </Badge>
                      {ko.activity?.type ? (
                        <span className="rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-2 py-0.5 text-[10px] font-bold text-[var(--lx-muted)]">
                          {ko.activity.type.replaceAll("_", " ")}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-2 text-lg font-black text-[var(--lx-ink)]">{ko.name}</h2>
                  </div>
                </div>

                <p className="text-xs text-[var(--lx-muted)] leading-5">{ko.pedagogicalObjective}</p>
                {ko.promptPreview ? (
                  <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-xs text-[var(--lx-ink)]">
                    “{ko.promptPreview}”
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-1.5">
                  {(ko.l1ProfileIds ?? []).map((l1) => (
                    <span key={l1} className="rounded bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2 py-0.5 font-mono text-[10px] font-bold">
                      {l1}
                    </span>
                  ))}
                  {(ko.cefrModes ?? []).map((mode) => (
                    <span key={mode} className="rounded bg-[var(--lx-primary)]/10 px-2 py-0.5 text-[10px] font-black text-[var(--lx-primary)]">
                      {mode}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[var(--lx-border)] pt-3">
                  {ko.status === "draft" ? (
                    <Button
                      size="sm"
                      disabled={busyId === ko.id}
                      onClick={() => void runTransition(ko.id, "submit_review")}
                    >
                      Submit for Review
                    </Button>
                  ) : null}
                  {ko.status === "in_review" && canReview ? (
                    <Button
                      size="sm"
                      disabled={busyId === ko.id}
                      onClick={() => void runTransition(ko.id, "approve")}
                    >
                      Approve (Reviewer)
                    </Button>
                  ) : null}
                  {(ko.status === "approved" || ko.status === "in_review") && canReview ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === ko.id}
                      onClick={() => void runTransition(ko.id, "publish")}
                    >
                      Publish Immutable →
                    </Button>
                  ) : null}
                  {ko.status === "published" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === ko.id}
                      onClick={() => void runTransition(ko.id, "fork_new_version")}
                    >
                      Fork New Draft Version
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudioShell>
  );
}
