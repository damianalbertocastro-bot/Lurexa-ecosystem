import { BusinessUsageService } from "../business-usage.server";
import { UsageLedgerService } from "../usage-ledger.server";
import { QuotaEnforcementServerService } from "../core/quota-enforcement.server";
import { authorizeCommercialCapability } from "../capability-enforcement.server";
import { AIGuardrailsServerService } from "./ai-guardrails.server";
import { resolveMindAiRoutes, validateMindAiResponse, type MindAiRoute } from "./ai-validation.server";

export interface MindAITask {
  capabilityId: string;
  product: "LEARN" | "COACH" | "TEACH" | "ADMIN" | "STUDIO" | "INSIGHT";
  task: string;
  systemInstruction: string;
  input: string;
  audioBase64?: string;
  audioMimeType?: string;
  model?: string;
  maxOutputTokens?: number;
  maxOutputCharacters?: number;
  cefr?: string;
  responseMimeType?: "application/json" | "text/plain";
  /** Firebase-verified subject at the authenticated server boundary. */
  actorId: string;
  learnerId: string;
  organizationId: string;
  /** Set when the trusted server caller already consumed the AI turn atomically before entering a fallback pipeline. */
  quotaAlreadyConsumed?: boolean;
}

export interface AIGatewayResult {
  text: string;
  provider: "openrouter" | "gemini" | "deterministic_fallback";
  model: string;
  capabilityId: string;
}

interface CircuitState {
  failures: number;
  openedUntil: number;
}

const PROVIDER_TIMEOUT_MS = 15_000;
const MAX_TRANSIENT_RETRIES = 1;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 30_000;
const providerCircuits = new Map<string, CircuitState>();

function circuitKey(provider: string, capabilityId: string): string {
  return `${provider}:${capabilityId}`;
}

function isCircuitOpen(key: string): boolean {
  const state = providerCircuits.get(key);
  if (!state) return false;
  if (state.openedUntil <= Date.now()) {
    providerCircuits.delete(key);
    return false;
  }
  return true;
}

function recordProviderSuccess(key: string): void {
  providerCircuits.delete(key);
}

function recordProviderFailure(key: string): void {
  const state = providerCircuits.get(key) ?? { failures: 0, openedUntil: 0 };
  state.failures += 1;
  if (state.failures >= CIRCUIT_FAILURE_THRESHOLD) state.openedUntil = Date.now() + CIRCUIT_OPEN_MS;
  providerCircuits.set(key, state);
}

function isTransientStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

async function fetchProvider(
  endpoint: string,
  init: RequestInit,
): Promise<{ response: Response; latencyMs: number }> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    const started = Date.now();
    try {
      const response = await fetch(endpoint, { ...init, signal: controller.signal });
      const latencyMs = Date.now() - started;
      if (response.ok || !isTransientStatus(response.status) || attempt === MAX_TRANSIENT_RETRIES) {
        return { response, latencyMs };
      }
      lastError = new Error(`Transient AI provider response: ${response.status}`);
    } catch (error) {
      lastError = error;
      if (attempt === MAX_TRANSIENT_RETRIES) {
        throw new Error(
          error instanceof Error && error.name === "AbortError"
            ? "AI provider request timed out."
            : "AI provider request failed.",
          { cause: error },
        );
      }
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  throw lastError instanceof Error ? lastError : new Error("AI provider request failed.");
}

function openRouterKey(): string | null {
  const value = process.env.OPENROUTER_API_KEY?.trim();
  return value || null;
}

function geminiKey(): string | null {
  const value = process.env.GEMINI_API_KEY?.trim();
  return value || null;
}

function buildProviderRequest(
  route: MindAiRoute,
  key: string,
  task: MindAITask,
  sanitizedInput: string,
): { endpoint: string; headers: Record<string, string>; body: Record<string, unknown> } {
  if (route.provider === "openrouter") {
    return {
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        "HTTP-Referer": process.env.LUREXA_PUBLIC_SITE_URL || "https://lurexa.org",
        "X-Title": "Lurexa AI Gateway",
      },
      body: {
        model: route.model,
        messages: [
          { role: "system", content: task.systemInstruction },
          {
            role: "user",
            content: task.audioBase64
              ? [
                  { type: "text", text: sanitizedInput },
                  {
                    type: "input_audio",
                    input_audio: {
                      data: task.audioBase64,
                      format: (task.audioMimeType || "audio/webm").split("/")[1] || "webm",
                    },
                  },
                ]
              : sanitizedInput,
          },
        ],
        max_tokens: task.maxOutputTokens ?? 400,
        ...(task.responseMimeType === "application/json" ? { response_format: { type: "json_object" } } : {}),
      },
    };
  }

  return {
    endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(route.model)}:generateContent`,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: {
      system_instruction: { parts: [{ text: task.systemInstruction }] },
      contents: [
        {
          role: "user",
          parts: [
            { text: sanitizedInput },
            ...(task.audioBase64
              ? [{ inline_data: { mime_type: task.audioMimeType || "audio/webm", data: task.audioBase64 } }]
              : []),
          ],
        },
      ],
      generationConfig: {
        maxOutputTokens: task.maxOutputTokens ?? 400,
        ...(task.responseMimeType ? { responseMimeType: task.responseMimeType } : {}),
      },
    },
  };
}

function extractProviderText(
  provider: MindAiRoute["provider"],
  payload: {
    choices?: Array<{ message?: { content?: unknown } }>;
    candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
  },
): string | null {
  const raw = provider === "openrouter"
    ? payload.choices?.[0]?.message?.content
    : payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text)
        .filter((value): value is string => typeof value === "string")
        .join("\n");
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

export const AIGateway = {
  async execute(task: MindAITask): Promise<AIGatewayResult> {
    const { capability, entitlements } = await authorizeCommercialCapability({
      actorId: task.actorId,
      learnerId: task.learnerId,
      organizationId: task.organizationId,
      product: task.product,
      capabilityId: task.capabilityId,
    });
    if (capability.product !== task.product) {
      throw new Error("Capability/product mismatch.");
    }

    // Screen learner input for prompt-injection and length limits before consuming quota or calling providers.
    const inputGuardrail = AIGuardrailsServerService.validateInput(task.input);
    if (!inputGuardrail.allowed || !inputGuardrail.sanitizedInput) {
      throw new Error(
        `AI input blocked by guardrails: ${inputGuardrail.violations?.join("; ") || "invalid input"}`,
      );
    }
    const sanitizedInput = inputGuardrail.sanitizedInput;

    let businessApplied = false;
    if (!task.quotaAlreadyConsumed) {
      businessApplied = await BusinessUsageService.consumeIfBusiness({
        learnerId: task.learnerId,
        organizationId: task.organizationId,
        aiTurns: 1,
        product: task.product,
      });
      if (!businessApplied) {
        const quota = await QuotaEnforcementServerService.assertAndConsumeQuota({
          actorId: task.learnerId,
          product: task.product,
          organizationId: task.organizationId,
          usageType: "ai_turns",
          unitsToConsume: 1,
        });
        if (!quota.allowed) throw new Error(quota.message || "AI usage quota exceeded.");
      }
    }

    const entitlementSource = businessApplied || entitlements.source === "business_contract"
      ? "business_contract"
      : "individual_or_explicit";

    const routes = resolveMindAiRoutes({
      task: task.task,
      preferredProvider: capability.aiProvider,
      hasAudio: Boolean(task.audioBase64),
      explicitModel: task.model,
    });

    const failures: string[] = [];
    let anyConfigured = false;
    let hadCircuitOpen = false;
    const startedOverall = Date.now();

    for (const route of routes) {
      const key = route.provider === "openrouter" ? openRouterKey() : geminiKey();
      if (!key) {
        failures.push(`${route.provider}: unconfigured`);
        continue;
      }
      anyConfigured = true;

      const circuit = circuitKey(route.provider, task.capabilityId);
      if (isCircuitOpen(circuit)) {
        hadCircuitOpen = true;
        failures.push(`${route.provider}: circuit_open`);
        continue;
      }

      const request = buildProviderRequest(route, key, task, sanitizedInput);
      let providerResponse: { response: Response; latencyMs: number };
      try {
        providerResponse = await fetchProvider(request.endpoint, {
          method: "POST",
          headers: request.headers,
          body: JSON.stringify(request.body),
        });
      } catch (error) {
        recordProviderFailure(circuit);
        failures.push(`${route.provider}/${route.model}: ${error instanceof Error ? error.message : "request failed"}`);
        continue;
      }

      const response = providerResponse.response;
      if (!response.ok) {
        recordProviderFailure(circuit);
        const detail = (await response.text().catch(() => "")).slice(0, 300);
        failures.push(`${route.provider}/${route.model}: HTTP ${response.status} ${detail}`.trim());
        continue;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
        candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
      };
      const rawText = extractProviderText(route.provider, payload);
      if (!rawText) {
        recordProviderFailure(circuit);
        failures.push(`${route.provider}/${route.model}: empty response`);
        continue;
      }

      // Screen model output for secret leakage and K-12 safety response guardrails.
      const outputGuardrail = AIGuardrailsServerService.validateOutput(rawText);
      if (
        outputGuardrail.flaggedCategories?.includes("SecretLeakageDetected")
        || outputGuardrail.flaggedCategories?.includes("K12UnsafeOutputBlocked")
      ) {
        recordProviderFailure(circuit);
        const reason = outputGuardrail.flaggedCategories.includes("SecretLeakageDetected")
          ? "secret_leakage_detected"
          : "k12_unsafe_output_blocked";
        failures.push(`${route.provider}/${route.model}: ${reason}`);
        continue;
      }

      const validation = validateMindAiResponse({
        task: task.task,
        text: outputGuardrail.sanitizedOutput,
        cefr: task.cefr,
        maxCharacters: task.maxOutputCharacters,
      });
      if (!validation.ok) {
        failures.push(`${route.provider}/${route.model}: validation_failed(${validation.issues.join(",")})`);
        continue;
      }

      recordProviderSuccess(circuit);

      await UsageLedgerService.record({
        product: task.product,
        capabilityId: task.capabilityId,
        provider: route.provider,
        organizationId: task.organizationId,
        userId: task.learnerId,
        entitlementSource,
        usage: { aiTurns: 1 },
        providerModel: route.model,
        latencyMs: providerResponse.latencyMs,
        outcome: "success",
      });

      return {
        text: outputGuardrail.sanitizedOutput.trim(),
        provider: route.provider,
        model: route.model,
        capabilityId: task.capabilityId,
      };
    }

    if (capability.fallbackPolicy === "deterministic") {
      const outcome = !anyConfigured ? "fallback" : hadCircuitOpen ? "circuit_open" : "provider_failure";
      const fallbackMessage = !anyConfigured
        ? "The AI provider is not configured. Please continue with the available guided activity."
        : "The AI provider is temporarily unavailable. Please continue with the available guided activity.";
      await UsageLedgerService.record({
        product: task.product,
        capabilityId: task.capabilityId,
        provider: "deterministic_fallback",
        organizationId: task.organizationId,
        userId: task.learnerId,
        entitlementSource,
        usage: { aiTurns: 1 },
        latencyMs: Date.now() - startedOverall,
        outcome,
      });
      return {
        text: fallbackMessage,
        provider: "deterministic_fallback",
        model: "deterministic",
        capabilityId: task.capabilityId,
      };
    }

    if (!anyConfigured) {
      throw new Error("The authorized AI provider is not configured for this capability.");
    }
    if (hadCircuitOpen && failures.every((entry) => entry.includes("circuit_open") || entry.includes("unconfigured"))) {
      throw new Error("AI provider circuit is temporarily open.");
    }
    throw new Error(`AI Gateway exhausted all provider routes: ${failures.join(" | ")}`);
  },
};
