import type { EntitlementCapability, ProductEntryPoint } from "./subscription";

export type CapabilityScope = "individual" | "organization" | "both";
export type CapabilityPlanSource =
  | "basic"
  | "plus"
  | "ultra"
  | "business_contract"
  | "explicit_entitlement";

export type AIProvider = "openrouter" | "gemini" | "deterministic_fallback" | "none";
export type SpeechProvider = "google_chirp3_hd" | "google_neural2" | "standard" | "none";

export interface CapabilityQuota {
  metric: "ai_turns" | "voice_minutes" | "offline_modules" | "seats" | "none";
  amount?: number;
  period?: "session" | "day" | "month" | "contract_period";
  pooled?: boolean;
}

export interface CapabilityRegistryEntry {
  id: string;
  owner: "core" | "mind" | ProductEntryPoint | "campus";
  product: ProductEntryPoint | "CAMPUS";
  planEntitlementSource: CapabilityPlanSource[];
  entitlementCapability?: EntitlementCapability;
  quota: CapabilityQuota;
  aiProvider: AIProvider;
  speechProvider: SpeechProvider;
  fallbackPolicy: "deterministic" | "none";
  authorizationRequirement: string;
  organizationScope: CapabilityScope;
  description: string;
  enabled: boolean;
}

export const CAPABILITY_REGISTRY: readonly CapabilityRegistryEntry[] = [
  {
    id: "learn.curriculum",
    owner: "LEARN",
    product: "LEARN",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "curriculum_access",
    quota: { metric: "none" },
    aiProvider: "none",
    speechProvider: "none",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner with Learn entitlement for the course organization.",
    organizationScope: "both",
    description: "Access to authorized Learn curriculum content and activities.",
    enabled: true,
  },
  {
    id: "learn.specialized_tracks",
    owner: "LEARN",
    product: "LEARN",
    planEntitlementSource: ["ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "career_tracks_full",
    quota: { metric: "none" },
    aiProvider: "none",
    speechProvider: "google_neural2",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner meeting CEFR prerequisite (or Career Readiness Test-Out) with Ultra, Guided, School Student Upgrade, or Business Learn entitlement.",
    organizationScope: "both",
    description: "Access to all 6 live Career & Industry Tracks (BPO/CX, Tourism & Hospitality, Software & Tech, Remote Ops & B2B Sales, Healthcare & Medical Tourism, and Logistics & Supply Chain).",
    enabled: true,
  },
  {
    id: "mind.conversational_roleplay",
    owner: "mind",
    product: "LEARN",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "curriculum_access",
    quota: { metric: "ai_turns", amount: 40, period: "month", pooled: true },
    aiProvider: "openrouter",
    speechProvider: "google_neural2",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Authenticated learner, authorized lesson capability, product entitlement and applicable quota.",
    organizationScope: "both",
    description: "First-class Mind conversational roleplay consumed by Learn through the AI Gateway.",
    enabled: true,
  },
  {
    id: "mind.speech_analysis",
    owner: "mind",
    product: "LEARN",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "curriculum_access",
    quota: { metric: "ai_turns", amount: 1, period: "session", pooled: false },
    aiProvider: "gemini",
    speechProvider: "none",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Authenticated learner + authorized spoken-evidence capability + product entitlement + applicable quota.",
    organizationScope: "both",
    description: "Mind speech transcription and bounded pronunciation/fluency analysis for Learn spoken evidence.",
    enabled: true,
  },
  {
    id: "learn.curriculum_audio",
    owner: "LEARN",
    product: "LEARN",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "curriculum_access",
    quota: { metric: "voice_minutes", amount: 60, period: "month", pooled: true },
    aiProvider: "none",
    speechProvider: "google_neural2",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner + authorized Learn curriculum capability + product entitlement + applicable quota.",
    organizationScope: "both",
    description: "Standard curriculum listening audio generated through the Speech Gateway using Google Cloud TTS Neural2.",
    enabled: true,
  },
  {
    id: "coach.cascaded_turn",
    owner: "mind",
    product: "COACH",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "coach_access",
    quota: { metric: "ai_turns", amount: 40, period: "month", pooled: true },
    aiProvider: "openrouter",
    speechProvider: "google_neural2",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Authenticated learner with Coach access and applicable quota.",
    organizationScope: "both",
    description: "Cascaded Coach conversational turn routed through the OpenRouter-primary Mind AI Gateway.",
    enabled: true,
  },
  {
    id: "coach_pronunciation_audio",
    owner: "COACH",
    product: "COACH",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "coach_access",
    quota: { metric: "voice_minutes", amount: 180, period: "month", pooled: true },
    aiProvider: "none",
    speechProvider: "google_chirp3_hd",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner with Coach access and applicable monthly voice quota.",
    organizationScope: "both",
    description: "Coach pronunciation model playback synthesized via Google Cloud TTS (Chirp 3: HD within entitled allowance, Neural2 otherwise).",
    enabled: true,
  },
  {
    id: "coach_cascaded_voice_reply",
    owner: "COACH",
    product: "COACH",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "coach_access",
    quota: { metric: "voice_minutes", amount: 180, period: "month", pooled: true },
    aiProvider: "none",
    speechProvider: "google_chirp3_hd",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner with Coach access and applicable monthly voice quota.",
    organizationScope: "both",
    description: "Coach cascaded spoken reply synthesized via Google Cloud TTS (Chirp 3: HD within entitled allowance, Neural2 otherwise).",
    enabled: true,
  },
  {
    id: "coach.live_streaming",
    owner: "COACH",
    product: "COACH",
    planEntitlementSource: ["ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "live_streaming",
    quota: { metric: "voice_minutes", amount: 60, period: "month", pooled: true },
    aiProvider: "gemini",
    speechProvider: "standard",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner with Coach live-streaming entitlement (Ultra, Guided, or contracted Business) within 60 mins/mo cap.",
    organizationScope: "both",
    description: "Real-time Coach Gemini Live speaking session authorization (hard-capped at 60 mins/month on Ultra & Guided).",
    enabled: true,
  },
  {
    id: "coach.premium_voice",
    owner: "COACH",
    product: "COACH",
    planEntitlementSource: ["plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "premium_voice",
    quota: { metric: "voice_minutes", amount: 180, period: "month", pooled: true },
    aiProvider: "none",
    speechProvider: "google_chirp3_hd",
    fallbackPolicy: "none",
    authorizationRequirement: "Authenticated learner, Coach entitlement, Chirp 3: HD premium voice entitlement and quota.",
    organizationScope: "both",
    description: "Google Cloud TTS Chirp 3: HD premium voice for Coach (180 mins/month on Coach Plus & Ultra, stepping down to Neural2 on Ultra mins 181–360).",
    enabled: true,
  },
  {
    id: "educator.coach_full",
    owner: "COACH",
    product: "COACH",
    planEntitlementSource: ["explicit_entitlement"],
    entitlementCapability: "coach_access",
    quota: { metric: "voice_minutes", amount: 180, period: "month", pooled: false },
    aiProvider: "openrouter",
    speechProvider: "google_neural2",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Verified practicing educator or explicit Core educator Coach benefit (never inferred from consumer tier alone).",
    organizationScope: "individual",
    description: "Full Lurexa Coach speaking and pronunciation practice granted via verified educator benefit resolution.",
    enabled: true,
  },
  {
    id: "educator.teach_grant",
    owner: "TEACH",
    product: "TEACH",
    planEntitlementSource: ["explicit_entitlement"],
    entitlementCapability: "educator_teach_grant",
    quota: { metric: "ai_turns", amount: 1000, period: "month", pooled: false },
    aiProvider: "openrouter",
    speechProvider: "google_neural2",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Verified practicing educator or explicit Core educator Teach grant.",
    organizationScope: "individual",
    description: "Full Lurexa Teach professional development access granted via verified educator benefit resolution.",
    enabled: true,
  },
  {
    id: "teach.classroom_simulator",
    owner: "TEACH",
    product: "TEACH",
    planEntitlementSource: ["basic", "plus", "ultra", "business_contract", "explicit_entitlement"],
    entitlementCapability: "teach_starter_access",
    quota: { metric: "ai_turns", amount: 25, period: "month", pooled: true },
    aiProvider: "openrouter",
    speechProvider: "google_neural2",
    fallbackPolicy: "deterministic",
    authorizationRequirement: "Authenticated educator with Teach Starter, Teach Pro, verified educator Teach grant, or Business Teach entitlement.",
    organizationScope: "both",
    description: "Interactive Lurexa Teach classroom simulator routed through the Mind AI Gateway.",
    enabled: true,
  },
  {
    id: "business.analytics",
    owner: "INSIGHT",
    product: "INSIGHT",
    planEntitlementSource: ["business_contract"],
    entitlementCapability: "analytics",
    quota: { metric: "none" },
    aiProvider: "none",
    speechProvider: "none",
    fallbackPolicy: "none",
    authorizationRequirement: "Authorized organization role with contracted analytics capability and purpose-scoped access.",
    organizationScope: "organization",
    description: "Institutional and workforce analytics from governed aggregate evidence.",
    enabled: true,
  },
  {
    id: "business.sso",
    owner: "core",
    product: "CAMPUS",
    planEntitlementSource: ["business_contract"],
    entitlementCapability: "sso",
    quota: { metric: "none" },
    aiProvider: "none",
    speechProvider: "none",
    fallbackPolicy: "none",
    authorizationRequirement: "Authorized organization administrator with contracted SSO capability.",
    organizationScope: "organization",
    description: "Organization-managed authentication integration.",
    enabled: true,
  },
];
