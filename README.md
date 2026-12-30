# Lurexa Ecosystem

Lurexa is the product and technology ecosystem developed by **Lurexa Learning Technologies**.

The company is building an intelligent, accessible and adaptive EdTech ecosystem rather than a single LMS.

```text
Lurexa Learning Technologies
│
├── Shared ecosystem layers
│   ├── Lurexa Core   trusted platform, identity, authorization, persistence and records
│   └── Lurexa Mind   learning intelligence, interpretation, adaptation and AI
│
├── Six sibling products
│   ├── Lurexa Learn
│   ├── Lurexa Coach
│   ├── Lurexa Teach
│   ├── Lurexa Admin
│   ├── Lurexa Insight
│   └── Lurexa Studio
│
└── Institutional shell
    └── Lurexa Campus
```

> **One learner. One evolving model. Every Lurexa experience adapts around it.**

Core owns trusted state and authorization. Mind interprets authorized evidence but does not become the system of record. Products compose Core and Mind capabilities rather than duplicating learner truth. Campus orchestrates an institutional experience without becoming a seventh sibling product.

## Workspace layout

This repository is a TypeScript monorepo using pnpm and Turborepo.

```text
apps/
  web/              Lurexa Learning Technologies ecosystem landing site (lurexa.org)
  learn-web/        Lurexa Learn learner application + Learn Teacher Workspace (learn.lurexa.org)
  coach-web/        Lurexa Coach standalone speaking/pronunciation product (coach.lurexa.org)
  teach-web/        Lurexa Teach professional-development product (teach.lurexa.org)
  admin-portal/     Lurexa Admin governance/operations portal (admin.lurexa.org)
  insight-web/      Lurexa Insight institutional & cohort analytics product (insight.lurexa.org)
  studio-web/       Lurexa Studio governed curriculum authoring studio (studio.lurexa.org)
  docs/             Lurexa public allowlisted documentation site (docs.lurexa.org)
  mobile/           Lurexa Learn Expo/React Native surface (frozen until post-revenue)
packages/
  backend/          shared client-safe services plus explicit server-only subpaths
  config/           shared application, domain and product configuration
  i18n/             shared EN/ES/FR localization catalogs
  sdk/              shared SDK contract layer
  tokens/           design tokens
  types/            shared TypeScript domain contracts
  ui/               shared UI component library
  utils/            shared utilities
```

`bootstrap/`, `turbo/`, and `utilities/` contain repository tooling. The root owns the single `pnpm-lock.yaml`.

Package names are implementation boundaries, not branding. Do not create giant `core` or `mind` packages merely to mirror product language; move responsibilities only when import graphs and ownership justify it.

## Product ownership

### Lurexa Learn

Primary learner product. Learn owns curriculum delivery, learner progress, and its embedded Teacher Workspace for class/course/student operations.

### Lurexa Coach

Standalone first-class product at `apps/coach-web`. Coach owns speaking, pronunciation, fluency and professional-language practice. Learn and Teach launch Coach through governed Product Bridges; neither owns a second Coach implementation.

### Lurexa Teach

Professional-development product for educators and teachers-to-be. Teach owns educator-as-learner growth, methodology, professional competencies, reflection and credentials. It does not own student roster/course operations.

### Lurexa Admin

Governance and institutional operations product (`apps/admin-portal`). Current deployed scope includes manual grants, educator qualification/teaching-authorization governance, billing ops, and payroll ledger. Institutional governance (`/institutions/[organizationId]`) awaits merge of draft PR #145.

### Lurexa Insight

Standalone sibling analytics/intelligence product (`apps/insight-web`, `insight.lurexa.org`) consuming governed Core analytics APIs and Phonemic Heatmaps. Learn Teacher Insights remain an instructional Learn feature.

### Lurexa Studio

Standalone sibling authoring product (`apps/studio-web`, `studio.lurexa.org`) with Firestore `studio-knowledge-objects`, CEFR/accent linting, and Mind Copilot. Core Learn/Coach/Tracks curricula remain TypeScript-authored until post-Wave-2.

### Lurexa Campus

Institutional orchestration shell, structurally different from the six sibling products. Strictly deferred out of v2.0 (planned inside `apps/admin-portal`; no standalone `apps/campus-web` Worker). The current representative Campus page at `apps/learn-web/app/campus/page.tsx` is a prototype and does not make live institution, SSO, entitlement, enrollment or analytics claims.

## Requirements

- Node.js 24.x
- pnpm 10.3.0

```bash
pnpm install --frozen-lockfile
```

## Common commands

```bash
pnpm dev                     # Start learn-web
pnpm build                   # Build workspace apps/packages that expose build scripts
pnpm lint                    # Run workspace linting
pnpm check-types             # Run workspace TypeScript checks
pnpm test                    # Run package test scripts
pnpm verify:local            # Broad local architecture/quality verification
pnpm verify:phase0           # Phase 0 Learn dependency lint/type/build gate
pnpm firebase:emulators      # Start Auth + Firestore emulators
pnpm --filter learn-web dev
pnpm --filter @lurexa/coach-web dev
pnpm --filter @lurexa/teach-web dev
```

## Architecture rules

- Core owns trusted platform foundations and authoritative operational state.
- Mind owns interpretation/intelligence over explicitly authorized evidence; it does not grant authority or own canonical persistence.
- Products may consume Core and Mind capabilities; platform capabilities must not depend on product applications.
- Maintain one persistent cross-product Learner Model with purpose/role-scoped projections.
- Learn Teacher Workspace belongs to Learn; Teach is professional development.
- Coach is a standalone product and cross-product practice destination.
- Campus is an institutional shell, not a sibling product owner.
- Prototype UI must never represent fabricated/demo/local state as production truth.
- UI components must not perform authoritative Firestore mutations directly.
- Avoid direct product-to-model-provider coupling where shared Mind/server capabilities own the boundary.
- Use shared design tokens/components unless a product-specific personality intentionally extends the shared grammar.

See `Docs/00-Lurexa-Bible.md`, `Docs/Architecture/Capability Architecture.md`, and `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md`.

## Maturity and roadmap truth

A page, contract or checked roadmap item does not by itself mean a product is production-ready.

The repository uses these maturity states:

**Concept → Architecture → Prototype → Contract implemented → MVP implemented → Verified → Deployed → Production ready**

`Docs/Engineering/REPOSITORY_MATURITY_STATUS.md` is the operational maturity reference. `ROADMAP.md` is the single public-safe operational Source of Truth execution plan and must use those states for phase-level claims.

## Deployment and automation

`deployment/products.json` declares the 8 Cloudflare Workers deployment topology (`@opennextjs/cloudflare`; Vercel is retired). Its status fields are repository intent, not proof of live external health by themselves.

All 8 web surfaces deploy to Cloudflare Workers (`lurexa-web`, `lurexa-learn`, `lurexa-coach`, `lurexa-teach`, `lurexa-admin`, `lurexa-insight`, `lurexa-studio`, `lurexa-docs`). `apps/mobile` is a non-Worker client frozen until post-revenue. Future Campus is planned inside `apps/admin-portal`.

GitHub Actions use Node 24 and pnpm 10.3.0. The protected `main` branch requires pull requests and the `Verify Foundation & Build` status check, requires the branch to be current before merge, requires review-thread resolution, and blocks deletion/force pushes through the active repository ruleset.

External Cloudflare Worker/domain health is reconciled via `.github/workflows/deploy.yml` and `pnpm verify:cloudflare`.

## Environment

Local configuration belongs in `.env.local` and remains excluded from version control. Firebase browser configuration uses `NEXT_PUBLIC_FIREBASE_*`; trusted server-side Core routes require server-only credentials such as `FIREBASE_SERVICE_ACCOUNT_JSON` and `GEMINI_API_KEY` outside emulator usage.

Never expose server credentials through `NEXT_PUBLIC_` variables or commit secrets. Repository hygiene CI rejects tracked live environment/temp credential artifacts and `*.private.md` private operational docs.

## Current execution focus

The current priority is **P0 Wave 1 pre-launch hardening, Dominican Republic Rail 1 (DR Bank Transfer) commercial activation, and provider-agnostic Global MoR cutover** — not speculative feature expansion.

See [ROADMAP.md](ROADMAP.md) for the single unified operational execution plan and promotion gates.
