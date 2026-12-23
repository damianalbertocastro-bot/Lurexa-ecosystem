# Lurexa Docs Web

`apps/docs` is the web experience over the Lurexa ecosystem documentation. The repository-level `Docs/` directory remains the only canonical documentation source.

## Core rule

Do not copy canonical Markdown into `apps/docs` to make a web page. Instead, `scripts/generate-docs-bundle.mjs` generates the gitignored `lib/generated-docs.mjs` bundle at build time strictly from the explicit deny-by-default allowlist in `lib/public-docs-allowlist.mjs`.

Internal engineering runbooks, environment variable matrices, deployment topology, superadmin procedures, commercial strategy/payroll docs, linguistic error corpora, lesson blueprints, and root agent directives remain private in the repository and are never bundled into the public Worker.

## Documentation domains

- Architecture
- Product
- Curriculum
- Engineering
- Governance
- Design
- Legal

The site must not invent a competing hierarchy or silently reconcile conflicting source files. Source-of-truth precedence remains governed by `AGENTS.md`, `Docs/00-Lurexa-Bible.md`, explicit newer decisions, and the applicable detailed specifications.

## Public allowlist content system

`lib/public-docs-allowlist.mjs` exports `PUBLIC_DOCS_ALLOWLIST` and `PUBLIC_DOC_SECTIONS`.

`scripts/generate-docs-bundle.mjs` reads only allowlisted Markdown files from `Docs/`, validates that each path exists and does not escape `Docs/`, creates stable URL slugs, extracts titles/excerpts/headings, and writes `lib/generated-docs.mjs` (gitignored).

`lib/docs-content.ts` queries that generated bundle without runtime `node:fs` or `node:path` imports so it runs cleanly on Cloudflare Workers.

`app/[locale]/docs/[...slug]/page.tsx` renders allowlisted documents.

Example:

```text
Docs/Architecture/Learner Model Architecture.md
        ↓
/en/docs/architecture/learner-model-architecture
```

`app/[locale]/search/page.tsx` searches titles and Markdown content strictly across allowlisted public documents.

The Markdown presentation layer escapes raw HTML before rendering and supports headings/deep links, paragraphs, lists, blockquotes, fenced code, tables, inline emphasis/code, and links. Links pointing to excluded internal Markdown files render as muted plain text instead of dead anchors.

## Deployment

`apps/docs` builds via OpenNext for Cloudflare Workers using the build-time generated `lib/generated-docs.mjs` bundle. Only the allowlisted public documents ship in the deployed Worker.

## Design direction

Lurexa Docs is a first-class ecosystem experience and uses the shared Lurexa master mark, navy/violet/blue/cyan visual family, responsive navigation, accessible focus states, reduced-motion behavior, readable long-form typography, and document table-of-contents navigation.

## Routes

- `/[locale]` — documentation home and source-of-truth orientation
- `/[locale]/architecture`
- `/[locale]/product`
- `/[locale]/curriculum`
- `/[locale]/engineering`
- `/[locale]/governance`
- `/[locale]/design`
- `/[locale]/legal`
- `/[locale]/search?q=...` — full-text search across public allowlisted guides
- `/[locale]/docs/[...slug]` — public Markdown document renderer

## Local development

From repository root:

```bash
pnpm --filter docs dev
```

Before merge:

```bash
pnpm --filter docs check-types
pnpm --filter docs lint
pnpm --filter docs build
```

Repository CI uses a frozen pnpm lockfile. Never weaken that check to work around a stale workspace lock; regenerate and commit `pnpm-lock.yaml` with `pnpm install` when workspace dependencies change.
