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


---

## Security re-audit and revised delivery sequence — 2026-12-21

**Decision:** All organization invitation redemption requires a verified Firebase email, including student signup/bootstrap. This is a platform-wide policy, not a rule limited to the Admin invitation screen.

### Main-branch reconciliation

- Merged the current `main` state into this review branch after confirming GitHub's synthetic PR merge had no conflicts. The branch is now based on the latest Main security changes; no implementation work was copied onto a duplicate branch.
- Reconciled Phase B with Main's `resolveCoreActorAccessContext` and account bootstrap work.
- The branch is now up to date with `main` at the time of this entry. Re-check the base SHA before merge because Main can continue moving.

### Security changes implemented on this branch

- Core institutional management now uses `resolveCoreActorAccessContext` as its authorization foundation and independently verifies that the organization and membership are active.
- An `owner` membership must match `organizations/{orgId}.ownerId`; a canonical owner cannot be represented as a non-owner member. Ordinary role changes cannot create or transfer ownership.
- Platform Admin's delegated organization-role mutation no longer accepts owner grants and refuses to mutate the canonical owner's membership. Owner transfer remains a separate, explicitly audited Core operation to be designed before it is exposed.
- The Main account-bootstrap student invitation path now delegates to `CoreInstitutionalManagementService.redeemInvitation`. The duplicate bootstrap redemption transaction has been removed.
- The single Core redemption workflow verifies Firebase `emailVerified`, exact account/invitation email match, invitation expiry and single use; rejects suspended/inactive accounts and organizations; rejects existing membership/index records rather than overwriting or reactivating them; and writes the membership, index, teacher entitlement (when applicable), invitation consumption and audit event together.
- Firestore rules now require an active user document, active organization and active membership for organization/course access. Organization-owner reads also require the canonical active membership. The institutional client-write denials remain in place.
- Both Learn and Admin institutional API adapters now use bounded Zod request validation with a 16 KiB payload ceiling. Authorization and inactive-resource denials map to 403 responses.
- Platform super-admin capabilities are derived from the verified custom claim, not a Firestore user-profile role.
- Added regression coverage for unverified direct redemption and signup/bootstrap bypass, suspended user accounts, canonical owner mismatch and suspended-organization invitation redemption.
- Expanded Firestore tenant-isolation tests to seed active user records and prove that suspended users and suspended organizations cannot access tenant course data.

### Validation corrections

The first post-reconciliation CI attempt exposed two test/quality issues:
- The institutional lifecycle test inserted a suspended fourth member but asserted that the snapshot contained only three. The assertion now expects all four members and their status values; suspended records remain visible to authorized administrators for governance.
- The new integration test produced two lint warnings treated as errors. The unused organization result is now asserted, and `FIREBASE_AUTH_EMULATOR_HOST` is declared in Turbo's pass-through environment.

These corrections are committed. The latest CI and deployment-validation runs must finish successfully before this branch can be marked review-ready. Do not infer a pass from earlier commits or from successful unrelated jobs.

### Revised sequence and gates

| Order | Work | Exit gate |
|---|---|---|
| 0 | Main reconciliation and security-policy ratification | Verified-email policy is explicit; branch is based on current Main; no merge conflict |
| 1 | Phase B security hardening and regression validation | Auth + Firestore emulator tests, Firestore rules tests, Zod boundary checks, super-admin claim tests and full CI pass |
| 2 | Phase B institution-workspace completion | Search/filter/pagination, richer member identity, bulk roster import and an authorized audit-event timeline are implemented and tested |
| 3 | Phase C Learn workflow completion | Teacher grading UI, class-roster maintenance, emulator lifecycle/idempotency tests and required production indexes are verified |
| 4 | Phase D Insight completion | Metric definitions/provenance are approved; materialized progression/retention aggregates are validated; privacy thresholds and exports are tested |
| 5 | Phase E offline completion | Durable native queue, idempotent Core acknowledgement, retry/permanent-failure behavior and interruption recovery pass device/emulator tests |
| 6 | Phase F enforcement and release readiness | Static architecture checks, unit tests, Firestore/Auth emulators, browser journeys, native typecheck and all app builds pass on the same final head |
| 7 | Controlled rollout preparation | Migration/backfill plan, environment/origin review, deployment validation, monitoring and rollback procedure are approved; only then consider production rollout |

### Phase status after re-evaluation

- **Phase A:** remains complete for the audited production-facing routes. Do not re-enable contained prototype features without their real persistence/evaluation contracts.
- **Phase B:** security implementation is substantially hardened, but it is not complete until the current CI passes and the remaining Admin workspace capabilities are delivered.
- **Phase C:** remains partially complete. Do not begin Phase D implementation that depends on unverified Learn evidence semantics until Phase C's lifecycle and authorization tests pass.
- **Phase D:** remains partially complete. Do not present event observations as learner proficiency or retention.
- **Phase E:** remains partially complete. Native offline progress stays disabled until durable storage and Core acknowledgement are real.
- **Phase F:** remains in progress until every required CI gate passes on one immutable final commit.
- **Production:** no Firestore migration/backfill or production deployment has been performed. This sequence does not authorize either action.

**Execution rule:** Work may proceed within the current phase when its prerequisites are met. Do not start the next phase merely because the current code has been committed; require its stated exit gate.


## Main UI/UX remediation reconciliation — 2026-12-21

Main advanced again through the ecosystem UI/UX remediation and related merges after the first synchronization. The review branch was re-audited and synchronized a second time against Main at `010bd105a317614c470543319de2787840e4faa3`.

- Merge commit: `6e8edca4698ac821acfc757b1677b123fceaa1a3`.
- Merge tree was based on the current Main tree and then reapplied the 52 files changed by this Phase A–F branch.
- The six overlapping UI files were intentionally resolved in favor of this branch's safety-preserving implementations:
  - Admin field-pilot and phonetics pages remain unavailable-state screens. Main's new versions reintroduced the demonstration telemetry/analytics services.
  - Insight home and reports retain the branch's evidence-observation semantics and disabled export boundary. Main's report page reintroduced the legacy analytics service.
  - Learn learner/teacher assignment pages retain the authenticated Learn classroom API and durable assignment service. Main's versions reintroduced the legacy in-memory AssignmentService.
- Main's UI/UX, localization, PWA, responsive-shell and mobile improvements were retained for the other non-overlapping files.
- The merged branch compares as 147 commits ahead and 0 behind Main at the time of this entry. Re-fetch Main before merge because it may advance again.
- GitHub reports the PR mergeable, with required validation still blocking merge. No CI pass is claimed for this merge commit yet.

The six preserved pages can receive the newer visual treatment later, but only by adapting the new presentation to the existing safe data/API contracts. Do not restore mock analytics, direct prototype services, or the in-memory assignment path to recover visual parity.


### Additional authorization hardening after the second Main sync

A second pass found that centralizing authorization was not enough unless the resolver and every privileged boundary enforced the same account/tenant state.

- `resolveCoreActorAccessContext` now treats a missing Core user profile as uninitialized/inactive, filters suspended/inactive organizations, and rejects both forms of owner mismatch: an `owner` member whose UID is not `organizations/{orgId}.ownerId`, and a canonical owner whose member role is not `owner`.
- Inactive or uninitialized accounts no longer retain platform/admin/reviewer/assessor/Studio claim-derived capabilities or a primary organization context, even if an old custom claim remains in the ID token.
- Platform super-admin API boundaries now require both the verified custom claim and an existing active Core user profile.
- Core organization creation requires an initialized active user profile. Invitation redemption remains the controlled exception for a new signup: it verifies Firebase email and then lets bootstrap create the Core profile.
- Member-role changes revalidate the actor account, actor membership, organization status, canonical owner, target account/member and membership-index consistency inside the Firestore transaction. They cannot demote the owner, grant admin from an admin actor, or reactivate an inactive member/account.
- Platform-admin role grants now validate the target organization, user, membership and index before changing Firebase claims/profile records; they reject suspended organizations/accounts, owner mutations and inconsistent membership indexes.
- Invitation redemption no longer reactivates a previously suspended Learn teacher entitlement.
- Unit/emulator coverage now includes uninitialized identities, suspended platform super-admin claims, inactive organizations, canonical owner mismatches, suspended teacher entitlements and suspended-account organization creation.

These checks are part of Phase B's security exit gate. A successful static inspection is not a substitute for the pending Auth/Firestore emulator and full CI results.
