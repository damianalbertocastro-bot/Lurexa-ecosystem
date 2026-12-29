# Lurexa Roadmap & Operational Source of Truth

**Updated:** 2026-12-28  
**Owner:** Lurexa Learning Technologies  
**Audience:** Founder + Autonomous Coding Agents (Codex / Antigravity)  
**Visibility:** Public-safe canonical roadmap (unredacted internal operational metrics, compliance IDs, payroll schedules, and margin targets live exclusively in gitignored `ROADMAP.private.md` — never commit `*.private.md` files to this repository)  
**Commercial Baseline:** `packages/types/src/subscription.ts` (`V2_PPP_PRICING_CATALOG`) + `Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md`  
**Supersedes:** Legacy `2026-09-22` root roadmap (`R1–R8`, dual-numbered `Phases 5–7` and `Commercial Phases 6–20`), and consolidates execution sequencing across all four domain sub-roadmaps (see [Section 9](#9-ai-agent-operating-guardrails--consolidated-roadmap-index)). Historical phase records remain in git history and `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md`.

> **Core Operational Rule:** Checked repository tasks prove **code exists** — never that a product is **production-ready**. Promotion to `Production ready` requires live paying customers, verified operational telemetry, security/emulator test passes, and empirical device/AI acceptance evidence.

---

## 1. Maturity Model

All product, surface, and subsystem claims use the operational vocabulary defined in `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md`:

**Concept → Architecture → Prototype → Contract implemented → MVP implemented → Verified → Deployed → Production ready**

Promotion requires verifiable evidence for the new state. A route, mock, unit test with in-memory fakes, or checked roadmap box is never sufficient by itself. No product may be marked **Production ready** while external paying customer adoption, security emulator coverage, or empirical latency/cost/device gates remain open.

---

## 2. Live Production Reality Snapshot (2026-12-28)

| Dimension | Verified Truth on `main` (Public-Safe) |
| :--- | :--- |
| **Hosting & Edge Runtime** | **8 Cloudflare Workers** (`@opennextjs/cloudflare`) + **Cloudflare R2** (`media.lurexa.org`) + native `RATE_LIMITER` + **Firebase (`lurexa-app`)** + shared `.lurexa.org` SSO. Vercel is retired. |
| **Deployment Pipeline** | Automated CI (`Verify Foundation & Build` + `.github/workflows/deploy.yml`) active on `main` through **PR #154** (`pnpm verify:cloudflare` active). Only open PR is draft **PR #145** (institutional management & boundary spec). |
| **AI & Speech Runtime** | Live production text/multimodal traffic runs **100% Direct Gemini (`GEMINI_API_KEY`)**; speech synthesis runs strictly on **Google Cloud TTS (`Chirp 3: HD` mins 1–180 → `Neural2` mins 181–360 step-down)**; PCM16 Gemini Live (`models/gemini-3.1-flash-live-preview`) is gated strictly to `Ultra` & `Guided` (`<= 60m/mo`). **ElevenLabs is removed and prohibited.** *(Note: `ai-validation.server.ts` and `capability-registry.ts` still default text tasks to OpenRouter before silently failing over to Gemini; scheduled for cleanup in Step 4.)* |
| **Payment Rails** | **Rail 1 (DR Local Bank Transfer + WhatsApp + Admin Manual Grant):** Code merged and ready (`0%` fee).<br>**Rail 2 (Global Merchant of Record):** Transitioning to a provider-agnostic Core Billing Abstraction (`NormalizedBillingEvent` + `BillingProviderAdapter` via `BILLING_MOR_PROVIDER`) targeting **Dodo Payments** (onboarding under review; adapter not yet built). Existing **Paddle Billing v2** code (`paddle.adapter.ts`, `paddle-webhook.service.ts`) remains dormant/optional on `main`. Legacy Stripe code/CI jobs are retired and scheduled for removal in Step 3. |
| **Commercial Stage** | **Pre-revenue / Wave 1 activation pending.** Initial Dominican Republic school/academy onboarding proceeds immediately on **Rail 1** without blocking on Global MoR approval. |
| **Active Bottleneck** | **P0 Wave 1 launch hardening, Dominican Republic Rail 1 commercial activation, and Global MoR cutover — NOT speculative feature expansion.** |

---

## 3. Ecosystem Architecture, Ownership & Hard Scope Freeze

```text
Lurexa Learning Technologies
│
├── Shared Ecosystem Layers (Non-Product Infrastructure)
│   ├── Lurexa Core   — Identity, .lurexa.org SSO, RBAC, billing_entitlements, atomic quotas,
│   │                   human_credits, slot locks, teacher_payout_ledger, authoritative persistence.
│   └── Lurexa Mind   — Read-only bounded learning intelligence, diagnostics, Thinking Bubbles,
│                       cross-product Learner Model. Never owns permissions or canonical storage.
│
├── Six Deployed Sibling Products (Cloudflare Workers)
│   ├── Lurexa Learn   (learn.lurexa.org)   — Courses, classes, enrollments, assignments, A1–C2 lessons,
│   │                                         6 Career Tracks (36 modules), Learn Teacher Workspace (Human > AI).
│   ├── Lurexa Coach   (coach.lurexa.org)   — Speaking Studio (Cascaded + gated Gemini Live), 84 packs
│   │                                         (48 A1–C2 + 36 Career Track), Pronunciation Lab, multi-L1 phonology.
│   ├── Lurexa Teach   (teach.lurexa.org)   — Educator PD (T1–T5 + Multi-L1 Phonology), AI Classroom
│   │                                         Simulator, peer review, LTX-... credentials (B2+ floor).
│   ├── Lurexa Admin   (admin.lurexa.org)   — Platform ops (super_admin), manual DR grants, seats & quotas.
│   │                                         Institutional governance (/institutions/[organizationId]) is
│   │                                         PENDING merge of draft PR #145 (not yet on main).
│   ├── Lurexa Insight (insight.lurexa.org) — Cohort analytics, Phonemic Heatmaps, outcome reports.
│   └── Lurexa Studio  (studio.lurexa.org)  — Governed Curriculum V2 authoring, CEFR/L1 linter, AI Copilot.
│
├── Gateway & Documentation Surfaces (Cloudflare Workers)
│   ├── Marketing Gateway (lurexa.org)      — Public positioning, 3-tab PPP pricing, legal/compliance.
│   └── Documentation     (docs.lurexa.org) — Public allowlisted architecture, curriculum & legal docs.
│
└── Deferred Surfaces (STRICTLY OUT OF v2.0 SCOPE)
    ├── Lurexa Campus       — Deferred future institutional workspace shell inside apps/admin-portal
    │                         (no standalone apps/campus-web Worker; omitted from lurexa.org; only a
    │                         labeled non-live prototype exists at apps/learn-web/app/campus/page.tsx).
    ├── Learn Mobile        — apps/mobile (Expo) frozen until post-revenue.
    └── Teacher Marketplace — Deferred until MoR/payout/tax/dispute infrastructure exists.
```

### Hard Scope Freeze (Non-Goals Until Post-Wave-2 Revenue)
1. **No ElevenLabs** in any consumer, school, or guided tier.
2. **No standalone `apps/campus-web` Worker** (`campus.lurexa.org`). Future Campus shell will live inside `apps/admin-portal` after institutional demand justifies activation.
3. **No `apps/mobile` feature work** or native IAP billing until web revenue and retention gates pass.
4. **No Lurexa Marketplace**, **no public third-party developer APIs**, and **no standalone Community social feed**.
5. **No per-teacher personal Google OAuth calendars** (Zero-OAuth Service Account Calendar Bridge only).
6. **No expansion to non-Spanish L1 target markets** until Dominican Republic (`es-DO`) beachhead conversion, retention, and unit-economics KPIs are validated.
7. **No silent/automatic billing reconciliation repairs** (discrepancies surface to platform operators in `apps/admin-portal`).

---

## 4. Ecosystem Maturity Matrix

Synced with `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md` (updated `2026-12-28`):

| Area / Surface | Structural Role | Current Maturity | Evidence / Limitation |
| :--- | :--- | :--- | :--- |
| **Lurexa Core** | Shared platform layer | **Verified baseline** | Auth, RBAC, append-only evidence, atomic quotas, billing entitlements, and Calendar Bridge exist; PR #145 institutional management & full emulator coverage pending. |
| **Lurexa Mind** | Shared intelligence layer | **Verified baseline** | Bounded interpretation, Thinking Bubbles (`mindSuggestions[]`), and Dominican L1 rules exist; Direct-Gemini code default, EN/ES guardrails, and golden evals pending. |
| **Lurexa Learn** (`learn.lurexa.org`) | Sibling product | **Deployed** | Cloudflare Worker live; A1–C2 runner, 6 Career Tracks, Teacher Workspace, and PWA offline sync exist. Requires Step 1 billing/tutor/capstone hardening and Wave 1 empirical validation before `Production ready`. |
| **Lurexa Coach** (`coach.lurexa.org`) | Sibling product | **Deployed** | Standalone Cloudflare Worker live; 84 speaking packs + gated Gemini Live token endpoint. Requires REST TTS migration, R2 caching, and actual-duration Live metering before `Production ready`. |
| **Lurexa Teach** (`teach.lurexa.org`) | Sibling product | **Deployed** | Standalone Cloudflare Worker live; 6 interactive courses, AI Classroom Simulator, and T1 capstone UI. Requires rubric-grounded capstone scoring (removing length checks) and dual-axis `TCH.*` alignment. |
| **Lurexa Admin** (`admin.lurexa.org`) | Sibling product | **Deployed** | Standalone Cloudflare Worker live; manual DR grants, educator governance, billing ops, and payroll ledger. `/institutions/[organizationId]` governance awaits merge of draft PR #145. |
| **Lurexa Insight** (`insight.lurexa.org`) | Sibling product | **Deployed** | Standalone Cloudflare Worker live; cohort analytics and Phonemic Heatmaps wired to Core APIs. Awaits live Wave 1 cohort data and privacy-threshold calibration. |
| **Lurexa Studio** (`studio.lurexa.org`) | Sibling product | **Deployed** | Standalone Cloudflare Worker live; Firestore `studio-knowledge-objects`, CEFR/accent linter, and Mind Copilot. Core Learn/Coach/Tracks remain TypeScript-authored. |
| **Marketing Gateway** (`lurexa.org`) | Public gateway | **Deployed** | 3-tab PPP pricing, bilingual legal policies, MoR-compliant copy guard (`paddle-domain-copy.test.ts`), and 6-product showcase live. |
| **Documentation** (`docs.lurexa.org`) | Documentation surface | **Deployed** | Strict deny-by-default public allowlist bundle (`apps/docs/lib/public-docs-allowlist.mjs`) safe for Cloudflare Workers (excludes commercial, ops, and roadmap docs). |
| **Dual-Rail Billing** | Core/Admin capability | **Deployed (Rail 1) / MoR Adapter Pending** | DR Bank Transfer + Admin manual grants ready; Paddle v2 code dormant; provider-agnostic Dodo Payments adapter not yet implemented; legacy Stripe cleanup pending. |
| **Signature Experience** | Shared UX/read-model layer | **Verified baseline** | 6 shared primitives & Learn↔Coach Product Bridge live; rollout flag inconsistent across dashboard, primitives are English-only, dark-mode & a11y gaps queued in Step 5. |
| **Curriculum Portfolio** | Shared content layer | **Authored / Uncalibrated** | A1–C2 (144+ lessons), 6 Career Tracks (36 modules), 84 Coach packs, and Teach T1–T5 authored; `curriculumComplete` remains `false` pending Step 1 fixes and Wave 1–2 calibration. |
| **Lurexa Campus** | Institutional shell | **Architecture / representative prototype** | Deferred inside `apps/admin-portal` (no standalone `apps/campus-web`); only a labeled prototype page exists inside Learn. |
| **Learn Mobile** (`apps/mobile`) | Learn surface | **Architecture / frozen subset** | Expo client exists with shared tokens/i18n; frozen until post-revenue. |
| **Lurexa Marketplace** | Future concept/capability | **Concept / deferred** | Disabled/non-transactional; requires future MoR/payout/tax/dispute infrastructure. |

---

## 5. Canonical Commercial Baseline

Single source of truth for **all pricing, plan keys, and runtime quotas**: **`packages/types/src/subscription.ts` (`V2_PPP_PRICING_CATALOG`)**. Product UIs, API routes, and docs MUST consume or match these values directly — never hardcode ad-hoc prices or limits. *(Internal teacher payout schedules, margin targets, and B2B cost bands are maintained strictly outside this public repository.)*

| Plan (`planKey`) | Products | DR Monthly (Annual/mo) | US Monthly (Annual/mo) | Key Quotas & Entitlements |
| :--- | :--- | :--- | :--- | :--- |
| **`basic`** | Learn, Coach | `RD$0` | `$0` | Diagnostic + trial modules, `40` AI turns/mo, **`25m` Google Cloud TTS `Neural2` target** *(currently `15m` in `subscription.ts`; raising in Step 1 w/ R2 caching)*, Career Tracks locked |
| **`learn_plus`** | Learn | `RD$430` (`RD$358`) | `$12.99` (`$10.83`) | Full A1–C2 Learn, `1,000` AI turns/mo, `60m` `Neural2`, `1` offline module, Career Tracks locked |
| **`coach_plus`** | Coach | `RD$490` (`RD$408`) | `$14.99` (`$12.49`) | Full Coach Studio + BPO & Hospitality packs, `300` AI turns/mo, `180m` `Chirp 3: HD` |
| **`ultra`** | Learn + Coach | `RD$800` (`RD$667`) | `$24.99` (`$20.83`) | Full Learn + Coach, **all 6 Career Tracks**, `2,500` AI turns/mo, **`360m` voice** (`180m Chirp 3: HD` → `180m Neural2`), **`<= 60m/mo` Gemini Live** *(soft-gated until Step 1 metering)*, unlimited offline, sync |
| **`guided_pod`** | Learn + Coach | `RD$2,400` (`RD$2,000`) | `$59` (`$49`) | Full Ultra + weekly live small-group instructor pods (`authority: "human_teacher"`) |
| **`guided_1on1_tactical`** | Learn + Coach | `RD$4,200` (`RD$3,500`) | `$99` (`$82.50`) | Full Ultra + scheduled 1:1 tactical human coaching |
| **`guided_1on1_intensive`** | Learn + Coach | `RD$7,800` (`RD$6,500`) | `$179` (`$149`) | Full Ultra + high-frequency 1:1 human coaching |
| **`school_student_upgrade`** | Learn + Coach | `RD$300` (`RD$250`) | N/A (DR institutional add-on) | Full Learn + Coach, **all 6 Career Tracks**, `1,000` AI turns/mo, `150m` `Neural2`, unlimited offline, no Gemini Live |
| **`teach_starter`** | Teach | `RD$0` | `$0` | Free educator entry, `25` AI classroom-simulator turns/mo |
| **`teach_pro`** | Teach | `RD$550` (`RD$458`) | `$14.99` (`$12.49`) | Full Teach PD, `1,000` AI turns/mo, `60m` `Neural2`, **`T1–T2` pedagogy micro-credentials (`B1+`)** + **`B2+` English-teaching / Guided Gate**, `25%` Ultra discount |
| **`business`** | All 6 products | Contract / quote | Contract / quote | `model: "organization_contract"` — pooled org usage, SSO, cohorts, analytics, custom curricula (no public per-seat price) |

- **Modular Human Session / Review Packs:** Single sessions expire in **60 days**; **4-packs expire in 90 days**.
- **Owner Decisions Locked (A1–A6 + 2026-12-28 Rulings):** Career Tracks locked on `Learn Plus` (unlocked on `Ultra`, `Guided`, `School Upgrade`, `Business`; BPO & Hospitality Coach packs surfaced in `Coach Plus`); ElevenLabs prohibited in live tiers; Zero-OAuth Service Account Google Calendar Bridge only; `authority: "human_teacher"` supersedes AI drafts; teacher-only `mindSuggestions[]` strictly isolated from learner APIs/Firestore; `Basic` `25m/mo` `Neural2` target (with R2 caching to preserve Google Cloud's free 1M-char/mo tier); dual-axis `Teach` `B2+` scoping (`B1+` eligible for `T1–T2` pedagogy micro-credentials); tiered minor consent (`<10` blocked, `10–15` DPA/guardian required, `16–17` self-serve free + guardian for paid, `18+` full).

---

## 6. 2026–2027 Standards & Best Practices (9-Specialist Synthesis)

All upcoming PRs across engineering, pedagogy, UX, security, and QA must align with these 2026–2027 standards:

1. **Teacher-Mediated AI & Child Safety (2026 IES / AERO / K–12 Governance):**
   - Causal evidence favors **teacher-mediated, AI-augmented instruction** over autonomous chatbots that cause novice cognitive offloading. Preserve `authority: "human_teacher"`, graduated hints (never direct answer-dumping), and intelligibility-first `es-DO` phonetics (zero accent erasure).
   - Separate English CEFR proficiency from `TCH.*` pedagogical capability in educator reporting (`B2+` strictly gates English-teaching certification & Lurexa Guided rosters; `B1+` educators may earn `T1–T2` pedagogy micro-credentials).
   - Enforce the ratified **tiered minor age & consent policy**: `<10` blocked server-side; **`10–15`** require School DPA or verifiable guardian consent ledger before activation/AI usage (COPPA 10–12 + DR Law 172-13, zero self-serve checkout); **`16–17`** may self-initiate a **free `Basic` account** under minor-safe AI guardrails, requiring verified guardian consent/payer (`18+` or School DPA) for **any paid tier**; **`18+`** full independent self-serve.
2. **Edge-First Cloudflare Workers Architecture & AI FinOps:**
   - Replace brittle gRPC Node SDKs (`@google-cloud/text-to-speech` + `@protobufjs/codegen` patch) with lightweight `fetch` + `node:crypto` RS256 JWT REST calls matching `calendar-sync.service.ts`.
   - Cache deterministic TTS output on Cloudflare R2 (`media.lurexa.org`) before calling Google Cloud TTS (keeping Wave 1–2 `Basic` `25m/mo` `Neural2` usage within Google Cloud's 1M-char/mo free tier).
   - Enforce `build:worker` in CI with compressed bundle budgets (`<10 MiB`), quarterly `compatibility_date` bumps, native `[observability]` + alerting, and GCP Gemini/TTS spend caps.
   - Track per-call `estimatedCostUsd`, token counts, and latency off Firestore hot docs; replace isolate-local `Map` circuit breakers with Workers-safe health/KV or Cloudflare AI Gateway; debit quotas post-success (or refund on provider failure).
   - Isolate `*-preview` Workers onto a dedicated **`lurexa-staging`** Firebase project so previews cannot mutate production `lurexa-app`.
3. **Provider-Agnostic Multi-MoR Commerce:**
   - Normalize all global payment webhooks into Core `NormalizedBillingEvent` behind `BillingProviderAdapter` (`BILLING_MOR_PROVIDER=dodo|paddle`) with HMAC verification, 300s replay tolerance, and monotonic idempotency.
   - Segregate self-serve digital software subscriptions from live human-instructor sessions to minimize MoR AUP/dispute risk; keep zero hardcoded vendor names, jargon (`TTS Neural2`, `AI turns`), or price literals in buyer-facing UIs (use rubric badges like `"CEFR Rubric Check · Human-Guided"`).
4. **Security, Privacy & Empirical Quality Gates:**
   - OWASP LLM Top 10: EN/ES prompt-injection screening, pre-LLM PII redaction, and child-safety moderation inside `ai-guardrails.server.ts`.
   - Automated **30-day cascading ARCO deletion** across Auth, Firestore, `mind-suggestions`, `whatsapp_retention_log`, and R2/GCS audio binaries, paired with audio TTL.
   - Full Auth + Firestore emulator tests across all 35+ collections (`mind-suggestions`, `billing_*`, `human_credits`, `teacher_payout_ledger`, `users`/`organizations` privileged fields, cross-org denials).
   - **Golden `es-DO` eval suite** (`>= 100` ELT-annotated utterances A1–C2 + BPO/Hospitality) scored on intelligibility, CEFR bounds, `0%` accent erasure, and L1-transfer F1 (`>= 0.85`).
   - **Throttled-4G Android Playwright + axe WCAG 2.2 AA** checks (`360px`, `200%/400%` zoom, `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`).

---

## 7. Master Ordered Execution Plan (Steps 0 → 6)

Execute sequentially where dependencies exist. Each PR must cite its Step ID and pass the stated Exit Criteria.

### Step 0 — Documentation, Pricing, Public-Repo Redaction & CI Truth Lock *(COMPLETED 2026-12-28)*
- **Owner:** AI Agents + Founder approval
- **Scope:** Unified public-safe `ROADMAP.md`, gitignored `ROADMAP.private.md`, `.gitignore` + `scripts/verify-repository-hygiene.mjs` guard, reconciled 4 sub-roadmaps in place (CI-safe), synced `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md`, `Docs/LUREXA_PROJECT_CURRENT_STATE_REPORT.md`, `README.md`, `apps/learn-web/README.md`, and `scripts/verify-documentation-truth.mjs`; **removed `Docs/Engineering/SUPERADMIN_BOOTSTRAP.md`** from the public repo and redacted sensitive literals/bands/subdomains from `LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md`, `ENVIRONMENT_VARIABLES.md`, `DEPLOYMENT_TOPOLOGY.md`, `LUREXA_TESTING_MATRIX.md`, `LUREXA_PLAN_BENEFITS_AND_PURCHASE_GUIDANCE.md`, and `LUREXA_COMMERCIAL_PRODUCTION_READINESS_RUNBOOK.md`.
- **Exit Criteria:** `verify-documentation-truth.mjs`, `verify-repository-hygiene.mjs`, `verify-curriculum-portfolio.mjs`, `verify-phase15-20.mjs`, `verify-prototype-containment.mjs`, `verify-superadmin-bootstrap.mjs`, and `apps/docs` allowlist bundle build all pass with zero sensitive strings in `ROADMAP.md` or `Docs/`.

### Step 1 — P0 Wave 1 Pre-Launch Code, Checkout, Edge TTS & Safety Blockers
- **Owner:** AI Agents (bounded PRs) + Founder env/DPA confirmation
- **Priority:** **P0 — MUST complete before onboarding first paying DR cohort**
- **Workstreams & Exact Target Files:**
  1. **Billing, Checkout Integrity, Basic `25m` & Pre-MoR Card Waitlist:**
     - `packages/types/src/subscription.ts` + `tests/unit/commercial-v2-core.test.ts`: Raise `Basic` Cascaded voice cap from `15m` to **`25m/mo` `Neural2`** (paired with R2 curriculum audio caching to stay inside Google Cloud's 1M-char/mo free tier).
     - `apps/learn-web/app/billing/page.tsx`, `apps/web/app/components/PricingCards.tsx`: Wire `?plan=` query param (currently dropped in favor of `?recommendedTier=`); replace hardcoded prices (`$69`, `$159`, `$16.99`) and `"60 days"` 4-pack mismatch with `V2_PPP_PRICING_CATALOG` (`90 days` on 4-packs); **gate USD/international card checkout buttons behind a waitlist / "Notify me when card checkout opens" CTA until Dodo Payments clears** while making **Rail 1 (DR Local Bank Transfer + WhatsApp 0% Fee)** the prominent primary path; add 1-tap DR bank account copy + activation SLA; scrub vendor/trigger jargon (`TTS Neural2`, `AI turns`).
     - `packages/backend/src/billing/dr-bank-transfer.ts`: Move bank/WhatsApp config off `NEXT_PUBLIC_*` to authenticated Core API; add server-side `pending_verification` invoice records; verify live env vars so `PENDIENTE-CONFIGURAR-*` never renders.
  2. **Edge TTS & Gemini Live COGS Protection:**
     - `packages/backend/src/speech-gateway.server.ts`: Migrate off gRPC `@google-cloud/text-to-speech` (removing `patches/@protobufjs__codegen@2.0.5.patch`) to RS256 JWT REST `fetch` with timeouts/retries/telemetry; wire R2 caching (`media.lurexa.org`, fixing `media.lurexa.com` default in `packages/backend/src/media-edge-cache.server.ts`).
     - `packages/backend/src/coach-platform.server.ts`: **Soft-gate PCM16 Gemini Live behind a server feature flag** (gracefully routing `Ultra`/`Guided` users to Cascaded `Chirp 3: HD`) **until** actual session-duration reconciliation + `UsageLedgerService` logging replace the upfront 1m-for-30m token deduction; env-pin Gemini Live model (`gemini-3.1-flash-live-preview` default).
  3. **Pedagogy, Dual-Axis Teach, Speaking Gate, Capstone & Evidence Integrity:**
     - `packages/backend/src/learn-tutor.server.ts`: Block `maximumTurns` auto-completion when `goalAchieved === false`; persist `audioFeedback` and first-attempt/hint flags into `LearningEvidence`; restore `phaseInstruction`, `goalCriteria`, A1 length caps, and anti-accent-erasure guardrails on audio turns; add graduated hints.
     - `packages/backend/src/a1-capstone.server.ts` & `teach-t1.service.ts`: Replace heuristic substring/length scorers (`fluency: 88`, `length > 50`) with rubric-grounded Mind evaluation + `authority: "human_teacher"` review.
     - `packages/backend/src/mind-thinking-bubbles.server.ts`: Populate `recentHomeworkMistakes`, replace flat `<75%` cutoffs with CEFR-aware thresholds, and close the `mind_suggestion_calibration` read loop.
     - `packages/backend/src/curriculum/*`: Set **`required: true` on ≥1 unscripted `recorded_speaking` or `ai_roleplay` block per module** (starting A1/A2 + BPO/Hospitality, scaling to all A1–C2 & Tracks), backed by an **offline/mic-unavailable IndexedDB retry queue** (never silently granting mastery without spoken evidence); stamp `curriculumVersion`.
     - `packages/backend/src/educator-access.server.ts` / `apps/teach-web`: Decouple dual-axis reporting so **`B2+` English strictly gates English-teaching certification & Lurexa Guided rosters**, while **`B1+` educators can earn `T1–T2` pedagogy micro-credentials**.
  4. **Security, Privacy & Tiered Minor Governance:**
     - Rebase & merge hardened **PR #145** (`firestore.rules` suspended-user checks + `packages/backend/src/core/institutional-management.server.ts` + Admin `/institutions/[organizationId]`); add `.size()` bounds on client-writable collections (`/users`, `/educatorProfiles`, `/teachCommunityPosts`).
     - Expand Auth + Firestore emulator tests to cover `mind-suggestions`, `human_credits`, `teacher_payout_ledger`, `billing_*`, privileged fields, and `authorizeCommercialCapability` cross-org denials.
     - `packages/backend/src/core/platform-admin.server.ts`: Add cascading R2/GCS audio, `mind-suggestions`, and `whatsapp_retention_log` purge to `deleteEcosystemEntity` + audio TTL to meet the 30-day Privacy Policy SLA.
     - Enforce **tiered server DOB/age & consent ledger**: `<10` blocked; **`10–15`** require School DPA / verifiable guardian consent ledger before activation (no self-serve checkout); **`16–17`** allowed self-initiated free `Basic` under minor-safe guardrails, verified guardian (`18+` or School DPA) required for **any paid tier**; **`18+`** full self-serve.
     - `packages/backend/src/mind/ai-guardrails.server.ts` & `security-audit.server.ts`: Add EN/ES prompt-injection defense, pre-LLM PII redaction, and K–12 safety filters; replace hardcoded `"PASSED"` status.
  5. **CI, Staging Isolation & Deploy Safety:**
     - Provision dedicated **`lurexa-staging` Firebase project** for `*-preview` Cloudflare Workers (`learn-web`, `coach-web`, `teach-web`), blocking preview writes to prod `lurexa-app`.
     - `.github/workflows/deploy.yml`: Fail (do not exit 0 with dry-run success badge) when `CLOUDFLARE_API_TOKEN` or production Rail 1 vars are missing on `main`; add post-deploy HTTP/SSR/webhook probes across all 8 domains.
     - `.github/workflows/ci.yml` & `scripts/verify-cloudflare-deployment-readiness.mjs`: Gate CI on `build:worker` (<10 MiB compressed budget); extend `FORBIDDEN_SECRETS_IN_VARS` with `PADDLE_*`, `DODO_*`, and `LUREXA_SCHEDULER_SERVICE_ACCOUNT_JSON`; enable `[observability]` + alerting in `apps/*/wrangler.toml` + GCP Gemini/TTS spend alarms.
- **Exit Criteria:** All 5 workstreams merged cleanly via PR with green `ci.yml` (including emulator tests + `build:worker`), live 8-domain probes passing, `lurexa-staging` isolated, Gemini Live soft-gated or metered accurately, and zero hardcoded pricing/placeholder DR bank copy.

### Step 2 — P0 Wave 1 Dominican Republic Commercial Activation (Rail 1)
- **Owner:** Founder (partner ops & onboarding) + AI Agents (support/analytics)
- **Priority:** **P0 — Does NOT wait on Global MoR approval**
- **Scope:** Onboard first Wave 1 Dominican school/academy cohort (target `30–50` learners + `3–5` educators) via **Rail 1** (`DR Local Bank Transfer + WhatsApp + Admin Manual Grant`, signed School DPA / guardian consent for `10–15` and paid `16–17`, `RD$300/mo` School Student Upgrades). Measure live `es-DO` ASR WER, Thinking Bubble accept/edit/dismiss rates, 14-day retention, A1 capstone inter-rater agreement, and real DR Android 3G/4G PWA sync telemetry.
- **Exit Criteria:** Active paying Wave 1 learners on Rail 1, verified unit-economics logs in Core, and documented Wave 1 calibration findings (private KPI tracking in `ROADMAP.private.md`).

### Step 3 — Global MoR Provider-Agnostic Cutover (`Dodo Payments`) & Stripe Retirement
- **Owner:** AI Agents (code) + Founder (compliance & live keys)
- **Priority:** **P0/P1**
- **Scope:**
  - Extract provider-neutral Core billing (`NormalizedBillingEvent`, `BillingProviderAdapter` supporting `"dodo" | "paddle"` via `BILLING_MOR_PROVIDER`) out of `packages/backend/src/billing/paddle-webhook.service.ts`; enforce `.server` export gating on `packages/backend/package.json`.
  - Implement `dodo.adapter.ts`, `/api/billing/webhook/dodo` (HMAC + 300s replay + monotonic idempotency), generalized checkout/portal routes, Dodo CSP, and billing property/fuzz tests; lift the Step 1 USD card waitlist once live.
  - Segregate self-serve digital software plans from live human coaching packs if required by MoR AUP; update `Docs/Legal/{PRIVACY_POLICY,TERMS_OF_SERVICE,REFUND_POLICY}.md` to reflect active MoR processor(s).
  - Delete dead Stripe runtime/CI code (`stripe.adapter.ts`, `stripe-webhook.service.ts`, `/api/billing/webhook/route.ts`, Stripe jobs in `ci.yml`, `commercial-live-acceptance.yml` Stripe checks) and wire active MoR verifier into `ci.yml`.
  - Configure DR DGII RNC/NCF/e-CF invoicing workflow for local school and `RD$300/mo` upgrades.
- **Exit Criteria:** Live `$1` E2E purchase + refund webhook lifecycle verified on active Global MoR; zero legacy Stripe runtime routes or CI steps remain.

### Step 4 — AI Gateway Direct-Gemini Lock, FinOps & Dead-Code Pruning
- **Owner:** AI Agents
- **Priority:** **P1**
- **Scope:**
  - Set Direct Gemini as default primary in `packages/backend/src/mind/ai-validation.server.ts` and `packages/types/src/capability-registry.ts` (keep OpenRouter strictly opt-in).
  - Replace isolate-local `Map` circuit breaker in `packages/backend/src/mind/ai-gateway.server.ts` with Workers-safe health/KV or Cloudflare AI Gateway; debit quotas post-success (or refund on provider failure); log `estimatedCostUsd`, token counts, and `latencyMs` to `UsageLedgerService` off hot Firestore docs.
  - Delete dead stubs (`packages/backend/src/offline-sync-engine.ts`, `packages/backend/src/coach-live-streaming.server.ts`) and retired env vars (`ELEVENLABS_*`, `STRIPE_*`, `VERCEL_ENV` in `packages/config/src/environment.ts`).
  - Remove retired `enterprise` key from `packages/config/src/product-registry.ts` (`lurexaFutureConcepts`).
- **Exit Criteria:** Zero silent OpenRouter failover logs in production; accurate per-call cost telemetry; `pnpm verify:local` green.

### Step 5 — Signature Experience Graduation, Localization, Accessibility & Low-Bandwidth UX
- **Owner:** AI Agents
- **Priority:** **P1**
- **Scope:**
  - **Graduate `NEXT_PUBLIC_SIGNATURE_EXPERIENCE_V1` to default-on and remove the split-brained env flag** across `apps/learn-web/app/dashboard/page.tsx` and `SignatureExperiencePanel.tsx` immediately after completing the EN/ES/FR localization and dark-mode fixes below.
  - Localize all 6 Signature primitives (`packages/ui/src/{LearnerPulse,AdaptiveLearningPath,MemoryThread,MindTrace,ProductBridge,KnowledgeObject}.tsx`) across `es`, `en`, and `fr`.
  - Fix dark-mode bug (`text-slate-950` in `KnowledgeObject.tsx`), smooth-scroll reduced-motion leaks (`billing/page.tsx`, `coach-web/app/practice/page.tsx`), merge colliding mobile PWA bottom banners, and lazy-load secondary dashboard cards for DR 3G/4G payloads.
  - Add exponential backoff + `audioCache` eviction in `packages/backend/src/offline-sync.service.ts`.
  - Surface Coach `0.8x` slow replay (`practice/page.tsx`) and wire `MindTrace` `onFeedback`.
  - Replace regex-only `scripts/verify-a11y-wcag.mjs` checks with Playwright + axe WCAG 2.2 AA CI (`360px` Android, `200%/400%` zoom, throttled 4G CWV budgets).
- **Exit Criteria:** Flag removed (default-on); throttled-4G Android `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`, zero axe critical violations across EN/ES/FR light/dark modes.

### Step 6 — Post-Wave-1 Calibration, v2.1 Career Track Micro-Credentials, Studio Hybrid & Expansion Gate
- **Owner:** Founder + Curriculum Specialists + AI Agents
- **Priority:** **P2 — Start only after Step 2 Wave 1 data arrives**
- **Scope:**
  - Build `>= 100`-utterance ELT-annotated `es-DO` golden eval dataset (A1–C2 + BPO/Hospitality) and weekly automated eval run (`>= 90%` rubric match, `0%` accent erasure, L1-transfer F1 `>= 0.85`).
  - Replace placeholder vocabulary meanings in `b2-production-curriculum.server.ts` and extend `scripts/verify-curriculum-portfolio.mjs` to validate A2–C2, Career Tracks, and `TCH.*`.
  - **v2.1 Career Track Micro-Credentials:** Ship **workplace defense capstones + verifiable competency-tagged micro-credentials** for all 6 Career Tracks alongside rubric-grounded B1–C2 & T2–T5 capstones.
  - **Hybrid Studio Scope (v2.2+):** Keep canonical A1–C2 & 6 Career Tracks **code-authored in version-controlled TypeScript through Wave 1–2**; scope `apps/studio-web` (`studio-knowledge-objects`) strictly to **custom institutional lessons, B2B vertical scenarios, and school teacher supplements**, publishing immutable versioned R2/JSON bundles post-Wave-2.
  - Re-evaluate deferred surfaces (`Lurexa Campus` shell inside `apps/admin-portal`, `apps/mobile` unfreeze, second L1 profile) **only** after Wave 1–2 revenue, retention, and unit-economics gates pass.

---

## 8. Promotion Gates (`Deployed` → `Production ready`)

No Lurexa product may be promoted from `Deployed` to `Production ready` until **all 6 gates** pass with verifiable evidence:

1. **Commercial Adoption Gate:** Active paying external customers via Rail 1 (DR Bank Transfer → Admin approval) **and** verified live `$1` E2E purchase + refund on active Global MoR. *(Wave 1 DR pilot may launch on Rail 1 alone; full `Production ready` requires both rails.)*
2. **Reliability Gate:** 14 consecutive days with zero Sev-1 incidents, working `[observability]` alerts, and green post-deploy 8-domain synthetic probes.
3. **Security & Privacy Gate:** Auth + Firestore emulator suite passing across all 35+ collections and cross-org negative tests; cascading 30-day R2/GCS + Firestore ARCO deletion verified; minor consent & School DPA active for any `<18` cohort.
4. **Empirical AI & Phonetic Gate:** `es-DO` golden eval suite passing (`>= 90%` rubric alignment, `0%` accent erasure, L1-transfer F1 `>= 0.85`) and Thinking Bubble calibration loop active.
5. **Device & Accessibility Gate:** Throttled-4G Android PWA offline/sync test passing (`LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`), WCAG 2.2 AA axe checks clean across EN/ES/FR light/dark modes.
6. **Unit-Economics Gate:** Actual Gemini Live duration metering live, R2 TTS cache hit rate measured, per-call AI `estimatedCostUsd` logged, and GCP budget alerts configured.

---

## 9. AI-Agent Operating Guardrails & Consolidated Roadmap Index

### Mandatory Rules for Codex / Antigravity
- **Never edit or create `ROADMAP.private.md` content inside tracked files.** Never commit `*.private.md`, internal payroll rates, margin targets, account counts, compliance ticket IDs, or personal bank/phone details to this public repository.
- **Pricing & Quotas:** Read `packages/types/src/subscription.ts` (`V2_PPP_PRICING_CATALOG`) — never invent prices or revive legacy `$9.99`/`$19.99`, `RD$390`/`450`/`790`, ElevenLabs, or `"Teach Plus"`.
- **Deployment Topology:** Read `deployment/products.json` — 8 Cloudflare Workers; Vercel is retired.
- **Core / Mind / Product Boundaries:** Follow `AGENTS.md`, `.agents/orchestration.md`, and `Docs/Product/LUREXA_LEARN_TEACH_BOUNDARY.md`. Keep `mindSuggestions[]` strictly teacher-only.
- **Documentation Verification:** Whenever updating `ROADMAP.md`, `README.md`, `apps/learn-web/README.md`, or `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md`, run `node scripts/verify-documentation-truth.mjs` and `node scripts/verify-repository-hygiene.mjs`.
- **Truthfulness:** Never mark a product `Production ready` or check off an empirical gate without executable evidence.

### Consolidated Sub-Roadmap Index (Paths Preserved for CI Compatibility)

| Document | Current Role (Post-2026-12-28) |
| :--- | :--- |
| **`ROADMAP.md`** *(this file)* | **Sole public-safe operational execution Source of Truth** for Founder + AI Agents |
| **`ROADMAP.private.md`** *(gitignored local + artifact)* | Unredacted private Founder operational annex (live metrics, MoR IDs, payroll, margins, open rulings) |
| `Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md` | Commercial packaging & policy spec (execution timelines superseded by `ROADMAP.md`; synced to `subscription.ts`; payroll/margins redacted) |
| `Docs/Curriculum/40-CURRICULUM-PRODUCT-IMPLEMENTATION-ROADMAP.md` | Pedagogical quality & release-gate reference (execution sequence superseded by `ROADMAP.md` Steps 1 & 6) |
| `Docs/Product/LUREXA_SIGNATURE_EXPERIENCE_ROADMAP.md` | Historical PR #61 vertical-slice record (execution superseded by `ROADMAP.md` Step 5) |
| `Docs/Product/LUREXA_CAMPUS_IMPLEMENTATION_ROADMAP.md` | Deferred post-v2.0 institutional shell reference (planned inside `apps/admin-portal`; not active v2.0 scope) |
| `Docs/Engineering/REPOSITORY_MATURITY_STATUS.md` | Operational maturity vocabulary & surface-by-surface status matrix (synced with Section 4) |
| `Docs/LUREXA_PROJECT_CURRENT_STATE_REPORT.md` | Superseded `2026-08-28` historical snapshot (do not treat as current state) |
