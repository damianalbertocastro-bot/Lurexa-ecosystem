# Lurexa Commercial Capability Testing Matrix

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

The test suite must test commercial profiles, voice engines, Career Track gating, Dual-Rail billing, and capabilities independently.

## Individual & Guided Learners

- Basic learner (15 Cascaded min/mo, `Neural2` TTS, Career Tracks locked, Gemini Live rejected)
- Plus Learn (`Learn Plus` — full Learn A1–C2, `Chirp 3: HD` / `Neural2` Learn audio, Career Tracks locked per Owner Decision A1, Gemini Live rejected)
- Plus Coach (`Coach Plus` — 120 Cascaded min/mo, `Chirp 3: HD` / `Neural2`, BPO & Hospitality Coach packs surfaced, Gemini Live rejected)
- Ultra (`Lurexa Ultra` — full Learn + Coach, all 6 live Career Tracks / 36 modules, 300 Cascaded min/mo with `Chirp 3: HD` → `Neural2` step-down at minute 180, PCM16 Gemini Live `<= 60 min/mo`)
- Lurexa Guided (`Guided Pod`, `Guided 1:1 Tactical`, `Guided 1:1 Intensive` + Modular Human Credits + Zero-OAuth Calendar Bridge + `authority: "human_teacher"` + teacher-only `mindSuggestions[]` isolation)
- School Student Upgrade (`RD$300/mo`, verified school roster required, 150 Cascaded min/mo, all 6 live Career Tracks, Gemini Live rejected)
- 7-Day Plus Trial (single-use per identity, bounded trial quota, deterministic expiry to Basic)

## Teach (Educator Portfolio)

- Teach Starter (free educator onboarding + B1+ Pre-Service Bridge diagnostic; no certification issuance)
- Teach Pro (full T1–T5 PD, B1+ Pre-Service Bridge, B2+ Certification Gate eligibility, 25% Ultra discount; paying never bypasses B2+ Certification Gate or grants institutional teaching authorization)
- Teach for Schools (organization contract cohorts)
- Verified educator (`educator.teach_grant` and `educator.coach_full` resolved strictly by Core)
- Teach + educator Coach benefit (personal Coach practice isolated from student learner-model data)

## Institutional

- Campus Community
- Campus Standard
- Campus Pro
- Campus Enterprise legacy migration
- Lurexa for Schools (section/cohort contracts, physical teacher guardrail `RD$8,000/section`, student eligibility for `School Student Upgrade`)

Institutional tests must verify product attachment and capability resolution independently of profile names.

## Business

- Business contract with baseline capabilities
- Business contract with expanded capabilities
- Business contract with custom capabilities

No test may assume a public Business price or rigid Business SKU.

## Capability-level tests

For each protected capability verify:

- authorized access succeeds;
- missing entitlement fails;
- missing role authorization fails;
- missing quota fails;
- wrong product scope fails;
- wrong organization scope fails;
- provider policy is enforced;
- usage attribution records product, capability, provider and billing period;
- Dual-Rail billing events (Paddle Billing v2 signed webhooks and Admin-verified DR Local Bank Transfers) update Core billing state before entitlement projection.

## Provider-specific rules (v2.0)

- **Google Cloud TTS (`Chirp 3: HD` + `Neural2`):** Verify `Basic` stays on `Neural2` (15m cap), `Plus` / `School Upgrade` / `Ultra` / `Guided` resolve `Chirp 3: HD` within tier quota, and `Ultra` / `Guided` automatically step down from `Chirp 3: HD` to `Neural2` after minute 180 (hard cap at 300m).
- **PCM16 Gemini Live (`<= 60 min/mo`):** Verify strictly allowed only on `Ultra`, `Guided`, and contracted Business; rejected on `Basic`, `Learn Plus`, `Coach Plus`, and `School Student Upgrade`; gracefully steps down to Cascaded mode after 60 live minutes.
- **ElevenLabs Consumer Prohibition:** Verify that any consumer request attempting to select ElevenLabs (or any standard-provider failure fallback) is rejected fail-closed (`Requested speech provider is not permitted`).

## Superseded v1 Legacy Compatibility Notes

- Legacy v1 profile names `"Teach Basic"` (superseded by **Teach Starter**) and `"Teach Plus"` (superseded by **Teach Pro**) are retired as active SKUs and retained solely as negative/migration-alias verification cases to confirm legacy identifiers cannot mint unauthorized entitlements or appear in active checkout UI.
