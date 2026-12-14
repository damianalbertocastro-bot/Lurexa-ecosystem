# Lurexa Capability Registry

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)

The capability registry is the canonical bridge between commercial definitions and technical authorization/runtime.

## Required fields

Every governed capability records owner, product, plan/entitlement source, quota, AI provider, speech provider, authorization requirement, organization scope, description and enablement state.

## Resolution chain

`commercial agreement / Core grant -> entitlement set -> authorization -> capability -> gateway/runtime`

A plan name is never a sufficient runtime authorization check.

## Provider rules (v2.0)

- AI provider selection occurs only after capability resolution and through the AI Gateway (`OpenRouter` / `Gemini 2.5 Flash-Lite` primary cascade; `Gemini 2.5 Flash` async diagnostics; deterministic fallback).
- Speech provider selection occurs only after speech capability resolution and through the Speech Gateway:
  - **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** is the authoritative consumer TTS stack (with automatic Ultra/Guided minute-180 step-down from `Chirp 3: HD` to `Neural2`).
  - **PCM16 Gemini Live (`coach.live_streaming`)** is strictly entitlement-gated to `Ultra`, `Guided`, and explicitly contracted Business seats with a **`<= 60 min/mo`** ceiling.
  - **Superseded v1 rule:** ElevenLabs is **prohibited** in all live consumer tiers and must never be selected either explicitly or as a fallback.

## Executable source

The registry is implemented in `packages/types/src/capability-registry.ts`. New production capabilities (including `educator.teach_grant`, Guided booking/credits, and v2.0 Google Cloud TTS voice tiers) must be registered before enablement.

## Governance

Core owns trust and authorization primitives. Mind owns learning-intelligence task contracts. Products own experience contracts. Campus owns institutional orchestration.
