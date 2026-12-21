# Shared Services and Capability Reconciliation — Implementation Log

**Date:** 2026-12-16  
**Branch:** `docs/ecosystem-product-boundary-spec`  
**Pull request:** #145 (draft; not merged)  
**Scope:** Phases A–F from the repository-backed audit  
**Deployment:** None. Changes are committed to the review branch only.

## Phase A — Containment

**Implemented**
- Replaced Admin phonetics and field-pilot demo dashboards with explicit unavailable states. No hard-coded values are presented as institutional data.
- Disabled the Insight demo-backed report catalogue and CSV export.
- Removed the in-memory `AssignmentService`, `InstitutionalAnalyticsService`, `FieldTelemetryService`, and native `OfflineSyncEngine` from the browser-safe backend root barrel.
- Replaced the native mobile screen's false "saved/synced" claims with an explicit notice that progress is not persisted. The completion action no longer marks the lesson complete.
- Disabled the native Learn screen's simulated audio recorder while the real recording/persistence path is unavailable; the recorder now states that recording is unavailable in this prototype instead of reporting mock audio as ready for phonemic analysis.
- Extended `verify-prototype-containment.mjs` to enforce that disabled recorder state.
- Contained additional native mobile prototype claims: Coach no longer generates a sample pronunciation score or writes progress under a fixed learner ID; Diagnostic no longer assigns a CEFR level from mock audio. Both screens disable the shared recorder and explain that the real assessment path is unavailable.
- Extended `verify-prototype-containment.mjs` to reject those simulated Coach and Diagnostic outcomes.
- Added containment checks to `verify-prototype-containment.mjs`.

**Status:** Containment complete for the audited production-facing routes. Legacy prototype files remain in the repository but are not exposed through the shared root barrel or those product screens.

## Phase B — Core institutional authority

**Implemented**
- Added `CoreInstitutionalManagementService` under `packages/backend/src/core/institutional-management.server.ts`.
- Added authenticated API adapters in Learn and Admin at `/api/core/institutional`, both delegating to the same Core implementation.
- Migrated `OrganizationService` create-organization, create-invitation, redeem-invitation, revoke-invitation, and member-role mutation methods to the authenticated API. Read-only membership and invitation queries remain client-readable under Firestore rules.
- Added Core-managed organization cohorts with create/update/archive and learner add/remove operations. Records are explicitly marked `core_admin_organization_cohort`.
- Added verified-email enforcement for invitation redemption, organization slug uniqueness reservation, role restrictions, and organization audit events.
- Tightened Firestore rules so browser clients cannot create/update/delete organizations, memberships, membership indexes, or invitations. Organization cohort records are server-write-only.
- Added `verify:core-institutional-boundary`.

**Additional Phase B work completed**
- Added an authorized Core management snapshot read. It returns the organization profile, member roles/status, invitation lifecycle state, organization cohorts and cohort membership through one server-owned read contract.
- The snapshot rejects non-owner/admin actors, inactive/suspended organization records, and inactive memberships. The shared membership resolver now checks organization and member status before authorizing institutional operations.
- Added an Admin institution-workspace directory scoped to the signed-in user's owner/admin memberships.
- Added an organization-scoped Admin workspace for member-role changes, invitation creation/revocation, organization cohort creation/archive/reactivation, and learner cohort membership. Mutations use the authenticated Admin API adapter and delegate to Core.
- Added Auth + Firestore emulator integration coverage for organization creation, verified invitation redemption, single-use invitations, owner/admin role restrictions, cohort membership, cross-tenant denial, and suspended-organization denial.
- Added the emulator test to CI and extended the Core institutional boundary verifier to cover the new read API, UI entry points, domain distinction, and lifecycle test.

**Limitations**
- The Admin UI is a first functional vertical slice, not a complete institution-management product: directory search/filter/pagination, bulk import, richer member identity display, and audit-event timeline remain future work.
- The current workspace exposes organization cohorts, not Learn instructional classes. Learn class roster and assignment operations remain owned by Learn.
- Existing Firestore data has not been migrated or backfilled. Core Admin SDK operations bypass Firestore client rules as intended.
- Emulator tests are now wired into CI, but their first result on the current branch head is still pending.

## Phase C — Durable Learn assignments

**Implemented**
- Added `LearnClassV1` and `LearnClassMemberV1` contracts. Learn classes are separate from Core/Admin organization cohorts.
- Added `LearnAssignmentService` with Firestore-backed classes, assignments, submissions, and teacher grades.
- Class creation verifies exact-course educator authorization, current student organization membership, and active course enrollment.
- Assignment creation/publishing is class-scoped and teacher-authorized. Student submissions require active Learn class membership, active organization student membership, and active course enrollment.
- Submission and grading events append canonical learning evidence through Core's `FirestoreLearningEvidenceRepository`.
- No fabricated Mind evaluation or score is generated. AI evaluation remains a future Mind integration.
- Added authenticated Learn classroom GET/POST endpoints.
- Replaced the contained pages with a basic teacher class/assignment creation and publishing UI and learner assignment/submission UI.
- Added `verify:learn-assignment-boundary`.

**Limitations**
- The teacher UI does not yet expose the grading workflow, although the authenticated grading endpoint is implemented.
- Class membership is established during class creation; separate add/remove class-roster UI operations are not yet implemented.
- Audio submission accepts only HTTPS media references; the full signed-upload workflow is not part of this phase.
- Production Firestore indexes and emulator-backed lifecycle tests still need validation.

## Phase D — Insight analytics

**Implemented**
- Versioned the organization analytics response with metric definition version `1.0.0` and explicit `organization` scope.
- Renamed CEFR outputs to `cefrEvidenceObservations`; they are event observations, not a learner proficiency distribution.
- Renamed transfer metrics to `topTransferPatternObservations`.
- Bounded evidence reads to 500 records plus one sentinel record, and report truncation explicitly.
- Enforced a minimum organization size of five active student members and suppresses individual metric cells with fewer than five observations.
- Updated the Insight UI to explain sample semantics and observation-based metrics.
- Replaced the legacy fabricated cohort progression fallback with a fail-closed error.
- Kept unvalidated report exports disabled.
- Added `verify:insight-metric-contract`.

**Limitations**
- A durable, materialized cohort progression projection has not been implemented. CEFR velocity, retention, and early-warning metrics remain unavailable until their source definitions and evidence basis are validated.
- The current API computes bounded organization-level observations on request; it is not yet a scalable scheduled aggregation pipeline.
- Insight report generation and export authorization remain disabled pending the full metric and provenance model.

## Phase E — Shared offline protocols

**Implemented**
- Consolidated Learn and Coach offline evidence POST logic into `handleOfflineEvidencePost` in Core. Product route adapters pass only the explicit product identity.
- Added Dexie schema version 4 fields for pending/failed sync status, attempts, permanent rejection, and HTTP error status.
- Corrected the progress sync path so permanent 4xx rejections are not marked as synchronized.
- Retryable failures remain pending; permanently rejected or exhausted records are reported separately through `getFailedSyncCount`.
- Changed the native prototype engine so it cannot mark any item as synced without Core acknowledgement.
- Added `verify:offline-evidence-protocol`.

**Limitations**
- Native mobile durable offline queue and Core-acknowledged synchronization are not implemented. The mobile progress action remains explicitly disabled rather than pretending to save data.
- Web/Coach local queue behavior still requires emulator/browser end-to-end tests for retries, idempotency, audio upload lifecycle, and device/tab interruption.
- Existing local failed records from prior application versions may need a migration/recovery UI.

## Phase F — Automated enforcement

**Implemented**
Added these checks and included them in `verify:local`:
- `verify:prototype-containment`
- `verify:core-institutional-boundary`
- `verify:learn-assignment-boundary`
- `verify:insight-metric-contract`
- `verify:offline-evidence-protocol`
- Added a dedicated CI job to typecheck the native Expo mobile app, which was not included in the existing eight-app web build matrix.

These checks enforce the known ownership and maturity invariants at repository level. They are static source checks, not a replacement for runtime integration, authorization, Firestore emulator, or UI tests.

## Validation status

- Repository writes and current branch source were checked after each major addition. A source-level reconciliation check passed all 11 targeted Phase A/B assertions.
- Latest branch head at the time of this update: `2937b1fd43302796a99c19e55d2b4bbf4a21cf23`.
- GitHub Actions CI run #1488 is in progress; Product Deployment Validation run #1493 is queued. No passing CI result is claimed until both relevant workflows finish.
- The new Core institutional management Auth + Firestore emulator lifecycle test is included in CI but has not yet produced a result for the current head.
- No production deployment or database migration has been performed.

## Remaining engineering work before calling these phases production-ready

1. Run the full CI pipeline against the final branch head and fix every failure.
2. Add Firestore emulator tests for organization creation, invitation redemption/revocation, role changes, cohort isolation, and audit writes.
3. Add Firestore emulator tests for Learn class authorization, enrollment checks, assignment lifecycle, resubmission idempotency, and grading.
4. Add a teacher grading UI and class-roster maintenance actions.
5. Build the approved Insight materialized aggregation pipeline and validated cohort progression metrics.
6. Implement durable native mobile storage and acknowledged synchronization before re-enabling mobile progress saving.
7. Review deployment environment routing and cross-product origins for the new institutional endpoints before production rollout.
