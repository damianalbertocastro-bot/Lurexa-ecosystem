# Lurexa Speech Gateway Architecture

**Layer Ownership:** Lurexa Core / Platform Speech Service (`packages/backend/src/speech-gateway.server.ts`) consumed by Learn curriculum audio (`packages/backend/src/learn-curriculum-audio.server.ts`) and Lurexa Coach.

## Core Design Principles

1. **No Direct TTS Provider Calls in Product Routes:** All server-side speech synthesis routes through `SpeechGateway` behind authenticated API boundaries (`CoursePlatformService.authenticate` — never unauthenticated TTS proxies).
2. **Entitlement-Driven Provider Selection:**
   - **Standard Voice (Google Cloud TTS):** Available to authorized learners across Learn and Coach curriculum/grammar/vocabulary synthesis with strict locale, voice, and maximum character (`500` chars) allowlists.
   - **Premium Voice (ElevenLabs):** Strictly entitlement-gated (`entitlements.capabilities.includes("premium_voice")`) and scoped to authorized Coach / subscribed Plus product & Ultra entitlements. Client requests specifying an unauthorized provider are rejected (`Requested speech provider is not permitted`).
3. **Commercial Policy Alignment:**
   - **Learn Plus** and **Coach Plus** include ElevenLabs premium voice for the subscribed Plus product.
   - **Lurexa Ultra** includes ElevenLabs premium voice across covered products.
   - **Verified Educators (`educator.coach_full`)** receive authorized Coach speech access via explicit Core entitlement records rather than inferred billing tier mutations.
4. **Accounting & Resilience:**
   - Every speech synthesis call is metered through `BusinessUsageService` / `QuotaEnforcementServerService` and logged to `UsageLedgerService` with provider, capability ID, and entitlement source.
   - Client UI components (such as `InteractiveGrammarCard`) authenticate requests with Firebase ID tokens and gracefully fall back to browser `window.speechSynthesis` only on client-side playback failure.
