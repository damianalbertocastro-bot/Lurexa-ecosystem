import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildA1ProductionCurriculum } from "../src/a1-production-curriculum.server";
import { assertA1ProductionCurriculum } from "../src/a1-production-validation.server";
import { buildA2ProductionCurriculum } from "../src/a2-production-curriculum.server";
import { buildB1ProductionCurriculum } from "../src/b1-production-curriculum.server";
import { buildB2ProductionCurriculum } from "../src/b2-production-curriculum.server";
import { buildC1ProductionCurriculum } from "../src/c1-production-curriculum.server";
import { buildC2ProductionCurriculum } from "../src/c2-production-curriculum.server";
import { buildAllSpecializedTrackBundles } from "../src/specialized-tracks-runtime.server";
import { CoachCatalogService } from "../src/coach-catalog";
import { TEACH_MVP_COURSES, TEACH_MVP_CREDENTIALS } from "../src/teach-catalog";
import { ChallengeCheckpointService } from "../src/challenge-checkpoint.server";
import { CoursePlatformService } from "../src/course-platform.server";
import { L1_CONTRASTIVE_PROFILES } from "../src/curriculum/multi-l1-profiles";
import { resolveCefrSpeakingRate } from "../src/curriculum/curriculum-utils";

function countCapabilitiesAndActivities(lessons: ReturnType<typeof buildA2ProductionCurriculum>["lessons"]) {
  const capabilityCounts = new Map<string, number>();
  const activityCounts = new Map<string, number>();
  const locales = new Set<string>();
  const competencyFamilies = new Set<string>();

  for (const lesson of lessons) {
    for (const cid of lesson.competencyIds ?? []) {
      const parts = cid.split(".");
      if (parts[2]) competencyFamilies.add(parts[2]);
    }
    for (const block of lesson.contentBlocks) {
      if (block.type !== "interactive") continue;
      const cap = block.data.capability as { kind?: string; locale?: string; competencyIds?: string[] } | undefined;
      if (cap?.kind) {
        capabilityCounts.set(cap.kind, (capabilityCounts.get(cap.kind) ?? 0) + 1);
        if (cap.locale) locales.add(cap.locale);
        for (const cid of cap.competencyIds ?? []) {
          const parts = cid.split(".");
          if (parts[2]) competencyFamilies.add(parts[2]);
        }
      }
      const act = block.data.activity as { type?: string; options?: string[]; correctAnswers?: string[]; competencyIds?: string[] } | undefined;
      if (act?.type) {
        activityCounts.set(act.type, (activityCounts.get(act.type) ?? 0) + 1);
        for (const cid of act.competencyIds ?? []) {
          const parts = cid.split(".");
          if (parts[2]) competencyFamilies.add(parts[2]);
        }
        if (act.options && act.correctAnswers && act.options.length >= 2) {
          for (const answer of act.correctAnswers) {
            assert.ok(
              act.options.includes(answer),
              `Lesson ${lesson.id} activity ${block.id} has correctAnswer missing from options`,
            );
          }
        }
      }
    }
  }

  return { capabilityCounts, activityCounts, locales, competencyFamilies };
}

async function run() {
  console.log("=== Lurexa CEFR & Lesson Modernization Verification ===");

  // 1. A1 Production Curriculum
  const a1 = buildA1ProductionCurriculum();
  assertA1ProductionCurriculum(a1);
  assert.ok(a1.lessons.length >= 44, `Expected >= 44 A1 M2-M8 lessons, got ${a1.lessons.length}`);
  assert.ok(a1.lessons.every((l) => l.cefrLevel === "A1" && l.pacingMode === "hybrid_micro" && Boolean(l.canDoStatement)), "Every A1 lesson must include cefrLevel, hybrid_micro pacing, and canDoStatement");
  const a1Stats = countCapabilitiesAndActivities(a1.lessons);
  assert.ok((a1Stats.activityCounts.get("minimal_pair_discrimination") ?? 0) >= 44, "A1 lessons must include minimal_pair_discrimination extensions");
  console.log(`✓ A1 verified: ${a1.lessons.length} M2-M8 authored lessons + modern minimal pairs`);

  // 2. A2 Production Curriculum (24 authored lessons)
  const a2 = buildA2ProductionCurriculum();
  assert.equal(a2.modules.length, 8, "A2 must have 8 modules");
  assert.equal(a2.lessons.length, 24, `A2 must have 24 authored lessons (got ${a2.lessons.length})`);
  const a2Stats = countCapabilitiesAndActivities(a2.lessons);
  assert.equal(a2Stats.capabilityCounts.get("model_listening"), 8, "A2 must have 8 multi-speaker model_listening activities");
  assert.equal(a2Stats.capabilityCounts.get("recorded_speaking"), 16, "A2 must have 16 recorded_speaking activities (shadowing + create/apply)");
  assert.equal(a2Stats.capabilityCounts.get("ai_roleplay"), 8, "A2 must have 8 bidirectional AI roleplays");
  for (const requiredType of [
    "minimal_pair_discrimination",
    "cloze_dialogue",
    "error_spotting",
    "mediation_relay",
    "online_interaction",
    "timed_fluency",
  ]) {
    assert.ok((a2Stats.activityCounts.get(requiredType) ?? 0) >= 8, `A2 missing modern activity type: ${requiredType}`);
  }
  assert.ok(a2Stats.competencyFamilies.has("MED"), "A2 must include CEFR Companion Volume MED competencies");
  assert.ok(a2Stats.competencyFamilies.has("ONLINE"), "A2 must include CEFR Companion Volume ONLINE competencies");
  assert.ok(a2Stats.competencyFamilies.has("PLURI"), "A2 must include CEFR Companion Volume PLURI competencies");
  console.log(`✓ A2 verified: 24 authored lessons, 8 voice roleplays, 16 speaking, MED/ONLINE/PLURI active`);

  // 3. B1 Production Curriculum (24 authored lessons + global accent diversity)
  const b1 = buildB1ProductionCurriculum();
  assert.equal(b1.modules.length, 8, "B1 must have 8 modules");
  assert.equal(b1.lessons.length, 24, `B1 must have 24 authored lessons (got ${b1.lessons.length})`);
  const b1Stats = countCapabilitiesAndActivities(b1.lessons);
  assert.equal(b1Stats.capabilityCounts.get("model_listening"), 8, "B1 must have 8 authentic listening dialogues");
  assert.equal(b1Stats.capabilityCounts.get("recorded_speaking"), 16, "B1 must have 16 recorded_speaking activities");
  assert.equal(b1Stats.capabilityCounts.get("ai_roleplay"), 8, "B1 must have 8 spontaneous AI roleplays");
  assert.ok(b1Stats.locales.has("en-US") && b1Stats.locales.has("en-GB") && b1Stats.locales.has("en-AU"), `B1 must rotate global English accents (found: ${Array.from(b1Stats.locales).join(", ")})`);
  assert.ok(b1Stats.competencyFamilies.has("MED") && b1Stats.competencyFamilies.has("ONLINE") && b1Stats.competencyFamilies.has("PLURI"), "B1 must include MED, ONLINE, and PLURI competencies");
  console.log(`✓ B1 verified: 24 authored lessons, global accents (${Array.from(b1Stats.locales).join(", ")}), MED/ONLINE/PLURI active`);

  // 4. B2, C1 & C2 Full Production Curricula (24 authored lessons each + global accent diversity + MED/ONLINE/PLURI)
  for (const [label, bundle] of [
    ["B2", buildB2ProductionCurriculum()],
    ["C1", buildC1ProductionCurriculum()],
    ["C2", buildC2ProductionCurriculum()],
  ] as const) {
    assert.equal(bundle.modules.length, 8, `${label} must have 8 modules`);
    assert.equal(bundle.lessons.length, 24, `${label} must have 24 authored lessons (got ${bundle.lessons.length})`);
    const stats = countCapabilitiesAndActivities(bundle.lessons);
    assert.equal(stats.capabilityCounts.get("model_listening"), 8, `${label} must have 8 multi-speaker model_listening activities`);
    assert.equal(stats.capabilityCounts.get("recorded_speaking"), 16, `${label} must have 16 recorded_speaking activities`);
    assert.equal(stats.capabilityCounts.get("ai_roleplay"), 8, `${label} must have 8 bidirectional AI roleplays`);
    for (const requiredType of [
      "minimal_pair_discrimination",
      "cloze_dialogue",
      "error_spotting",
      "mediation_relay",
      "online_interaction",
      "timed_fluency",
    ]) {
      assert.ok((stats.activityCounts.get(requiredType) ?? 0) >= 8, `${label} missing modern activity type: ${requiredType}`);
    }
    assert.ok(
      stats.locales.has("en-US") && stats.locales.has("en-GB") && stats.locales.has("en-AU"),
      `${label} must rotate global English accents (found: ${Array.from(stats.locales).join(", ")})`,
    );
    assert.ok(
      stats.competencyFamilies.has("MED") && stats.competencyFamilies.has("ONLINE") && stats.competencyFamilies.has("PLURI"),
      `${label} must include MED, ONLINE, and PLURI competencies`,
    );

    let nonZeroIndexCount = 0;
    for (const lesson of bundle.lessons) {
      assert.equal(lesson.cefrLevel, label);
      assert.equal(lesson.pacingMode, "hybrid_micro", `${label} lesson ${lesson.id} must use hybrid_micro pacing`);
      assert.ok(Boolean(lesson.canDoStatement), `${label} lesson ${lesson.id} must include canDoStatement`);
      for (const block of lesson.contentBlocks) {
        const act = block.data.activity as { options?: string[]; correctAnswers?: string[] } | undefined;
        if (act?.options && act.correctAnswers?.[0]) {
          const idx = act.options.indexOf(act.correctAnswers[0]);
          assert.ok(idx >= 0, `${label} answer missing from options`);
          if (idx > 0) nonZeroIndexCount += 1;
        }
      }
    }
    assert.ok(nonZeroIndexCount > 0, `${label} options must be deterministically shuffled (not stuck at index 0)`);
    console.log(
      `✓ ${label} verified: 24 authored lessons, 8 voice roleplays, 16 speaking, global accents (${Array.from(stats.locales).join(", ")}), MED/ONLINE/PLURI active`,
    );
  }

  // 5. Legacy A2 Alias & Multi-Level A1–C2 Fallback Resolution
  const legacyAlias = CoursePlatformService.getFallbackLesson("english-a2-everyday-conversations", "a2-make-a-plan");
  assert.ok(legacyAlias && legacyAlias.lesson.id === "a2-m1-lesson-1", "Legacy a2-make-a-plan must resolve cleanly to a2-m1-lesson-1");
  for (const [courseId, lessonId] of [
    ["english-b1-independent-speaker", "b1-m1-lesson-1"],
    ["english-b2-fluency-communication", "b2-m1-lesson-1"],
    ["english-b2-fluency-communication", "b2-m8-lesson-3"],
    ["english-c1-advanced-fluency", "c1-m1-lesson-1"],
    ["english-c1-advanced-fluency", "c1-m8-lesson-3"],
    ["english-c2-mastery", "c2-m1-lesson-1"],
    ["english-c2-mastery", "c2-m8-lesson-3"],
  ] as const) {
    const resolved = CoursePlatformService.getFallbackLesson(courseId, lessonId);
    assert.ok(resolved && resolved.lesson.id === lessonId, `${courseId}/${lessonId} fallback lesson must resolve cleanly`);
  }
  console.log("✓ Routing & Multi-Level A1–C2 Fallback verified: a2-make-a-plan alias + B1–C2 lessons resolve cleanly");

  // 6. Playable Career & Industry Tracks & Multi-L1 Profiles
  const trackBundles = buildAllSpecializedTrackBundles("es-DO");
  assert.ok(trackBundles.length >= 4, `Expected >= 4 Career & Industry Tracks (got ${trackBundles.length})`);
  let totalTrackLessons = 0;
  for (const tb of trackBundles) {
    assert.equal(tb.lessons.length, 6, `Track ${tb.track.id} must have 6 playable lessons`);
    totalTrackLessons += tb.lessons.length;
    const firstLesson = tb.lessons[0]!;
    const resolved = CoursePlatformService.getFallbackLesson(tb.course.id, firstLesson.id);
    assert.ok(resolved && resolved.lesson.id === firstLesson.id, `Track lesson ${tb.course.id}/${firstLesson.id} must resolve via CoursePlatformService`);
  }
  assert.equal(L1_CONTRASTIVE_PROFILES.length, 4, "All 4 regional Spanish L1 profiles (es-DO, es-PR, es-MX, es-CO) must be active");
  console.log(`✓ Career & Industry Tracks (${trackBundles.length} tracks, ${totalTrackLessons} playable lessons) & 4 Spanish L1 profiles verified`);

  // 7. Coach Packs (48 core A1–C2 packs + 24 Career Track packs = 72 total live packs)
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"] as const) {
    assert.equal(CoachCatalogService.getPacksByLevel(level).length, 8, `Coach must have 8 ${level} core packs`);
  }
  assert.equal(CoachCatalogService.getCorePacks().length, 48, "Coach catalog must publish 48 core CEFR packs across A1–C2");
  assert.equal(CoachCatalogService.getCareerTrackPacks().length, 24, "Coach catalog must publish 24 Career Track speaking packs (4 tracks × 6 modules)");
  assert.equal(CoachCatalogService.getAllPacks().length, 72, "Coach catalog must publish 72 total packs (48 core + 24 Career Track)");
  console.log("✓ Coach Catalog verified: 48 core A1–C2 packs + 24 Career Track speaking packs (72 live packs)");

  // 8. Teach Catalog & Credential Integrity
  const teachCourseIds = new Set(TEACH_MVP_COURSES.map((c) => c.id));
  for (const cred of TEACH_MVP_CREDENTIALS) {
    for (const req of cred.requirements) {
      if (req.type === "course-completion" && req.courseId) {
        assert.ok(teachCourseIds.has(req.courseId), `Teach credential ${cred.id} references missing courseId: ${req.courseId}`);
      }
    }
  }
  console.log("✓ Teach Catalog verified: every credential courseId resolves in TEACH_MVP_COURSES");

  // 9. Challenge Checkpoints Sanitization (A1–C2) & Speaking Rates
  const checkpoints = ChallengeCheckpointService.listCheckpoints();
  assert.equal(checkpoints.length, 6, "Must expose A1, A2, B1, B2, C1, and C2 challenge checkpoints");
  for (const chk of checkpoints) {
    for (const q of chk.questions) {
      assert.equal("correctAnswer" in q, false, "ChallengeCheckpointSpec must never leak correctAnswer to clients");
    }
  }
  assert.ok(resolveCefrSpeakingRate("A1") < resolveCefrSpeakingRate("A2"));
  assert.ok(resolveCefrSpeakingRate("A2") < resolveCefrSpeakingRate("B1"));
  assert.ok(resolveCefrSpeakingRate("B1") < resolveCefrSpeakingRate("B2"));
  assert.ok(resolveCefrSpeakingRate("B2") < resolveCefrSpeakingRate("C1"));
  assert.ok(resolveCefrSpeakingRate("C1") <= resolveCefrSpeakingRate("C2"));
  console.log("✓ Challenge Checkpoints sanitization (6 levels A1–C2) & CEFR speaking-rate progression verified");

  // 10. Static Source Hygiene: No hardcoded A1 leaks or browser speechSynthesis in Tracks
  const repoRoot = path.resolve(process.cwd(), "../..");
  const capFile = fs.readFileSync(
    path.join(repoRoot, "apps/learn-web/app/learn/components/AdvancedLearningCapabilities.tsx"),
    "utf8",
  );
  assert.equal(capFile.includes("CEFR A1 Audio Model"), false, "AdvancedLearningCapabilities must not hardcode 'CEFR A1 Audio Model'");
  assert.equal(capFile.includes("Useful A1 Phrases:"), false, "AdvancedLearningCapabilities must not hardcode 'Useful A1 Phrases:'");

  const trackPageFile = fs.readFileSync(
    path.join(repoRoot, "apps/learn-web/app/learn/tracks/[trackSlug]/page.tsx"),
    "utf8",
  );
  assert.equal(trackPageFile.includes("window.speechSynthesis"), false, "Specialized Track page must use SpeechGateway, never window.speechSynthesis");
  console.log("✓ Static source hygiene verified: zero hardcoded A1 leaks & zero window.speechSynthesis bypasses");

  console.log("\n✅ ALL CEFR & LESSON MODERNIZATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error("❌ CEFR Modernization Verification failed:", err);
  process.exit(1);
});
