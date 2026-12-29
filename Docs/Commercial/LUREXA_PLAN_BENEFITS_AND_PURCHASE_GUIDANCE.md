# Lurexa Plan Benefits & Purchase Guidance (v2.0)

**Status:** Authoritative commercial communication guidance — synced to `packages/types/src/subscription.ts` & [`ROADMAP.md`](../../ROADMAP.md) (2026-12-28)  
**Policy Reference:** [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

> **Supersession Notice (v1 → v2.0):** Legacy flat USD pricing (`$9.99` / `$19.99`), draft v2.0 placeholder pricing (`RD$390` / `RD$450` / `RD$790`), ElevenLabs consumer voice entitlements, `"Teach Plus"` / `"Teach Basic"` naming, `"5 mins/day"` Basic voice copy, `"300+"` unbounded Ultra voice copy, and single-track `Learn Plus` Career Track unlocking are **superseded and retired**. **ElevenLabs is explicitly prohibited in all live consumer tiers**; live consumer voice runs exclusively on **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** and **PCM16 Gemini Live (`<= 60 min/mo` on Ultra and Guided only, soft-gated until actual-duration metering ships)**.

---

## Purpose

A customer must understand exactly what they are buying before completing checkout (**Rail 1:** `DR Local Bank Transfer + WhatsApp 0% Fee`, primary during Wave 1; **Rail 2:** international card checkout gated behind a waitlist until the provider-agnostic Global MoR targeting **Dodo Payments** clears compliance).

The commercial experience must clearly explain:
1. what the plan is for;
2. who it is for;
3. the principal benefits, voice engine, and exact monthly quotas it provides;
4. what the customer does not receive;
5. how it relates to other Lurexa products under one shared `.lurexa.org` identity;
6. whether the purchase is an individual subscription, a subsidized school student upgrade, a session/review add-on pack, a Core-verified educator grant, or an organizational contract.

This document defines customer-facing meaning. It does not replace Lurexa Core entitlement enforcement.

---

## Individual Learner Choices (Asymmetric Dual-Door PPP Portfolio)

Lurexa offers two single-product entry doors (**Learn Plus** or **Coach Plus**) calibrated with DR and US/Global PPP pricing, converging into **Lurexa Ultra** (full AI ecosystem + all 6 Career Tracks + Gemini Live) and **Lurexa Guided** (Ultra + live human instruction).

### Basic — Free (`RD$0` / `$0`)

**Purpose:** Let a new learner discover their CEFR level and experience Lurexa before subscribing.

**Principal benefits:** Adaptive CEFR placement diagnostic; trial modules; `40` AI tutor conversational turns/month; **`25` Cascaded voice minutes/month target** *(currently `15m` in `subscription.ts`, updating to `25m` with R2 curriculum audio caching in `ROADMAP.md` Step 1 — explicit monthly cap, never marketed as daily minutes)* powered by **Google Cloud TTS (`Neural2`)**.

**What it is not:** Basic is an entry experience, not full access to Learn, Coach, or Teach. It does not include Career Tracks, `Chirp 3: HD` voice, PCM16 Gemini Live, offline downloads, or live human sessions.

### 7-Day Plus Trial

Available once per verified Lurexa identity on either **Learn Plus** or **Coach Plus**. Activates explicit `status: "trialing"` entitlements with bounded trial allowances and automatically returns to **Basic** on expiration unless converted via the active Global MoR (once live) or an Admin-verified DR bank transfer.

### Learn Plus — Single-Product Learn Door

**Canonical Pricing (`subscription.ts`):** DR **`RD$430/mo`** (`RD$358/mo` annual) · US **`$12.99/mo`** (`$10.83/mo` annual).

**What the customer is buying:** Full access to the **Lurexa Learn** CEFR A1–C2 curriculum experience under their existing Lurexa identity.

**Primary value:** Systematic English development across all seven skills (listening, speaking, reading, writing, vocabulary, grammar, and phonetics) with Dominican Spanish L1-transfer support.

**Principal benefits:** Full Learn CEFR A1–C2 curriculum access; `1,000` AI turns/month; **`60` Cascaded voice minutes/month** powered by **Google Cloud TTS (`Neural2`)**; `1` offline module where supported; continued progress on the learner's single evolving Learner Model.

**Not included:** Full Coach entitlement; **Career & Industry Tracks** (locked on `Learn Plus` per Owner Decision A1 — upgrade to `Ultra`, `Guided`, or `School Student Upgrade` to unlock all 6 live tracks); full Teach entitlement; cross-product Learn ↔ Coach real-time sync; PCM16 Gemini Live.

### Coach Plus — Single-Product Coach Door

**Canonical Pricing (`subscription.ts`):** DR **`RD$490/mo`** (`RD$408/mo` annual) · US **`$14.99/mo`** (`$12.49/mo` annual).

**What the customer is buying:** Full access to the **Lurexa Coach** adaptive speaking and pronunciation studio under their existing Lurexa identity.

**Primary value:** Focused spoken-English development optimizing for intelligibility, naturalness, fluency, pronunciation refinement, and spoken confidence — never accent erasure.

**Principal benefits:** Full Coach speaking studio access; `300` AI turns/month; **`180` Cascaded voice minutes/month** powered by **Google Cloud TTS (`Chirp 3: HD`)**; Dominican Spanish L1-transfer phonetics remediation; **BPO & Hospitality Coach speaking packs surfaced** inside Coach (Owner Decision A1) for immediate career-focused speaking practice.

**Not included:** Full Learn CEFR curriculum entitlement; Learn Career Track curriculum modules (all 6 tracks require `Ultra`, `Guided`, `School Upgrade`, or contracted Business Learn); full Teach entitlement; cross-product Learn ↔ Coach real-time sync; PCM16 Gemini Live.

---

## Lurexa Ultra — Full AI Ecosystem

**Canonical Pricing (`subscription.ts`):** DR **`RD$800/mo`** (`RD$667/mo` annual) · US **`$24.99/mo`** (`$20.83/mo` annual). Eligible verified educators and active `Teach Pro` subscribers receive a `25%` discount.

**Primary value:** Integrated cross-product Learn + Coach mastery with all 6 live Career Tracks, real-time Learner Model synchronization, and real-time full-duplex Gemini Live speaking.

**Principal benefits:**
- Full **Lurexa Learn** (A1–C2) + Full **Lurexa Coach** access;
- **All 6 live Career & Industry Tracks (36 authored modules)** — BPO/CX, Hospitality, Software/Nearshore Tech, Remote Ops/B2B Sales, Healthcare/Medical Tourism, and Logistics/Free-Zone Trade (subject to CEFR prerequisite or Career Readiness Test-Out);
- **`2,500` AI turns/month**;
- **`360` Cascaded voice minutes/month** powered by **Google Cloud TTS** (`180m` `Chirp 3: HD`, automatically stepping down to `180m` `Neural2` for minutes 181–360);
- **PCM16 Gemini Live (`<= 60 minutes/month`)** full-duplex real-time voice practice *(soft-gated to Cascaded `Chirp 3: HD` until actual-duration metering ships in `ROADMAP.md` Step 1)*;
- Real-time cross-product Learner Model synchronization (Coach ↔ Learn);
- Unlimited offline module downloads & integrated Capstone Project evaluation.

**Important boundary:** Ultra covers Learn + Coach + Career Tracks. Standalone **Lurexa Teach**, **Lurexa Studio**, **Lurexa Insight**, or live human Guided sessions are not automatically included unless explicitly acquired or granted by Core entitlement policy.

---

## Lurexa Guided Tiers & Modular Session / Review Packs

**Primary value:** Combines the full **Lurexa Ultra** AI ecosystem with scheduled live human instruction and verified `authority: "human_teacher"` feedback, orchestrated via Lurexa's Zero-OAuth Google Calendar Bridge.

- **Lurexa Guided Pod** *(DR `RD$2,400/mo` · `RD$2,000/mo` annual / US `$59/mo` · `$49/mo` annual)*: Full Ultra + weekly live small-group Pod sessions (4–6 learners) led by a verified human educator.
- **Lurexa Guided 1:1 Tactical** *(DR `RD$4,200/mo` · `RD$3,500/mo` annual / US `$99/mo` · `$82.50/mo` annual)*: Full Ultra + scheduled 25-minute 1:1 Tactical live coaching sessions + async `authority: "human_teacher"` rubric feedback.
- **Lurexa Guided 1:1 Intensive** *(DR `RD$7,800/mo` · `RD$6,500/mo` annual / US `$179/mo` · `$149/mo` annual)*: Full Ultra + high-frequency 50-minute 1:1 Intensive live coaching sessions + priority human Capstone and speaking evaluations.
- **Modular Session / Review Add-On Packs:** Learners on `Learn Plus`, `Coach Plus`, `Ultra`, or `School Student Upgrade` can purchase discrete live session or async review packs (**60-day expiry on single sessions; 90-day expiry on 4-packs**).

---

## School Student Upgrade — `RD$300/month` (`RD$250/mo` annual)

**Who it is for:** Students actively enrolled in a verified partner school organization using Lurexa Learn.

**Principal benefits:** **`150` Cascaded voice minutes/month** via **Google Cloud TTS (`Neural2`)**; **`1,000` AI turns/month**; unlimited offline caching; **all 6 live Career Tracks (36 modules)** unlocked (subject to CEFR / Career Readiness Test-Out).

**Not included:** PCM16 Gemini Live (requires upgrade to `Ultra` or `Guided`); standalone `Teach` access; unauthorized visibility outside the student's learner boundary.

---

## Lurexa Teach Portfolio & Verified Educator Benefits

Consistent with the **Learn / Teach Product Boundary**, **Lurexa Teach** (`teach.lurexa.org`) is Lurexa's educator professional development and certification platform — distinct from the operational teacher classroom workspace (`learn.lurexa.org/teacher`).

- **Teach Starter (Free):** Educator onboarding, foundational methodology previews, `25` AI classroom-simulator turns/month, **B1+ Pre-Service Bridge** diagnostic & entry pathway. Does not issue certification.
- **Teach Pro** *(DR `RD$550/mo` · `RD$458/mo` annual / US `$14.99/mo` · `$12.49/mo` annual)*: Full T1–T5 professional learning curriculum, `1,000` AI turns/month, `60m` `Neural2` TTS, interactive teaching simulations, portfolio evidence feedback, full **B1+ Pre-Service Bridge**, and a **`25%` discount on personal Lurexa Ultra**.
- **Teach for Schools (Organization Contract):** Quote-based institutional PD cohort contracts for schools, universities, and ministries.
- **Core Educator Grants (`educator.teach_grant` & `educator.coach_full`):**
  - **`educator.teach_grant`:** Core-resolved grant activating authorized `Teach Pro` access for verified partner-school educators, scholarship recipients, or Lurexa staff instructors without consumer card checkout.
  - **`educator.coach_full`:** Core-resolved verified educator benefit providing full Coach Cascaded speaking practice under the educator's existing Lurexa identity, strictly isolated from student learner-model data.

**Dual-Axis Certification Boundary (Ratified 2026-12-28):** Buying `Teach Pro` unlocks coursework and assessment attempts — it **never** confers educator qualification or institutional teaching authorization by subscription alone. **`B2+` English proficiency applies strictly to English-teaching certification and Lurexa Guided instructional rosters**, while **`B1+` educators may earn `T1–T2` pedagogy micro-credentials**.

---

## Institutional and Business Access (`Lurexa Business / School`)

Institutional and business deployments are **organizational contracts** (`model: "organization_contract"`), never consumer versions of Basic/Plus/Ultra.

Customer-facing surfaces explain contracted capabilities — including seats/sections, product bundles across Learn/Coach/Teach/Admin/Insight/Studio, pooled AI and voice quotas, administration/governance, Insight analytics, SSO, audit export, custom curricula, and optional physical/hybrid school instruction — without fabricating public per-seat Business prices or legacy Enterprise SKUs.

---

## Tiered Minor Access & Paid-Tier Guardian Policy (Ratified 2026-12-28)

- **Under 10:** Blocked server-side.
- **Ages 10–15:** Require a **School DPA or verifiable guardian consent ledger** before account activation/AI usage (zero independent self-serve checkout).
- **Ages 16–17:** May **self-initiate a FREE (`Basic`) learning account** under minor-safe guardrails, **but require verified guardian consent/payer (`18+` or School DPA) for any paid tier**.
- **Ages 18+:** Full independent self-serve signup and paid checkout.

---

## Account Continuity & Dual-Rail Checkout

- **Single `.lurexa.org` Identity:** Purchasing any plan or receiving an educator grant attaches to the user's single Lurexa identity. Adding another product later never requires a second account, and shared identity never automatically unlocks non-entitled products.
- **Dual-Rail Billing Options:**
  - **DR Local Bank Transfer + WhatsApp (0% Processing Fee) — Primary for Wave 1:** Available for Dominican Republic local `RD$` transfers. Bank account details and WhatsApp verification instructions are served dynamically from server environment config (never hardcoded in UI). Entitlements activate atomically in Core after Admin verification.
  - **International Card Checkout (Global MoR — Waitlist Until Active):** USD/international card buttons remain gated behind a waitlist CTA until the provider-agnostic Global MoR targeting **Dodo Payments** clears compliance (`Paddle Billing v2` remains dormant/optional).

---

## Purchase-Page Requirements

Every individual checkout flow must clearly answer before payment:
1. **What am I buying?** Exact v2.0 product and plan name (never legacy `"Teach Plus"` or generic `"Plus"`).
2. **Why would I buy it?** Primary purpose and practical learning or career benefits.
3. **What do I get?** Concrete capabilities, Google Cloud TTS (`Chirp 3: HD` / `Neural2`) Cascaded voice allowance (including Ultra minute-180 step-down to `360m`), PCM16 Gemini Live eligibility (`<= 60m/mo` on Ultra/Guided only), Career Track rules, and session/review pack expiry (`60d` single / `90d` 4-pack).
4. **What do I not get?** Explicit excluded products, locked Career Tracks on `Learn Plus`, no Gemini Live on Basic/Plus/School Upgrade, and dual-axis certification boundaries on Teach.
5. **How can I pay?** Primary DR Local Bank Transfer + WhatsApp (`0%` fee), plus international card waitlist until Global MoR clears.
6. **What happens to my account?** Same `.lurexa.org` Lurexa identity; additional products or packs can be added later without creating another account.

---

## Architectural Rule

Customer-facing benefit descriptions explain entitlements; they are never the authority that grants them.

The authoritative chain remains:

`Identity (.lurexa.org SSO) → Dual-Rail Billing Event / Core Educator Grant → Core Entitlement Snapshot → Capability Registry Authorization → Quota Enforcement → Product Runtime`
