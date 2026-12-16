# Lurexa Ecosystem Product Boundary and Integration Specification

- **Status:** Proposed normative architecture specification — pending product-owner ratification
- **Owner:** Lurexa Learning Technologies
- **Repository baseline inspected:** `main` at `b3e5112cf23349da294640bd768488c8efae65d3` (2026-12-16)
- **Target path:** `Docs/Architecture/LUREXA_ECOSYSTEM_PRODUCT_BOUNDARY_AND_INTEGRATION_SPECIFICATION.md`
- **Scope:** Core, Mind, six current products, and Campus
- **Change class:** Architecture documentation only; this specification does not change runtime code or database schemas.

> **One learner. One evolving model. Every Lurexa experience adapts around it.**  
> **One institution. One connected learning ecosystem.**  
> **Six core products. Campus as the seventh recognizable experience where institutional context is needed. One shared foundation. No competing sources of truth.**

---

## 1. Executive decision

Lurexa is a shared platform and intelligence foundation exposed through six specialist products and, for institutional customers, one coordinated institutional experience called Lurexa Campus.

The six current products are:

1. Lurexa Learn
2. Lurexa Coach
3. Lurexa Teach
4. Lurexa Admin
5. Lurexa Insight
6. Lurexa Studio

Campus is **not a seventh core product**. It is an institution-facing experience layer over the Institution Workspace context. It gives users a coherent, branded, role-aware entry point into the products their institution is entitled to use. It may orchestrate and present institution-level workflows, but it does not take ownership of the specialist product domains behind those workflows.

Lurexa Core and Lurexa Mind are shared ecosystem layers, not end-user products:

- **Core owns trust:** identity, authentication, authorization, tenancy, authoritative records, persistence, provenance, policy enforcement, shared platform contracts and trusted platform services.
- **Mind owns interpretation:** learning and educator-development intelligence, personalization, adaptation, recommendations, tutoring/coaching intelligence and bounded AI interpretation of authorized evidence.
- **Products own specialist experiences and domain workflows:** they capture evidence, execute product-specific workflows and consume authorized Core/Mind capabilities.
- **Campus owns institutional continuity of experience:** institution context, orientation, role-aware navigation, product discovery/entry and bounded orchestration.

The governing rule is:

> **One authoritative owner per capability and authoritative record. Multiple authorized consumers are allowed. A second independent implementation of the same domain rule is not.**

A capability may appear in several experiences without having several owners. A screen may be presented by Campus while the underlying operation remains owned by Admin, Learn or Core. A metric may appear in Campus and Insight while its definition and calculation remain owned by Insight or a Core operational projection. A recommendation may appear in Learn and Coach while its interpretation remains owned by Mind.

This document consolidates existing architecture decisions and makes them operational. It does not claim every target capability is already implemented. Repository facts, target-state rules and proposed contracts are labelled separately.

## 2. Authority, terminology and precedence

### 2.1 Canonical classification

~~~text
Lurexa Learning Technologies
│
├── Shared ecosystem layers
│   ├── Lurexa Core
│   └── Lurexa Mind
│
├── Six current products
│   ├── Lurexa Learn
│   ├── Lurexa Coach
│   ├── Lurexa Teach
│   ├── Lurexa Admin
│   ├── Lurexa Insight
│   └── Lurexa Studio
│
└── Institutional experience
    └── Lurexa Campus
        └── Institution Workspace context + authorized product entry/orchestration
~~~

The product registry at packages/config/src/product-registry.ts remains the canonical source for product/surface classification. This specification defines domain ownership; it must not create a parallel product catalog.

Lurexa Docs is an ecosystem surface, not a seventh product. Lurexa Community remains a deferred future-product concept and must not be promoted into current navigation, deployment, entitlement or capability ownership without an explicit activation decision.

### 2.2 Meaning of overlap

| Type | Meaning | Policy |
|---|---|---|
| Experience overlap | Two experiences expose related information or entry points for different user jobs | Allowed when the destination workflow has one owner |
| Data overlap | Two experiences read the same authoritative record or an approved projection | Allowed through authorized contracts; no uncontrolled copies |
| Ownership overlap | Two products independently create, mutate, calculate or govern the same authoritative capability | Prohibited unless an ADR explicitly divides the domain into non-overlapping subdomains |

Examples:

- Campus and Admin can both show institution membership. Core owns the membership record; Admin owns the governance workflow; Campus may present a read view or launch that workflow.
- Insight and Campus can both show an engagement summary. Insight owns metric definitions and analytical projections; Campus may show an approved summary card.
- Studio and Learn both work with courses. Studio owns canonical authoring and publication; Learn owns course delivery, enrollment and learner progress.
- Learn and Teach both serve teachers. Learn is where a teacher operates student learning; Teach is where that person develops professionally.

### 2.3 Precedence when documents disagree

Apply this order:

1. Newest explicit product-owner decision.
2. Docs/00-Lurexa-Bible.md.
3. Canonical product classification in packages/config/product-registry.ts and its governance document.
4. Normative domain contracts and detailed architecture documents under Docs/Architecture/.
5. Product definitions and product-boundary documents under Docs/Product/.
6. Implementation roadmaps.
7. AI helper files and historical summaries.

A detailed contract may refine a general rule but must not silently reverse it. If two normative documents conflict, stop the affected implementation, record the conflict and resolve it through an ADR or explicit product-owner decision. Do not blend conflicting rules into an ambiguous hybrid.

### 2.4 Status vocabulary

- **Implemented:** repository evidence confirms a concrete contract or trusted service exists.
- **Partially implemented:** a narrow vertical slice exists, but the full domain/workflow is not complete.
- **Specified:** a normative or approved design exists; implementation is not thereby implied.
- **Proposed:** this document recommends a boundary or contract that still requires ratification.
- **Deferred:** intentionally outside the current delivery phase.

---

## 3. Ecosystem dependency architecture

### 3.1 High-level dependency diagram

~~~mermaid
flowchart TB
    LT["Lurexa Learning Technologies"]
    CORE["Lurexa Core<br/>identity · tenancy · authorization<br/>trusted records · persistence · contracts"]
    MIND["Lurexa Mind<br/>interpretation · personalization<br/>AI orchestration · recommendations"]
    CAMPUS["Lurexa Campus<br/>institution context · orientation<br/>navigation · bounded orchestration"]
    subgraph PRODUCTS["Six specialist products"]
      LEARN["Learn<br/>learning delivery"]
      COACH["Coach<br/>speaking & pronunciation"]
      TEACH["Teach<br/>educator development"]
      ADMIN["Admin<br/>governance & operations"]
      INSIGHT["Insight<br/>analytics & reporting"]
      STUDIO["Studio<br/>authoring & publishing"]
    end
    LT --> CORE
    LT --> MIND
    LT --> CAMPUS
    LT --> PRODUCTS
    CAMPUS -->|"institution context + approved entry/commands"| ADMIN
    CAMPUS -->|"authorized entry and context"| LEARN
    CAMPUS -->|"authorized entry and context"| COACH
    CAMPUS -->|"authorized entry and context"| TEACH
    CAMPUS -->|"authorized entry and context"| INSIGHT
    CAMPUS -->|"authorized entry and context"| STUDIO
    PRODUCTS -->|"typed requests / evidence / commands"| CORE
    PRODUCTS -->|"purpose-scoped intelligence requests"| MIND
    MIND -->|"authorized evidence/context read"| CORE
    MIND -->|"candidate interpretations"| CORE
    ADMIN -->|"governance configuration through Core"| CORE
    INSIGHT -->|"authorized projections and analytics queries"| CORE
    STUDIO -->|"content publication contract"| CORE
    LEARN -->|"published content consumption"| CORE
~~~

This is a logical ownership diagram, not a required network topology or a claim that every arrow already exists in production.

### 3.2 Dependency rules

1. Product applications may depend on supported Core and Mind contracts.
2. Mind may use authorized Core interfaces to obtain evidence/context and submit candidate interpretations.
3. Core must not depend on product UI applications.
4. Core trust decisions must not depend on AI output.
5. Campus may depend on Core institution-context contracts and product registries, but must not import product-private domain services or query product databases.
6. A product must not depend on another product's private database, local profile, internal component tree or undocumented API.
7. Product-to-product navigation is permitted through the canonical product URL/bridge contract. Product-to-product domain mutation is not.
8. Shared packages may be used by all products, but each package must have a declared responsibility.
9. Provider SDKs and credentials remain behind server-side gateways/adapters. Browser clients call Lurexa-owned APIs, not model, payment or speech providers directly for trusted operations.
10. A deployment boundary does not change domain ownership. Two apps can call the same Core service; one app can present more than one bounded experience without acquiring ownership of every domain it displays.

### 3.3 Allowed and prohibited dependency patterns

| Pattern | Decision | Reason |
|---|---|---|
| Learn API → Core evidence service | Allowed | Product-generated evidence enters the trusted boundary |
| Coach API → Core learner-context service | Allowed | Coach receives purpose-scoped context |
| Mind → authorized Core evidence projection | Allowed | Mind interprets evidence it is authorized to use |
| Mind candidate observation → Core approval/persistence | Required | Core owns authoritative persistence |
| Campus → Core institution context | Required | Tenant context must be trusted |
| Campus → Admin-owned governance command | Allowed through supported contract | Campus orchestrates; Admin/Core own the operation |
| Campus → direct Firestore membership writes | Prohibited | Bypasses Core authorization and audit |
| Insight → arbitrary product collection reads | Prohibited | Bypasses governed projection and purpose boundaries |
| Product UI → model provider for persistent learner intelligence | Prohibited | Bypasses Mind policy, provenance and evaluation |
| Learn → Coach private learner-profile copy | Prohibited | Creates competing learner truth |
| Studio → direct mutation of Learn progress | Prohibited | Crosses product domain boundary |
| Teach → student roster query for professional growth | Prohibited | Learn owns student operations |
| Admin UI role check as sole security control | Prohibited | UI visibility is not authorization |
| Campus visibility treated as product entitlement | Prohibited | Navigation is not access control |

---

## 4. Definitive capability ownership map

### 4.1 Ownership model

Every capability must have:

- **One accountable domain owner** that defines its rules and authoritative state.
- **One or more approved producers** that may submit facts or commands.
- **One or more authorized consumers** that may read a projection or invoke an operation.
- **One enforcement boundary** that authenticates and authorizes the operation.
- **One contract** that defines request, response, versioning and failure behavior.

"Owner" means accountable domain owner, not necessarily the application that renders the screen or the package that currently contains the code.

### 4.2 Platform and trust capabilities

| Capability | Accountable owner | Presentation / contributors | Authoritative state or enforcement | Consumers and limits |
|---|---|---|---|---|
| Canonical user identity | Core | All product sign-in surfaces | Core identity provider and canonical user mapping | All products use one identity; no product-specific account silos |
| Authentication/session | Core | Product login/callback UIs | Trusted auth/session verification | Products initiate and consume sessions; no separate password systems |
| Organization/tenant identity | Core | Campus and Admin display institution context | Core organization/Institution Workspace records | Tenant-aware products receive scoped context |
| Organization membership | Core | Admin governs; Campus may display/launch management | Core membership records and policy | Other products consume only role-authorized membership context |
| Platform roles | Core | Admin may expose approved controls | Core policy and trusted claims/records | super_admin remains separate from organization roles |
| Organization roles | Core | Admin owns governance UX; Campus may surface entry points | Core membership/role records | UI role labels never grant permission |
| Product entitlement | Core | Admin manages; Campus displays availability | Core entitlement/grant resolution | Entitlement and action authorization must both pass |
| Subscription/billing authority | Core | Admin presents billing administration | Core billing, contract, payment and entitlement records | Products do not infer access from plan names or client-readable state |
| Usage accounting | Core | Admin displays operations; Insight analyzes trends | Core usage ledger/metering records | Product usage events are inputs, not competing totals |
| Audit trail | Core | Admin/Campus may present authorized views | Append-oriented Core audit records | Products cannot rewrite audit history |
| Consent/privacy/data-access policy | Core | Relevant product settings UIs | Core policy and consent records | Mind/products honor restrictions before processing/sharing |
| Secrets/provider credentials | Core/platform operations | None in browser UI | Server secret management | Never exposed through client bundles |
| Product registry/classification | Shared config governance | Landing, Campus, deployment tooling | @lurexa/config product registry | Exactly six current products; Campus is not a product entry |
| Product URL/deep-link contract | Shared config/platform contract | Product shells and Campus | @lurexa/config URL contract and deployment config | No duplicate product catalog or hard-coded URL matrix |

### 4.3 Learner, educator and instructional capabilities

| Capability | Accountable owner | Producers | Consumers | Boundary |
|---|---|---|---|---|
| Persistent cross-product Learner Model | Core governs trusted persistence; Mind owns interpretation | Learn, Coach and approved sources | Purpose-authorized products | One ecosystem model, not six product profiles |
| Raw/structured learning evidence | Core governs schema, validation and persistence; source product owns observation semantics | Learn, Coach, Teach and approved assessment actors | Mind and authorized projections | Append-only/corrected through linked records; evidence is not inference |
| Derived learner observations | Mind produces candidates; Core approves/persists | Mind from authorized evidence | Learn, Coach, Teach and approved Insight projections | Evidence basis, confidence, scope, version and lifecycle required |
| Learner context projection | Core | Core assembles trusted state and approved Mind observations | Learn, Coach, Teach; future products only after policy approval | Purpose-scoped, minimized; not a database export |
| CEFR/proficiency interpretation | Mind for estimates; Core for verified/credential-backed facts | Learn/Coach/assessment sources; approved human reviewers | Learn, Coach, Teach, Insight within purpose | Estimated, self-reported and verified proficiency remain distinct |
| Curriculum taxonomy/competencies | Shared curriculum governance; canonical curriculum contracts | Curriculum specialists and Studio workflows | Learn, Coach, Teach, Insight | Stable competency IDs; no incompatible product copies |
| Student course/lesson delivery | Learn | Studio publishes content; teachers configure delivery | Learners and authorized teachers | Learn owns delivery and execution state |
| Course/class enrollment | Learn for instructional enrollment; Core for organization membership | Learner/teacher/admin through authorized workflows | Learn and reporting projections | Organization membership is not course enrollment |
| Student roster/class operations | Learn | Authorized educators and administrators | Learn teacher workspace; limited Insight views | Teach does not manage student rosters |
| Learning assignments/submissions | Learn | Teachers, learners, approved automation | Learn; Insight receives approved projections | Campus may deep-link/initiate Learn workflow, not create a second engine |
| Learning assessment execution | Learn | Learners, teachers, approved assessment services | Learn; Insight receives approved outcomes | Studio authors definitions; Learn executes |
| Assessment item/question-bank authoring | Studio | Authors and approved AI-assisted workflows | Learn/Teach/Coach through published contracts | Studio owns authoring/versioning, not attempts or grades |
| Learning progress/mastery evidence | Learn generates events; Core persists; Mind interprets | Learn, Coach, approved assessment sources | Learn, Coach, Teach (scoped), Insight | Completion, score and mastery are not interchangeable |
| Speaking/pronunciation experience | Coach | Learners and approved speech services | Coach; scoped summaries may be used elsewhere | Coach owns experience, not shared intelligence platform |
| Speaking/pronunciation evidence | Coach produces; Core validates/persists | Coach and authorized speech pipeline | Mind and approved consumers | Raw artifacts are minimized and separately governed |
| Pronunciation/fluency interpretation | Mind | Coach evidence and approved linguistic profiles | Coach, Learn, Teach where authorized; Insight in aggregate | Intelligibility and communication, not accent erasure |
| L1-transfer profiles | Mind | Linguistic/pedagogical governance | Coach and future learning experiences | Dominican Spanish is first deep profile, not permanent limit |
| AI tutoring/coaching intelligence | Mind | Product requests and authorized context | Learn, Coach, Teach and approved Studio assistance | Products own UX; Mind owns reusable intelligence/provider orchestration |
| Teacher operational workspace | Learn | Educators and institution policy | Teachers and authorized administrators | It is not Lurexa Teach |
| Educator professional learning/formation | Teach | Educators, curriculum authors, mentors/reviewers | Educators; approved institutional reporting | Practicing educators and teachers-to-be |
| Educator professional profile/development state | Teach owns workflow; Core governs trusted records | Educator declarations, Teach progress, reviewed evidence | Teach; scoped Admin/Insight views | Not student profile or organization membership |
| Qualification evidence/credentials | Core owns trusted verification/award records; Teach prepares journey | Teach, approved reviewers and trusted systems | Teach/Admin/Learn according to authorization purpose | Completion alone is not competence; AI cannot silently award |
| Teaching authorization | Core owns trusted authorization; Admin governs grant workflow | Admin and trusted qualification records | Learn enforces at course/program scope | Admin cannot manufacture qualification; Teach cannot grant institutional permission |
| Teacher instructional recommendations | Mind interprets; Learn presents | Learning evidence and educator observations | Learn teacher workspace | Teach does not browse student records |

### 4.4 Content, institutional and analytical capabilities

| Capability | Accountable owner | Producers | Consumers | Boundary |
|---|---|---|---|---|
| Canonical course/lesson authoring | Studio | Authors, curriculum specialists, approved AI assistance | Learn and other entitled products | Authoring source and published versions belong to Studio |
| Content review/approval/versioning | Studio | Authors, reviewers and governance rules | Learn, Teach and other consumers | Published version is immutable/versioned; edits create a new version |
| Content delivery/runtime | Learn for learner course delivery; each consumer for its experience | Studio publishes content contracts | Learn, Coach, Teach where supported | Consumer may adapt presentation, not canonical source |
| Media/resource asset storage | Core storage service; Studio owns authoring metadata/workflow | Studio and approved uploaders | Authorized products | Storage provider is not domain owner; access is signed/scoped |
| AI-assisted content authoring | Studio owns workflow; Mind supplies intelligence | Authors and Mind | Studio; published consumers | AI draft is not automatically approved/published |
| Institution profile/branding | Core owns canonical organization record; Campus presents | Admin-governed configuration | Campus and authorized products | No independent organization profile copies |
| Campus home/orientation/navigation | Campus experience layer | Core context, product registry, entitlement projection | Institution users | No duplicate specialist product workflows |
| Campus people/member overview | Campus presentation; Admin governance workflow; Core membership | Core member projection | Institution users by role | Campus may show/route; writes use owner API |
| Organization groups/cohorts | Core owns records/policy; Admin owns governance UX; Campus may present | Admin/authorized operators | Learn/Insight and authorized products | Distinguish organization cohorts from Learn classes |
| Product discovery/access overview | Campus presentation; Core owns entitlement resolution; Admin governance | Product registry and Core entitlement projection | Campus users | Hiding a tile is not enforcement |
| Institutional operations dashboard | Admin | Core operational projections | Organization/platform administrators | Metrics measured from trusted records |
| Learning analytics/reporting | Insight | Core projections, product evidence, Mind signals | Authorized leaders, teachers and learners | Insight does not become transaction source |
| Platform operational analytics | Core owns trusted projection; Admin presents; Insight may consume approved aggregates | Core telemetry/records | Platform admins and approved Insight reports | Distinct from learning outcomes |
| Intervention recommendations | Mind interprets; Insight may present; Learn/Teach execute workflows | Evidence and approved signals | Teachers/admins/learners by purpose | Insight does not autonomously mutate records |
| Scheduling/booking infrastructure | Core shared capability | Learn/Teach/Coach/Admin workflows | Authorized products | Products own appointment meaning and UX |
| Notification/delivery infrastructure | Core shared capability | Products and approved workflows | Users | Products own message intent; Core owns delivery/preferences/audit |
| Offline queue/synchronization | Core governs trusted reconciliation; each product owns local offline UX | Learn and eligible clients | Products | Offline state is pending until server validation |
| Search/indexing infrastructure | Core/shared capability; domain owners control source semantics | Products and content services | Authorized products | Search results do not grant access |
| Design tokens/shared UI primitives | Shared design-system packages | Design maintainers | All product shells | Products inherit system and may extend approved semantic tokens |
| Product-specific visual identity | Each product owns presentation within shared grammar | Product design | Its users | Differentiation allowed; component-system forks prohibited |
| Accessibility baseline | Shared design-system governance; each product accountable | All product teams | All users | Shared primitives do not remove product-level testing |
| Localization/i18n infrastructure | Shared platform; products own translation content | Product teams | All products | Shared mechanics; product-owned terminology |
| Feature flags/capability enablement | Core/platform governance | Admin/product operations within policy | Products | Flags control rollout, not authorization |

### 4.5 Owner summary by experience

| Experience/layer | Owns | Does not own |
|---|---|---|
| Core | Identity, auth, tenancy, authorization, entitlements, trusted persistence, evidence contracts, audit, shared platform services | Product UX, learning interpretation, course authoring |
| Mind | Interpretation, personalization, AI tutoring/coaching intelligence, recommendations, adaptation, provider abstraction | Identity, permissions, raw evidence authority, billing/entitlements, product navigation |
| Learn | Student learning delivery, teacher operational workspace, classes, assignments, submissions, instructional assessments and progress UX | Shared learner truth, teacher professional development, canonical content authoring |
| Coach | Speaking/pronunciation/fluency coaching experience and source evidence | Shared AI platform, independent learner model, provider credentials |
| Teach | Educator formation/professional growth, pathways, practice, reflection, professional evidence workflow and community | Student roster/class operations, institutional teaching grants, platform authorization |
| Admin | Platform/organization administration, governance workflows, membership/role management UX, institutional configuration and billing administration UX | Trusted authorization enforcement outside Core, learning delivery, analytics model ownership |
| Insight | Learning/institutional analytics, reporting, metric definitions, analytical projections and explainable signals | Source transaction records, permission grants, operational mutations |
| Studio | Canonical learning-object authoring, review, versioning and publication | Learner delivery, enrollment, attempts, grades, progress or learner profile |
| Campus | Institution-facing shell, institution context/orientation, role/entitlement-aware navigation, bounded orchestration and approved summaries | Seventh specialist product domain, separate membership store, duplicate Admin/Learn/Insight/Studio workflows |

---

## 5. Campus: the seventh recognizable experience, not the seventh product

### 5.1 Canonical position

Campus is an institutional experience layer backed by Institution Workspace context. It connects the institution to entitled specialist products. It is not a new product-domain owner.

- Six current products remain the only current top-level product family.
- Campus may have its own brand, shell, route, navigation and customer-facing experience.
- Campus must not be registered or sold as a seventh specialist product unless an explicit future decision changes its classification.
- Campus is not an entitlement bypass. Core resolves product entitlement and user authorization.
- Campus does not make a product available merely because it can render a link.

### 5.2 Campus may

- identify the active institution and user's role/context;
- preserve organization context during navigation;
- show role-aware, entitlement-aware product entry points;
- provide institution home/orientation and organization switcher;
- show member/group summaries from authorized Core projections;
- surface limited operational summaries;
- provide a return path to Campus from specialist products;
- launch an Admin-owned governance action through a supported Admin/Core contract;
- deep-link to Learn, Coach, Teach, Insight and Studio;
- display institution branding supplied through governed organization settings.

### 5.3 Campus must not

- maintain its own identity, membership, role, entitlement or billing database;
- make authorization decisions in the browser;
- implement a second member-management service;
- create/manage Learn assignments, submissions, grades or learning progress;
- implement full Insight analytics dashboards or its own metric definitions;
- author/publish canonical learning content outside Studio;
- implement Coach sessions or Teach professional-development workflows;
- store a second learner model or educator profile;
- query product-private databases to compose its home;
- treat a hidden navigation item as a security control.

### 5.4 Resolve groups/cohorts/assignments terminology

Campus roadmap and capability matrix refer to institutional groups/cohorts and assignments. These terms must be scoped precisely.

| Concept | Owner | Definition |
|---|---|---|
| Organization group/cohort | Core domain, administered through Admin; surfaced in Campus | Institution-level grouping for membership, access, reporting scope or program organization |
| Learn class/course group | Learn | Instructional group attached to a course/class and used for teaching delivery |
| Learn assignment | Learn | Learning task assigned to learners, with submission, assessment and progress lifecycle |
| Product access/seat assignment | Core entitlement domain, administered through Admin; surfaced in Campus | Product/capability access under an institution contract |
| Professional learning cohort | Teach | Educator-development group/pathway cohort and its workflow |
| Analytics cohort filter | Insight | Reporting projection over an authorized source group; not a separate membership record |

If Campus needs an "assign" action, its label and command must identify whether it means product access, organization cohort membership, or a Learn-owned instructional assignment. A generic Campus assignment engine is prohibited.

### 5.5 Campus repository placement

The inspected main tree contains apps/admin-portal, apps/learn-web, apps/coach-web, apps/teach-web, apps/insight-web, apps/studio-web, apps/web, apps/docs and apps/mobile. It does **not** contain a dedicated apps/campus-web root or an institution/campus route matching the inspected app-tree query.

Therefore:

- Do not claim that a dedicated Campus application is already implemented.
- The initial Campus shell may be delivered as a bounded route/experience in an existing application only if the host and ownership are explicitly chosen.
- The Campus roadmap's /institutions/[organizationId] route is a target contract, not proof the route exists.
- Creating apps/campus-web is a separate deployment/architecture decision. It is not required merely to give Campus a recognizable brand and shell.
- If Campus is initially hosted inside Admin, preserve strict separation between Campus presentation/orchestration and Admin governance services. A temporary host must not become a domain-ownership decision.

---

## 6. Product boundaries and permitted overlap

### 6.1 Learn ↔ Coach

**Shared:** canonical learner identity, authorized learner context, curriculum/competency identifiers, learning evidence, Mind interpretation and recommendations.

**Learn owns:** structured learning path, course/lesson delivery, instructional assignments, assessments and learning progress.

**Coach owns:** speaking/pronunciation/fluency coaching sessions and its product evidence.

**Mind owns:** reusable speaking interpretation, personalization and recommendations.

**Core owns:** trusted evidence persistence, learner context, authorization and approved derived observations.

**Prohibited:** Coach-only authoritative learner profile, Learn copying learner state into Coach, direct browser writes of Coach sessions or inferred traits, fabricated speech scores, or conflicting product-specific CEFR truths.

### 6.2 Learn ↔ Teach

The subject of the workflow determines the product:

- Learn: a teacher operates another learner's learning experience.
- Teach: a teacher or teacher-to-be develops their own professional competence.

Learn owns student rosters, classes, assignments, submissions, instructional progress and student intervention workflows. Teach owns educator pathways, professional courses, teaching practice, reflection, professional evidence, professional credentials and educator community.

Both use one canonical identity. Teach does not receive delegated access to student records merely because the user is a teacher.

### 6.3 Admin ↔ Campus

Admin is the administrative control plane. Campus is the institution-facing shell.

Admin owns governance workflows and Core-owned operations it configures. Campus may present a summary, route or bounded command that calls the Admin/Core owner contract.

Campus must not create parallel forms, business rules or persistence for membership, roles, entitlements, billing, audit or organization policy. Reusing a shared component is acceptable; copying the Admin domain service is not.

### 6.4 Admin ↔ Insight

Admin owns operational configuration and governance. Insight owns learning/institutional analytical definitions, aggregation and reporting experience.

Admin may show trusted operational facts required to administer the platform (e.g. current membership count, entitlement status, seats used). Insight owns analytical interpretation (e.g. retention trends, learning outcomes, cohort comparisons and intervention signals).

If a metric appears in both products, it must have one metric definition and source contract. Admin may consume a compact operational projection; it must not independently recalculate the metric with different semantics.

### 6.5 Admin ↔ Studio

Admin controls who may access Studio and which organization governance rules apply. Studio controls authoring, review, versioning and publication workflows.

Admin does not become a content editor. Studio does not grant its own entitlements or organization permissions. A Studio publish action verifies content-governance permission and target product/organization scope through trusted contracts.

### 6.6 Insight ↔ Studio

Insight may evaluate content usage, outcomes by content version and effectiveness signals. Studio owns canonical content and its lifecycle.

Insight can recommend revision; it cannot edit or publish canonical content. Studio may consume approved Insight reports to inform authoring. Effectiveness must be tied to stable content/version and competency IDs.

### 6.7 Insight ↔ Campus

Insight owns metrics, calculations, aggregation and reporting. Campus may show a small number of institution-level summaries when they help orientation or operations.

Campus uses an approved Insight/Core projection and preserves metric definition, timestamp/freshness and scope. It must not invent a second analytics pipeline or present partial counts as institutional outcomes.

### 6.8 Studio ↔ Learn

Studio authors and publishes canonical learning objects. Learn consumes published versions and owns delivery, enrollment, learner interaction, assessment execution and progress.

A published object is versioned. A learner attempt references the version actually delivered. Studio edits create a new version; they must not rewrite historical content associated with a completed attempt.

### 6.9 Teach ↔ Studio

Teach may consume Studio-authored professional-learning content and link educators into Studio authoring tasks where authorized. Teach owns the professional-development pathway and evidence requirements; Studio owns authoring and publishing mechanics.

Teach-specific evidence/credential requirements remain Teach/Core domain rules. Studio cannot issue a teacher credential merely because content is completed or published.

### 6.10 Admin/Insight/Studio ↔ Coach

Admin governs Coach access/entitlement. Insight may consume minimized speaking/fluency outcomes for authorized reporting. Studio may author structured practice content for Coach if the content contract supports it. Coach remains owner of its coaching session experience and operational workflow. Mind remains the shared interpretation layer.

---

## 7. Data ownership and source-of-truth contracts

### 7.1 General rule

A consumer may cache or project data only when the owning domain explicitly allows it. A projection is not a new source of truth. Every persisted record must have an accountable owner, authorized write path, lifecycle and provenance model.

Products must not write directly to Firestore from UI components for trusted domain mutations. Product API routes/server actions call Core-owned server services. Firestore is an implementation detail behind repositories and trusted server boundaries.

### 7.2 Canonical data ownership

| Data/domain | Authoritative owner | Write path | Consumer pattern | Prohibited duplicate |
|---|---|---|---|---|
| User identity | Core | Trusted identity lifecycle | Canonical user ID/reference | Product-local identity |
| Auth/session claims | Core | Trusted auth/admin operations | Verified token/session | Client-authored role claims |
| Organization | Core | Core service through Admin workflow | Scoped organization context | Campus-owned institution record |
| Membership | Core | Core membership API through Admin workflow | Authorized member projection | Separate Campus/Admin membership tables |
| Roles/permissions | Core | Policy-governed Core mutation | Role projection plus server enforcement | UI-only roles/product-local authorization |
| Product entitlements | Core | Contract/commerce entitlement lifecycle | Resolved capability projection | Plan-name checks in product UI |
| Subscription/contract | Core | Billing/contract service | Admin view; product entitlement resolver | Product-local subscription authority |
| Seat/usage ledger | Core | Trusted usage events/accounting | Admin/Insight projections | Independent product totals treated as final |
| Audit events | Core | Trusted append-oriented audit service | Scoped read-only timeline/report | Editable product audit logs |
| Course/lesson source | Studio | Authoring/review/publish service | Published content contract | Learn-local canonical copy |
| Course delivery state | Learn | Learn server operations | Learn views; authorized Insight projection | Studio-owned learner delivery state |
| Enrollment | Learn (instructional); Core (organization membership) | Learn/Core enrollment command | Learn and authorized projections | Conflating membership and enrollment |
| Assignment/submission | Learn | Learn server operations | Learn views; Insight projection | Campus/Teach parallel assignment records |
| Assessment definition | Studio | Studio authoring/publish workflow | Learn delivery contract | Independently edited question bank in Learn |
| Assessment attempt/result | Learn | Learn trusted API/Core evidence contract | Learn and Insight projections | Studio/Admin writes to learner results |
| Learning evidence | Core-governed | Product evidence submission contract | Mind and scoped consumers | Mutable product-private evidence history |
| Derived learner observation | Core persistence; Mind producer | Candidate → Core validation/approval | Learner Context contract | Product-local permanent AI conclusions |
| Learner context | Core projection | Core context service | Purpose-scoped response | Unrestricted product profile copies |
| Educator professional profile | Core-governed records; Teach owns workflow | Teach/Core contract | Teach and authorized projections | Conflicting educator identities |
| Qualification/credential | Core trusted record; Teach prepares/guides | Trusted review/award service | Teach/Admin/Learn scoped access | AI-only credential award or role-as-qualification |
| Teaching authorization | Core | Admin governance command with qualification checks | Learn enforcement | Teach/Admin UI-only grant |
| Analytics metric/projection | Insight for learning analytics; Core for platform operations | Governed projection pipeline | Insight UI; compact Campus/Admin views | Duplicate metric calculations |
| Institution branding | Core organization configuration | Admin-governed settings API | Campus/product theme context | Product-specific institution copies |
| Product registry | Shared config governance | Reviewed code change | Landing/Campus/deployment consumers | Separate product-name arrays |
| Product URLs | Shared config URL contract | Deployment/config change | Product Bridge/Campus | Hard-coded divergent URL maps |
| Design tokens | @lurexa/tokens | Shared design-system release | @lurexa/ui and all products | Product-local token forks |
| Shared UI primitives | @lurexa/ui | Shared component release | Product shells | Cloned design-system libraries |

### 7.3 Evidence, inference and context remain distinct

~~~text
LearningEvidence  = what was observed
LearnerInsight    = what Mind interprets from evidence
LearnerContext    = what a specific authorized caller may use for a stated purpose
~~~

- Evidence is source-attributed, versioned and immutable/append-oriented.
- An insight is a revisable interpretation with evidence basis, confidence, scope, expiry and provenance.
- Context is a minimized projection authorized for a product-purpose pair.
- Missing context is not evidence that a learner lacks a skill or preference.
- A product must not convert a temporary recommendation into a permanent learner fact.
- Mind must not silently overwrite evidence.
- Core must not treat a model-generated interpretation as a verified qualification or authorization.

### 7.4 Tenant and actor scope

Every organization-sensitive request must carry or resolve:

- authenticated actor identity;
- active organization/tenant context;
- requesting product and capability;
- requested action;
- target resource identifiers;
- applicable purpose;
- correlation/request identifier.

The server derives or verifies these values from trusted session and Core records. A client-supplied organizationId, role or product identifier is a request hint, not proof of authority.

For multi-organization users, active organization must be explicit and revalidated on every protected operation. Switching Campus must not carry stale tenant context into another product.

---

## 8. API and integration contracts

This section defines required contract boundaries. It does **not** prescribe endpoint names or claim every endpoint exists. Existing v1 learner contracts remain authoritative for their domains and should be reused.

### 8.1 Contract families

| Contract family | Owner | Purpose | Minimum requirements |
|---|---|---|---|
| Identity/session | Core | Establish canonical actor/session | Verified subject, issuer/audience, expiry, revocation |
| Organization context | Core | Resolve active institution/tenant | Organization ID, membership status, role projection, context version |
| Authorization decision | Core | Decide if actor may perform action | Actor, tenant, product/capability, resource, action, policy result/reason |
| Entitlement resolution | Core | Resolve purchased/granted access | Organization/user scope, product/capability, seats/limits, status, effective dates, source grant |
| Learning Evidence v1 | Core-governed | Accept immutable observations | Version, learner, actor, source, event type, timestamps, payload, reliability, provenance, idempotency |
| Learner Context v1 | Core | Return minimum context for declared purpose | Product, purpose, domains, tenant, freshness, policy, limitations |
| Mind Interpretation v1 | Mind | Interpret authorized evidence/context | Request/policy/model versions, purpose, evidence basis, confidence, limitations, expiry |
| Derived Observation Persistence v1 | Core | Approve/persist candidate Mind outputs | Evidence validation, scope, lifecycle, provenance, audit, supersession |
| Published Content | Studio schema owner; Core governs distribution/access | Deliver canonical content versions | Content ID/version/status, competency/objective, schema version, publication metadata |
| Learning Delivery | Learn | Execute published content | Content version, enrollment, assignment, attempt, assessment and evidence linkage |
| Analytics Projection | Insight; Core for platform operations | Expose trusted metrics | Metric ID/definition version, scope, as-of time, freshness, aggregation, limitations |
| Institutional UI/command | Core/Admin domain; Campus consumes | Render/initiate institution workflows | Role/tenant authorization, idempotency, audit result, stable return route |
| Product Bridge/URL | Shared config/platform | Navigate between products | Canonical product ID, destination, tenant context, allowlisted return URL, state/nonce |
| Notification | Core delivery; product owns intent | Send authorized messages | Template/intent, recipient scope, preference/consent, deduplication, delivery status |
| Scheduling | Core platform; product owns appointment meaning | Book/manage sessions | Actor/tenant scope, availability, booking lifecycle, cancellation, audit |

### 8.2 Common request envelope

The following is an illustrative shape, not a mandate to add a generic wrapper everywhere. Extend existing typed contracts only where a required field is missing.

~~~ts
type ProductRequestContext = {
  contractVersion: string;
  requestId: string;
  actorId: string; // resolved from verified authentication
  requestingProduct: ProductId;
  capability: string;
  organizationId?: string; // server-verified when tenant-scoped
  purpose?: string; // required for learner/educator context
  resource?: { type: string; id: string };
};
~~~

Do not trust client-supplied actor identity or authorization claims.

### 8.3 Common response envelope

~~~ts
type ContractResponse<T> = {
  contractVersion: string;
  requestId: string;
  status: "success" | "partial" | "unavailable" | "denied";
  data?: T;
  limitations?: string[];
  generatedAt: string;
};
~~~

Use domain-specific schemas where a generic envelope would obscure important invariants. Never return fabricated success payloads to keep a UI populated.

### 8.4 Authorization sequence

~~~text
1. Authenticate actor
2. Resolve canonical identity
3. Resolve active tenant/organization where required
4. Resolve product entitlement
5. Evaluate actor role + capability + resource scope
6. Validate purpose and data classification
7. Validate request schema and idempotency
8. Execute owner-domain operation
9. Persist trusted state through Core
10. Append appropriate audit/provenance
11. Return minimized response
~~~

Effective access is the conjunction of valid identity/session, active organization context where required, product/capability entitlement, actor permission for the action/resource, and policy/consent/data-scope approval.

A plan name, navigation tile, feature flag or product URL is never sufficient authorization.

### 8.5 Command ownership

A workflow may be initiated from a consumer experience, but the command executes through the domain owner.

| User action | Initiating experience | Executing owner |
|---|---|---|
| Invite member | Campus or Admin | Core membership/invitation command under Admin policy |
| Open course | Campus | Learn |
| Assign learning | Campus may deep-link | Learn assignment command |
| Grant teaching access | Admin | Core teaching-authorization service after qualification/scope validation |
| Recommend intervention | Insight may present | Mind/Insight recommendation; Learn/Teach executes its own workflow |
| Publish lesson | Studio | Studio publication workflow; Core governs access/distribution |
| Start coaching session | Coach | Coach server workflow; Core context; Mind intelligence |
| Change product entitlement | Admin | Core entitlement/commerce lifecycle |
| Change organization role | Admin | Core authorization/membership service |

A consumer must not call another product's private service directly. Use the published contract or Core-governed command boundary.

### 8.6 Versioning and compatibility

1. Cross-app/package/service contracts are typed and versioned.
2. Additive optional fields may be backward-compatible when old consumers can safely ignore them.
3. Removing/renaming fields, changing semantics, authorization meaning or event payload meaning is breaking.
4. Breaking changes require a new contract version, migration plan and compatibility window.
5. Producers must not emit a new schema before Core validators and required consumers can handle it.
6. Consumers reject unsupported major versions safely.
7. Persisted evidence/content retains the version used at creation/delivery.
8. Contract changes include producer, consumer and authorization tests.
9. Do not create product-specific duplicate DTOs for the same cross-product concept.
10. Do not expose server secrets, provider details or raw sensitive learner payloads in client contracts.

### 8.7 Events and asynchronous integration

Use asynchronous events when work may be slow, expensive, retryable or decoupled from the user's primary action. Names below are **illustrative future contract names**, not claims that these events already exist:

- learning.evidence.accepted.v1
- learning.observation.approved.v1
- content.version.published.v1
- organization.membership.changed.v1
- entitlement.grant.changed.v1
- learning.assignment.created.v1
- analytics.projection.refreshed.v1

Every event contract defines event ID/schema version, producer owner, tenant/subject scope, occurred/recorded timestamps, correlation/causation IDs, idempotency, data classification, retry/dead-letter behavior, ordering expectations, retention and replay policy.

Events communicate facts or commands; they do not replace authorization. Consumers re-check access before exposing resulting data. Do not introduce an event bus merely to hide unclear ownership.

### 8.8 Failure behavior

- Authorization failure is fail-closed.
- Provider unavailability returns a safe fallback or explicit unavailable state.
- A failed Mind refresh must not erase valid learning progress already accepted by Core.
- A stale analytics projection exposes as-of/freshness state.
- Duplicate idempotent evidence submission does not create duplicate records.
- Conflicting reuse of an idempotency key is rejected.
- A Campus link does not imply destination access.
- Offline events remain pending until server validation/reconciliation.
- Partial responses identify missing domains rather than silently substituting guesses.

---

## 9. Features that must be shared, not independently developed

### 9.1 Shared platform capabilities

The following have one shared implementation or one centrally governed contract. Products may have their own screens/adapters but must not independently recreate the underlying capability.

| Shared capability | Canonical home | Product-specific variation allowed |
|---|---|---|
| Identity/authentication | Core/auth platform | Login presentation, onboarding copy, entry routes |
| Session/token verification | Core server boundary | Client session display and safe refresh UX |
| Organization/tenant context | Core | Institution switcher presentation |
| Authorization/policy evaluation | Core | Permission-aware UI states |
| Product entitlement resolution | Core | Product-specific locked/upgrade explanation |
| Billing/subscription/contract/usage authority | Core | Product-specific billing context and usage display |
| Audit-event recording | Core | Domain-specific payloads through shared audit contract |
| Learner evidence envelope/persistence | Core | Product-specific event payload schemas |
| Learner context projection | Core | Purpose-specific domain selection through approved policy |
| Mind interpretation gateway/orchestration | Mind | Product-specific task prompts and UX within policy |
| AI provider selection and quotas | Mind/AI Gateway + Core capability authorization | Product-specific capability definitions and experience limits |
| Speech provider access/quota | Core authorization + Speech Gateway/Mind as defined by speech architecture | Coach-specific task UX and output presentation |
| Derived observation lifecycle | Core persistence + Mind producer | Product-specific display and feedback |
| Product registry/classification | @lurexa/config/product-registry | Landing-page order and product copy |
| Product URL/deep-link contract | @lurexa/config | Local routes and CTA copy |
| Design tokens | @lurexa/tokens | Approved semantic themes and product identity tokens |
| Shared UI primitives | @lurexa/ui | Product compositions and domain-specific components |
| Forms/validation foundations | Shared UI/tooling + Zod conventions | Domain schemas and interaction sequence |
| Error/empty/loading/access-denied primitives | Shared UI | Product-specific explanation and recovery |
| Accessibility primitives/testing baseline | Shared design system/governance | Product-level contextual testing |
| Localization infrastructure | Shared i18n package | Product-owned translations and terminology |
| API client/authenticated request helpers | @lurexa/sdk or approved shared backend client | Domain-specific typed methods |
| Observability/correlation conventions | Shared platform | Product-specific dimensions/dashboards |
| Offline sync envelope/reconciliation | Core | Product-specific local cache/queue UX |
| File/media storage and signed access | Core | Product-specific upload/authoring UX |
| Notification delivery/preferences | Core | Product-specific intent/content |
| Scheduling infrastructure | Core | Product-specific booking types and user flow |
| Feature-flag evaluation/rollout | Core/platform | Product-specific flag names/presentation |
| Security/data-classification policy | Core/platform governance | Product-specific risk controls |

### 9.2 Capabilities that remain product-specific

Do not over-centralize. These must not become one generic cross-product application merely because they share primitives:

- Learn course/lesson delivery and instructional workflow.
- Coach speaking session and pronunciation practice experience.
- Teach professional-development pathways, educator practice and reflection.
- Admin institutional governance and administration UX.
- Insight analytics exploration, metric interpretation and reporting UX.
- Studio authoring, review and publication UX.
- Campus institution orientation and navigation.
- Product-specific pedagogy and content.
- Product-specific visual identity and navigation composition.
- Product-specific domain workflows.

The correct pattern is shared infrastructure/contracts plus specialist product experiences—not one generic UI that forces every product into the same workflow.

### 9.3 Reuse decision test

Before creating a new implementation, answer:

1. Is this a domain rule, presentation component, infrastructure primitive or product-specific workflow?
2. Which capability owns the rule and authoritative state?
3. Does a supported shared service/package already exist?
4. Is the proposed reuse truly the same behavior, or only superficially similar?
5. Can the existing owner expose a typed contract instead of another product implementing the rule?
6. Would sharing introduce an inappropriate dependency or expose excess data?
7. What tests prevent a second implementation from appearing later?

If two products need the same underlying rule but different UX, share the rule/service and keep the UX separate. If they only look similar but have different domain semantics, do not force them into one service.

---

## 10. Repository and package boundary mapping

### 10.1 Verified application roots at inspected baseline

| Path | Classification | Responsibility |
|---|---|---|
| apps/learn-web | Lurexa Learn | Learner LMS and Learn teacher operational workspace |
| apps/coach-web | Lurexa Coach | Speaking/pronunciation product surface |
| apps/teach-web | Lurexa Teach | Educator professional-development product |
| apps/admin-portal | Lurexa Admin | Platform and organization administration |
| apps/insight-web | Lurexa Insight | Analytics and reporting |
| apps/studio-web | Lurexa Studio | Content authoring |
| apps/web | Parent Lurexa ecosystem surface | Public ecosystem/marketing and product discovery |
| apps/docs | Ecosystem documentation surface | Documentation |
| apps/mobile | Lurexa Learn mobile surface at current registry baseline | Not a separate current product |

No dedicated apps/campus-web root was present in the inspected tree. Campus hosting/route placement therefore remains an implementation decision, not an existing verified app boundary.

### 10.2 Verified shared package roots

| Package | Classification | Boundary |
|---|---|---|
| @lurexa/backend | Production implementation | Shared server implementation; explicit server-only subpaths for privileged Core/Mind services |
| @lurexa/ui | Production shared UI | Shared component grammar/primitives; no privileged persistence/provider logic |
| @lurexa/utils | Production shared utility | Runtime-neutral helpers |
| @lurexa/types | Contract | Canonical cross-product/domain types |
| @lurexa/config | Contract | Product registry, URL/config contracts and runtime-neutral configuration |
| @lurexa/sdk | Contract | Typed product-facing service/contract helpers; never an authority store |
| @lurexa/tokens | Contract | Canonical design-token source |
| @lurexa/i18n | Shared infrastructure | Localization infrastructure |
| @lurexa/eslint-config | Test/tooling | Shared lint configuration |
| @lurexa/typescript-config | Test/tooling | Shared TypeScript configuration |

The inspected package policy marks @lurexa/auth and @lurexa/database as retired package names. Do not recreate them as parallel authorities. Their retirement does not move trust into product UI code; current Core/backend boundaries remain authoritative.

### 10.3 Physical code location is not domain ownership

@lurexa/backend currently hosts multiple services, including Core and early Mind implementations. That does not mean Core and Mind have merged ownership.

Keep explicit module boundaries:

- Core services: packages/backend/src/core/*.server.ts
- Mind services: packages/backend/src/mind/*.server.ts
- Other privileged server modules: explicit *.server subpaths consistent with package export policy.
- Browser-safe root exports must not expose privileged Firebase Admin, payment, authorization, Core or Mind implementations.

Do not rename or split packages solely to make folders mirror conceptual architecture. Split only when cohesion, security, scaling, ownership or deployment requirements justify it and an ADR approves the change.

### 10.4 Repository documentation links

After product-owner ratification, add links to this specification from:

- AGENTS.md
- .agents/rules/lurexa-architecture.md
- .ai/architecture/architecture.md
- .ai/architecture/decisions.md
- .ai/context/products.md
- Docs/Architecture/Capability Architecture.md
- Docs/Architecture/Capability Interaction Matrix.md
- Docs/Architecture/Dependency Graph.md
- Docs/Architecture/Repository Capability Mapping.md
- Docs/Product/Product Portfolio and Boundaries.md
- Docs/Design/PRODUCT_REGISTRY_CONSUMER_GOVERNANCE.md

Add links rather than copying the entire specification into every helper file.

---

## 11. Design-system and experience inheritance

### 11.1 Shared foundation

All six products and Campus inherit:

- canonical design tokens from @lurexa/tokens;
- shared primitives and interaction grammar from @lurexa/ui;
- shared accessibility, focus, form, feedback, loading and error conventions;
- shared typography, spacing, color, radius, elevation and motion semantics;
- shared localization infrastructure;
- shared navigation/deep-link conventions where applicable.

### 11.2 Product differentiation

Products may define product-specific brand expression within Lurexa tokens, navigation/information architecture, domain-specific templates/components, language/tone and interaction patterns justified by the domain.

Products must not fork foundational buttons, dialogs, inputs, tables, menus, notification primitives, focus behavior, token values or accessibility fixes.

### 11.3 Campus visual position

Campus is an institutional experience brand using the shared design system. It may include institution logo/name and approved accent configuration. Institution branding must not alter semantic status colors, security indicators, accessibility requirements or specialist product identity.

### 11.4 Component ownership rule

A component belongs in @lurexa/ui only when its behavior and semantics are genuinely reusable. A component belongs inside a product when it encodes product-specific domain language or workflow.

Examples:

- Shared: Button, Dialog, FormField, DataTable primitives, StatusBadge primitive, ProductSwitcher shell primitive, accessible navigation primitives.
- Product-specific: Learn Assignment Builder, Coach Pronunciation Target Card, Teach Professional Portfolio, Admin Entitlement Editor, Insight Cohort Comparison, Studio Lesson Version Review, Campus Institution Overview.

Do not move every component into the shared package. Reuse is not a reason to erase domain ownership.

---

## 12. Security, privacy and governance invariants

The following rules are release-blocking:

1. Every protected operation is authorized server-side.
2. Organization and tenant scope is verified for every tenant-sensitive read/write.
3. Platform super_admin and organization owner/admin scopes remain separate.
4. Product entitlements and actor permissions are evaluated independently.
5. Product navigation does not grant access.
6. Campus does not grant permissions and Mind does not grant access.
7. Raw evidence, derived observations and minimized context remain distinct.
8. AI output is untrusted until schema, policy, evidence-basis and purpose validation pass.
9. AI output cannot directly change role, entitlement, qualification, teaching authorization or billing state.
10. Sensitive learner/educator data is minimized before provider calls.
11. Product clients cannot write trusted records directly to Firestore.
12. Audit records for consequential governance actions preserve actor, target, tenant, action, timestamp and outcome.
13. Product consumers receive only data necessary for approved purpose.
14. Analytics uses aggregation/minimization where individual detail is unnecessary.
15. Search, cache, event and offline queue results are re-authorized before use.
16. Cross-product links validate destination and return URLs; arbitrary open redirects are prohibited.
17. Institution context is not trusted solely because it appears in a URL or browser state.
18. Credentials/provider secrets never enter client bundles, product registry or browser-safe packages.

---

## 13. Architecture regression tests and acceptance gates

The specification must be enforced through scripts, tests and CI—not prose alone.

### 13.1 Product classification

- Exactly six entries are classified as current top-level products.
- Campus is classified as an institutional experience/surface, not a seventh product.
- Docs remains an ecosystem surface.
- Community remains inactive until formally activated.
- Deployment, navigation, recommendations and product switchers consume the canonical registry.
- apps/mobile remains classified according to the current registry and does not accidentally become a new product.

### 13.2 Ownership and dependency

- Core modules do not import product app code.
- Mind does not own authentication, authorization or direct authoritative persistence.
- Product UI does not import server-only Core/Mind modules.
- Product UI does not import Firebase Admin or provider credentials.
- Products do not import another product's private service/database adapter.
- Campus does not write membership, role, entitlement, billing, assignment, analytics or content records directly.
- Admin does not recalculate Insight-owned learning metrics.
- Insight does not mutate Admin/Core operational state.
- Studio does not write Learn attempts/progress.
- Teach does not access student rosters through professional-growth routes.

### 13.3 Data integrity

- Learning evidence is versioned, validated, provenance-bearing and idempotent.
- Evidence cannot be silently overwritten by AI interpretation.
- Derived observations have evidence basis, confidence, scope and lifecycle.
- Learner Context is purpose-scoped and minimized.
- Cross-tenant requests fail closed.
- A user cannot read another learner's context without a separately approved delegated-access policy.
- Organization membership and course enrollment remain separate.
- Published content versions are stable and attempts reference the delivered version.
- Credential/qualification records cannot be created by ordinary clients or unreviewed AI output.

### 13.4 UI and product boundaries

- Learn teacher operational routes remain under Learn.
- Teach does not contain student class/roster/assignment operations.
- Campus is an institution shell and does not duplicate specialist workflows.
- Admin is the governance control plane.
- Insight is the analytics product.
- Studio is the authoring product.
- Shared tokens/components are used rather than copied.
- Product-specific visual identities remain recognizable.

### 13.5 Contract verification

For every cross-product contract, verify schema, version compatibility, authorization/purpose, idempotency/retry where relevant, denial/unavailable states, data minimization, privacy-safe correlation logging and at least one producer-to-consumer integration path.

### 13.6 Pull request architecture checklist

A PR that adds/changes a capability must answer:

- What is the capability?
- Who is its single accountable owner?
- Which authoritative records does it create or mutate?
- Which contracts does it expose or consume?
- Which products are producers and consumers?
- Does it duplicate an existing service, schema, metric or UI primitive?
- Does it cross tenant, role, entitlement or data-classification boundaries?
- Does it require a new event, contract version or ADR?
- Which regression test prevents ownership drift?
- Which architecture documents must be updated?

A PR without a clear owner or authoritative write path must not be approved.

---

## 14. Implementation and reconciliation sequence

This is an architecture reference. Apply it incrementally; do not trigger a speculative full refactor.

### Phase 0 — Ratify and establish the source of truth

1. Product owner reviews ownership map and Campus classification.
2. Resolve conflicts with current normative documents.
3. Mark this document authoritative for cross-product boundaries.
4. Add links from agent instructions and architecture index.
5. Record material new decisions as ADRs.

**Exit:** one accepted boundary reference; no duplicate/conflicting product catalog.

### Phase 1 — Reconcile the capability registry

1. Compare every registered capability with ownership tables.
2. Ensure every capability has an accountable domain owner.
3. Distinguish product entitlement from actor authorization.
4. Distinguish product capability from experience/shell feature.
5. Add owner, producer, consumer, data classification, authorization requirement and contract version where missing.
6. Reject capabilities with no owner or ambiguous write path.

**Exit:** capability registry and ownership map agree.

### Phase 2 — Reconcile data/API contracts

1. Inventory existing Core/Mind/product contracts.
2. Reuse Learning Evidence, Learner Context, Mind Interpretation and Derived Observation Persistence v1.
3. Add organization-context and entitlement contracts where implementation lacks them.
4. Define published-content and analytics-projection contracts.
5. Identify product-to-product calls bypassing supported boundaries.
6. Add contract tests before changing consumers.

**Exit:** all cross-product interactions have a documented owner and contract.

### Phase 3 — Reconcile shared packages and application boundaries

1. Verify package-boundary manifest.
2. Map backend modules to Core, Mind or product domain.
3. Remove browser-side privileged mutations.
4. Centralize repeated auth, entitlement, URL, UI and provider logic only where ownership is clear.
5. Do not create new packages unless a justified ADR identifies boundary and migration.
6. Ensure Campus is an experience layer, not a new product classification.

**Exit:** no new runtime capability enters through a parallel or unowned package.

### Phase 4 — Product overlap remediation

Prioritize by trust and duplication risk:

1. Identity, authorization, tenant and entitlement duplication.
2. Learner/evidence/derived-observation duplication.
3. Billing/usage/credential/teaching-authorization duplication.
4. Admin/Campus membership and governance overlap.
5. Insight metric duplication and unsupported/fabricated values.
6. Studio/Learn content-version and assessment ownership.
7. Shared UI/token duplication.
8. Product navigation and cross-product context continuity.

**Exit:** each overlap is a permitted consumer relationship or documented, tested owner-domain command.

### Phase 5 — Enforce through CI and review

1. Add/extend architecture verifiers.
2. Add boundary tests to CI.
3. Add this specification to architecture review checklist.
4. Add ownership questions to PR template/review guidance.
5. Track violations as explicit technical debt with owners and removal criteria.

**Exit:** new PRs cannot casually reintroduce known duplicate ownership patterns.

### Phase 6 — Validate end-to-end ecosystem loops

At minimum test:

- Learn evidence → Core persistence → Mind interpretation → Core-approved observation → Learn adaptation.
- Learn learner context → Coach session adaptation → Coach evidence → shared learner loop.
- Studio publication → Learn delivery → version-linked learner evidence → Insight reporting.
- Teach professional evidence → trusted review → Core credential/qualification state → Admin teaching authorization → Learn enforcement.
- Admin membership/entitlement governance → Campus navigation projection → destination product authorization.
- Insight signal → authorized recommendation → owner product executes intervention workflow.

**Exit:** each cross-product loop works without profile copying, client-to-client trust or duplicate domain services.

---

## 15. Known implementation facts and gaps at inspected baseline

This section prevents the specification from being mistaken for a claim that every target capability is complete.

### 15.1 Confirmed repository facts

At main commit b3e5112cf23349da294640bd768488c8efae65d3:

- The repository has separate app roots for Learn, Coach, Teach, Admin, Insight and Studio.
- It also has ecosystem web, docs and mobile app roots.
- Product registry governance requires exactly six current products.
- Campus has a product definition, capability matrix and implementation roadmap, and is classified as an institutional experience rather than a sibling product.
- The repository has a shared package-boundary policy.
- @lurexa/auth and @lurexa/database are recorded as retired package names in that policy.
- Core/Mind conceptual boundaries and Learner Model rules are documented.
- Learning Evidence, Learner Context, Mind Interpretation and Derived Observation Persistence v1 contracts are documented.
- LEARNER_CONTRACTS_V1.md describes a narrow implemented learner-contract baseline, including Core-governed evidence persistence, scoped learner context and a deterministic Mind interpretation path.
- Repository Capability Mapping describes a first Learn evidence → Mind interpretation → Core persistence → scoped context loop and a first Coach context consumer.
- Educator governance documentation distinguishes qualification from teaching authorization and places trusted authorization under Core, with Admin as governance workflow and Learn as enforcement consumer.
- No dedicated Campus app root was present in the inspected tree.

### 15.2 Do not infer implementation from documentation

The existence of a product app, roadmap, contract, registry entry or UI route does not prove full production readiness.

Before marking a capability implemented, verify its server-side service, repository/security rules, authorization path, consumer, tests/CI, production configuration/deployment, failure behavior and audit behavior.

### 15.3 Implementation-level audit targets

Inspect these before claiming full compliance:

1. Campus hosting and route placement, including any bounded shell outside the app-root inventory.
2. Organization authorization and membership lifecycle across every product.
3. Entitlement resolution and product-specific capability enforcement across all apps.
4. Canonical billing, usage and subscription lifecycle ownership.
5. Full Insight metric definitions, projections, freshness and data lineage.
6. Studio content schema, review, publication, version immutability and Learn consumption.
7. Cross-product URL and organization-context propagation for all six product apps.
8. Shared notification, scheduling, offline and media services.
9. Teach qualification lifecycle, verified credentials and Learn teaching authorization enforcement.
10. Architecture regression tests for all product boundaries in this document.

These are audit targets, not assertions that every listed feature is missing.

---

## 16. Decisions requiring explicit product-owner ratification

This is a proposed normative reference. Ratify these points before treating it as final authority:

1. **Campus classification:** confirm Campus remains an institutional experience layer and not a seventh current product. This matches the inspected registry governance and Campus definition.
2. **Campus hosting:** choose whether the first Campus shell lives inside an existing app or receives a dedicated app later. No apps/campus-web root was found.
3. **Organization groups vs Learn classes:** confirm organization cohorts belong to the Core/Admin institutional domain, while instructional classes/groups belong to Learn.
4. **Campus assignments wording:** remove or precisely scope generic "assignments" in Campus docs so it cannot be mistaken for the Learn assignment lifecycle.
5. **Analytics projections:** confirm Insight owns learning analytics definitions while Core owns platform-operational projections; Admin/Campus consume approved summaries.
6. **Capability registry schema:** ratify owner/producer/consumer/data-classification/contract metadata and align the executable registry.
7. **Shared services:** confirm which infrastructure services are already Core-owned versus product-local, especially scheduling, notifications, offline synchronization and media access.

Do not infer a product-owner decision from code, an environment variable, URL, roadmap item or AI recommendation.

---

## 17. Non-negotiable architecture rules

1. Six current products; Campus is the institutional experience layer, not a seventh product.
2. Core owns identity, tenancy, authorization, entitlements, trusted persistence and authoritative records.
3. Mind interprets authorized evidence; it does not grant access or own raw evidence.
4. One persistent cross-product Learner Model, not one profile per product.
5. Evidence, interpretation and context are separate data classes.
6. Learn owns student learning delivery and teacher operational workspace.
7. Coach owns speaking/pronunciation coaching experience.
8. Teach owns educator professional learning and formation.
9. Admin owns institutional governance workflows; Core enforces trusted decisions.
10. Insight owns learning analytics definitions/reporting; it does not mutate source records.
11. Studio owns canonical content authoring, review, versioning and publication.
12. Campus owns institutional orientation, continuity and bounded orchestration; it does not duplicate specialist workflows.
13. Products integrate through versioned, authorized contracts—not direct database sharing or profile copying.
14. Shared UI, tokens, identity, authorization, URL, entitlement, provider and observability foundations are reused.
15. Product-specific workflows and visual identities remain distinct.
16. Every capability has one accountable owner and one authoritative write path.
17. No capability is complete until ownership, contract, authorization, data lifecycle, tests and consumers are defined.

## 18. Related authoritative documents

Read this specification with:

- Docs/00-Lurexa-Bible.md
- Docs/Architecture/Capability Architecture.md
- Docs/Architecture/Capability Interaction Matrix.md
- Docs/Architecture/Dependency Graph.md
- Docs/Architecture/Repository Capability Mapping.md
- Docs/Architecture/LUREXA_PLATFORM_PACKAGE_BOUNDARIES.md
- Docs/Architecture/LEARNER_CONTRACTS_V1.md
- Docs/Architecture/Learning Evidence Contract v1.md
- Docs/Architecture/Learner Context Contract v1.md
- Docs/Architecture/Mind Interpretation Contract v1.md
- Docs/Architecture/Derived Observation Persistence Contract v1.md
- Docs/Architecture/LUREXA_EDUCATOR_GOVERNANCE_ADMIN.md
- Docs/Architecture/LUREXA_LEARN_TEACH_PRODUCT_BOUNDARY.md
- Docs/Product/LUREXA_CAPABILITY_REGISTRY.md
- Docs/Product/LUREXA_CAMPUS_PRODUCT_DEFINITION.md
- Docs/Product/LUREXA_CAMPUS_CAPABILITY_MATRIX.md
- Docs/Product/LUREXA_CAMPUS_IMPLEMENTATION_ROADMAP.md
- Docs/Product/Product Portfolio and Boundaries.md
- Docs/Design/PRODUCT_REGISTRY_CONSUMER_GOVERNANCE.md
- Docs/Design/CROSS_PRODUCT_URL_CONTRACT.md
- AGENTS.md

---

## Final architectural recommendation

Lurexa should not solve overlap by isolating products. Its commercial value comes from continuity: one identity, one trusted institutional context, one evolving learner model, shared intelligence and specialist experiences that cooperate.

It should also not solve overlap by merging products into one application. That would blur user jobs, create an oversized codebase and make ownership harder to enforce.

The correct architecture is:

- **One shared foundation:** Core + Mind.
- **Six specialist products:** Learn, Coach, Teach, Admin, Insight and Studio.
- **One institutional experience where needed:** Campus.
- **One canonical source for each domain record and business rule.**
- **Many authorized consumers, but no competing owners.**

The practical test for every new feature is simple:

> If this feature is removed from one product, which domain still owns the record, rule and lifecycle? If the answer is unclear—or two products claim to own it—the boundary is not ready for implementation.


---

## 19. Product-owner clarifications and binding interpretation (2026-12-16)

This section records explicit product-owner clarifications made after the initial draft. Where earlier sections describe these matters as unresolved or merely proposed, this section supersedes that uncertainty.

### 19.1 Campus is the institutional workspace of Admin

Campus is the institutional workspace experience of Lurexa Admin. It is not a seventh core product, not a separate institutional product competing with Admin, and not a separate owner of institutional records or workflows.

- Admin owns the institutional administration domain and its workflows.
- Campus is the recognizable institutional workspace through which authorized institutional users experience and access Admin capabilities.
- Campus provides the institutional home, organization context, navigation, role-aware views, coordination and presentation.
- Core owns canonical identity, organization, membership, authorization, entitlement and trusted persistence records.
- Campus may have its own recognizable name, visual identity, shell and routes without becoming an independent product domain.
- The intended repository home is the Admin application, apps/admin-portal. A separate Campus deployment is not required to establish the workspace. Any future deployment split must be justified by a technical ADR and must preserve Admin ownership of the institutional domain.

Campus therefore belongs in the Admin product experience. The application may internally separate workspace presentation from administrative domain services, but it must not create separate Campus services or records for membership, roles, entitlements, billing, cohorts or institutional governance.

### 19.2 Organization cohorts and instructional classes are distinct

- **Organization cohorts/groups:** Core owns authoritative records and tenant policy; Admin owns the institutional governance workflow; Campus presents the Admin workspace. These groups organize institutional membership, programs, access, reporting scope or institution-level operations.
- **Instructional classes/course groups:** Learn owns these records and workflows. They organize teaching delivery, teachers, learners, lessons and instructional activity.
- **Professional-learning cohorts:** Teach owns educator-development cohort workflows.
- **Analytics cohort filters:** Insight owns analytical projections over authorized source cohorts; a filter is not a second membership record.

An organization cohort may be a source of eligible learners for a Learn class, but it is not itself a Learn class. The relationship must be explicit and authorized; changes to one do not silently mutate the other.

### 19.3 Assignment terminology and ownership

The word "assignment" must always be qualified by its domain.

| Assignment meaning | Owner | Example and lifecycle |
|---|---|---|
| Institutional allocation/assignment | Admin workflow; Core owns trusted records/enforcement; Campus presents | Add members to an organization cohort, allocate licenses, assign a program to a cohort or associate an educator with an institutional responsibility |
| Instructional assignment | Learn | Assign a lesson/exercise/assessment to a class or learner; manage due dates, attempts, submissions, grading, feedback and progress |
| Educator-development task | Teach | Assign professional practice, reflection or development work within an educator pathway |

Campus may present and initiate Admin-owned institutional allocation workflows because it is Admin's institutional workspace. It must not implement a generic assignment engine that combines institutional allocation, student learning tasks and educator-development tasks.

When an administrator wants to create a learning task, Campus should deep-link or hand off to the Learn-owned workflow with authorized context. When the administrator wants to allocate a cohort, program, responsibility or product license, Campus should use the Admin/Core owner workflow. UI labels should identify the object and action (for example, "Add members to cohort", "Allocate licenses", "Assign program to cohort", or "Create Learn assignment") rather than use an ambiguous "Assign" command.

### 19.4 Analytics ownership

- Insight owns learning analytics: metric definitions, learning-data aggregation, cohort comparisons, learning outcomes, intervention signals and learning reports.
- Core owns platform-operational projections: identity/access operations, membership and entitlement status, billing/usage ledger projections, audit and platform health/operational telemetry.
- Admin and Campus may present approved operational summaries from Core and approved learning-analytics summaries from Insight.
- Insight may consume authorized platform-operational aggregates for a report only through an explicit contract. It does not become the source of truth for those operational records.
- Admin and Campus must not independently calculate learning analytics or redefine Insight metrics.

### 19.5 Centralization policy: centralize authority, not every workflow

Centralization means one accountable owner and one authoritative implementation or contract. It does not mean one giant service, one application or one deployment. Shared modules may remain within the existing backend package when that is the safest and most cohesive implementation. Package/service splits require a technical reason and an ADR.

#### A. Centralize immediately: trust, identity and access

| Capability | Owner | Required shared implementation |
|---|---|---|
| Identity/authentication | Core | One canonical identity and trusted authentication/session lifecycle |
| Session/token verification | Core | One server-side verification policy |
| Organization/tenant identity | Core | One canonical organization identity and tenant resolution |
| Organization membership | Core | One authoritative membership record and lifecycle |
| Roles, permissions and policy evaluation | Core | One authorization model and enforcement boundary |
| Product entitlements and grants | Core | One resolution path for consumer subscriptions and institutional contracts |
| Billing, contracts and usage authority | Core | One trusted commercial and usage ledger with entitlement synchronization |
| Audit infrastructure | Core | One trusted, append-oriented audit contract/service |
| Trusted persistence conventions | Core | One authoritative write boundary for shared records |
| Cross-product contract governance | Shared architecture/Core governance | One schema/versioning policy for shared domain concepts |

Products own the relevant screens and workflows, but they invoke these shared owner contracts. They must not maintain parallel identity, membership, permission, entitlement or billing authorities.

#### B. Centralize platform intelligence and evidence foundations

| Capability | Shared owner | What remains product-specific |
|---|---|---|
| Learner Model persistence | Core | Products submit their own validated evidence |
| Evidence envelope/validation | Core-governed contracts | Learn, Coach and approved sources define event semantics and source metadata |
| Learner Context assembly and policy | Core | Each consumer declares product, purpose and required context domains |
| Derived observation lifecycle | Mind produces interpretations; Core validates/persists trusted records | Products present and use authorized observations |
| AI interpretation/orchestration | Mind | Learn tutoring, Coach speaking feedback, Teach educator reflection and Studio authoring assistance remain distinct tasks |
| AI provider routing/policy/quota integration | Mind/AI Gateway with Core entitlement authorization | Product-specific capabilities, quotas and UX |
| Speech provider access/metering | Shared speech/provider gateway with Core authorization | Coach owns coaching pedagogy and user-facing session workflow |
| Curriculum/competency identifiers | Shared curriculum contracts/governance | Products sequence and teach competencies differently |
| Published-content contract | Studio owns source/version lifecycle; shared contract governs consumption | Learn/Coach/Teach consume supported published formats |
| Learning analytics | Insight | Admin/Campus display approved summaries but do not calculate independent learning metrics |
| Platform-operational projections | Core | Admin/Campus present operational status; Insight consumes approved aggregates only through explicit authorization |

Mind is a shared intelligence layer, not a generic product workflow. The educational task, task-specific policy and interaction design remain with the product owner.

#### C. Centralize infrastructure behind contracts; keep domain workflows local

| Infrastructure | Shared owner/contract | What stays product-owned |
|---|---|---|
| Notification delivery, preferences and provider adapters | Core/shared delivery infrastructure | Product owns notification intent, recipient rules, message content and trigger semantics |
| Scheduling primitives and calendar-provider integration | Shared scheduling infrastructure when adopted | Product owns appointment type, participants, eligibility, cancellation rules and session lifecycle |
| File/media storage, signed URLs and access control | Core storage/access infrastructure | Studio owns content metadata/versioning; Coach owns coaching artifacts; Learn owns instructional-resource semantics |
| Offline sync envelope and reconciliation conventions | Core platform contract | Learn owns offline learning UX, local learning queue and task-specific reconciliation; other products adopt only when needed |
| Search/indexing infrastructure | Shared platform infrastructure | Domain owner defines searchable fields, visibility and meaning; results are re-authorized |
| Email/SMS/push provider adapters | Core/shared delivery infrastructure | Product owns purpose, content and recipient policy |
| Export/download security primitives | Shared platform | Insight owns learning report definitions; Admin owns administrative export semantics |
| Form controls and validation primitives | @lurexa/ui and shared tooling | Products own domain schemas and business validation |
| Error/loading/empty/access-denied primitives | @lurexa/ui | Product owns contextual explanation and recovery |
| Observability, tracing and correlation conventions | Shared platform | Products own domain-specific events and dashboards |
| Localization infrastructure | @lurexa/i18n | Products own translations, terminology and instructional language |
| API client/authenticated request helpers | @lurexa/sdk or approved backend clients | Domain-specific methods and workflow orchestration remain with owner |
| Feature-flag infrastructure | Core/platform | Products own feature semantics; flags never replace authorization |

Do not centralize a service merely because two screens have similar controls. Centralize when the underlying infrastructure, security policy or lifecycle is genuinely shared.

#### D. Keep specialist domain workflows in their products

- **Learn:** course delivery, instructional classes, enrollments, instructional assignments, submissions, assessments, grading/feedback and learning progress.
- **Coach:** speaking sessions, pronunciation practice, coaching plans, feedback presentation and speaking goals.
- **Teach:** educator-development pathways, teaching practice, reflection, professional portfolios and educator-development tasks.
- **Admin:** institutional governance, organization management workflows, membership administration UX, institutional cohorts, programs, institutional allocations, licenses and configuration. Core remains authoritative for trusted membership/role/entitlement records and enforcement.
- **Insight:** learning analytics, metric definitions, cohort comparisons, outcome analysis and learning reports.
- **Studio:** curriculum/content authoring, review, versioning and publication.
- **Campus:** Admin's institutional workspace presentation: institution home, administrative navigation, institutional context, role-aware views and coordination of Admin capabilities. Campus does not become an independent workflow or data owner.

#### E. Centralization sequence

1. **Trust first:** identity, tenant context, membership, authorization, entitlements, audit and billing/usage authority.
2. **Learner/intelligence foundations:** evidence contracts, Learner Model persistence, Learner Context, Mind interpretation and derived-observation lifecycle.
3. **Integration foundations:** product registry, product URLs/deep links, SDK, design tokens, shared UI primitives, localization, observability and error conventions.
4. **Operational infrastructure:** notification delivery, scheduling primitives, storage/media access, offline synchronization, search and export infrastructure—only where a real cross-product need and stable contract exist.
5. **Preserve specialist workflows:** do not move product-owned domain rules into Core merely to maximize reuse.

This is a migration priority, not a claim that every service is already implemented.

### 19.6 Remaining implementation work

The product boundaries above are now clarified. The remaining work is not to decide whether Campus belongs to Admin, whether cohorts are institutional or instructional, or whether Insight owns learning analytics. Those are settled.

The remaining engineering work is to reconcile the executable capability registry, inspect current implementations against these ownership boundaries, determine which shared operational services already exist, and plan migrations for any duplicated or bypassing implementations. The architecture must not claim a service is implemented centrally until its server-side owner, contracts, authorization, tests and production behavior have been verified.
