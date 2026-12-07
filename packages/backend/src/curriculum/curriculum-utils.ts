import type { LessonCefrLevel } from "@lurexa/types";

const CEFR_SPEAKING_RATE_MAP: Record<LessonCefrLevel, number> = {
  PRE_A1: 0.85,
  A1: 0.88,
  A2: 0.95,
  B1: 1.0,
  B2: 1.02,
  C1: 1.05,
  C2: 1.08,
};

export interface AccentPreset {
  locale: string;
  voice: string;
  secondaryVoice: string;
  accentLabel: string;
}

const ACCENT_PRESETS: AccentPreset[] = [
  {
    locale: "en-US",
    voice: "en-US-Neural2-F",
    secondaryVoice: "en-US-Neural2-D",
    accentLabel: "US English (en-US)",
  },
  {
    locale: "en-GB",
    voice: "en-GB-Neural2-A",
    secondaryVoice: "en-GB-Neural2-B",
    accentLabel: "British English (en-GB)",
  },
  {
    locale: "en-AU",
    voice: "en-AU-Neural2-A",
    secondaryVoice: "en-AU-Neural2-B",
    accentLabel: "Australian English (en-AU)",
  },
  {
    locale: "en-US",
    voice: "en-US-Neural2-J",
    secondaryVoice: "en-US-Neural2-C",
    accentLabel: "Caribbean / Global English",
  },
  {
    locale: "en-IN",
    voice: "en-IN-Neural2-A",
    secondaryVoice: "en-IN-Neural2-B",
    accentLabel: "Indian English (en-IN)",
  },
];

/**
 * Returns a CEFR-calibrated speech rate so beginners receive clear, unhurried
 * pronunciation while intermediate and advanced learners train on natural pace.
 */
export function resolveCefrSpeakingRate(level?: LessonCefrLevel | string | null): number {
  if (!level) return CEFR_SPEAKING_RATE_MAP.A1;
  const normalized = level.toUpperCase() as LessonCefrLevel;
  return CEFR_SPEAKING_RATE_MAP[normalized] ?? CEFR_SPEAKING_RATE_MAP.B1;
}

/**
 * Selects accent diversity progressively by CEFR level:
 * - PRE_A1 / A1: clear US English foundation
 * - A2: US English with occasional global clarity
 * - B1: rotates US, British, Australian, and Caribbean/Global English
 * - B2–C2: rotates US, British, Australian, Caribbean/Global, and Indian English (en-IN)
 */
export function resolveAccentPresetForCefr(
  level: LessonCefrLevel,
  rotationIndex: number = 0,
): AccentPreset {
  if (level === "PRE_A1" || level === "A1") {
    return ACCENT_PRESETS[0]!;
  }
  if (level === "A2") {
    return rotationIndex % 3 === 2 ? ACCENT_PRESETS[3]! : ACCENT_PRESETS[0]!;
  }
  if (level === "B1") {
    const index = Math.abs(rotationIndex) % 4;
    return ACCENT_PRESETS[index]!;
  }
  const index = Math.abs(rotationIndex) % ACCENT_PRESETS.length;
  return ACCENT_PRESETS[index]!;
}

/**
 * Deterministic Fisher-Yates shuffle seeded by stable activity/question ID so
 * correct answers are never predictably placed at index 0 while SSR/client
 * rendering remains completely stable.
 */
export function shuffleOptionsDeterministically(options: readonly string[], seed: string): string[] {
  const result = [...options];
  if (result.length <= 1) return result;

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let i = result.length - 1; i > 0; i -= 1) {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    const nextUnsigned = (hash ^ (hash >>> 16)) >>> 0;
    const j = nextUnsigned % (i + 1);
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }

  return result;
}
