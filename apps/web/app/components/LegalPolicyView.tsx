"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@lurexa/i18n";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { ThemeToggle } from "@lurexa/ui/ThemeToggle";
import { Badge } from "@lurexa/ui/Badge";
import {
  LEGAL_OPERATOR,
  getLegalPolicy,
  type LegalLocale,
  type LegalPolicySlug,
} from "../../lib/legal-policies";

export interface LegalPolicyViewProps {
  slug: LegalPolicySlug;
  legalAddressEn: string;
  legalAddressEs: string;
}

const POLICY_TABS: ReadonlyArray<{
  slug: LegalPolicySlug;
  href: string;
  labelEn: string;
  labelEs: string;
}> = [
  { slug: "terms", href: "/terms", labelEn: "Terms of Service", labelEs: "Términos de Servicio" },
  { slug: "privacy", href: "/privacy", labelEn: "Privacy Policy", labelEs: "Política de Privacidad" },
  { slug: "refund-policy", href: "/refund-policy", labelEn: "Refund Policy", labelEs: "Política de Reembolsos" },
];

export function LegalPolicyView({
  slug,
  legalAddressEn,
  legalAddressEs,
}: LegalPolicyViewProps) {
  const { locale: ecosystemLocale, setLocale } = useI18n();
  // Default to English on initial SSR render so automated crawlers always receive canonical English HTTP 200 HTML.
  const [lang, setLang] = useState<LegalLocale>("en");
  const [hasManuallySelected, setHasManuallySelected] = useState(false);

  useEffect(() => {
    if (hasManuallySelected) return;
    if (ecosystemLocale === "es") {
      setLang("es");
    } else if (ecosystemLocale === "en") {
      setLang("en");
    }
  }, [ecosystemLocale, hasManuallySelected]);

  const handleLanguageChange = (next: LegalLocale) => {
    setHasManuallySelected(true);
    setLang(next);
    setLocale(next);
  };

  const doc = getLegalPolicy(slug, lang);
  const resolvedAddress = lang === "es" ? legalAddressEs : legalAddressEn;
  const isEs = lang === "es";

  return (
    <div className="min-h-screen bg-[var(--lx-canvas)] text-[var(--lx-ink)] print:bg-white print:text-black">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--lx-border)] bg-[var(--lx-surface)]/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-xl font-extrabold tracking-tight text-[var(--lx-ink)] transition hover:opacity-85"
              aria-label="Lurexa home"
            >
              <MasterMark compact size="sm" />
              <span className="text-base font-black">Lurexa</span>
            </Link>
            <span className="hidden text-xs font-semibold text-[var(--lx-muted)] sm:inline" aria-hidden="true">
              /
            </span>
            <span className="hidden text-xs font-bold uppercase tracking-wider text-[var(--lx-primary)] sm:inline">
              {isEs ? "Centro Legal" : "Legal Center"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Instant EN / ES Switcher */}
            <div
              role="group"
              aria-label={isEs ? "Idioma del documento legal" : "Legal policy language"}
              className="inline-flex items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-1"
            >
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => handleLanguageChange("en")}
                className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                  lang === "en"
                    ? "bg-[var(--lx-primary)] text-white shadow-xs"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={lang === "es"}
                onClick={() => handleLanguageChange("es")}
                className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                  lang === "es"
                    ? "bg-[var(--lx-primary)] text-white shadow-xs"
                    : "text-[var(--lx-muted)] hover:text-[var(--lx-ink)]"
                }`}
              >
                Español
              </button>
            </div>

            <ThemeToggle className="h-9 w-9 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)]" />

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden items-center gap-1.5 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-2 text-xs font-bold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)] sm:inline-flex"
            >
              {isEs ? "Imprimir" : "Print"}
            </button>
          </div>
        </div>

        {/* Policy Navigation Tabs */}
        <nav
          aria-label={isEs ? "Documentos legales de Lurexa" : "Lurexa legal policies"}
          className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto border-t border-[var(--lx-border)]/70 px-5 py-2.5 sm:px-8"
        >
          {POLICY_TABS.map((tab) => {
            const active = tab.slug === slug;
            return (
              <Link
                key={tab.slug}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? "bg-[var(--lx-primary)]/12 text-[var(--lx-primary)] ring-1 ring-[var(--lx-primary)]/30"
                    : "text-[var(--lx-muted)] hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)]"
                }`}
              >
                {isEs ? tab.labelEs : tab.labelEn}
              </Link>
            );
          })}
          <a
            href={`mailto:${LEGAL_OPERATOR.supportEmail}`}
            className="ml-auto shrink-0 text-xs font-bold text-[var(--lx-secondary)] hover:underline"
          >
            {LEGAL_OPERATOR.supportEmail}
          </a>
        </nav>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14 print:max-w-none print:p-0">
        {/* Document Header Card */}
        <section className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[var(--lx-card-shadow)] sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="info">{isEs ? "Documento Oficial de Lurexa" : "Official Lurexa Policy"}</Badge>
            <Badge variant="default">
              {doc.effectiveDateLabel}: {doc.effectiveDate}
            </Badge>
          </div>

          <h1 className="mt-4 text-3xl font-black tracking-tight text-[var(--lx-ink)] sm:text-4xl">
            {doc.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--lx-muted)] sm:text-base">
            {doc.subtitle}
          </p>

          {/* Operator Metadata Grid */}
          <dl className="mt-6 grid gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 text-xs sm:grid-cols-3 sm:p-5 print:border-slate-300 print:bg-white">
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">
                {doc.operatorLabel}
              </dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)]">{doc.operatorValue}</dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">
                {isEs ? "Domicilio Legal" : "Legal Location"}
              </dt>
              <dd className="mt-1 font-bold text-[var(--lx-ink)]">{resolvedAddress}</dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wider text-[var(--lx-muted)]">
                {doc.contactLabel}
              </dt>
              <dd className="mt-1 font-bold">
                <a
                  href={`mailto:${doc.contactEmail}`}
                  className="text-[var(--lx-primary)] underline decoration-[var(--lx-primary)]/40 underline-offset-2 hover:decoration-[var(--lx-primary)]"
                >
                  {doc.contactEmail}
                </a>
              </dd>
            </div>
          </dl>

          {/* Key Highlights */}
          <div className="mt-6 rounded-2xl border border-[var(--lx-primary)]/20 bg-[var(--lx-primary)]/5 p-5 print:border-slate-300 print:bg-white">
            <h2 className="text-xs font-black uppercase tracking-wider text-[var(--lx-primary)]">
              {isEs ? "Resumen Ejecutivo" : "Key Highlights"}
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--lx-ink)]">
              {doc.summaryPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-0.5 shrink-0 font-black text-[var(--lx-primary)]" aria-hidden="true">
                    •
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Jump Table of Contents */}
          <nav
            aria-label={isEs ? "Índice de secciones" : "Table of contents"}
            className="mt-6 border-t border-[var(--lx-border)] pt-5 print:hidden"
          >
            <p className="text-[11px] font-black uppercase tracking-wider text-[var(--lx-muted)]">
              {isEs ? "En esta página" : "On this page"}
            </p>
            <ol className="mt-2.5 flex flex-wrap gap-2">
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="inline-block rounded-lg border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--lx-ink)] transition hover:border-[var(--lx-primary)] hover:text-[var(--lx-primary)]"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </section>

        {/* Policy Body Sections */}
        <article className="mt-8 space-y-6 print:mt-6">
          {doc.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-32 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-xs sm:p-8 print:break-inside-avoid print:rounded-none print:border-0 print:border-b print:border-slate-200 print:p-0 print:pb-5 print:shadow-none"
            >
              <h2 className="text-xl font-black tracking-tight text-[var(--lx-ink)] sm:text-2xl">
                {section.heading}
              </h2>

              <div className="mt-4 space-y-4 text-sm leading-7 text-[var(--lx-ink)]/90 sm:text-[15px]">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              {section.bullets && section.bullets.length > 0 ? (
                <ul className="mt-4 space-y-3 border-l-2 border-[var(--lx-primary)]/30 pl-4 text-sm leading-7 text-[var(--lx-ink)]/90 sm:text-[15px]">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="leading-7">
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}

              {section.table ? (
                <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--lx-border)]">
                  <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[var(--lx-border)] bg-[var(--lx-canvas)]">
                        {section.table.headers.map((header) => (
                          <th
                            key={header}
                            scope="col"
                            className="px-4 py-3 font-black uppercase tracking-wider text-[var(--lx-muted)]"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--lx-border)]">
                      {section.table.rows.map((row) => (
                        <tr key={row.provider} className="align-top">
                          <td className="px-4 py-3.5 font-extrabold text-[var(--lx-ink)]">
                            {row.provider}
                          </td>
                          <td className="px-4 py-3.5 text-[var(--lx-ink)]/90">{row.services}</td>
                          <td className="px-4 py-3.5 text-[var(--lx-muted)]">{row.purpose}</td>
                          <td className="px-4 py-3.5 font-semibold text-[var(--lx-muted)]">
                            {row.region}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ))}
        </article>

        {/* Footer */}
        <footer className="mt-10 rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-xs text-[var(--lx-muted)] sm:p-8 print:mt-8 print:border-0 print:border-t print:border-slate-300 print:px-0">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="font-extrabold text-[var(--lx-ink)]">
                © 2026 {LEGAL_OPERATOR.brandName} ({LEGAL_OPERATOR.legalName})
              </p>
              <p>{resolvedAddress}</p>
            </div>
            <nav
              aria-label={isEs ? "Enlaces legales" : "Legal links"}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 font-bold"
            >
              <Link href="/terms" className="transition hover:text-[var(--lx-primary)] hover:underline">
                {isEs ? "Términos de Servicio" : "Terms of Service"}
              </Link>
              <Link href="/privacy" className="transition hover:text-[var(--lx-primary)] hover:underline">
                {isEs ? "Política de Privacidad" : "Privacy Policy"}
              </Link>
              <Link href="/refund-policy" className="transition hover:text-[var(--lx-primary)] hover:underline">
                {isEs ? "Política de Reembolsos" : "Refund Policy"}
              </Link>
              <a
                href={`mailto:${LEGAL_OPERATOR.supportEmail}`}
                className="transition hover:text-[var(--lx-primary)] hover:underline"
              >
                {LEGAL_OPERATOR.supportEmail}
              </a>
            </nav>
          </div>
        </footer>
      </main>
    </div>
  );
}
