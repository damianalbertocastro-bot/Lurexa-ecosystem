import type { TeachModuleInteractiveBlock } from "@lurexa/types";

/**
 * Interactive authored module content for the 6 flagship Lurexa Teach courses:
 *   1. t1-the-first-coherent-lesson (T1)
 *   2. pronunciation-clearer-instruction (T2)
 *   3. teaching-speaking-confidence (T3)
 *   4. assessment-supports-learning (T4)
 *   5. ai-literacy-language-teachers (T5)
 *   6. contrastive-phonology-multi-l1-pedagogy (Multi-L1 Specialist)
 */
export const TEACH_FLAGSHIP_COURSE_IDS = [
  "t1-the-first-coherent-lesson",
  "pronunciation-clearer-instruction",
  "teaching-speaking-confidence",
  "assessment-supports-learning",
  "ai-literacy-language-teachers",
  "contrastive-phonology-multi-l1-pedagogy",
] as const;

export const TEACH_MODULE_INTERACTIVE_CONTENT: Record<string, TeachModuleInteractiveBlock[]> = {
  // ── 1. T1: The First Coherent Lesson ────────────────────────────────────────
  "t1-staging": [
    {
      id: "t1-staging-brief",
      type: "concept_brief",
      title: "The 5-Stage Communicative Lesson Arc",
      summary:
        "A coherent CEFR lesson moves learners from schema activation through clear modeling and controlled scaffolding into unscripted Create & Apply production while keeping Teacher Talk Time (TTT) at or below 35%.",
      keyTakeaways: [
        "Stage 1 (Warm-up, 5 min): Activate prior knowledge with a Dominican or global visual hook.",
        "Stage 2 (Guided Presentation, 10 min): Model meaning, form, and phonology — check with CCQs, never 'Do you understand?'.",
        "Stage 3–4 (Controlled → Production, 25 min): Shift talk time to learners (≥65% STT) through pair and roleplay tasks.",
        "Stage 5 (Closure, 5 min): Deliver delayed, confidence-safe recasts on recurring communicative barriers.",
      ],
      cefrCompanionFocus: "INTERACTION",
    },
    {
      id: "t1-staging-audio",
      type: "classroom_audio_model",
      title: "Model Teacher Framing: High-Clarity ICQs",
      speakerRole: "Lead Teacher Trainer",
      accentLocale: "en-US",
      transcript:
        "In pairs, Student A is the customer at the colmado and Student B is the clerk. You have four minutes. Are we working alone or in pairs? In pairs. How many minutes do you have? Four. Begin!",
      noticePrompt:
        "Notice how concise Instruction Checking Questions (ICQs) eliminate confusion in under 15 seconds while keeping TTT low.",
    },
    {
      id: "t1-staging-builder",
      type: "lesson_stage_builder",
      title: "Sequence a 45-Minute A1 Lesson",
      scenario: "Adult learners in Santo Domingo practicing daily routines and polite requests.",
      targetCefr: "A1",
      requiredStages: ["Warm-up", "Presentation + CCQ", "Controlled Practice", "Create & Apply Roleplay", "Delayed Feedback Closure"],
      exampleCcq: "If I say 'I would like a coffee', am I being polite or giving an order?",
    },
  ],
  "t1-alignment": [
    {
      id: "t1-align-brief",
      type: "concept_brief",
      title: "Backward Design from CEFR Can-Do & Mediation",
      summary:
        "Every activity must align to a measurable CEFR Can-Do descriptor rather than a grammar label. Modern CEFR Companion Volume lessons also integrate mediation (explaining a text or bridging meaning for a peer).",
      keyTakeaways: [
        "Replace 'Learn Simple Present' with 'Can describe a weekly work/study schedule clearly in 4–5 connected turns'.",
        "Include a mediation bridge where learners summarize a short English notice for a colleague.",
        "Verify that every formative check directly measures the stated Can-Do outcome.",
      ],
      cefrCompanionFocus: "MED",
    },
    {
      id: "t1-align-drill",
      type: "error_diagnosis_drill",
      title: "Aligning Task to Objective",
      learnerProfile: "es-DO",
      learnerUtterance: "Teacher, why are we conjugating 20 irregular verbs on a worksheet if today's goal is ordering food politely?",
      prompt: "Which instructional adjustment best restores CEFR objective alignment?",
      options: [
        {
          id: "a",
          label: "Keep the 20-verb worksheet so learners memorize grammar rules first.",
          isCorrect: false,
          rationale: "Decontextualized conjugation drills displace communicative talk time and miss the Can-Do target.",
        },
        {
          id: "b",
          label: "Replace the worksheet with a 6-minute menu-ordering information-gap task targeting 'I would like...' and 'Could I have...'",
          isCorrect: true,
          rationale: "Directly aligns practice to the communicative Can-Do objective while maximizing Student Talk Time.",
        },
        {
          id: "c",
          label: "Lecture for 15 minutes about modal verbs in English.",
          isCorrect: false,
          rationale: "Increases TTT past 35% and reduces active learner production.",
        },
      ],
    },
  ],
  "t1-instructions": [
    {
      id: "t1-inst-brief",
      type: "concept_brief",
      title: "ICQs, CCQs, and Online Facilitation Clarity",
      summary:
        "Clear task framing prevents silent breakouts in both in-person and online classrooms. Demonstrate first, ask 2 short ICQs, then release the room.",
      keyTakeaways: [
        "Demo with one student before opening breakout rooms or pair work.",
        "Avoid 'Do you understand?' — learners almost always nod yes even when confused.",
        "Use short binary or factual CCQs ('Past or now?', 'One person or two?').",
      ],
      cefrCompanionFocus: "ONLINE",
    },
    {
      id: "t1-inst-sim",
      type: "micro_teaching_sim",
      title: "Live Micro-Teaching: Clear Task Framing",
      scenarioId: "t1-task-framing",
      learnerPersona: "Kelvin (A1 Dominican Adult Learner)",
      learnerL1: "es-DO",
      targetCefr: "A1",
      openingLearnerUtterance: "Teacher, sorry, I no understand what we do with the partner card. We write or we speak?",
      teacherGoal: "Clarify the pair-speaking task concisely in <=35% TTT using 1–2 friendly ICQs and a quick demo.",
    },
  ],
  "t1-capstone": [
    {
      id: "t1-cap-sim",
      type: "micro_teaching_sim",
      title: "T1 Capstone Classroom Simulation",
      scenarioId: "t1-capstone-colmado",
      learnerPersona: "Kelvin & Altagracia (A1 Dominican Adult Class)",
      learnerL1: "es-DO",
      targetCefr: "A1",
      openingLearnerUtterance:
        "Kelvin: 'Teacher, my friend work in Santo Domingo every day.' Altagracia: 'And I estudy English with Kelvin because is very important!'",
      teacherGoal:
        "Respond with encouraging, intelligibility-first recasts for final /s/ ('works') and initial /st/ ('study') without breaking communicative confidence, then prompt a quick learner repetition.",
    },
  ],

  // ── 2. T2: Pronunciation for Clearer Instruction ────────────────────────────
  "intelligibility": [
    {
      id: "t2-int-brief",
      type: "concept_brief",
      title: "Intelligibility Before Imitation — Never Accent Erasure",
      summary:
        "Research-backed pronunciation teaching prioritizes features that affect listener comprehension (word stress, vowel length contrasts, final consonant codas, and /s/-cluster onsets) while celebrating each speaker's multilingual identity.",
      keyTakeaways: [
        "Distinguish high-functional-load contrasts (/iː/ vs /ɪ/, final /t,d,s/) from low-impact regional color.",
        "Frame phonology as empowering communicative control, never 'fixing a bad accent'.",
        "Connect plurilingual awareness: show learners how their Spanish phonology helps them map English sounds.",
      ],
      cefrCompanionFocus: "PLURI",
    },
    {
      id: "t2-int-audio",
      type: "classroom_audio_model",
      title: "Global Intelligibility Contrast (UK Model)",
      speakerRole: "Phonetics Coach",
      accentLocale: "en-GB",
      transcript: "We need to leave on time, not live at the office. Listen to the vowel length: leave, live.",
      noticePrompt: "Notice how vowel duration and tension carry meaning across all global English accents.",
    },
  ],
  "transfer": [
    {
      id: "t2-tr-lab",
      type: "l1_contrastive_lab",
      title: "Dominican Spanish (es-DO) Onset /s/ + Consonant Lab",
      l1Code: "es-DO",
      featureName: "Word-initial /s/ + consonant clusters without prosthetic /e/",
      wordA: "speak",
      wordB: "student",
      ipaA: "/spiːk/",
      ipaB: "/ˈstjuːdənt/",
      teachingCue: "Have learners hiss a soft continuous 'ssss...' right into 'peak' → 'ssss-peak' → 'speak'.",
    },
    {
      id: "t2-tr-drill",
      type: "error_diagnosis_drill",
      title: "Diagnose High-Impact Transfer",
      learnerProfile: "es-DO",
      learnerUtterance: "I work at the hotel last week and I help ten guest.",
      prompt: "Which phonological/morphological target has the highest communicative priority here?",
      options: [
        {
          id: "a",
          label: "Eliminating the learner's Spanish-influenced /r/ in 'work'.",
          isCorrect: false,
          rationale: "Rhotic coloring rarely blocks comprehension; targeting it first wastes cognitive load and risks accent erasure.",
        },
        {
          id: "b",
          label: "Audible final consonant closures for past -ed ('worked', 'helped') and plural -s ('guests').",
          isCorrect: true,
          rationale: "Final /t/ and /s/ codas carry grammatical tense and number, directly affecting intelligibility.",
        },
        {
          id: "c",
          label: "Stopping the learner mid-sentence to drill the phonetic alphabet for 10 minutes.",
          isCorrect: false,
          rationale: "Interrupting mid-fluency raises anxiety without supporting communicative transfer.",
        },
      ],
    },
  ],
  "feedback": [
    {
      id: "t2-fb-brief",
      type: "concept_brief",
      title: "Correcting Without Breaking Fluency",
      summary:
        "Choose between immediate recasts (for accuracy drills) and delayed boarding/echoing (for fluency tasks). Never correct more than 1–2 high-leverage patterns per speaking turn.",
      keyTakeaways: [
        "Acknowledge meaning FIRST before offering a concise pronunciation cue.",
        "Use tactile cues (tongue tip behind teeth, continuous airflow) instead of abstract phonetic jargon for A1–B1 learners.",
      ],
      cefrCompanionFocus: "INTERACTION",
    },
  ],
  "simulation": [
    {
      id: "t2-sim-run",
      type: "micro_teaching_sim",
      title: "Classroom Pronunciation Feedback Simulation",
      scenarioId: "t2-pronunciation-recast",
      learnerPersona: "Marisol (A2 Hospitality Learner, Santo Domingo)",
      learnerL1: "es-DO",
      targetCefr: "A2",
      openingLearnerUtterance: "Welcome to the hotel! Your room has a very clean sheet and a big beach view — wait, I mean... is 'sheet' clear?",
      teacherGoal:
        "Reassure Marisol warmly, coach the long /iː/ vs short /ɪ/ vowel length contrast with a practical cue, and invite her to test it in a polite hotel sentence.",
    },
  ],

  // ── 3. T3: Teaching Speaking with Confidence ────────────────────────────────
  "talk-time": [
    {
      id: "t3-tt-brief",
      type: "concept_brief",
      title: "Flipping the Classroom Ratio: ≥65% Student Talk Time",
      summary:
        "Speaking confidence grows through low-stakes, high-frequency retrieval — not listening to teacher explanations. Design information gaps where learners genuinely need each other's information.",
      keyTakeaways: [
        "Replace whole-class one-by-one Q&A with simultaneous pair exchanges (3–4× more turns per student).",
        "Build 30-second 'silent planning' before speaking so A1–B1 learners activate lexical chunks.",
      ],
      cefrCompanionFocus: "INTERACTION",
    },
    {
      id: "t3-tt-drill",
      type: "error_diagnosis_drill",
      title: "Maximizing Student Talk Time",
      learnerProfile: "es-MX",
      learnerUtterance: "In a 45-minute class of 16 learners, the teacher calls on one student at a time to read answers aloud.",
      prompt: "How can the teacher triple Student Talk Time immediately?",
      options: [
        {
          id: "a",
          label: "Move to timed Think-Pair-Share rotations (2 min per partner) followed by 2 quick whole-class highlights.",
          isCorrect: true,
          rationale: "Every learner speaks simultaneously in pairs instead of waiting 15 turns to speak for 10 seconds.",
        },
        {
          id: "b",
          label: "Speak faster so more individual students can be called on.",
          isCorrect: false,
          rationale: "Still leaves 15 of 16 learners silent at any given moment and raises anxiety.",
        },
      ],
    },
  ],
  "scaffolding": [
    {
      id: "t3-scaf-audio",
      type: "classroom_audio_model",
      title: "Natural Scaffolding Without Over-Scripting (Australian Model)",
      speakerRole: "Speaking Pedagogy Coach",
      accentLocale: "en-AU",
      transcript: "Here are three sentence starters on the board if you need them: 'In my view...', 'One challenge is...', and 'What about you?'. Keep your partner talking with one follow-up question.",
      noticePrompt: "Sentence stems lower cognitive load while keeping learners' actual ideas unscripted and authentic.",
    },
  ],
  "feedback-loop": [
    {
      id: "t3-sim-run",
      type: "micro_teaching_sim",
      title: "Live Speaking Facilitation & Recast Loop",
      scenarioId: "t3-speaking-facilitation",
      learnerPersona: "Diego (B1 Tech Learner, Bogotá)",
      learnerL1: "es-CO",
      targetCefr: "B1",
      openingLearnerUtterance: "Yesterday I have a problem with the server, and I don't know how explain it to the client... sorry my English is bad.",
      teacherGoal:
        "Rebuild Diego's speaking confidence, elicit details with an open follow-up question, and deliver one natural past-tense recast ('had a problem' / 'how to explain').",
    },
  ],

  // ── 4. T4: Assessment that Supports Learning ────────────────────────────────
  "evidence": [
    {
      id: "t4-ev-brief",
      type: "concept_brief",
      title: "First-Attempt Evidence vs. Assisted Mastery",
      summary:
        "A single multiple-choice quiz score never equals CEFR mastery. Capture first-attempt production separately from scaffolded retries, and look for transfer across listening, speaking, reading, and writing.",
      keyTakeaways: [
        "Separate diagnostic evidence (what learners can do cold) from practice evidence (after hints).",
        "Use CEFR Can-Do criteria that learners themselves can read before starting a task.",
      ],
      cefrCompanionFocus: "MED",
    },
  ],
  "criteria": [
    {
      id: "t4-crit-drill",
      type: "error_diagnosis_drill",
      title: "Observable Rubric Descriptors",
      learnerProfile: "es-PR",
      learnerUtterance: "Rubric draft: 'Score 4 = Speaks good English with few mistakes.'",
      prompt: "Why does this rubric descriptor fail CEFR formative assessment standards?",
      options: [
        {
          id: "a",
          label: "'Good English' is subjective and unobservable; it should specify task completion, intelligibility, and interaction repair.",
          isCorrect: true,
          rationale: "Observable behavioral criteria allow fair scoring and give learners actionable next steps.",
        },
        {
          id: "b",
          label: "It needs a native-accent requirement to be rigorous.",
          isCorrect: false,
          rationale: "CEFR Companion Volume explicitly removed native-speaker accent benchmarks in favor of intelligibility and communicative control.",
        },
      ],
    },
  ],
  "feedback-action": [
    {
      id: "t4-sim-run",
      type: "micro_teaching_sim",
      title: "Formative Rubric Debrief Simulation",
      scenarioId: "t4-formative-debrief",
      learnerPersona: "Camila (B2 Learner, San Juan)",
      learnerL1: "es-PR",
      targetCefr: "B2",
      openingLearnerUtterance: "Teacher, I got 72% on the speaking check. Does that mean I failed B2? What should I fix first?",
      teacherGoal:
        "Reframe the formative score as actionable evidence, highlight one concrete strength, and assign one focused next move (e.g., hedging language or discourse connectors).",
    },
  ],

  // ── 5. T5: AI Literacy for Language Teachers ────────────────────────────────
  "ai-judgment": [
    {
      id: "t5-ai-brief",
      type: "concept_brief",
      title: "Human Pedagogical Authority Over AI Outputs",
      summary:
        "AI accelerates drafting, differentiation, and low-stakes speaking rehearsal, but educators retain authority over CEFR accuracy, cultural fairness, bias auditing, and summative credential decisions.",
      keyTakeaways: [
        "Every AI-generated activity must declare objective, competency, expected learner action, feedback behavior, and evidence purpose.",
        "Never pass unreviewed LLM outputs directly to learners without checking CEFR vocabulary load and L1 cultural fit.",
        "Never delegate high-stakes certification or verified CEFR assignment solely to automated scores.",
      ],
      cefrCompanionFocus: "ONLINE",
    },
    {
      id: "t5-ai-drill",
      type: "error_diagnosis_drill",
      title: "Auditing AI-Generated Lesson Content",
      learnerProfile: "es-DO",
      learnerUtterance: "AI Draft for A1 lesson: 'Discuss the epistemological ramifications of socioeconomic globalization in metropolitan hubs.'",
      prompt: "What is the primary pedagogical failure in this AI-generated A1 prompt?",
      options: [
        {
          id: "a",
          label: "Severe CEFR lexical/syntactic mismatch (C1–C2 vocabulary placed into an A1 prompt) and lack of concrete communicative scaffolding.",
          isCorrect: true,
          rationale: "A1 prompts must use high-frequency everyday lexis, short T-units, and familiar personal/local contexts.",
        },
        {
          id: "b",
          label: "It is completely fine as long as students translate it in Google Translate.",
          isCorrect: false,
          rationale: "Unleveled input breaks comprehensible-input principles and triggers cognitive overload.",
        },
      ],
    },
  ],
  "workflow": [
    {
      id: "t5-wf-audio",
      type: "classroom_audio_model",
      title: "Responsible Classroom AI Workflow (Indian English Model)",
      speakerRole: "Academic Technology Lead",
      accentLocale: "en-IN",
      transcript: "Use AI to generate three leveled versions of a workplace dialogue, verify the CEFR vocabulary band yourself, and keep live class time focused on human speaking and peer feedback.",
      noticePrompt: "AI handles prep differentiation so live teacher time prioritizes interaction and human coaching.",
    },
  ],
  "evaluation": [
    {
      id: "t5-sim-run",
      type: "micro_teaching_sim",
      title: "Mentoring a Colleague on Responsible AI Use",
      scenarioId: "t5-ai-governance",
      learnerPersona: "Prof. Luis (Fellow Teacher asking for T5 mentoring)",
      learnerL1: "es-DO",
      targetCefr: "C1",
      openingLearnerUtterance: "Hey! I let ChatGPT grade my students' essays and auto-assign their final CEFR certificates. Saves me hours! Should I roll this out to the whole school?",
      teacherGoal:
        "Coach Prof. Luis constructively on human-in-the-loop assessment governance, privacy minimization, and why automated scoring must remain provisional formative support.",
    },
  ],

  // ── 6. Contrastive Phonology & Multi-L1 Pedagogy ────────────────────────────
  "contrastive-foundations": [
    {
      id: "cp-found-brief",
      type: "concept_brief",
      title: "Contrastive Analysis Across Four Spanish Dialects",
      summary:
        "Spanish is not monolithic. Dominican (es-DO), Puerto Rican (es-PR), Mexican (es-MX), and Colombian (es-CO) learners bring distinct phonological strengths and transfer patterns into English.",
      keyTakeaways: [
        "Caribbean dialects (es-DO, es-PR): Focus on final coda /s, t, d/ retention, /l/–/r/ neutralization, and syllable-timed rhythm.",
        "Mexican & Colombian dialects (es-MX, es-CO): Focus on /b/–/v/ labiodental contrast, tense/lax vowel pairs (/iː/–/ɪ/), and unstressed schwa reduction.",
        "Always treat L1 profiles as diagnostic hypotheses verified against real learner speech — never stereotypes.",
      ],
      cefrCompanionFocus: "PLURI",
    },
  ],
  "caribbean-dialects": [
    {
      id: "cp-carib-do",
      type: "l1_contrastive_lab",
      title: "Dominican Spanish (es-DO) Coda /s/ & Final Consonant Lab",
      l1Code: "es-DO",
      featureName: "Word-final /s/ aspiration/deletion affecting plurals and 3rd-person singular",
      wordA: "walk",
      wordB: "walks",
      ipaA: "/wɔːk/",
      ipaB: "/wɔːks/",
      teachingCue: "Have learners hold a light fingertip near their lips to feel the crisp final /s/ release in 'walks' and 'days'.",
    },
    {
      id: "cp-carib-pr",
      type: "l1_contrastive_lab",
      title: "Puerto Rican Spanish (es-PR) /r/–/l/ Liquid Contrast Lab",
      l1Code: "es-PR",
      featureName: "Pre-consonantal liquid lateralization (/r/ realized closer to /l/)",
      wordA: "part",
      wordB: "fault",
      ipaA: "/pɑːrt/",
      ipaB: "/fɔːlt/",
      teachingCue: "Keep the tongue tip curled slightly back without touching the ridge for /r/; touch the alveolar ridge gently for /l/.",
    },
  ],
  "continental-dialects": [
    {
      id: "cp-cont-mx",
      type: "l1_contrastive_lab",
      title: "Mexican Spanish (es-MX) /b/ vs /v/ & /iː/ vs /ɪ/ Lab",
      l1Code: "es-MX",
      featureName: "Bilabial merger of /v/ into /b/ and tense/lax vowel distinction",
      wordA: "berry",
      wordB: "very",
      ipaA: "/ˈberi/",
      ipaB: "/ˈveri/",
      teachingCue: "Touch upper front teeth lightly onto the lower lip with gentle vibration for /v/ ('very'), vs both lips closing for /b/ ('berry').",
    },
    {
      id: "cp-cont-co",
      type: "l1_contrastive_lab",
      title: "Colombian Spanish (es-CO) Schwa & Stress-Timed Rhythm Lab",
      l1Code: "es-CO",
      featureName: "Full vowel articulation on unstressed English syllables (stress-timing)",
      wordA: "photograph",
      wordB: "photography",
      ipaA: "/ˈfoʊtəɡræf/",
      ipaB: "/fəˈtɒɡrəfi/",
      teachingCue: "Tap the desk only on stressed syllables and relax unstressed vowels into a quick neutral schwa /ə/.",
    },
  ],
  "remediation-design": [
    {
      id: "cp-sim-run",
      type: "micro_teaching_sim",
      title: "Multi-L1 Classroom Phonology Simulation",
      scenarioId: "cp-multi-l1-lab",
      learnerPersona: "Mixed Adult Cohort (es-DO + es-MX Learners)",
      learnerL1: "es-DO",
      targetCefr: "B1",
      openingLearnerUtterance:
        "Student 1 (Santo Domingo): 'My brother live in a small town.' Student 2 (Mexico City): 'I like berry much to visit the beach.'",
      teacherGoal:
        "Design an inclusive, accent-affirming 2-minute micro-coaching response addressing final /z/ ('lives') and /v/ ('very') with practical articulatory cues.",
    },
  ],
};

export function getTeachModuleBlocks(moduleId: string): TeachModuleInteractiveBlock[] {
  return TEACH_MODULE_INTERACTIVE_CONTENT[moduleId] ?? [];
}
