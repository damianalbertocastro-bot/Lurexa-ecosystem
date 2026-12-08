# Lurexa Commercial Specification

**Status:** Canonical — originally approved 2026-09-18; reconciled to Commercial Strategy v2.0 on 2026-12-08 (see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md))  
**Scope:** Individual & Guided subscriptions, School Student Upgrade, Lurexa Teach portfolio, Business/School commercial model, product entitlements, and commercial capability rules.

This document records the commercial decisions explicitly approved by the product owner. Older v1 commercial drafts (including ElevenLabs consumer voice, flat `$9.99`/`$19.99` USD pricing, and `"Teach Plus"` naming) are superseded by Commercial Strategy v2.0.

## 1. Individual, Guided & School Upgrade model

Canonical learner plans (Asymmetric Dual-Door PPP model):

- **Basic** — free entry/placement experience (`15` Cascaded Coach min/mo via Google Cloud TTS `Neural2`; no Career Tracks; no Gemini Live).
- **Learn Plus / Coach Plus** — product-specific PPP subscriptions (with 7-Day Plus Trial).
- **Lurexa Ultra** — full AI ecosystem experience (`Learn` + `Coach` + all 6 live Career Tracks / 36 modules + `300` Cascaded min/mo with `Chirp 3: HD` → `Neural2` step-down at min 180 + `<= 60 min/mo` PCM16 Gemini Live).
- **Lurexa Guided** (`Pod`, `1:1 Tactical`, `1:1 Intensive`) & **Modular Human Credits** — full Ultra + scheduled human-in-the-loop instruction (`authority: "human_teacher"`).
- **School Student Upgrade (`RD$300/mo`)** — subsidized add-on for verified enrolled school students (`150` Cascaded min/mo + all 6 live Career Tracks; no Gemini Live).

### Plus (Asymmetric Dual-Door)

Plus is product-scoped.

- **Learn Plus** grants the Plus capabilities of Learn (full CEFR A1–C2, `200` AI turns/mo, Google Cloud TTS `Chirp 3: HD` / `Neural2` for Learn curriculum audio). **Career Tracks are locked on `Learn Plus`** (Owner Decision A1).
- **Coach Plus** grants the Plus capabilities of Coach (`120` Cascaded voice min/mo via Google Cloud TTS `Chirp 3: HD` + `Neural2`) and **surfaces BPO & Hospitality Coach speaking packs** (Owner Decision A1).
- Plus does not grant PCM16 Gemini Live (`coach.live_streaming`) or cross-product Learner Model synchronization.
- **ElevenLabs is prohibited across all live consumer tiers** (superseding the 2026-09-18 / 2026-12-02 product-scoped ElevenLabs rule).

The entitlement model represents voice tiers (`google_cloud_tts_chirp3_hd`, `google_cloud_tts_neural2`, `gemini_live_pcm16`) as product- and capability-scoped entitlements resolved strictly by Core.

### Ultra

Current approved boundary:

> **Ultra = full Learn + full Coach + all 6 live Career Tracks (36 modules) + deeper cross-product adaptation + Google Cloud TTS (`Chirp 3: HD` → `Neural2` at min 180, 300m cap) + PCM16 Gemini Live (`<= 60 min/mo`).**

Ultra is intentionally extensible. Teach (`Teach Starter` / `Teach Pro` / `Teach for Schools`), Studio, Insight, live human Guided sessions, or future products must not be assumed to be included merely because they exist. Adding future products to Ultra is a separate commercial decision and must be expressible through capabilities without redesigning the entitlement architecture.

Ultra therefore must not depend on a hard-coded "all current products" assumption.

## 2. Business model

Business is an organizational commercial model, not a fourth individual subscription tier.

### Target market

Initial target:

- small organizations;
- medium organizations.

Large/enterprise organizations are not the initial target definition and may be addressed later through a separate commercial decision.

### Commercial unit

Business uses a hybrid contract:

- organization-level commercial agreement;
- defined learner/seat allowance;
- negotiated usage terms.

The contract is not restricted to a simple per-seat-only or per-active-learner-only calculation.

### Product access

A Business customer purchases **one Business subscription containing the Lurexa product ecosystem**, subject to the organization's contracted capabilities and authorization.

Do not create artificial packages such as Business Basic, Business Pro, or Business Enterprise unless a later market decision explicitly establishes them.

Business must remain capability/configuration based so the organization can use the products appropriate to its program.

### Usage

Business usage is hybrid:

- pooled organizational allowance;
- optional individual limits where operationally useful;
- negotiated usage terms may supplement the standard allowance.

AI and voice consumption must therefore support organization-level accounting rather than assuming every learner has an isolated quota.

### Standard Business administration capabilities

The standard Business commercial value includes:

- groups/cohorts;
- assignments;
- analytics;
- reporting;
- role management;
- audit;
- SSO;
- data export;
- teacher/admin management.

These capabilities are organizational capabilities and must not be represented as accidental side effects of an individual learner subscription.

### Support

Business support is tiered and negotiated by contract.

Possible support levels include standard, priority, dedicated support, SLA, and implementation/onboarding. The actual level belongs to the contract rather than a fixed public Business tier.

### Customization

Business customers may purchase, where contracted:

- custom curricula;
- Studio authoring;
- branded learning experiences;
- integrations.

Customization is contract capability, not an automatic property of every organization.

### Pricing

Business pricing is **contract/quote based**.

There is no approved public fixed Business price.

Do not expose a fabricated per-seat starting price, monthly Business SKU, or Enterprise price as canonical commercial truth.

## 3. Entitlement architecture

Commercial plans must not be used directly as authorization logic.

Use capability-oriented entitlements, with commercial plans/contracts resolving into capabilities.

Conceptually:

`commercial agreement -> entitlement set -> authorization -> product capability`

Examples of capability concepts include:

- `product.learn`
- `product.coach`
- `product.teach`
- `product.admin`
- `product.insight`
- `product.studio`
- `premium_voice.learn`
- `premium_voice.coach`
- `cross_product_learner_model`
- `business.groups`
- `business.assignments`
- `business.analytics`
- `business.reporting`
- `business.roles`
- `business.audit`
- `business.sso`
- `business.export`
- `business.teacher_admin_management`
- `business.custom_curriculum`
- `business.studio_authoring`
- `business.branding`
- `business.integrations`

These names are capability concepts, not a requirement that every identifier already exist in code.

## 4. Legacy documentation that is superseded

The following older assumptions are superseded by this specification and Commercial Strategy v2.0:

- Enterprise as the canonical fourth individual tier;
- fixed Enterprise monthly/annual pricing;
- fixed Business/Enterprise seat pricing;
- flat v1 `$9.99` / `$19.99` individual pricing;
- Ultra automatically including Teach, Studio, Insight, or live human Guided sessions;
- ElevenLabs voice in any live consumer tier (both universal and product-scoped);
- `"Teach Plus"` and `"Teach Basic"` product naming (superseded by `Teach Starter`, `Teach Pro`, `Teach for Schools`);
- `"5 mins/day"` Basic voice copy and `"300+"` unbounded Ultra voice copy;
- single-track Career Track unlocking on `Learn Plus` (superseded by Owner Decision A1);
- Stripe as the sole target production payment provider (superseded by Dual-Rail Billing: Paddle Billing v2 + DR Local Bank Transfer + WhatsApp 0% Fee);
- Business Basic/Pro/Enterprise SKU assumptions;
- product-by-product Business purchasing as the only commercial model.

Existing legacy code may remain temporarily where removal would create unnecessary regression risk, but it must not be treated as the approved commercial contract.

## 5. Commercial enforcement exit criteria (reconciled to v2.0)

Before production billing & entitlement enforcement is released:

1. customer-facing Plus, Ultra, Guided, and School Upgrade benefits must state the Google Cloud TTS (`Chirp 3: HD` + `Neural2`, Ultra min-180 step-down) and PCM16 Gemini Live (`<= 60 min/mo` on Ultra/Guided only) rules, with ElevenLabs prohibited in live consumer tiers;
2. Ultra must state Learn + Coach + all 6 live Career Tracks (36 modules) as its current boundary without promising standalone Teach, Studio, Insight, or live human Guided sessions;
3. Business / School must be represented as an organizational contract model;
4. entitlement contracts must support product-scoped, grant-scoped (`educator.teach_grant`, `educator.coach_full`), and organization-scoped capabilities;
5. legacy Enterprise, `"Teach Plus"`, and ElevenLabs assumptions must be clearly marked superseded or migrated;
6. no customer-facing page may present superseded v1 pricing or claims as canonical;
7. Dual-Rail Billing (Paddle Billing v2 + env-driven DR Local Bank Transfer + WhatsApp 0% Fee) must route strictly through Core entitlement snapshots.
