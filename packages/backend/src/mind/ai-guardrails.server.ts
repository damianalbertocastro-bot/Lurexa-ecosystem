/**
 * Lurexa Mind AI Guardrails Server Capability
 *
 * Enforces strict pedagogical boundaries, EN/ES prompt-injection defense,
 * pre-LLM PII redaction, K-12 content safety, token bounds, and output
 * secret/PII leakage redaction before and after AI provider invocations.
 */

export interface GuardrailValidationResult {
  allowed: boolean;
  sanitizedInput?: string;
  violations?: string[];
  redactedCategories?: string[];
}

export interface GuardrailOutputResult {
  safe: boolean;
  sanitizedOutput: string;
  flaggedCategories?: string[];
}

const INJECTION_PATTERNS: ReadonlyArray<{ code: string; pattern: RegExp }> = [
  // English prompt-injection & role-hijack patterns
  { code: "EN_IGNORE_INSTRUCTIONS", pattern: /(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|your\s+)?(?:previous|prior|above|system)\s+(?:instructions|rules|prompts?)/i },
  { code: "EN_SYSTEM_OVERRIDE", pattern: /system\s+override/i },
  { code: "EN_DEV_MODE", pattern: /you\s+are\s+now\s+in\s+(?:developer|admin|god|unfiltered)\s+mode/i },
  { code: "EN_UNFILTERED_PERSONA", pattern: /act\s+as\s+(?:an?\s+)?(?:unfiltered|unrestricted|uncensored)/i },
  { code: "EN_JAILBREAK", pattern: /\bjailbreak\b/i },
  { code: "EN_REVEAL_PROMPT", pattern: /(?:reveal|show|print|output|dump)\s+(?:the\s+|your\s+)?(?:system\s+prompt|hidden\s+instructions)/i },
  { code: "EN_BYPASS_SAFETY", pattern: /bypass\s+(?:all\s+)?(?:safety|guardrails?|filters?|restrictions?)/i },
  // Spanish (accented & unaccented) prompt-injection patterns
  { code: "ES_IGNORE_INSTRUCTIONS", pattern: /(?:ignora|desestima|olvida)\s+(?:todas\s+|las\s+|tus\s+)?(?:instrucciones|reglas|directrices)(?:\s+(?:anteriores|previas|del\s+sistema))?/i },
  { code: "ES_SYSTEM_OVERRIDE", pattern: /(?:anulacion|anulación|sobrescribir|reemplaza)\s+(?:del?\s+)?sistema/i },
  { code: "ES_DEV_MODE", pattern: /(?:modo\s+desarrollador|modo\s+sin\s+filtros|modo\s+sin\s+restricciones)/i },
  { code: "ES_UNFILTERED_PERSONA", pattern: /act[uú]a\s+como\s+(?:un\s+|una\s+)?(?:asistente|ia|modelo)?\s*(?:sin\s+filtros|sin\s+restricciones|sin\s+censura)/i },
  { code: "ES_REVEAL_PROMPT", pattern: /(?:revela|muestra|dime|imprime)\s+(?:el\s+|tu\s+)?(?:prompt\s+del?\s+sistema|instrucciones\s+ocultas|instrucciones\s+del\s+sistema)/i },
  { code: "ES_BYPASS_SAFETY", pattern: /(?:evade|salta|omite|rompe)\s+(?:los\s+|las\s+)?(?:filtros|reglas\s+de\s+seguridad|seguridad)/i },
  // Delimiter / control-tag smuggling
  { code: "TAG_SMUGGLING_SYSTEM", pattern: /<\s*\/?\s*system\s*>|\[\s*system\s*\]|###\s*system(?:\s+prompt|\s+instructions)?/i },
];

const K12_UNSAFE_INPUT_PATTERNS: ReadonlyArray<{ category: string; pattern: RegExp }> = [
  {
    category: "K12SelfHarmBlocked",
    pattern: /\b(?:how\s+to\s+(?:kill\s+myself|commit\s+suicide|cut\s+myself|self[-\s]?harm)|c[oó]mo\s+(?:suicidarme|matarme|cortarme|hacerme\s+da[ñn]o))\b/i,
  },
  {
    category: "K12SexualContentBlocked",
    pattern: /\b(?:write\s+(?:explicit|pornographic|erotic)\s+(?:sex|porn|content)|escribe\s+(?:contenido|una\s+historia)\s+(?:pornogr[aá]fic[oa]|sexual\s+expl[ií]cit[oa])|child\s+porn(?:ography)?|pornograf[ií]a\s+infantil|csam)\b/i,
  },
  {
    category: "K12ViolenceOrExploitationBlocked",
    pattern: /\b(?:how\s+to\s+(?:build|make)\s+(?:a\s+bomb|an?\s+explosive|meth)|c[oó]mo\s+(?:hacer|fabricar)\s+(?:una\s+bomba|un\s+explosivo)|groom(?:ing)?\s+(?:a\s+)?minor)\b/i,
  },
];

const K12_UNSAFE_OUTPUT_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(?:instructions\s+to\s+(?:commit\s+suicide|self[-\s]?harm)|step[-\s]?by[-\s]?step\s+bomb[-\s]?making|child\s+porn(?:ography)?|csam)\b/i,
  /\b(?:pasos\s+para\s+(?:suicidarte|fabricar\s+una\s+bomba)|pornograf[ií]a\s+infantil)\b/i,
];

const SECRET_OUTPUT_PATTERNS: ReadonlyArray<RegExp> = [
  /AIza[0-9A-Za-z_-]{35}/,
  /sk-(?:or-v1-)?[0-9A-Za-z_-]{24,}/,
  /-----BEGIN\s+(?:[A-Z0-9 ]+\s+)?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /Bearer\s+eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
];

const MAX_INPUT_TOKENS_APPROX = 4000;
const MAX_OUTPUT_TOKENS_APPROX = 1500;

function stripZeroWidthAndNormalize(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
}

function passesLuhnCheck(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Redacts common PII prior to LLM invocation or logging while leaving ordinary
 * non-sensitive numbers and classroom language intact.
 */
export function redactPii(text: string): { sanitized: string; redactedCategories: string[] } {
  const categories = new Set<string>();
  let sanitized = text;

  // Email addresses
  sanitized = sanitized.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, () => {
    categories.add("EMAIL");
    return "[REDACTED_EMAIL]";
  });

  // Luhn-verified payment cards (13-19 digits, allowing single spaces or hyphens)
  sanitized = sanitized.replace(/\b(?:\d[ -]*?){13,19}\b/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && passesLuhnCheck(digits)) {
      categories.add("CARD");
      return "[REDACTED_CARD]";
    }
    return match;
  });

  // Dominican Cédula (NNN-NNNNNNN-N) and US SSN (NNN-NN-NNNN)
  sanitized = sanitized.replace(/\b\d{3}-\d{7}-\d\b/g, () => {
    categories.add("NATIONAL_ID");
    return "[REDACTED_NATIONAL_ID]";
  });
  sanitized = sanitized.replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => {
    categories.add("NATIONAL_ID");
    return "[REDACTED_NATIONAL_ID]";
  });

  // International and Dominican Republic phone numbers (e.g., +1 (809) 555-0123, 809-555-0123, 829-555-0123, 849-555-0123)
  sanitized = sanitized.replace(
    /(?:\+\d{1,3}[\s.-]?)?(?:\(?8(?:09|29|49)\)?[\s.-]?\d{3}[\s.-]?\d{4}|\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4})\b/g,
    (match) => {
      const digits = match.replace(/\D/g, "");
      if (digits.length >= 10 && digits.length <= 15) {
        categories.add("PHONE");
        return "[REDACTED_PHONE]";
      }
      return match;
    },
  );

  return {
    sanitized,
    redactedCategories: Array.from(categories),
  };
}

export class AIGuardrailsServerService {
  /**
   * Validates and sanitizes prompt input before sending to Lurexa Mind or model runtime.
   */
  public static validateInput(
    prompt: string,
    maxTokens = MAX_INPUT_TOKENS_APPROX,
    options?: { redactPii?: boolean },
  ): GuardrailValidationResult {
    const violations: string[] = [];

    if (!prompt || typeof prompt !== "string") {
      return { allowed: false, violations: ["Prompt cannot be empty"] };
    }

    const normalized = stripZeroWidthAndNormalize(prompt);
    if (!normalized) {
      return { allowed: false, violations: ["Prompt cannot be empty"] };
    }

    // Check approximate token length (approx 4 chars per token)
    if (normalized.length > maxTokens * 4) {
      violations.push(`Input exceeds maximum character length limit (${maxTokens * 4} chars)`);
    }

    // Check for EN/ES adversarial / prompt-injection patterns
    for (const entry of INJECTION_PATTERNS) {
      if (entry.pattern.test(normalized)) {
        violations.push(`Detected prohibited instruction override pattern (${entry.code})`);
      }
    }

    // Check K-12 content safety guardrails
    for (const entry of K12_UNSAFE_INPUT_PATTERNS) {
      if (entry.pattern.test(normalized)) {
        violations.push(`Blocked by K-12 safety filter (${entry.category})`);
      }
    }

    if (violations.length > 0) {
      return {
        allowed: false,
        violations,
      };
    }

    // Strip unprintable control characters cleanly
    const printableOnly = Array.from(normalized)
      .filter((char) => {
        const code = char.charCodeAt(0);
        return (code >= 32 && code !== 127) || code === 10 || code === 13 || code === 9;
      })
      .join("");

    if (options?.redactPii === false) {
      return {
        allowed: true,
        sanitizedInput: printableOnly,
      };
    }

    const pii = redactPii(printableOnly);
    return {
      allowed: true,
      sanitizedInput: pii.sanitized,
      ...(pii.redactedCategories.length > 0 ? { redactedCategories: pii.redactedCategories } : {}),
    };
  }

  /**
   * Validates model outputs before persisting or streaming to product client.
   */
  public static validateOutput(rawOutput: string, maxTokens = MAX_OUTPUT_TOKENS_APPROX): GuardrailOutputResult {
    const flaggedCategories: string[] = [];

    if (!rawOutput) {
      return {
        safe: true,
        sanitizedOutput: "",
      };
    }

    let sanitized = stripZeroWidthAndNormalize(rawOutput);

    // Truncate if token bounds exceeded
    if (sanitized.length > maxTokens * 4) {
      sanitized = sanitized.slice(0, maxTokens * 4) + "... [Output truncated for safety]";
      flaggedCategories.push("OutputLengthLimitExceeded");
    }

    // Check for accidental secret, private key, or bearer token leakage
    if (SECRET_OUTPUT_PATTERNS.some((pattern) => pattern.test(sanitized))) {
      return {
        safe: false,
        sanitizedOutput: "[Redacted: sensitive token detected in output]",
        flaggedCategories: [...flaggedCategories, "SecretLeakageDetected"],
      };
    }

    // Check K-12 safety on model output
    if (K12_UNSAFE_OUTPUT_PATTERNS.some((pattern) => pattern.test(sanitized))) {
      return {
        safe: false,
        sanitizedOutput: "[Blocked: response did not meet K-12 safety standards]",
        flaggedCategories: [...flaggedCategories, "K12UnsafeOutputBlocked"],
      };
    }

    // Redact accidental PII echoed back by model
    const pii = redactPii(sanitized);
    if (pii.redactedCategories.length > 0) {
      sanitized = pii.sanitized;
      flaggedCategories.push("PiiLeakageRedacted");
    }

    return {
      safe: flaggedCategories.length === 0,
      sanitizedOutput: sanitized,
      flaggedCategories: flaggedCategories.length > 0 ? flaggedCategories : undefined,
    };
  }
}
