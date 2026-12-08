/**
 * Canonical customer-facing commercial benefit descriptions.
 *
 * These descriptions explain the purpose and principal value of each
 * individual plan/product choice and verified educator benefit. They are
 * not authorization rules — Core entitlement resolution remains the
 * single source of truth for access.
 */

import type { CommercialPlanKey, ProductEntryPoint } from "./subscription";

export type PlusProductSlug = "learn" | "coach";
export type CommercialSpeechEngine = "google_neural2" | "google_chirp3_hd_and_neural2";

export interface CommercialBenefit {
  id: string;
  label: string;
  description: string;
}

export interface ProductPlusOffer {
  product: PlusProductSlug;
  productEntryPoint: Extract<ProductEntryPoint, "LEARN" | "COACH">;
  planKey: Extract<CommercialPlanKey, "learn_plus" | "coach_plus">;
  name: string;
  priceMonthlyUsd: number;
  priceMonthlyDop: number;
  purpose: string;
  speechEngine: CommercialSpeechEngine;
  /** @deprecated Legacy transitional field kept optional for UI compatibility; omitted in v2.0. */
  includesElevenLabsForSubscribedProduct?: false;
  benefits: CommercialBenefit[];
  audience: string;
  notIncluded: string[];
}

export interface UltraPlanOffer {
  planKey: "ultra";
  name: string;
  priceMonthlyUsd: number;
  priceMonthlyDop: number;
  purpose: string;
  includedProducts: readonly Extract<ProductEntryPoint, "LEARN" | "COACH">[];
  speechEngine: "google_chirp3_hd_and_neural2";
  /** @deprecated Legacy transitional field kept optional for UI compatibility; omitted in v2.0. */
  includesElevenLabsAcrossAllIncludedProducts?: false;
  benefits: CommercialBenefit[];
  notIncluded: string[];
}

export interface StandaloneCommercialOffer {
  planKey: CommercialPlanKey;
  includedProducts: readonly ProductEntryPoint[];
  name: string;
  priceMonthlyUsd: number | null;
  priceMonthlyDop: number;
  purpose: string;
  speechEngine: CommercialSpeechEngine | "none";
  benefits: CommercialBenefit[];
  audience: string;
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

export interface EducatorTeachGrantBenefit {
  capabilityId: "educator.teach_grant";
  product: "TEACH";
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
    planKey: "learn_plus",
    name: "Learn Plus",
    priceMonthlyUsd: 12.99,
    priceMonthlyDop: 430,
    purpose:
      "A structured English-learning experience for learners who want to develop their language skills through Lurexa Learn.",
    speechEngine: "google_neural2",
    benefits: [
      {
        id: "learn-full",
        label: "Full Learn A1–C2 curriculum",
        description:
          "Access the complete structured Lurexa Learn curriculum rather than the limited Basic trial modules.",
      },
      {
        id: "learn-practice",
        label: "1,000 AI tutor turns/month",
        description:
          "Use Learn Plus AI explanations, guided roleplay, and adaptive remediation checks.",
      },
      {
        id: "learn-neural2-voice",
        label: "60 Google Cloud TTS Neural2 voice minutes/month",
        description:
          "Clear CEFR-calibrated curriculum listening and dialogue audio scoped to Lurexa Learn.",
      },
      {
        id: "learn-offline",
        label: "1 full offline module",
        description:
          "Download 1 full offline module where supported.",
      },
    ],
    audience:
      "Learners whose primary goal is systematic English learning across the Lurexa curriculum.",
    notIncluded: [
      "Full Coach entitlement",
      "Career & Industry Tracks (included with Ultra or School Student Upgrade)",
      "Gemini Live real-time streaming audio",
      "Cross-product Learner Model sync across Learn and Coach",
    ],
  },
  {
    product: "coach",
    productEntryPoint: "COACH",
    planKey: "coach_plus",
    name: "Coach Plus",
    priceMonthlyUsd: 14.99,
    priceMonthlyDop: 490,
    purpose:
      "A dedicated speaking and pronunciation practice experience for learners who want focused spoken-English development.",
    speechEngine: "google_chirp3_hd_and_neural2",
    benefits: [
      {
        id: "coach-full",
        label: "Full Coach speaking studio",
        description:
          "Access the complete Lurexa Coach speaking studio with Dominican-to-English phonological feedback.",
      },
      {
        id: "coach-voice",
        label: "180 Google Cloud TTS Chirp 3: HD voice minutes/month",
        description:
          "Natural, expressive Chirp 3: HD voice playback plus 300 AI coaching turns/month.",
      },
      {
        id: "coach-career-packs",
        label: "BPO & Hospitality Coach packs",
        description:
          "Includes targeted BPO/Call Center and Tourism & Hospitality speaking simulation packs.",
      },
      {
        id: "coach-pronunciation",
        label: "Pronunciation-focused practice",
        description:
          "Practice intelligibility, fluency, naturalness, and pronunciation refinement with Coach.",
      },
    ],
    audience:
      "Learners whose primary goal is improving spoken English, workplace intelligibility, and pronunciation.",
    notIncluded: [
      "Full Learn entitlement",
      "Gemini Live real-time streaming audio (Ultra & Guided plans)",
      "Learn Career & Industry Tracks (outside BPO & Hospitality Coach packs)",
      "Cross-product Learner Model sync across Learn and Coach",
    ],
  },
] as const;

export const ULTRA_PLAN_OFFER: UltraPlanOffer = {
  planKey: "ultra",
  name: "Lurexa Ultra",
  priceMonthlyUsd: 24.99,
  priceMonthlyDop: 800,
  purpose:
    "Full cross-product Learn + Coach access with all 6 Career Tracks, Google Cloud TTS Chirp 3: HD + Neural2, Gemini Live real-time voice, and deeper Learner Model adaptation.",
  includedProducts: ["LEARN", "COACH"],
  speechEngine: "google_chirp3_hd_and_neural2",
  benefits: [
    {
      id: "ultra-cross-product",
      label: "Full Learn + Coach + all 6 Career Tracks",
      description:
        "Unlocks Lurexa Learn, Lurexa Coach, and all 6 live Career & Industry Tracks under a single Lurexa identity.",
    },
    {
      id: "ultra-chirp3-and-live",
      label: "360 voice mins/month + up to 60 mins/month Gemini Live",
      description:
        "Includes 180 mins of Google Cloud TTS Chirp 3: HD (stepping down cleanly to Neural2 for mins 181–360) plus up to 60 mins/month of Gemini Live real-time voice.",
    },
    {
      id: "ultra-learner-model-sync",
      label: "Universal Learner Model cross-product sync",
      description:
        "Real-time authorized synchronization of pronunciation, speaking, and curriculum insights between Coach and Learn.",
    },
    {
      id: "ultra-quotas-and-offline",
      label: "2,500 AI turns/month, unlimited offline modules, and capstones",
      description:
        "Expanded AI tutoring capacity, unlimited offline module downloads, and B1/B2 Capstone Project evaluation.",
    },
  ],
  notIncluded: [
    "Automatic inclusion of standalone Lurexa Teach Pro unless granted separately",
    "Institutional administration, SSO, or pooled Business seats (governed separately by Lurexa Business contracts)",
  ],
} as const;

export const TEACH_STARTER_OFFER: StandaloneCommercialOffer = {
  planKey: "teach_starter",
  includedProducts: ["TEACH"],
  name: "Lurexa Teach Starter",
  priceMonthlyUsd: 0,
  priceMonthlyDop: 0,
  purpose:
    "Free professional-development entry point for educators and future teachers exploring Lurexa Teach.",
  speechEngine: "none",
  benefits: [
    {
      id: "teach-starter-access",
      label: "Foundational Teach PD & classroom simulator intro",
      description:
        "Access starter educator courses, professional reflection guides, and 25 AI classroom simulator turns/month.",
    },
    {
      id: "teach-starter-community",
      label: "Unified educator identity",
      description:
        "Use a single Lurexa identity across Lurexa Teach and the Lurexa Learn Teacher Workspace.",
    },
  ],
  audience:
    "Aspiring and practicing educators getting started with structured teaching development.",
  notIncluded: [
    "Full Teach Pro AI quota (1,000 turns/month) and Neural2 audio",
    "Full Learn or Coach consumer subscriptions",
    "Institution-issued course teaching authorizations",
  ],
} as const;

export const TEACH_PRO_OFFER: StandaloneCommercialOffer = {
  planKey: "teach_pro",
  includedProducts: ["TEACH"],
  name: "Lurexa Teach Pro",
  priceMonthlyUsd: 14.99,
  priceMonthlyDop: 550,
  purpose:
    "Full professional-development workspace for educators pursuing CEFR growth, classroom simulation mastery, and verified credentials.",
  speechEngine: "google_neural2",
  benefits: [
    {
      id: "teach-pro-full",
      label: "Full Lurexa Teach PD & certification tracks",
      description:
        "Unlock all educator methodology, lesson-planning, assessment, and classroom-management tracks.",
    },
    {
      id: "teach-pro-quotas",
      label: "1,000 AI turns/month & 60 Neural2 voice minutes/month",
      description:
        "Expanded AI classroom simulator practice, lesson feedback, and Google Cloud TTS Neural2 pronunciation models.",
    },
  ],
  audience:
    "Educators and teacher candidates investing in formal pedagogical growth and credentials.",
  notIncluded: [
    "Consumer Learn or Coach subscriptions (verified practicing educators receive Coach full practice via Core educator.coach_full)",
    "Automatic institution-issued teaching authorizations",
  ],
} as const;

export const SCHOOL_STUDENT_UPGRADE_OFFER: StandaloneCommercialOffer = {
  planKey: "school_student_upgrade",
  includedProducts: ["LEARN", "COACH"],
  name: "School Student Upgrade",
  priceMonthlyUsd: null,
  priceMonthlyDop: 300,
  purpose:
    "Affordable RD$300/month upgrade for Dominican school students unlocking Learn + Coach, all 6 Career Tracks, and offline study.",
  speechEngine: "google_neural2",
  benefits: [
    {
      id: "school-upgrade-full-learn-coach",
      label: "Learn + Coach + all 6 Career Tracks",
      description:
        "Full curriculum, Coach cascaded speaking practice, and all 6 Career & Industry Tracks.",
    },
    {
      id: "school-upgrade-quotas",
      label: "1,000 AI turns/month & 150 Neural2 voice minutes/month",
      description:
        "Cascaded Google Cloud TTS Neural2 audio with cross-product Learner Model sync and unlimited offline caching.",
    },
  ],
  audience:
    "Students enrolled through Dominican schools or approved student bank-transfer cohorts.",
  notIncluded: [
    "Gemini Live real-time streaming voice (0 live minutes/month)",
    "Google Cloud TTS Chirp 3: HD voice tier",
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

export const EDUCATOR_TEACH_GRANT_BENEFIT: EducatorTeachGrantBenefit = {
  capabilityId: "educator.teach_grant",
  product: "TEACH",
  name: "Verified Educator Teach Pro Grant",
  summary:
    "Verified institutional or partner educators receive governed Lurexa Teach Pro access under their unified Lurexa identity via Core educator grant resolution.",
  eligibility:
    "Resolved exclusively by Lurexa Core from verified educator standing or explicit Core educator_benefit entitlement grants.",
  benefits: [
    {
      id: "educator-teach-full",
      label: "Full Lurexa Teach professional development",
      description:
        "Unlocks Teach Pro courses, classroom simulator practice, and verified educator evidence portfolios.",
    },
    {
      id: "educator-teach-identity",
      label: "Single Lurexa educator identity",
      description:
        "Connects professional growth in Lurexa Teach cleanly without mixing student data from the Learn Teacher Workspace.",
    },
  ],
  boundaries: [
    "Granted only through Core educator-benefit verification or explicit Core admin grant.",
    "Never grants automatic course teaching authorization inside an institution.",
  ],
} as const;
