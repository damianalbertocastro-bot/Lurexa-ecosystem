# Lurexa Commercial UX Source of Truth

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

## Individual, Guided, School Upgrade & Teach plans

Canonical pricing definitions in `packages/types/src/subscription.ts` and `packages/types/src/commercial-benefits.ts` (backed by server-resolved Paddle Billing v2 and DR PPP tariffs) are the single source of truth for:

- Asymmetric Dual-Door consumer plans (`Basic`, `Learn Plus`, `Coach Plus`, `Lurexa Ultra`);
- `Lurexa Guided` tiers (`Pod`, `1:1 Tactical`, `1:1 Intensive`) & `Modular Human Credits`;
- `School Student Upgrade` (`RD$300/mo`, 150 Cascaded min/mo, all 6 live Career Tracks);
- `Lurexa Teach` plans (`Teach Starter`, `Teach Pro`, `Teach for Schools`).

Public ecosystem pricing and in-app billing surfaces must consume these canonical definitions rather than maintaining local hardcoded price literals.

## Commercial boundaries (v2.0)

- **Voice policy (supersedes v1 ElevenLabs):** Live consumer voice uses **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** with Ultra minute-180 step-down (`300` Cascaded min/mo hard ceiling) and **PCM16 Gemini Live (`<= 60 min/mo`)** strictly on `Ultra` and `Guided`. **ElevenLabs is prohibited in all live consumer tiers.**
- **Career Tracks (Owner Decision A1):** All 6 live Career Tracks (36 modules) unlock on `Ultra`, `Guided`, `School Student Upgrade`, and contracted `Business / School` Learn seats (subject to CEFR / Test-Out); Career Tracks are locked on `Learn Plus`; BPO & Hospitality Coach packs surface in `Coach Plus`.
- **Ultra boundary:** Ultra is full Learn + Coach + Career Tracks and does not automatically include standalone `Teach`, `Studio`, `Insight`, or live human Guided sessions.
- **Teach naming:** Use `Teach Starter`, `Teach Pro`, and `Teach for Schools` (legacy `"Teach Plus"` and `"Teach Basic"` are superseded).
- **Business & Schools:** Organization-contract based, quote-based, and capability-driven. Must not acquire invented public Basic/Pro/Enterprise-style bundles. Legacy institutional Enterprise identifiers are migration inputs only.
- **Dual-Rail Checkout:** Present **Paddle Billing v2** and **DR Local Bank Transfer + WhatsApp (0% Fee)** (with server env-driven bank config) cleanly without letting payment UI act as an authorization authority.

## Drift prevention

Public pricing verification must reject customer-facing legacy Enterprise terminology, ElevenLabs consumer claims, `"Teach Plus"`, `"5 mins/day"`, `"300+"`, and fabricated fixed Business prices. Future pricing surfaces must consume canonical definitions rather than introducing local prices.

## Benefit communication

Pricing surfaces must explain the practical benefit, voice engine, exact bounded monthly quotas, and explicit exclusions of each plan consistently with [LUREXA_PLAN_BENEFITS_AND_PURCHASE_GUIDANCE.md](../Commercial/LUREXA_PLAN_BENEFITS_AND_PURCHASE_GUIDANCE.md).
