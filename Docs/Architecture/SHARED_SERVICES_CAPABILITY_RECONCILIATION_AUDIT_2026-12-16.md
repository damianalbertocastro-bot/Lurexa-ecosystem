# Shared Services and Capability Reconciliation Audit

**Status:** Repository-backed audit; findings require implementation sequencing  
**Audit date:** 2026-12-16  
**Repository baseline inspected:** `main` at `b3e5112cf23349da294640bd768488c8efae65d3`  
**Architecture decisions:** Product-owner clarifications recorded in Section 19 of the ecosystem product-boundary specification  
**Scope:** Shared platform services, Core/Mind boundaries, product-owned workflows, duplication, maturity, and migration priorities  
**Runtime changes:** None. This document records findings and recommendations; it does not claim that the proposed migrations are implemented.

---

## 1. Executive assessment

Lurexa already has meaningful shared foundations. The repository contains a governed backend package, canonical cross-product types, product configuration, design tokens, shared UI and internationalization, server-only Core/Mind modules, trusted learner-evidence persistence, entitlement/billing services, offline Learn/Coach synchronization, a calendar booking bridge, and several architecture verification scripts.

The main problem is not a lack of shared packages. It is uneven maturity and ownership enforcement inside the existing shared implementation package and product surfaces.

The audit identifies four immediate concerns:

1. **Demo analytics are still wired into visible Admin and Insight screens.** `InstitutionalAnalyticsService` and `FieldTelemetryService` return hard-coded values, and active pages import them as if they were real reports. A separate `InsightAnalyticsService` also contains hard-coded metrics and a fabricated fallback cohort size.
2. **Learn's assignment experience is backed by an in-memory demo service.** `AssignmentService` stores assignments and submissions in process-local `Map` objects, seeds a demo assignment/submission, and the active Learn teacher/student pages hard-code demo organization/course/class identifiers. This is not a durable instructional assignment system.
3. **Offline implementations are not equivalent.** Learn/Coach use a Dexie-backed queue and authenticated server synchronization. The native mobile path uses an in-memory `OfflineSyncEngine` whose reconciliation method marks queued items as synced without a Core acknowledgement. The two paths must not be represented as the same maturity level.
4. **Institutional membership mutations are still exposed through a browser Firestore service.** Firestore rules constrain the current operations, but the canonical organization/membership/cohort domain should be governed through Core-owned APIs and Admin workflows rather than growing as a collection of direct client mutations.

These findings do not invalidate the Core/Mind direction. They show where the implementation must be brought into line with the agreed ownership model before further feature expansion.

## 2. Audit method and evidence standard

The audit inspected repository documentation, package metadata, backend service modules, active product routes/pages, Firestore rules, and existing architecture verification scripts.

Classification terms:

- **Implemented:** a concrete code path exists and its responsibilities can be identified.
- **Implemented with boundary concerns:** functionality exists, but its current location, callers, authority boundary, or product ownership needs reconciliation.
- **Prototype / demo:** hard-coded, in-memory, simulated, or otherwise unsuitable as authoritative production state.
- **Contract / architecture only:** interfaces or policy exist, but a complete runtime capability was not established by this audit.
- **Not located:** no supported implementation was identified in the inspected source paths/search results. This is not a claim that no experimental code exists anywhere in the repository.

A page, class, service name, or architecture document is not by itself proof of production readiness.

## 3. Capability ownership and disposition matrix

| Capability | Authoritative owner | Current repository evidence | Disposition |
|---|---|---|---|
| Authentication provider session | Core identity policy; product clients use the shared Firebase Auth session adapter | `AuthService` wraps Firebase client sign-in/session functions; server routes verify ID tokens through Core/backend services | **Keep shared.** Do not create one login system per product. Keep client sign-in separate from server authorization. |
| Authorization and protected access | Core | `CoursePlatformService.authenticate`, `PlatformAdminService`, capability authorization and server-only Core routes | **Centralize immediately.** One policy/decision authority; product routes may adapt HTTP responses but must not invent permission rules. |
| Organization, membership, roles, organization cohorts | Core domain, operated through Admin/Campus | `OrganizationService` performs browser Firestore writes; Firestore rules constrain membership/owner/invitation mutations; membership records and lookup index exist | **Centralize mutation workflows behind Core APIs.** Admin owns institutional UX; Campus presents the workspace. Keep organization cohorts distinct from Learn classes. |
| Product entitlements, subscriptions, billing, usage | Core | Server-owned subscription, billing provider/webhook, reconciliation, quota and business-usage modules; Admin billing routes | **Keep centralized in Core.** Product billing pages may own product-specific purchase presentation, not entitlement truth. |
| Learner identity, evidence, learner context and trusted persistence | Core | `learner-model.service.ts`, `learner-firestore.server.ts`, `learner-context.server.ts`, learner contracts and verification scripts | **Preserve and strengthen.** Do not create a new learner database or move persistence into Mind/products. |
| Interpretation, recommendations, tutoring/coaching intelligence | Mind | Mind interpretation pipeline and provider gateways are present behind server-side boundaries | **Keep Mind-owned.** It interprets authorized evidence; Core remains responsible for authorization and persistence. |
| Instructional courses, Learn classes, assignments, submissions, assessments and grading | Learn | Learn Teacher Workspace pages exist; `AssignmentService` is currently in-memory/demo-backed | **Keep Learn-owned; replace the demo implementation with durable Learn/Core APIs.** Campus must not own this workflow. |
| Educator professional development and educator-as-learner records | Teach | Teach application and server-owned educator/course/review modules | **Keep Teach-owned.** Do not move student instructional classes or assignments into Teach. |
| Institutional learning analytics and reporting | Insight | Authenticated `apps/insight-web/app/api/analytics/route.ts` reads Core Firestore data; older demo services remain wired into reports | **Insight owns learning analytics.** Replace demo paths and formalize approved evidence/insight aggregation contracts. |
| Platform-operational projections | Core | `PlatformAdminService` provides a trusted Admin projection and explicitly returns unavailable metrics as null | **Keep Core-owned.** Admin/Campus consume operational projections; do not turn Core operational metrics into a second learning analytics engine. |
| Scheduling and calendar provider bridge | Core | `calendar-sync.service.ts` plus authenticated Learn/Admin routes, transactional booking and calendar integration | **Keep Core-owned.** Preserve product-specific booking/administration UX. Split internal modules only when bounded contexts and contracts justify it. |
| Notifications (email, SMS, push) | Core delivery infrastructure; products own intent/content | Firebase Cloud Messaging appears as future stack direction; no mature shared notification service was located | **Defer.** Do not create a generic notification package before delivery, preference, consent, retry and audit contracts are defined. |
| File/media storage and upload authorization | Core storage boundary; products own media metadata and workflow | R2 server adapter and authenticated spoken-evidence presigned-upload route exist | **Keep provider access server-side.** Defer a generic multi-product media service until another real product use case requires it. |
| Offline queue and synchronization trust | Core owns sync protocol/acceptance; Learn owns learning offline UX and local queue policy | Learn/Coach use Dexie-backed queue and authenticated endpoints; mobile uses a separate in-memory engine | **Consolidate the protocol, not the product UX.** Mobile's current path must not claim durable successful synchronization. |
| Shared UI, design tokens, localization, technical configuration | Shared experience infrastructure | `@lurexa/ui`, `@lurexa/tokens`, `@lurexa/i18n`, `@lurexa/config`, `@lurexa/utils` | **Keep centralized and neutral.** Do not put product-domain authority or privileged persistence in these packages. |
| Shared contracts and product/service SDK | Shared contract layer | `@lurexa/types` and `@lurexa/sdk` | **Keep contract-only.** No privileged writes, entitlement decisions or provider secrets. |
| Operational telemetry and audit | Core platform infrastructure | `TelemetryService` emits structured JSON logs with metadata redaction; Core Admin projection currently reports error rate unavailable | **Centralize event contract and operational projection.** Product code owns event meaning; Core owns platform-operational aggregation. |
| Search/indexing | Shared infrastructure only if multiple products need a common index; each domain owns searchable records and visibility | No canonical cross-product search service was located in this audit | **Defer.** Do not centralize domain search semantics or permissions. |
| Studio authoring and publishing | Studio | Studio app and authoring/knowledge-object modules exist | **Keep Studio-owned.** Shared storage and content contracts do not make Studio's authoring workflow a Core feature. |

## 4. High-priority findings

### 4.1 P0 — Demo analytics are active in product surfaces

**Evidence**

- `packages/backend/src/institutional-analytics.service.ts` returns fixed cohort totals, CEFR distribution, L1 distribution, speaking minutes, phoneme counts, risk profiles and assignment SLA values.
- `apps/admin-portal/app/analytics/phonetics/page.tsx` calls `InstitutionalAnalyticsService.getCohortAnalytics()` directly in a Client Component.
- `apps/insight-web/app/reports/page.tsx` calls the same service with a fixed `uasd-santo-domingo` identifier and exports the resulting data as a report.
- `packages/backend/src/field-telemetry.service.ts` returns fixed pilot/network/offline metrics.
- `apps/admin-portal/app/analytics/field-pilot/page.tsx` calls `FieldTelemetryService.getDominicanFieldTelemetry()` directly.
- `packages/backend/src/insight-analytics.server.ts` contains hard-coded CEFR distribution and performance values, including `learnersSnapshot.size || 45`. No active caller was located for this service during the audit.
- In contrast, `packages/backend/src/analytics.service.ts` is a deprecated compatibility facade that fails closed, and `PlatformAdminService` explicitly returns null for unavailable operational metrics.

**Risk**

These screens can present invented values as institutional performance, compliance evidence, field-pilot telemetry or learner outcomes. Exporting the data increases the risk because it can leave the application and be treated as a real institutional record.

**Required action**

1. Disable or clearly contain the demo-backed pages and CSV export before they are presented as live reporting.
2. Remove demo services from active production-facing paths; preserve sample data only in explicit fixtures/story/demo routes.
3. Route learning analytics through Insight's authenticated server API and approved Core/Mind projections.
4. Route platform-operational metrics through Core-owned operational projections.
5. Add a regression test that rejects hard-coded metric fallbacks and demo-service imports from production analytics routes/pages.

Do not replace these values with estimated or AI-generated numbers. An unavailable metric must remain unavailable.

### 4.2 P0 — Learn assignment pages are backed by process-local demo state

**Evidence**

- `packages/backend/src/assignment.service.ts` stores assignments and submissions in static in-memory `Map` objects.
- The service seeds a sample assignment and a sample student submission at module initialization.
- `apps/learn-web/app/teacher/assignments/page.tsx` imports this service, requests `listAssignmentsForClass("ALL")`, and hard-codes `org-demo`, `english-a1-foundations` and `class-dominican-morning-101` when creating assignments.
- `apps/learn-web/app/learn/assignments/page.tsx` imports the same service, hard-codes `org-demo`, and supplies a demo learner fallback when no authenticated user is present.
- `AssignmentService` is exported from the browser-safe `@lurexa/backend` root barrel.

**Risk**

Process-local maps are not durable, are not a multi-instance data store, and can lose data on restart or when requests reach different server instances. The fixed organization/course/class values also bypass the real Learn class context. This is a prototype, not a production assignment lifecycle.

**Ownership decision**

Assignments remain a **Learn instructional capability**. The replacement must bind each assignment to a real Learn class/course and an authorized educator, and must own due dates, submissions, assessment/grading, feedback and learner progress. Organization cohorts remain in the Core/Admin institutional domain. Campus may link to or summarize the Learn assignment workflow, but must not create a second assignment engine.

**Required action**

1. Contain the current pages as prototype-only or disable their create/submit actions until the durable path exists.
2. Define a versioned Learn assignment/submission contract in `@lurexa/types`.
3. Implement trusted server-side Learn operations that verify the authenticated educator's exact course/class authority and the learner's enrollment.
4. Persist assignments, submissions, grading decisions and provenance through Core-governed repositories.
5. Emit canonical learning evidence after validated instructional events; Mind may interpret that evidence but must not own assignment records.
6. Add tenant-isolation, role, class-membership, submission ownership, idempotency and persistence tests.

Do not solve this by moving `AssignmentService` wholesale into a generic Core package. Core provides trusted persistence and authorization; Learn owns the assignment domain and user workflow.

### 4.3 P1 — Organization membership writes are browser-mediated

**Evidence**

- `packages/backend/src/organization.service.ts` imports the Firebase browser SDK and writes organization, membership, user-membership index and invitation records directly from the client.
- Learn signup invokes `OrganizationService.createOrganization` and `joinViaCode`.
- `firestore.rules` currently constrains organization creation, owner identity, membership creation, invitation recipient matching and user-membership index consistency.

**Assessment**

The existing Firestore rules are meaningful protections; this audit does not claim that the current browser calls bypass them. However, organization identity, memberships, roles, invitations and organization cohorts are institutional Core/Admin domain records. Keeping the workflow in a browser service makes the client responsible for orchestrating multi-record institutional mutations and makes future policy, audit and invitation lifecycle changes harder to govern consistently.

**Required action**

1. Introduce Core-owned server operations for organization bootstrap, invitation creation/revocation/redemption, membership lifecycle, role changes and organization cohort lifecycle.
2. Make Admin the institutional management experience; Campus remains the Admin workspace/presentation shell.
3. Keep Learn class membership/enrollment separate and link it to authorized organization membership through explicit contracts.
4. After server routes and tests are live, tighten Firestore rules so clients cannot directly mutate the authoritative institutional records.
5. Preserve user-scoped membership lookup documents only as derived/denormalized indexes; the organization membership record remains authoritative.

### 4.4 P1 — Offline synchronization has two different maturity levels

**Learn/Coach web evidence**

- `packages/backend/src/offline-db.ts` defines a Dexie-backed local database and durable IndexedDB tables.
- `packages/backend/src/offline-sync.service.ts` handles local queues, retries and authenticated POSTs to `/api/learning/offline-evidence`.
- Learn and Coach each expose an offline-evidence route with similar authentication, rate-limit, payload-size and evidence-persistence logic.
- Learn/Coach PWA providers call the shared `OfflineSyncService`.

**Mobile evidence**

- `packages/backend/src/offline-sync-engine.ts` stores audio in a process-local static `Map`.
- `reconcileOfflineBatch` changes pending/failed records to `synced` locally; the method itself does not submit evidence to Core or await server acknowledgement.
- `apps/mobile/app/(student)/learn.tsx` calls `createOfflineQueueItem`; the audit search did not locate a durable native queue and authenticated acknowledgement path for that engine.

**Required action**

1. Keep Learn's browser offline experience and the mobile offline experience as separate clients, but define one versioned Core sync contract.
2. Consolidate duplicated Learn/Coach server evidence-ingestion logic behind one Core handler while retaining product-specific route identity, rate limits and authorization context.
3. A queue item may become `synced` only after Core confirms durable acceptance of that exact evidence ID.
4. Replace the mobile in-memory queue with durable device storage and a real authenticated sync/acknowledgement flow before describing native mobile sync as production-ready.
5. Test retry, idempotency, duplicate delivery, expired authentication, permanent rejection, conflict handling, device restart and offline audio lifecycle.

Do not move the entire offline UX into Core. Core owns the protocol and trusted acceptance; each client owns its local cache, UX and queue scheduling.

### 4.5 P1 — Insight has a live authenticated API, but legacy report paths remain

**Evidence**

- `apps/insight-web/app/api/analytics/route.ts` authenticates the actor, rate-limits requests, resolves organization membership from Core records, and reads organization, membership, course and learning-evidence records from server Firestore.
- The route applies a minimum organization learner threshold before returning granular breakdowns.
- The route currently computes an organization-level summary, reads at most 500 evidence documents, and counts CEFR values from `estimatedLevel` / `cefrLevel` fields in evidence payloads.
- `apps/insight-web/app/reports/page.tsx` still uses the hard-coded `InstitutionalAnalyticsService` rather than the authenticated API.
- `InsightAnalyticsService` contains a separate hard-coded cohort implementation and no active caller was located.

**Assessment**

The authenticated API is a useful starting point, not yet a complete Insight analytics contract. It is organization-scoped rather than a defined cohort/class analytics query, the evidence query is capped at 500 without a materialized aggregation path, and CEFR values read from raw evidence payloads must not automatically be presented as canonical learner proficiency. Approved, evidence-backed Mind observations and their provenance must be distinguished from raw observations.

**Required action**

1. Make Insight the sole owner of learning analytics definitions, aggregation semantics, reporting and institutional learning dashboards.
2. Define query scopes explicitly: organization, Core organization cohort, Learn class/course, reporting period and authorized audience.
3. Source cohort membership from Core/Admin records; do not create a second cohort membership store in Insight.
4. Distinguish raw evidence counts, Mind-derived observations and approved/current learner state in every metric contract.
5. Add scalable aggregation/materialized projections with source timestamps, metric-definition versions, privacy thresholds and refresh provenance.
6. Keep learner-level instructional analytics and interventions inside Learn where they support the teacher's direct instructional workflow; Insight may provide authorized aggregate and institutional views.
7. Remove the demo-backed reports path before enabling exports.

### 4.6 P1 — Shared backend root barrel contains mixed domain and maturity surfaces

**Evidence**

- `packages/backend/package.json` exposes a browser-safe root barrel plus explicit server-only subpaths.
- `packages/backend/src/index.ts` exports client-facing services, offline services, demo analytics, institutional analytics, assignment logic and other product-specific modules together.
- The platform package-boundary policy correctly prevents unrestricted privileged wildcard exports and prohibits Client Components from importing server-only subpaths.

**Assessment**

The server-only import policy is valuable and should remain. However, a browser-safe export is not automatically a production-ready or product-neutral capability. The root barrel currently makes it easy for product pages to consume legacy demo/domain services without crossing an obvious ownership boundary.

**Required action**

1. Keep the package in place; do not rename it to `@lurexa/core` or split it solely for branding.
2. Remove deprecated/demo/product-specific services from the supported root barrel as their callers are migrated.
3. Prefer explicit subpaths for domain-specific client-safe contracts and server-only implementation modules.
4. Add a package export policy that distinguishes browser-safe shared primitives from product-domain services.
5. Ensure Learn assignment types/operations are exposed as Learn-owned contracts rather than a generic cross-product assignment service.

## 5. Shared services to centralize now

These are capabilities where one authoritative owner is required immediately. Centralization means a single policy and supported implementation boundary, not one giant service or database document.

### Core trust and platform authority

- Identity-to-user mapping and authenticated actor resolution.
- Server-side token/session verification.
- Organization/tenant membership and role resolution.
- Authorization decisions for protected data, provider execution and institutional operations.
- Product entitlements, subscriptions, billing records, usage quotas and pooled Business usage.
- Audit records for privileged institutional, billing, entitlement and educator-governance mutations.
- Trusted learner evidence ingestion, provenance and approved derived-observation persistence.
- Shared versioned contracts for these boundaries.

### Core/Mind learning intelligence boundary

- Core-owned learner evidence, authoritative records and purpose-scoped learner context.
- Mind interpretation, recommendations, tutoring/coaching orchestration and provider routing.
- Capability registry, AI/speech gateway policy and provider/model selection.
- Shared competency/curriculum identifiers and evidence contracts where products exchange meaning.

### Cross-product integration foundations

- Product registry, canonical product identity and allowed product/deep-link destinations.
- Shared SDK/type contracts and API versioning conventions.
- Design tokens, shared UI grammar, localization infrastructure and accessibility primitives.
- Structured operational telemetry event contract, correlation IDs and sensitive-data redaction.
- Shared error, loading, empty-state and retry conventions where behavior is genuinely generic.

## 6. Capabilities that should remain product-owned

- **Learn:** courses, modules, lessons, instructional classes, class rosters, enrollments, assignments, submissions, assessments, grading, instructional feedback, teacher interventions, learner-facing progress and offline learning experience.
- **Coach:** speaking practice, pronunciation/fluency UX, practice packs, conversation flow and Coach-specific session experience. Coach contributes evidence through Core; it does not become a second Mind or learner profile.
- **Teach:** educator professional development, educator-as-learner progress, methodology, professional competencies, reflections and credentials.
- **Admin:** organization administration, membership governance, organization cohorts, programs, institutional configuration, licenses/seat administration, policy and institutional audit workflows.
- **Campus:** Admin's institutional workspace experience—navigation, organization context, role-aware presentation and links into the right product workflows. It is not a seventh product or a second institutional record owner.
- **Insight:** institutional learning analytics, metric definitions, cohort/course outcome analysis, privacy-aware reporting and executive dashboards.
- **Studio:** authoring, assessment/question-bank creation, content review, versioning and publishing workflows.

A shared provider or contract does not transfer ownership of the workflow using it. For example, Core can provide file storage and scheduling infrastructure without owning Studio's media library or Learn's instructional class workflow.

## 7. Shared infrastructure: defer abstraction until justified

| Infrastructure | Current evidence | Recommendation |
|---|---|---|
| Notifications | FCM is listed as future direction; no mature delivery service located | Defer implementation. First define notification intent, channel preferences, consent, templates, retries, delivery receipts, quiet hours and audit requirements. |
| Scheduling | Core calendar bridge and authenticated Learn/Admin routes exist | Keep Core-owned. Preserve booking UX in the relevant product. Consider internal module boundaries for booking, calendar provider, credit ledger and payout ledger; do not create a generic scheduler package yet. |
| File/media storage | Server-side R2 adapter and authenticated spoken-evidence upload preparation exist | Keep provider credentials and upload authorization in Core. Keep product metadata/workflow in product domains. Add generic abstractions only when multiple real use cases share lifecycle/security needs. |
| Offline sync | Dexie web queue and duplicated product routes; mobile simulation | Consolidate Core protocol/handler and acknowledgement contract. Keep local queues and UX in each client. |
| Search | No canonical shared index located | Defer. Domain services define searchable fields and access rules; shared infrastructure may later provide indexing/query execution. |
| Email/SMS/push adapters | No mature shared delivery implementation located | Defer with notifications; do not add provider SDKs directly to product clients. |
| Export | Insight reports and Admin exports exist in different contexts | Keep export intent/formatting with the owning product; centralize authorization, audit, signed delivery and data-minimization controls in Core. |
| UI controls | Shared `@lurexa/ui` and `@lurexa/tokens` exist | Continue sharing neutral controls. Product-specific screens and workflow components remain in their product app. |
| Observability | Structured `TelemetryService` exists; Core operational projection exists | Keep event emission and correlation conventions shared; domain event semantics stay with products/services. Build aggregates only from trustworthy instrumentation. |

## 8. Documentation and architecture drift

The package boundary policy and package registry agree that `@lurexa/auth` and `@lurexa/database` are retired and their directories are removed. However:

- `Docs/Architecture/Repository Capability Mapping.md` still lists both as active packages and describes them as current capabilities.
- `README.md` still lists `packages/auth` and `packages/database` as workspace packages under reconciliation.
- `Docs/Architecture/Capability Architecture.md` and `Docs/Architecture/Dependency Graph.md` use them as historical mapping examples without clearly labeling those examples as superseded.

**Action:** reconcile these documents to the active package registry. Preserve historical context only where clearly labeled as retired. The machine-readable `packages/package-boundaries.json` and normative `Docs/Architecture/LUREXA_PLATFORM_PACKAGE_BOUNDARIES.md` should remain the package-policy source of truth.

The repository capability mapping document is dated 2026-08-19 and should not be treated as a current implementation inventory without refresh.

## 9. Recommended migration sequence

### Phase A — Contain false production claims

1. Disable/label demo-backed Admin phonetics and field-pilot analytics.
2. Disable/label the Insight report export path that exports hard-coded data.
3. Contain Learn assignment create/submit pages until a durable server-owned implementation replaces the in-memory service.
4. Prevent mobile offline UI from reporting Core synchronization success without a server acknowledgement.
5. Add regression checks for these four classes of false production state.

**Exit condition:** no active product surface presents hard-coded demo analytics, in-memory assignments or simulated mobile sync as real persisted production records.

### Phase B — Complete institutional Core authority

1. Define canonical organization, membership, role, invitation and organization-cohort contracts.
2. Implement Core server operations and Admin route handlers.
3. Add tenant/role/invitation/cohort authorization tests.
4. Migrate Admin and onboarding callers.
5. Tighten Firestore rules after the server path is verified; retain safe client reads only where justified.

**Exit condition:** institutional mutations have one Core authority; Admin/Campus are clients of that authority.

### Phase C — Restore Learn assignment ownership correctly

1. Define Learn assignment/submission contracts.
2. Implement durable server-side persistence and authorization.
3. Bind every assignment to a real Learn course/class and authenticated educator.
4. Validate learner enrollment and submission ownership.
5. Record grading provenance and emit canonical learning evidence.
6. Remove the in-memory `AssignmentService` from active routes and the generic backend root barrel.

**Exit condition:** Learn has a durable instructional assignment lifecycle; Campus only links to it.

### Phase D — Consolidate analytics ownership

1. Retire active imports of demo analytics services.
2. Define Insight query/metric contracts and approved evidence/insight source semantics.
3. Define organization-cohort and Learn-class aggregation dimensions without conflating their membership models.
4. Add materialized aggregates, metric versioning, privacy thresholds and provenance.
5. Keep Core operational projections separate and limited to platform operations.

**Exit condition:** Insight owns learning analytics; Core owns platform-operational projections; Admin/Campus consume authorized summaries.

### Phase E — Unify shared integration protocols

1. Consolidate Learn/Coach offline evidence ingestion behind one Core handler.
2. Define Core acknowledgement/idempotency semantics for web and native clients.
3. Replace mobile in-memory queue with durable storage and server-acknowledged sync.
4. Review calendar module cohesion and split only where tests/contracts justify it.
5. Add notification/search/media abstractions only when actual product requirements and lifecycle contracts exist.

**Exit condition:** shared protocols have one implementation authority while product-specific experiences remain independent.

### Phase F — Enforce boundaries automatically

Add or extend architecture checks to cover:

- no product UI imports server-only backend modules;
- no active production analytics route/page imports demo analytics services;
- no hard-coded metric fallbacks in production reporting;
- no process-local Map used as durable assignment/submission storage;
- no assignment workflow in Admin/Campus;
- no organization cohort records owned by Learn;
- no instructional class/assignment records owned by Admin/Campus;
- no Insight-owned membership or authoritative learner persistence;
- no Core operational projection that becomes a second learning analytics engine;
- no offline queue item marked synced without Core acknowledgement;
- no new shared package without an owner, maturity class, contract, consumers and migration justification.

## 10. Decisions already settled; no further product-owner decision required

This audit treats the following as binding:

1. Campus is the institutional workspace experience of Admin, not a seventh product or competing institutional domain.
2. Organization cohorts belong to the Core/Admin institutional domain.
3. Instructional classes and instructional assignments belong to Learn.
4. Insight owns learning analytics.
5. Core owns platform-operational projections.
6. Teach owns educator professional-development cohorts/workflows, distinct from organization cohorts and Learn classes.
7. Shared infrastructure centralization must not absorb specialist product workflows.
8. No package split or new shared package should be made solely to mirror Core/Mind branding.

The remaining work is repository implementation and reconciliation, not reopening these ownership decisions.

## 11. Immediate implementation backlog

| ID | Priority | Work item | Owner | Depends on |
|---|---|---|---|---|
| SSA-01 | P0 | Contain demo analytics services in Admin/Insight production-facing surfaces | Admin + Insight | None |
| SSA-02 | P0 | Contain in-memory Learn assignment service and hard-coded demo class context | Learn | None |
| SSA-03 | P0 | Correct mobile offline sync success semantics and mark current path prototype until durable ack exists | Learn Mobile | None |
| SSA-04 | P1 | Define Core organization/membership/cohort API and migrate browser mutations | Core + Admin | SSA-01/02 containment not required |
| SSA-05 | P1 | Implement durable Learn assignment/submission lifecycle | Learn + Core | SSA-02 |
| SSA-06 | P1 | Define Insight metric/source contracts and retire demo report service imports | Insight + Core | SSA-01 |
| SSA-07 | P1 | Consolidate Learn/Coach offline evidence ingestion handler | Core | Existing endpoint contract review |
| SSA-08 | P1 | Reconcile README and repository capability mapping with active package registry | Architecture docs | None |
| SSA-09 | P2 | Review calendar module cohesion and separate booking/calendar/credit/payout internals if justified | Core | Contract/test inventory |
| SSA-10 | P2 | Define notification delivery contract before selecting/implementing provider service | Core + product owners | Real notification requirements |
| SSA-11 | P2 | Add architecture regression tests for the ownership rules in Phase F | Architecture + CI | SSA-01 through SSA-08 |

## 12. Final recommendation

Do not begin by creating a new `@lurexa/core`, `@lurexa/notifications`, `@lurexa/scheduling`, or generic `@lurexa/services` package.

The next engineering work should begin with **Phase A containment**, because fake analytics and in-memory assignment/sync flows create the greatest immediate risk of misleading users or losing data. Then proceed to Core institutional authority, durable Learn assignments and Insight analytics contracts.

Keep the existing package architecture unless code-level cohesion, security or deployment evidence demonstrates that a split is necessary. The objective is one clear owner and one trusted implementation for each capability—not the largest possible shared package.


---

## 13. Implementation reconciliation — review branch update

**Review branch:** `docs/ecosystem-product-boundary-spec`  
**Implementation record:** `SHARED_SERVICES_CAPABILITY_RECONCILIATION_IMPLEMENTATION_LOG_2026-12-16.md`  
**Status:** The findings above describe the pre-remediation repository baseline. They must not be read as a statement that all listed defects remain active on the review branch.

The review branch now contains implementation work for Phases A–F. The following reconciliations are confirmed by inspecting the current branch files:

| Original finding | Current branch state | Remaining limitation |
|---|---|---|
| Admin phonetics and field-pilot dashboards displayed hard-coded analytics | Both pages now show explicit unavailable states and no longer import the demo services | Live verified Insight analytics still require approved metric definitions and source evidence |
| Insight report export used demo analytics | Report catalogue/export page now states exports are disabled; it no longer imports the demo service | Validated report generation and export authorization remain unimplemented |
| Learn teacher/learner pages used the in-memory `AssignmentService` | Both pages now call authenticated `/api/learn/classroom`; the route delegates to Firestore-backed `LearnAssignmentService` | Teacher grading UI, roster maintenance, emulator-backed lifecycle tests and production index validation remain |
| Legacy in-memory assignment implementation was publicly importable | Legacy service removed from the backend root barrel; new server-only Learn service owns durable assignment records | Legacy prototype source file remains in repository for traceability and must not be reintroduced into product imports |
| Mobile Learn could imply saved/synchronized progress | Progress completion is explicitly disabled and warns that persistence is unavailable; the prototype sync engine cannot mark items synchronized without Core acknowledgement | Native durable local storage and Core-acknowledged sync are not implemented |
| Mobile Learn recorder simulated a successful recording | Recorder is now disabled on the Learn prototype screen and its disabled state says recording is unavailable | Other native product screens using the shared recorder require their own product-readiness review before being described as production capture |
| Native Coach generated sample pronunciation scores and wrote progress using a fixed learner identity | Coach screen no longer generates sample scores or writes progress; recording/evaluation are disabled with an explicit unavailable state | Real recording, pronunciation evaluation, authenticated learner context and persistence remain unimplemented in native Coach |
| Native Diagnostic assigned A1 from a simulated recording | Diagnostic no longer calculates or displays a CEFR result; the spoken step is explicitly unavailable | Validated placement assessment, scoring and persistence remain unimplemented in native Diagnostic |
| Learn/Coach offline evidence ingestion was duplicated | Both product routes now delegate to a shared Core ingestion handler | Emulator/browser E2E validation for retry, idempotency, interrupted uploads and device lifecycle remains |
| Core institutional mutations were browser-mediated | OrganizationService mutation methods now call authenticated Core institutional APIs; Firestore client writes are denied for authoritative institutional records | Existing records are not migrated/backfilled; Admin cohort/member-role management UI remains incomplete |
| Insight analytics mixed event observations with learner proficiency | API explicitly labels bounded CEFR evidence observations, version, organization scope, truncation and distinct-learner privacy thresholds | Materialized progression/retention projections and scalable scheduled aggregation remain unavailable |

### Phase A disposition

Phase A containment is implemented on the review branch for the audited production-facing surfaces. This is **containment, not production completion**. In particular:

- The demo service source files remain in the repository but are no longer exposed through the browser-safe backend root barrel or the audited production-facing pages.
- The native mobile Learn experience remains a UI prototype; recording, durable offline queueing, progress persistence and synchronization are unavailable.
- Learn assignments now have a durable server-owned implementation, but the complete educator grading and roster-management experience is not finished.
- Insight's current authenticated API returns bounded, privacy-aware organization-level evidence observations; it is not a complete institutional analytics platform.

The automated containment verifier now checks that the mobile Learn recorder remains disabled while the real recording path is unavailable.

### Verification status

Static verifier scripts are present and included in the repository's `verify:local` command. A successful run against the final review-branch head has not yet been independently established in this report. GitHub Actions or a local clean checkout must validate the final branch state before the PR is considered ready for review.

---

## 20. Phase B implementation reconciliation — 2026-12-21

The original audit finding about browser-owned institutional mutations describes the pre-remediation baseline. On the current review branch, organization creation, invitation redemption/revocation, role changes and organization-cohort mutations now delegate to `CoreInstitutionalManagementService` through authenticated API adapters. Firestore client writes for organizations, memberships, membership indexes, invitations and organization cohorts are denied.

The branch now also includes an owner/admin-scoped Core management snapshot and a first functional Admin institution workspace for member roles, invitations and organization cohorts. The UI is a consumer of Core APIs; it does not become an authority for membership or authorization. The workspace explicitly distinguishes Core/Admin organization cohorts from Learn instructional classes.

An Auth + Firestore emulator lifecycle test has been added to exercise verified invitation redemption, single-use invitations, role restrictions, cohort membership, cross-tenant denial and suspended-organization denial. CI has been configured to run it. The current branch head still requires a completed passing CI run before these changes can be considered validated.

**Remaining Phase B gaps:** existing records have not been migrated/backfilled; the UI does not yet provide search/filter/pagination, bulk roster import, a full audit timeline or richer identity display. No production deployment has been performed.
