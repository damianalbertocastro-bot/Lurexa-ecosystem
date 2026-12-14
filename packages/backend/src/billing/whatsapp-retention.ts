import { getDrBankTransferConfig } from "./dr-bank-transfer";

export interface DailyMicroShadowingPrompt {
  promptId: string;
  dayNumber: number;
  title: string;
  targetPattern: string;
  sentenceEn: string;
  tipEs: string;
  coachDeepLinkPath: string;
}

/**
 * 14-day rotating Dominican/LATAM -> Global English 60-second micro-shadowing drills.
 * Pedagogical focus: intelligibility, communicative rhythm, and L1-transfer clarity (never accent erasure).
 */
export const DAILY_MICRO_SHADOWING_PROMPTS: readonly DailyMicroShadowingPrompt[] = [
  {
    promptId: "shadow_day_01_bpo_greeting",
    dayNumber: 1,
    title: "Clear BPO Opening & Stress Rhythm",
    targetPattern: "Word-initial /s/ clusters without extra 'e-' (speak, schedule)",
    sentenceEn: "Thank you for calling support today — I can schedule your update right away.",
    tipEs: "Empieza 'schedule' directamente con /s/ suave, sin añadir una 'e' antes ('eschedule'). Mantén tu voz natural y clara.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_01_bpo_greeting",
  },
  {
    promptId: "shadow_day_02_vowel_contrast",
    dayNumber: 2,
    title: "Hospitality Clarity: Leave vs. Live",
    targetPattern: "Tense /iː/ vs. lax /ɪ/ vowel distinction for intelligibility",
    sentenceEn: "If you leave your luggage at the front desk, we will keep it safe while you visit the beach.",
    tipEs: "Alarga un poco la vocal en 'leave', 'keep' y 'beach' (/iː/), y haz más corta y relajada la de 'will' y 'visit' (/ɪ/).",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_02_vowel_contrast",
  },
  {
    promptId: "shadow_day_03_v_vs_b",
    dayNumber: 3,
    title: "Workplace Verification: /v/ vs. /b/",
    targetPattern: "Labiodental /v/ contrast (verify, value, available)",
    sentenceEn: "Let me verify your reservation number so we can confirm the best available room.",
    tipEs: "En 'verify', 'reservation' y 'available', apoya suavemente los dientes superiores en el labio inferior para que /v/ se distinga de /b/.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_03_v_vs_b",
  },
  {
    promptId: "shadow_day_04_final_ed",
    dayNumber: 4,
    title: "Remote Standup: Crisp -ed Endings",
    targetPattern: "Past-tense -ed endings (/t/, /d/, /ɪd/) without extra syllables",
    sentenceEn: "Yesterday I fixed the billing report, updated the dashboard, and shared the notes with the team.",
    tipEs: "Di 'fixed' en una sola sílaba (/fɪkst/) y 'shared' (/ʃɛrd/); solo agrega sílaba extra en 'updated' (/ʌpˈdeɪtɪd/).",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_04_final_ed",
  },
  {
    promptId: "shadow_day_05_th_clarity",
    dayNumber: 5,
    title: "Client Empathy: Natural /θ/ & /ð/",
    targetPattern: "Interdental /θ/ (thank, think) and /ð/ (that, smooth)",
    sentenceEn: "I think that we can solve this together within thirty minutes.",
    tipEs: "Asoma apenas la punta de la lengua entre los dientes en 'think', 'that', 'this' y 'thirty' para que el mensaje suene nítido.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_05_th_clarity",
  },
  {
    promptId: "shadow_day_06_final_s_plurals",
    dayNumber: 6,
    title: "Customer Care: Final -s Consonants",
    targetPattern: "Retaining final /s/ and /z/ in plurals and third-person verbs",
    sentenceEn: "Our platform sends automatic updates whenever a customer changes their payment details.",
    tipEs: "En el español caribeño solemos suavizar la 's' final; en inglés, pronuncia con claridad la 's' en 'sends', 'updates', 'changes' y 'details'.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_06_final_s_plurals",
  },
  {
    promptId: "shadow_day_07_polite_intonation",
    dayNumber: 7,
    title: "Hospitality & BPO: Warm Question Tone",
    targetPattern: "Rising-falling polite intonation for service requests",
    sentenceEn: "Could you please confirm your email address so I can send the receipt right now?",
    tipEs: "Sube suavemente el tono al final de la solicitud para sonar cordial y profesional sin perder tu ritmo natural.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_07_polite_intonation",
  },
  {
    promptId: "shadow_day_08_h_aspiration",
    dayNumber: 8,
    title: "Global Meetings: Light /h/ Breath",
    targetPattern: "Soft glottal /h/ vs. Spanish velar /x/ (help, happy, here)",
    sentenceEn: "I am happy to help handle the handoff before our next meeting here.",
    tipEs: "La 'h' en inglés es como un soplo suave de aire, más ligera que la 'j' fuerte del español. Pruébalo en 'happy', 'help' y 'here'.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_08_h_aspiration",
  },
  {
    promptId: "shadow_day_09_consonant_clusters",
    dayNumber: 9,
    title: "Tech & Ops: End Consonant Clusters",
    targetPattern: "Final clusters -st, -nd, -kt (project, first, send)",
    sentenceEn: "First, let's test the latest build and send the final project link to the client.",
    tipEs: "Cierra con claridad el final de 'first', 'test', 'latest' y 'project' para evitar confusiones con palabras parecidas.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_09_consonant_clusters",
  },
  {
    promptId: "shadow_day_10_schwa_rhythm",
    dayNumber: 10,
    title: "Natural English Cadence: Unstressed Schwa",
    targetPattern: "Reduced vowels /ə/ in function words (to, for, about, today)",
    sentenceEn: "We are going to talk about a better solution for our customers today.",
    tipEs: "Dale más fuerza a las palabras clave ('talk', 'better', 'solution', 'customers') y relaja las cortas ('to', 'about', 'for').",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_10_schwa_rhythm",
  },
  {
    promptId: "shadow_day_11_j_vs_y",
    dayNumber: 11,
    title: "Interview Confidence: /dʒ/ vs. /j/",
    targetPattern: "Distinguishing 'job/just' (/dʒ/) from 'yes/year' (/j/)",
    sentenceEn: "Yes, this year I just joined a global team where I manage daily operations.",
    tipEs: "Diferencia el inicio suave de 'yes/year' del toque más firme de 'just/joined' para proyectar seguridad en entrevistas.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_11_j_vs_y",
  },
  {
    promptId: "shadow_day_12_numbers_clarification",
    dayNumber: 12,
    title: "BPO Precision: -teen vs. -ty Stress",
    targetPattern: "Syllable stress contrast (fifteen vs. fifty, thirteen vs. thirty)",
    sentenceEn: "Your invoice is fifteen dollars, not fifty, and the renewal takes effect on day thirty.",
    tipEs: "Acentúa la última sílaba en 'fif-TEEN' y la primera en 'FIF-ty' y 'THIR-ty' para evitar errores en montos y fechas.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_12_numbers_clarification",
  },
  {
    promptId: "shadow_day_13_linking_fluency",
    dayNumber: 13,
    title: "Smooth Connected Speech",
    targetPattern: "Consonant-to-vowel linking (check it out, follow up)",
    sentenceEn: "I will check it out right away and follow up with an answer before five o'clock.",
    tipEs: "Une naturalmente 'check_it_out' y 'follow_up' como un solo flujo para hablar con más soltura sin acelerar demasiado.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_13_linking_fluency",
  },
  {
    promptId: "shadow_day_14_global_presentation",
    dayNumber: 14,
    title: "International Summary & Pacing",
    targetPattern: "Thought-group pausing for executive clarity",
    sentenceEn: "To summarize our progress, we reduced response times by twenty percent, and our next milestone starts Monday.",
    tipEs: "Haz una pausa breve en cada coma. Hablar con pausas claras te hace más comprensible en equipos internacionales.",
    coachDeepLinkPath: "/practice?mode=shadowing&prompt=shadow_day_14_global_presentation",
  },
] as const;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Deterministically picks one of the 14 daily micro-shadowing prompts for a given UTC date.
 */
export function getDailyMicroShadowingPrompt(date: Date = new Date()): DailyMicroShadowingPrompt {
  const utcDayIndex = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / MS_PER_DAY,
  );
  const index =
    ((utcDayIndex % DAILY_MICRO_SHADOWING_PROMPTS.length)
      + DAILY_MICRO_SHADOWING_PROMPTS.length)
    % DAILY_MICRO_SHADOWING_PROMPTS.length;
  return DAILY_MICRO_SHADOWING_PROMPTS[index]!;
}

export interface BuildWhatsAppShadowingShareUrlInput {
  prompt: DailyMicroShadowingPrompt;
  coachBaseUrl: string;
  whatsappNumber?: string;
  env?: Record<string, string | undefined>;
}

/**
 * Builds a pre-filled WhatsApp 60-second daily micro-shadowing share URL deep-linking into Lurexa Coach.
 */
export function buildWhatsAppShadowingShareUrl(
  input: BuildWhatsAppShadowingShareUrlInput,
): string {
  const cleanBase = input.coachBaseUrl.trim().replace(/\/+$/, "");
  const deepLink = `${cleanBase}${input.prompt.coachDeepLinkPath.startsWith("/") ? "" : "/"}${input.prompt.coachDeepLinkPath}`;

  const lines = [
    `🎙️ Lurexa Coach — Reto de 60s (Día ${input.prompt.dayNumber}: ${input.prompt.title})`,
    "",
    `Frase de hoy: "${input.prompt.sentenceEn}"`,
    `Tip de claridad: ${input.prompt.tipEs}`,
    "",
    `Practícala ahora en 60 segundos: ${deepLink}`,
  ];

  const digits = input.whatsappNumber ? input.whatsappNumber.replace(/[^\d]/g, "") : "";
  const target = digits.length >= 10 ? `https://wa.me/${digits}` : "https://wa.me/";
  return `${target}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export type BankRenewalReminderStage = "none" | "day_26" | "day_29" | "expired";

export interface ClassifyBankRenewalReminderStageInput {
  expiresAtIso: string;
  now?: Date;
}

/**
 * Classifies a 30-day Dominican bank transfer entitlement into Day 26 / Day 29 / Expired renewal reminder windows:
 * - `day_26`: 1 < daysRemaining <= 4
 * - `day_29`: 0 < daysRemaining <= 1
 * - `expired`: daysRemaining <= 0
 * - `none`: daysRemaining > 4 (or invalid timestamp)
 */
export function classifyBankRenewalReminderStage(
  input: ClassifyBankRenewalReminderStageInput,
): BankRenewalReminderStage {
  const expiresMs = Date.parse(input.expiresAtIso);
  if (!Number.isFinite(expiresMs)) {
    return "none";
  }
  const nowMs = (input.now ?? new Date()).getTime();
  const daysRemaining = (expiresMs - nowMs) / MS_PER_DAY;

  if (daysRemaining <= 0) {
    return "expired";
  }
  if (daysRemaining <= 1) {
    return "day_29";
  }
  if (daysRemaining <= 4) {
    return "day_26";
  }
  return "none";
}

export interface BuildBankRenewalWhatsAppUrlInput {
  whatsappNumber?: string;
  userEmail?: string;
  referenceCode: string;
  planLabel: string;
  amountDop: number;
  stage: Exclude<BankRenewalReminderStage, "none">;
  expiresAtIso: string;
  env?: Record<string, string | undefined>;
}

/**
 * Builds a localized Spanish/English WhatsApp bank transfer renewal reminder containing the
 * exact `LRX-...` reference code and DOP amount.
 */
export function buildBankRenewalWhatsAppUrl(
  input: BuildBankRenewalWhatsAppUrlInput,
): string {
  const config = getDrBankTransferConfig(input.env);
  const digits =
    (input.whatsappNumber ?? config.whatsappNumber).replace(/[^\d]/g, "")
    || config.whatsappNumber;
  const formattedDop = `RD$${Math.round(input.amountDop).toLocaleString("en-US")}`;
  const expiresDateLabel = input.expiresAtIso.slice(0, 10);

  let headline: string;
  let cta: string;
  if (input.stage === "day_26") {
    headline = `Hola! Tu acceso a ${input.planLabel} en Lurexa vence pronto (${expiresDateLabel}).`;
    cta = "Renueva con transferencia bancaria antes del vencimiento para mantener tu progreso sin interrupciones.";
  } else if (input.stage === "day_29") {
    headline = `Recordatorio final (últimas 24h): tu acceso a ${input.planLabel} vence el ${expiresDateLabel}.`;
    cta = "Envíanos tu comprobante hoy para evitar pausa en tus clases, Coach y progreso.";
  } else {
    headline = `Tu periodo de ${input.planLabel} en Lurexa venció el ${expiresDateLabel}.`;
    cta = "Puedes reactivar tu acceso hoy mismo enviando tu comprobante de transferencia bancaria.";
  }

  const lines = [
    headline,
    `• Plan: ${input.planLabel}`,
    `• Monto / Amount: ${formattedDop}`,
    `• Código de referencia / Reference: ${input.referenceCode}`,
  ];
  if (input.userEmail?.trim()) {
    lines.push(`• Cuenta / Account: ${input.userEmail.trim()}`);
  }
  lines.push(cta);

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}
