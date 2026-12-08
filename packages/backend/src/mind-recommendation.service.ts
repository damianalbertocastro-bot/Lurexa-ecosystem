/**
 * Lurexa Mind Recommendation & Ecosystem Synergy Service
 * 
 * Computes cross-product pedagogical recommendations and evaluates subscription tier
 * upgrade opportunities (BASIC -> PLUS -> ULTRA) based on single Learner Model context.
 */

import {
  SubscriptionTier,
  PlanRecommendation,
  DEFAULT_TIER_QUOTAS,
  CefrLevel,
  DominicanTransferCategory,
  type TeacherInterventionBrief,
} from "@lurexa/types";
import { SPECIALIZED_INDUSTRY_TRACKS } from "./curriculum/specialized-tracks";

export interface LearnerMindStateContext {
  userId: string;
  cefrLevel: CefrLevel;
  activeTier: SubscriptionTier;
  completedLessonCount: number;
  coachMinutesUsedThisMonth: number;
  identifiedDominicanTransfers: DominicanTransferCategory[];
  enrolledProductCount: number;
  /** Active human teacher overrides that supersede automated Mind heuristics. */
  activeTeacherOverrides?: TeacherInterventionBrief[];
}

export interface CrossProductPrescription {
  targetProduct: "learn" | "coach" | "teach" | "studio" | "insight";
  actionType: "lesson_drill" | "speaking_simulation" | "educator_pd" | "diagnostic_review";
  title: string;
  reasoning: string;
  suggestedKnowledgeObjectId?: string;
  authority?: "human_teacher" | "mind_ai";
  interventionId?: string;
}

function selectActiveHumanOverrides(
  overrides?: readonly TeacherInterventionBrief[],
): TeacherInterventionBrief[] {
  if (!Array.isArray(overrides) || overrides.length === 0) return [];
  return overrides
    .filter((item) => {
      if (item.authority !== "human_teacher") return false;
      if (item.overrideStatus !== "active") return false;
      const elapsed = typeof item.sessionsElapsed === "number" ? item.sessionsElapsed : 0;
      const limit = typeof item.expiresAfterSessions === "number" ? item.expiresAfterSessions : 3;
      return elapsed < limit;
    })
    .sort((first, second) => {
      const firstTs = first.response?.respondedAt ?? first.createdAt ?? "";
      const secondTs = second.response?.respondedAt ?? second.createdAt ?? "";
      return secondTs.localeCompare(firstTs);
    });
}

export class MindRecommendationService {
  /**
   * Evaluates subscription plan quotas and generates synergy upgrade recommendations.
   */
  public static evaluatePlanSynergy(context: LearnerMindStateContext): PlanRecommendation | null {
    const currentQuotas = DEFAULT_TIER_QUOTAS[context.activeTier];
    const remainingVoice = Math.max(0, currentQuotas.monthlyVoiceMinutes - context.coachMinutesUsedThisMonth);
    const remainingTurns = Math.max(0, currentQuotas.monthlyAiTurns - context.completedLessonCount * 5);

    // If BASIC tier learner is hitting monthly Coach speaking quota
    if (context.activeTier === "BASIC" && context.coachMinutesUsedThisMonth >= currentQuotas.monthlyVoiceMinutes * 0.8) {
      return {
        recommendedTier: "PLUS",
        reason: "You're making rapid speaking progress! Upgrade to Lurexa Plus for 120 voice minutes/mo and live Dominican phonemic feedback.",
        entryPoint: "COACH",
        synergyBenefits: [
          "120 voice practice minutes/mo",
          "Acoustic waveform visualizer",
          "Targeted coda-weakening remediation drills",
        ],
        trialQuotaRemaining: {
          voiceMinutes: remainingVoice,
          aiTurns: remainingTurns,
        },
      };
    }

    // If Learner is active across multiple products and on PLUS or BASIC
    if (context.activeTier !== "ULTRA" && context.enrolledProductCount >= 2) {
      return {
        recommendedTier: "ULTRA",
        reason: "Experience seamless cross-product adaptation across Learn and Coach with deeper cross-product adaptation, premium AI/speech, and offline mode.",
        entryPoint: "LEARN",
        synergyBenefits: [
          "Universal Learner Model: real-time Coach ↔ Learn error sync",
          "360 voice minutes/mo including up to 60 mins of live audio",
          "Unlimited offline module downloads & background sync",
          "B1/B2 Capstone Project evaluation",
        ],
        trialQuotaRemaining: {
          voiceMinutes: remainingVoice,
          aiTurns: remainingTurns,
        },
      };
    }

    // If high transfer needs are detected in BASIC
    if (context.activeTier === "BASIC" && context.identifiedDominicanTransfers.length >= 2) {
      return {
        recommendedTier: "PLUS",
        reason: "Mind has identified specific coda-weakening patterns. Lurexa Plus provides personalized corrective drills and acoustic wave analysis.",
        entryPoint: "COACH",
        synergyBenefits: [
          "Targeted Dominican phonological drills",
          "Live phonetic alignment analysis",
          "Personalized pronunciation coach sessions",
        ],
        trialQuotaRemaining: {
          voiceMinutes: remainingVoice,
          aiTurns: remainingTurns,
        },
      };
    }

    return null;
  }

  /**
   * Synthesizes cross-product learning prescriptions from Learner Model evidence.
   * Active Human Teacher Overrides strictly take precedence over automated AI heuristics.
   */
  public static generatePrescriptions(context: LearnerMindStateContext): CrossProductPrescription[] {
    const prescriptions: CrossProductPrescription[] = [];

    // 0. Highest precedence: Authoritative Human Teacher Overrides
    const activeOverrides = selectActiveHumanOverrides(context.activeTeacherOverrides);
    for (const override of activeOverrides) {
      const note = (override.teacherInterventionNote || override.response?.teacherNote || "").trim();
      const action = (override.response?.recommendedAction || note || "Teacher-pinned practice").trim();
      const isSpokenOrPhonetics =
        override.response?.priority === "pronunciation"
        || override.response?.priority === "fluency"
        || Boolean(override.targetPhonemesOrPatterns?.length);

      prescriptions.push({
        targetProduct: isSpokenOrPhonetics ? "coach" : "learn",
        actionType: isSpokenOrPhonetics ? "speaking_simulation" : "lesson_drill",
        title: `Teacher Priority: ${action}`,
        reasoning: note
          ? `Pinned by your teacher (overrides automated AI heuristics): ${note}`
          : "Pinned by your teacher to take precedence over automated Mind heuristics.",
        ...(override.pinnedUnitOrModuleId ? { suggestedKnowledgeObjectId: override.pinnedUnitOrModuleId } : {}),
        authority: "human_teacher",
        interventionId: override.id,
      });
    }

    // Prescription 1: Coach speaking drill if Dominican transfer identified
    if (context.identifiedDominicanTransfers.includes("coda_weakening")) {
      prescriptions.push({
        targetProduct: "coach",
        actionType: "speaking_simulation",
        title: "Workplace Dialogue: Final Consonant Articulation",
        reasoning: "Mind detected frequent deletion of final /s/ and /t/ in conversational speaking. Complete a 5-minute targeted voice drill.",
        suggestedKnowledgeObjectId: "KO-PHON-CODA-001",
        authority: "mind_ai",
      });
    }

    if (context.identifiedDominicanTransfers.includes("s_cluster_epenthesis")) {
      prescriptions.push({
        targetProduct: "coach",
        actionType: "speaking_simulation",
        title: "Vowel Onset Control: Initial /s/-clusters",
        reasoning: "Acoustic logs indicate prothesis /e/ before /st-/ and /sp-/ words. Practice continuous voicing transitions.",
        suggestedKnowledgeObjectId: "KO-PHON-EPEN-002",
        authority: "mind_ai",
      });
    }

    // Prescription 2: Learn progression next step
    prescriptions.push({
      targetProduct: "learn",
      actionType: "lesson_drill",
      title: `Next CEFR Milestone: ${context.cefrLevel} Integrative Capstone`,
      reasoning: "Advance your core competency tree with structured vocabulary and grammar exercises.",
      suggestedKnowledgeObjectId: `KO-CURR-${context.cefrLevel}-001`,
      authority: "mind_ai",
    });

    return prescriptions;
  }

  /**
   * Synthesizes cross-product spaced retrieval review cards from Coach observations into Learn.
   * Available across ALL subscription tiers (AGENTS.md: tiers may pace volume/minutes, never
   * deliberately weaken pedagogy or break Learner Model continuity).
   */
  public static generateCrossProductReviewCards(
    context: LearnerMindStateContext & {
      observedUtterances?: Array<{ prompt?: string; targetPhrase: string; phoneticTarget?: string; reason?: string }>;
      weakCompetencies?: string[];
    }
  ): {
    cardId: string;
    sourceProduct: "coach";
    targetProduct: "learn";
    prompt: string;
    answer: string;
    phoneticTarget?: string;
    explanation: string;
  }[] {
    const reviewCards: {
      cardId: string;
      sourceProduct: "coach";
      targetProduct: "learn";
      prompt: string;
      answer: string;
      phoneticTarget?: string;
      explanation: string;
    }[] = [];

    // 0. Highest precedence: Pinned Human Teacher Overrides
    const activeOverrides = selectActiveHumanOverrides(context.activeTeacherOverrides);
    for (const override of activeOverrides) {
      const note = (override.teacherInterventionNote || override.response?.teacherNote || "").trim();
      const action = (override.response?.recommendedAction || note).trim();
      if (!action) continue;
      reviewCards.push({
        cardId: `rc_teacher_override_${context.userId}_${override.id}`,
        sourceProduct: "coach",
        targetProduct: "learn",
        prompt: `(${context.cefrLevel} · Teacher Priority) ${action}`,
        answer: note || action,
        phoneticTarget: override.targetPhonemesOrPatterns?.length
          ? `Teacher focus patterns: ${override.targetPhonemesOrPatterns.join(", ")}`
          : undefined,
        explanation: "Pinned directly by your human teacher (takes precedence over automated Mind review cards).",
      });
    }

    // 1. Priority: Dynamic cards directly grounded in actual observed Coach utterances
    if (Array.isArray(context.observedUtterances)) {
      for (let i = 0; i < context.observedUtterances.length; i += 1) {
        const obs = context.observedUtterances[i];
        if (!obs?.targetPhrase?.trim()) continue;
        const cleanPhrase = obs.targetPhrase.trim();
        reviewCards.push({
          cardId: `rc_coach_obs_${context.userId}_${i + 1}`,
          sourceProduct: "coach",
          targetProduct: "learn",
          prompt: obs.prompt?.trim() || `Practice saying naturally: "${cleanPhrase}"`,
          answer: cleanPhrase,
          phoneticTarget: obs.phoneticTarget?.trim() || "Keep steady word stress and clear final consonants.",
          explanation: obs.reason?.trim() || "Generated directly from your recent Lurexa Coach speaking evidence.",
        });
      }
    }

    // 2. Targeted phonological transfer drills matched to observed Dominican Spanish (es-DO) / L1 patterns
    const transferDrills: Record<
      DominicanTransferCategory,
      { prompt: string; answer: string; phoneticTarget: string; explanation: string }
    > = {
      s_cluster_epenthesis: {
        prompt: `(${context.cefrLevel}) Start directly on /s/: "Speak clearly about your schedule."`,
        answer: "Speak clearly about your schedule. [spiːk ˈklɪrli əˈbaʊt jʊr ˈskɛdʒuːl]",
        phoneticTarget: "Begin /sp-/ and /sk-/ smoothly with airflow — avoid adding an initial 'e-' vowel.",
        explanation: "Synchronized from Coach evidence where initial /s/-cluster epenthesis was observed.",
      },
      coda_weakening: {
        prompt: `(${context.cefrLevel}) Hold final consonants clearly: "These projects last five minutes."`,
        answer: "These projects last five minutes. [ðiːz ˈprɑːdʒɛkts læst faɪv ˈmɪnɪts]",
        phoneticTarget: "Articulate syllable-final /s/, /t/, and /z/ clearly to preserve tense and plurals.",
        explanation: "Synchronized from Coach evidence where syllable-final consonant weakening was observed.",
      },
      interdental_stopping: {
        prompt: `(${context.cefrLevel}) Contrast /θ/ and /ð/: "I think this path works well."`,
        answer: "I think this path works well. [aɪ θɪŋk ðɪs pæθ wɜːrks wɛl]",
        phoneticTarget: "Keep light airflow across the tongue tip for 'th' (maximizing intelligibility while keeping your natural voice).",
        explanation: "Synchronized from Coach evidence targeting interdental fricative clarity.",
      },
      liquid_neutralization: {
        prompt: `(${context.cefrLevel}) Contrast /l/ and /r/: "Please review the clear report."`,
        answer: "Please review the clear report. [pliːz rɪˈvjuː ðə klɪr rɪˈpɔːrt]",
        phoneticTarget: "Keep tongue-tip contact for /l/ and bunched/retroflex release for /r/.",
        explanation: "Synchronized from Coach evidence targeting /l/ vs /r/ intelligibility.",
      },
      vowel_duration_gap: {
        prompt: `(${context.cefrLevel}) Contrast tense /iː/ vs lax /ɪ/: "Leave the live stream open."`,
        answer: "Leave the live stream open. [liːv ðə lɪv striːm ˈoʊpən]",
        phoneticTarget: "Distinguish tense /iː/ ('leave') from shorter lax /ɪ/ ('live').",
        explanation: "Synchronized from Coach evidence targeting vowel length and quality clarity.",
      },
      third_person_inflection: {
        prompt: `(${context.cefrLevel}) Release final 3rd-person -s: "She works and speaks with clients daily."`,
        answer: "She works and speaks with clients daily. [ʃi wɜːrks ænd spiːks wɪð ˈklaɪənts ˈdeɪli]",
        phoneticTarget: "Articulate 3rd-person singular -s cleanly so tense and agreement stay clear.",
        explanation: "Synchronized from Coach evidence targeting 3rd-person inflection clarity.",
      },
    };

    for (const pattern of context.identifiedDominicanTransfers) {
      const drill = transferDrills[pattern];
      if (!drill) continue;
      reviewCards.push({
        cardId: `rc_coach_sync_${context.userId}_${pattern}`,
        sourceProduct: "coach",
        targetProduct: "learn",
        ...drill,
      });
    }

    // 3. Competency-backed review cards when specific weak competencies exist
    if (Array.isArray(context.weakCompetencies)) {
      for (const comp of context.weakCompetencies.slice(0, 2)) {
        const label = comp.replace(/[_-]+/g, " ").trim();
        if (!label) continue;
        reviewCards.push({
          cardId: `rc_coach_comp_${context.userId}_${comp.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
          sourceProduct: "coach",
          targetProduct: "learn",
          prompt: `Use a short ${context.cefrLevel} sentence demonstrating: ${label}`,
          answer: `Target focus: ${label}`,
          explanation: "Bridged from your single Learner Model competency targets across Coach and Learn.",
        });
      }
    }

    // Pacing limit by tier (volume only — EVERY tier receives pedagogical continuity)
    const maxCards = context.activeTier === "BASIC" ? 3 : context.activeTier === "PLUS" ? 6 : 12;
    return reviewCards.slice(0, maxCards);
  }

  /**
   * Synthesizes a comprehensive ecosystem plan for a learner following placement assessment.
   * Maps calibrated CEFR level to Learn pathways, Coach targeted speaking practice,
   * unlocked specialized career tracks, and recommended subscription synergy.
   */
  public static generatePlacementEcosystemPlan(input: {
    cefrLevel: CefrLevel;
    overallScorePercent: number;
    identifiedDominicanTransfers: DominicanTransferCategory[];
    priorityReinforcements: string[];
    goal?: string;
    activeTeacherOverrides?: TeacherInterventionBrief[];
  }): {
    cefrLevel: CefrLevel;
    primaryCourse: {
      id: string;
      title: string;
      description: string;
      firstLessonId: string;
      firstLessonTitle: string;
    };
    coachDrills: {
      title: string;
      focus: string;
      actionHref: string;
      reason: string;
    }[];
    recommendedCareerTracks: {
      title: string;
      industry: string;
      minimumLevel: string;
      slug: string;
      status: "unlocked" | "target";
    }[];
    recommendedTier: "BASIC" | "PLUS" | "ULTRA";
    tierSynergyReason: string;
    synergyBenefits: string[];
  } {
    const { cefrLevel, identifiedDominicanTransfers } = input;

    // 1. Primary Course mapping
    const courseMap: Record<CefrLevel, { id: string; title: string; description: string; firstLessonId: string; firstLessonTitle: string }> = {
      PRE_A1: {
        id: "english-a1-foundations",
        title: "English A1 Foundations (Beginner Primer)",
        description: "Build foundational phonetics, basic alphabet recognition, greetings, and numbers.",
        firstLessonId: "a1-introduce-yourself",
        firstLessonTitle: "Lesson 1: Meet & Greet in English",
      },
      A1: {
        id: "english-a1-foundations",
        title: "English A1 Foundations",
        description: "Build core vocabulary, essential greetings, and clean phonemic onset habits.",
        firstLessonId: "a1-introduce-yourself",
        firstLessonTitle: "Lesson 1: Meet & Greet in English",
      },
      A2: {
        id: "english-a2-everyday-conversations",
        title: "English A2 Everyday Conversations",
        description: "Expand past tense storytelling, practical retail & transit navigation, and social fluency.",
        firstLessonId: "a2-m1-lesson-1",
        firstLessonTitle: "Module 1: Making Plans & Everyday Narrative",
      },
      B1: {
        id: "english-b1-independent-speaker",
        title: "English B1 Independent Speaker",
        description: "Professional workplace communication, customer support, and hypothetical conditional structures.",
        firstLessonId: "b1-m1-lesson-1",
        firstLessonTitle: "Module 1: Workplace Negotiation & Email Precision",
      },
      B2: {
        id: "english-b2-fluency-communication",
        title: "English B2 Fluency & Professional Communication",
        description: "Nuanced business idiom, technical argumentation, passive reporting, and connected rhythm.",
        firstLessonId: "b2-m1-lesson-1",
        firstLessonTitle: "Module 1: Executive Presentations & Strategic Alignment",
      },
      C1: {
        id: "english-c1-advanced-fluency",
        title: "English C1 Advanced & Academic Fluency",
        description: "Rhetorical inversion, mandative subjunctives, abstract socio-technical discourse, and diplomatic register.",
        firstLessonId: "c1-m1-lesson-1",
        firstLessonTitle: "Module 1: Advanced Rhetoric & Academic Discourse",
      },
      C2: {
        id: "english-c2-mastery",
        title: "English C2 Native-Like Mastery",
        description: "Sovereign phonological agility, complex ellipsis, jurisprudential interpretation, and multilateral negotiation.",
        firstLessonId: "c2-m1-lesson-1",
        firstLessonTitle: "Module 1: Sovereign Stylistic Agility",
      },
    };

    // 2. Targeted Coach drills (Human Teacher Overrides take highest precedence)
    const coachDrills: { title: string; focus: string; actionHref: string; reason: string }[] = [];
    const activeOverrides = selectActiveHumanOverrides(input.activeTeacherOverrides);
    for (const override of activeOverrides) {
      const note = (override.teacherInterventionNote || override.response?.teacherNote || "").trim();
      const action = (override.response?.recommendedAction || note).trim();
      if (!action) continue;
      const focusPattern = override.targetPhonemesOrPatterns?.[0];
      coachDrills.push({
        title: `Teacher Priority: ${action}`,
        focus: focusPattern ? `Human Teacher Override · ${focusPattern}` : "Human Teacher Override",
        actionHref: focusPattern ? `/coach?focus=${encodeURIComponent(focusPattern)}` : "/coach",
        reason: note || "Pinned by your teacher to supersede automated AI heuristics.",
      });
    }

    if (identifiedDominicanTransfers.includes("s_cluster_epenthesis")) {
      coachDrills.push({
        title: "Initial /s/-Cluster Direct Onset",
        focus: "Phonetics & Intelligibility",
        actionHref: "/coach?focus=s_cluster",
        reason: "Practice clean voiceless onset (/st-/, /sp-/) without prosthetic vowel additions.",
      });
    }
    if (identifiedDominicanTransfers.includes("coda_weakening")) {
      coachDrills.push({
        title: "Terminal Consonant & Coda Precision",
        focus: "Professional Pronunciation",
        actionHref: "/coach?focus=coda_weakening",
        reason: "Train crisp release on syllable-final /t/, /s/, /d/ for call center & professional clarity.",
      });
    }
    if (identifiedDominicanTransfers.includes("interdental_stopping")) {
      coachDrills.push({
        title: "Interdental Fricative Articulation (/θ/ & /ð/)",
        focus: "Acoustic Alignment",
        actionHref: "/coach?focus=dental_fricative",
        reason: "Develop natural tongue placement for 'think', 'this', and 'three' avoiding dental stop substitution.",
      });
    }
    if (coachDrills.length === 0) {
      coachDrills.push({
        title: "Conversational Fluency & Rhythm Workout",
        focus: "Stress-Timed Prosody",
        actionHref: "/coach",
        reason: "Practice stress-timed connected speech and natural conversational turns.",
      });
    }

    // 3. Specialized Career & Industry Tracks (derived directly from canonical catalog)
    const cefrRank: Record<CefrLevel, number> = { PRE_A1: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
    const currentRank = cefrRank[cefrLevel] ?? 1;

    const recommendedCareerTracks: {
      title: string;
      industry: string;
      minimumLevel: string;
      slug: string;
      status: "unlocked" | "target";
    }[] = SPECIALIZED_INDUSTRY_TRACKS.map((track) => {
      const minRank = cefrRank[track.minimumCefrLevel] ?? 2;
      return {
        title: track.title,
        industry: track.targetIndustry,
        minimumLevel: track.minimumCefrLevel,
        slug: track.slug,
        status: currentRank >= minRank ? "unlocked" : "target",
      };
    });

    // 4. Recommended Tier & Synergy
    let recommendedTier: "BASIC" | "PLUS" | "ULTRA" = "PLUS";
    let tierSynergyReason = "Lurexa Plus unlocks 120 speaking minutes in Coach with real-time Dominican phonemic feedback.";
    let synergyBenefits: string[] = [
      "120 minutes/month of Coach AI spoken practice",
      "Real-time acoustic waveform & phonetic alignment visualizer",
      "Access to 1 active Career & Industry Track (switchable anytime)",
      "Automatic error synchronization into Learn review cards",
    ];

    if (currentRank >= 3) {
      recommendedTier = "ULTRA";
      tierSynergyReason = "Ultra tier gives you unlimited Coach voice time, offline module sync, and specialized career capstone reviews.";
      synergyBenefits = [
        "Unlimited voice practice in Coach with low-latency streaming",
        "Universal Learner Model: real-time Learn ↔ Coach error sync",
        "Career Track Capstones & Portfolio Certificate generation",
        "Unlimited offline module downloads for web and mobile",
      ];
    }

    return {
      cefrLevel,
      primaryCourse: courseMap[cefrLevel] || courseMap.A1,
      coachDrills,
      recommendedCareerTracks,
      recommendedTier,
      tierSynergyReason,
      synergyBenefits,
    };
  }
}
