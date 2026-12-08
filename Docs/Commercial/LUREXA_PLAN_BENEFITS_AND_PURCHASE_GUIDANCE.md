# Lurexa Plan Benefits & Purchase Guidance (v2.0)

**Status:** Authoritative commercial communication guidance for individual plan selection, guided coaching, school upgrades, and educator benefits  
**Date:** 2026-12-08 (Reconciled to v2.0 per [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md))

> **Supersession Notice (v1 → v2.0):** This v2.0 guidance supersedes the 2026-12-02 v1 edition. Legacy flat USD pricing (`$9.99` / `$19.99`), product-scoped or cross-product ElevenLabs voice entitlements, `"Teach Plus"` / `"Teach Basic"` naming, `"5 mins/day"` Basic voice copy, `"300+"` unbounded Ultra voice copy, and single-track `Learn Plus` Career Track unlocking are **superseded and retired**. **ElevenLabs is explicitly prohibited in all live consumer tiers**; live consumer voice runs exclusively on **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** and **PCM16 Gemini Live (`<= 60 min/mo` on Ultra and Guided only)**.

---

## Purpose

A customer must understand exactly what they are buying before completing checkout (via **Paddle Billing v2** or **DR Local Bank Transfer + WhatsApp 0% Fee**).

The commercial experience must clearly explain:
1. what the plan is for;
2. who it is for;
3. the principal benefits, voice engine, and exact monthly quotas it provides;
4. what the customer does not receive;
5. how it relates to other Lurexa products under one shared `.lurexa.org` identity;
6. whether the purchase is an individual subscription, a subsidized school student upgrade, a modular credit pack, a Core-verified educator grant, or an organizational contract.

This document defines customer-facing meaning. It does not replace Lurexa Core entitlement enforcement.

---

## Individual Learner Choices (Asymmetric Dual-Door PPP Portfolio)

Lurexa offers two single-product entry doors (**Learn Plus** or **Coach Plus**) calibrated with DR/LATAM and Global Purchasing Power Parity (PPP) pricing, converging into **Lurexa Ultra** (full AI ecosystem + all 6 Career Tracks + Gemini Live) and **Lurexa Guided** (Ultra + live human instruction).

### Basic — Free (`RD$0` / `$0`)

**Purpose:** Let a new learner discover their CEFR level and experience Lurexa before subscribing.

**Principal benefits:** Adaptive CEFR placement diagnostic; 3 level-matched trial modules; 40 AI tutor conversational turns/month; **15 Cascaded Coach voice minutes/month** (explicit monthly cap, never marketed as daily minutes) powered by **Google Cloud TTS (`Neural2`)**.

**What it is not:** Basic is an entry experience, not full access to Learn, Coach, or Teach. It does not include Career Tracks, `Chirp 3: HD` voice, PCM16 Gemini Live, offline downloads, or live human sessions.

### 7-Day Plus Trial

Available once per verified Lurexa identity on either **Learn Plus** or **Coach Plus**. Activates explicit `status: "trialing"` entitlements with bounded trial allowances and automatically returns to **Basic** on expiration unless converted via Paddle Billing v2 or an Admin-verified DR bank transfer.

### Learn Plus — Single-Product Learn Door (PPP Pricing)

**Target PPP Reference:** DR `RD$390/mo` target / Global `$6.99/mo` reference (exact checkout amount resolved server-side from canonical Core pricing tables).

**What the customer is buying:** Full access to the **Lurexa Learn** CEFR A1–C2 curriculum experience under their existing Lurexa identity.

**Primary value:** Systematic English development across all seven skills (listening, speaking, reading, writing, vocabulary, grammar, and phonetics) with Dominican Spanish L1-transfer support.

**Principal benefits:** Full Learn CEFR A1–C2 curriculum access; 200 AI tutor turns/month; **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** for Learn curriculum audio; 1 full offline module where supported; continued progress on the learner's single evolving Learner Model.

**Not included:** Full Coach entitlement; **Career & Industry Tracks** (locked on `Learn Plus` per Owner Decision A1 — upgrade to `Ultra`, `Guided`, or `School Student Upgrade` to unlock all 6 live tracks); full Teach entitlement; cross-product Learn ↔ Coach real-time sync; PCM16 Gemini Live.

### Coach Plus — Single-Product Coach Door (PPP Pricing)

**Target PPP Reference:** DR `RD$450/mo` target / Global `$7.99/mo` reference.

**What the customer is buying:** Full access to the **Lurexa Coach** adaptive speaking and pronunciation studio under their existing Lurexa identity.

**Primary value:** Focused spoken-English development optimizing for intelligibility, naturalness, fluency, pronunciation refinement, and spoken confidence — never accent erasure.

**Principal benefits:** Full Coach speaking studio access; **120 Cascaded Coach voice minutes/month** powered by **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)**; Dominican Spanish L1-transfer phonetics remediation; **BPO & Hospitality Coach speaking packs surfaced** inside Coach (Owner Decision A1) for immediate career-focused speaking practice.

**Not included:** Full Learn CEFR curriculum entitlement; Learn Career Track curriculum modules (all 6 tracks require `Ultra`, `Guided`, `School Upgrade`, or contracted Business Learn); full Teach entitlement; cross-product Learn ↔ Coach real-time sync; PCM16 Gemini Live.

---

## Lurexa Ultra — Full AI Ecosystem (PPP Pricing)

**Target PPP Reference:** DR `RD$790/mo` target / Global `$14.99/mo` reference (25% discount available for eligible verified educators and active `Teach Pro` subscribers).

**Primary value:** Integrated cross-product Learn + Coach mastery with all 6 live Career Tracks, real-time Learner Model synchronization, and real-time full-duplex Gemini Live speaking.

**Principal benefits:**
- Full **Lurexa Learn** (A1–C2) + Full **Lurexa Coach** access;
- **All 6 live Career & Industry Tracks (36 authored modules)** — BPO/CX, Hospitality, Software/Nearshore Tech, Remote Ops/B2B Sales, Healthcare/Medical Tourism, and Logistics/Free-Zone Trade (subject to CEFR prerequisite or Career Readiness Test-Out);
- **1,000 AI tutor turns/month**;
- **300 Cascaded voice minutes/month** powered by **Google Cloud TTS** (`Chirp 3: HD` for minutes 1–180, automatically stepping down to `Neural2` for minutes 181–300 to preserve sustainable unit economics);
- **PCM16 Gemini Live (`<= 60 minutes/month`)** full-duplex real-time voice practice (gracefully falls back to Cascaded mode once the 60-minute monthly Live allowance is used);
- Real-time cross-product Learner Model synchronization (Coach ↔ Learn);
- Unlimited offline module downloads & B1/B2/multi-level Capstone Project evaluation.

**Important boundary:** Ultra covers Learn + Coach + Career Tracks. Standalone **Lurexa Teach**, **Lurexa Studio**, **Lurexa Insight**, or live human Guided sessions are not automatically included unless explicitly acquired or granted by Core entitlement policy.

---

## Lurexa Guided Tiers & Modular Human Credits

**Primary value:** Combines the full **Lurexa Ultra** AI ecosystem with scheduled live human instruction and verified `authority: "human_teacher"` feedback, orchestrated via Lurexa's Zero-OAuth Google Calendar Bridge.

- **Lurexa Guided Pod** *(DR `RD$1,850/mo` target / Global `$34/mo` ref)*: Full Ultra (including all 6 Career Tracks, 300m Cascaded voice w/ min-180 step-down, and `<= 60m/mo` PCM16 Gemini Live) + weekly live small-group Pod sessions (4–6 learners) led by a verified human educator.
- **Lurexa Guided 1:1 Tactical** *(DR `RD$2,950/mo` target / Global `$59/mo` ref)*: Full Ultra + targeted 25-minute 1:1 Tactical live coaching sessions + async `authority: "human_teacher"` rubric feedback.
- **Lurexa Guided 1:1 Intensive** *(DR `RD$5,900/mo` target / Global `$119/mo` ref)*: Full Ultra + high-frequency 50-minute 1:1 Intensive live coaching sessions + priority human Capstone and speaking evaluations.
- **Modular Human Credits (Add-On Packs):** Learners on `Learn Plus`, `Coach Plus`, `Ultra`, or `School Student Upgrade` can purchase discrete human session or speaking-audit credit packs (1:1 Tactical, 1:1 Intensive, Pod drop-in, or Async Human Review) without switching to a full Guided subscription.

---

## School Student Upgrade — `RD$300/month`

**Who it is for:** Students actively enrolled in a verified partner school organization using Lurexa Learn.

**Principal benefits:** **150 Cascaded Coach voice minutes/month** via **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)**; expanded self-paced Learn practice (300 AI turns/month); **all 6 live Career Tracks (36 modules)** unlocked (subject to CEFR / Career Readiness Test-Out).

**Not included:** PCM16 Gemini Live (requires upgrade to `Ultra` or `Guided`); standalone `Teach` access; unauthorized visibility outside the student's learner boundary.

---

## Lurexa Teach Portfolio & Verified Educator Benefits

Consistent with the **Learn / Teach Product Boundary**, **Lurexa Teach** (`teach.lurexa.org`) is Lurexa's educator professional development and certification platform — distinct from the operational teacher classroom workspace (`learn.lurexa.org/teacher`).

- **Teach Starter (Free):** Educator onboarding, foundational methodology previews, **B1+ Pre-Service Bridge** diagnostic & entry pathway, and community observation. Does not issue certification.
- **Teach Pro (Individual PPP Subscription):** Full T1–T5 professional learning curriculum, interactive teaching simulations, portfolio evidence feedback, full **B1+ Pre-Service Bridge**, eligibility to attempt the **B2+ Certification Gate**, and a **25% discount on personal Lurexa Ultra**.
- **Teach for Schools (Organization Contract):** Quote-based institutional PD cohort contracts for schools, universities, and ministries.
- **Core Educator Grants (`educator.teach_grant` & `educator.coach_full`):**
  - **`educator.teach_grant`:** Core-resolved grant activating authorized `Teach Pro` access for verified partner-school educators, scholarship recipients, or Lurexa staff instructors without consumer card checkout.
  - **`educator.coach_full`:** Core-resolved verified educator benefit providing full Coach Cascaded speaking practice (120 min/month via Google Cloud TTS) under the educator's existing Lurexa identity, strictly isolated from student learner-model data.

**Non-Negotiable Certification Boundary:** Buying `Teach Pro` unlocks professional coursework and assessment attempts — it **never** confers educator qualification, bypasses the **B2+ Certification Gate**, or grants institutional teaching authorization by subscription alone.

---

## Institutional and Business Access (`Lurexa Business / School`)

Institutional and business deployments are **organizational contracts**, never consumer versions of Basic/Plus/Ultra.

Customer-facing surfaces explain contracted capabilities — including seats/sections, product bundles across Learn/Coach/Teach/Admin/Insight/Studio, pooled AI and voice quotas, administration/governance, Insight analytics, SSO, audit export, custom curricula, and optional physical/hybrid school instruction — without fabricating public per-seat Business prices or legacy Enterprise SKUs.

---

## Account Continuity & Dual-Rail Checkout

- **Single `.lurexa.org` Identity:** Purchasing `Learn Plus`, `Coach Plus`, `Ultra`, `Guided`, `School Student Upgrade`, `Teach Pro`, or receiving an educator grant attaches to the user's single Lurexa identity. Adding another product later never requires a second account, and shared identity never automatically unlocks non-entitled products.
- **Dual-Rail Billing Options:**
  - **Paddle Billing v2:** Global cards, Apple Pay / Google Pay, multi-currency PPP, automatic tax/VAT handling, and self-service subscription management.
  - **DR Local Bank Transfer + WhatsApp (0% Processing Fee):** Available for Dominican Republic local `RD$` transfers. Bank account details and WhatsApp verification instructions are loaded dynamically from server environment configuration (never hardcoded in UI). Entitlements activate atomically in Core after Admin verification of the transfer receipt.

---

## Purchase-Page Requirements

Every individual checkout flow must clearly answer before payment:
1. **What am I buying?** Exact v2.0 product and plan name (never legacy `"Teach Plus"` or generic `"Plus"`).
2. **Why would I buy it?** Primary purpose and practical learning or career benefits.
3. **What do I get?** Concrete capabilities, Google Cloud TTS (`Chirp 3: HD` / `Neural2`) Cascaded voice allowance (including Ultra minute-180 step-down), PCM16 Gemini Live eligibility (`<= 60m/mo` on Ultra/Guided only), Career Track rules, and human session credits if applicable.
4. **What do I not get?** Explicit excluded products, locked Career Tracks on `Learn Plus`, no Gemini Live on Basic/Plus/School Upgrade, and certification-gate boundaries on Teach.
5. **How can I pay?** Clear choice between Paddle Billing v2 and DR Local Bank Transfer + WhatsApp (0% fee) where eligible.
6. **What happens to my account?** Same `.lurexa.org` Lurexa identity; additional products or credits can be added later without creating another account.

---

## Architectural Rule

Customer-facing benefit descriptions explain entitlements; they are never the authority that grants them.

The authoritative chain remains:

`Identity (.lurexa.org SSO) → Dual-Rail Billing Event / Core Educator Grant → Core Entitlement Snapshot → Capability Registry Authorization → Quota Enforcement → Product Runtime`
