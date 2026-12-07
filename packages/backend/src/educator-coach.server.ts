import type { CoachSession, CoachSessionStartResult } from "@lurexa/types";
import type { AuthenticatedActor } from "./course-platform.server";
import { getEducatorBenefitEntitlements } from "./educator-access.server";
import { getServerFirestore } from "./firebase-admin.server";
import { devCoachSessionStore } from "./coach-session-state.server";
import { resolveCefrSpeakingRate } from "./curriculum/curriculum-utils";

/**
 * Starts an isolated Educator Professional Coach session (Teach <-> Coach loop).
 * Never injects ordinary student Learn recommendations or writes student evidence.
 */
export async function startEducatorCoachSession(
  actor: AuthenticatedActor,
  options?: {
    l1Profile?: "es-DO" | "es-PR" | "es-MX" | "es-CO";
    accentLocale?: string;
    focusTopic?: string;
  },
): Promise<CoachSessionStartResult> {
  const benefits = await getEducatorBenefitEntitlements(actor.uid, { email: actor.email });
  if (!benefits.coachFull) {
    throw new Error("Full Coach educator benefit is required for professional Coach mode.");
  }

  let educatorCefr: "B1" | "B2" | "C1" | "C2" = "B2";
  try {
    const profileSnap = await getServerFirestore().collection("educatorProfiles").doc(actor.uid).get();
    if (profileSnap.exists) {
      const data = profileSnap.data() as { verifiedCefrLevel?: string; cefrLevel?: string };
      const raw = (data.verifiedCefrLevel || data.cefrLevel || "B2").toUpperCase();
      if (raw === "B1" || raw === "B2" || raw === "C1" || raw === "C2") {
        educatorCefr = raw;
      }
    }
  } catch {
    // Fallback to B2 in offline dev
  }

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const sessionId = `coach_edu_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const focusTopic = options?.focusTopic?.trim() || "Classroom Instruction Clarity, ICQs/CCQs & Supportive Recasting";
  const accentLocale = options?.accentLocale || "en-US";

  const session: CoachSession = {
    id: sessionId,
    learnerId: actor.uid,
    mode: "educator_professional",
    status: "active",
    focus: {
      cefr: educatorCefr,
      packTitle: "Educator Professional Speaking Studio",
      scenarioRole: "Peer Instructional Coach",
      learnerGoal: "Practice concise classroom instructions, supportive spoken recasts, and clear instructional modeling.",
      l1Profile: options?.l1Profile ?? "es-DO",
      accentLocale,
      accentLabel: accentLocale === "en-GB" ? "British English (en-GB)" : accentLocale === "en-AU" ? "Australian English (en-AU)" : accentLocale === "en-IN" ? "Indian English (en-IN)" : "US English (en-US)",
      speakingRate: resolveCefrSpeakingRate(educatorCefr),
      starterPhrases: [
        "First, work with your partner for three minutes and compare two examples.",
        "Great idea! Notice how we say 'went' in the past—let's try that together.",
        "Before we begin, how many minutes do you have and who speaks first?",
      ],
      goals: [focusTopic],
      pronunciationTargets: [
        "Clear instructional phrasing and syllable-final consonant precision",
        "Warm, non-punitive recasting intonation",
      ],
      fluencyTargets: ["Concise teacher talk time (TTT) with clear staging markers"],
    },
    transcript: [
      {
        sender: "coach",
        text: `Welcome to Lurexa Coach Educator Mode! Today we're focusing on ${focusTopic} at CEFR ${educatorCefr}. Imagine your class is about to begin a 5-minute pair speaking task—deliver your opening instructions aloud!`,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
    expiresAt,
  };

  devCoachSessionStore.set(session.id, { ...session });

  try {
    await getServerFirestore().collection("coach-sessions").doc(session.id).set(session);
  } catch {
    // Dev fallback
  }

  return {
    session,
    learnerContext: {
      learnerId: actor.uid,
      generatedAt: now,
      proficiency: { cefr: educatorCefr },
      goals: [focusTopic],
      activeTargets: {
        pronunciation: session.focus.pronunciationTargets,
        fluency: session.focus.fluencyTargets,
      },
    },
  };
}
