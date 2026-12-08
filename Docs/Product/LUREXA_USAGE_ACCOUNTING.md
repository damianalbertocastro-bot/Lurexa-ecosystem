# Lurexa Usage Accounting

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08)

Usage must be attributable at minimum by:

- product;
- capability;
- provider (e.g., `google_cloud_tts_chirp3_hd`, `google_cloud_tts_neural2`, `gemini_live_pcm16`, `openrouter`, `gemini_flash`);
- organization;
- user;
- subscription, grant, or entitlement source;
- billing period.

The canonical event stream is implemented by `UsageLedgerService` in `packages/backend/src/usage-ledger.server.ts`.

Business pooled quota remains separately enforceable through `BusinessUsageService`. The usage ledger adds attribution detail without replacing quota enforcement, and powers Ultra minute-180 `Chirp 3: HD` → `Neural2` step-down tracking as well as `<= 60 min/mo` PCM16 Gemini Live ceiling enforcement.

This allows reporting such as `Coach + cascaded_voice + google_cloud_tts_chirp3_hd + organization + learner + billing period` or `Coach + coach.live_streaming + gemini_live_pcm16 + learner + billing period` rather than one undifferentiated voice total.
