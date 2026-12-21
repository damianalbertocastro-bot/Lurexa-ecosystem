"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { Card } from "@lurexa/ui/Card";
import { Badge } from "@lurexa/ui/Badge";
import { StudioShell } from "./components/StudioShell";
import { useLocale } from "@lurexa/i18n";

interface GovernedStudioObject {
  id: string;
  name: string;
  pedagogicalObjective: string;
  cefrLevel: string;
  domain: string;
  version: string;
  status: "draft" | "in_review" | "published";
}

export default function StudioDashboardPage() {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [objects, setObjects] = useState<GovernedStudioObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setObjects([]);
        setAuthRequired(true);
        setError(null);
        setLoading(false);
        return;
      }

      setAuthRequired(false);
      setLoading(true);
      setError(null);
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/knowledge-objects", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { objects?: GovernedStudioObject[]; error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load Core Knowledge Objects.");
        }
        setObjects(Array.isArray(data.objects) ? data.objects : []);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load Core Knowledge Objects.");
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const draftCount = objects.filter((o) => o.status === "draft").length;
  const inReviewCount = objects.filter((o) => o.status === "in_review").length;
  const publishedCount = objects.filter((o) => o.status === "published").length;

  return (
    <StudioShell active="Dashboard">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--lx-border)] bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-canvas)] to-[var(--lx-surface)] p-6 sm:p-8 shadow-[var(--lx-card-shadow)]">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--lx-primary)]">
                  {isEs
                    ? "CAPA CREATIVA Y CONSTRUCTIVA"
                    : isFr
                      ? "COUCHE CRÉATIVE ET CONSTRUCTIVE"
                      : "CREATIVE & CONSTRUCTIVE LAYER"}
                </span>
                <span className="text-[var(--lx-muted)]">·</span>
                <Badge variant="info" className="text-[10px]">
                  {isEs ? "API Autenticada Core" : isFr ? "API authentifiée Core" : "Core Authenticated API"}
                </Badge>
                <Badge variant="success" className="text-[10px]">
                  {isEs ? "Firestore Versionado" : isFr ? "Stockage Firestore versionné" : "Versioned Firestore Storage"}
                </Badge>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
                {isEs
                  ? "Estudio de Autoría Lurexa"
                  : isFr
                    ? "Atelier d'édition Lurexa Studio"
                    : "Lurexa Studio Authoring Workbench"}
              </h1>
              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--lx-muted)]">
                {isEs
                  ? "Crea, calibra, revisa y versiona Objetos de Conocimiento alineados al MCER persistidos en Lurexa Core para Learn, Coach y Teach."
                  : isFr
                    ? "Créez, calibrez, vérifiez et versionnez vos objets de connaissance CECRL enregistrés dans Lurexa Core pour Learn, Coach et Teach."
                    : "Author, calibrate, lint, and version CEFR-aligned Knowledge Objects persisted in Lurexa Core across Learn, Coach, and Teach."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/author"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--lx-primary)] px-4 py-2.5 text-xs font-black text-white shadow-xs hover:opacity-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
              >
                {isEs
                  ? "Abrir entorno de autoría →"
                  : isFr
                    ? "Ouvrir l'atelier d'édition →"
                    : "Launch Author Workbench →"}
              </Link>
              <Link
                href="/catalog"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-xs font-bold text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
              >
                {isEs
                  ? `Ver catálogo (${objects.length})`
                  : isFr
                    ? `Parcourir le catalogue (${objects.length})`
                    : `Browse Catalog (${objects.length})`}
              </Link>
              <Link
                href="/linter"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-2.5 text-xs font-bold text-[var(--lx-ink)] hover:bg-[var(--lx-canvas)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
              >
                {isEs ? "Abrir verificador MCER" : isFr ? "Ouvrir le vérificateur CECRL" : "Open CEFR Linter"}
              </Link>
            </div>
          </div>
        </section>

        {authRequired ? (
          <Card className="p-8 space-y-4 border-[var(--lx-border)] bg-[var(--lx-surface)]">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">
              {isEs
                ? "Inicia sesión para acceder a Lurexa Studio"
                : isFr
                  ? "Connectez-vous pour accéder à Lurexa Studio"
                  : "Sign in to Access Lurexa Studio"}
            </h2>
            <p className="text-sm text-[var(--lx-muted)]">
              {isEs
                ? "Los Objetos de Conocimiento de Studio se almacenan y versionan en Lurexa Core. Inicia sesión con una cuenta autorizada de educador, autor o administrador."
                : isFr
                  ? "Les objets de connaissance Studio sont enregistrés et versionnés dans Lurexa Core. Connectez-vous avec un compte autorisé."
                  : "Studio Knowledge Objects are persisted and versioned in Lurexa Core. Sign in with an authorized educator, author, or admin account to view or publish objects."}
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              {isEs ? "Iniciar sesión en Studio →" : isFr ? "Se connecter à Studio →" : "Sign in to Studio →"}
            </Link>
          </Card>
        ) : error ? (
          <Card className="p-8 space-y-3 border-[var(--lx-border)] bg-[var(--lx-surface)]">
            <h2 className="text-lg font-bold text-[var(--lx-ink)]">
              {isEs
                ? "Autorización de autor requerida"
                : isFr
                  ? "Autorisation d'auteur requise"
                  : "Author Authorization Required"}
            </h2>
            <p className="text-sm text-[var(--lx-destructive)]" role="alert">
              {error}
            </p>
          </Card>
        ) : (
          <>
            {/* Metrics Row */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]">
                <span className="text-xs font-bold text-[var(--lx-muted)] uppercase tracking-wider">
                  {isEs ? "Total de objetos" : isFr ? "Total d'objets" : "Total Objects"}
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
                    {loading ? "…" : objects.length}
                  </span>
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {isEs ? "Activos Core" : isFr ? "Actifs Core" : "Core assets"}
                  </span>
                </div>
              </Card>

              <Card className="p-5 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]">
                <span className="text-xs font-bold text-[var(--lx-muted)] uppercase tracking-wider">
                  {isEs ? "Borradores" : isFr ? "Brouillons" : "Drafts"}
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
                    {loading ? "…" : draftCount}
                  </span>
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {isEs ? "en progreso" : isFr ? "en cours" : "in progress"}
                  </span>
                </div>
              </Card>

              <Card className="p-5 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]">
                <span className="text-xs font-bold text-[var(--lx-muted)] uppercase tracking-wider">
                  {isEs ? "En revisión" : isFr ? "En révision" : "In Review"}
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
                    {loading ? "…" : inReviewCount}
                  </span>
                  <span className="text-xs font-semibold text-[var(--lx-muted)]">
                    {isEs ? "pendientes" : isFr ? "en attente" : "pending signoff"}
                  </span>
                </div>
              </Card>

              <Card className="p-5 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)]">
                <span className="text-xs font-bold text-[var(--lx-muted)] uppercase tracking-wider">
                  {isEs ? "Publicados" : isFr ? "Publiés" : "Published"}
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
                    {loading ? "…" : publishedCount}
                  </span>
                  <Badge variant="success" className="text-[10px]">
                    {isEs ? "Versionado" : isFr ? "Versionné" : "Versioned"}
                  </Badge>
                </div>
              </Card>
            </section>

            {/* Recent Knowledge Objects Table */}
            <Card className="p-6 border-[var(--lx-border)] bg-[var(--lx-surface)] shadow-[var(--lx-card-shadow)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-3">
                <div>
                  <h3 className="font-black text-[var(--lx-ink)]">
                    {isEs
                      ? "Objetos de Conocimiento en Core"
                      : isFr
                        ? "Objets de connaissance Core"
                        : "Core Knowledge Object Assets"}
                  </h3>
                  <p className="text-xs text-[var(--lx-muted)]">
                    {isEs
                      ? "Activos en Firestore con versiones semánticas"
                      : isFr
                        ? "Ressources Firestore avec versions sémantiques"
                        : "Live Firestore-backed assets with semantic versions"}
                  </p>
                </div>
                <Link href="/catalog" className="text-xs font-bold text-[var(--lx-primary)] hover:underline">
                  {isEs
                    ? `Ver todos (${objects.length}) →`
                    : isFr
                      ? `Tout voir (${objects.length}) →`
                      : `View All (${objects.length}) →`}
                </Link>
              </div>

              {loading ? (
                <p className="py-6 text-sm text-[var(--lx-muted)]">
                  {isEs
                    ? "Cargando Objetos de Conocimiento…"
                    : isFr
                      ? "Chargement des objets de connaissance…"
                      : "Loading Knowledge Objects…"}
                </p>
              ) : objects.length === 0 ? (
                <div className="py-6 space-y-3">
                  <p className="text-sm text-[var(--lx-muted)]">
                    {isEs
                      ? "Aún no se han publicado Objetos de Conocimiento en Core. Abre el entorno de autoría para crear tu primer activo v1.0.0."
                      : isFr
                        ? "Aucun objet de connaissance n'est encore publié dans Core. Ouvrez l'atelier pour créer votre première ressource v1.0.0."
                        : "No Knowledge Objects have been published to Core yet. Launch the Author Workbench to create your first versioned v1.0.0 asset."}
                  </p>
                  <Link
                    href="/author"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-4 py-2 text-sm font-bold text-white shadow-sm hover:opacity-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
                  >
                    {isEs
                      ? "Crear primer Objeto de Conocimiento →"
                      : isFr
                        ? "Créer le premier objet de connaissance →"
                        : "Create First Knowledge Object →"}
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--lx-border)] text-[var(--lx-muted)]">
                      <tr>
                        <th className="py-2.5 font-bold">{isEs ? "Nombre y objetivo" : isFr ? "Nom et objectif" : "Name & Objective"}</th>
                        <th className="py-2.5 font-bold">{isEs ? "Versión" : isFr ? "Version" : "Version"}</th>
                        <th className="py-2.5 font-bold">{isEs ? "MCER" : isFr ? "CECRL" : "CEFR"}</th>
                        <th className="py-2.5 font-bold">{isEs ? "Dominio" : isFr ? "Domaine" : "Domain"}</th>
                        <th className="py-2.5 font-bold">{isEs ? "Estado" : isFr ? "Statut" : "Status"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--lx-border)]">
                      {objects.slice(0, 10).map((ko) => (
                        <tr key={ko.id} className="hover:bg-[var(--lx-canvas)] transition">
                          <td className="py-3 pr-4">
                            <p className="font-bold text-[var(--lx-ink)]">{ko.name}</p>
                            <p className="text-[11px] text-[var(--lx-muted)] line-clamp-1">
                              {ko.pedagogicalObjective}
                            </p>
                          </td>
                          <td className="py-3 font-mono text-[11px] font-bold text-[var(--lx-muted)]">v{ko.version}</td>
                          <td className="py-3">
                            <span className="rounded-md bg-[var(--lx-canvas)] px-2 py-0.5 font-mono font-bold text-[var(--lx-primary)] border border-[var(--lx-border)]">
                              {ko.cefrLevel}
                            </span>
                          </td>
                          <td className="py-3 text-[var(--lx-muted)] capitalize">{ko.domain}</td>
                          <td className="py-3">
                            <Badge
                              variant={ko.status === "published" ? "success" : ko.status === "in_review" ? "info" : "default"}
                              className="text-[10px] uppercase font-bold"
                            >
                              {ko.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </StudioShell>
  );
}
