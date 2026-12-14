# Lurexa Capability Enforcement Architecture

**Status:** Reconciled to Commercial Strategy v2.0 (2026-12-08)

Premium capability execution follows:

```text
Frontend request
-> authenticated server boundary
-> entitlement resolution
-> capability resolution
-> authorization
-> quota/usage check
-> gateway/runtime
-> provenance and usage accounting
```

The frontend must never authorize a protected operation from a plan string or client-supplied provider hint.

Examples of prohibited authorization patterns include `plan === ULTRA`, `plan === PLUS`, client-side selection of prohibited speech providers (such as legacy ElevenLabs), client-side elevation to PCM16 Gemini Live (`coach.live_streaming`), or client-side bypass of Career Track CEFR/commercial gates.

## Server enforcement

The server must verify:

1. identity (`.lurexa.org` Core session);
2. organization scope (when applicable);
3. entitlement (Core Entitlement Snapshot — never raw Paddle/Stripe/bank-transfer client state);
4. capability (canonical `CAPABILITY_REGISTRY` entry);
5. quota (including Cascaded minute ceilings, Ultra minute-180 `Chirp 3: HD` → `Neural2` step-down, and `<= 60 min/mo` Gemini Live ceiling);
6. provider policy (Google Cloud TTS / Gemini Live allowed per capability; ElevenLabs rejected fail-closed for live consumer tiers).

Only then may execution occur.

The capability registry is the canonical bridge. Provider choice is a server runtime policy decision after capability resolution.
