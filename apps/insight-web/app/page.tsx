"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AuthService } from "@lurexa/backend";
import { Card } from "@lurexa/ui/card";
import { Badge } from "@lurexa/ui/Badge";
import { InsightShell } from "./components/InsightShell";
import { CohortPhonemicHeatmapPanel } from "./components/CohortPhonemicHeatmapPanel";
import { useLocale } from "@lurexa/i18n";

interface LiveInstitutionalAnalytics {
  organizationId: string;
  organizationName: string;
  governedSource: "core_firestore";
  privacyThresholdMet: boolean;
  minimumCohortSize: number;
  activeLearnersCount: number;
  publishedCoursesCount: number;
  evidenceRecordsCount: number;
  cefrDistribution: Record<string, number>;
  topTransferPatterns: Array<{ pattern: string; occurrences: number }>;
  generatedAt: string;
  notice?: string;
}

export default function InsightOverviewPage() {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";
  const [analytics, setAnalytics] = useState<LiveInstitutionalAnalytics | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = AuthService.onUserChanged(async (user) => {
      if (!user) {
        setAnalytics(null);
        setAuthToken(null);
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
        setAuthToken(token);
        const res = await fetch("/api/analytics", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as LiveInstitutionalAnalytics & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load institutional analytics.");
        }
        setAnalytics(data);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to load institutional analytics.");
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const cefrEntries = analytics ? Object.entries(analytics.cefrDistribution) : [];

  return (
    <InsightShell active="Overview">
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
        {/* Executive Header */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800/80 dark:text-indigo-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  {isEs
                    ? "Inteligencia institucional"
                    : isFr
                      ? "Intelligence institutionnelle"
                      : "Institutional Intelligence"}
                </span>
                {analytics?.organizationName ? (
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
                    {analytics.organizationName}
                  </span>
                ) : null}
                <Badge variant="success">
                  {isEs ? "API Autenticada Core" : isFr ? "API authentifiée Core" : "Core Authenticated API"}
                </Badge>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEs
                  ? "Radar ejecutivo de velocidad MCER y transferencia fonémica"
                  : isFr
                    ? "Radar exécutif de vélocité CECRL et transfert phonémique"
                    : "Executive CEFR Velocity & Phonemic Transfer Radar"}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-500 font-normal dark:text-slate-400">
                {isEs
                  ? "Distribución MCER por cohorte y radar de transferencia fonémica del español dominicano agregados bajo umbrales de privacidad de Lurexa Core."
                  : isFr
                    ? "Distribution CECRL par cohorte et radar de transfert phonémique de l'espagnol dominicain agrégés selon les seuils de confidentialité Core."
                    : "Cohort-level CEFR distribution and Dominican Spanish linguistic phonemic transfer radar aggregated through Lurexa Core privacy thresholds."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/cohorts"
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                {isEs
                  ? "Mapas fonémicos →"
                  : isFr
                    ? "Cartes phonémiques →"
                    : "Phonemic Heatmaps →"}
              </Link>
              <Link
                href="/interventions"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {isEs
                  ? "Intervenciones activas"
                  : isFr
                    ? "Interventions actives"
                    : "Active Interventions"}
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {isEs
                ? "Cargando analítica institucional gobernada por Core…"
                : isFr
                  ? "Chargement de l'analytique institutionnelle Core…"
                  : "Loading Core-governed institutional analytics…"}
            </p>
          </Card>
        ) : authRequired ? (
          <Card className="p-8 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isEs
                ? "Inicia sesión con una cuenta institucional"
                : isFr
                  ? "Connectez-vous avec un compte institutionnel"
                  : "Sign in with an Institutional Account"}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? "Lurexa Insight nunca muestra métricas de cohorte no autenticadas ni inventadas. Inicia sesión con una cuenta autorizada para consultar datos en vivo."
                : isFr
                  ? "Lurexa Insight n'affiche jamais de métriques non authentifiées ou fictives. Connectez-vous avec un compte autorisé pour consulter les cohortes en direct."
                  : "Lurexa Insight never renders unauthenticated or fabricated cohort metrics. Sign in with an authorized organization manager, teacher, or admin account to inspect live cohort intelligence."}
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2"
            >
              {isEs
                ? "Iniciar sesión en Lurexa Insight →"
                : isFr
                  ? "Se connecter à Lurexa Insight →"
                  : "Sign in to Lurexa Insight →"}
            </Link>
          </Card>
        ) : error ? (
          <Card className="p-8 space-y-3 border-amber-200 dark:border-amber-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isEs
                ? "Acceso institucional requerido"
                : isFr
                  ? "Accès institutionnel requis"
                  : "Institutional Access Required"}
            </h2>
            <p className="text-sm text-amber-800 dark:text-amber-300" role="alert">
              {error}
            </p>
          </Card>
        ) : analytics ? (
          <>
            {analytics.notice ? (
              <Card className="p-5 border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  {isEs
                    ? `Umbral de privacidad activo (k-anonimato ≥ ${analytics.minimumCohortSize} aprendices)`
                    : isFr
                      ? `Seuil de confidentialité actif (k-anonymat ≥ ${analytics.minimumCohortSize} apprenants)`
                      : `Privacy Threshold Active (k-Anonymity ≥ ${analytics.minimumCohortSize} learners)`}
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{analytics.notice}</p>
              </Card>
            ) : null}

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  {isEs ? "Estudiantes activos" : isFr ? "Apprenants actifs" : "Active Cohort Learners"}
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.activeLearnersCount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEs
                    ? `Miembros inscritos en ${analytics.organizationName}`
                    : isFr
                      ? `Membres inscrits dans ${analytics.organizationName}`
                      : `Enrolled student members in ${analytics.organizationName}`}
                </p>
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  {isEs ? "Cursos publicados" : isFr ? "Cours publiés" : "Published Courses"}
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.publishedCoursesCount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEs
                    ? "Cursos activos gobernados en esta organización"
                    : isFr
                      ? "Cours actifs gouvernés dans cette organisation"
                      : "Active governed courses in this organization"}
                </p>
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  {isEs ? "Registros de evidencia" : isFr ? "Preuves gouvernées" : "Governed Evidence Records"}
                </span>
                <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight my-2">
                  {analytics.privacyThresholdMet
                    ? analytics.evidenceRecordsCount.toLocaleString()
                    : isEs
                      ? "Protegido"
                      : isFr
                        ? "Masqué"
                        : "Withheld"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {analytics.privacyThresholdMet
                    ? isEs
                      ? "Registros verificados en Core incluidos en agregados"
                      : isFr
                        ? "Preuves Core vérifiées incluses dans les agrégats"
                        : "Verified Core evidence records included in aggregates"
                    : isEs
                      ? `Requiere ${analytics.minimumCohortSize}+ aprendices activos`
                      : isFr
                        ? `Requiert ${analytics.minimumCohortSize}+ apprenants actifs`
                        : `Requires ${analytics.minimumCohortSize}+ active learners`}
                </p>
              </Card>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {isEs ? "Distribución MCER por cohorte" : isFr ? "Distribution CECRL par cohorte" : "Cohort CEFR Distribution"}
                </h2>
                {cefrEntries.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isEs
                      ? "Aún no hay observaciones MCER elegibles por privacidad."
                      : isFr
                        ? "Aucune observation CECRL éligible pour le moment."
                        : "No privacy-eligible CEFR cohort observations recorded yet."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {cefrEntries.map(([level, count]) => (
                      <div key={level} className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 p-3">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {isEs ? `MCER ${level}` : isFr ? `CECRL ${level}` : `CEFR ${level}`}
                        </span>
                        <Badge variant="info">
                          {count} {isEs ? "observaciones" : isFr ? "observations" : "observations"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {isEs
                    ? "Radar de transferencia fonológica observada"
                    : isFr
                      ? "Radar des transferts phonologiques observés"
                      : "Observed Phonological Transfer Radar"}
                </h2>
                {analytics.topTransferPatterns.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isEs
                      ? "Aún no se observan patrones de transferencia elegibles por privacidad."
                      : isFr
                        ? "Aucun schéma de transfert éligible n'a encore été observé."
                        : "No privacy-eligible phonological transfer patterns observed yet for this organization."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analytics.topTransferPatterns.map((item) => (
                      <div key={item.pattern} className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 p-3">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {item.pattern.replace(/_/g, " ")}
                        </span>
                        <Badge variant="default">{item.occurrences} events</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            <CohortPhonemicHeatmapPanel
              organizationId={analytics.organizationId}
              authToken={authToken}
            />
          </>
        ) : null}
      </div>
    </InsightShell>
  );
}
