import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CoachPlacementService } from "../../packages/backend/src/coach-placement.server";
import { TeachApprovalService } from "../../packages/backend/src/teach-approval.server";
import { CAPABILITY_REGISTRY } from "../../packages/types/src/capability-registry";

describe("Coach Oral Placement, Educator AuthZ Guards & Capability Registry Contracts", () => {
  it("evaluates oral placement preview in-memory (persistEvidence: false) and detects Dominican L1 transfer patterns", async () => {
    const emergingResult = await CoachPlacementService.evaluateOralPlacement({
      actor: {
        uid: "preview-placement-learner",
        email: null,
        name: "Preview Learner",
        role: "student",
      },
      persistEvidence: false,
      tasks: [
        {
          taskIndex: 0,
          targetLevel: "A1",
          prompt: "Introduce yourself and describe your routine.",
          transcript: "My name is Carlos and I go to eschool and estudy English.",
          durationMs: 6500,
        },
        {
          taskIndex: 1,
          targetLevel: "A2",
          prompt: "Describe a recent weekend trip.",
          transcript: "Yesterday I go to the beach.",
          durationMs: 4000,
        },
      ],
    });

    assert.equal(emergingResult.taskScores.length, 2);
    assert.ok(
      emergingResult.detectedTransferPatterns.some((pattern) =>
        pattern.toLowerCase().includes("epenthesis") || pattern.toLowerCase().includes("/s/"),
      ),
      "Expected Dominican Spanish /s/ cluster epenthesis pattern to be detected",
    );
    assert.ok(emergingResult.overallIntelligibilityScore >= 30 && emergingResult.overallIntelligibilityScore <= 98);
    assert.ok(emergingResult.recommendedCourseId.length > 0);
  });

  it("places stronger oral responses above A1 without forcing knowledgeable learners to start from scratch", async () => {
    const strongerResult = await CoachPlacementService.evaluateOralPlacement({
      actor: {
        uid: "preview-placement-learner",
        email: null,
        name: "Preview Learner",
        role: "student",
      },
      persistEvidence: false,
      tasks: [
        {
          taskIndex: 0,
          targetLevel: "A1",
          prompt: "Introduce yourself and describe your routine.",
          transcript: "Hi, my name is Sofia. I live in Santo Domingo and I usually work in software engineering every weekday morning.",
          durationMs: 9000,
        },
        {
          taskIndex: 1,
          targetLevel: "A2",
          prompt: "Describe a recent weekend trip.",
          transcript: "Last weekend I visited Samana with my family. We stayed near the coast, walked along the beach, and enjoyed fresh seafood.",
          durationMs: 11000,
        },
        {
          taskIndex: 2,
          targetLevel: "B1",
          prompt: "Explain a workplace challenge and how you solved it.",
          transcript: "Although our deployment deadline was tight, we prioritized critical issues because clear communication helped the team finish on time.",
          durationMs: 13000,
        },
      ],
    });

    assert.notEqual(strongerResult.estimatedLevel, "A1");
    assert.ok(strongerResult.overallIntelligibilityScore >= 70);
  });

  it("enforces superadmin-only approver authorization in TeachApprovalService", async () => {
    const superAdminAllowed = await TeachApprovalService.isAuthorizedApprover({
      uid: "super-1",
      email: "founder@lurexa.org",
      name: "Founder",
      role: "super_admin",
    });
    assert.equal(superAdminAllowed, true);

    // Without Firestore admin role, regular student/teacher actors fail closed
    const teacherDenied = await TeachApprovalService.isAuthorizedApprover({
      uid: "self-org-owner",
      email: "teacher@example.com",
      name: "Teacher",
      role: "teacher",
    });
    assert.equal(teacherDenied, false);
  });

  it("maintains unique capability IDs and explicit authorization requirements in CAPABILITY_REGISTRY", () => {
    const seen = new Set<string>();
    for (const entry of CAPABILITY_REGISTRY) {
      assert.ok(entry.id.trim().length > 0, "Capability ID must be non-empty");
      assert.equal(seen.has(entry.id), false, `Duplicate capability ID found: ${entry.id}`);
      seen.add(entry.id);
      assert.ok(
        entry.authorizationRequirement.trim().length > 10,
        `Capability ${entry.id} must declare a meaningful authorizationRequirement`,
      );
    }

    const liveStreaming = CAPABILITY_REGISTRY.find((entry) => entry.id === "coach.live_streaming");
    assert.ok(liveStreaming, "coach.live_streaming must be registered");
    assert.equal(liveStreaming.entitlementCapability, "live_streaming");
  });
});
