# Lurexa Commercial Capability Testing Matrix

**Status:** Reconciled to unified [`ROADMAP.md`](../../ROADMAP.md) & Commercial Policy v2.0 (2026-12-28) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

The test suite must test commercial profiles, voice engines, Career Track gating, Dual-Rail billing, and capabilities independently.

## Individual & Guided Learners

- Basic learner (`25` Cascaded min/mo target on `Neural2` TTS — updating from `15m` in `ROADMAP.md` Step 1 with R2 caching to protect free tier; Career Tracks locked, Gemini Live rejected)
- Plus Learn (`Learn Plus` — full Learn A1–C2, `1,000` AI turns/mo, `60m` `Neural2` TTS, `1` offline module, Career Tracks locked per Owner Decision A1, Gemini Live rejected)
- Plus Coach (`Coach Plus` — `300` AI turns/mo, `180m` `Chirp 3: HD` TTS, BPO & Hospitality Coach packs surfaced, Gemini Live rejected)
- Ultra (`Lurexa Ultra` — full Learn + Coach, all 6 live Career Tracks / 36 modules, `2,500` AI turns/mo, `360` Cascaded min/mo with `Chirp 3: HD` → `Neural2` step-down at minute 180, PCM16 Gemini Live `<= 60 min/mo` once actual-duration metering ships)
- Lurexa Guided (`Guided Pod`, `Guided 1:1 Tactical`, `Guided 1:1 Intensive` + add-on session/review packs with 60-day single / 90-day 4-pack expiry + Zero-OAuth Calendar Bridge + `authority: "human_teacher"` + teacher-only `mindSuggestions[]` isolation)
- School Student Upgrade (`RD$300/mo`, verified school roster required, `150` Cascaded min/mo `Neural2`, all 6 live Career Tracks, Gemini Live rejected)
- 7-Day Plus Trial (single-use per identity, bounded trial quota, deterministic expiry to Basic)

## Teach (Educator Portfolio)

- Teach Starter (free educator onboarding + B1+ Pre-Service Bridge diagnostic; `25` simulator turns/mo; no certification issuance)
- Teach Pro (full T1–T5 PD, `1,000` AI turns/mo, `60m` `Neural2` TTS, B1+ Pre-Service Bridge, `25%` Ultra discount; **`B2+` English gate scoped strictly to English-teaching certification & Lurexa Guided rosters**, while `B1+` educators may earn `T1–T2` pedagogy micro-credentials; paying never bypasses certification gates)
- Teach for Schools (organization contract cohorts)
- Verified educator (`educator.teach_grant` and `educator.coach_full` resolved strictly by Core)
- Teach + educator Coach benefit (personal Coach practice isolated from student learner-model data)

## Institutional

- Campus Community
- Campus Standard
- Campus Pro
- Campus Enterprise legacy migration
- Lurexa for Schools (section/cohort contracts, internal Core teacher payroll guardrail maintained outside this public repo, student eligibility for `School Student Upgrade`)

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
- Dual-Rail billing events (provider-agnostic Global MoR targeting Dodo Payments / dormant Paddle Billing v2 signed webhooks, and Admin-verified DR Local Bank Transfers) update Core billing state before entitlement projection.

## Provider-specific rules (v2.0)

- **Google Cloud TTS (`Chirp 3: HD` + `Neural2`):** Verify `Basic` stays on `Neural2` (`25m` target cap post-Step 1), `Learn Plus` / `School Upgrade` / `Teach Pro` stay on `Neural2`, `Coach Plus` uses `Chirp 3: HD` (`180m`), and `Ultra` / `Guided` automatically step down from `Chirp 3: HD` to `Neural2` after minute 180 (hard cap at `360m`).
- **PCM16 Gemini Live (`<= 60 min/mo`):** Verify strictly allowed only on `Ultra`, `Guided`, and contracted Business (soft-gated behind server flag until actual-duration metering ships in `ROADMAP.md` Step 1); rejected on `Basic`, `Learn Plus`, `Coach Plus`, and `School Student Upgrade`; gracefully steps down to Cascaded mode after 60 live minutes.
