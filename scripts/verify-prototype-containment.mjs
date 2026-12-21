import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const checks = [];

function requireText(file, text, expected) {
  if (!text.includes(expected)) throw new Error(`${file} is missing prototype-containment marker: ${expected}`);
  checks.push(`${file}: ${expected}`);
}

function forbidText(file, text, forbidden) {
  if (text.includes(forbidden)) throw new Error(`${file} still contains misleading prototype claim: ${forbidden}`);
  checks.push(`${file}: excludes ${forbidden}`);
}

const marketplace = read("apps/learn-web/app/marketplace/page.tsx");
const marketplacePublish = read("apps/learn-web/app/marketplace/publish/page.tsx");
const billing = read("apps/learn-web/app/teacher/billing/page.tsx");
const tutor = read("apps/learn-web/app/learn/components/AITutorWidget.tsx");
const campus = read("apps/learn-web/app/campus/page.tsx");
const studio = read("apps/learn-web/app/teacher/studio/page.tsx");
const chat = read("apps/learn-web/app/chat/page.tsx");

forbidText("apps/learn-web/app/marketplace/page.tsx", marketplace, "MarketplaceService");
forbidText("apps/learn-web/app/marketplace/page.tsx", marketplace, "purchaseCourse");
requireText("apps/learn-web/app/marketplace/page.tsx", marketplace, "transactions disabled");
forbidText("apps/learn-web/app/marketplace/publish/page.tsx", marketplacePublish, "Stripe Connect Ready");
forbidText("apps/learn-web/app/marketplace/publish/page.tsx", marketplacePublish, "List Course for Sale");
requireText("apps/learn-web/app/marketplace/publish/page.tsx", marketplacePublish, "Publishing disabled");

forbidText("apps/learn-web/app/teacher/billing/page.tsx", billing, "BillingService");
forbidText("apps/learn-web/app/teacher/billing/page.tsx", billing, "org_demo");
forbidText("apps/learn-web/app/teacher/billing/page.tsx", billing, "checkout.stripe.com/pay/demo_");
requireText("apps/learn-web/app/teacher/billing/page.tsx", billing, "Billing preview · no payment processing");

forbidText("apps/learn-web/app/learn/components/AITutorWidget.tsx", tutor, "setTimeout");
requireText("apps/learn-web/app/learn/components/AITutorWidget.tsx", tutor, "Not connected");
requireText("apps/learn-web/app/learn/components/AITutorWidget.tsx", tutor, "governed Learn Tutor server boundary");

forbidText("apps/learn-web/app/campus/page.tsx", campus, "Universidad Autónoma de Santo Domingo");
forbidText("apps/learn-web/app/campus/page.tsx", campus, "Accredited Institution");
forbidText("apps/learn-web/app/campus/page.tsx", campus, "Institutional Single Sign-On");
forbidText("apps/learn-web/app/campus/page.tsx", campus, "Active Entitlement");
requireText("apps/learn-web/app/campus/page.tsx", campus, "Representative institutional shell prototype");
requireText("apps/learn-web/app/campus/page.tsx", campus, "not connected to a real institution");

forbidText("apps/learn-web/app/teacher/studio/page.tsx", studio, "created and registered to Studio catalog");
forbidText("apps/learn-web/app/teacher/studio/page.tsx", studio, "Register a persistent semantic identifier");
forbidText("apps/learn-web/app/teacher/studio/page.tsx", studio, "createKnowledgeObjectDraft");
requireText("apps/learn-web/app/teacher/studio/page.tsx", studio, "Single Governed Authoring Boundary");
requireText("apps/learn-web/app/teacher/studio/page.tsx", studio, "/api/studio/published");
requireText("apps/learn-web/app/teacher/studio/page.tsx", studio, "A1–C2");

requireText("apps/learn-web/app/chat/page.tsx", chat, 'redirect("/coach")');
forbidText("apps/learn-web/app/chat/page.tsx", chat, "ConversationWindow");


const adminPhonetics = read("apps/admin-portal/app/analytics/phonetics/page.tsx");
const adminFieldPilot = read("apps/admin-portal/app/analytics/field-pilot/page.tsx");
const insightReports = read("apps/insight-web/app/reports/page.tsx");
const teacherAssignments = read("apps/learn-web/app/teacher/assignments/page.tsx");
const learnerAssignments = read("apps/learn-web/app/learn/assignments/page.tsx");
const backendBarrel = read("packages/backend/src/index.ts");
const mobileLearn = read("apps/mobile/app/(student)/learn.tsx");
const mobileRecorder = read("apps/mobile/src/components/SpokenEvidenceRecorder.tsx");
const mobileCoach = read("apps/mobile/app/(student)/coach.tsx");
const mobilePlacement = read("apps/mobile/app/(student)/placement.tsx");
const mobileOfflineEngine = read("packages/backend/src/offline-sync-engine.ts");

forbidText("apps/admin-portal/app/analytics/phonetics/page.tsx", adminPhonetics, "InstitutionalAnalyticsService");
requireText("apps/admin-portal/app/analytics/phonetics/page.tsx", adminPhonetics, "not connected to verified institutional data");
forbidText("apps/admin-portal/app/analytics/field-pilot/page.tsx", adminFieldPilot, "FieldTelemetryService");
requireText("apps/admin-portal/app/analytics/field-pilot/page.tsx", adminFieldPilot, "No verified live field telemetry");
forbidText("apps/insight-web/app/reports/page.tsx", insightReports, "InstitutionalAnalyticsService");
forbidText("apps/insight-web/app/reports/page.tsx", insightReports, "Export Report Data");
requireText("apps/insight-web/app/reports/page.tsx", insightReports, "Exports temporarily disabled");
forbidText("apps/learn-web/app/teacher/assignments/page.tsx", teacherAssignments, "AssignmentService");
requireText("apps/learn-web/app/teacher/assignments/page.tsx", teacherAssignments, "/api/learn/classroom");
forbidText("apps/learn-web/app/learn/assignments/page.tsx", learnerAssignments, "AssignmentService");
requireText("apps/learn-web/app/learn/assignments/page.tsx", learnerAssignments, "student-assignments");
forbidText("packages/backend/src/index.ts", backendBarrel, 'export * from "./assignment.service"');
forbidText("packages/backend/src/index.ts", backendBarrel, 'export * from "./institutional-analytics.service"');
forbidText("packages/backend/src/index.ts", backendBarrel, 'export * from "./field-telemetry.service"');
forbidText("packages/backend/src/index.ts", backendBarrel, 'export * from "./offline-sync-engine"');
forbidText("apps/mobile/app/(student)/learn.tsx", mobileLearn, "Completed & Synced");
requireText("apps/mobile/app/(student)/learn.tsx", mobileLearn, "Mobile progress saving is not connected");
requireText("apps/mobile/src/components/SpokenEvidenceRecorder.tsx", mobileRecorder, "Recording unavailable in this prototype");
forbidText("packages/backend/src/offline-sync-engine.ts", mobileOfflineEngine, 'item.syncStatus = "synced"');
forbidText("apps/mobile/app/(student)/coach.tsx", mobileCoach, "ProgressService");
forbidText("apps/mobile/app/(student)/coach.tsx", mobileCoach, "score: 86");
requireText("apps/mobile/app/(student)/coach.tsx", mobileCoach, "<SpokenEvidenceRecorder disabled />");
requireText("apps/mobile/app/(student)/coach.tsx", mobileCoach, "Native Coach evaluation is not connected");
requireText("apps/mobile/app/(student)/placement.tsx", mobilePlacement, "<SpokenEvidenceRecorder disabled />");
requireText("apps/mobile/app/(student)/placement.tsx", mobilePlacement, "No CEFR level will be assigned");
forbidText("apps/mobile/app/(student)/placement.tsx", mobilePlacement, 'setEvaluatedCefr("A1")');

console.log(`Prototype containment verification passed (${checks.length} checks).`);
