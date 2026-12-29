import fs from "node:fs";
const read = (path) => fs.readFileSync(path, "utf8");
const api = read("apps/insight-web/app/api/analytics/route.ts");
const page = read("apps/insight-web/app/page.tsx");
const legacy = read("packages/backend/src/insight-analytics.server.ts");
const reports = read("apps/insight-web/app/reports/page.tsx");
function check(ok, message) { if (!ok) throw new Error(`Insight metric verification failed: ${message}`); }
check(api.includes('metricDefinitionVersion: "1.0.0"'), "analytics responses identify the metric definition version");
check(api.includes('aggregationScope: "organization"'), "aggregation scope is explicit");
check(api.includes("MIN_COHORT_PRIVACY_THRESHOLD = 5") && api.includes("privacyCellBasis: \"distinct_learners_per_cell\""), "minimum privacy threshold is defined over distinct learners");
check(api.includes("limit(501)") && api.includes("evidenceRecordsTruncated"), "bounded evidence sampling reports truncation rather than implying completeness");
check(api.includes("cefrEvidenceObservations") && api.includes("topTransferPatternObservations") && api.includes("cefrLearners.get(level)") && api.includes("transferLearners.get(pattern)"), "metric cells require distinct learner contributors and are labeled as observations");
check(!api.includes("cefrDistribution"), "event counts are not presented as learner CEFR distribution");
check(page.includes("CEFR Evidence Observations") && page.includes("evidenceRecordsTruncated"), "Insight UI explains observation and sample semantics");
check(legacy.includes("validated Insight projection exists") && !legacy.includes("totalLearners || 45"), "legacy cohort metrics fail closed instead of fabricating values");
check(reports.includes("Exports temporarily disabled") && !reports.includes("Export Report Data"), "unvalidated institutional exports remain disabled");
console.log("Insight metric verification passed (9 checks).");
