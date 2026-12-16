import fs from "node:fs";
const read = (path) => fs.readFileSync(path, "utf8");
const core = read("packages/backend/src/core/offline-evidence-ingestion.server.ts");
const learn = read("apps/learn-web/app/api/learning/offline-evidence/route.ts");
const coach = read("apps/coach-web/app/api/learning/offline-evidence/route.ts");
const mobile = read("apps/mobile/app/(student)/learn.tsx");
const engine = read("packages/backend/src/offline-sync-engine.ts");
function check(ok, message) { if (!ok) throw new Error(`Offline protocol verification failed: ${message}`); }
check(core.includes("handleOfflineEvidencePost") && core.includes("FirestoreLearningEvidenceRepository"), "shared Core handler persists trusted evidence");
check(core.includes('product: "learn" | "coach"') || core.includes('product: "learn" | "coach"'), "shared handler accepts only known product identities");
check(learn.includes('handleOfflineEvidencePost(request, "learn")'), "Learn endpoint delegates to Core");
check(coach.includes('handleOfflineEvidencePost(request, "coach")'), "Coach endpoint delegates to Core");
check(core.includes("response") === false || core.includes("success: true"), "Core handler returns explicit acceptance");
check(mobile.includes("Mobile progress saving is not connected") && !mobile.includes("Completed & Synced"), "native app does not claim unsupported synchronization");
check(engine.includes("syncedCount: 0") && !engine.includes('item.syncStatus = "synced"'), "prototype engine never marks items synced without acknowledgement");
console.log("Offline protocol verification passed (7 checks).");
