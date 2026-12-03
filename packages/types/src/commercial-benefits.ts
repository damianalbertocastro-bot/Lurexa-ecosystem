/**
 * Canonical customer-facing commercial benefit descriptions.
 *
 * These descriptions explain the purpose and principal value of each
 * individual plan/product choice and verified educator benefit. They are
 * not authorization rules — Core entitlement resolution remains the
 * single source of truth for access.
 */

import type { ProductEntryPoint } from "./subscription";

export type PlusProductSlug = "learn" | "coach" | "teach";

export interface CommercialBenefit {
  id: string;
  label: string;
  description: string;
}

export interface ProductPlusOffer {
  product: PlusProductSlug;
  productEntryPoint: Extract<ProductEntryPoint, "LEARN" | "COACH" | "TEACH">;
  name: string;
  priceMonthlyUsd: number;
  purpose: string;
  includesElevenLabsForSubscribedProduct: boolean;
  benefits: CommercialBenefit[];
  audience: string;
  notIncluded: string[];
}

export interface UltraPlanOffer {
  name: string;
  priceMonthlyUsd: number;
  purpose: string;
  includedProducts: readonly Extract<ProductEntryPoint, "LEARN" | "COACH">[];
  includesElevenLabsAcrossAllIncludedProducts: boolean;
  benefits: CommercialBenefit[];
  notIncluded: string[];
}

export interface EducatorCoachFullBenefit {
  capabilityId: "educator.coach_full";
  product: "COACH";
  name: string;
  summary: string;
  eligibility: string;
  benefits: CommercialBenefit[];
  boundaries: string[];
}

export const PLUS_PRODUCT_OFFERS: readonly ProductPlusOffer[] = [
  {
    product: "learn",
    productEntryPoint: "LEARN",
    name: "Learn Plus",
    priceMonthlyUsd: 9.99,
    purpose:
      "A structured English-learning experience for learners who want to develop their language skills through Lurexa Learn.",
    includesElevenLabsForSubscribedProduct: true,
    benefits: [
      {
        id: "learn-full",
        label: "Full Learn experience",
        description:
          "Access the full Lurexa Learn product rather than the limited Basic experience.",
      },
      {
        id: "learn-practice",
        label: "Expanded learning practice",
        description:
          "Use the Plus-level Learn practice, AI tutor turns, and assessment capabilities available to your account.",
      },
      {
        id: "learn-premium-voice",
        label: "Premium ElevenLabs voice for Learn",
        description:
          "Includes ElevenLabs premium voice scoped specifically to Lurexa Learn (the subscribed Plus product).",
      },
      {
        id: "learn-offline",
        label: "Offline learning",
        description:
          "Download 1 full offline module where supported.",
      },
    ],
    audience:
      "Learners whose primary goal is systematic English learning across the Lurexa curriculum.",
    notIncluded: [
      "Full Coach entitlement",
      "Full Teach entitlement",
      "Premium ElevenLabs voice for non-subscribed products (such as Coach)",
      "Cross-product Learner Model sync across Learn and Coach",
    ],
  },
  {
    product: "coach",
    productEntryPoint: "COACH",
    name: "Coach Plus",
    priceMonthlyUsd: 9.99,
    purpose:
      "A speaking and pronunciation practice experience for learners who want focused spoken-English development.",
    includesElevenLabsForSubscribedProduct: true,
    benefits: [
      {
        id: "coach-full",
        label: "Full Coach experience",
        description:
          "Access the full Lurexa Coach product rather than the limited Basic experience.",
      },
      {
        id: "coach-voice",
        label: "Expanded voice practice",
        description:
          "Use the Plus-level Coach voice-practice allowance (120 voice minutes/month) and speaking capabilities.",
      },
      {
        id: "coach-premium-voice",
        label: "Premium ElevenLabs voice for Coach",
        description:
          "Includes ElevenLabs premium voice scoped specifically to Lurexa Coach (the subscribed Plus product).",
      },
      {
        id: "coach-pronunciation",
        label: "Pronunciation-focused practice",
        description:
          "Practice intelligibility, fluency, naturalness, and pronunciation refinement with Coach.",
      },
    ],
    audience:
      "Learners whose primary goal is improving spoken English and pronunciation.",
    notIncluded: [
      "Full Learn entitlement",
      "Full Teach entitlement",
      "Premium ElevenLabs voice for non-subscribed products (such as Learn)",
      "Cross-product Learner Model sync across Learn and Coach",
    ],
  },
  {
    product: "teach",
    productEntryPoint: "TEACH",
    name: "Teach Plus",
    priceMonthlyUsd: 9.99,
    purpose:
      "A professional-development experience for educators and future educators who want to strengthen their teaching practice.",
    includesElevenLabsForSubscribedProduct: false,
    benefits: [
      {
        id: "teach-full",
        label: "Full Teach experience",
        description:
          "Access the full Lurexa Teach professional-learning product rather than the limited Basic experience.",
      },
      {
        id: "teach-development",
        label: "Professional growth",
        description:
          "Develop academic knowledge, methodology, planning, assessment, practice, and professional capabilities through Teach.",
      },
      {
        id: "teach-ai-support",
        label: "Teacher-focused AI support",
        description:
          "Use Teach-specific AI support within the capabilities and limits assigned to the account.",
      },
    ],
    audience:
      "Educators and future educators whose primary goal is professional growth as teachers.",
    notIncluded: [
      "Full Learn entitlement",
      "Full Coach subscription entitlement (verified practicing educators receive Coach full practice separately via Core educator.coach_full benefit resolution)",
      "Teaching authorization or educator qualification by subscription alone",
    ],
  },
] as const;

export const ULTRA_PLAN_OFFER: UltraPlanOffer = {
  name: "Lurexa Ultra",
  priceMonthlyUsd: 19.99,
  purpose:
    "Full cross-product Learn + Coach access with ElevenLabs premium voice across all covered products and deeper Learner Model adaptation.",
  includedProducts: ["LEARN", "COACH"],
  includesElevenLabsAcrossAllIncludedProducts: true,
  benefits: [
    {
      id: "ultra-cross-product",
      label: "Full Learn + Coach access",
      description:
        "Unlocks both Lurexa Learn and Lurexa Coach under a single Lurexa identity.",
    },
    {
      id: "ultra-elevenlabs-all",
      label: "Premium ElevenLabs voice across all covered products",
      description:
        "Includes ElevenLabs premium voice across both Learn and Coach along with low-latency streaming audio.",
    },
    {
      id: "ultra-learner-model-sync",
      label: "Universal Learner Model cross-product sync",
      description:
        "Real-time authorized synchronization of pronunciation, speaking, and curriculum insights between Coach and Learn.",
    },
    {
      id: "ultra-quotas-and-offline",
      label: "Expanded quotas, offline modules, and capstones",
      description:
        "Includes 1,000 AI turns/month, 300+ voice minutes/month, unlimited offline modules, and B1/B2 Capstone Project evaluation.",
    },
  ],
  notIncluded: [
    "Automatic inclusion of future standalone products unless explicitly added by Core entitlement policy",
    "Institutional administration, SSO, or pooled Business seats (governed separately by Lurexa Business contracts)",
  ],
} as const;

export const EDUCATOR_COACH_FULL_BENEFIT: EducatorCoachFullBenefit = {
  capabilityId: "educator.coach_full",
  product: "COACH",
  name: "Verified Educator Full Coach Benefit",
  summary:
    "Verified practicing educators receive full Lurexa Coach speaking and pronunciation practice under their existing Lurexa identity without requiring a separate Coach subscription.",
  eligibility:
    "Resolved exclusively by Lurexa Core from verified educator status, active Teach educator standing, or explicit Core educator entitlement grants.",
  benefits: [
    {
      id: "educator-coach-speaking",
      label: "Full Coach speaking & pronunciation practice",
      description:
        "Supports ongoing educator spoken-English fluency, intelligibility, and pronunciation refinement.",
    },
    {
      id: "educator-single-identity",
      label: "Unified Lurexa identity",
      description:
        "No duplicate account required between Lurexa Teach, the Lurexa Learn Teacher Workspace, and Lurexa Coach.",
    },
  ],
  boundaries: [
    "Granted by Core educator-benefit verification, never inferred solely from a consumer Teach subscription.",
    "Does not grant student-context access inside Lurexa Teach or bypass institution-issued course teaching authorizations.",
  ],
} as const;
