import type {
  T1CapstoneSubmission,
  T1EvaluationRubric,
  T1CompetencyMatrix,
} from "@lurexa/types";

export interface T1ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  metrics: {
    totalDurationMinutes: number;
    teacherTalkTimeRatio: number;
    studentPracticeRatio: number;
    hasAllCoreStages: boolean;
  };
}

export class TeachT1Service {
  /**
   * Validates a T1 Capstone pedagogical artifact against the T1 competency standards.
   */
  public static validateArtifact(submission: T1CapstoneSubmission): T1ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!submission.lessonPlanArtifact || submission.lessonPlanArtifact.length < 4) {
      errors.push("T1 Capstone requires structured stages: warmup, presentation, guided practice, independent practice, and closure.");
    }

    const stages = (submission.lessonPlanArtifact || []).map((s) => s.stage);
    const hasWarmup = stages.includes("warmup");
    const hasPresentation = stages.includes("presentation");
    const hasGuided = stages.includes("guided_practice");
    const hasIndependent = stages.includes("independent_practice");
    const hasClosure = stages.includes("assessment_closure");
    const hasAllCoreStages = hasWarmup && hasPresentation && hasGuided && hasIndependent && hasClosure;

    if (!hasWarmup) warnings.push("Lesson plan should include an explicit warm-up stage.");
    if (!hasIndependent) errors.push("Lesson plan must include an independent student production stage.");
    if (!hasClosure) errors.push("Lesson plan must include an assessment/closure stage.");

    const totalDurationMinutes = (submission.lessonPlanArtifact || []).reduce(
      (acc, stage) => acc + (stage.allocatedMinutes || 0),
      0
    );

    if (totalDurationMinutes < 30 || totalDurationMinutes > 90) {
      errors.push(`Total lesson duration must be between 30 and 90 minutes. Found: ${totalDurationMinutes} minutes.`);
    }

    // Estimate TTT (Teacher Talk Time) vs STT (Student Talk Time)
    let estimatedTeacherMinutes = 0;
    let estimatedStudentMinutes = 0;

    for (const stage of submission.lessonPlanArtifact || []) {
      if (stage.stage === "warmup" || stage.stage === "presentation") {
        estimatedTeacherMinutes += stage.allocatedMinutes * 0.6;
        estimatedStudentMinutes += stage.allocatedMinutes * 0.4;
      } else if (stage.stage === "guided_practice") {
        estimatedTeacherMinutes += stage.allocatedMinutes * 0.35;
        estimatedStudentMinutes += stage.allocatedMinutes * 0.65;
      } else if (stage.stage === "independent_practice") {
        estimatedTeacherMinutes += stage.allocatedMinutes * 0.1;
        estimatedStudentMinutes += stage.allocatedMinutes * 0.9;
      } else {
        estimatedTeacherMinutes += stage.allocatedMinutes * 0.4;
        estimatedStudentMinutes += stage.allocatedMinutes * 0.6;
      }
    }

    const teacherTalkTimeRatio = totalDurationMinutes > 0 ? Number((estimatedTeacherMinutes / totalDurationMinutes).toFixed(2)) : 0;
    const studentPracticeRatio = totalDurationMinutes > 0 ? Number((estimatedStudentMinutes / totalDurationMinutes).toFixed(2)) : 0;

    if (teacherTalkTimeRatio > 0.45) {
      warnings.push(`Teacher talk time ratio (${Math.round(teacherTalkTimeRatio * 100)}%) exceeds recommended 35% target.`);
    }

    if (!submission.reflectiveRationale?.howL1TransferIsAddressed || submission.reflectiveRationale.howL1TransferIsAddressed.trim().length < 20) {
      errors.push("Reflective rationale must explicitly address Dominican Spanish (L1) phonological/syntactic transfer.");
    }

    if (!submission.reflectiveRationale?.whyThisObjective || submission.reflectiveRationale.whyThisObjective.trim().length < 20) {
      errors.push("Reflective rationale must explain objective selection and alignment with target CEFR level.");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      metrics: {
        totalDurationMinutes,
        teacherTalkTimeRatio,
        studentPracticeRatio,
        hasAllCoreStages,
      },
    };
  }

  /**
   * Browser-safe criteria-based provisional evaluation of a T1 Capstone submission.
   * Official T1 credential issuance still requires human teacher/mentor review.
   */
  public static evaluateT1Submission(submission: T1CapstoneSubmission): T1EvaluationRubric {
    const validation = this.validateArtifact(submission);
    if (!validation.valid) {
      throw new Error(`T1 Capstone validation failed: ${validation.errors.join("; ")}`);
    }

    const stages = submission.lessonPlanArtifact || [];
    const tokenize = (text: string): string[] =>
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((token) => token.length >= 2);

    const uniqueRatio = (text: string): number => {
      const tokens = tokenize(text);
      if (tokens.length === 0) return 0;
      return new Set(tokens).size / tokens.length;
    };

    const hasSubstantiveAction = (text: string): boolean => {
      const tokens = tokenize(text);
      return tokens.length >= 4 && uniqueRatio(text) >= 0.5;
    };

    // 1. Coherence and Structure (Max 25)
    const stageOrder: Record<string, number> = {
      warmup: 0,
      presentation: 1,
      guided_practice: 2,
      independent_practice: 3,
      assessment_closure: 4,
    };
    const indices = stages.map((stage) => stageOrder[stage.stage] ?? -1);
    const orderedLogically = indices.every((idx, pos) => pos === 0 || idx >= (indices[pos - 1] ?? -1));
    const substantiveStageCount = stages.filter(
      (stage) => hasSubstantiveAction(stage.teacherActions) && hasSubstantiveAction(stage.studentActions),
    ).length;

    let structureScore = 0;
    if (validation.metrics.hasAllCoreStages) structureScore += 11;
    else if (stages.length >= 4) structureScore += 7;
    if (orderedLogically) structureScore += 6;
    structureScore += Math.min(8, Math.round((substantiveStageCount / Math.max(1, stages.length)) * 8));
    structureScore = Math.min(25, structureScore);

    const structureFeedback =
      structureScore >= 21
        ? "Clear 5-stage sequence with logical progression and distinct teacher/student actions."
        : "Ensure all core stages appear in instructional order with specific, non-repetitive teacher and student actions.";

    // 2. Objective Measurability (Max 25)
    const objectiveText = `${submission.title || ""} ${submission.reflectiveRationale?.whyThisObjective || ""}`.toLowerCase();
    const independentStageText = stages
      .filter((stage) => stage.stage === "independent_practice")
      .map((stage) => stage.studentActions.toLowerCase())
      .join(" ");
    const bloomActionPattern =
      /\b(use|ask|answer|introduce|demonstrate|produce|describe|identify|exchange|explain|compare|roleplay|communicate|practice|construct|order|respond|build|formulate|present|draft|speak|master)\b/;
    const cefrPattern = new RegExp(`\\b(${submission.targetCefr.toLowerCase()}|a1|a2|b1|b2|c1|c2|cefr)\\b`);
    const hasMeasurableOutcome = /\b(structure|routine|question|sentence|dialogue|phrase|exchange|independence|fluency|task|outcome|goal|can-do)\b/.test(objectiveText);
    const objectiveTokens = tokenize(objectiveText);
    const objectiveHasDiversity = objectiveTokens.length >= 6 && uniqueRatio(objectiveText) >= 0.45;
    const alignsWithProduction =
      independentStageText.length > 0
      && tokenize(submission.reflectiveRationale?.whyThisObjective || "")
        .some((token) => token.length >= 4 && independentStageText.includes(token));

    let objectiveScore = 0;
    if (objectiveHasDiversity) objectiveScore += 8;
    else objectiveScore += 2;
    if (bloomActionPattern.test(objectiveText)) objectiveScore += 6;
    if (cefrPattern.test(objectiveText)) objectiveScore += 5;
    if (hasMeasurableOutcome) objectiveScore += 4;
    if (alignsWithProduction) objectiveScore += 2;
    objectiveScore = Math.min(25, objectiveScore);

    const objectiveFeedback =
      objectiveScore >= 20
        ? `Objective aligns measurably with CEFR ${submission.targetCefr} and observable student output.`
        : `Tighten the objective rationale to name observable Bloom action verbs, target CEFR (${submission.targetCefr}), and a concrete learner outcome.`;

    // 3. Student-Centered Pacing (Max 25)
    const independentMinutes = stages
      .filter((stage) => stage.stage === "independent_practice")
      .reduce((sum, stage) => sum + (stage.allocatedMinutes || 0), 0);
    const practiceText = stages
      .filter((stage) => stage.stage === "guided_practice" || stage.stage === "independent_practice")
      .map((stage) => stage.studentActions.toLowerCase())
      .join(" ");
    const hasActiveProductionVerb =
      /\b(speak|talk|roleplay|pair|partner|ask|answer|present|draft|write|discuss|interview|formulate|exchange)\b/.test(practiceText);

    let pacingScore = 8;
    if (validation.metrics.studentPracticeRatio >= 0.65) pacingScore += 8;
    else if (validation.metrics.studentPracticeRatio >= 0.55) pacingScore += 6;
    else if (validation.metrics.studentPracticeRatio >= 0.45) pacingScore += 3;
    if (validation.metrics.teacherTalkTimeRatio <= 0.35) pacingScore += 4;
    else if (validation.metrics.teacherTalkTimeRatio <= 0.45) pacingScore += 2;
    if (independentMinutes >= 10) pacingScore += 3;
    else if (independentMinutes >= 6) pacingScore += 1;
    if (hasActiveProductionVerb) pacingScore += 2;
    pacingScore = Math.min(25, pacingScore);

    const pacingFeedback =
      pacingScore >= 20
        ? `Strong student-centered pacing (${Math.round(validation.metrics.studentPracticeRatio * 100)}% student practice; ${independentMinutes}m independent production).`
        : `Rebalance lesson time toward active student production (currently ${Math.round(validation.metrics.studentPracticeRatio * 100)}% practice, ${Math.round(validation.metrics.teacherTalkTimeRatio * 100)}% teacher talk).`;

    // 4. Formative Feedback & L1 Scaffolding (Max 25)
    const l1Text = (submission.reflectiveRationale?.howL1TransferIsAddressed || "").toLowerCase();
    const diffText = (submission.reflectiveRationale?.differentiationStrategy || "").toLowerCase();
    const l1ConceptMatches = [
      /\b(spanish|dominican|l1|transfer|cognate)\b/,
      /\b(epenthes|cluster|\/s\/|final -s|coda|vowel|pronunciation|phonet|phonolog|stress|intonation)\b/,
      /\b(contrast|drill|recast|scaffold|intelligib|model|omission|pronoun)\b/,
    ].filter((pattern) => pattern.test(l1Text)).length;
    const concreteCheckPattern =
      /\b(ccq|concept check|exit ticket|peer|rubric|circulat|thumbs|monitor|record|error|listen|checklist|observ|prompt|feedback)\b/;
    const formativeCheckCount = stages.filter((stage) => {
      const text = (stage.formativeCheckStrategy || "").toLowerCase();
      return text.trim().length >= 8 && uniqueRatio(text) >= 0.4 && concreteCheckPattern.test(text);
    }).length;
    const hasDifferentiation = hasSubstantiveAction(diffText) && /\b(visual|stem|scaffold|support|emerg|fast finisher|extend|tier|group|pace|cue)\b/.test(diffText);

    let scaffoldingScore = 0;
    scaffoldingScore += l1ConceptMatches * 4; // up to 12
    scaffoldingScore += Math.min(9, Math.round((formativeCheckCount / Math.max(1, stages.length)) * 9)); // up to 9
    if (hasDifferentiation) scaffoldingScore += 4;
    scaffoldingScore = Math.min(25, scaffoldingScore);

    const scaffoldingFeedback =
      scaffoldingScore >= 20
        ? "Explicit Dominican Spanish L1 transfer scaffolding paired with concrete formative checks across stages."
        : "Specify concrete L1 transfer targets (e.g., /s/ clusters, final consonants, intelligibility-first recasts), differentiation supports, and stage-level formative checks.";

    const totalScore = structureScore + objectiveScore + pacingScore + scaffoldingScore;
    const passed = totalScore >= 80 && structureScore >= 16 && scaffoldingScore >= 16;

    const recommendationsForT2: string[] = passed
      ? [
          "Provisional rubric passed — submit to human mentor review before T1 credential issuance.",
          "Eligible to prepare for T2: Pronunciation for Clearer Instruction & multimodal formative checks.",
        ]
      : [
          ...(structureScore < 20 ? ["Strengthen logical progression and distinct actions across all 5 lesson stages."] : []),
          ...(objectiveScore < 20 ? ["Tie the objective directly to observable Bloom verbs, target CEFR level, and student production."] : []),
          ...(pacingScore < 20 ? ["Increase active student production to >=65% STT and keep teacher talk <=35%."] : []),
          ...(scaffoldingScore < 20 ? ["Detail Dominican Spanish L1 transfer mechanics and stage-level formative checks (CCQs, exit tickets, recasts)."] : []),
        ];

    return {
      rubricId: "T1_RUBRIC_V1",
      rubricVersion: "t1-rubric-v2",
      reviewStatus: "pending_human_review",
      authority: "mind_provisional",
      dimensionScores: {
        coherenceAndStructure: { score: structureScore, maxScore: 25, feedback: structureFeedback },
        objectiveMeasurability: { score: objectiveScore, maxScore: 25, feedback: objectiveFeedback },
        studentCenteredPacing: { score: pacingScore, maxScore: 25, feedback: pacingFeedback },
        formativeFeedbackScaffolding: { score: scaffoldingScore, maxScore: 25, feedback: scaffoldingFeedback },
      },
      totalScore,
      passed,
      recommendationsForT2,
      evaluatedAt: new Date().toISOString(),
      evaluatorType: "mind_automated",
    };
  }

  /**
   * Reference T1 Competency Matrix definition.
   */
  public static getT1CompetencyMatrix(): T1CompetencyMatrix {
    return {
      lessonStructure: {
        warmUpPresence: true,
        explicitObjectiveStated: true,
        guidedPracticeIncluded: true,
        independentProductionIncluded: true,
        closurePresent: true,
      },
      objectiveAlignment: {
        bloomTaxonomyLevel: "apply",
        cefrTargetLevel: "A1",
        measurableOutcomeDefined: true,
      },
      formativeChecks: {
        checkFrequencyPerLesson: 3,
        feedbackStrategy: "immediate_corrective",
        scaffoldingNotesProvided: true,
      },
      instructionalPacing: {
        totalDurationMinutes: 50,
        teacherTalkTimeRatio: 0.35,
        studentPracticeRatio: 0.65,
      },
    };
  }
}
