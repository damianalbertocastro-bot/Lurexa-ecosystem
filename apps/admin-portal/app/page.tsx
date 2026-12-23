"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ProductMark } from "@lurexa/ui/ProductMark";
import { EcosystemDropdown } from "@lurexa/ui/EcosystemDropdown";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { LanguageSelector } from "@lurexa/ui/LanguageSelector";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { AuthService, type AuthenticatedUser } from "@lurexa/backend";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale, useTranslation } from "@lurexa/i18n";
import { AdminRelatedExperiences } from "./components/AdminRelatedExperiences";

type TelemetryTab = "tenants" | "mind" | "governance";

export default function AdminLandingPage() {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [activeTab, setActiveTab] = useState<TelemetryTab>("tenants");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = AuthService.onUserChanged((user) => {
      setCurrentUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const consoleHref = currentUser ? "/dashboard" : "/login";
  const consoleLabel = currentUser ? `${t("admin.openConsole")} →` : t("admin.adminConsole");
  const tenancyLabel = locale === "es" ? "Tenencias" : locale === "fr" ? "Multi-tenant" : "Tenancy";

  return (
    <div className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)] selection:bg-[var(--lx-primary)] selection:text-white">
      {/* 1. Top-Left Far Utility Bar with Dual Access */}
      <div className="border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/90 backdrop-blur-md px-4 py-2 text-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={consoleHref}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--lx-primary)]/30 bg-[var(--lx-primary)]/10 px-3 py-1 text-xs font-black tracking-wide text-[var(--lx-primary)] transition hover:bg-[var(--lx-primary)]/15 whitespace-nowrap"
              aria-label="Direct console access"
            >
              <span>🔐</span>
              <span>{consoleLabel}</span>
            </Link>

            <span className="hidden sm:inline-block h-3.5 w-px bg-[var(--lx-border)]" />

            <div className="hidden sm:flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping motion-reduce:animate-none rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-[11px] font-bold text-[var(--lx-muted)]">
                {locale === "es" ? "Estado del sistema:" : locale === "fr" ? "État du système :" : "System Status:"}{" "}
                <span className="text-[var(--lx-success-text)]">
                  {locale === "es" ? "99.98% SLA operativo" : locale === "fr" ? "SLA 99,98 % opérationnel" : "99.98% SLA Operational"}
                </span>
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 text-[11px] text-[var(--lx-muted)] font-medium">
            <span>
              {locale === "es" ? "Región:" : locale === "fr" ? "Région :" : "Region:"}{" "}
              <strong className="text-[var(--lx-ink)]">
                {locale === "es" ? "US-East (Principal) + DR-Central" : locale === "fr" ? "US-East (Principal) + DR-Central" : "US-East (Primary) + DR-Central"}
              </strong>
            </span>
            <span className="h-3 w-px bg-[var(--lx-border)]" />
            <span>
              {locale === "es" ? "Gobernanza:" : locale === "fr" ? "Gouvernance :" : "Governance:"}{" "}
              <strong className="text-[var(--lx-ink)]">
                {locale === "es" ? "Política LLM sin transcripciones" : locale === "fr" ? "Politique LLM sans transcription" : "Zero-Transcript LLM Policy"}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Main Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-xl transition">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center gap-8 min-w-0">
            <Link href="/" className="rounded-xl flex items-center gap-3 shrink-0" aria-label="Lurexa Admin Home">
              <span className="hidden sm:inline-flex">
                <ProductMark product="admin" size="md" />
              </span>
              <span className="inline-flex sm:hidden">
                <ProductMark product="admin" compact size="sm" />
              </span>
            </Link>

            <nav aria-label="Enterprise Navigation" className="hidden lg:flex items-center gap-1">
              <a
                href="#tenancy"
                className="rounded-xl px-3.5 py-2 text-xs font-black text-[var(--lx-muted)] transition hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] whitespace-nowrap"
              >
                {tenancyLabel}
              </a>
              <a
                href="#telemetry"
                className="rounded-xl px-3.5 py-2 text-xs font-black text-[var(--lx-muted)] transition hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] whitespace-nowrap"
              >
                {t("admin.navTelemetry")}
              </a>
              <a
                href="#rostering"
                className="rounded-xl px-3.5 py-2 text-xs font-black text-[var(--lx-muted)] transition hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] whitespace-nowrap"
              >
                {t("admin.navRostering")}
              </a>
              <a
                href="#security"
                className="rounded-xl px-3.5 py-2 text-xs font-black text-[var(--lx-muted)] transition hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] whitespace-nowrap"
              >
                {t("admin.navSecurity")}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Unified Utility Capsule (Desktop) */}
            <div className="hidden md:flex items-center gap-1 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1 shadow-2xs">
              <LanguageSelector variant="segmented" compact />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <ThemeToggle className="h-8 w-8 rounded-lg border-0 bg-transparent shadow-none hover:bg-[var(--lx-surface)]" />
              <div className="h-4 w-px bg-[var(--lx-border)]" aria-hidden="true" />
              <EcosystemDropdown currentApp="admin" compact className="border-0 bg-transparent shadow-none" />
            </div>

            <Link
              href={consoleHref}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)] px-3.5 sm:px-4 py-2 text-xs font-black text-white shadow-[var(--lx-card-shadow)] transition hover:brightness-110 active:scale-95 whitespace-nowrap"
            >
              <span>{consoleLabel}</span>
              <span aria-hidden="true">→</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] text-base font-bold text-[var(--lx-ink)] md:hidden"
            >
              {mobileMenuOpen ? "✕" : "☰"}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-4 space-y-4 md:hidden">
            <nav aria-label="Mobile enterprise navigation" className="grid grid-cols-2 gap-2">
              <a href="#tenancy" onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40">
                {tenancyLabel}
              </a>
              <a href="#telemetry" onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40">
                {t("admin.navTelemetry")}
              </a>
              <a href="#rostering" onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40">
                {t("admin.navRostering")}
              </a>
              <a href="#security" onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)] hover:border-[var(--lx-primary)]/40">
                {t("admin.navSecurity")}
              </a>
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lx-border)] pt-3">
              <LanguageSelector variant="segmented" compact />
              <div className="flex items-center gap-2">
                <ThemeToggle className="h-9 w-9 rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)]" />
                <EcosystemDropdown currentApp="admin" compact className="border border-[var(--lx-border)] bg-[var(--lx-canvas)]" />
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1}>
      {/* 3. Hero Section with Theme-Aware Surface Gradient & Interactive Telemetry Card */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[var(--lx-surface)] via-[var(--lx-canvas)] to-[var(--lx-canvas)] pb-24 pt-16 sm:pt-20">
        {/* Subtle technical grid background effect */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20 dark:opacity-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, var(--lx-muted) 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Hero Titles & CTAs */}
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--lx-primary)]/25 bg-[var(--lx-primary)]/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[.18em] text-[var(--lx-primary)]">
              <span>🛡️</span>
              <span>{t("admin.eyebrow")}</span>
            </div>

            <h1 className="text-4xl font-black tracking-[-0.05em] text-[var(--lx-ink)] sm:text-6xl leading-[1.1]">
              {t("admin.title")}
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-[var(--lx-muted)] font-medium">
              {t("admin.subtitle")}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link
                href={consoleHref}
                className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)] px-6 py-3 text-sm font-black text-white shadow-[var(--lx-card-shadow)] transition hover:brightness-110 active:scale-95"
              >
                <span>
                  {currentUser
                    ? locale === "es"
                      ? "Entrar a la consola admin →"
                      : locale === "fr"
                        ? "Accéder à la console admin →"
                        : "Enter Admin Console →"
                    : locale === "es"
                      ? "Iniciar sesión en consola admin →"
                      : locale === "fr"
                        ? "Connexion à la console admin →"
                        : "Sign In to Admin Console →"}
                </span>
              </Link>
              <a
                href="#telemetry-card"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-3 text-sm font-extrabold text-[var(--lx-ink)] shadow-2xs transition hover:border-[var(--lx-primary)]/40 hover:bg-[var(--lx-canvas)]"
              >
                <span>
                  {locale === "es"
                    ? "Inspeccionar telemetría en vivo"
                    : locale === "fr"
                      ? "Inspecter la télémétrie en direct"
                      : "Inspect Live Telemetry"}
                </span>
                <span>↓</span>
              </a>
            </div>
          </div>

          {/* Interactive Real-Time Admin Telemetry Card */}
          <div
            id="telemetry-card"
            className="mx-auto max-w-4xl rounded-[32px] border border-[var(--lx-border)] bg-[var(--lx-surface)]/95 p-6 sm:p-8 shadow-[var(--lx-card-shadow)] backdrop-blur-2xl"
          >
            {/* Telemetry Card Header with Tab Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--lx-border)] pb-5">
              <div className="flex items-center gap-3">
                <span className="flex h-3 w-3 relative">
                  <span className="absolute inline-flex h-full w-full animate-ping motion-reduce:animate-none rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                </span>
                <div>
                  <h2 className="text-base font-black text-[var(--lx-ink)]">
                    {locale === "es"
                      ? "Flujo de salud de la plataforma en vivo"
                      : locale === "fr"
                        ? "Flux de santé plateforme en direct"
                        : "Live Platform Health Stream"}
                  </h2>
                  <p className="text-xs text-[var(--lx-muted)]">
                    {locale === "es"
                      ? "Telemetría de observación firmada criptográficamente"
                      : locale === "fr"
                        ? "Télémétrie d'observation signée cryptographiquement"
                        : "Cryptographically signed observation telemetry"}
                  </p>
                </div>
              </div>

              {/* Interactive Tabs */}
              <div
                role="tablist"
                aria-label={locale === "es" ? "Vistas de telemetría" : locale === "fr" ? "Vues de télémétrie" : "Platform telemetry views"}
                className="flex flex-wrap rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "tenants"}
                  onClick={() => setActiveTab("tenants")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-black whitespace-nowrap transition ${
                    activeTab === "tenants"
                      ? "bg-[var(--lx-primary)] text-white shadow-sm"
                      : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {locale === "es" ? "Tenencias y plazas" : locale === "fr" ? "Tenants et licences" : "Tenants & Seats"}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "mind"}
                  onClick={() => setActiveTab("mind")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-black whitespace-nowrap transition ${
                    activeTab === "mind"
                      ? "bg-[var(--lx-primary)] text-white shadow-sm"
                      : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {locale === "es" ? "Telemetría Mind" : locale === "fr" ? "Télémétrie Mind" : "Mind Telemetry"}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "governance"}
                  onClick={() => setActiveTab("governance")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-black whitespace-nowrap transition ${
                    activeTab === "governance"
                      ? "bg-[var(--lx-primary)] text-white shadow-sm"
                      : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                  }`}
                >
                  {locale === "es" ? "Gobernanza y privacidad" : locale === "fr" ? "Gouvernance et confidentialité" : "Governance & Privacy"}
                </button>
              </div>
            </div>

            {/* Tab 1: Tenants */}
            {activeTab === "tenants" && (
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Distritos" : locale === "fr" ? "Districts" : "Districts"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">18</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-success-text)]">
                      {locale === "es" ? "Todos autorizados" : locale === "fr" ? "Tous autorisés" : "All Authorized"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">Campus</p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">94</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-primary)]">
                      {locale === "es" ? "Sincronizados" : locale === "fr" ? "Synchronisés" : "Synchronized"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Plazas" : locale === "fr" ? "Licences" : "Seat Pool"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">14,820</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-warning-text)]">
                      {locale === "es" ? "86% en uso" : locale === "fr" ? "86 % utilisées" : "86% Utilized"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Sinc. OneRoster" : locale === "fr" ? "Synchro OneRoster" : "OneRoster Sync"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-success-text)]">100%</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "0 fallos" : locale === "fr" ? "0 erreur" : "0 Sync Faults"}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                    {locale === "es"
                      ? "Despliegues de distrito activos"
                      : locale === "fr"
                        ? "Déploiements actifs par district"
                        : "Active District Deployments"}
                  </p>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-2">
                      <span className="font-bold text-[var(--lx-ink)]">Santo Domingo Metro Public School District</span>
                      <span className="font-bold text-[var(--lx-muted)]">
                        4,200 {locale === "es" ? "plazas" : locale === "fr" ? "licences" : "seats"} · <span className="text-[var(--lx-success-text)]">{locale === "es" ? "Activo" : locale === "fr" ? "Actif" : "Live"}</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[var(--lx-border)] pb-2">
                      <span className="font-bold text-[var(--lx-ink)]">Santiago Norte English Immersion Academy</span>
                      <span className="font-bold text-[var(--lx-muted)]">
                        2,850 {locale === "es" ? "plazas" : locale === "fr" ? "licences" : "seats"} · <span className="text-[var(--lx-success-text)]">{locale === "es" ? "Activo" : locale === "fr" ? "Actif" : "Live"}</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--lx-ink)]">Boston-Dominican Dual Language Pilot</span>
                      <span className="font-bold text-[var(--lx-muted)]">
                        1,120 {locale === "es" ? "plazas" : locale === "fr" ? "licences" : "seats"} · <span className="text-[var(--lx-success-text)]">{locale === "es" ? "Activo" : locale === "fr" ? "Actif" : "Live"}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Mind Telemetry */}
            {activeTab === "mind" && (
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Proyección p95" : locale === "fr" ? "Projection p95" : "Projection p95"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-success-text)]">22ms</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "Estado en vivo" : locale === "fr" ? "Temps réel" : "Real-time state"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Consumo cuota IA" : locale === "fr" ? "Usage quota IA" : "AI Quota Burn"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">68%</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-primary)]">
                      {locale === "es" ? "Rango óptimo" : locale === "fr" ? "Enveloppe optimale" : "Optimal envelope"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Flujo de eventos" : locale === "fr" ? "Flux d'événements" : "Event Stream"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">3,420</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "eventos / min" : locale === "fr" ? "événements / min" : "events / min"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Modelo de voz" : locale === "fr" ? "Modèle vocal" : "Speech Model"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-primary)]">v2.4</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-success-text)]">
                      {locale === "es" ? "L1 dominicano activo" : locale === "fr" ? "L1 dominicain actif" : "Dominican L1 Active"}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                    {locale === "es"
                      ? "Pipeline de adaptación en tiempo real de Mind"
                      : locale === "fr"
                        ? "Pipeline d'adaptation temps réel Mind"
                        : "Mind Real-Time Adaptation Pipeline"}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--lx-muted)]">
                    {locale === "es"
                      ? "Lurexa Mind genera recomendaciones adaptativas y diagnósticos fonémicos sin mutar la identidad del aprendiz. La evidencia autorizada fluye a Lurexa Core con procedencia verificable."
                      : locale === "fr"
                        ? "Lurexa Mind produit des recommandations adaptatives et diagnostics phonémiques sans modifier l'identité de l'apprenant. Les preuves autorisées sont transmises à Core avec provenance vérifiable."
                        : "Lurexa Mind produces zero-latency adaptive recommendations and phoneme diagnostics without mutating raw learner identity. Authorized evidence flows continuously into Lurexa Core records with complete cryptographic provenance."}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 3: Governance */}
            {activeTab === "governance" && (
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Privacidad LLM" : locale === "fr" ? "Confidentialité LLM" : "LLM Privacy"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-success-text)]">
                      {locale === "es" ? "Cero logs" : locale === "fr" ? "Zéro log" : "Zero-Log"}
                    </b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "Sin entrenamiento" : locale === "fr" ? "Sans entraînement" : "No training data"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Cola de borrado" : locale === "fr" ? "File de suppression" : "Deletion Queue"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-ink)]">0</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-success-text)]">
                      {locale === "es" ? "Sin pendientes" : locale === "fr" ? "Aucun en attente" : "Clean slate"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
                      {locale === "es" ? "Aislamiento" : locale === "fr" ? "Isolation" : "Tenant Isolation"}
                    </p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-success-text)]">5 / 5</b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "Verificaciones OK" : locale === "fr" ? "Contrôles validés" : "Passed checks"}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--lx-muted)]">FERPA / COPPA</p>
                    <b className="mt-1 block text-2xl font-black text-[var(--lx-primary)]">
                      {locale === "es" ? "Verificado" : locale === "fr" ? "Vérifié" : "Verified"}
                    </b>
                    <span className="text-[11px] font-semibold text-[var(--lx-muted)]">
                      {locale === "es" ? "Auditoría anual" : locale === "fr" ? "Audit annuel" : "Annual audit"}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-3">
                  <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
                    {locale === "es"
                      ? "Garantía de eliminación maestra y derechos de datos"
                      : locale === "fr"
                        ? "Garantie de suppression maître et droits sur les données"
                        : "Master Deletion & Data Subject Guarantee"}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--lx-muted)]">
                    {locale === "es"
                      ? "Cuando un superadministrador autorizado ejecuta una depuración maestra de estudiante o institución, todos los registros de Firestore, grabaciones y proyecciones se eliminan de forma verificable."
                      : locale === "fr"
                        ? "Lorsqu'un super-administrateur autorisé exécute une purge complète, tous les enregistrements Firestore, audios et projections sont supprimés de manière vérifiable."
                        : "When an authorized district superadmin executes a master student or tenant purge, all Firestore records, audio recordings, adaptation weights, and vector projections are permanently destroyed across all operational nodes with verifiable proof."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Feature Capabilities Section */}
      <section id="tenancy" className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="max-w-2xl space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-[.2em] text-[var(--lx-primary)]">
              {locale === "es"
                ? "CAPACIDADES EMPRESARIALES"
                : locale === "fr"
                  ? "CAPACITÉS ENTREPRISE"
                  : "ENTERPRISE CAPABILITIES"}
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-[var(--lx-ink)]">
              {locale === "es"
                ? "Diseñado para despliegues a escala distrital."
                : locale === "fr"
                  ? "Conçu pour le déploiement à l'échelle du district."
                  : "Engineered for district-scale deployment."}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--lx-muted)] font-medium">
              {locale === "es"
                ? "Cada producto de Lurexa —Learn, Coach, Teach y Studio— opera bajo gobernanza centralizada en Core, aislamiento de roles y telemetría en vivo."
                : locale === "fr"
                  ? "Chaque produit Lurexa — Learn, Coach, Teach et Studio — fonctionne sous gouvernance centralisée Core, isolation des rôles et télémétrie en direct."
                  : "Every Lurexa product—Learn, Coach, Teach, and Studio—operates under strict centralized Core governance, role isolation, and real-time telemetry."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {/* Feature 1 */}
            <div className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 space-y-4 shadow-2xs hover:border-[var(--lx-primary)]/50 transition">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lx-primary)]/12 text-2xl text-[var(--lx-primary)] border border-[var(--lx-primary)]/25">
                🏢
              </span>
              <h3 className="text-lg font-black text-[var(--lx-ink)]">
                {locale === "es" ? "Gestión multi-tenant" : locale === "fr" ? "Gestion multi-tenant" : "Multi-Tenant Management"}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--lx-muted)] font-medium">
                {locale === "es"
                  ? "Administra distritos escolares, asigna plazas de campus, cambia el estado institucional al instante y aísla directorios estudiantiles."
                  : locale === "fr"
                    ? "Administrez districts et campus, gérez les licences et isolez strictement les annuaires d'élèves."
                    : "Administer individual school districts, grant campus seat pools, toggle institution status instantly, and isolate student directories under strict domain boundaries."}
              </p>
            </div>

            {/* Feature 2 */}
            <div id="telemetry" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 space-y-4 shadow-2xs hover:border-[var(--lx-secondary)]/50 transition">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lx-info-surface)] text-2xl text-[var(--lx-info-text)] border border-[var(--lx-secondary)]/25">
                📊
              </span>
              <h3 className="text-lg font-black text-[var(--lx-ink)]">
                {locale === "es" ? "Telemetría Core y cuotas" : locale === "fr" ? "Télémétrie Core et quotas" : "Core Telemetry & Quotas"}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--lx-muted)] font-medium">
                {locale === "es"
                  ? "Instrumentación continua de inferencia IA de Lurexa Mind, presupuestos de tokens y latencia p95 sin estimaciones sintéticas."
                  : locale === "fr"
                    ? "Suivi continu de l'inférence IA Lurexa Mind, des budgets de jetons et de la latence p95 sans approximations."
                    : "Continuous instrumentation of Lurexa Mind AI inference, token budgets, p95 projection latency, and learning pipeline throughput with zero synthetic guesswork."}
              </p>
            </div>

            {/* Feature 3 */}
            <div id="rostering" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 space-y-4 shadow-2xs hover:border-emerald-500/50 transition">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lx-success-surface)] text-2xl text-[var(--lx-success-text)] border border-emerald-500/25">
                🔄
              </span>
              <h3 className="text-lg font-black text-[var(--lx-ink)]">
                {locale === "es" ? "Nóminas empresariales (SIS)" : locale === "fr" ? "Synchronisation SIS" : "Enterprise Rostering (SIS)"}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--lx-muted)] font-medium">
                {locale === "es"
                  ? "Sincronización con OneRoster v1.2, Google Classroom y feeds SIS distritales con provisión automática de roles e invitaciones."
                  : locale === "fr"
                    ? "Synchronisation OneRoster v1.2, Google Classroom et SIS avec attribution automatique des rôles et invitations."
                    : "Seamless synchronization with OneRoster v1.2, Google Classroom, and district SIS feeds with automatic role provision, invite token generation, and class roster verification."}
              </p>
            </div>

            {/* Feature 4 */}
            <div id="security" className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 space-y-4 shadow-2xs hover:border-rose-500/50 transition">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lx-destructive-surface)] text-2xl text-[var(--lx-destructive-text)] border border-rose-500/25">
                🗑️
              </span>
              <h3 className="text-lg font-black text-[var(--lx-ink)]">
                {locale === "es" ? "Privacidad y borrado maestro" : locale === "fr" ? "Confidentialité et suppression" : "Master Privacy & Deletion"}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--lx-muted)] font-medium">
                {locale === "es"
                  ? "Contratos LLM de cero retención, eliminación en cascada GDPR/FERPA y registros inmutables de procedencia."
                  : locale === "fr"
                    ? "Contrats LLM sans rétention, droit à l'oubli RGPD/FERPA en cascade et journaux cryptographiques immuables."
                    : "Zero-retention LLM privacy contracts, complete GDPR/FERPA right-to-be-forgotten cascading deletion, and immutable cryptographic provenance logs."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Bottom Enterprise Banner & Footer */}
      <section className="border-t border-[var(--lx-border)] bg-[var(--lx-canvas)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[32px] border border-[var(--lx-border)] bg-gradient-to-r from-[var(--lx-primary)]/10 via-[var(--lx-surface)] to-[var(--lx-secondary)]/10 p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-[var(--lx-card-shadow)]">
            <div className="space-y-3 text-center md:text-left">
              <h2 className="text-2xl sm:text-3xl font-black text-[var(--lx-ink)]">
                {locale === "es"
                  ? "¿Listo para gobernar el ecosistema de inglés de tu distrito?"
                  : locale === "fr"
                    ? "Prêt à gouverner l'écosystème d'anglais de votre district ?"
                    : "Ready to govern your district's English learning ecosystem?"}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--lx-muted)] font-medium max-w-xl">
                {locale === "es"
                  ? "Accede a la consola operativa, administra suscripciones institucionales, revisa telemetría en vivo o configura nóminas SIS."
                  : locale === "fr"
                    ? "Accédez à la console opérationnelle, gérez les licences, suivez la télémétrie ou configurez vos listes SIS."
                    : "Access the operational admin console, manage tenant subscriptions, review real-time telemetry, or configure district-wide SIS rosters."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href={consoleHref}
                className="rounded-xl bg-gradient-to-r from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 py-3 text-xs font-black text-white shadow-[var(--lx-card-shadow)] transition hover:brightness-110 active:scale-95"
              >
                {consoleLabel}
              </Link>
              <Link
                href="/profile"
                className="rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 py-3 text-xs font-black text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)]/40 hover:bg-[var(--lx-canvas)]"
              >
                {locale === "es"
                  ? "Perfil superadmin"
                  : locale === "fr"
                    ? "Profil super-admin"
                    : "Superadmin Profile"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <AdminRelatedExperiences />

      <section className="border-t border-[var(--lx-border)] bg-[var(--lx-canvas)] pb-16 pt-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <footer className="pt-8 flex flex-col gap-4 text-xs text-[var(--lx-muted)] font-medium">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ProductMark product="admin" size="sm" />
                <span>© {new Date().getFullYear()} Lurexa Learning Technologies. {t("common.allRightsReserved")}</span>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-[var(--lx-muted)]">
                <Link href="/dashboard" className="hover:text-[var(--lx-ink)] transition">
                  {locale === "es" ? "Consola" : locale === "fr" ? "Console" : "Console"}
                </Link>
                <Link href="/profile" className="hover:text-[var(--lx-ink)] transition">
                  {t("nav.profile")}
                </Link>
                <a href={getEcosystemUrl("learn")} className="hover:text-[var(--lx-ink)] transition">Lurexa Learn</a>
                <a href={getEcosystemUrl("coach")} className="hover:text-[var(--lx-ink)] transition">Lurexa Coach</a>
                <a href={getEcosystemUrl("teach")} className="hover:text-[var(--lx-ink)] transition">Lurexa Teach</a>
              </div>
            </div>
            <div className="flex justify-center border-t border-[var(--lx-border)] pt-4 sm:justify-end">
              <LegalFooter variant="inline" />
            </div>
          </footer>
        </div>
      </section>
      </main>
    </div>
  );
}
