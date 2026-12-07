export * from "./firebase";
export * from "./auth.service";
export * from "./organization.service";
export * from "./course.service";
export * from "./course-builder.service";
export * from "./progress.service";
export * from "./ai-generator.service";
export * from "./analytics.service";
export * from "./offline-db";
export * from "./offline-sync.service";
export * from "./admin.service";
export * from "./ecosystem.service";
export * from "./telemetry.service";
export * from "./learner-model.service";
export * from "./linguistic-intelligence.service";
export * from "./coach-linguistic-adapter.service";
export * from "./coach-linguistic-pipeline.service";
export * from "./linguistic-pattern-aggregator.service";
export * from "./dominican-corpus-catalog.service";
export * from "./teach.service";
export * from "./teach-catalog";
export * from "./teach-mind.service";
export * from "./teach-credential";
export * from "./teach-course-content";
export * from "./curriculum/a1";
export * from "./coach-a1.service";
export * from "./teach-t1.service";
export * from "./curriculum/a2";
export * from "./capstone-a2.service";
export * from "./curriculum/b1";
export * from "./curriculum/b2";
export * from "./curriculum/c1";
export * from "./curriculum/c2";
export * from "./coach-catalog";
export * from "./institutional-analytics.service";
export * from "./assignment.service";
export * from "./roster-import.service";
export * from "./studio-authoring.service";
export * from "./offline-sync-engine";
export * from "./field-telemetry.service";
export * from "./curriculum/specialized-tracks";
export * from "./curriculum/multi-l1-profiles";
export * from "./mind-recommendation.service";
export * from "./coach-cascaded-runtime.service";
export * from "./user.service";
export * from "./subscription.service";

// Server-only capabilities intentionally do not belong in this browser-safe
// barrel. Import them through their explicit server subpaths from API routes or
// other server modules so Firebase Admin / Google Cloud code cannot leak into
// Client Component dependency graphs.
//
// Prototype commerce/billing/quota stubs are also intentionally excluded.
// Trusted subscription, entitlement, payment and AI-quota decisions must be
// implemented behind authenticated server-owned Core boundaries before they
// can return to a supported package surface.
