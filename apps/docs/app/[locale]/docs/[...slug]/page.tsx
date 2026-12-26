import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  SUPPORTED_LOCALE_CODES,
  buildLocaleAlternates,
  isSupportedLocale,
  localizePathname,
} from "@lurexa/i18n/server";
import { DocsShell } from "../../../components/DocsShell";
import { MarkdownDocument } from "../../../components/MarkdownDocument";
import { getAllDocs, getDocBySlug } from "../../../../lib/docs-content";
import { PUBLIC_DOC_SECTIONS } from "../../../../lib/public-docs-allowlist.mjs";

const DOCS_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org";
const PUBLIC_SECTIONS = new Set<string>(PUBLIC_DOC_SECTIONS);

export const dynamicParams = false;

export function generateStaticParams() {
  const allDocs = getAllDocs();
  return SUPPORTED_LOCALE_CODES.flatMap((locale) =>
    allDocs.map((doc) => ({ locale, slug: doc.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale)) return {};
  const doc = getDocBySlug(slug);
  if (!doc) return { title: "Document not found" };

  const canonicalUrl = `${DOCS_ORIGIN}${localizePathname(locale, doc.href)}`;

  return {
    title: doc.title,
    description: doc.excerpt,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLocaleAlternates(DOCS_ORIGIN, doc.href),
    },
    openGraph: {
      type: "article",
      siteName: "Lurexa Docs",
      locale,
      title: doc.title,
      description: doc.excerpt,
      url: canonicalUrl,
    },
  };
}

export default async function LocalizedCanonicalDocumentPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const doc = getDocBySlug(slug);
  if (!doc) notFound();
  const normalizedSection = doc.section.toLowerCase();
  const sectionHref = localizePathname(
    locale,
    PUBLIC_SECTIONS.has(normalizedSection) ? `/${normalizedSection}` : "/",
  );

  return (
    <DocsShell active={doc.section}>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1480px] px-5 py-9 sm:px-8 sm:py-12">
        <div className="grid gap-8 xl:grid-cols-[240px_minmax(0,1fr)_260px]">
          <aside className="hidden xl:block">
            <div className="sticky top-28 rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[0_10px_28px_rgba(32,52,128,.05)]">
              <p className="text-[10px] font-extrabold tracking-[.16em] text-[var(--lx-muted)]">DOCUMENT SECTION</p>
              <p className="mt-2 text-sm font-black text-[var(--lx-ink)]">{doc.section}</p>
              <p className="mt-1 text-xs font-medium leading-5 text-[var(--lx-muted)]">Published public documentation</p>
              <Link href={sectionHref} className="mt-5 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-secondary)]">
                ← {doc.section}
              </Link>
              <Link href={localizePathname(locale, "/search")} className="mt-1 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-primary)]">
                Search Docs →
              </Link>
            </div>
          </aside>

          <section className="min-w-0">
            <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--lx-muted)]">
              <Link href={localizePathname(locale, "/")} className="hover:text-[var(--lx-secondary)]">Docs</Link>
              <span>/</span>
              <Link href={sectionHref} className="hover:text-[var(--lx-secondary)]">{doc.section}</Link>
              <span>/</span>
              <span className="text-[var(--lx-muted)]">{doc.title}</span>
            </div>
            <div className="rounded-[30px] border border-[var(--lx-border)] bg-[var(--lx-surface)] px-6 py-8 shadow-[0_16px_40px_rgba(32,52,128,.055)] sm:px-9 sm:py-10">
              <MarkdownDocument content={doc.content} relativePath={doc.relativePath} locale={locale} />
            </div>
          </section>

          <aside className="hidden xl:block">
            <div className="sticky top-28">
              <p className="text-[10px] font-extrabold tracking-[.16em] text-[var(--lx-muted)]">ON THIS PAGE</p>
              <nav className="mt-4 space-y-1" aria-label="Document headings">
                {doc.headings
                  .filter((heading) => heading.level <= 3)
                  .slice(0, 24)
                  .map((heading) => (
                    <a
                      key={heading.id}
                      href={`#${heading.id}`}
                      className={`block rounded-lg py-1.5 text-xs font-bold leading-5 text-[var(--lx-muted)] hover:text-[var(--lx-secondary)] ${
                        heading.level === 3 ? "pl-4" : heading.level === 2 ? "pl-2" : ""
                      }`}
                    >
                      {heading.text}
                    </a>
                  ))}
              </nav>
            </div>
          </aside>
        </div>
      </main>
    </DocsShell>
  );
}
