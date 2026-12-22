import { GENERATED_DOCS } from "./generated-docs.mjs";

export type CanonicalDoc = {
  slug: string[];
  href: string;
  title: string;
  section: string;
  relativePath: string;
  content: string;
  excerpt: string;
  headings: Array<{ level: number; text: string; id: string }>;
};

const slugify = (value: string) => value
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

function stripMarkdown(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[>*_~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveRelativeDocsPath(currentRelativePath: string, rawTarget: string): string | null {
  const normalizedCurrent = currentRelativePath.replaceAll("\\", "/").replace(/^\/+/, "").replace(/^Docs\//, "");
  const decodedTarget = safeDecodeURIComponent(rawTarget).replaceAll("\\", "/");
  const dirParts = decodedTarget.startsWith("/")
    ? []
    : normalizedCurrent.split("/").slice(0, -1).filter(Boolean);
  const rawParts = decodedTarget.replace(/^\/+/, "").split("/");
  const resolved = [...dirParts];

  for (const part of rawParts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (resolved.length === 0) return null;
      resolved.pop();
      continue;
    }
    resolved.push(part);
  }

  return resolved.length ? resolved.join("/") : null;
}

export function getAllDocs(): CanonicalDoc[] {
  return GENERATED_DOCS;
}

export function getDocBySlug(slug: string[]): CanonicalDoc | null {
  const key = slug.join("/").toLowerCase();
  return getAllDocs().find((doc) => doc.slug.join("/") === key) ?? null;
}

export function getDocsBySection(section: string): CanonicalDoc[] {
  const normalized = slugify(section);
  return getAllDocs().filter((doc) => slugify(doc.section) === normalized);
}

export type DocsSearchResult = CanonicalDoc & { score: number; matchExcerpt: string };

export function searchDocs(query: string): DocsSearchResult[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];

  return getAllDocs()
    .map((doc) => {
      const title = doc.title.toLowerCase();
      const path = doc.relativePath.toLowerCase();
      const content = stripMarkdown(doc.content).toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (title.includes(term)) score += 12;
        if (path.includes(term)) score += 6;
        const contentMatches = content.split(term).length - 1;
        score += Math.min(contentMatches, 8);
      }
      const firstTerm = terms.find((term) => content.includes(term));
      let matchExcerpt = doc.excerpt;
      if (firstTerm) {
        const index = content.indexOf(firstTerm);
        const start = Math.max(0, index - 100);
        const end = Math.min(content.length, index + firstTerm.length + 180);
        matchExcerpt = `${start > 0 ? "…" : ""}${content.slice(start, end).trim()}${end < content.length ? "…" : ""}`;
      }
      return { ...doc, score, matchExcerpt };
    })
    .filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, 40);
}

export function resolveCanonicalMarkdownHref(currentRelativePath: string, href: string): string {
  if (!href || href.startsWith("//")) return "#";
  if (href.startsWith("#") || /^https?:\/\//i.test(href) || href.startsWith("mailto:")) return href;
  if (!href.toLowerCase().includes(".md")) return href;

  const hashIndex = href.indexOf("#");
  const rawTarget = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
  const targetRelative = resolveRelativeDocsPath(currentRelativePath, rawTarget);
  if (!targetRelative) return href;

  const target = getAllDocs().find((doc) => doc.relativePath === `Docs/${targetRelative}`);
  return target ? `${target.href}${hash}` : href;
}
