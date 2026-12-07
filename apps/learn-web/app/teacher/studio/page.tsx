"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@lurexa/ui/Badge";
import { Button } from "@lurexa/ui/Button";
import { Card } from "@lurexa/ui/Card";
import { getEcosystemUrl } from "@lurexa/config/domains";
import type { StudioKnowledgeObjectV2 } from "@lurexa/types";
import { TeacherWorkspaceBanner } from "../components/TeacherWorkspaceBanner";
import { authenticatedFetch } from "../../../lib/authenticated-fetch";

const STUDIO_URL = process.env.NEXT_PUBLIC_LUREXA_STUDIO_URL ?? getEcosystemUrl("studio");

/**
 * Thin Lurexa Studio Consumer & Handoff inside Learn's Teacher Workspace.
 * Authoritative Knowledge Object authoring, CEFR linting, and immutable publication
 * live exclusively in standalone `apps/studio-web` (Lurexa Studio).
 */
export default function LearnTeacherStudioConsumerPage() {
  const [publishedObjects, setPublishedObjects] = useState<StudioKnowledgeObjectV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authenticatedFetch("/api/studio/published")
      .then(async (res) => {
        const data = (await res.json()) as { objects?: StudioKnowledgeObjectV2[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Sign in to browse published Studio Knowledge Objects.");
        setPublishedObjects(data.objects ?? []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unable to load published Studio objects.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <TeacherWorkspaceBanner
        title="Published Studio Library"
        subtitle="Consume approved, immutable Lurexa Studio Knowledge Objects directly inside your Learn courses."
        breadcrumbs={[
          { label: "Dashboard", href: "/teacher/dashboard" },
          { label: "Studio Library" },
        ]}
        actions={
          <>
            <a
              href={`${STUDIO_URL}/author`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white shadow-xs hover:opacity-95"
            >
              Open Lurexa Studio Authoring ↗
            </a>
            <Link href="/teacher/courses/new">
              <Button variant="secondary" size="sm">
                Open Learn Course Builder →
              </Button>
            </Link>
          </>
        }
      />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <Card
          title="Single Governed Authoring Boundary"
          subtitle="Lurexa Studio governs curriculum creation · Lurexa Learn delivers courses & classes"
        >
          <p className="text-xs leading-6 text-[var(--lx-muted)] pt-2">
            To prevent split catalogs and unreviewed drafts, all Knowledge Object authoring, CEFR A1–C2 linting, and reviewer publishing happen in standalone{" "}
            <a href={STUDIO_URL} target="_blank" rel="noreferrer" className="font-bold text-[var(--lx-primary)] underline">
              Lurexa Studio ↗
            </a>
            . Once a Knowledge Object is published to Lurexa Core, it automatically appears below and inside the{" "}
            <Link href="/teacher/courses/new" className="font-bold text-[var(--lx-primary)] underline">
              Learn Course Builder
            </Link>{" "}
            for one-click import into any lesson.
          </p>
        </Card>

        {error ? (
          <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 text-xs text-[var(--lx-muted)]">
            {error}
          </div>
        ) : loading ? (
          <p className="text-xs text-[var(--lx-muted)] animate-pulse">Loading published Studio catalog from Core…</p>
        ) : publishedObjects.length === 0 ? (
          <Card title="No Published Studio Objects Yet" subtitle="Publish your first object in Lurexa Studio">
            <div className="space-y-3 pt-2 text-xs text-[var(--lx-muted)]">
              <p>
                Once an approved Knowledge Object is published in Lurexa Studio, it will stream here and become importable in Course Builder.
              </p>
              <a
                href={`${STUDIO_URL}/author`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-xl bg-[var(--lx-primary)] px-4 py-2 text-xs font-black text-white"
              >
                Author &amp; Publish in Lurexa Studio ↗
              </a>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {publishedObjects.map((obj) => (
              <Card
                key={obj.id}
                title={obj.name}
                subtitle={`${obj.cefrLevel} · ${obj.domain} · v${obj.version}`}
                action={<Badge variant="success">Published</Badge>}
              >
                <div className="space-y-3 pt-2 text-xs">
                  <p className="text-[var(--lx-muted)]">{obj.pedagogicalObjective}</p>
                  {obj.promptPreview ? (
                    <p className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-3 text-[var(--lx-ink)]">
                      “{obj.promptPreview}”
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5">
                    {(obj.l1ProfileIds ?? []).map((l1) => (
                      <span key={l1} className="rounded bg-[var(--lx-canvas)] border border-[var(--lx-border)] px-2 py-0.5 font-mono text-[10px]">
                        {l1}
                      </span>
                    ))}
                    {(obj.competencyIds ?? []).map((c) => (
                      <span key={c} className="rounded bg-[var(--lx-primary)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--lx-primary)]">
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/teacher/courses/new"
                      className="text-xs font-bold text-[var(--lx-primary)] hover:underline"
                    >
                      Import into a Learn Lesson via Course Builder →
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
