import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  resolveAdminPortalAccess,
  resolveAssignedApproverForUser,
  type ApprovalsDocSnapshot,
  type ApprovalsFirestoreLike,
} from "@lurexa/backend/core/approvals-authz.server";
import { CourseApprovalService } from "@lurexa/backend/core/course-approval.server";
import { TeachApprovalService } from "@lurexa/backend/teach-approval.server";
import {
  evaluateTeachEntryAttemptPure,
  selectTeachEntryExamProbes,
} from "@lurexa/backend/teach-entry-placement.server";

function createFakeFirestore(seed: Record<string, Record<string, unknown>>): ApprovalsFirestoreLike {
  const store = new Map<string, Record<string, unknown>>();
  for (const [key, val] of Object.entries(seed)) {
    store.set(key, structuredClone(val));
  }

  const makeSnap = (path: string): ApprovalsDocSnapshot => {
    const id = path.split("/").pop() ?? path;
    const data = store.get(path);
    return {
      exists: data !== undefined,
      id,
      data: () => (data ? structuredClone(data) : undefined),
    };
  };

  const listDocsAtPrefix = (prefix: string): ApprovalsDocSnapshot[] => {
    const norm = `${prefix}/`;
    const docs: ApprovalsDocSnapshot[] = [];
    for (const key of store.keys()) {
      if (!key.startsWith(norm)) continue;
      const remainder = key.slice(norm.length);
      if (remainder.includes("/")) continue;
      docs.push(makeSnap(key));
    }
    return docs;
  };

  return {
    collection(name: string) {
      return {
        doc(id: string) {
          const docPath = `${name}/${id}`;
          return {
            async get() {
              return makeSnap(docPath);
            },
            async set(data: Record<string, unknown>, options?: { merge?: boolean }) {
              if (options?.merge && store.has(docPath)) {
                store.set(docPath, { ...store.get(docPath)!, ...structuredClone(data) });
              } else {
                store.set(docPath, structuredClone(data));
              }
            },
            async update(data: Record<string, unknown>) {
              if (!store.has(docPath)) throw new Error(`Document not found: ${docPath}`);
              store.set(docPath, { ...store.get(docPath)!, ...structuredClone(data) });
            },
            collection(sub: string) {
              const subPrefix = `${docPath}/${sub}`;
              return {
                doc(subId: string) {
                  const subPath = `${subPrefix}/${subId}`;
                  return {
                    async get() {
                      return makeSnap(subPath);
                    },
                  };
                },
                async get() {
                  return { docs: listDocsAtPrefix(subPrefix) };
                },
              };
            },
          };
        },
        async get() {
          return { docs: listDocsAtPrefix(name) };
        },
        where(field: string, _op: string, value: unknown) {
          const run = async () => ({
            docs: listDocsAtPrefix(name).filter((d) => d.data()?.[field] === value),
          });
          return {
            get: run,
            limit(n: number) {
              return {
                async get() {
                  const res = await run();
                  return { docs: res.docs.slice(0, n) };
                },
              };
            },
          };
        },
      };
    },
  };
}

describe("Teach entry pathways & pre-approved exemptions", () => {
  it("exempts teacher1@lurexa.org and teacher2@lurexa.org without using system_auto", async () => {
    const db = createFakeFirestore({});
    for (const email of ["teacher1@lurexa.org", "teacher2@lurexa.org"]) {
      const status = await TeachApprovalService.getEducatorAccessStatus(
        { uid: `uid-${email}`, email, role: "teacher" },
        null,
        db,
      );
      assert.equal(status.entryPathway, "preapproved_teacher");
      assert.equal(status.canAccessTeach, true);
      assert.equal(status.requiresApprovalForm, false);
      assert.equal(status.requiresPlacementExam, false);
      assert.equal(status.profile.status, "approved");
      assert.notEqual(status.profile.approvedBy, "system_auto");
    }
  });

  it("classifies external Teach-only users as teach_only_placement", async () => {
    const db = createFakeFirestore({});
    const status = await TeachApprovalService.getEducatorAccessStatus(
      { uid: "external-new-1", email: "newteacher@example.org", role: "student" },
      null,
      db,
    );
    assert.equal(status.entryPathway, "teach_only_placement");
    assert.equal(status.canAccessTeach, false);
    assert.equal(status.requiresPlacementExam, true);
    assert.equal(status.requiresApprovalForm, false);
    assert.equal(status.profile.status, "placement_required");
  });

  it("never lets a Learn account unlock Teach via placement_b1_gate", async () => {
    const db = createFakeFirestore({
      "users/learn-student-2": { role: "student", email: "s2@lurexa.org" },
      "educatorProfiles/learn-student-2": {
        userId: "learn-student-2",
        status: "approved",
        approvedBy: "placement_b1_gate",
        interests: [],
        goals: [],
        competencies: [],
        createdAt: "2026-12-30T00:00:00Z",
        updatedAt: "2026-12-30T00:00:00Z",
      },
    });
    const status = await TeachApprovalService.getEducatorAccessStatus(
      { uid: "learn-student-2", email: "s2@lurexa.org", role: "student" },
      null,
      db,
    );
    assert.equal(status.canAccessTeach, false);
    assert.equal(status.requiresApprovalForm, true);
  });

  it("requires Learn students AND Learn teachers to submit the approval form without leaking admin emails", async () => {
    const db = createFakeFirestore({
      "users/learn-teacher-1": { role: "teacher", organizationId: "org-school-a", email: "t@schoola.edu" },
      "users/learn-student-1": { role: "student", email: "s@lurexa.org" },
      "organizations/org-school-a": { name: "School A", type: "institution", verifiedInstitution: true, status: "active" },
      "organizations/org-school-a/members/learn-teacher-1": { role: "teacher", status: "active" },
      "organizations/org-school-a/members/admin-school-a": { role: "admin", status: "active" },
      "user-memberships/learn-teacher-1/organizations/org-school-a": { status: "active" },
      "users/admin-school-a": { displayName: "Principal Ana", email: "ana@schoola.edu", role: "admin" },
    });

    const teacherStatus = await TeachApprovalService.getEducatorAccessStatus(
      { uid: "learn-teacher-1", email: "t@schoola.edu", role: "teacher" },
      null,
      db,
    );
    assert.equal(teacherStatus.entryPathway, "learn_approval_required");
    assert.equal(teacherStatus.canAccessTeach, false);
    assert.equal(teacherStatus.requiresApprovalForm, true);
    assert.equal(teacherStatus.profile.status, "not_requested");
    assert.equal(teacherStatus.approverPreview?.approverType, "institution_admin");
    assert.deepEqual(teacherStatus.approverPreview?.approverEmails, []);
    assert.match(teacherStatus.approverPreview?.approverDisplayLabel ?? "", /School A/);

    const submitted = await TeachApprovalService.submitAccessRequest(
      { uid: "learn-teacher-1", email: "t@schoola.edu", role: "teacher" },
      {
        displayName: "Prof. Luis",
        applicantType: "learn_teacher",
        teachingContext: "Teaching Grade 10 English speaking classes at School A.",
        motivation: "I want to build my B2/C1 instructional language and assessment design skills.",
      },
      db,
    );
    assert.equal(submitted.profile.status, "pending_approval");
    assert.equal(submitted.profile.requestSubmitted, true);
    assert.equal(submitted.approverTarget.organizationId, "org-school-a");

    const studentStatus = await TeachApprovalService.getEducatorAccessStatus(
      { uid: "learn-student-1", email: "s@lurexa.org", role: "student" },
      null,
      db,
    );
    assert.equal(studentStatus.entryPathway, "learn_approval_required");
    assert.equal(studentStatus.profile.status, "not_requested");
    assert.equal(studentStatus.approverPreview?.approverType, "super_admin");
  });
});

describe("Teach B1+ 5-skill entry placement exam", () => {
  it("requires coverage of all 4 MCQ skills AND a real spoken transcript", () => {
    const probes = selectTeachEntryExamProbes("test-seed-1");
    const skills = new Set(probes.map((p) => p.skill));
    assert.ok(skills.has("listening"));
    assert.ok(skills.has("vocabulary"));
    assert.ok(skills.has("grammar"));
    assert.ok(skills.has("reading"));

    const allCorrect = Object.fromEntries(probes.map((p) => [p.id, p.correctAnswer]));
    assert.throws(
      () =>
        evaluateTeachEntryAttemptPure({
          answers: allCorrect,
          microProbe: { spokenDurationSeconds: 5 },
        }),
      /spoken response transcript/i,
    );

    const noListening = Object.fromEntries(
      probes.filter((p) => p.skill !== "listening").map((p) => [p.id, p.correctAnswer]),
    );
    assert.throws(
      () =>
        evaluateTeachEntryAttemptPure({
          answers: noListening,
          microProbe: {
            spokenTranscript:
              "Hello, my name is Carlos and I have taught English to secondary students for three years because I enjoy helping learners.",
          },
        }),
      /listening/i,
    );
  });

  it("passes fair B1 candidates (100% A1-B1, 0% B2-C1) and returns Learn + Coach Mind advice below B1", () => {
    const probes = selectTeachEntryExamProbes("test-seed-2");
    const b1Answers = Object.fromEntries(
      probes.map((p) => [
        p.id,
        ["A1", "A2", "B1"].includes(p.cefr)
          ? p.correctAnswer
          : p.options.find((opt) => opt !== p.correctAnswer) ?? "wrong",
      ]),
    );
    const passB1 = evaluateTeachEntryAttemptPure({
      answers: b1Answers,
      microProbe: {
        spokenTranscript:
          "Hello, my name is Carlos and I have taught English to secondary students for three years because I enjoy helping learners communicate clearly.",
        spokenDurationSeconds: 18,
      },
    });
    assert.equal(passB1.passed, true);
    assert.equal(passB1.speakingCompleted, true);

    const allWrong = Object.fromEntries(
      probes.map((p) => [p.id, p.options.find((opt) => opt !== p.correctAnswer) ?? "wrong"]),
    );
    const failResult = evaluateTeachEntryAttemptPure({
      answers: allWrong,
      microProbe: {
        spokenTranscript: "Hello my name is Ana I am teacher",
        spokenDurationSeconds: 6,
      },
    });
    assert.equal(failResult.passed, false);
    assert.ok(failResult.mindAdvice.learnRecommendations.length > 0);
    assert.ok(failResult.mindAdvice.learnRecommendations.every((rec) => !rec.targetUrl.includes("/placement")));
    assert.ok(failResult.mindAdvice.coachRecommendations.length > 0);
    assert.ok(failResult.mindAdvice.retakeGuidance.length > 10);
  });
});

describe("Scoped Institution Admin access, tenant isolation & no self-approval", () => {
  it("scopes verified Institution Admins strictly to their org and denies unverified self-created 2-account orgs", async () => {
    const db = createFakeFirestore({
      "organizations/org-a": { name: "Campus A", type: "institution", verifiedInstitution: true, status: "active" },
      "organizations/org-b": { name: "Campus B", type: "institution", verifiedInstitution: true, status: "active" },
      "organizations/org-biz": { name: "Biz Academy", plan: "business", businessContract: { model: "organization_contract" }, status: "active" },
      "organizations/org-fake": { name: "Self Created Org", plan: "free", status: "active" },
      "organizations/org-a/members/admin-a": { role: "admin", status: "active" },
      "organizations/org-a/members/teacher-a": { role: "teacher", status: "active" },
      "organizations/org-b/members/admin-b": { role: "admin", status: "active" },
      "organizations/org-biz/members/admin-biz": { role: "admin", status: "active" },
      "organizations/org-fake/members/fake-owner": { role: "owner", status: "active" },
      "organizations/org-fake/members/fake-alt": { role: "admin", status: "active" },
      "user-memberships/admin-a/organizations/org-a": { role: "admin", status: "active" },
      "user-memberships/admin-b/organizations/org-b": { role: "admin", status: "active" },
      "user-memberships/admin-biz/organizations/org-biz": { role: "admin", status: "active" },
      "user-memberships/fake-owner/organizations/org-fake": { role: "owner", status: "active" },
      "user-memberships/fake-alt/organizations/org-fake": { role: "admin", status: "active" },
      "users/admin-a": { displayName: "Admin A", email: "admin@a.edu" },
      "users/teacher-a": { displayName: "Teacher A", email: "t@a.edu" },
      "educatorProfiles/req-a": {
        userId: "req-a",
        displayName: "Applicant A",
        status: "pending_approval",
        entryPlacement: { estimatedLevel: "A2" },
        accessRequest: { targetOrganizationId: "org-a", applicantType: "learn_teacher", targetApproverType: "institution_admin", targetOrganizationName: "Campus A", targetApproverLabel: "Campus A Institution Admin", submittedAt: "2026-12-30T00:00:00Z", teachingContext: "High school English", motivation: "Improve pedagogy" },
      },
      "educatorProfiles/req-b": {
        userId: "req-b",
        displayName: "Applicant B",
        status: "pending_approval",
        accessRequest: { targetOrganizationId: "org-b", applicantType: "learn_teacher", targetApproverType: "institution_admin", targetOrganizationName: "Campus B", targetApproverLabel: "Campus B Institution Admin", submittedAt: "2026-12-30T00:00:00Z", teachingContext: "University English", motivation: "Improve fluency" },
      },
      "educatorProfiles/already-approved": {
        userId: "already-approved",
        displayName: "Approved Teacher",
        status: "approved",
        approvedBy: "super-admin-1",
        accessRequest: { targetOrganizationId: "org-a" },
      },
    });

    const adminAAccess = await resolveAdminPortalAccess({ uid: "admin-a", role: "teacher" }, db);
    assert.equal(adminAAccess.scope, "institution_admin");
    assert.equal(adminAAccess.canAccessPlatformOps, false);
    assert.equal(adminAAccess.canAccessApprovals, true);
    assert.deepEqual(adminAAccess.institutionAdminOrgIds, ["org-a"]);

    // Server-locked business/contract org qualifies as a real institution
    const adminBizAccess = await resolveAdminPortalAccess({ uid: "admin-biz", role: "teacher" }, db);
    assert.equal(adminBizAccess.scope, "institution_admin");
    assert.equal(adminBizAccess.canAccessApprovals, true);
    assert.deepEqual(adminBizAccess.institutionAdminOrgIds, ["org-biz"]);

    // Self-created free 2-account org without institutional markers MUST be denied
    const fakeOwnerAccess = await resolveAdminPortalAccess({ uid: "fake-owner", role: "teacher" }, db);
    assert.equal(fakeOwnerAccess.scope, "denied");
    assert.equal(fakeOwnerAccess.canAccessApprovals, false);
    const fakeAltAccess = await resolveAdminPortalAccess({ uid: "fake-alt", role: "teacher" }, db);
    assert.equal(fakeAltAccess.scope, "denied");
    assert.equal(fakeAltAccess.canAccessApprovals, false);

    const fakeTarget = await resolveAssignedApproverForUser("fake-owner", "org-fake", db);
    assert.equal(fakeTarget.approverType, "super_admin");

    const queueA = await TeachApprovalService.listEducatorRequests({ uid: "admin-a", role: "teacher" }, db);
    assert.deepEqual(queueA.pending.map((p) => p.userId), ["req-a"]);
    // Minimized projection hides entryPlacement from institution_admin
    assert.equal(queueA.pending[0]?.entryPlacement, undefined);

    await assert.rejects(
      () => TeachApprovalService.approveEducator({ uid: "admin-a", role: "teacher" }, "req-b", db),
      /Forbidden/i,
    );
    await assert.rejects(
      () => TeachApprovalService.approveEducator({ uid: "admin-a", role: "teacher" }, "admin-a", db),
      /Self-approval/i,
    );
    await assert.rejects(
      () => TeachApprovalService.rejectEducator({ uid: "admin-a", role: "teacher" }, "already-approved", "revoked", db),
      /pending/i,
    );
  });

  it("enforces Course submission -> pending_approval -> review lifecycle and blocks draft/empty/self-approved courses", async () => {
    const db = createFakeFirestore({
      "organizations/org-a": { name: "Campus A", type: "institution", verifiedInstitution: true, status: "active" },
      "organizations/org-b": { name: "Campus B", type: "institution", verifiedInstitution: true, status: "active" },
      "organizations/org-a/members/teacher-a": { role: "teacher", status: "active" },
      "organizations/org-a/members/admin-a": { role: "admin", status: "active" },
      "organizations/org-a/members/admin-a2": { role: "admin", status: "active" },
      "organizations/org-b/members/admin-b": { role: "admin", status: "active" },
      "user-memberships/admin-a/organizations/org-a": { role: "admin", status: "active" },
      "user-memberships/admin-a2/organizations/org-a": { role: "admin", status: "active" },
      "user-memberships/admin-b/organizations/org-b": { role: "admin", status: "active" },
      "users/teacher-a": { displayName: "Teacher A", email: "t@a.edu" },
      "users/admin-a": { displayName: "Admin A", email: "a@a.edu" },
      "courses/empty-course": { id: "empty-course", orgId: "org-a", authorId: "teacher-a", title: "Empty", description: "Empty", status: "draft", subject: "english", updatedAt: "2026-12-30T00:00:00Z" },
      "courses/course-a": { id: "course-a", orgId: "org-a", authorId: "teacher-a", title: "A2 Speaking", description: "Practice", status: "draft", subject: "english", updatedAt: "2026-12-30T00:00:00Z" },
      "courses/course-admin-own": { id: "course-admin-own", orgId: "org-a", authorId: "admin-a", submittedBy: "admin-a", title: "Self Course", description: "Test", status: "pending_approval", subject: "english", updatedAt: "2026-12-30T00:00:00Z" },
      "modules/mod-1": { id: "mod-1", courseId: "course-a", title: "Module 1", order: 1 },
      "lessons/les-1": { id: "les-1", moduleId: "mod-1", title: "Lesson 1", order: 1 },
    });

    // Cannot approve an unsubmitted draft course
    await assert.rejects(
      () => CourseApprovalService.reviewCourse({ uid: "admin-a", role: "teacher" }, "course-a", "approve", undefined, db),
      /pending approval/i,
    );

    await assert.rejects(
      () => CourseApprovalService.submitForApproval({ uid: "teacher-a", role: "teacher" }, "empty-course", undefined, undefined, db),
      /module/i,
    );

    const submitted = await CourseApprovalService.submitForApproval(
      { uid: "teacher-a", role: "teacher", email: "t@a.edu" },
      "course-a",
      "Ready for review",
      ["studio-obj-1"],
      db,
    );
    assert.equal(submitted.course.status, "pending_approval");
    assert.equal(submitted.approverTarget.approverType, "institution_admin");

    await assert.rejects(
      () => CourseApprovalService.reviewCourse({ uid: "admin-b", role: "teacher" }, "course-a", "approve", undefined, db),
      /Forbidden/i,
    );

    await assert.rejects(
      () => CourseApprovalService.reviewCourse({ uid: "admin-a", role: "teacher" }, "course-admin-own", "approve", undefined, db),
      /self-approval/i,
    );

    await assert.rejects(
      () => CourseApprovalService.reviewCourse({ uid: "admin-a", role: "teacher" }, "course-a", "request_changes", "no", db),
      /5 characters/i,
    );

    const changes = await CourseApprovalService.reviewCourse(
      { uid: "admin-a", role: "teacher" },
      "course-a",
      "request_changes",
      "Please add a speaking prompt to Lesson 1.",
      db,
    );
    assert.equal(changes.status, "changes_requested");

    // Re-submit after addressing changes, then approve
    const resubmitted = await CourseApprovalService.submitForApproval(
      { uid: "teacher-a", role: "teacher", email: "t@a.edu" },
      "course-a",
      "Added speaking prompt.",
      undefined,
      db,
    );
    assert.equal(resubmitted.course.status, "pending_approval");

    const approved = await CourseApprovalService.reviewCourse(
      { uid: "admin-a", role: "teacher" },
      "course-a",
      "approve",
      "Looks great!",
      db,
    );
    assert.equal(approved.status, "published");
  });
});
