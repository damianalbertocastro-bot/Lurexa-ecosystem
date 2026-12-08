# Lurexa Speech Gateway Architecture

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08) — see [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)  
**Layer Ownership:** Lurexa Core / Platform Speech Service (`packages/backend/src/speech-gateway.server.ts`) and Live Streaming Gateway (`packages/backend/src/coach-live-streaming.server.ts`), consumed by Learn curriculum audio (`packages/backend/src/learn-curriculum-audio.server.ts`) and Lurexa Coach.

> **Supersession Notice:** The legacy v1 policy routing `Learn Plus`, `Coach Plus`, and `Ultra` to ElevenLabs premium voice is **superseded and prohibited**. **ElevenLabs is strictly prohibited across all live consumer tiers.** All active consumer TTS routes through **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)**, and real-time full-duplex audio uses **PCM16 Gemini Live (`<= 60 min/mo`)** strictly gated to `Ultra` and `Guided` tiers.

## Core Design Principles

1. **No Direct TTS or Live-Audio Provider Calls in Product Routes:** All server-side speech synthesis routes through `SpeechGateway`, and all full-duplex live sessions route through `CoachLiveStreamingServerService`, behind authenticated API boundaries (`CoursePlatformService.authenticate` — never unauthenticated TTS proxies).
2. **Entitlement-Driven Provider & Voice Tier Selection:**
   - **Cascaded Standard Voice (`Google Cloud TTS — Neural2`):** Default voice engine for `Basic` (15 min/mo explicit cap), curriculum audio fallbacks, and automatic Ultra post-threshold step-down, with strict locale, voice, and maximum character (`500` chars) allowlists.
   - **Cascaded HD Voice (`Google Cloud TTS — Chirp 3: HD`):** Entitlement-gated HD voice for `Learn Plus`, `Coach Plus` (120 min/mo), `School Student Upgrade` (`RD$300/mo`, 150 min/mo), `Ultra`, `Guided` tiers, and `educator.coach_full` / contracted Business seats.
   - **Ultra Minute-180 Automatic Step-Down:** `Ultra` and `Guided` tiers receive a bounded **300 Cascaded voice minutes/month** ceiling (`Chirp 3: HD` for minutes 1–180, automatically stepping down to `Neural2` for minutes 181–300 to protect gross margin without degrading intelligibility).
   - **Full-Duplex Real-Time Voice (`PCM16 Gemini Live`):** Strictly entitlement-gated (`coach.live_streaming`) to **`Ultra`**, **`Guided`** tiers, and explicitly contracted Business seats with a hard **`<= 60 min/mo`** ceiling. Requests from `Basic`, `Learn Plus`, `Coach Plus`, or `School Student Upgrade` are rejected; once a learner consumes 60 live minutes in a billing period, sessions gracefully step down to Cascaded mode.
   - **Prohibited Provider Rejection (ElevenLabs Ban):** Client or internal requests specifying ElevenLabs for any live consumer tier MUST be rejected fail-closed (`Requested speech provider is not permitted`).
3. **Commercial Policy Alignment:**
   - **Basic:** 15 Cascaded min/mo (`Google Cloud TTS — Neural2`), no `Chirp 3: HD`, no Gemini Live.
   - **Learn Plus / Coach Plus:** Product-scoped `Google Cloud TTS (Chirp 3: HD + Neural2)` (`Coach Plus`: 120 Cascaded min/mo), no Gemini Live.
   - **School Student Upgrade (`RD$300/mo`):** 150 Cascaded min/mo (`Google Cloud TTS — Chirp 3: HD + Neural2`), no Gemini Live.
   - **Lurexa Ultra & Lurexa Guided:** 300 Cascaded min/mo (`Chirp 3: HD` min 1–180 → `Neural2` min 181–300) + **`<= 60 min/mo` PCM16 Gemini Live**.
   - **Verified Educators (`educator.coach_full`):** Authorized Coach Cascaded speech access (120 min/mo Google Cloud TTS) via explicit Core entitlement records rather than inferred billing tier mutations.
4. **Accounting, Caching & Resilience:**
   - Static curriculum and repetitive feedback prompts are cached via Cloudflare R2 / `media-edge-cache.server.ts` to minimize repeat synthesis spend.
   - Every speech synthesis and Gemini Live session call is metered through `BusinessUsageService` / `QuotaEnforcementServerService` and logged to `UsageLedgerService` with provider (`google_cloud_tts_chirp3_hd`, `google_cloud_tts_neural2`, `gemini_live_pcm16`), capability ID, and entitlement source.
   - Client UI components (such as `InteractiveGrammarCard`) authenticate requests with Firebase ID tokens and gracefully fall back to browser `window.speechSynthesis` only on client-side playback failure.
