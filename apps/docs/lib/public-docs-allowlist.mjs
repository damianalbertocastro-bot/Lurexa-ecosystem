/**
 * Explicit deny-by-default allowlist of canonical Docs/ files approved for
 * public publication on docs.lurexa.org.
 *
 * Internal engineering runbooks, environment matrices, deployment topology,
 * superadmin procedures, commercial strategy/payroll docs, linguistic error
 * corpora, lesson blueprints, and root agent directives MUST NOT be added here.
 */
export const PUBLIC_DOCS_ALLOWLIST = Object.freeze([
  "Architecture/Learner Model Architecture.md",
  "Architecture/Capability Architecture.md",
  "Product/README.md",
  "Product/Product Portfolio and Boundaries.md",
  "Product/Lurexa Coach Product Definition.md",
  "Product/LUREXA_TEACH_PRODUCT_DEFINITION.md",
  "Product/LUREXA_LEARN_TEACH_BOUNDARY.md",
  "Curriculum/00-LUREXA-LEARNING-METHODOLOGY.md",
  "Curriculum/01-ENGLISH-CURRICULUM-ARCHITECTURE.md",
  "Curriculum/02-ENGLISH-COMPETENCY-MODEL.md",
  "Curriculum/04-ASSESSMENT-MASTERY-AND-PLACEMENT.md",
  "Curriculum/07-PHONETICS-PROGRESSION-A1-C2.md",
  "Curriculum/08-CONVERSATION-FRAMEWORK.md",
  "Curriculum/09-INTERACTIVE-ACTIVITY-LIBRARY.md",
  "Engineering/Accessibility Standards.md",
  "Engineering/Documentation Standards.md",
  "Governance/Documentation Lifecycle and Change Control.md",
  "Design/README.md",
  "Design/Design System Foundations.md",
  "Design/Learning Experience UX Principles.md",
  "Design/PRODUCT_PERSONALITY_SYSTEM.md",
  "Design/RELATED_EXPERIENCES_PATTERN.md",
  "Design/LUREXA_SIGNATURE_INTERACTION_SYSTEM.md",
  "Legal/PRIVACY_POLICY.md",
  "Legal/TERMS_OF_SERVICE.md",
  "Legal/REFUND_POLICY.md",
]);

export const PUBLIC_DOC_SECTIONS = Object.freeze([
  "architecture",
  "product",
  "curriculum",
  "engineering",
  "governance",
  "design",
  "legal",
]);
