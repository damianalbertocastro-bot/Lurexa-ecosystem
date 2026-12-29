# Lurexa Speech Gateway Architecture

**Status:** Reconciled to unified `ROADMAP.md` & `subscription.ts` (`2026-12-28`) — see [ROADMAP.md](../../ROADMAP.md) and [LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md](../Commercial/LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md)  
**Layer Ownership:** Lurexa Core / Platform Speech Service (`packages/backend/src/speech-gateway.server.ts`) and Live Streaming Gateway (`packages/backend/src/coach-live-streaming.server.ts`), consumed by Learn curriculum audio (`packages/backend/src/learn-curriculum-audio.server.ts`) and Lurexa Coach.

> **Supersession Notice:** The legacy v1 policy routing `Learn Plus`, `Coach Plus`, and `Ultra` to ElevenLabs premium voice is **superseded and prohibited**. **ElevenLabs is strictly prohibited across all live consumer tiers.** All active consumer TTS routes through **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)**, and real-time full-duplex audio uses **PCM16 Gemini Live (`<= 60 min/mo`)** strictly gated to `Ultra` and `Guided` tiers (soft-gated to Cascaded `Chirp 3: HD` until actual-duration metering lands in `ROADMAP.md` Step 1).

## Core Design Principles

1. **No Direct TTS or Live-Audio Provider Calls in Product Routes:** All server-side speech synthesis routes through `SpeechGateway`, and all full-duplex live sessions route through `CoachLiveStreamingServerService`, behind authenticated API boundaries (`CoursePlatformService.authenticate` — never unauthenticated TTS proxies).
2. **Entitlement-Driven Provider & Voice Tier Selection:**
   - **Cascaded Standard Voice (`Google Cloud TTS — Neural2`):** Default voice engine for `Basic` (**25 min/mo target**; currently `15m` in `subscription.ts`, raising in `ROADMAP.md` Step 1 with R2 caching to protect Google Cloud's 1M-char/mo free tier), `Learn Plus` (60 min/mo), `Teach Pro` (60 min/mo), `School Student Upgrade` (`RD$300/mo`, 150 min/mo), curriculum audio fallbacks, and automatic Ultra post-threshold step-down, with strict locale, voice, and maximum character (`500` chars) allowlists.
   - **Cascaded HD Voice (`Google Cloud TTS — Chirp 3: HD`):** Entitlement-gated HD voice for `Coach Plus` (180 min/mo), `Ultra`, `Guided` tiers, and `educator.coach_full` / contracted Business seats.
   - **Ultra Minute-180 Automatic Step-Down:** `Ultra` and `Guided` tiers receive a bounded **360 Cascaded voice minutes/month** ceiling (`Chirp 3: HD` for minutes 1–180, automatically stepping down to `Neural2` for minutes 181–360 for sustainable PPP cost predictability without degrading intelligibility).
   - **Full-Duplex Real-Time Voice (`PCM16 Gemini Live`):** Strictly entitlement-gated (`coach.live_streaming`) to **`Ultra`**, **`Guided`** tiers, and explicitly contracted Business seats with a hard **`<= 60 min/mo`** ceiling. Requests from `Basic`, `Learn Plus`, `Coach Plus`, or `School Student Upgrade` are rejected; once a learner consumes 60 live minutes in a billing period, sessions gracefully step down to Cascaded mode. **Hold Note:** Soft-gated behind a server flag (routing to Cascaded `Chirp 3: HD`) until actual-duration metering replaces the 1m-for-30m upfront token deduction (`ROADMAP.md` Step 1).
   - **Prohibited Provider Rejection (ElevenLabs Ban):** Client or internal requests specifying ElevenLabs for any live consumer tier MUST be rejected fail-closed (`Requested speech provider is not permitted`).
3. **Commercial Policy Alignment:**
   - **Basic:** **25 Cascaded min/mo target** *(currently `15m` in `subscription.ts`)* (`Google Cloud TTS — Neural2`), no `Chirp 3: HD`, no Gemini Live.
   - **Learn Plus / Teach Pro:** `60` Cascaded min/mo (`Google Cloud TTS — Neural2`), no Gemini Live.
   - **Coach Plus:** `180` Cascaded min/mo (`Google Cloud TTS — Chirp 3: HD`), no Gemini Live.
   - **School Student Upgrade (`RD$300/mo`):** `150` Cascaded min/mo (`Google Cloud TTS — Neural2`), no Gemini Live.
   - **Lurexa Ultra & Lurexa Guided:** `360` Cascaded min/mo (`Chirp 3: HD` min 1–180 → `Neural2` min 181–360) + **`<= 60 min/mo` PCM16 Gemini Live** *(soft-gated until Step 1 metering)*.
   - **Verified Educators (`educator.coach_full`):** Authorized Coach Cascaded speech access via explicit Core entitlement records rather than inferred billing tier mutations.
4. **Accounting, Caching & Resilience:**
   - Static curriculum and repetitive feedback prompts are cached via Cloudflare R2 / `media-edge-cache.server.ts` to minimize repeat synthesis spend.
   - Every speech synthesis and Gemini Live session call is metered through `BusinessUsageService` / `QuotaEnforcementServerService` and logged to `UsageLedgerService` with provider (`google_cloud_tts_chirp3_hd`, `google_cloud_tts_neural2`, `gemini_live_pcm16`), capability ID, and entitlement source.
   - Client UI components (such as `InteractiveGrammarCard`) authenticate requests with Firebase ID tokens and gracefully fall back to browser `window.speechSynthesis` only on client-side playback failure.
