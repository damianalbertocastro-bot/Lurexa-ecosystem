# Lurexa Repository Maturity Status

Updated: 2026-12-28

This document is the operational maturity truth model for the Lurexa repository. Active execution sequencing lives in root [`ROADMAP.md`](../../ROADMAP.md).

## Maturity vocabulary

Every product, surface, capability, or program should use the highest state it can actually prove:

1. **Concept** — direction or product intent exists, but no governed implementation is claimed.
2. **Architecture** — ownership, contracts, boundaries, and intended topology are defined.
3. **Prototype** — useful implementation exists for validation or reference, but may use representative/local/demo behavior and is not production truth.
4. **Contract implemented** — governed types/services/interfaces exist and are verified, but a complete end-user MVP is not implied.
5. **MVP implemented** — the intended MVP flow exists in repository code.
6. **Verified** — the implemented scope passes the repository's relevant automated quality/security/architecture gates.
7. **Deployed** — a dedicated intended runtime/deployment exists and is reachable in the target environment.
8. **Production ready** — deployment, operational ownership, security, monitoring, data governance, acceptance testing, live paying adoption, and truthful UX are all complete for the stated scope.

A lower maturity state is not a failure. It is an accurate statement of what is ready to depend on.

## Current ecosystem maturity

| Area | Structural role | Current maturity | Evidence / limitation |
| --- | --- | --- | --- |
| Lurexa Core | Shared trusted platform layer | Verified baseline | Auth, RBAC, append-only evidence, atomic quotas, billing entitlements, and Calendar Bridge verified in repo; PR #145 institutional management & full Auth/Firestore emulator coverage pending. |
| Lurexa Mind | Shared intelligence layer | Verified baseline | Storage-free interpretation, Thinking Bubbles (`mindSuggestions[]`), and Dominican L1 rules exist; Direct-Gemini code default, EN/ES guardrails, and golden `es-DO` evals pending. |
| Lurexa Learn | Sibling product | Deployed | Cloudflare Worker (`learn.lurexa.org`) deployed via OpenNext; A1–C2 runner, 6 Career Tracks (36 modules), Teacher Workspace, and PWA offline sync exist. Requires `ROADMAP.md` Step 1 hardening and Wave 1 empirical validation before `Production ready`. |
| Lurexa Coach | Sibling product | Deployed | Standalone Cloudflare Worker (`coach.lurexa.org`) deployed; 84 speaking packs + gated Gemini Live token endpoint. Requires REST TTS migration, R2 caching, and actual-duration Live metering before `Production ready`. |
| Lurexa Teach | Sibling product | Deployed | Standalone Cloudflare Worker (`teach.lurexa.org`) deployed; 6 interactive courses, AI Classroom Simulator, and T1 capstone UI. Requires rubric-grounded capstone scoring and dual-axis `TCH.*` alignment before `Production ready`. |
| Lurexa Admin | Sibling product | Deployed | Standalone Cloudflare Worker (`admin.lurexa.org`) deployed; manual DR grants, educator governance, billing ops, and payroll ledger exist. `/institutions/[organizationId]` awaits merge of draft PR #145. |
| Lurexa Insight | Sibling product | Deployed | Standalone Cloudflare Worker (`insight.lurexa.org`) deployed; cohort analytics and Phonemic Heatmaps wired to Core APIs. Awaits live Wave 1 cohort data and privacy-threshold calibration. |
| Lurexa Studio | Sibling product | Deployed | Standalone Cloudflare Worker (`studio.lurexa.org`) deployed; Firestore `studio-knowledge-objects`, CEFR/accent linter, and Mind Copilot. Core Learn/Coach/Tracks remain TypeScript-authored. |
| Marketing Gateway | Public gateway surface | Deployed | Cloudflare Worker (`lurexa.org`) deployed; 3-tab PPP pricing, bilingual legal policies, MoR-compliant copy guard, and 6-product showcase. |
| Lurexa Docs | Documentation surface | Deployed | Cloudflare Worker (`docs.lurexa.org`) deployed with deny-by-default public allowlist (`apps/docs/lib/public-docs-allowlist.mjs`). |
| Lurexa Campus | Institutional shell | Architecture / representative prototype | Campus is not a seventh sibling product and is strictly deferred out of v2.0 (planned inside `apps/admin-portal`, no standalone `apps/campus-web`). Only a labeled non-live prototype exists at `apps/learn-web/app/campus/page.tsx`. |
| Lurexa Marketplace | Future concept/capability | Concept / deferred | Transactions, receipts, payouts, and publishing are disabled until server-owned commerce/tax/dispute infrastructure exists. |
| Billing / subscriptions | Core/Admin capability | Deployed (Rail 1) / MoR Adapter Pending | Rail 1 (DR Local Bank Transfer + WhatsApp + Admin manual grants) is deployed; Rail 2 is transitioning to a provider-agnostic Global MoR adapter targeting Dodo Payments (Paddle v2 code dormant; legacy Stripe retired). |
| Signature Experience | Shared UX/read-model layer | Verified baseline | 6 shared primitives and Learn↔Coach Product Bridge exist; flag unification, EN/ES/FR localization, dark-mode, and WCAG 2.2 AA CI fixes tracked in `ROADMAP.md` Step 5. |
| Learn mobile | Learn product surface | Architecture / frozen subset | Expo React Native app exists with shared tokens/i18n; frozen until post-revenue. |
| Community | Future product concept | Concept | Not a current product or active deployment target. Teach Community/professional circles are distinct from a future Lurexa Community product. |

## Deployment truth

`deployment/products.json` declares the 8 Cloudflare Workers deployment topology (`@opennextjs/cloudflare`; Vercel is retired). Its status field is repository intent and must not be treated as proof of live production health by itself.

A deployment can only be called **Deployed** or **Production ready** after deployment workflows verify the corresponding Cloudflare Worker/domain/environment, and **Production ready** additionally requires all 6 promotion gates in [`ROADMAP.md`](../../ROADMAP.md) (including live paying adoption, observability/probes, emulator security tests, empirical `es-DO` evals, and throttled-4G Android checks).

Shared layers Core and Mind are not standalone web products. Learn Teacher Workspace is a surface inside the Learn deployment (`apps/learn-web/app/teacher`), not a second product deployment. Future Campus is planned inside `apps/admin-portal` (no standalone `apps/campus-web` Worker in v2.0).

## Roadmap semantics

Detailed roadmap checkboxes may record that a scoped implementation task exists. They do **not** independently mean that the product or phase is production-ready.

Every major roadmap step carries an explicit owner, priority, and exit gate in [`ROADMAP.md`](../../ROADMAP.md). Product launch decisions must use this maturity model, not checkbox totals.

## Promotion rule

A surface may move to a higher maturity state only when the repository can point to concrete evidence for that state. In particular:

- Prototype → Contract implemented requires governed ownership/contracts rather than local/demo state.
- Contract implemented → MVP implemented requires the intended end-user flow.
- MVP implemented → Verified requires applicable CI/security/architecture gates.
- Verified → Deployed requires the intended external Cloudflare Worker runtime/domain.
- Deployed → Production ready requires live paying adoption, operational acceptance, monitoring, security emulator coverage, empirical AI/device evals, governance, and truthful UX.

Never promote maturity solely because a page exists, a roadmap checkbox is checked, or a mock/demo flow renders successfully.
