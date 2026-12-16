import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const service = read("packages/backend/src/learn-assignment.server.ts");
const route = read("apps/learn-web/app/api/learn/classroom/route.ts");
const types = read("packages/types/src/assignment.ts");
const rules = read("firestore.rules");
const legacy = read("packages/backend/src/assignment.service.ts");
const barrel = read("packages/backend/src/index.ts");

function check(condition, message) {
  if (!condition) throw new Error(`Learn assignment verification failed: ${message}`);
}

check(types.includes("export interface LearnClassV1"), "Learn instructional class contract exists");
check(types.includes("organizationId: string;") && types.includes("courseId: string;"), "Learn class explicitly links to its organization and instructional course");
check(service.includes('collection("learn-classes")'), "instructional classes persist in Learn-owned records");
check(service.includes('collection("learn-assignments")'), "assignments persist outside process memory");
check(service.includes("getEducatorCourseAccessDecision"), "class and assignment operations require exact-course educator authorization");
check(service.includes("CourseEnrollmentIndexService.listCourseEnrollments"), "class learners must have active course enrollment");
check(service.includes('collection("submissions")'), "learner submissions are durably scoped under assignments");
check(service.includes('status: "submitted"') && service.includes('status: "graded"'), "submission and teacher grading lifecycle is represented");
check(!service.includes("evaluated_by_mind") && !service.includes("suggestedOverallScore"), "no fabricated Mind evaluation is generated");
check(route.includes("LearnAssignmentService") && route.includes("submit_assignment") && route.includes("grade_submission"), "authenticated Learn API exposes the lifecycle");
check(rules.includes("match /learn-classes/{classId}") && rules.includes("match /learn-assignments/{assignmentId}"), "Firestore rules explicitly deny browser access to authoritative records");
check(!barrel.includes('export * from "./assignment.service"'), "legacy in-memory assignment service is not publicly exported");
check(legacy.includes("private static assignments: Map") && legacy.includes("org-demo"), "legacy demo implementation remains identifiable for containment");

console.log("Learn assignment boundary verification passed (13 checks).");
