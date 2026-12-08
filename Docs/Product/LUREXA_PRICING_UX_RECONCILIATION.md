# Lurexa Pricing UX Reconciliation

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

Pricing surfaces must consume canonical commercial definitions wherever practical. Product UI must not invent a commercial rule that is absent from the canonical v2.0 specification.

## Current canonical individual & guided model (v2.0)

- **Basic:** Free entry/placement experience (`15` Cascaded min/mo, `Google Cloud TTS — Neural2`, explicit monthly cap — never `"5 mins/day"`).
- **Learn Plus / Coach Plus (Asymmetric Dual-Door, 7-Day Trial):** Product-scoped PPP subscriptions using `Google Cloud TTS (Chirp 3: HD + Neural2)`. Career Tracks are locked on `Learn Plus`; BPO & Hospitality Coach packs surface in `Coach Plus` (Owner Decision A1). No Gemini Live.
- **Lurexa Ultra:** Full Learn + Coach + all 6 live Career Tracks (36 modules) + `300` Cascaded min/mo (`Chirp 3: HD` min 1–180 → `Neural2` min 181–300) + `<= 60 min/mo` PCM16 Gemini Live + cross-product Learner Model sync.
- **Lurexa Guided (`Pod`, `1:1 Tactical`, `1:1 Intensive`) & Modular Human Credits:** Full Ultra + verified live human instruction (`authority: "human_teacher"`).
- **School Student Upgrade (`RD$300/mo`):** Subsidized institutional student upgrade (`150` Cascaded min/mo + all 6 live Career Tracks).

> **Superseded v1 rule:** Product-scoped or cross-product ElevenLabs consumer voice and flat `$9.99` / `$19.99` pricing are superseded. **ElevenLabs is prohibited in live consumer tiers.**

## Business & Schools

`Lurexa Business / School` is contract/quote based. No public fixed Business seat price is authorized.

The UI should communicate the organizational contract model, contracted capabilities, pooled usage governance, Insight analytics, and contact/quote flow rather than fabricate a per-seat price.

## Teach commercial pricing

Lurexa Teach uses the canonical v2.0 tiers: **`Teach Starter`** (free), **`Teach Pro`** (individual PPP subscription with B1+ Pre-Service Bridge, B2+ Certification Gate eligibility, and 25% Ultra discount), and **`Teach for Schools`** (quote-based institutional contract), plus Core-governed **`educator.teach_grant`**. Legacy `"Teach Basic"` and `"Teach Plus"` names are superseded and must not appear in customer-facing pricing UX.

## Generation rule

Where a page renders pricing, it must consume a shared canonical commercial definition rather than duplicating plan names, benefits, bank details, or prices locally.

## Acceptance criteria

- Ecosystem, Learn, Coach, and Teach pricing agree with `Docs/Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md`.
- Business surfaces show contract/quote semantics.
- Historical Enterprise, ElevenLabs consumer voice, `"Teach Plus"`, `"5 mins/day"`, and `"300+"` claims are absent from public UX.
- Dual-Rail Billing (`Paddle Billing v2` + env-driven `DR Local Bank Transfer + WhatsApp 0% Fee`) is accurately represented.
