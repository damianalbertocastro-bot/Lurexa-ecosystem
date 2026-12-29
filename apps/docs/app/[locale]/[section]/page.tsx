import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  SUPPORTED_LOCALE_CODES,
  buildLocaleAlternates,
  isSupportedLocale,
  localizePathname,
} from "@lurexa/i18n/server";
import { DocsShell } from "../../components/DocsShell";
import { getDocsBySection } from "../../../lib/docs-content";

const DOCS_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org";

const sections = {
  architecture: { title: "Architecture", eyebrow: "SYSTEM RESPONSIBILITY", description: "How Lurexa Core, Lurexa Mind, products, evidence, context, and trusted persistence fit together without duplicating responsibility.", responsibility: "Use this section before changing platform boundaries, persistence ownership, cross-product data contracts, learner/educator intelligence, or trust-sensitive services." },
  product: { title: "Product", eyebrow: "PRODUCT OWNERSHIP", description: "What each Lurexa product owns, what it must not absorb, and how current MVPs turn ecosystem strategy into concrete experience boundaries.", responsibility: "Use this section before adding a new product surface, moving a workflow between products, or interpreting a roadmap item as implementation scope." },
  curriculum: { title: "Curriculum", eyebrow: "LEARNING AUTHORITY", description: "The educational system behind Lurexa learning experiences: methodology, CEFR architecture, competencies, assessment, phonetics, conversation, and linguistic adaptation.", responsibility: "Use this section before designing lessons, assessment, progression, learner-facing recommendations, speaking practice, phonetics, or English-learning content." },
  engineering: { title: "Engineering", eyebrow: "IMPLEMENTATION DISCIPLINE", description: "Standards for turning the architecture into reliable software: coding, accessibility, AI development, reviews, branches, dependencies, errors, verification, and documentation quality.", responsibility: "Use this section while implementing, reviewing, deploying, or verifying repository changes." },
  governance: { title: "Governance", eyebrow: "CHANGE CONTROL", description: "How important decisions are reviewed, documented, superseded, and carried into future implementation without allowing repository context to fragment.", responsibility: "Use this section when changing architecture, source-of-truth documentation, review practices, or decision authority." },
  design: { title: "Design", eyebrow: "EXPERIENCE SYSTEM", description: "The shared Lurexa experience language: visual foundations, interaction quality, accessibility, learning UX, product identity, and patterns that keep products coherent without making them identical.", responsibility: "Use this section before creating or redesigning product interfaces, interaction patterns, navigation, learning experiences, or shared visual components." },
  legal: { title: "Legal", eyebrow: "LEGAL & POLICIES", description: "Public privacy, terms of service, and refund policies governing use of the Lurexa ecosystem.", responsibility: "Use this section to review user rights, data handling commitments, billing terms, and cancellation policies." },
} as const;

type SectionKey = keyof typeof sections;

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.flatMap((locale) =>
    Object.keys(sections).map((section) => ({ locale, section })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; section: string }>;
}): Promise<Metadata> {
  const { locale, section } = await params;
  if (!isSupportedLocale(locale) || !(section in sections)) return {};
  const definition = sections[section as SectionKey];
  const unlocalized = `/${section}`;

  const canonicalUrl = `${DOCS_ORIGIN}${localizePathname(locale, unlocalized)}`;

  return {
    title: definition.title,
    description: definition.description,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLocaleAlternates(DOCS_ORIGIN, unlocalized),
    },
    openGraph: {
      type: "website",
      siteName: "Lurexa Docs",
      locale,
      title: definition.title,
      description: definition.description,
      url: canonicalUrl,
    },
  };
}

export default async function LocalizedDocumentationSectionPage({
  params,
}: {
  params: Promise<{ locale: string; section: string }>;
}) {
  const { locale, section } = await params;
  if (!isSupportedLocale(locale) || !(section in sections)) notFound();
  const definition = sections[section as SectionKey];
  const docs = getDocsBySection(definition.title);

  return (
    <DocsShell active={definition.title}>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1480px] px-5 py-12 sm:px-8 sm:py-16">
        <section className="grid gap-8 lg:grid-cols-[1fr_.72fr] lg:items-end">
          <div>
            <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">{definition.eyebrow}</p>
            <h1 className="mt-3 text-5xl font-black tracking-[-.065em] sm:text-6xl">{definition.title}</h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-[var(--lx-muted)]">{definition.description}</p>
          </div>
          <aside className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[0_12px_30px_rgba(32,52,128,.055)]">
            <p className="text-[10px] font-extrabold tracking-[.16em] text-[var(--lx-muted)]">WHEN TO USE THIS DOMAIN</p>
            <p className="mt-3 text-sm leading-7 text-[var(--lx-muted)]">{definition.responsibility}</p>
          </aside>
        </section>

        <section className="mt-12 grid gap-5 lg:grid-cols-[.72fr_1.28fr]">
          <aside className="h-fit rounded-[28px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] lg:sticky lg:top-28">
            <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">PUBLIC DOCUMENTATION</p>
            <h2 className="mt-3 text-2xl font-black tracking-[-.04em] text-[var(--lx-ink)]">Curated guides approved for public access.</h2>
            <p className="mt-4 text-sm leading-7 text-[var(--lx-muted)]">
              This portal publishes selected architecture overviews, product boundaries, pedagogy, design standards, and legal policies. Operational runbooks, security internals, and internal commercial specs remain private.
            </p>
            <Link
              href={localizePathname(locale, "/search")}
              className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-4 text-sm font-extrabold text-white shadow-md transition hover:opacity-95"
            >
              Search public Docs →
            </Link>
          </aside>
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">PUBLISHED GUIDES</p>
                <h2 className="mt-2 text-3xl font-black tracking-[-.045em] text-[var(--lx-ink)]">Approved public documents</h2>
              </div>
              <span className="rounded-full bg-[var(--lx-surface)] border border-[var(--lx-border)] px-3 py-1.5 text-xs font-extrabold text-[var(--lx-primary)]">
                {docs.length} document{docs.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="mt-5 space-y-3">
              {docs.map((doc, index) => (
                <Link
                  key={doc.relativePath}
                  href={localizePathname(locale, doc.href)}
                  className="group block rounded-[22px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--lx-primary)]/50 hover:shadow-[0_14px_30px_rgba(32,52,128,.07)]"
                >
                  <div className="flex gap-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--lx-canvas)] text-xs font-black text-[var(--lx-primary)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-base font-black">{doc.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--lx-muted)]">{doc.excerpt}</p>
                      <span className="mt-3 inline-flex text-sm font-extrabold text-[var(--lx-secondary)]">Read document →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </DocsShell>
  );
}
