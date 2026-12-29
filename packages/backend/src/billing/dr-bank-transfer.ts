import { V2_PPP_PRICING_CATALOG, type CommercialPlanKey } from "@lurexa/types";

/** Authoritative Commercial v2.0 Dominican Peso exchange rate anchor (RD$ per USD). */
export const FX_DOP_PER_USD = 61.42;

export const DR_BANK_ACTIVATION_SLA = {
  en: "Typical activation: 15–60 minutes (8:00 AM–9:00 PM AST) after WhatsApp receipt verification; max 4 hours.",
  es: "Activación habitual: 15–60 minutos (8:00 a. m.–9:00 p. m. hora RD) tras verificar tu comprobante por WhatsApp; máximo 4 horas.",
  fr: "Activation habituelle : 15 à 60 minutes (8 h–21 h heure RD) après vérification du reçu via WhatsApp ; maximum 4 heures.",
} as const;

export type DrBankTransferPlanId =
  | "school_student_upgrade"
  | "learn_plus_monthly"
  | "coach_plus_monthly"
  | "ultra_monthly"
  | "guided_pod_monthly"
  | "guided_1on1_tactical_monthly"
  | "guided_1on1_intensive_monthly"
  | "teach_pro_monthly"
  | "async_review_pack_4"
  | "live_1on1_25m_single";

export interface DrBankTransferPlan {
  id: DrBankTransferPlanId;
  code: string;
  name: string;
  nameEs: string;
  planKey: CommercialPlanKey | null;
  addonType?: "async_review_pack_4" | "live_1on1_25m_single";
  amountDop: number;
  equivalentUsd: number;
  durationDays: number;
  description: string;
}

export const DR_BANK_TRANSFER_PLANS: Record<DrBankTransferPlanId, DrBankTransferPlan> = {
  school_student_upgrade: {
    id: "school_student_upgrade",
    code: "STU300",
    name: "School Student Upgrade (30 days)",
    nameEs: "Upgrade Estudiantil Escolar (30 días)",
    planKey: "school_student_upgrade",
    amountDop: 300,
    equivalentUsd: Number((300 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Learn + Coach, all 6 Career Tracks, 1,000 AI turns/mo, 150 Neural2 voice mins/mo, cross-product sync, and unlimited offline caching.",
  },
  learn_plus_monthly: {
    id: "learn_plus_monthly",
    code: "LRN430",
    name: "Learn Plus Monthly",
    nameEs: "Learn Plus Mensual",
    planKey: "learn_plus",
    amountDop: 430,
    equivalentUsd: Number((430 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full A1–C2 Lurexa Learn curriculum, 1,000 AI tutor turns/mo, 60 Neural2 voice mins/mo, and 1 offline module.",
  },
  coach_plus_monthly: {
    id: "coach_plus_monthly",
    code: "CCH490",
    name: "Coach Plus Monthly",
    nameEs: "Coach Plus Mensual",
    planKey: "coach_plus",
    amountDop: 490,
    equivalentUsd: Number((490 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Lurexa Coach studio, 300 AI turns/mo, 180 Chirp 3: HD voice mins/mo, and BPO & Hospitality speaking packs.",
  },
  ultra_monthly: {
    id: "ultra_monthly",
    code: "ULT800",
    name: "Lurexa Ultra Monthly",
    nameEs: "Lurexa Ultra Mensual",
    planKey: "ultra",
    amountDop: 800,
    equivalentUsd: Number((800 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Learn + Coach, all 6 Career Tracks, 2,500 AI turns/mo, 360 voice mins/mo (180m Chirp 3: HD + 180m Neural2), and up to 60m/mo Gemini Live.",
  },
  guided_pod_monthly: {
    id: "guided_pod_monthly",
    code: "GPD2400",
    name: "Lurexa Guided Pod Monthly",
    nameEs: "Lurexa Guided Pod Mensual",
    planKey: "guided_pod",
    amountDop: V2_PPP_PRICING_CATALOG.guided_pod.drMonthlyDop ?? 2400,
    equivalentUsd: Number(((V2_PPP_PRICING_CATALOG.guided_pod.drMonthlyDop ?? 2400) / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Lurexa Ultra software ecosystem access paired with 4 weekly live small-group speaking pods (50 min each).",
  },
  guided_1on1_tactical_monthly: {
    id: "guided_1on1_tactical_monthly",
    code: "GTAC4200",
    name: "Lurexa Guided 1-on-1 Tactical Monthly",
    nameEs: "Lurexa Guided 1-a-1 Táctico Mensual",
    planKey: "guided_1on1_tactical",
    amountDop: V2_PPP_PRICING_CATALOG.guided_1on1_tactical.drMonthlyDop ?? 4200,
    equivalentUsd: Number(((V2_PPP_PRICING_CATALOG.guided_1on1_tactical.drMonthlyDop ?? 4200) / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Lurexa Ultra software ecosystem access paired with 4 monthly 25-minute 1-on-1 tactical live coaching sessions.",
  },
  guided_1on1_intensive_monthly: {
    id: "guided_1on1_intensive_monthly",
    code: "GINT7800",
    name: "Lurexa Guided 1-on-1 Intensive Monthly",
    nameEs: "Lurexa Guided 1-a-1 Intensivo Mensual",
    planKey: "guided_1on1_intensive",
    amountDop: V2_PPP_PRICING_CATALOG.guided_1on1_intensive.drMonthlyDop ?? 7800,
    equivalentUsd: Number(((V2_PPP_PRICING_CATALOG.guided_1on1_intensive.drMonthlyDop ?? 7800) / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Lurexa Ultra software ecosystem access paired with 4 monthly 50-minute 1-on-1 intensive live coaching sessions.",
  },
  teach_pro_monthly: {
    id: "teach_pro_monthly",
    code: "TCH550",
    name: "Lurexa Teach Pro Monthly",
    nameEs: "Lurexa Teach Pro Mensual",
    planKey: "teach_pro",
    amountDop: 550,
    equivalentUsd: Number((550 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 30,
    description:
      "Full Lurexa Teach professional development, 1,000 AI simulator turns/mo, 60 Neural2 voice mins/mo, and educator credential portfolio.",
  },
  async_review_pack_4: {
    id: "async_review_pack_4",
    code: "REV740",
    name: "Async Educator Review Pack (4 reviews)",
    nameEs: "Paquete de 4 Revisiones Asincrónicas por Educador",
    planKey: null,
    addonType: "async_review_pack_4",
    amountDop: 740,
    equivalentUsd: Number((740 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 90,
    description:
      "Four personalized asynchronous speaking/writing educator reviews redeemable within 90 days.",
  },
  live_1on1_25m_single: {
    id: "live_1on1_25m_single",
    code: "ONE740",
    name: "Live 1-on-1 Coaching Session (25 min)",
    nameEs: "Sesión 1-a-1 en Vivo (25 min)",
    planKey: null,
    addonType: "live_1on1_25m_single",
    amountDop: 740,
    equivalentUsd: Number((740 / FX_DOP_PER_USD).toFixed(2)),
    durationDays: 60,
    description:
      "One 25-minute live 1-on-1 human speaking session with a verified Lurexa educator.",
  },
};

export interface DrBankAccountInfo {
  bankName: string;
  accountType: string;
  accountNumber: string;
  accountHolder: string;
  rncOrId?: string;
  currency: "DOP" | "USD";
  isPlaceholder?: boolean;
}

export interface DrBankTransferConfig {
  whatsappNumber: string;
  whatsappConfigured: boolean;
  accounts: DrBankAccountInfo[];
  accountsConfigured: boolean;
}

const DEFAULT_PLACEHOLDER_WHATSAPP = "18095550199";

const DEFAULT_PLACEHOLDER_ACCOUNTS: readonly DrBankAccountInfo[] = [
  {
    bankName: "Banreservas",
    accountType: "Cuenta Corriente / Ahorros (RD$)",
    accountNumber: "PENDIENTE-CONFIGURAR-BANRESERVAS",
    accountHolder: "Lurexa Learning Technologies",
    currency: "DOP",
    isPlaceholder: true,
  },
  {
    bankName: "Banco Popular Dominicano",
    accountType: "Cuenta Corriente / Ahorros (RD$)",
    accountNumber: "PENDIENTE-CONFIGURAR-POPULAR",
    accountHolder: "Lurexa Learning Technologies",
    currency: "DOP",
    isPlaceholder: true,
  },
  {
    bankName: "Banco BHD",
    accountType: "Cuenta Corriente / Ahorros (RD$)",
    accountNumber: "PENDIENTE-CONFIGURAR-BHD",
    accountHolder: "Lurexa Learning Technologies",
    currency: "DOP",
    isPlaceholder: true,
  },
];

/**
 * Generates a deterministic Dominican bank transfer reference code: `LRX-${shortUid}-${planCode}`.
 * Safe for bank transfer concept/memo fields (alphanumeric + hyphen, <= 24 chars).
 */
export function buildDrBankReferenceCode(userId: string, planCode: string): string {
  const cleanUid = userId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const shortUid = (cleanUid.slice(0, 6) || "USER00").padEnd(6, "0");
  const cleanPlan = (planCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() || "PLAN").slice(0, 10);
  return `LRX-${shortUid}-${cleanPlan}`;
}

/**
 * Reads Dominican Republic bank transfer & WhatsApp receipt settings, preferring
 * server-only env vars (`LUREXA_*`) and falling back to transitional `NEXT_PUBLIC_*`
 * vars, then safe placeholder Banreservas / Banco Popular / BHD defaults when unconfigured.
 */
export function getDrBankTransferConfig(
  env?: Record<string, string | undefined>,
): DrBankTransferConfig {
  const sourceEnv = env ?? (typeof process !== "undefined" ? process.env : {});
  const rawWhatsapp = (
    sourceEnv.LUREXA_WHATSAPP_NUMBER?.trim()
    || sourceEnv.NEXT_PUBLIC_LUREXA_WHATSAPP_NUMBER?.trim()
    || ""
  );
  const sanitizedWhatsapp = rawWhatsapp.replace(/[^\d]/g, "");
  const whatsappConfigured = sanitizedWhatsapp.length >= 10;
  const whatsappNumber = whatsappConfigured ? sanitizedWhatsapp : DEFAULT_PLACEHOLDER_WHATSAPP;

  let accounts: DrBankAccountInfo[] = DEFAULT_PLACEHOLDER_ACCOUNTS.map((acct) => ({ ...acct }));
  let accountsConfigured = false;

  const rawAccountsJson = (
    sourceEnv.LUREXA_DR_BANK_ACCOUNTS_JSON?.trim()
    || sourceEnv.NEXT_PUBLIC_LUREXA_DR_BANK_ACCOUNTS_JSON?.trim()
    || ""
  );
  if (rawAccountsJson) {
    try {
      const parsed: unknown = JSON.parse(rawAccountsJson);
      if (Array.isArray(parsed)) {
        const valid = parsed
          .filter(
            (item): item is Record<string, unknown> =>
              typeof item === "object" && item !== null,
          )
          .map((item): DrBankAccountInfo | null => {
            const bankName = typeof item.bankName === "string" ? item.bankName.trim() : "";
            const accountNumber =
              typeof item.accountNumber === "string" ? item.accountNumber.trim() : "";
            if (!bankName || !accountNumber) return null;
            return {
              bankName,
              accountType:
                typeof item.accountType === "string" && item.accountType.trim()
                  ? item.accountType.trim()
                  : "Cuenta en RD$",
              accountNumber,
              accountHolder:
                typeof item.accountHolder === "string" && item.accountHolder.trim()
                  ? item.accountHolder.trim()
                  : "Lurexa Learning Technologies",
              ...(typeof item.rncOrId === "string" && item.rncOrId.trim()
                ? { rncOrId: item.rncOrId.trim() }
                : {}),
              currency: item.currency === "USD" ? "USD" : "DOP",
              isPlaceholder: false,
            };
          })
          .filter((item): item is DrBankAccountInfo => item !== null);

        if (valid.length > 0) {
          accounts = valid;
          accountsConfigured = true;
        }
      }
    } catch {
      // Malformed env JSON falls back cleanly to safe placeholder accounts
    }
  }

  return {
    whatsappNumber,
    whatsappConfigured,
    accounts,
    accountsConfigured,
  };
}

/**
 * Builds a pre-filled `https://wa.me/...` receipt submission URL for Dominican bank transfer verification.
 */
export function buildWhatsAppReceiptUrl(input: {
  referenceCode: string;
  planName: string;
  amountDop: number;
  userEmail?: string;
  bankName?: string;
  whatsappNumber?: string;
  env?: Record<string, string | undefined>;
}): string {
  const config = getDrBankTransferConfig(input.env);
  const digits = (input.whatsappNumber ?? config.whatsappNumber).replace(/[^\d]/g, "")
    || DEFAULT_PLACEHOLDER_WHATSAPP;

  const lines = [
    "Hola equipo Lurexa, envío mi comprobante de transferencia bancaria:",
    `• Código de referencia: ${input.referenceCode}`,
    `• Plan: ${input.planName}`,
    `• Monto: RD$${Math.round(input.amountDop).toLocaleString("en-US")}`,
  ];
  if (input.bankName?.trim()) {
    lines.push(`• Banco: ${input.bankName.trim()}`);
  }
  if (input.userEmail?.trim()) {
    lines.push(`• Correo de cuenta Lurexa: ${input.userEmail.trim()}`);
  }
  lines.push("Adjunto captura del comprobante para activar mi acceso.");

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}
