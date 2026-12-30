# Lurexa B2B Pilot & Case Study Readout Playbook

> **Public-Repo Redaction & Reconciliation Notice (2026-12-28):** Active execution sequencing is governed by root [`ROADMAP.md`](../../ROADMAP.md). **Internal B2B per-seat quoting bands and teacher payroll floors have been redacted from this public repository** and maintained strictly in private operational records (`ROADMAP.private.md`, gitignored). International card/invoice settlement targets a provider-agnostic Global MoR (**Dodo Payments**; `Paddle Billing v2` dormant/optional).

**Status:** Authoritative B2B Sales, Pilot Delivery & Case Study Measurement Playbook (Commercial v2.0 — Reconciled 2026-12-28)  
**Effective Date:** 2026-12-13 (Redacted & reconciled 2026-12-28)  
**Reconciled With:** [`ROADMAP.md`](../../ROADMAP.md), [`LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md`](LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md), [`LUREXA_PLAN_BENEFITS_AND_PURCHASE_GUIDANCE.md`](LUREXA_PLAN_BENEFITS_AND_PURCHASE_GUIDANCE.md), and [`Docs/Product/LUREXA_LEARN_TEACH_BOUNDARY.md`](../Product/LUREXA_LEARN_TEACH_BOUNDARY.md)  
**Target Partner Segments:** Dominican Language Academies & Bilingual Schools · BPO / Call Center & Nearshore Operations · Hospitality, Luxury Resorts & Tourism Training Teams

> **Evidence Integrity & Anti-Fabrication Policy:** This playbook strictly separates **Verified Live Platform Capabilities** (Section 1, verified against the repository) from **60–90 Day Pilot Outcome Measurement Templates** (Section 4). Every outcome metric, lift percentage, retention rate, and partner quote in Section 4 is intentionally marked **`[TBD — populate from Wave 1/2/3 pilot cohort]`**. Sales, partnerships, and marketing materials MUST NEVER fabricate pilot percentages, invent case study testimonials, or present target goals as historical results.

> **B2B Commercial Model Governance:** Per `LUREXA_COMMERCIAL_STRATEGY_AND_ROADMAP_V2.md` (Section 6), **`Lurexa Business / School`** and **`Lurexa Teach for Schools`** operate strictly under **`model: "organization_contract"`** (quote-based organizational agreements) — never published self-serve consumer retail prices and never artificial `Business Basic / Pro / Enterprise` SKUs.

---

## 1. Verified Live Platform Capabilities (Repository Baseline)

The capabilities below are implemented and verified in the Lurexa ecosystem and may be demonstrated live during partner discovery and pilot scoping:

| Capability Area | Verified Platform Implementation | Commercial & Pedagogical Value for B2B Partners |
|---|---|---|
| **Full CEFR A1–C2 Curriculum (144 Lessons)** | 144 authored structured lessons across A1–C2 (72 A1–B1 + 72 B2–C2) spanning all 7 English skills (`listening`, `speaking`, `reading`, `writing`, `vocabulary`, `grammar`, `phonetics`), Conversation, and Create & Apply (`apps/learn-web`). | Structured, competency-backed syllabus replacing fragmented handouts and passive flashcards; preserves first-attempt evidence separately from post-retry mastery. |
| **Adaptive Speaking & Pronunciation Studio (48 Core Packs + 36 Track Packs)** | 48 core CEFR A1–C2 speaking packs + 36 industry Career Track packs (84 total live packs) in standalone `apps/coach-web` (`coach.lurexa.org`), running exclusively on **Google Cloud TTS (`Chirp 3: HD` + `Neural2`)** with optional contracted **PCM16 Gemini Live (`<= 60 min/mo`, soft-gated until actual-duration metering ships)**. ElevenLabs is prohibited in live consumer/commercial tiers. | Predictable, PPP-sustainable voice unit economics with studio-clear intelligibility models and safe monthly ceilings. |
| **6 Live Career & Industry Tracks (36 Authored Modules)** | 6 live tracks (6 modules each) in `packages/backend/src/curriculum/specialized-tracks.ts`: **BPO/CX & Tech Support**, **Hospitality & Tourism**, **Software Engineering / Nearshore Tech**, **Remote Ops & B2B Sales**, **Bilingual Healthcare & Medical Tourism**, and **Global Logistics & Free-Zone Trade**, with **Career Readiness Test-Out** preserving CEFR integrity. | Ready-to-deploy workforce English tracks mapped directly to Dominican Republic and nearshore LATAM employment verticals. |
| **Multi-L1 Contrastive Phonology (`es-DO`, `es-PR`, `es-MX`, `es-CO`)** | Contrastive L1-to-English phonological, prosodic, and lexical transfer profiles (`packages/backend/src/curriculum/multi-l1-profiles.ts`) anchored by deep Dominican Spanish (`es-DO`) specialization and extensible to Puerto Rican, Mexican, and Colombian Spanish cohorts. | Pinpoints real L1 transfer friction (e.g., `coda_weakening`, `s_cluster_epenthesis`, `/θ/–/ð/`, liquid neutralization) to build **communicative intelligibility — never accent erasure**. |
| **Cohort Phonemic Heatmaps & Intervention Routing** | Institutional analytics inside `apps/insight-web` (`insight.lurexa.org`) surfacing privacy-thresholded cohort CEFR distributions, phonemic transfer difficulty heatmaps, and actionable instructional intervention routing. | Gives academic directors and BPO QA managers cohort-wide visibility into recurring spoken blockers instead of vanity login counts. |
| **Human-Overrides-AI (`authority: "human_teacher"`) + Teacher-Only AI Thinking Bubbles** | Operational educator workspace inside `apps/learn-web/app/teacher` (`mind-thinking-bubbles.server.ts`, `/api/teacher/thinking-bubbles`, hardened `firestore.rules`). AI drafts carry `authority: "mind_ai"`; teacher edits/approvals carry `authority: "human_teacher"` and supersede AI drafts while preserving provenance. `mindSuggestions[]` are strictly isolated from learner APIs and Firestore reads. | Positions Lurexa as a force multiplier for academy faculty and corporate trainers rather than an autonomous black box; live teacher time focuses on interaction, coaching, and verified feedback. |
| **Business Pooled Quotas, Per-Seat Caps & Tenant Isolation** | Organization-scoped quota governance (`BusinessUsageService`, `quota-enforcement.server.ts`, `firestore.rules`) enforcing pooled AI/voice usage allowances, optional per-seat caps, and strict multi-tenant data isolation through Lurexa Core. | Prevents runaway AI/voice overages while keeping employer/school rosters strictly separated across tenants. |
| **Lurexa Teach Pro, `educator.teach_grant` & Classroom Simulator** | Standalone educator PD & certification platform (`apps/teach-web`, `teach.lurexa.org`) with `Teach Starter`, `Teach Pro`, `Teach for Schools`, Core-governed `educator.teach_grant` & `educator.coach_full`, **T1–T5 PD tracks**, **Bidirectional AI Classroom Simulator** (`/api/teach/classroom-sim`), **B1+ Pre-Service Bridge**, **`B2+` English-teaching / Guided Gate** (`B1+` educators may earn `T1–T2` pedagogy micro-credentials), and **25% personal Ultra educator discount**. | Upskills partner academy instructors under the same `.lurexa.org` identity while respecting the strict **Learn / Teach product boundary** (paying for Teach never bypasses certification gates). |
| **Dual-Rail Billing & Dominican Compliance** | **DR Local Bank Transfer + WhatsApp 0% Fee** (`dr-bank-transfer.ts`, server-configured DR bank details, Admin verification queue, Dominican **DGII NCF** fiscal invoicing workflow) + **Provider-Agnostic Global MoR** (targeting **Dodo Payments**; `Paddle Billing v2` dormant/optional). | Zero-friction procurement for Dominican entities paying in `RD$` with NCF receipts during Wave 1, plus international card/invoice support once Global MoR clears. |
| **Unified `.lurexa.org` SSO & 8 Provisioned Cloudflare Workers** | Single Lurexa Core identity across `lurexa.org`, `learn.lurexa.org`, `coach.lurexa.org`, `teach.lurexa.org`, `insight.lurexa.org`, `studio.lurexa.org`, `admin.lurexa.org`, and `docs.lurexa.org`. Shared identity never bypasses server-side Core entitlement checks. | Seamless learner and educator continuity across classroom, speaking studio, educator PD, and analytics without duplicated accounts or siloed learner profiles. |

---

## 2. B2B Commercial Packaging (Contract / Quote Model)

All institutional agreements execute under `model: "organization_contract"` via Lurexa Core. Final proposals scale by seat volume, pooled AI/voice allowance, contracted modules, and billing term (quarterly or annual). *(Internal per-seat quoting bands and teacher payroll floors are maintained exclusively in private operational records.)*

### 2.1 `Lurexa Business / School` (Learner & Workforce Seats)

| Dimension | Commercial Contract Guideline |
|---|---|
| **DR PPP Quote Model** | Quote-based per organization contract *(billed in `RD$` or USD; volume-tiered by cohort size and voice pool)* |
| **US / International Quote Model** | Quote-based per organization contract *(USD via active Global MoR / contract settlement)* |
| **Included Product Scope** | Contracted `Lurexa Learn` (144 A1–C2 lessons + 6 live Career Tracks / 36 modules, CEFR / Test-Out gated) + `Lurexa Coach` speaking packs + `apps/learn-web/app/teacher` operational instructor workspace + `insight.lurexa.org` Cohort Phonemic Heatmaps |
| **AI & Voice Quota Governance** | **Quote-based pooled org AI/voice quota** (Google Cloud TTS `Chirp 3: HD` + `Neural2`) with **optional per-seat monthly caps** enforced transactionally by Core (`BusinessUsageService`). Optional contracted **PCM16 Gemini Live** pool (`<= 60 min/mo` cap per eligible seat) priced as an explicit contract rider. |
| **Engagement & Retention Workflows** | **WhatsApp homework & practice deep-links** (teacher/admin-initiated reminders driving learners directly to targeted Coach drills or Learn lessons) |
| **Settlement & Tax Compliance** | **Dominican Republic:** DR Local Bank Transfer (0% fee) + **DGII NCF** (*Comprobante Fiscal* B01 / B14 / B15 as applicable). **US / International:** **Active Global MoR Invoicing** (Dodo Payments target / Paddle dormant). |
| **Optional School Add-Ons** | 1. **B2B2C `School Student Upgrade` (`RD$300/mo`)**: Individual student-paid add-on unlocking `150` Cascaded `Neural2` min/mo and all 6 Career Tracks outside school hours without altering school billing.<br>2. **Physical / Hybrid Lurexa Instructor Deployment**: Priced above the internal Core teacher payroll guardrail (maintained in private ops config). |

### 2.2 `Lurexa Teach for Schools` (Educator PD & Certification Cohorts)

| Dimension | Commercial Contract Guideline |
|---|---|
| **DR PPP Quote Model** | Quote-based per organization contract *(bundled discount available when paired with an active `Lurexa Business / School` student contract)* |
| **US / International Quote Model** | Quote-based per organization contract |
| **Included Product Scope** | Cohort-managed **`Teach Pro`** access via organizational contract or Core-governed **`educator.teach_grant`** on `teach.lurexa.org` (distinct from `learn.lurexa.org/teacher`) |
| **Core PD Capabilities** | Full **T1–T5** educator curriculum (Lesson Planning & Staging → Pronunciation Pedagogy → Speaking Instruction → Formative Assessment → AI Literacy), **Multi-L1 Contrastive Phonology (`es-DO/PR/MX/CO`)**, **Bidirectional AI Classroom Simulator**, **B1+ Pre-Service Bridge**, dual-axis certification (`B2+` strictly for English-teaching certification & Guided rosters; `B1+` eligible for `T1–T2` pedagogy micro-credentials), and institutional PD compliance analytics inside **`insight.lurexa.org`** |
| **Educator Fluency & Retention Perks** | Eligible verified partner educators may receive Core-governed **`educator.coach_full`** (Cascaded Coach practice isolated from student learner records) and an automatic **`25%` personal Lurexa Ultra discount** under their single `.lurexa.org` identity. |
| **Certification Integrity Rule** | Institutional purchase of `Teach for Schools` unlocks coursework, simulator practice, and assessment attempts — it **never** bypasses the `B2+` English-teaching / Guided Gate or auto-grants credentials without verified evidence. |

### 2.3 Recommended Packaging by Partner Segment

| Partner Segment | Primary Offer | Recommended Add-On | Voice & Quota Profile | Preferred Settlement Rail |
|---|---|---|---|---|
| **Dominican Language Academies & Bilingual Schools** | `Lurexa Business / School` (quote-based contract) | `Lurexa Teach for Schools` (quote-based) + optional `School Student Upgrade (RD$300/mo)` | Pooled Cascaded Google Cloud TTS quota + per-seat cap (e.g., 60–120m/mo) + WhatsApp homework links | DR Local Bank Transfer (0% fee) + DGII NCF |
| **BPOs, Call Centers & Nearshore CX Teams** | `Lurexa Business / School` (quote-based contract) focused on `track-bpo-call-center` + Coach | Optional contracted PCM16 Gemini Live pool (`<= 60m/mo` for nesting/floor-readiness cohorts) | Higher speaking-weighted pooled voice quota + strict per-seat cap + Cohort Phonemic Heatmaps | DR Bank Transfer + DGII NCF (local entity) or Active Global MoR Invoicing |
| **Hospitality, Resorts & Tourism Groups** | `Lurexa Business / School` (quote-based contract) focused on `track-tourism-hospitality` + Coach | Department-specific WhatsApp shift-drill links (Front Desk, F&B, Concierge, Guest Recovery) | Mobile-friendly Cascaded Coach pool + per-seat cap + offline Learn module sync | DR Bank Transfer + DGII NCF or Active Global MoR Invoicing |

---

## 3. Vertical Pitch Playbooks

### 3.1 Dominican Language Academies & Bilingual Schools

- **Core Problem:** Students attend 2–4 hours of live class per week, receive minimal individual speaking minutes in crowded rooms, and lose momentum between sessions. Teachers spend prep time guessing which pronunciation errors are systemic across the class.
- **Lurexa Differentiator:**
  - **One evolving Learner Model** links structured A1–C2 coursework (`learn.lurexa.org`) directly to out-of-class speaking practice (`coach.lurexa.org`).
  - **Teachers Stay in Command:** Inside `apps/learn-web/app/teacher`, educators see private **AI Thinking Bubbles (`mindSuggestions[]`)** highlighting Dominican L1 transfer patterns and recommended 60-second contrast drills — while **`authority: "human_teacher"`** guarantees that the teacher's rubric verdict always overrides preliminary AI drafts.
  - **Zero-Friction Homework Activation:** WhatsApp deep-links drive high between-class speaking completion without requiring complex LMS navigation.
  - **Built-In Faculty Upskilling:** Pair student seats with `Lurexa Teach for Schools` (`T1–T5` + Bidirectional AI Classroom Simulator) so the academy markets both **AI-supported student fluency** and **Lurexa-certified bilingual faculty**.
  - **Zero-Cost Institutional Upside:** Enrolled students wanting extra speaking minutes or Career Tracks can self-activate the **`School Student Upgrade (RD$300/mo)`** without increasing the academy's invoice.

### 3.2 BPO / Call Center & Nearshore Workforce Pitch

- **Core Problem:** BPOs and nearshore CX operations in Santo Domingo, Santiago, and Free Zones face expensive "near-miss" recruiting pipelines (candidates with strong customer empathy and B1/B1+ reading/grammar who miss floor-readiness due to spoken clarity under pressure) and high QA escalations caused by recurring, fixable L1 phonological transfer.
- **Lurexa Workforce Workflow:**
  1. **60-Second Spoken Intake:** Every applicant, nesting trainee, or floor agent completes a fast, structured 60-second spoken diagnostic generating an immediate CEFR speaking readiness signal and baseline Dominican/LATAM L1 phonemic transfer profile (`es-DO`, `es-PR`, `es-MX`, `es-CO`).
  2. **Daily 10–15 Minute AI Roleplay Drills (`track-bpo-call-center` + Coach):** Shift-compatible speaking drills targeting the highest-friction intelligibility blockers on US/international calls:
     - **`coda_weakening`:** Preserving syllable-final `/s/`, `/t/`, `/d/`, and consonant clusters so past tense, plurals, confirmation numbers, and policy conditions (*"processed"*, *"costs"*, *"charged"*, *"sent"*) remain unambiguous.
     - **`s_cluster_epenthesis`:** Eliminating prosthetic `/e/` before initial `/s/+C` clusters (*"speak"*, *"schedule"*, *"screen"*, *"statement"*, *"status"*) to maintain natural pacing.
     - **`/θ/–/ð/` Interdental Contrasts:** Separating high-frequency call-center pairs (*"thank/tank"*, *"three/tree"*, *"through/true"*, *"this/dis"*) so billing figures and instructions require fewer repeats.
     - **De-Escalation Intelligibility & Prosody:** Stress-timed pacing, calm downward confirmation intonation, empathetic paraphrasing, and clear boundary statements during billing disputes, outage calls, and technical troubleshooting.
  3. **Cohort Phonemic Heatmaps for QA & Training Leads (`insight.lurexa.org`):** Training managers inspect cohort-level phonemic transfer heatmaps to assign targeted Coach packs before nesting exams instead of running generic grammar lectures.
- **Non-Negotiable Pedagogical Stance (Communicative Intelligibility Over Accent Erasure):**
  > Lurexa Coach **never** trains agents to erase their Dominican or Latin American identity. Every drill optimizes strictly for **communicative intelligibility, listener comprehension, first-call resolution, and spoken confidence** — helping capable bilingual professionals get understood the first time on high-stakes calls.

### 3.3 Hospitality, Luxury Resorts & Experience Tourism Pitch

- **Core Problem:** Front-desk, concierge, food & beverage, and guest-relations staff across Punta Cana, La Romana, Puerto Plata, Samaná, and Santo Domingo work rotating shifts and need concise, polite, high-clarity spoken English rather than multi-hour academic grammar lectures.
- **Lurexa Hospitality Workflow:**
  - **60-Second Spoken Intake** segments staff quickly by communicative readiness (Front Desk / Concierge / VIP Recovery / F&B).
  - **Daily Shift-Friendly Roleplays (`track-tourism-hospitality` + Coach):** 5–10 minute mobile-accessible drills delivered via WhatsApp links covering luxury welcome protocols, dietary/allergy precision, excursion booking, complaint recovery, and emergency clarity — reinforcing `coda_weakening`, `s_cluster_epenthesis`, `/θ/–/ð/`, and warm, service-appropriate prosody.
  - **Multi-L1 Coverage (`es-DO/PR/MX/CO`):** Supports regional hospitality groups operating properties across the Dominican Republic, Puerto Rico, Mexico, and Colombia under one unified platform and analytics view.

---

## 4. 60–90 Day Pilot Outcome Measurement Templates (Wave 1 / 2 / 3)

> **Usage Rule:** Copy this template for each signed Wave 1, Wave 2, or Wave 3 pilot partner. Populate cells **only** from exported Lurexa Core / `insight.lurexa.org` telemetry, verified `authority: "human_teacher"` rubric records, and partner-signed operational reports. Do not publish external case studies until all `[TBD — populate from Wave 1/2/3 pilot cohort]` fields used in claims are verified and partner consent is archived.

### 4.1 Pilot Cohort Metadata & Contract Snapshot

| Field | Pilot Record |
|---|---|
| **Partner Organization Name** | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Partner Vertical** | `[TBD — Language Academy / BPO-CX / Hospitality / University]` |
| **Pilot Wave & Dates** | `[TBD — Wave 1 / 2 / 3 · Start YYYY-MM-DD → End YYYY-MM-DD (60 or 90 days)]` |
| **Geography & Primary L1 Profile(s)** | `[TBD — e.g., Santo Domingo / Punta Cana / Santiago · es-DO / es-PR / es-MX / es-CO]` |
| **Enrolled Learner Seats (`n`)** | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Enrolled Educators / Trainers (`n_edu`)** | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Contracted Package & Pooled Quota** | `[TBD — Business/School + optional Teach for Schools · Pooled voice min/mo + per-seat cap]` |
| **Settlement Rail & Tax Document** | `[TBD — DR Bank Transfer + DGII NCF / Active Global MoR Invoice]` |

### 4.2 Quantitative KPI Readout Table (Day 0 → Day 30 → Day 60 → Day 90)

| KPI Category | Metric Definition & Authoritative Source | Day 0 Baseline | Day 30 Check-In | Day 60 Mid/Final | Day 90 Final Readout |
|---|---|---|---|---|---|
| **Activation & Intake** | % of enrolled cohort completing 60-second spoken intake + CEFR placement (Core evidence log) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Sustained Engagement** | Median weekly active speaking minutes & % of learners completing >= 3 weekly sessions (Core `UsageLedgerService`) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **First-Attempt Mastery Integrity** | First-attempt competency accuracy vs. post-retry completion rate across assigned modules (Core assessment evidence; kept strictly separate) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Phonemic Transfer: `coda_weakening`** | Cohort incidence rate on `insight.lurexa.org` Cohort Phonemic Heatmap (% flagged turns) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Phonemic Transfer: `s_cluster_epenthesis`** | Cohort incidence rate on `insight.lurexa.org` Cohort Phonemic Heatmap (% flagged turns) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Phonemic Transfer: `/θ/–/ð/` & Prosody** | Cohort incidence rate on interdental contrasts & de-escalation/prosodic clarity rubric (`insight.lurexa.org`) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Human-Verified Spoken Progression** | % of cohort advancing >= 1 sub-band on `authority: "human_teacher"` spoken/capstone rubric | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Teacher Workflow Adoption** | Weekly `apps/learn-web/app/teacher` Thinking Bubbles (`mindSuggestions[]`) review rate & human rubric overrides | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Educator PD (`Teach for Schools`)** | T1–T5 module completions, Classroom Simulator sessions & B1+ Bridge / B2+ Gate readiness (`insight.lurexa.org`) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Quota & Cost Governance** | Pooled org voice/AI utilization (% of contracted pool) & count of learners hitting per-seat cap (`BusinessUsageService`) | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |
| **Partner Operational KPI (BPO / Hospitality / Academy)** | Partner-reported nesting pass rate, QA call-clarity score, guest CSAT, or student re-enrollment rate | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[TBD — populate from Wave 1/2/3 pilot cohort]` |

### 4.3 Qualitative Evidence & Attribution Template

| Stakeholder Role | Verified Quote / Structured Observation | Written Publication Consent |
|---|---|---|
| **Academy Director / BPO Training Manager** | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[ ] Named + Logo  [ ] Anonymized  [ ] Internal Only` |
| **Lead Classroom Teacher / QA Trainer** | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[ ] Named  [ ] Anonymized  [ ] Internal Only` |
| **Pilot Learner / Agent / Hospitality Associate** | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `[ ] First Name + Role  [ ] Anonymized  [ ] Internal Only` |

### 4.4 Case Study Publication Verification Gate

Before converting any completed pilot readout into an external PDF or sales deck, verify all five gates:
1. **Sample Size & Window Disclosed:** Cohort `n`, completion rate, and exact pilot dates appear beside every reported metric.
2. **Evidence Provenance Preserved:** AI-derived signals (`authority: "mind_ai"`) are clearly distinguished from human-verified evaluations (`authority: "human_teacher"`).
3. **First-Attempt Integrity:** Assessment gains report first-attempt proficiency separately from assisted retry completion.
4. **Zero PII & Tenant Isolation:** Cohort Phonemic Heatmaps and screenshots contain zero unmasked learner names, emails, audio clips, or teacher-only `mindSuggestions[]` linked to identifiable students.
5. **Signed Partner Approval:** Written approval from the partner's authorized signatory matches the consent tier selected in Section 4.3.

---

## 5. 30 / 60 / 90-Day Pilot Rollout Checklist

### Pre-Launch & Technical Provisioning (Days -14 to 0)
- [ ] Confirm pilot scope, success criteria (Section 4.2), cohort size `n`, L1 profile(s), and contracted pooled voice/AI quota + per-seat cap.
- [ ] Issue commercial contract and settlement instrument (**DR Local Bank Transfer + DGII NCF** or **Active Global MoR Invoice**); verify payment/approval in `apps/admin-portal`.
- [ ] Provision organization tenant in Lurexa Core with verified tenant isolation, pooled quota limits (`BusinessUsageService`), and contracted Career Track / Coach pack entitlements.
- [ ] Provision educator roles inside `apps/learn-web/app/teacher` and (if contracted) activate `educator.teach_grant` / `Teach for Schools` seats on `teach.lurexa.org`.
- [ ] Run a 60-minute faculty/trainer enablement workshop covering `authority: "human_teacher"` grading, teacher-only Thinking Bubbles (`mindSuggestions[]`), WhatsApp homework links, and `insight.lurexa.org` Cohort Phonemic Heatmaps.
- [ ] Verify 60-second spoken intake flow and microphone/mobile audio permissions on representative learner devices.

### Days 1–30: Baseline, Intake & Weekly Habit Formation
- [ ] Onboard 100% of pilot learners via unified `.lurexa.org` SSO and complete Day 0 **60-second spoken intake** + CEFR placement.
- [ ] Capture Day 0 baseline snapshot from `insight.lurexa.org` (CEFR band distribution + initial Cohort Phonemic Heatmap across `coda_weakening`, `s_cluster_epenthesis`, `/θ/–/ð/`, and prosody).
- [ ] Launch weekly **WhatsApp homework / shift-drill cadence** (target: 3–5 short speaking reps per week).
- [ ] Hold Week 2 and Week 4 teacher/trainer calibration reviews using teacher-only `mindSuggestions[]` to confirm intervention relevance.
- [ ] Deliver **Day 30 Executive Pulse Readout**: activation %, weekly speaking minutes, pooled quota pacing, and top 3 cohort phonemic blockers.

### Days 31–60: Targeted Phonemic Remediation & Mid-Pilot Readout
- [ ] Assign targeted Coach packs and Career Track modules (`track-bpo-call-center`, `track-tourism-hospitality`, or CEFR-matched Learn units) mapped directly to the Day 30 Cohort Phonemic Heatmap.
- [ ] Conduct first **human-verified (`authority: "human_teacher"`) mid-pilot speaking rubric check** (for academies/BPO trainers) to validate AI diagnostic alignment.
- [ ] Review pooled org quota burn vs. per-seat caps (`BusinessUsageService`); tune caps if power users or low-activity seats create imbalance.
- [ ] For partner schools: optionally open **B2B2C `School Student Upgrade (RD$300/mo)`** communication for motivated families seeking extra home Coach minutes and Career Tracks.
- [ ] For `Teach for Schools` cohorts: review T1–T5 progress, Bidirectional AI Classroom Simulator completion, and B1+ Pre-Service Bridge pacing in `insight.lurexa.org`.
- [ ] Deliver **Day 60 Mid-Pilot / 60-Day Readout**: baseline-to-Day-60 phonemic transfer delta, first-attempt accuracy trend, and partner operational KPI check.

### Days 61–90: Capstone Verification, ROI Readout & Annual Conversion
- [ ] Run post-pilot spoken reassessment and Capstone / de-escalation roleplay evaluation signed off under `authority: "human_teacher"`.
- [ ] Export verified Day 90 cohort analytics from Core / `insight.lurexa.org` and populate the Section 4.2 KPI table and Section 6 ROI worksheet.
- [ ] Present **90-Day Executive Business Review (EBR)** to the academy director, school principal, or BPO/hospitality leadership team.
- [ ] Transition pilot cohort to an **annual `Lurexa Business / School` + `Lurexa Teach for Schools` contract** with right-sized pooled quotas and multi-department expansion plan.
- [ ] Collect written attribution sign-off (Section 4.3–4.4) to publish the verified pilot case study.

---

## 6. B2B ROI Worksheet (Academy Directors & BPO Training Managers)

Use the transparent formulas below during Day 0 scoping (using partner-supplied baseline assumptions) and re-run at Day 60/90 with verified pilot data. Do not insert unverified default lift numbers as Lurexa claims.

### 6.1 Lurexa Investment Calculator (Quote Worksheet)

| Line Item | Formula / Basis | Partner Input / Pilot Value |
|---|---|---|
| **Learner / Agent Seats (`S`)** | Enrolled seats under `Lurexa Business / School` | `[Partner Input: S]` |
| **Quoted Monthly Rate per Learner (`R_L`)** | Quote-based per contract *(internal bands maintained in private ops config)* | `[Quoted Rate: R_L]` |
| **Educator / Trainer Seats (`E`)** | Optional `Lurexa Teach for Schools` cohort | `[Partner Input: E]` |
| **Quoted Monthly Rate per Educator (`R_E`)** | Quote-based per contract *(internal bands maintained in private ops config)* | `[Quoted Rate: R_E]` |
| **Optional Riders (`R_O`)** | Contracted Gemini Live pool or physical teacher sections *(internal Core payroll floor)* | `[Quoted Rider: R_O]` |
| **Monthly Lurexa Investment (`C_mo`)** | `(S × R_L) + (E × R_E) + R_O` | `[TBD — populate per quote]` |
| **90-Day Pilot Investment (`C_pilot`)** | `3 × C_mo` | `[TBD — populate per quote]` |

### 6.2 Dominican Language Academy ROI Worksheet

| Value Driver | Partner Baseline Input | Verified 90-Day Pilot Measurement | ROI Formula |
|---|---|---|---|
| **Student Retention / Re-Enrollment Value** | Monthly tuition (`T_mo`) · Baseline term churn (`Ch_0`) · Active students (`S`) | Pilot term churn (`Ch_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Retained tuition / quarter = `S × (Ch_0 − Ch_1) × 3 × T_mo` |
| **Speaking Practice Capacity per Tuition Dollar** | Baseline individual student speaking min/week in live class (`M_0`) | Pilot active speaking min/week (`M_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Incremental speaking reps = `(M_1 − M_0) × 12 weeks × S` |
| **Teacher Grading & Prep Time Saved** | Baseline teacher hours/week on manual speaking review & drill prep (`H_0`) · Hourly cost (`W_t`) | Post-Thinking-Bubbles hours/week (`H_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Reclaimed instructional value / quarter = `E × (H_0 − H_1) × 12 × W_t` |
| **Faculty Certification & Positioning** | Baseline external PD spend (`PD_0`) | Verified T1–T5 milestones & B2+ Gate passes: `[TBD — populate from Wave 1/2/3 pilot cohort]` | Net PD savings = `PD_0 − (3 × E × R_E)` |
| **Net Quarterly Academy Benefit** | Sum of verified retention + efficiency gains minus `C_pilot` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `Net ROI % = ((Verified Value − C_pilot) / C_pilot) × 100` |

### 6.3 BPO / Call Center & Hospitality Workforce ROI Worksheet

| Value Driver | Partner Baseline Input | Verified 90-Day Pilot Measurement | ROI Formula |
|---|---|---|---|
| **Near-Miss Applicant Conversion (Recruiting Yield)** | Cost per hire (`CPH`) · Monthly near-miss B1/B1+ applicants (`N_nm`) · Baseline pass rate (`P_0`) | Pilot nesting/intake pass rate (`P_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Recruiting savings / quarter = `3 × N_nm × (P_1 − P_0) × CPH` |
| **Reduced Nesting / Ramp-Up Time** | Baseline paid training/nesting days (`D_0`) · Daily trainee payroll + trainer cost (`W_d`) · Cohort size (`S`) | Pilot ramp days (`D_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Ramp-time savings = `S × (D_0 − D_1) × W_d` |
| **QA Call Clarity / De-Escalation / Repeat-Call Reduction** | Monthly repeat/escalated calls tied to spoken miscommunication (`Q_0`) · Avg handling cost per repeat call (`C_call`) | Pilot clarity-related repeat/escalation volume (`Q_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Operational savings / quarter = `3 × (Q_0 − Q_1) × C_call` |
| **90-Day Attrition Reduction (Confidence & Readiness)** | Baseline 90-day agent/staff attrition (`A_0`) · Replacement cost (`C_rep`) · Cohort size (`S`) | Pilot 90-day attrition (`A_1`): `[TBD — populate from Wave 1/2/3 pilot cohort]` | Retention savings = `S × (A_0 − A_1) × C_rep` |
| **Net Quarterly Workforce Benefit** | Sum of partner-verified recruiting, ramp, QA, and retention savings minus `C_pilot` | `[TBD — populate from Wave 1/2/3 pilot cohort]` | `Net ROI % = ((Verified Value − C_pilot) / C_pilot) × 100` |
