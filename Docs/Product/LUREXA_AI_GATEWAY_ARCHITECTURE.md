# Lurexa AI Gateway Architecture

**Layer Ownership:** Lurexa Mind (`packages/backend/src/mind/ai-gateway.server.ts`, `packages/backend/src/mind/ai-validation.server.ts`) governed by Lurexa Core authorization, quota, and usage ledger contracts.

## Core Design Principles

1. **Single Governed Gateway:** Product apps and backend services must never call upstream LLM providers directly. All production text, tutor, evaluation, and reasoning workloads route through `AIGateway.execute(...)`.
2. **Core Trust Boundary First:** Every invocation executes `authorizeCommercialCapability` (verifying authenticated `actorId === learnerId`, `capability/product` alignment, and server-owned entitlements) followed by `AIGuardrailsServerService.validateInput` and quota/business-contract metering (`BusinessUsageService` / `QuotaEnforcementServerService`) before calling any external model provider.
3. **OpenRouter-Primary Routing with Gemini Automatic Fallback:**
   - Text, conversational roleplay, tutoring, evaluation, and reasoning tasks default to **OpenRouter** (`https://openrouter.ai/api/v1/chat/completions`) using task-tier model routing (`fast`, `interactive`, `evaluation`, `reasoning`, `creative`, `fallback`).
   - Multimodal/live audio analysis routes through Gemini primary with OpenRouter failover where supported.
   - If the primary provider is unconfigured, circuit-open, or returns a non-recoverable error, `AIGateway` automatically fails over to the secondary provider before falling back to deterministic guidance (when `capability.fallbackPolicy === "deterministic"`).
4. **Secret Hygiene & Edge Resilience:**
   - API keys are sent strictly in HTTP headers (`Authorization: Bearer` for OpenRouter, `x-goog-api-key` for Gemini) — never in URL query strings or `NEXT_PUBLIC_*` variables.
   - Every upstream request enforces an explicit `AbortController` timeout (`15s`), bounded transient retries, and per-provider circuit breaking.
5. **Output Guardrails & Provenance:**
   - Provider responses pass through `AIGuardrailsServerService.validateOutput` and `validateMindAiResponse` (empty/length/role-leak/prompt-leak/CEFR-A1 simplicity checks).
   - Every turn records provider, model, latency, entitlement source, and outcome in `UsageLedgerService`.
