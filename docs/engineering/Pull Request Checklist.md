# Pull Request Checklist

Use this checklist for every pull request that changes application code, shared packages, infrastructure, data, security rules, AI behavior, or user-facing documentation. Remove sections that genuinely do not apply, but explain why they are not applicable. A checked box means the author has verified the item; it is not a statement of intent.

## 1. Scope and reviewability

- [ ] The PR has one clear purpose and a title that describes the change.
- [ ] The description explains the user or operational problem, the proposed change, and the expected outcome.
- [ ] The change is limited to the stated scope; unrelated cleanup is separated.
- [ ] The PR identifies affected products, packages, services, platforms, and user roles.
- [ ] Screenshots, recordings, sample requests, or before/after evidence are included when they materially help review.
- [ ] Known limitations, follow-up work, and intentionally deferred requirements are recorded.
- [ ] Generated files, build output, secrets, local configuration, and unrelated artifacts are not committed.

## 2. Architecture and product boundaries

- [ ] The change preserves the separation between **Lurexa Core** (identity, authorization, trusted records, persistence, provenance, and shared platform contracts) and **Lurexa Mind** (learning intelligence operating on authorized evidence).
- [ ] The change has a clear owning product or shared platform capability: Learn, Coach, Teach, Admin, Insight, or Studio.
- [ ] A capability is implemented in its authoritative owner rather than duplicated in another product.
- [ ] Cross-product integrations use documented contracts and supported service boundaries; they do not reach into another product's private implementation.
- [ ] Institutional membership, organization roles, and cohort authority remain in the Core/Admin institutional domain.
- [ ] Instructional classes and assignment lifecycle remain owned by Learn. Institutional workspaces may reference learning activity but must not create a competing assignment system.
- [ ] Learning analytics remain owned by Insight; platform-operational projections are not presented as learning analytics.
- [ ] Campus is treated as the institutional workspace within the Admin experience, not as an independent authority or duplicate product domain.
- [ ] Shared types, APIs, events, and persistence contracts are updated consistently when their semantics change.
- [ ] Any intentional architecture exception is explained, justified, and recorded for review.

## 3. Identity, authorization, and privacy

- [ ] Authentication is not confused with authorization: a signed-in user is not automatically entitled to the requested action.
- [ ] Authorization is enforced at the trusted server/backend boundary, not only by hiding UI controls or adding client-side route guards.
- [ ] Organization, tenant, cohort, class, and learner ownership are checked against trusted server-side identity and membership data.
- [ ] Suspended, revoked, uninitialized, or otherwise ineligible accounts cannot gain access through stale membership records or ordinary role-management flows.
- [ ] Invitation redemption and account onboarding enforce the required identity-verification rules.
- [ ] Firestore rules or equivalent data-access policies deny by default and are tested for both allowed and denied cases.
- [ ] Sensitive operations validate role, scope, state, and resource ownership on every request.
- [ ] User data is minimized; logs, analytics, error messages, and AI prompts do not expose credentials, tokens, or unnecessary personal information.
- [ ] New data collection, retention, export, deletion, or sharing behavior is documented and privacy-reviewed.
- [ ] Secrets are stored in approved secret-management systems and are never embedded in source, client bundles, fixtures, or logs.

## 4. Data, persistence, and migrations

- [ ] Data models have explicit ownership, validation, and lifecycle semantics.
- [ ] Reads and writes preserve tenant isolation and least-privilege access.
- [ ] Schema and API changes account for existing records and older deployed clients where applicable.
- [ ] Migrations are repeatable or safely resumable, with clear preconditions and postconditions.
- [ ] Destructive or irreversible changes include a backup, recovery, or rollback plan.
- [ ] Indexes, constraints, rules, generated types, and migration artifacts are updated together.
- [ ] Tests cover legacy, missing, malformed, duplicate, and conflicting records where relevant.
- [ ] No migration or backfill is run against production as part of ordinary PR validation.

## 5. Learning experience and AI behavior

- [ ] Learning behavior is consistent with the product's intended pedagogical role and the learner's current proficiency.
- [ ] CEFR level, learning goals, curriculum context, and available evidence are used only when authorized and relevant.
- [ ] AI-generated feedback is grounded in the task and evidence; uncertain or unsupported claims are not presented as facts.
- [ ] Corrections support intelligibility, naturalness, and learner development without treating accent erasure as the objective.
- [ ] AI features have defined input/output expectations, failure behavior, and limits on what the model may decide.
- [ ] Prompt, model, retrieval, tool, and voice-provider changes are evaluated for quality, safety, privacy, latency, and cost.
- [ ] AI behavior is tested with representative learner inputs, including edge cases and foreseeable misuse.
- [ ] A provider outage, timeout, quota limit, or invalid model response degrades safely and does not corrupt learner progress.

## 6. Offline, synchronization, and mobile

- [ ] Offline behavior states which capabilities are available without connectivity and which require a connection.
- [ ] Offline evidence is attributable, validated, and synchronized through the approved ingestion and reconciliation path.
- [ ] Duplicate delivery, retries, stale data, conflicting updates, and interrupted synchronization are handled safely.
- [ ] Sensitive data stored on-device is minimized and protected appropriately.
- [ ] Mobile and responsive web changes are checked at relevant viewport sizes and interaction modes.
- [ ] Permission-denied, background/resume, low-connectivity, and device-failure states have usable behavior where relevant.

## 7. Testing and quality evidence

- [ ] Unit tests cover new logic and changed behavior.
- [ ] Integration tests cover service, persistence, authorization, and contract boundaries affected by the change.
- [ ] Negative tests verify that unauthorized and invalid operations are rejected.
- [ ] Browser or end-to-end journeys cover material user-facing changes.
- [ ] Relevant product builds, lint checks, type checks, and repository verification scripts pass.
- [ ] Security rules and tenant-isolation tests pass when data access or institutional permissions change.
- [ ] Mobile type checks or platform-specific tests pass when native code changes.
- [ ] Tests are deterministic and do not rely on production data, credentials, or external services without controlled test doubles.
- [ ] Failures are fixed or clearly classified with evidence; checks are not bypassed merely to obtain a green status.
- [ ] The PR description records the commands/checks run and links to the relevant CI results.

## 8. Accessibility, usability, and localization

- [ ] Interactive controls are keyboard accessible and have meaningful accessible names.
- [ ] Focus order, focus visibility, labels, validation messages, and error states are usable with assistive technology.
- [ ] Color is not the only means of communicating status or meaning.
- [ ] Loading, empty, success, and error states are provided for changed workflows.
- [ ] Text expansion, small screens, and supported language/localization needs are considered.
- [ ] User-facing language is clear and consistent with the product's audience and learning context.

## 9. Performance and observability

- [ ] New queries, API calls, subscriptions, and background tasks have reasonable bounds and avoid unnecessary repeated work.
- [ ] Pagination or other bounded retrieval is used for potentially large collections.
- [ ] Expensive operations have appropriate timeout, retry, and rate-limit behavior.
- [ ] New operationally important flows emit useful, privacy-safe logs, metrics, or traces.
- [ ] Errors are actionable for operators without revealing secrets or sensitive learner data.
- [ ] Resource, model, voice, and third-party usage costs have been considered for material changes.

## 10. Documentation and compatibility

- [ ] User-facing, developer, API, operational, and architecture documentation is updated where behavior or contracts changed.
- [ ] Environment variables, secrets, setup steps, and configuration changes are documented without exposing secret values.
- [ ] Breaking changes are identified with migration or compatibility guidance.
- [ ] API schemas, examples, generated clients, and contract tests agree.
- [ ] Feature flags and staged rollout behavior are documented where used.
- [ ] New dependencies are justified and reviewed for maintenance, licensing, security, and bundle impact.

## 11. Release readiness

- [ ] CI is green for the exact PR head commit being reviewed.
- [ ] Required product deployment validation is green for the affected surfaces.
- [ ] Preview environments have been checked for material UI, routing, runtime, and integration changes.
- [ ] Production deployment is not triggered or implied by PR approval alone; release follows the repository's authorized release process.
- [ ] Database, rules, backend, and frontend changes are ordered safely for rollout.
- [ ] Rollback, disablement, or mitigation steps are documented for high-risk changes.
- [ ] The PR has the required reviews and unresolved review comments are addressed.
- [ ] The merge target and branch freshness have been checked; conflicts and unreviewed base-branch changes are resolved.

## 12. Author summary

Complete this summary in the PR description:

- **Problem addressed:**
- **Products / packages affected:**
- **Architecture or data contracts changed:**
- **Security and privacy impact:**
- **Tests and validation performed:**
- **Known limitations / follow-up work:**
- **Rollout and rollback notes:**

## Reviewer close-out

Reviewers should independently verify the highest-risk claims rather than relying only on checked boxes. At minimum, confirm that the implementation matches the stated scope, authorization is enforced at trusted boundaries, tests cover both success and denial paths, and CI results correspond to the exact commit under review.

A PR is not ready to merge merely because it compiles. It is ready when its behavior, boundaries, evidence, and operational consequences are understood and acceptable.
