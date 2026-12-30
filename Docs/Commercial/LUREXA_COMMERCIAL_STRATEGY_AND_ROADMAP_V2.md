# Lurexa Commercial Strategy & Policy Specification (v2.0)

> **Execution Sequence Superseded & Public-Repo Redacted (2026-12-28):** Active execution sequencing and release gates are governed exclusively by root [`ROADMAP.md`](../../ROADMAP.md). This document is retained in place as the **Commercial Packaging & Policy Specification**, synchronized to canonical `packages/types/src/subscription.ts` (`V2_PPP_PRICING_CATALOG`). **Internal teacher payout rates, contribution-margin targets, and private MoR compliance IDs have been redacted from this public repository** and live exclusively in private operational records (`ROADMAP.private.md`, gitignored).

**Status:** Canonical Commercial Policy & Packaging Specification (Version 2.0 — Reconciled 2026-12-28)  
**Effective Date:** 2026-12-08 (Pricing, Voice Quotas, Direct Gemini & MoR reconciled 2026-12-28)  
**Reconciled Repository Baseline:** `main` through PR `#154` (canonical pricing locked to `packages/types/src/subscription.ts`)  
**Supersedes:** 2026-09-18 / 2026-12-02 v1 commercial pricing (`$9.99` / `$19.99`), draft v2.0 placeholder pricing (`RD$390` / `RD$450` / `RD$790`), ElevenLabs consumer voice policy, `"Teach Basic"` / `"Teach Plus"` naming, `"5 mins/day"` Basic voice copy, `"300+"` unbounded Ultra voice copy, single-track `Learn Plus` Career Track unlocking, and Stripe-only production billing assumptions.

---

## 1. Executive Direction, Market Positioning & Live Topology

### 1.1 Commercial Direction & Market Positioning

Lurexa Learning Technologies is scaling a commercial, multi-product English learning and educator-development ecosystem anchored by **Dominican Republic beachhead execution** and **LATAM / global Purchasing Power Parity (PPP)** expansion.

- **First Deep Linguistic Specialization:** Dominican Spanish (`es-DO`) speakers learning US/international English (`en-US`), progressively extensible to Caribbean, Latin American, and global L1 profiles.
- **Pedagogical North Star:** Prioritize **intelligibility, communicative control, naturalness, fluency, and spoken confidence** — never accent erasure.
- **Architectural Differentiator:** **One learner. One evolving model. Every Lurexa experience adapts around it.** Products deliver experiences and evidence; **Lurexa Core** owns identity, authorization, billing/entitlements, provenance, and trusted persistence; **Lurexa Mind** delivers storage-free learning interpretation, linguistic transfer intelligence, and adaptive recommendations.
- **Commercial Thesis:** Pair an **Asymmetric Dual-Door** self-serve AI subscription funnel (`Learn Plus` and `Coach Plus` converging into `Lurexa Ultra`) with **Human-in-the-Loop Guided** tiers (`Pod`, `1:1 Tactical`, `1:1 Intensive`), an accessible **School Student Upgrade (`RD$300/mo`)**, a standalone **Lurexa Teach** educator certification ladder, and contract-driven **Lurexa Business / School** deployments — settled via **Dual-Rail Billing** (**Rail 1:** `DR Local Bank Transfer + WhatsApp 0% Fee`; **Rail 2:** provider-agnostic Global Merchant of Record targeting `Dodo Payments`, with `Paddle Billing v2` dormant/optional).

### 1.2 Verified Live Topology (8 Cloudflare Workers + R2 + Shared `.lurexa.org` SSO)

Verified against `deployment/products.json` and `main` (PR `#154`):

| # | Deployment ID | Product / Surface | Workspace | Cloudflare Worker | Custom Domain | Status |
|---|---|---|---|---|---|---|
| 1 | `ecosystem-web` | Lurexa Learning Technologies (Public Front Door) | `apps/web` | `lurexa-web` | `lurexa.org` | Deployed |
| 2 | `learn-web` | Lurexa Learn (Learner + Operational `app/teacher` Workspace) | `apps/learn-web` | `lurexa-learn` | `learn.lurexa.org` | Deployed (shared deployment for `learn-teacher`) |
| 3 | `coach-web` | Lurexa Coach (Adaptive Speaking & Pronunciation Studio) | `apps/coach-web` | `lurexa-coach` | `coach.lurexa.org` | Deployed |
| 4 | `teach-web` | Lurexa Teach (Educator PD, Pathways & Certification) | `apps/teach-web` | `lurexa-teach` | `teach.lurexa.org` | Deployed |
| 5 | `admin-web` | Lurexa Admin (Operations, Billing Approvals, Payroll & Governance) | `apps/admin-portal` | `lurexa-admin` | `admin.lurexa.org` | Deployed (`/institutions/[organizationId]` pending draft PR `#145`) |
| 6 | `docs-web` | Lurexa Docs (Public Allowlisted Documentation Hub) | `apps/docs` | `lurexa-docs` | `docs.lurexa.org` | Deployed |
| 7 | `studio-web` | Lurexa Studio (Curriculum & Content Authoring Studio) | `apps/studio-web` | `lurexa-studio` | `studio.lurexa.org` | Deployed |
| 8 | `insight-web` | Lurexa Insight (Institutional & Executive Analytics) | `apps/insight-web` | `lurexa-insight` | `insight.lurexa.org` | Deployed |

**Additional Platform Infrastructure:**

- **Cloudflare R2 & Edge Bindings:** Native R2 incremental/media edge caching (`media-edge-cache.server.ts`), Cloudflare native `RATE_LIMITER`, and 8-app Web Vitals RUM telemetry. Binary learner spoken evidence remains server-managed through Core (`getServerStorageBucket()` in Firebase/GCS) with Firestore metadata and IndexedDB offline queueing.
- **Shared `.lurexa.org` SSO:** One unified Lurexa identity spans all `*.lurexa.org` workers. **Invariant:** Shared `.lurexa.org` authentication never implies cross-product entitlement — every destination surface independently resolves Core commercial entitlements and organizational roles server-side before rendering or executing protected capabilities.
- **Non-Worker / Deferred Surfaces:** `apps/mobile` (Expo React Native) is frozen until post-revenue; **`Lurexa Campus`** is deferred out of v2.0 as a future institutional workspace shell inside **`apps/admin-portal`** (no standalone `apps/campus-web` Worker; only a labeled non-live prototype exists at `apps/learn-web/app/campus/page.tsx`).
- **Shared Ecosystem Layers (Not Standalone Websites):** `Lurexa Core` and `Lurexa Mind` execute as governed server/platform layers inside `packages/backend` and `packages/types`.

---

## 2. Owner-Approved Decisions & Supersession Ledger

### 2.1 Reconciled Baseline Note (`main` at `df90571`)

Before Sprint 1 commercial execution began, `main` at `df90571` already merged **PR `#136`** (`fe2be1e`) and **PR `#137`** (`df90571`), which materialized:

1. **6 Live Career & Industry Tracks (36 authored modules total — 6 modules per track)** in `packages/backend/src/curriculum/specialized-tracks.ts` and `packages/backend/src/curriculum/tracks/`:
   - `track-bpo-call-center` (`career-bpo-cx-support`) — *BPO, Customer Experience & Tech Support*
   - `track-tourism-hospitality` (`career-hospitality-tourism`) — *Hospitality, Luxury Resorts & Experience Tourism*
   - `track-software-engineering` (`career-software-nearshore-tech`) — *Software Engineering, Product & Nearshore Tech*
   - `track-remote-ops-b2b-sales` (`career-remote-ops-b2b-sales`) — *Remote Operations, Executive Support & B2B Sales*
   - `track-healthcare-medical-tourism` (`career-healthcare-medical-tourism`) — *Bilingual Healthcare, Medical Tourism & Telehealth Support*
   - `track-logistics-supply-chain` (`career-logistics-supply-chain`) — *Global Logistics, Supply Chain & Free-Zone Trade*
2. **Dynamic industry filter pills** on `apps/learn-web/app/learn/tracks/page.tsx`, **Career Readiness Test-Out** (4-question bypass preserving CEFR integrity), **Coach Product Bridge** links, and **hardened Core Firestore security rules** (`firestore.rules`).

### 2.2 Owner-Approved Strategic Decisions (v2.0)

- **Owner Decision A1 — Career Tracks Commercial Gating:**
  - Keep all **6 live Career Tracks (36 modules)** active and unlocked for **`Lurexa Ultra`**, all **`Lurexa Guided`** tiers, **`School Student Upgrade`**, and contracted **`Business / School`** Learn seats (subject to pedagogical CEFR prerequisite or Career Readiness Test-Out — commercial tier never overrides proficiency).
  - **Lock Career Tracks on `Learn Plus`** (superseding PR `#136`'s single-selectable-track `Learn Plus` policy) so Career Tracks act as a crisp upgrade catalyst into `Ultra` and `Guided`.
  - **Surface BPO & Hospitality Coach speaking packs inside `Coach Plus`** so job-seeking Dominican learners entering via the Coach door receive immediate career-aligned spoken practice without unlocking full Learn Career Track curriculum modules.
- **Owner Decision A2 — Asymmetric Dual-Door PPP Portfolio:** Replace legacy flat `$9.99 / $19.99` USD consumer tiers with DR/LATAM PPP-calibrated pricing across `Basic`, `Learn Plus`, `Coach Plus`, `Ultra`, `Lurexa Guided` (`Pod`, `1:1 Tactical`, `1:1 Intensive`), `Modular Human Credits`, `School Student Upgrade (RD$300/mo)`, and a `7-Day Plus Trial`.
- **Owner Decision A3 — Voice Economics & ElevenLabs Prohibition:** **Prohibit ElevenLabs in all live consumer tiers.** Standardize all live consumer TTS on **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** with an automatic **Ultra minute-180 step-down** (`Chirp 3: HD` mins 1–180 → `Neural2` mins 181–360), and strictly gate **PCM16 Gemini Live (`<= 60 min/mo`)** to `Ultra` and `Guided` tiers only.
- **Owner Decision A4 — Lurexa Teach Commercial Portfolio:** Retire `"Teach Basic"` and `"Teach Plus"`. Establish **`Teach Starter`**, **`Teach Pro`**, and **`Teach for Schools`**, enforce the **B1+ Pre-Service Bridge** and **B2+ Certification Gate**, grant a **25% Ultra discount** to eligible educators, and introduce Core-governed **`educator.teach_grant`** alongside `educator.coach_full`.
- **Owner Decision A5 — Dual-Rail Billing:** Adopt **provider-agnostic Global Merchant of Record** (targeting **Dodo Payments**; `Paddle Billing v2` dormant/optional behind `BILLING_MOR_PROVIDER`) paired with **DR Local Bank Transfer + WhatsApp 0% Fee** (environment-driven DR bank config + Admin verification queue), replacing Stripe as the target production commerce rail.
- **Owner Decision A6 — Human-in-the-Loop & Zero-OAuth Calendar Bridge:** Enforce `authority: "human_teacher"` for human educator decisions, deliver **Teacher-Only AI Thinking Bubbles (`mindSuggestions[]`)** strictly inside `apps/learn-web/app/teacher`, and schedule all Guided live sessions through a **Zero-OAuth Service Account Google Calendar Bridge**.

### 2.3 Supersession Ledger (v1 → v2.0, Reconciled 2026-12-28)

| Superseded v1 Assumption | Status | Authoritative v2.0 Replacement |
|---|---|---|
| ElevenLabs premium voice included in `Learn Plus`, `Coach Plus`, and `Ultra` (2026-12-02) | **SUPERSEDED / PROHIBITED** | **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** across all consumer tiers (Ultra step-down at min 180 → 360m total) + **PCM16 Gemini Live `<= 60m/mo`** (`Ultra` / `Guided` only). ElevenLabs is prohibited in live consumer tiers. |
| Flat `$9.99/mo` Plus and `$19.99/mo` Ultra USD pricing (and draft v2 `RD$390`/`450`/`790` estimates) | **SUPERSEDED** | Canonical `packages/types/src/subscription.ts` (`V2_PPP_PRICING_CATALOG`): **`RD$430`/`RD$490`/`RD$800`** DR (`$12.99`/`$14.99`/`$24.99` US), `School Student Upgrade` (`RD$300/mo`), `Lurexa Guided` (`RD$2,400`/`4,200`/`7,800` DR · `$59`/`$99`/`$179` US), and `Teach Pro` (`RD$550/mo` · `$14.99/mo`). |
| `"Teach Plus"` and `"Teach Basic"` product SKUs | **SUPERSEDED** | **`Teach Starter`**, **`Teach Pro`**, **`Teach for Schools`**, plus Core-governed **`educator.teach_grant`**. |
| `"5 mins/day"` Basic Coach voice copy | **SUPERSEDED** | Explicit monthly ceiling: **15 Cascaded voice minutes/month** on `Basic` (Google Cloud TTS `Neural2`). |
| `"300+"` unbounded Ultra voice minutes copy (and draft v2 `300m` cap) | **SUPERSEDED** | Bounded **360 Cascaded voice minutes/month** (`Chirp 3: HD` min 1–180 → `Neural2` min 181–360) + **<= 60 min/month PCM16 Gemini Live**. |
| `Learn Plus` unlocks 1 learner-selected Career Track (PR `#136`) | **SUPERSEDED** | Owner Decision A1: Career Tracks locked on `Learn Plus`; all **6 live tracks (36 modules)** unlocked on `Ultra`, `Guided`, `School Upgrade`, and contracted `Business / School`; BPO & Hospitality Coach packs surfaced in `Coach Plus`. |
| Stripe as the sole target production payment provider | **SUPERSEDED** | **Dual-Rail Billing:** Provider-agnostic Global MoR (targeting `Dodo Payments`; `Paddle Billing v2` dormant/optional) + `DR Local Bank Transfer + WhatsApp 0% Fee` (env-driven DR bank config). |
| Per-teacher personal OAuth calendar integration | **SUPERSEDED** | **Zero-OAuth Service Account Google Calendar Bridge** managed server-side by Core. |

---

## 3. Core, Mind, Human-in-the-Loop & Zero-OAuth Calendar Bridge

### 3.1 Core / Mind Authority Chain

Every commercial, pedagogical, and instructional action enforces the canonical authorization chain:

`Identity (.lurexa.org SSO) → Core Commercial / Grant State → Core Entitlement Snapshot → Capability Registry Authorization → Quota Enforcement → Product Runtime / Mind Gateway → Usage Ledger & Provenance`

- **Lurexa Core** owns authentication, authorization, billing state, entitlement snapshots, organization contracts, evidence persistence, payroll ledgers, and calendar booking records.
- **Lurexa Mind** operates strictly in-memory over minimized, authorized learner context to produce diagnostic vectors, adaptive next-step recommendations, roleplay turns, and teacher coaching hints. Mind never writes directly to authoritative commercial or grading tables.

### 3.2 Human-in-the-Loop Authority (`authority: "human_teacher"`)

Human educators are first-class decision authorities inside Lurexa Guided and School deployments — never passive observers of AI output.

- **Provenance Tagging:** Every rubric score, CEFR progression override, Capstone evaluation, and spoken-feedback verdict carries an explicit `authority` discriminator:
  - `authority: "mind_ai"` — automated Mind interpretation or preliminary rubric draft (advisory; clearly labeled as AI-derived).
  - `authority: "human_teacher"` — verified educator evaluation, session sign-off, or pedagogical adjustment inside `apps/learn-web/app/teacher`. Human teacher decisions supersede preliminary AI rubric scores in authoritative reporting while preserving both records for provenance.
- **Teacher-Only AI Thinking Bubbles (`mindSuggestions[]`):**
  - During live Guided sessions and async artifact grading in `apps/learn-web/app/teacher`, Mind generates structured `mindSuggestions[]` (e.g., recurring Dominican coda-deletion alerts, suggested 60-second contrast drills, CEFR rubric anchor reminders, and learner confidence signals).
  - **Strict Isolation Contract:** `mindSuggestions[]` are **teacher-only**. They MUST NEVER be serialized into learner API responses, learner UI state, or learner-readable Firestore documents. Enforcement occurs at both the server response projection boundary and Firestore security rules.
  - Teachers may accept, edit, or dismiss any `mindSuggestions[]` item; only teacher-confirmed feedback becomes visible to the learner under `authority: "human_teacher"`.

### 3.3 Zero-OAuth Service Account Google Calendar Bridge

All live human sessions (`Guided Pod`, `1:1 Tactical`, `1:1 Intensive`, and `Modular Human Credit` bookings) are orchestrated through a **Zero-OAuth Service Account Google Calendar Bridge** inside Core:

- **Zero Personal OAuth Sprawl:** Teachers do not connect personal Google accounts or manage expiring OAuth refresh tokens. Core authenticates server-to-server using a provisioned Google Cloud / Workspace Service Account (`GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON` and calendar resource config from environment variables) to create, reschedule, and cancel Google Calendar events with Google Meet conferencing links.
- **Deterministic Booking State:** Booking creation runs inside a Core transaction that verifies entitlement/credit balance, reserves the teacher availability slot, mints the Google Calendar + Meet event, persists the booking record with `calendarEventId` and `meetUrl`, and emits learner/teacher notifications.
- **Attendance → Payroll Integrity:** Completed bookings require verified teacher attendance sign-off (`authority: "human_teacher"`) before triggering the corresponding variable teacher payroll ledger entry (Section 7.3).

---

## 4. Learner Product Portfolio (Asymmetric Dual-Door)

Lurexa acquires learners through **two distinct value doors** — structured English mastery (**Learn**) or immediate spoken fluency & pronunciation coaching (**Coach**) — without forcing early buyers to pay for capabilities they are not yet using, while making **Ultra** and **Guided** the obvious high-value consolidation tiers.

### 4.1 Consumer & Guided Plan Matrix

| Tier | Commercial Role | Canonical PPP Pricing (`subscription.ts` DR / US) | Learn Access | Coach Access | Career Tracks (6 Live / 36 Modules) | Voice Engine & Monthly Quotas | Live Human Instruction |
|---|---|---|---|---|---|---|---|
| **Basic** | Free entry & placement | Free (`RD$0` / `$0`) | CEFR diagnostic + trial modules + `40` AI turns/mo | Entry Coach trial | Locked | Google Cloud TTS `Neural2` · **`25` Cascaded min/mo target** *(currently `15m` in `subscription.ts`; updating in Step 1 w/ R2 caching)* · No Gemini Live | None (eligible for add-on packs where policy allows) |
| **Learn Plus** | Single-product Learn door (7-Day Trial) | DR `RD$430/mo` (`RD$358/mo` annual) · US `$12.99/mo` (`$10.83/mo` annual) | Full CEFR A1–C2 curriculum + `1,000` AI turns/mo + `1` offline module | Basic preview only (no full Coach) | **Locked** (Owner Decision A1 — upgrade to Ultra/Guided) | Google Cloud TTS `Neural2` · **`60` Cascaded min/mo** · No Gemini Live | Optional add-on packs |
| **Coach Plus** | Single-product Coach door (7-Day Trial) | DR `RD$490/mo` (`RD$408/mo` annual) · US `$14.99/mo` (`$12.49/mo` annual) | Basic preview only (no full Learn) | Full Coach studio + `300` AI turns/mo + **BPO & Hospitality Coach packs** (Owner Decision A1) | Learn Career Track modules locked; **BPO & Hospitality Coach packs surfaced** | Google Cloud TTS `Chirp 3: HD` · **`180` Cascaded min/mo** · No Gemini Live | Optional add-on packs |
| **Lurexa Ultra** | Full AI ecosystem consolidation | DR `RD$800/mo` (`RD$667/mo` annual) · US `$24.99/mo` (`$20.83/mo` annual) | Full Learn A1–C2 + `2,500` AI turns/mo + unlimited offline + Capstones + real-time Learn↔Coach sync | Full Coach + all 84 packs + real-time sync | **All 6 live Career Tracks (36 modules) unlocked** (CEFR / Test-Out gated) | **`360` Cascaded min/mo** (`180m Chirp 3: HD` → `180m Neural2`) + **PCM16 Gemini Live `<= 60 min/mo`** *(soft-gated until Step 1 metering)* | Optional add-on packs |
| **Lurexa Guided Pod** | Ultra + small-group live pods | DR `RD$2,400/mo` (`RD$2,000/mo` annual) · US `$59/mo` (`$49/mo` annual) | Full Ultra Learn | Full Ultra Coach | **All 6 live Career Tracks unlocked** | Full Ultra voice (`360m` Cascaded w/ min-180 step-down + `<= 60m` Gemini Live) | Weekly live small-group Pod sessions (4–6 learners) + `authority: "human_teacher"` feedback |
| **Lurexa Guided 1:1 Tactical** | Ultra + targeted 1:1 coaching | DR `RD$4,200/mo` (`RD$3,500/mo` annual) · US `$99/mo` (`$82.50/mo` annual) | Full Ultra Learn | Full Ultra Coach | **All 6 live Career Tracks unlocked** | Full Ultra voice (`360m` Cascaded w/ min-180 step-down + `<= 60m` Gemini Live) | Scheduled 1:1 Tactical live sessions (25 min) + async teacher rubric checks |
| **Lurexa Guided 1:1 Intensive** | Ultra + intensive 1:1 acceleration | DR `RD$7,800/mo` (`RD$6,500/mo` annual) · US `$179/mo` (`$149/mo` annual) | Full Ultra Learn | Full Ultra Coach | **All 6 live Career Tracks unlocked** | Full Ultra voice (`360m` Cascaded w/ min-180 step-down + `<= 60m` Gemini Live) | High-frequency 1:1 Intensive sessions (50 min) + priority human Capstone & speaking reviews |
| **School Student Upgrade** | Subsidized add-on for enrolled school students | **DR `RD$300/mo`** (`RD$250/mo` annual; verified school roster required) | Full school-aligned Learn + `1,000` AI turns/mo + unlimited offline | Expanded Coach speaking studio | **All 6 live Career Tracks unlocked** (CEFR / Test-Out gated) | Google Cloud TTS `Neural2` · **`150` Cascaded min/mo** · No Gemini Live | School classroom teacher (via Learn Teacher Workspace) |

> **Pricing Governance Note:** Exact live checkout prices are resolved server-side from canonical Core pricing tables (`packages/types/src/subscription.ts` + active MoR price map / DR local tariff config) by customer currency/region. Product UIs must never hardcode ad-hoc price strings.

### 4.2 Modular Human Session / Review Packs & 7-Day Plus Trial

- **Modular Human Session / Review Packs (Add-Ons):** Learners on `Learn Plus`, `Coach Plus`, `Ultra`, or `School Student Upgrade` can purchase discrete, ledger-tracked add-on packs (1× 1:1 Tactical session, 1× 1:1 Intensive session, 1× Pod drop-in, or 4-packs / Human Speaking or Capstone Audit) with explicit expiry windows (**60 days for single sessions; 90 days for 4-packs**). Balances deduct atomically inside Core upon verified session confirmation or review submission.
- **7-Day Plus Trial:** Available once per verified Lurexa identity on either `Learn Plus` or `Coach Plus`. Activates explicit `status: "trialing"` entitlements with bounded trial anti-abuse caps (e.g., 30 Cascaded voice minutes / 50 AI turns during trial). Automatically recalculates back to `Basic` upon trial expiration unless converted via the active Global MoR or verified DR bank transfer.

---

## 5. Lurexa Teach Portfolio (`Teach Starter`, `Teach Pro`, `Teach for Schools`)

Consistent with the authoritative **Learn / Teach Product Boundary** (`Docs/Product/LUREXA_LEARN_TEACH_BOUNDARY.md`), `apps/teach-web` (`teach.lurexa.org`) is strictly Lurexa's educator professional development, methodology, and certification platform — never the classroom operations workspace (`apps/learn-web/app/teacher`).

| Offer | Audience | Commercial Model | Core Capabilities & Guardrails |
|---|---|---|---|
| **Teach Starter** *(supersedes "Teach Basic")* | Pre-service & practicing teachers exploring Lurexa Teach | Free entry (`RD$0` / `$0`) | Educator profile onboarding, foundational methodology previews, **B1+ Pre-Service Bridge** diagnostic & entry checklist, peer community read access. Does not issue certification. |
| **Teach Pro** *(supersedes "Teach Plus")* | Individual educators & aspiring English teachers | Individual PPP subscription (DR/Global via Dual-Rail Billing) | Full T1–T5 pedagogical curriculum, interactive classroom simulations, portfolio evidence reviews, full **B1+ Pre-Service Bridge** English proficiency ramp, eligibility for `T1–T2` pedagogy micro-credentials (`B1+`) and the **B2+ English-Teaching / Guided Gate**, and **25% Ultra discount** on a personal Lurexa Ultra subscription under the same Lurexa identity. |
| **Teach for Schools** | Schools, universities, ministries & teacher academies | Institutional organization contract (quote-based) | Cohort-managed `Teach Pro` seats, academic coordinator oversight, institutional PD compliance & credential reporting, optional bundling with Lurexa Learn school deployments. |

### 5.1 Proficiency Bridges, Certification Gates & Educator Grants

- **B1+ Pre-Service Bridge:** Structured pedagogical + communicative bridge inside Teach (connected via Product Bridge to Learn/Coach) supporting Dominican pre-service and early-career teachers currently at A2+/B1 to build reliable B1+→B2 classroom English without stigmatizing their L1 background.
- **Dual-Axis `B2+` Certification Gate (Ratified 2026-12-28):** **`B2+` English proficiency applies strictly to English-teaching certification and Lurexa Guided instructional rosters**, while **`B1+` educators may earn `T1–T2` pedagogy micro-credentials** (keeping CEFR and `TCH.*` reporting separate). **Commercial invariant:** Purchasing `Teach Pro` unlocks preparation and assessment attempts — it **never** grants educator qualification or institutional teaching authorization by subscription alone.
- **25% Ultra Discount:** Active `Teach Pro` subscribers and Core-verified practicing educators receive an automatic **25% discount** on personal `Lurexa Ultra` subscriptions (applied via active MoR coupon/price tier or verified DR transfer tariff).
- **Core-Governed Educator Grants:**
  - **`educator.teach_grant`:** Explicit Core entitlement granting authorized `Teach Pro` access (for partner-school educators, scholarship cohorts, or internal Lurexa instructors) without individual consumer payment.
  - **`educator.coach_full`:** Explicit Core entitlement granting verified practicing educators full Coach Cascaded speaking practice (`120–180` min/mo Google Cloud TTS) under their existing Lurexa identity for personal fluency development, strictly isolated from student learner-model records.

---

## 6. Institutional Portfolio (`Lurexa Business / School`)

`Lurexa Business / School` is an **organizational contract model** (`model: "organization_contract"`), never a consumer Basic/Plus/Ultra tier and never fabricated into artificial public `Business Basic / Pro / Enterprise` SKUs.

### 6.1 Lurexa for Schools (K–12, Language Institutes & Universities)

- **Commercial Unit:** Section/cohort or annual seat contract + pooled AI/voice allowance + optional physical/hybrid Lurexa teacher deployment (governed by internal Core payroll guardrails maintained outside this public repo).
- **Operational Workspace:** Teachers manage rosters, assignments, speaking evidence, and teacher-only `mindSuggestions[]` inside `apps/learn-web/app/teacher`.
- **B2B2C Expansion Flywheel (`School Student Upgrade`):** Students enrolled in a contracted school organization can independently activate the subsidized **`School Student Upgrade` (`RD$300/mo`)** via DR Bank Transfer or active Global MoR to unlock **`150` Cascaded voice min/mo** and **all 6 live Career Tracks** outside school hours without disrupting school tenant boundaries.
- **Educator Upskilling:** Schools may attach `Teach for Schools` seats and `educator.teach_grant` allocations under the same organization contract.

### 6.2 Lurexa Business (Workforce & Industry Employers)

- **Target Verticals (Aligned to the 6 Live Career Tracks):** BPO/CX & Tech Support, Luxury Hospitality & Tourism, Nearshore Software Engineering, Remote Ops & B2B Sales, Bilingual Healthcare & Medical Tourism, and Global Logistics / Free-Zone Trade.
- **Commercial Unit:** Hybrid organization contract (contracted product attachments across Learn, Coach, Teach, Admin, Insight, Studio + seat allowance + pooled AI/voice usage with optional per-learner caps + negotiated SLA/onboarding).
- **Pricing:** Strictly **contract / quote-based**. Public surfaces must communicate organizational capabilities, pooled usage governance, Insight analytics, SSO, and audit export without inventing a public per-seat price.

---

## 7. AI Stack, Voice Policy & Teacher Payroll Architecture

### 7.1 AI Runtime Stack (Governed by Lurexa Mind AI Gateway)

- **Primary Dialogue & Tutoring Runtime:** **Direct Gemini (`GEMINI_API_KEY`)** in production with static system-prompt caching, bounded rolling conversation history, 15s provider timeout, single transient retry, circuit breaker, and deterministic pedagogical fallback. *(Legacy OpenRouter routing defaults remaining in code are scheduled for removal in `ROADMAP.md` Step 4.)*
- **Async Diagnostic & Linguistic Intelligence:** `Gemini 2.5 Flash` (structured JSON mode) computing CEFR rubrics and Dominican Spanish L1-transfer vectors (final consonant deletion, liquid neutralization, `/s/`-cluster epenthesis, vowel tenseness/duration, 3rd-person singular inflection, interdental stopping) non-blocking after turn completion.

### 7.2 Voice Policy & Provider Governance (ElevenLabs Prohibited)

| Voice Path | Provider / Codec | Entitled Tiers | Monthly Cap & Step-Down Policy | Rationale |
|---|---|---|---|---|
| **Standard & Premium Cascaded TTS** | **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** | All consumer & institutional tiers | `Basic`: **25m target** *(currently `15m` in `subscription.ts`; raising in `ROADMAP.md` Step 1 w/ R2 caching)* (`Neural2`) · `Learn Plus`: 60m (`Neural2`) · `Coach Plus`: 180m (`Chirp 3: HD`) · `School Upgrade`: 150m (`Neural2`) · `Teach Pro`: 60m (`Neural2`) · `Ultra`/`Guided`: **360m hard cap** with **automatic minute-180 step-down** (`Chirp 3: HD` min 1–180 → `Neural2` min 181–360) | High-naturalness HD voice at sustainable PPP cost; min-180 step-down keeps heavy Ultra usage predictable without degrading intelligibility. |
| **Full-Duplex Live Streaming** | **Gemini Live (`PCM16`)** | **`Ultra` and `Guided` only** (plus explicitly contracted Business seats) | **`<= 60 min/mo` hard ceiling** per learner; automatic graceful fallback to Cascaded mode when exhausted *(actual-duration metering tracked in `ROADMAP.md` Step 1)* | Bounds highest-COGS real-time audio exposure per Ultra learner. |
| **Static Curriculum Audio Caching** | Cloudflare R2 / Media Edge Cache (`media-edge-cache.server.ts`, `media.lurexa.org`) | All tiers | Pre-synthesized / cached curriculum & recurring feedback phrases served from edge cache | Eliminates repeat synthesis billing on high-traffic A1–C2 lesson prompts. |
| **ElevenLabs (Legacy v1)** | ~~ElevenLabs~~ | **NONE — PROHIBITED** | **Hard-blocked and removed from live consumer tiers.** | Eliminates high-COGS TTS exposure incompatible with DR/LATAM PPP plans. |

### 7.3 Teacher Payroll Ledger Architecture

All educator compensation is governed by Core payroll ledgers (`teacher-payout-ledger.server.ts`) tied to verified attendance or `authority: "human_teacher"` rubric completion — never unverified manual spreadsheets:

| Delivery Mode | Verified Unit | Payout Rate Authority | Verification Trigger |
|---|---|---|---|
| **Physical / Hybrid School Section** | Contracted section / month | Configured in private Core ops config (`ROADMAP.private.md`) | Active school organization contract + monthly section attendance confirmation |
| **Online 1:1 Intensive Session** | Verified 50-min live 1:1 session | Configured in private Core ops config | Core Calendar Bridge booking + `authority: "human_teacher"` attendance & summary sign-off |
| **Online Guided Pod Session** | Verified live Pod session (4–6 learners) | Configured in private Core ops config | Core Calendar Bridge booking + verified Pod attendance log |
| **Online 1:1 Tactical Session** | Verified 25-min live Tactical check-in | Configured in private Core ops config | Core Calendar Bridge booking + verified Tactical feedback note |
| **Async Human Evidence / Capstone Review** | Verified spoken/capstone rubric audit | Configured in private Core ops config | Submitted `authority: "human_teacher"` rubric completion with provenance record |

*(Internal contribution-margin targets and unit-payout figures are intentionally redacted from this public repository and maintained in private operational records.)*

---

## 8. Dual-Rail Billing (Provider-Agnostic Global MoR + `DR Local Bank Transfer + WhatsApp 0% Fee`)

### 8.1 Core Billing Authority Invariant

Payment rails are **commercial event producers**, never authorization authorities:

`Active Global MoR Webhook (Dodo Payments target / Paddle dormant) OR Admin-Verified DR Bank Transfer → Core NormalizedBillingEvent → Core Entitlement Snapshot → Runtime Capability Authorization`

### 8.2 Rail 2 — Provider-Agnostic Global Merchant of Record (Targeting `Dodo Payments`)

- **Scope:** Global and Dominican credit/debit cards, digital wallets, multi-currency PPP catalogs, 7-day Plus trials, recurring subscriptions, upgrades/downgrades, proration, dunning, refunds, and self-service customer portal.
- **Provider Strategy:** Target **Dodo Payments** behind a provider-neutral `BillingProviderAdapter` (`BILLING_MOR_PROVIDER=dodo|paddle`), keeping existing **Paddle Billing v2** code dormant/optional and retiring legacy Stripe code (`ROADMAP.md` Step 3).
- **Security & Idempotency:** Strict HMAC signature verification, 300s timestamp replay tolerance, idempotent `billing-events` ledger, and event-timestamp monotonicity (rejecting out-of-order stale events).

### 8.3 Rail 1 — DR Local Bank Transfer + WhatsApp 0% Fee (Active for Wave 1)

- **Scope:** Zero-fee local Dominican Republic settlement (`RD$` transfers across major DR banks) for `Learn Plus`, `Coach Plus`, `Ultra`, `Guided`, add-on packs, `School Student Upgrade (RD$300/mo)`, `Teach Pro`, and institutional invoices.
- **Environment-Driven DR Bank Configuration:**
  - All local bank account details (bank names, account numbers, account types, beneficiary legal name, RNC/ID, and WhatsApp billing verification phone number) MUST be supplied via server environment configuration and served through an authenticated Core API endpoint (moving off `NEXT_PUBLIC_*` in `ROADMAP.md` Step 1).
  - Hardcoding real bank account numbers or personal phone numbers in React components, static docs, or client bundles is strictly prohibited.
- **Deterministic Verification Flow:**
  1. Learner selects **DR Local Bank Transfer (0% Fee)** at checkout for a canonical SKU/period.
  2. Core creates an invoice in `status: "pending_verification"` with a unique reference code (e.g., `LRX-202612-8472`), exact `RD$` total, and expiry timer (48 hours).
  3. Learner completes bank transfer and submits receipt reference / proof via the pre-filled WhatsApp confirmation link (or receipt upload).
  4. Platform billing operator verifies funds in **`apps/admin-portal`** and clicks **Approve Payment** (or **Reject with Reason**).
  5. Core atomically marks the invoice `paid`, writes an immutable `payment` record (`provider: "dr_bank_transfer"`, `feeAmount: 0`, `verifiedByAdminId`), recalculates and activates the learner's **Core Entitlement Snapshot** for the exact paid billing period, and appends an audit log entry.

---

## 9. Forensic Remediation Backlog (Reconciled Against `df90571`)

### 9.1 Already Completed & Verified at `df90571` (Do Not Re-Build)

- **6 Live Career Tracks / 36 Authored Modules** + dynamic industry filter pills + Career Readiness Test-Out + Coach Product Bridge + hardened Firestore rules (PRs `#136` and `#137`).
- **8 Provisioned Cloudflare Workers** (`deployment/products.json`), R2 incremental/media caching, native `RATE_LIMITER`, and Web Vitals RUM.
- **Full Authored A1–C2 CEFR Curricula** + 48 Coach speaking packs + Dominican L1-transfer linguistic intelligence pipeline.
- **Core Capability Registry & Enforcement Chain** (`authorizeCommercialCapability`, `UsageLedgerService`, `BusinessUsageService`, `educator.coach_full`).

### 9.2 Active Forensic Remediation Items (Sprint 1–3 Scope)

| ID | Priority | Verified File(s) at `df90571` | Current v1 Drift / Gap | Required v2.0 Remediation |
|---|---|---|---|---|
| **REM-01** | **P0** | `packages/types/src/subscription.ts`, `packages/types/src/commercial-benefits.ts` | Still exposes `$9.99`/`$19.99`, `"Teach Plus"`, `"5 mins/day"`, `"300+"`, and `PLUS_ELEVENLABS_ENTITLEMENTS`. | Replace with canonical v2.0 Asymmetric Dual-Door PPP catalog (`RD$430`/`490`/`800`, `School Student Upgrade RD$300/mo`, `Guided`, `Teach Starter`/`Teach Pro`), bounded `15m` (`25m` target in Step 1)/`60m`/`150m`/`180m`/`360m` Cascaded quotas + `<= 60m` Gemini Live, and remove ElevenLabs consumer entitlements. |
| **REM-02** | **P0** | `packages/backend/src/speech-gateway.server.ts`, `packages/types/src/capability-registry.ts` | `SpeechGateway` still routes `premium_voice` to `"elevenlabs"`; `CAPABILITY_REGISTRY` lists `speechProvider: "elevenlabs"` on `coach.premium_voice`. | Migrate `SpeechGateway` to **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)**, implement **Ultra minute-180 step-down** (`Chirp 3: HD` → `Neural2` to `360m`), and hard-reject any consumer `"elevenlabs"` provider request. *(REST + R2 migration tracked in `ROADMAP.md` Step 1.)* |
| **REM-03** | **P0** | `packages/backend/src/specialized-tracks-access.server.ts`, `packages/backend/src/coach-catalog.ts` | `evaluateSpecializedTrackAccess` currently unlocks 1 selectable Career Track on `Learn Plus`. | Enforce **Owner Decision A1**: lock Career Tracks on `Learn Plus` (clear upgrade CTA to `Ultra`/`Guided`), keep all 6 live tracks unlocked on `Ultra`/`Guided`/`School Upgrade`/`Business`, and surface BPO & Hospitality Coach packs in `Coach Plus`. |
| **REM-04** | **P0** | `packages/backend/src/coach-live-streaming.server.ts`, `packages/types/src/capability-registry.ts` | `coach.live_streaming` allows `plus` with `120` min quota; server service contains stubbed turn handling. | Restrict `coach.live_streaming` strictly to `Ultra`, `Guided`, and contracted Business; enforce **`<= 60 min/mo` PCM16 Gemini Live** quota with transactional UsageLedger deduction and graceful Cascaded fallback. *(Actual-duration metering & stub deletion tracked in `ROADMAP.md` Steps 1 & 4.)* |
| **REM-05** | **P0** | `packages/backend/src/billing/*`, `packages/types/src/commercial-billing.ts` | Billing adapter and webhook processor are Stripe-only (`provider: "stripe"`). | Introduce provider-agnostic Global MoR adapter (targeting `Dodo Payments`; `Paddle Billing v2` dormant/optional) and `dr-bank-transfer.ts` (env-driven DR bank config + `pending_verification` workflow + `apps/admin-portal` approval queue); remove legacy Stripe files (`ROADMAP.md` Step 3). |
| **REM-06** | **P1** | `apps/learn-web/app/billing/page.tsx`, `apps/web` pricing surfaces, `apps/coach-web`, `apps/teach-web` | Billing & pricing UIs still render ElevenLabs badges, `"Teach Plus"`, and v1 prices. | Reconcile all public & in-app billing UIs to consume canonical v2.0 PPP definitions (`subscription.ts`), Dual-Rail checkout, and explicit capability/exclusion disclosures (`ROADMAP.md` Step 1 fixes `?plan=`, hardcoded prices, and 60d/90d copy). |
| **REM-07** | **P1** | `packages/backend/src/educator-access.server.ts`, `apps/teach-web` | Missing `Teach Starter` / `Teach Pro` / `Teach for Schools` commercial state, `educator.teach_grant`, B1+ Pre-Service Bridge state, B2+ Certification Gate enforcement, and 25% Ultra discount hook. | Implement Teach v2.0 entitlement resolution, `educator.teach_grant`, B1+ Bridge / B2+ Gate server enforcement, and 25% Ultra discount calculation. |
| **REM-08** | **P1** | `apps/learn-web/app/teacher`, `packages/backend/src/*`, `firestore.rules` | Missing `authority: "human_teacher"` provenance distinction, teacher-only `mindSuggestions[]` AI Thinking Bubbles, Zero-OAuth Service Account Google Calendar Bridge, and Teacher Payroll Ledger. | Implement Human-in-the-Loop provenance & isolated `mindSuggestions[]`, Zero-OAuth Google Calendar Bridge, Guided/pack booking flows, and Core Teacher Payroll Ledger (rates stored in private operational config). |
| **REM-09** | **P2** | `scripts/verify-phase15-20.mjs`, `scripts/verify-commercial-billing-hardening.mjs`, `tests/unit/*` | Verifiers still assert legacy `$9.99`/`$19.99`, `"Teach Plus"`, and Stripe-only provider assumptions. | Update automated verifiers and unit/integration tests alongside code migrations so CI enforces v2.0 commercial truth end-to-end. |

---

## 10. Execution Sequence (Superseded by Root `ROADMAP.md`)

> Active execution steps, owners, target files, and exit gates are now maintained exclusively in root [`ROADMAP.md`](../../ROADMAP.md) (**Steps 0 → 6**). Do not duplicate sprint checklists here.

---

## 11. Commercial Policy Acceptance Criteria & Hard Scope Freeze

### 11.1 Commercial Policy Acceptance Criteria

| Gate Domain | Mandatory Pass Criteria | Verification Method |
|---|---|---|
| **Commercial & Pricing Truth** | Zero active consumer references to ElevenLabs, `"Teach Plus"`, `"5 mins/day"`, `"300+"`, draft `RD$390`/`450`/`790`, or flat `$9.99`/`$19.99` across Docs, Types, and UI. Business remains contract/quote-based. | `pnpm verify:documentation-truth`, `verify-phase15-20.mjs` |
| **Voice & Quota Safety** | All consumer TTS routes through Google Cloud TTS (`Chirp 3: HD` / `Neural2`); Ultra steps down at minute 180 (`360m` cap); ElevenLabs consumer requests fail closed; PCM16 Gemini Live rejects non-Ultra/Guided and caps at `<= 60 min/mo`. | `pnpm verify:speech-runtime`, SpeechGateway & LiveStreaming tests |
| **Career Track Gating (Decision A1)** | `Learn Plus` sees Career Tracks locked with upgrade guidance; `Ultra`, `Guided`, `School Upgrade`, and `Business` unlock all 6 live tracks (36 modules) subject to CEFR/Test-Out; `Coach Plus` surfaces BPO & Hospitality Coach packs. | `tests/unit/career-tracks.test.ts` + server entitlement tests |
| **Dual-Rail Billing Integrity** | Active Global MoR signed webhooks (invalid signature, replay, duplicate, out-of-order rejected); DR Bank Transfer uses server-configured bank config and activates entitlements strictly after Admin approval; zero payment-provider status used directly for runtime authz. | Billing webhook & DR transfer integration suite + `apps/admin-portal` audit logs |
| **Human-in-the-Loop & Isolation** | `mindSuggestions[]` never returned to learner sessions or readable by learner UIDs in Firestore; `authority: "human_teacher"` overrides AI rubric drafts while preserving provenance; Zero-OAuth Calendar Bridge creates/cancels Meet events without teacher OAuth tokens. | Firestore rules tests (`pnpm test:learn-rules`) + Calendar & Teacher API integration tests |
| **Teach & Certification Guardrails** | `Teach Starter`, `Teach Pro`, `Teach for Schools`, `educator.teach_grant`, and 25% Ultra discount resolve via Core; paying for `Teach Pro` never bypasses the B2+ Certification Gate or grants institutional teaching authorization. | `test:educator-growth-integration` + Teach entitlement unit tests |
| **Teacher Payroll Integrity** | Payroll ledger accrues payouts strictly from verified Core attendance/review events with idempotent keys using private operational rate configs. | Payroll ledger unit & reconciliation tests |
| **Platform & Cloudflare Readiness** | All 8 Cloudflare Workers build cleanly; Core/Mind boundaries intact; WCAG 2.2 AA & RUM checks pass. | `pnpm verify:local`, `pnpm verify:cloudflare`, `pnpm build:workers` |

### 11.2 Hard Scope Freeze (Explicit v2.0 Non-Goals)

To protect solo + AI-agent focus, the following items are **explicitly frozen out of v2.0 scope**:

1. **No ElevenLabs consumer re-introduction** under any individual, school, or guided tier.
2. **No `Lurexa Marketplace` or public third-party developer APIs.**
3. **No standalone `Lurexa Community` social feed product** (peer collaboration remains bounded inside Teach/cohort flows).
4. **No standalone `Lurexa Campus` Cloudflare Worker (`apps/campus-web`)** — Campus is deferred as a future institutional shell inside `apps/admin-portal`.
5. **No native iOS/Android App Store IAP billing integration inside `apps/mobile`** during the v2.0 window (web Dual-Rail Billing is authoritative).
6. **No expansion to non-Spanish L1 target markets** until Dominican Republic beachhead conversion, retention, and unit-economics KPIs are validated.
7. **No per-teacher personal Google OAuth calendar integrations** (Zero-OAuth Service Account Bridge only).
8. **No silent/automatic billing reconciliation repairs** (discrepancies are surfaced to platform operators in `apps/admin-portal` for audited resolution).

---

## 12. Historical Sprint 1–3 Delivery Record (Merged to `main`)

*Reconciled: 2026-12-28 (Sprints 1–3 merged via PRs `#138–#140`; subsequent operational hardening through PR `#154`)*

| Sprint | Merged PR / Commit Reference | Scope & Verified Deliverables | Status |
|---|---|---|---|
| **Sprint 1** | PR `#138` (`feat/commercial-v2-sprint-1`, `aa4ab4d`) | **Core Commercial Lockdown, Voice Policy & Thinking Bubbles:** Canonical v2.0 Asymmetric Dual-Door PPP types & capability registry (`REM-01`); Google Cloud TTS (`Chirp 3: HD` + `Neural2`) lock with Ultra minute-180 step-down & consumer ElevenLabs hard-block (`REM-02`); Career Track Owner Decision A1 gating (`REM-03`); teacher-only AI Thinking Bubbles (`mindSuggestions[]`) & `authority: "human_teacher"` provenance; DR Local Bank Transfer + WhatsApp 0% Fee checkout & Admin manual grants (`educator.teach_grant`, `educator.coach_full`). | **Merged to `main`** |
| **Sprint 2** | PR `#139` (`feat/commercial-v2-sprint-2`, `5ddd620`) | **Billing v2, Zero-OAuth Calendar Bridge, Human Packs & Teacher Payroll:** Paddle Billing v2 adapter/webhooks (now dormant pending Dodo cutover), 7-day Plus trial lifecycle (`trial-lifecycle.server.ts`), add-on session/review packs (`human-credits.server.ts`), Zero-OAuth Service Account Google Calendar Bridge (`calendar-sync.service.ts`), Core Teacher Payroll Ledger (`teacher-payout-ledger.server.ts`), B1+ Pre-Service Future Educator Bridge CTA, WhatsApp retention reminders. | **Merged to `main`** |
| **Sprint 3** | PR `#140` (`feat/commercial-v2-sprint-3`, `4aa8950`) | **Teach Pro, Business Quotas, Phonemic Heatmaps & B2B Playbook:** Lurexa Teach Pro launch & B2+ credential floor, Business pooled/per-seat quotas, Cohort Phonemic Heatmaps, and [`LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md`](LUREXA_B2B_PILOT_CASE_STUDY_PLAYBOOK.md). | **Merged to `main`** |

### Remaining Rollout & Hardening Steps

See root [`ROADMAP.md`](../../ROADMAP.md) **Steps 1 → 6** for the single authoritative ordered list (Wave 1 P0 blockers, DR Rail 1 activation, provider-agnostic Global MoR / Dodo Payments cutover, Direct Gemini lock, Signature UX/a11y/offline polish, and empirical `es-DO` calibration).


