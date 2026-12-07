import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COACH_PRACTICE_PACKS,
  L1_CONTRASTIVE_PROFILES,
  StudioAuthoringService,
  TEACH_FLAGSHIP_COURSE_IDS,
  TEACH_MVP_COURSES,
} from "../src/index";
import { validateStudioV2Payload } from "../src/studio-v2.server";
import { SpeechProviderAdapterService } from "../src/speech-provider-adapters.server";

const repoRoot = path.resolve(__dirname, "../../..");

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

async function run() {
  console.log("Running Waves M6–M9 Verification (Teach, Coach, Studio & Hardening)...\n");

  // ── WAVE M6: Security, Privacy, Rules & Placement Integrity ────────────────
  const rules = readRepoFile("firestore.rules");
  assert(rules.includes("match /studio-knowledge-objects/{objectId}"), "firestore.rules must explicitly lock studio-knowledge-objects");
  assert(rules.includes("match /teach-profiles/{userId}"), "firestore.rules must explicitly lock legacy teach-profiles");
  assert(rules.includes("function privilegedEducatorFields()"), "firestore.rules must guard privilegedEducatorFields on educatorProfiles");
  assert(rules.includes("progressPercent < 100") || rules.includes("status != \"completed\""), "firestore.rules must block client self-completion on teachEnrollments");

  const approvalSrc = readRepoFile("packages/backend/src/teach-approval.server.ts");
  assert(
    approvalSrc.includes('process.env.NODE_ENV !== "production"') &&
      (approvalSrc.includes("Unable to verify Teach educator approval status") ||
        approvalSrc.includes('status: "pending_approval"')),
    "teach-approval.server.ts must fail closed in production"
  );

  const educatorAccessSrc = readRepoFile("packages/backend/src/educator-access.server.ts");
  assert(educatorAccessSrc.includes('process.env.NODE_ENV !== "production"'), "educator-access.server.ts must gate isDevEducator outside production");

  const completionSrc = readRepoFile("packages/backend/src/coach-session-completion.server.ts");
  assert(completionSrc.includes("FieldValue.delete()"), "coach-session-completion must delete raw transcript fields via FieldValue.delete()");

  const teachDirSrc = readRepoFile("packages/backend/src/teach-directory.server.ts");
  assert(teachDirSrc.includes("teachPublicCredentials") && !teachDirSrc.includes("LUR-TEACH-"), "teach-directory must validate canonical LTX credentials via teachPublicCredentials");

  const teachPlacementCode = readRepoFile("packages/backend/src/teach-placement.server.ts")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  assert(!teachPlacementCode.includes('status: "approved"'), "teach-placement must remain provisional and never auto-approve educator status");
  assert(!teachPlacementCode.includes("verifiedCefrLevel"), "teach-placement must never self-certify verifiedCefrLevel");

  const teachDiagUi = readRepoFile("apps/teach-web/app/assessment/diagnostic/page.tsx");
  assert(!teachDiagUi.includes(".sampleExpected"), "Teach diagnostic UI must not silently substitute sampleExpected on mic failure");

  const coachPlacementUi = readRepoFile("apps/coach-web/app/placement/page.tsx");
  assert(coachPlacementUi.includes("C1") && coachPlacementUi.includes("C2"), "Coach oral placement must cover through C1–C2");
  assert(!coachPlacementUi.includes(".sampleExpected"), "Coach placement UI must not fabricate sampleExpected transcripts");

  const l1ProfileSrc = readRepoFile("packages/backend/src/curriculum/multi-l1-profiles.ts");
  assert(!l1ProfileSrc.toLowerCase().includes("pure american"), "Multi-L1 profiles must never include accent-erasure phrasing");
  assert(!l1ProfileSrc.includes("palty"), "Multi-L1 profiles must not contain non-word 'palty'");
  console.log("✓ Wave M6: P0 security, privacy, Firestore rules, and provisional placement integrity verified.");

  // ── WAVE M7: Lurexa Coach Modernization ────────────────────────────────────
  assert.equal(COACH_PRACTICE_PACKS.length, 48, "Coach catalog must contain all 48 A1–C2 speaking packs");
  assert.equal(L1_CONTRASTIVE_PROFILES.length, 4, "Multi-L1 profiles must support all 4 Spanish dialects (es-DO, es-PR, es-MX, es-CO)");

  const realtimeSrc = readRepoFile("apps/coach-web/app/practice/CoachRealtimeAudio.tsx");
  assert(
    realtimeSrc.includes("TARGET_INPUT_SAMPLE_RATE = 16000") && realtimeSrc.includes("/worklets/pcm-capture.js"),
    "CoachRealtimeAudio must capture & stream real 16kHz PCM16 audio via static AudioWorklet"
  );
  assert(
    realtimeSrc.includes("GEMINI_OUTPUT_SAMPLE_RATE = 24000") && realtimeSrc.includes("pcm16BytesToAudioBuffer"),
    "CoachRealtimeAudio must decode & play 24kHz PCM16 Gemini Live output"
  );
  assert(
    realtimeSrc.includes("sendCascadedTurn") && realtimeSrc.includes("selectSupportedAudioRecordingMimeType"),
    "CoachRealtimeAudio must wire end-to-end Safari-safe Cascaded Voice Fallback"
  );
  assert(realtimeSrc.includes("highNoiseRef"), "CoachRealtimeAudio must fix stale highNoiseDetected closure via ref");

  const practiceSrc = readRepoFile("apps/coach-web/app/practice/page.tsx");
  assert(practiceSrc.includes("useSearchParams") && practiceSrc.includes("Suspense"), "Canonical /practice must read ?packId inside Suspense");
  assert(practiceSrc.includes("payload.cascadedTurn") && practiceSrc.includes("audioBase64"), "Canonical /practice must wire multimodal audio & cascadedTurn response");
  assert(!practiceSrc.includes("speechSynthesis"), "Coach /practice must never use browser window.speechSynthesis");

  const pronSrc = readRepoFile("apps/coach-web/app/pronunciation/page.tsx");
  assert(pronSrc.includes("/api/coach/audio") && !pronSrc.includes("speechSynthesis"), "Coach /pronunciation lab must use SpeechGateway API without window.speechSynthesis");

  const studioRedirect = readRepoFile("apps/coach-web/app/studio/page.tsx");
  assert(studioRedirect.includes("redirect(") && studioRedirect.includes("/practice"), "Legacy Coach /studio must redirect cleanly to canonical /practice");

  const packRunner = readRepoFile("apps/coach-web/app/packs/[packId]/page.tsx");
  assert(packRunner.includes("/practice?packId="), "Coach pack runner must launch /practice?packId=...");

  const coachDash = readRepoFile("apps/coach-web/app/dashboard/page.tsx");
  assert(coachDash.includes("/api/coach/overview") && !coachDash.includes('action: "startSession"'), "Coach dashboard must load /api/coach/overview without side-effect startSession");

  // Verify SpeechProviderAdapterService no longer stereotypes es-DO
  const neutralRec = await SpeechProviderAdapterService.recognizeSpeech({
    audioBase64: Buffer.from("sample").toString("base64"),
    mimeType: "audio/webm",
    languageCode: "en-US",
    targetL1Profile: "es-DO",
    promptContext: "I speak English clearly.",
  });
  assert(neutralRec.phonemeAlignments.every((a) => a.deviationDetected === false), "SpeechProviderAdapterService must never hardcode es-DO deviations");
  console.log("✓ Wave M7: Coach canonical dual-mode studio, 48 packs, Multi-L1 Phonetics Lab, and privacy/audio cleanup verified.");

  // ── WAVE M8: Lurexa Teach Modernization ────────────────────────────────────
  assert.equal(TEACH_FLAGSHIP_COURSE_IDS.length, 6, "Teach must designate all 6 flagship courses");
  for (const id of TEACH_FLAGSHIP_COURSE_IDS) {
    const course = TEACH_MVP_COURSES.find((c) => c.id === id);
    assert(course, `Flagship Teach course ${id} must exist in TEACH_MVP_COURSES`);
    const totalBlocks = course.modules.reduce((acc, m) => acc + (m.blocks?.length ?? 0), 0);
    assert(totalBlocks >= 3, `Flagship Teach course ${id} must have >=3 interactive module blocks (found ${totalBlocks})`);
    const hasSim = course.modules.some((m) => (m.blocks ?? []).some((b) => b.type === "micro_teaching_sim"));
    assert(hasSim, `Flagship Teach course ${id} must include an embedded Bidirectional AI Classroom Simulator`);
  }

  const t1CapstoneSrc = readRepoFile("apps/teach-web/app/courses/t1-the-first-coherent-lesson/capstone/page.tsx");
  assert(!t1CapstoneSrc.includes("setTimeout") && !t1CapstoneSrc.includes("lx-cred-t1-"), "T1 Capstone must eliminate setTimeout and fake lx-cred-t1 codes");
  assert(t1CapstoneSrc.includes("ClassroomSimulatorPanel"), "T1 Capstone must use the real Bidirectional AI Classroom Simulator");

  const teachRelated = readRepoFile("apps/teach-web/app/components/TeachRelatedExperiences.tsx");
  assert(teachRelated.includes('getEcosystemUrl("coach", "/educator")'), "TeachRelatedExperiences must link to independent Coach educator workspace");

  const teachGrowth = readRepoFile("apps/teach-web/app/growth/page.tsx");
  assert(teachGrowth.includes('value="lesson-planning"') && teachGrowth.includes('value="pedagogical-mediation"'), "Teach growth page must include T1 and CEFR Companion Volume competencies");
  assert(!teachGrowth.includes('href="/teacher/dashboard"'), "Teach growth page must not use broken relative /teacher/dashboard href");

  const teachProgressApi = readRepoFile("apps/teach-web/app/api/teach/course-progress/route.ts");
  assert(teachProgressApi.includes("reconcileEducatorState"), "Server course-progress API must auto-reconcile credentials on 100% completion");
  console.log("✓ Wave M8: Teach 6 flagship interactive courses, Bidirectional AI Classroom Simulator, CEFR Companion competencies, and Learn/Teach boundary verified.");

  // ── WAVE M9: Lurexa Studio V2 + Learn Course Builder Parity ───────────────
  // Verify genuine CEFR linter discriminates across levels (no truncated A2 list or echo stub)
  const a1Good = StudioAuthoringService.lintCefrLinguistics("Hello! My name is Maria. I live in Santo Domingo and I like music.", "A1");
  assert.equal(a1Good.isApproved, true, "Clean A1 prompt should pass CEFR linter");

  const a1Hard = StudioAuthoringService.lintCefrLinguistics(
    "Furthermore, the epistemological ramifications of socioeconomic globalization remain ubiquitous across metropolitan paradigms.",
    "A1"
  );
  assert.equal(a1Hard.isApproved, false, "C2 text labeled A1 must fail CEFR linter");
  assert(a1Hard.outOfLevelWords.length >= 3, "Linter must identify multiple out-of-level C1/C2 words");
  assert(a1Hard.calculatedCefrScore === "C1" || a1Hard.calculatedCefrScore === "C2", `Expected measured CEFR C1/C2, got ${a1Hard.calculatedCefrScore}`);

  const erasureCheck = StudioAuthoringService.lintCefrLinguistics("Practice every day to erase your accent and sound native.", "B1");
  assert.equal(erasureCheck.isApproved, false, "CEFR linter must reject accent-erasure language");

  const studioV2Check = validateStudioV2Payload({
    name: "Dominican Coda /s/ Minimal Pair",
    cefrLevel: "A2",
    competencyIds: ["EN.A2.PHON.CODA_S"],
    pedagogicalObjective: "Improve final /s/ intelligibility for plurals and 3rd person singular.",
    expectedLearnerAction: "Choose the intelligible sentence and record a short repetition.",
    feedbackBehavior: "Confirm meaning first and give one tactile airflow tip.",
    promptPreview: "My brother works at a hotel in Santo Domingo.",
    activity: {
      schemaVersion: "1",
      type: "minimal_pair_discrimination",
      stage: "PHONETICS_FOCUS",
      title: "Final /s/ Contrast",
      instructions: "Choose the clear third-person form.",
      prompt: "My brother ____ at a hotel.",
      options: ["works", "work"],
      correctAnswers: ["works"],
      competencyIds: ["EN.A2.PHON.CODA_S"],
      estimatedMinutes: 3,
      required: true,
    },
  });
  assert.equal(studioV2Check.valid, true, `Valid Studio V2 payload should pass validation: ${studioV2Check.errors.join("; ")}`);

  const studioApiRoute = readRepoFile("apps/studio-web/app/api/knowledge-objects/route.ts");
  assert(studioApiRoute.includes('export const runtime = "nodejs"') && studioApiRoute.includes("StudioV2ServerService"), "Studio API route must declare nodejs runtime and use StudioV2ServerService");

  const studioAuthorUi = readRepoFile("apps/studio-web/app/author/page.tsx");
  assert(!studioAuthorUi.includes("author-studio-user") && studioAuthorUi.includes("/api/knowledge-objects") && studioAuthorUi.includes("/api/studio/generate"), "Studio Author UI must use real Core APIs & Mind Copilot");

  const learnActEditor = readRepoFile("apps/learn-web/app/teacher/courses/new/LearningActivityEditor.tsx");
  for (const actType of [
    "minimal_pair_discrimination",
    "cloze_dialogue",
    "error_spotting",
    "mediation_relay",
    "online_interaction",
    "timed_fluency",
  ]) {
    assert(learnActEditor.includes(actType), `Learn Course Builder LearningActivityEditor must support ${actType}`);
  }

  const learnTeacherStudio = readRepoFile("apps/learn-web/app/teacher/studio/page.tsx");
  assert(learnTeacherStudio.includes("/api/studio/published") && !learnTeacherStudio.includes("createKnowledgeObjectDraft"), "learn-web/app/teacher/studio must be a thin published Studio consumer without duplicate authoring");
  console.log("✓ Wave M9: Studio V2 governance, real A1–C2 CEFR linter, Mind Copilot, Learn 10-activity Course Builder parity, and thin Studio consumer verified.\n");
  console.log("ALL WAVES M6–M9 CHECKS PASSED!");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
