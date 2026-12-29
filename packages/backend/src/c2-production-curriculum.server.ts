import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { C2_MODULES_1_TO_8, type C2ModuleData } from "./curriculum/c2/modules";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";
export const C2_PRODUCTION_COURSE_ID = "english-c2-mastery";
export const C2_CURRICULUM_VERSION = "en-c2-v2.0";

export interface C2ProductionCurriculumBundle {
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

interface C2AuthoredModuleScenarios {
  dialogue: Array<{ name: string; text: string }>;
  gistQuestion: string;
  minimalPair: {
    targetWord: string;
    contrastWord: string;
    ipaTarget: string;
    ipaContrast: string;
    promptSentence: string;
    articulatoryTip: string;
    l1ProfileId: "es-DO" | "es-PR" | "es-MX" | "es-CO";
  };
  cloze: {
    lines: Array<{ speaker: string; text: string }>;
    correctAnswers: string[];
    distractors: string[];
    explanation: string;
  };
  errorSpot: {
    flawedText: string;
    correctFix: string;
    distractors: string[];
    explanation: string;
  };
  onlineThread: {
    channel: "chat" | "email" | "voice_note" | "video_call_chat";
    lines: Array<{ speaker: string; text: string }>;
    prompt: string;
  };
  roleplay: {
    title: string;
    partnerRole: string;
    situation: string;
    learnerGoal: string;
    openingLine: string;
    scaffoldingChips: string[];
    goalCriteria: string[];
    twistPrompt: string;
  };
  mediation: {
    sourceText: string;
    targetAudience: string;
    prompt: string;
    competencyId: string;
  };
  fluencyPrompt: string;
  shadowingPhrase: string;
  shadowingIpa: string;
  phoneticFocus: string;
  masteryCheck: {
    correctOption: string;
    distractors: [string, string];
    explanation: string;
  };
}

const C2_SCENARIO_M1: C2AuthoredModuleScenarios = {
  dialogue: [
    {
      name: "Ambassador Vance",
      text: "Diplomatic though the joint communiqué appeared, I was not unmindful of what the trade annex left conspicuously unsaid.",
    },
    {
      name: "Envoy Morales",
      text: "Precisely. Seldom has a three-line footnote signaled such a decisive recalibration without uttering a single word of overt dissent.",
    },
    {
      name: "Ambassador Vance",
      text: "Were we to take that wording at face value, we would miss the veiled timeline condition altogether.",
    },
    {
      name: "Envoy Morales",
      text: "Lest negotiations stall before Friday's plenary, let us acknowledge their circumspection while quietly narrowing our own concession window.",
    },
  ],
  gistQuestion:
    "What unspoken strategic signal did the diplomats decode from the communiqué's footnote, and how do they plan to respond without causing rupture?",
  minimalPair: {
    targetWord: "insight",
    contrastWord: "incite",
    ipaTarget: "/ˈɪnsaɪt/",
    ipaContrast: "/ɪnˈsaɪt/",
    promptSentence: "Her oblique remark offered quiet insight rather than provoking dispute.",
    articulatoryTip:
      "Anchor primary stress on the first syllable of 'insight' (/ˈɪnsaɪt/) vs. second-syllable stress in 'incite' (/ɪnˈsaɪt/)—stress precision prevents diplomatic misreading while preserving your natural bilingual voice.",
    l1ProfileId: "es-DO",
  },
  cloze: {
    lines: [
      {
        speaker: "Counselor",
        text: "Courteous ___ the delegation's public rejoinder appeared, its reservations were unmistakable.",
      },
      {
        speaker: "Director",
        text: "Indeed—the chair was ___ unmindful of the sovereignty caveats omitted from paragraph four.",
      },
    ],
    correctAnswers: ["though", "not"],
    distractors: ["although", "never"],
    explanation:
      "Fronted concessive inversion requires 'though' or 'as' after the adjective ('Courteous though...'), and diplomatic litotes pairs 'not' with a negative adjective ('not unmindful of').",
  },
  errorSpot: {
    flawedText:
      "Although polite the ambassador's note seemed, they completely rejected us and forgot mentioning the border clause on purpose.",
    correctFix:
      "Courteous though the ambassador's note appeared, it was hardly unmindful of the unspoken reservation surrounding the border clause.",
    distractors: [
      "Although polite seemed the ambassador's note, it was never mindful of the border clause.",
      "Polite despite the note appeared, they openly insulted the committee by omitting the clause.",
    ],
    explanation:
      "Calibrate diplomatic register with fronted concessive inversion ('Courteous though... appeared') and controlled litotes ('hardly unmindful') rather than blunt accusation or ungrammatical fronting.",
  },
  onlineThread: {
    channel: "email",
    lines: [
      {
        speaker: "Bilateral Trade Secretariat",
        text: "Subject: Draft Tariff Addendum — We appreciate your delegation's constructive spirit and look forward to finalizing the revised schedule once 'certain longstanding procedural assurances' are reflected in Annex B.",
      },
    ],
    prompt:
      "Draft a concise, razor-sharp diplomatic communiqué (4–5 sentences) acknowledging the Secretariat's courtesy, decoding the veiled condition in Annex B through litotes or ellipsis, and proposing a face-saving path forward.",
  },
  roleplay: {
    title: "Encrypted Diplomacy: Decoding & Delivering a Veiled Ultimatum",
    partnerRole: "Senior Bilateral Trade Envoy",
    situation:
      "During a high-stakes pre-summit bilateral consultation, your counterpart wraps a major delay tactic inside warm diplomatic courtesies.",
    learnerGoal:
      "Decode the unspoken condition tactfully, deploy litotes or fronted concessive inversion to hold your red line, and preserve diplomatic rapport.",
    openingLine:
      "Thank you for meeting on such short notice. Your draft is admirable in spirit—though I'm sure you'll agree that rushing Annex B prematurely would hardly serve either capital's enduring interests.",
    scaffoldingChips: [
      "Constructive though that caution appears, we are not unmindful of Friday's statutory deadline.",
      "Were we to defer Annex B indefinitely, the broader accord might lose parliamentary momentum.",
      "Lest either delegation misread our flexibility as retreat, let us clarify two non-negotiable benchmarks.",
    ],
    goalCriteria: [
      "Decode and surface the counterpart's implicit objection without blunt hostility",
      "Deploy at least one fronted concessive inversion, litotes, or syntactic ellipsis naturally",
      "Establish a firm strategic boundary while preserving diplomatic courtesy",
    ],
    twistPrompt:
      "Pivot subtly by implying that a third regional partner has already expressed 'quiet sympathy' for delaying the signing—test whether the learner counters with poised understatement.",
  },
  mediation: {
    sourceText:
      "Despacho diplomático interno (ES): 'Aunque la delegación anfitriona elogió públicamente nuestra propuesta energética, su silencio sobre las garantías portuarias indica que buscan reabrir el calendario antes de la firma. Conviene responder con cortesía firme y sin confrontación directa.'",
    targetAudience: "Chief Negotiator & Legal Counsel (English briefing)",
    prompt:
      "Mediate this Spanish dispatch into a 4-sentence English diplomatic brief that captures both the surface cordiality and the strategic subtext without sounding alarmist.",
    competencyId: "EN.C2.MED.M1_SYNTHESIS",
  },
  fluencyPrompt:
    "Deliver a 90-second spontaneous diplomatic briefing analyzing how deliberate omission, litotes, and measured prosody communicate firm boundaries more effectively than overt confrontation.",
  shadowingPhrase:
    "Courteous though the communiqué appeared, what was left conspicuously unsaid signaled an unmistakable strategic pivot.",
  shadowingIpa: "/ˈkɜːrtɪəs ðoʊ ðə kəˈmjuːnɪkeɪ ... kənˈspɪkjuəsli ʌnˈsɛd/",
  phoneticFocus:
    "Micro-pitch attenuation on parenthetical asides and deliberate pausing before key understatement for global diplomatic intelligibility.",
  masteryCheck: {
    correctOption:
      "Modulate subtext, litotes, and syntactic omission to signal firm strategic intent while preserving diplomatic rapport and clear prosodic control.",
    distractors: [
      "Deliver literal, blunt ultimatums without calibrating register or pragmatic implication.",
      "Memorize ornate diplomatic clichés without adjusting tone to what an interlocutor leaves unsaid.",
    ],
    explanation:
      "C2 pragmatic mastery combines syntactic precision, subtle inference, and intentional prosodic control to navigate sensitive exchanges without diplomatic rupture.",
  },
};

const C2_AUTHORED_SCENARIOS: Record<number, C2AuthoredModuleScenarios> = {
  1: C2_SCENARIO_M1,
  2: {
    dialogue: [
      {
        name: "Chairwoman Okafor",
        text: "Be it resolved that both signatory states uphold unhindered maritime transit while the arbitration tribunal convenes.",
      },
      {
        name: "Legal Envoy Castillo",
        text: "Had neither delegation ceded interim administrative oversight last night, regional supply corridors would already have stalled.",
      },
      {
        name: "Chairwoman Okafor",
        text: "Come what may, the provisional armistice must bear the multilateral imprimatur of every guarantor state by noon.",
      },
      {
        name: "Legal Envoy Castillo",
        text: "Agreed—lest any statutory caveat be exploited later, let us codify the verification mechanism in plain, unassailable prose.",
      },
    ],
    gistQuestion:
      "What immediate legal guarantee does Chairwoman Okafor insist upon, and why does Envoy Castillo stress unambiguous verification wording?",
    minimalPair: {
      targetWord: "precedent",
      contrastWord: "president",
      ipaTarget: "/ˈprɛsɪdənt/",
      ipaContrast: "/ˈprɛzɪdənt/",
      promptSentence: "Be it resolved that this maritime precedent remains inviolable.",
      articulatoryTip:
        "Keep voiceless alveolar /s/ crisp in 'precedent' (/ˈprɛsɪdənt/) vs. voiced /z/ in 'president' (/ˈprɛzɪdənt/) to ensure unmistakable clarity in legal arbitration.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Tribunal Chair",
          text: "___ it stipulated that humanitarian corridors remain open throughout the verification period.",
        },
        {
          speaker: "Guarantor Envoy",
          text: "___ any ambiguity undermine compliance, Annex C defines independent inspection protocols.",
        },
      ],
      correctAnswers: ["Be", "Lest"],
      distractors: ["Let", "Unless"],
      explanation:
        "Formal treaty drafting pairs archaic passive subjunctives ('Be it stipulated that...') with 'Lest + subjunctive' ('Lest any ambiguity undermine...') to express binding institutional resolve.",
    },
    errorSpot: {
      flawedText:
        "It is resolved that the ceasefire remains respected by all parts, and if neither side didn't compromise, war would happen.",
      correctFix:
        "Be it resolved that the ceasefire remain inviolable across all signatory parties; had neither delegation compromised, escalation would inevitably have ensued.",
      distractors: [
        "Be it resolved that the ceasefire remaining inviolable, and if neither side had compromised, escalation ensued.",
        "It was resolved the ceasefire must to remain inviolable unless neither side compromised.",
      ],
      explanation:
        "Use the bare-infinitive formal subjunctive ('remain', not 'remains') and inverted third conditional ('Had neither delegation compromised... would have ensued') for jurisprudential precision.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Multilateral Crisis Secretariat",
          text: "URGENT CABLE — Delegation A insists on sovereignty wording in Article 4, while Delegation B demands automatic sanctions for transit delays. Please circulate compromise language before the 14:00 plenary.",
        },
      ],
      prompt:
        "Draft a concise multilateral arbitration communiqué proposing ironclad compromise wording using at least one formal subjunctive ('Be it resolved that...' / 'It is imperative that...') and balanced sovereignty caveats.",
    },
    roleplay: {
      title: "Plenary Crisis Arbitration: Drafting an Unassailable Accord",
      partnerRole: "Rival Maritime Delegation Head",
      situation:
        "You are chairing an emergency international mediation between two states disputing exclusive transit inspection rights in a shared commercial strait.",
      learnerGoal:
        "Project calm institutional authority, reconcile competing sovereignty claims with formal subjunctive language, and lock in an impartial verification clause.",
      openingLine:
        "Madam/Mister Chair, our parliament will never ratify an accord that implies foreign oversight over our territorial waters—how can you expect us to sign this draft?",
      scaffoldingChips: [
        "Be it explicitly stipulated that sovereign title remains wholly unaffected by interim transit protocols.",
        "Had either party sought unilateral enforcement, commercial shipping would already have collapsed.",
        "It is imperative that verification bear the joint imprimatur of neutral regional guarantors.",
      ],
      goalCriteria: [
        "Acknowledge sovereign legitimacy while reframing the dispute around shared security",
        "Deploy high-register jurisprudential subjunctive or inverted counterfactual syntax",
        "Secure agreement on a concrete, face-saving multilateral verification mechanism",
      ],
      twistPrompt:
        "Announce mid-mediation that a merchant vessel has just been detained near the boundary line, testing whether the learner de-escalates immediately with authoritative calm.",
    },
    mediation: {
      sourceText:
        "Nota ministerial confidencial (ES): 'Nuestro país respalda la desescalada marítima y acepta observadores técnicos de la CARICOM y la OEA, siempre que el texto aclare que el mecanismo es temporal (180 días) y no altera fronteras soberanas.'",
      targetAudience: "International Arbitration Panel (English)",
      prompt:
        "Mediate this Spanish ministerial position into an authoritative 4-sentence English plenary summary preserving both the cooperative commitment and the two non-negotiable legal caveats.",
      competencyId: "EN.C2.MED.M2_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second emergency plenary address reconciling two polarized delegations around a binding humanitarian and commercial corridor agreement.",
    shadowingPhrase:
      "Come what may, it is imperative that the armistice bear the multilateral imprimatur of every guarantor nation.",
    shadowingIpa: "/kʌm wʌt meɪ ... ˌɪmprɪˈmɑːtər əv ˈɛvri ˌɡærənˈtɔːr ˈneɪʃən/",
    phoneticFocus:
      "Measured vocal pacing, resonant breath support, and authoritative falling terminal cadences that command high-stakes multilateral rooms.",
    masteryCheck: {
      correctOption:
        "Construct legally precise multilateral compromise wording using formal subjunctives, balanced caveats, and calm authoritative delivery.",
      distractors: [
        "Rely on emotionally charged slogans while leaving verification obligations vague.",
        "Translate domestic legal idioms literally without aligning them to international treaty register.",
      ],
      explanation:
        "C2 statesmanship requires unambiguous legal precision, balanced sovereignty framing, and steady vocal authority under acute time pressure.",
    },
  },
  3: {
    dialogue: [
      {
        name: "Professor Sterling",
        text: "No sooner had the empirical paradigm been declared settled than post-structuralist hermeneutics exposed its hidden normative premises.",
      },
      {
        name: "Dr. Benítez",
        text: "Quite so. Insofar as every dataset encodes prior interpretive choices, claiming pure epistemological neutrality becomes a performative contradiction.",
      },
      {
        name: "Professor Sterling",
        text: "Yet the teleological counter-argument—persuasive though it appears at first blush—risks collapsing critique into mere relativism.",
      },
      {
        name: "Dr. Benítez",
        text: "Which is precisely why rigorous dialectics must distinguish between interpretive humility and the abandonment of evidentiary standards.",
      },
    ],
    gistQuestion:
      "What dialectical tension do Professor Sterling and Dr. Benítez identify between pure positivist neutrality and unchecked relativism?",
    minimalPair: {
      targetWord: "thesis",
      contrastWord: "theses",
      ipaTarget: "/ˈθiːsɪs/",
      ipaContrast: "/ˈθiːsiːz/",
      promptSentence: "No sooner had her central thesis been published than critics exposed its unspoken premises.",
      articulatoryTip:
        "Contrast singular 'thesis' (/ˈθiːsɪs/, lax /ɪ/ + voiceless /s/) with plural 'theses' (/ˈθiːsiːz/, tense /iː/ + voiced /z/) while maintaining crisp interdental /θ/.",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "Respondent",
          text: "No sooner had the foundational treatise gained consensus ___ critical theorists unearthed its central aporia.",
        },
        {
          speaker: "Keynote Speaker",
          text: "___ as language mediates every observation, ontological claims remain inseparable from interpretation.",
        },
      ],
      correctAnswers: ["than", "Insofar"],
      distractors: ["when", "Whereas"],
      explanation:
        "'No sooner had...' always pairs strictly with 'than' (never 'when'), and 'Insofar as' introduces a proportional epistemic boundary condition.",
    },
    errorSpot: {
      flawedText:
        "No sooner had the empirical theory been formulated when scholars dismantled it, even though its elegance was seemed unassailable.",
      correctFix:
        "No sooner had the empirical theory been formulated than scholars dismantled its assumptions, elegant though its initial framing appeared.",
      distractors: [
        "Hardly had the empirical theory been formulated than scholars dismantled its assumptions.",
        "No sooner the empirical theory was formulated when scholars questioned its premises.",
      ],
      explanation:
        "Pair 'No sooner had + subject + past participle' with 'than' (save 'when' for 'Hardly/Scarcely had'), and avoid passive forms of copular 'seem'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Journal of Epistemology — Peer Review Editor",
          text: "Reviewer 2 contends that your hermeneutic critique of predictive governance models undermines empirical accountability altogether. Please submit a 1-paragraph editorial rebuttal for the revisions letter.",
        },
      ],
      prompt:
        "Write a collegial, razor-sharp scholarly rebuttal using 'Insofar as...' and a correlative or concessive structure to refute Reviewer 2's conflation without conceding intellectual rigor.",
    },
    roleplay: {
      title: "Doctoral Colloquium Cross-Examination: Epistemology & AI Governance",
      partnerRole: "Senior Philosophy & Jurisprudence Chair",
      situation:
        "You are defending a doctoral paper arguing that statistical objectivity in public policy still rests on unspoken hermeneutic assumptions.",
      learnerGoal:
        "Articulate a disciplined epistemological thesis, deploy correlative inversion or 'Insofar as' precision, and rebut a sharp charge of relativism.",
      openingLine:
        "Your exegesis is provocative, yet if every quantitative model is merely an act of interpretation, what prevents your argument from sliding into complete epistemological relativism?",
      scaffoldingChips: [
        "Insofar as models select which variables count as evidence, acknowledging interpretation strengthens rather than weakens rigor.",
        "No sooner had quantitative metrics been treated as value-free than structural blind spots began compounding.",
        "Compelling though the objection appears, interpretive transparency is the very condition of replicable science.",
      ],
      goalCriteria: [
        "Distinguish clearly between hermeneutic awareness and epistemic relativism",
        "Use hyper-complex subordination or correlative negative inversion accurately",
        "Maintain poised, collegial scholarly prosody under pointed cross-examination",
      ],
      twistPrompt:
        "Cite a concrete medical triage algorithm that reduced mortality by 18% and challenge the learner to reconcile pragmatic empirical success with hermeneutic critique.",
    },
    mediation: {
      sourceText:
        "Resumen de ponencia filosófica (ES): 'Toda traducción jurídica es también una operación hermenéutica: trasladar un concepto constitucional de una tradición civilista al common law exige reconstruir su horizonte histórico, no sustituir palabras de forma mecánica.'",
      targetAudience: "Interdisciplinary Law & Humanities Symposium (English)",
      prompt:
        "Mediate this Spanish philosophical abstract into an eloquent 3–4 sentence English symposium overview preserving its dialectical precision.",
      competencyId: "EN.C2.MED.M3_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second impromptu colloquium intervention unpacking why technological progress cannot escape philosophical assumptions about justice, evidence, or human agency.",
    shadowingPhrase:
      "Insofar as language constitutes our primary conduit to meaning, every ontological claim invites disciplined dialectical scrutiny.",
    shadowingIpa: "/ˌɪnsoʊˈfɑːr æz ˈlæŋɡwɪdʒ ... ˌdaɪəˈlɛktɪkəl ˈskruːtɪni/",
    phoneticFocus:
      "Sustained breath phrasing across multi-clause academic syntax and clear primary/secondary stress across Latinate multisyllabic terms.",
    masteryCheck: {
      correctOption:
        "Deconstruct complex theoretical claims with correlative syntax, precise epistemic boundaries, and balanced dialectical rebuttal.",
      distractors: [
        "Accumulate dense jargon without clarifying how premises connect to conclusions.",
        "Dismiss opposing philosophical frameworks outright rather than testing their internal assumptions.",
      ],
      explanation:
        "C2 scholarly eloquence privileges clarity of dialectical structure, exact logical connectors, and nuanced engagement with counter-arguments.",
    },
  },
  4: {
    dialogue: [
      {
        name: "Nadia",
        text: "Did you catch how effortlessly the keynote speaker pivoted from Oxford policy cadence into warm Jamaican and Caribbean English when recounting her fieldwork?",
      },
      {
        name: "Callum",
        text: "Brilliant stuff—and at no point did she sacrifice global intelligibility for a single listener in the hall.",
      },
      {
        name: "Nadia",
        text: "Far from being a sign of linguistic deficit, purposeful code-switching demonstrates the highest tier of sociolinguistic agility.",
      },
      {
        name: "Callum",
        text: "Exactly. Adaptive register control lets you command a boardroom in London, debate in Sydney, and share unguarded banter in Santo Domingo without erasing who you are.",
      },
    ],
    gistQuestion:
      "Why do Nadia and Callum view adaptive code-switching as a hallmark of C2 sociolinguistic mastery rather than a compromise in clarity?",
    minimalPair: {
      targetWord: "banter",
      contrastWord: "barter",
      ipaTarget: "/ˈbæntər/",
      ipaContrast: "/ˈbɑːrtər/",
      promptSentence: "Adaptive code-switching turns rapid local banter into mutual trust without sacrificing clarity.",
      articulatoryTip:
        "Distinguish fronted /æ/ + nasal /n/ in 'banter' (/ˈbæntər/) from open back /ɑː(r)/ in 'barter' (/ˈbɑːrtər/) across both rhotic (US) and non-rhotic (UK/AU) varieties.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Sociolinguist",
          text: "___ from diminishing academic rigor, purposeful code-meshing enriched the panel's cultural resonance.",
        },
        {
          speaker: "Moderator",
          text: "Agreed—at no point ___ the speaker compromise intelligibility across our international audience.",
        },
      ],
      correctAnswers: ["Far", "did"],
      distractors: ["Away", "was"],
      explanation:
        "'Far from + -ing' frames an emphatic rhetorical contrast, while fronted negative adverbial 'At no point' triggers auxiliary inversion ('At no point did the speaker compromise...').",
    },
    errorSpot: {
      flawedText:
        "Far to be a linguistic weakness, shifting between regional sociolects and formal prose show you must erase your home accent for sounding educated.",
      correctFix:
        "Far from being a linguistic weakness, shifting purposefully between regional sociolects and formal prose reflects adaptive register control without erasing one's authentic bilingual voice.",
      distractors: [
        "Far from be a linguistic weakness, shifting sociolects proves speakers should erase their natural cadence.",
        "Away from being a weakness, regional sociolects shows a lack of formal discipline.",
      ],
      explanation:
        "Use 'Far from being' + singular agreement ('shifting... reflects'), and align with Lurexa C2 sociolinguistics: mastery means intelligibility and adaptive register choice, never accent erasure.",
    },
    onlineThread: {
      channel: "video_call_chat",
      lines: [
        {
          speaker: "Global Editorial Roundtable Participant",
          text: "Honest question for the panel: doesn't weaving regional vernacular or Caribbean cadence into an international keynote risk sounding less authoritative to corporate audiences?",
        },
      ],
      prompt:
        "Post a nuanced, persuasive C2 roundtable response reframing authority around intelligibility, audience calibration, and polyphonic register control rather than accent conformity.",
    },
    roleplay: {
      title: "Global Cultural Forum: Adaptive Register Control Without Accent Erasure",
      partnerRole: "International Media Host (Australian English)",
      situation:
        "You are a featured bilingual speaker on an international broadcast discussing global Englishes—shifting seamlessly between crisp policy analysis and vivid conversational storytelling.",
      learnerGoal:
        "Demonstrate conscious register shifts on cue, defend intelligibility over accent erasure, and unpack how sociolects build cross-cultural trust.",
      openingLine:
        "Welcome to the forum! You just switched from crisp treaty analysis to a wonderfully vivid Caribbean anecdote—how do you decide when to shift register without losing half the room?",
      scaffoldingChips: [
        "Far from competing with clarity, an authentic bilingual voice anchors trust when prosody stays crisp.",
        "At no point does adaptive register control require erasing where a speaker comes from.",
        "Depending on the social milieu, I calibrate idiomatic density while keeping core intelligibility rock-solid.",
      ],
      goalCriteria: [
        "Contrast two registers purposefully within the conversation",
        "Articulate clearly why intelligibility and register agility supersede accent erasure",
        "Deploy fronted inversion or 'Far from being...' smoothly in spontaneous speech",
      ],
      twistPrompt:
        "Play devil's advocate by asking how a speaker should adapt when a fast local idiom from London, Sydney, or Kingston genuinely confuses an international colleague.",
    },
    mediation: {
      sourceText:
        "Columna de sociolingüística (ES): 'Quien domina varios registros del inglés y del español no posee una lengua contaminada, sino una brújula comunicativa capaz de conectar barrios, universidades y foros diplomáticos con respeto e inteligibilidad.'",
      targetAudience: "International Curriculum Advisory Board (English)",
      prompt:
        "Mediate this Spanish sociolinguistic commentary into a compelling 3–4 sentence English position statement highlighting plurilingual agility and intelligibility.",
      competencyId: "EN.C2.MED.M4_SYNTHESIS",
    },
    fluencyPrompt:
      "Speak for 90 seconds demonstrating two deliberate register shifts—first outlining a global urban issue in analytical keynote register, then reframing the same insight in warm, vivid conversational parlance without losing global clarity.",
    shadowingPhrase:
      "Far from diminishing global intelligibility, adaptive register control honors an authentic bilingual voice across every social milieu.",
    shadowingIpa: "/fɑːr frəm dɪˈmɪnɪʃɪŋ ˈɡloʊbəl ɪnˌtɛlɪdʒəˈbɪləti ... ˈsoʊʃəl mɪlˈjuː/",
    phoneticFocus:
      "Flexible prosodic adaptation across global rhotic and non-rhotic speech rhythms—optimizing listener intelligibility and register authority, never accent erasure.",
    masteryCheck: {
      correctOption:
        "Calibrate register, idiomatic density, and prosodic clarity across diverse global Englishes while preserving an authentic bilingual identity.",
      distractors: [
        "Suppress every trace of one's linguistic heritage in pursuit of a single homogenized accent.",
        "Use dense regional slang indiscriminately regardless of whether international listeners can follow.",
      ],
      explanation:
        "True C2 sociolinguistic sovereignty unites global intelligibility, receptive breadth across world Englishes, and intentional register control.",
    },
  },
  5: {
    dialogue: [
      {
        name: "Speechwriter Elena",
        text: "Listen to the cadence of that closing line: 'We must not let our fears define our future; rather, we must let our future dismantle our fears.'",
      },
      {
        name: "Director Kwame",
        text: "That antimetabole lands like thunder—especially if you give a deliberate half-second pause before the pivot.",
      },
      {
        name: "Speechwriter Elena",
        text: "Now compare the build-up: 'Through doubt, and through scarcity, and through the long silence of stalled reforms, our communities kept building.'",
      },
      {
        name: "Director Kwame",
        text: "The polysyndeton creates an unmistakable crescendo. Pair it with one sharp zeugma in paragraph two, and the hall will remember it for decades.",
      },
    ],
    gistQuestion:
      "Which classical rhetorical schemes do Elena and Kwame combine, and how does prosodic pacing amplify their emotional impact?",
    minimalPair: {
      targetWord: "pause",
      contrastWord: "prose",
      ipaTarget: "/pɔːz/",
      ipaContrast: "/proʊz/",
      promptSentence: "A deliberate metered pause elevates the entire ceremonial crescendo.",
      articulatoryTip:
        "Keep the open back rounded vowel /ɔː/ in 'pause' distinct from the /pr/ onset cluster and closing diphthong /oʊ/ in 'prose'—precision in vowel length shapes oratorical cadence.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        {
          speaker: "Orator",
          text: "Let us never negotiate out of fear, ___ let us never fear to ___.",
        },
        {
          speaker: "Coach",
          text: "Notice how inverting the exact lexical poles creates unforgettable symmetrical rhythm.",
        },
      ],
      correctAnswers: ["but", "negotiate"],
      distractors: ["or", "hesitate"],
      explanation:
        "Antimetabole repeats the exact key words in inverted grammatical order ('negotiate out of fear' → 'fear to negotiate'), anchored by contrastive 'but'.",
    },
    errorSpot: {
      flawedText:
        "Ask not what can your community do for you; instead you should asking what for your community you can build.",
      correctFix:
        "Ask not what your community can do for you; ask what you can build for your community.",
      distractors: [
        "Do not ask what can your community do for you; ask what can you build for your community.",
        "Ask not what your community does for you, and instead thinking what you build.",
      ],
      explanation:
        "Preserve embedded-question word order ('what your community can do', not 'what can your community do') and crisp parallel imperatives ('Ask not...; ask...') for chiasmic impact.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Bicentennial Summit Chief of Staff",
          text: "The draft keynote currently ends with: 'We worked hard for many years and hope future generations do well too.' Could you send a 4-sentence ceremonial revision deploying chiasmus and either anaphora or polysyndeton?",
        },
      ],
      prompt:
        "Reply with an elevated 4-sentence oratorical revision incorporating clear symmetrical inversion (chiasmus/antimetabole) and rhythmic accumulation, plus a 1-line delivery cue.",
    },
    roleplay: {
      title: "Keynote Rehearsal Studio: Sculpting a Historic Ceremonial Address",
      partnerRole: "Chief Speechwriter & Rhetorical Director",
      situation:
        "You are co-crafting and rehearsing the closing two minutes of an international education summit keynote.",
      learnerGoal:
        "Weave chiasmus, anaphora, or zeugma into spoken lines spontaneously, adjust cadence on feedback, and balance poetic grandeur with modern authenticity.",
      openingLine:
        "Your opening story moved the whole team, yet the closing paragraph still sounds like a committee memo. Give me a spoken climax with classical symmetry that people will quote tomorrow morning.",
      scaffoldingChips: [
        "We do not educate learners merely to inherit the world; we educate them to reimagine it.",
        "Through disruption, and through distance, and through every quiet act of perseverance, teachers kept the light burning.",
        "She carried a worn notebook and the aspirations of an entire generation.",
      ],
      goalCriteria: [
        "Produce an original chiasmus or antimetabole with accurate parallel syntax",
        "Integrate a second classical scheme (anaphora, zeugma, or polysyndeton)",
        "Adjust phrasing and prosodic pacing responsively when prompted by the director",
      ],
      twistPrompt:
        "Warn that the live broadcast cut 20 seconds from the slot—ask the learner to compress the crescendo into three devastatingly crisp spoken sentences without losing rhythmic power.",
    },
    mediation: {
      sourceText:
        "Fragmento de discurso conmemorativo (ES): 'No medimos la grandeza de un pueblo por la altura de sus muros, sino por la amplitud de sus puentes; ni por el temor que impone, sino por la dignidad que defiende.'",
      targetAudience: "International Literary & Civic Gala Audience (English)",
      prompt:
        "Render this Spanish ceremonial excerpt into an equally resonant English tribute that preserves its antithesis, cadence, and moral gravitas rather than translating word-for-word.",
      competencyId: "EN.C2.MED.M5_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an unscripted 90-second ceremonial tribute honoring educators or community builders, weaving in at least one chiasmus and one anaphoric crescendo.",
    shadowingPhrase:
      "Through the tempest, and through the silence, and through the quiet courage of ordinary citizens, our shared vision endured.",
    shadowingIpa: "/θruː ðə ˈtɛmpɪst ... ˈkwaɪət ˈkʌrɪdʒ ... ˈʃɛrd ˈvɪʒən ɪnˈdjʊərd/",
    phoneticFocus:
      "Dynamic vocal range, metered rhetorical pauses, and rhythmic prosody that illuminate classical syntax with authentic emotional presence.",
    masteryCheck: {
      correctOption:
        "Craft original chiasmic, anaphoric, and rhythmic prose whose prosodic pacing amplifies clarity and enduring emotional resonance.",
      distractors: [
        "Stack archaic vocabulary into overloaded sentences that obscure the speech's core message.",
        "Deliver poetic lines in a rushed monotone without pausing at structural pivots.",
      ],
      explanation:
        "Classical C2 oratory marries structural symmetry with disciplined pacing so grand ideas remain transparent, memorable, and deeply human.",
    },
  },
  6: {
    dialogue: [
      {
        name: "Dr. Al-Mansoor",
        text: "Though compute capabilities double within months, though national oversight regimes diverge, humanity's fiduciary duty to govern frontier intelligence remains indivisible.",
      },
      {
        name: "Commissioner Reid",
        text: "Should we fail to institutionalize verifiable biosecurity and alignment audits this decade, reactive regulation will arrive far too late.",
      },
      {
        name: "Dr. Al-Mansoor",
        text: "Under no circumstances can multilateral stewardship councils subordinate planetary resilience to quarterly market cycles.",
      },
      {
        name: "Commissioner Reid",
        text: "Agreed—it is not merely probable, but structurally inevitable that uncoordinated acceleration compounds tail risk.",
      },
    ],
    gistQuestion:
      "Why do Dr. Al-Mansoor and Commissioner Reid argue that proactive multilateral oversight cannot wait for short-term market or electoral cycles?",
    minimalPair: {
      targetWord: "deference",
      contrastWord: "difference",
      ipaTarget: "/ˈdɛfərəns/",
      ipaContrast: "/ˈdɪfərəns/",
      promptSentence:
        "Long-term planetary stewardship requires foresight rather than passive deference to short-term cycles.",
      articulatoryTip:
        "Contrast mid-front /ɛ/ in 'deference' (/ˈdɛfərəns/) with high-front lax /ɪ/ in 'difference' (/ˈdɪfərəns/) while keeping the unstressed middle syllable light.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Policy Architect",
          text: "___ we fail to enact binding audit treaties today, systemic governance gaps will widen exponentially.",
        },
        {
          speaker: "Council Chair",
          text: "Under no circumstances ___ autonomous high-risk systems be deployed without independent verification.",
        },
      ],
      correctAnswers: ["Should", "can"],
      distractors: ["If", "does"],
      explanation:
        "Inverted formal conditionals open with 'Should + subject + base verb' ('Should we fail...'), and 'Under no circumstances' requires modal inversion ('can... be deployed').",
    },
    errorSpot: {
      flawedText:
        "Under no circumstances the foresight board can authorize unverified systems if regulators would ignore planetary boundaries.",
      correctFix:
        "Under no circumstances can the foresight board authorize unverified systems should independent safeguards remain incomplete.",
      distractors: [
        "Under no circumstances the board could authorize systems if safeguards would remain incomplete.",
        "In no circumstance can authorize the board unverified systems when safeguards are ignored.",
      ],
      explanation:
        "Apply strict auxiliary inversion after 'Under no circumstances' ('can the foresight board authorize') and replace 'if... would' with an inverted formal conditional ('should... remain').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Global Foresight & Risk Secretariat",
          text: "White Paper Review — Several ministries argue that binding 30-year AI and clean-grid compacts stifle innovation. Please submit an executive counter-brief framed around fiduciary stewardship and multi-tiered risk governance.",
        },
      ],
      prompt:
        "Compose a 4–5 sentence executive counter-brief deploying a periodic suspended-climax sentence and epistemic modality ('not merely probable, but...') to show how resilient guardrails enable sustainable innovation.",
    },
    roleplay: {
      title: "Global Foresight Council: Defending a 50-Year Governance Compact",
      partnerRole: "Frontier Technology Consortium Envoy (British English)",
      situation:
        "You are presenting a multi-decade meta-governance blueprint covering frontier AI auditing, biosecurity, and planetary grid resilience before a skeptical global council.",
      learnerGoal:
        "Deploy periodic sentence architecture and layered epistemic modality to defend proactive oversight without sounding anti-innovation.",
      openingLine:
        "With respect, binding international pre-deployment audits could slow breakthrough medical and energy research by years—why impose century-scale bureaucracy on technologies still evolving?",
      scaffoldingChips: [
        "Though innovation moves rapidly, though competitive pressures intensify, trustworthy guardrails are the very foundation of durable adoption.",
        "Should we fail to verify frontier systems before scale, a single cascading failure would set public trust back decades.",
        "Under no circumstances can fiduciary stewardship treat low-probability, catastrophic tail risks as acceptable externalities.",
      ],
      goalCriteria: [
        "Frame oversight as an enabler of durable innovation rather than mere restriction",
        "Use a periodic suspended climax or formal inverted conditional accurately",
        "Address long-horizon systemic risk with crisp, poised executive authority",
      ],
      twistPrompt:
        "Ask how smaller Caribbean and Global South nations can secure genuine decision-making seats—not token observer status—inside the proposed governance council.",
    },
    mediation: {
      sourceText:
        "Informe regional de prospectiva (ES): 'Los Estados insulares del Caribe no pueden quedar al margen de la gobernanza global de la inteligencia artificial y la transición energética; su vulnerabilidad climática los convierte en actores clave para diseñar estándares de resiliencia planetaria.'",
      targetAudience: "Global Security & Civilizational Foresight Council (English)",
      prompt:
        "Synthesize this Spanish regional foresight report into an authoritative 4-sentence English policy intervention advocating equitable multilateral representation.",
      competencyId: "EN.C2.MED.M6_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second executive foresight briefing outlining three institutional safeguards humanity must establish over the next twenty years to align technological acceleration with planetary resilience.",
    shadowingPhrase:
      "Though technological capacity accelerates exponentially, human ethical stewardship must remain sovereign across every institutional horizon.",
    shadowingIpa: "/ðoʊ ˌtɛknəˈlɒdʒɪkəl kəˈpæsəti ... ˈɛθɪkəl ˈstjuːərdʃɪp/",
    phoneticFocus:
      "Steadfast executive tempo, crisp articulation of consonant clusters in technical policy lexis, and composed acoustic stability under cross-examination.",
    masteryCheck: {
      correctOption:
        "Synthesize long-horizon systemic risks using periodic clause architecture, calibrated epistemic modality, and inclusive multilateral framing.",
      distractors: [
        "Rely on sensationalist predictions without distinguishing probability, severity, or institutional levers.",
        "Reduce complex planetary governance trade-offs to binary slogans.",
      ],
      explanation:
        "C2 meta-governance communication combines nuanced probability calibration, structural foresight syntax, and calm institutional credibility.",
    },
  },
  7: {
    dialogue: [
      {
        name: "Alistair",
        text: "I see the board's quarterly memo described our supply-chain meltdown as 'an invigorating operational learning curve.'",
      },
      {
        name: "Camila",
        text: "To call a six-week warehouse standstill 'invigorating' is rather like describing the Titanic as having taken on a brisk spot of moisture.",
      },
      {
        name: "Alistair",
        text: "Careful—if we inject too much candor into the minutes, someone might suspect we actually read the balance sheet.",
      },
      {
        name: "Camila",
        text: "Heaven forbid. Still, a touch of self-deprecating irony usually disarms the room far better than a solemn lecture.",
      },
    ],
    gistQuestion:
      "How does Camila use counterfactual simile and wry understatement to critique corporate euphemism without sounding belligerent?",
    minimalPair: {
      targetWord: "dry",
      contrastWord: "try",
      ipaTarget: "/draɪ/",
      ipaContrast: "/traɪ/",
      promptSentence:
        "Her dry understatement disarmed the entire parliamentary committee without raising her voice.",
      articulatoryTip:
        "Contrast voiced /dr/ in 'dry' with voiceless aspirated /tr/ in 'try', and pair wry punchlines with a calm, level pitch contour rather than over-signaling the joke.",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "Columnist",
          text: "To describe that budgetary collapse as 'mildly ambitious' is ___ like calling a monsoon a gentle mist.",
        },
        {
          speaker: "Debater",
          text: "I would gladly agree with your projection, ___ then we would both be defending fiction.",
        },
      ],
      correctAnswers: ["rather", "but"],
      distractors: ["quite", "and"],
      explanation:
        "Wry English understatement pairs 'rather like + -ing' for deadpan counterfactual similes and 'I would agree..., but then...' for graceful intellectual subversion.",
    },
    errorSpot: {
      flawedText:
        "To suggest the server crash was small is very like to say a volcano is a little warm—just kidding, don't be mad!",
      correctFix:
        "To describe the total server outage as a 'minor hiccup' is rather like characterizing a volcanic eruption as briskly humid.",
      distractors: [
        "To suggest the crash was small is very like saying a volcano is warm, haha!",
        "Suggesting the crash was minor is rather as to call an eruption mildly warm.",
      ],
      explanation:
        "Use 'rather like + gerund' and let deadpan disproportion carry the wit cleanly—explaining or apologizing for the joke breaks C2 ironic timing.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        {
          speaker: "Literary & Debate Salon Host",
          text: "Tonight's after-dinner motion: 'This House Believes Endless Productivity Apps Have Finally Eliminated Free Time.' Drop a sharp, gracious 3-sentence opening salvo blending wry irony with a genuine insight.",
        },
      ],
      prompt:
        "Post a crisp, droll 3-sentence debate opening using deadpan understatement or a counterfactual simile that delights the room without slipping into sarcasm or hostility.",
    },
    roleplay: {
      title: "Oxford Union After-Dinner Repartee: Grace, Wit & Deadpan Timing",
      partnerRole: "Formidable Debate Society Interlocutor",
      situation:
        "You are exchanging spontaneous intellectual repartee at an international literary dinner on whether artificial intelligence can ever master genuine humor.",
      learnerGoal:
        "Land at least one wry understatement or counterfactual simile smoothly, match your partner's banter with warmth and elegance, and pivot gracefully into a substantive point.",
      openingLine:
        "I do admire your optimism about human conversation—though judging by how many committees mistake three-hour slide decks for eloquence, the machines hardly face terrifying competition.",
      scaffoldingChips: [
        "I would agree with you, but then we would both be giving PowerPoint far too much credit.",
        "To call a ninety-slide presentation 'concise' is rather like describing an encyclopedia as a pocket leaflet.",
        "In all seriousness, what separates wit from algorithms is knowing precisely what to leave unsaid.",
      ],
      goalCriteria: [
        "Deliver wry understatement or counterfactual irony with effortless timing",
        "Keep the banter intellectually gracious rather than abrasive",
        "Pivot seamlessly from humor back to a trenchant analytical observation",
      ],
      twistPrompt:
        "Deliver a playful self-deprecating quip about speakers who quote classical Latin at dinner and invite the learner to top it with effortless charm.",
    },
    mediation: {
      sourceText:
        "Crónica irónica (ES): 'El nuevo plan de movilidad promete reducir los tapones en un 40% gracias a una comisión que se reunirá cada trimestre en el edificio con menos estacionamientos de la ciudad—un triunfo indiscutible de la ironía urbana.'",
      targetAudience: "International Urban Policy Podcast Listeners (English)",
      prompt:
        "Mediate this Spanish satirical chronicle into a witty, trenchant 3-sentence English commentary that preserves both the deadpan irony and the real civic critique.",
      competencyId: "EN.C2.MED.M7_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second after-dinner toast or satirical mini-monologue gently poking fun at modern meeting culture, blending wry understatement, crisp timing, and one sincere takeaway.",
    shadowingPhrase:
      "His rejoinder was laconic in length, yet devastatingly trenchant in its quiet, deadpan precision.",
    shadowingIpa: "/hɪz rɪˈdʒɔɪndər wəz ləˈkɒnɪk ... ˈdɛdpæn prɪˈsɪʒən/",
    phoneticFocus:
      "Controlled level pitch contours, subtle micro-pauses before ironic pivots, and crisp articulation that let understatement speak without over-acting.",
    masteryCheck: {
      correctOption:
        "Deploy wry understatement, counterfactual similes, and flat-contour deadpan delivery to illuminate truth with gracious intellectual wit.",
      distractors: [
        "Rely on aggressive personal sarcasm and exaggerated vocal cues to signal every punchline.",
        "Avoid non-literal humor altogether out of fear of misunderstanding pragmatic cues.",
      ],
      explanation:
        "C2 wit balances intellectual elegance, pragmatic sensitivity to audience boundaries, and disciplined prosodic restraint.",
    },
  },
  8: {
    dialogue: [
      {
        name: "Panel Chair Dr. Laurent",
        text: "Having traversed diplomacy, epistemology, global sociolects, and strategic foresight across this track, how would you define true C2 linguistic sovereignty?",
      },
      {
        name: "Capstone Candidate",
        text: "Not only do I command high-stakes English discourse across global registers with precision, but I also bring an authentic bilingual voice that bridges communities rather than erasing my roots.",
      },
      {
        name: "Panel Chair Dr. Laurent",
        text: "That distinction matters enormously—global authority stems from intelligibility, rhetorical agility, and intellectual depth, never from imitating someone else's identity.",
      },
      {
        name: "Capstone Candidate",
        text: "Precisely. Whether mediating a multilingual treaty, critiquing a treatise, or disarming a tense room with quiet wit, every choice is now deliberate.",
      },
    ],
    gistQuestion:
      "How do Dr. Laurent and the Capstone Candidate define C2 linguistic sovereignty in contrast to accent imitation?",
    minimalPair: {
      targetWord: "sovereign",
      contrastWord: "suffering",
      ipaTarget: "/ˈsɒvrɪn/",
      ipaContrast: "/ˈsʌfərɪŋ/",
      promptSentence:
        "True sovereign mastery unites global intelligibility with an authentic bilingual voice.",
      articulatoryTip:
        "Keep 'sovereign' crisp in two syllables (/ˈsɒvrɪn/) with voiced labiodental /v/, distinct from three-syllable 'suffering' (/ˈsʌfərɪŋ/) with voiceless /f/.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Candidate",
          text: "___ traversed every communicative domain from diplomatic nuance to strategic foresight, I speak with deliberate precision.",
        },
        {
          speaker: "Candidate",
          text: "Not only ___ I navigate complex global forums effortlessly, but I also enrich them through my bilingual perspective.",
        },
      ],
      correctAnswers: ["Having", "do"],
      distractors: ["Have", "am"],
      explanation:
        "Perfect participial clauses open with 'Having + past participle' ('Having traversed...'), and fronted 'Not only' requires auxiliary inversion ('Not only do I navigate...').",
    },
    errorSpot: {
      flawedText:
        "Having complete this C2 capstone, not only I speak English fluently, also I must hide my Caribbean cadence to sound authoritative.",
      correctFix:
        "Having completed this C2 capstone, not only do I command high-stakes English discourse with precision, but I also lead globally with an authentic bilingual voice.",
      distractors: [
        "Having completing this capstone, not only I command English, but I also hide my regional accent.",
        "Completed this capstone, not only do I speak fluent English, also I must mimic another accent.",
      ],
      explanation:
        "Use 'Having + past participle' ('Having completed'), invert after 'Not only' ('not only do I command... but I also...'), and reject accent erasure in favor of authentic bilingual authority.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Lurexa Global Fellows Examination Board",
          text: "Final Dossier Request — Submit your 5-sentence C2 Capstone Executive Statement synthesizing your intellectual mission, cross-linguistic mediation leadership, and the real-world forum you intend to shape next.",
        },
      ],
      prompt:
        "Compose a definitive 5-sentence C2 Capstone Executive Statement integrating participial synthesis, correlative inversion, and clear bilingual leadership vision.",
    },
    roleplay: {
      title: "C2 Grand Capstone Defense: Multinational Scholar & Envoy Panel",
      partnerRole: "Chair of the Multinational C2 Examination Panel",
      situation:
        "You are undergoing your unscripted C2 Grand Capstone oral defense before a multinational panel probing your command of diplomacy, epistemology, foresight, and adaptive register control.",
      learnerGoal:
        "Synthesize your communicative sovereignty across domains, answer rapid cross-disciplinary challenges with poised prosody, and demonstrate effortless register calibration.",
      openingLine:
        "Welcome to your C2 Grand Capstone Defense. In two minutes or less, synthesize how sovereign bilingual communication changes the way high-stakes global challenges are negotiated—and be ready for follow-up cross-examination.",
      scaffoldingChips: [
        "Having integrated diplomatic nuance, hermeneutic rigor, and strategic foresight, I approach language as an instrument of bridge-building.",
        "Not only does bilingual mastery expand lexical precision, but it also equips leaders to mediate unspoken cultural subtext.",
        "Should global institutions conflate intelligibility with accent conformity, they forfeit the very diversity of thought complex crises demand.",
      ],
      goalCriteria: [
        "Synthesize multiple C2 communicative domains with seamless syntactic control",
        "Handle an unscripted cross-disciplinary counter-argument with calm precision",
        "Articulate a clear vision of authentic bilingual authority and global intelligibility",
      ],
      twistPrompt:
        "Shift register abruptly mid-defense: pose a dry, ironic skepticism about whether rhetoric changes anything when budgets are tight, then pivot immediately into a serious policy question on multilateral trust.",
    },
    mediation: {
      sourceText:
        "Manifiesto de liderazgo bilingüe (ES): 'Dominar el inglés al máximo nivel desde América Latina y el Caribe no significa renunciar a nuestra voz, sino proyectar nuestra ciencia, diplomacia y cultura en las mesas donde se decide el futuro global.'",
      targetAudience: "Global Leadership & Scholarship Fellowship Jury (English)",
      prompt:
        "Mediate this Spanish leadership manifesto into a commanding 4-sentence English Magnum Opus abstract that radiates intellectual sovereignty, rhetorical cadence, and bilingual pride.",
      competencyId: "EN.C2.MED.M8_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver your unscripted 90-second C2 Magnum Opus manifesto: articulate what sovereign English mastery empowers you to build, mediate, and lead across international communities.",
    shadowingPhrase:
      "Not only do I command the architecture of English with prosodic precision, but I also enrich global discourse with an authentic bilingual voice.",
    shadowingIpa: "/nɒt ˈoʊnli duː aɪ kəˈmɑːnd ... prəˈsɒdɪk prɪˈsɪʒən ... baɪˈlɪŋɡwəl vɔɪs/",
    phoneticFocus:
      "Transcendent prosodic fluidity, unshakeable global intelligibility, adaptive cadence, and authentic bilingual vocal authority—never accent erasure.",
    masteryCheck: {
      correctOption:
        "Synthesize diplomatic nuance, scholarly rigor, rhetorical elegance, and cross-linguistic mediation with unshakeable global intelligibility and authentic bilingual voice.",
      distractors: [
        "Pursue accent erasure while relying on rigid, single-register scripts across all audiences.",
        "Prioritize obscure vocabulary over pragmatic clarity, listener adaptation, and ethical leadership.",
      ],
      explanation:
        "C2 mastery represents complete communicative freedom: adaptive register control, prosodic precision, and authentic bilingual leadership across the world's highest forums.",
    },
  },
};

function buildC2LessonsForModule(moduleData: C2ModuleData): Lesson[] {
  const scenario = C2_AUTHORED_SCENARIOS[moduleData.order] ?? C2_SCENARIO_M1;
  const accent = resolveAccentPresetForCefr("C2", moduleData.order - 1);
  const speakingRate = resolveCefrSpeakingRate("C2");
  const grammarSection = moduleData.grammarSection;

  const grammarText = grammarSection
    ? `### 📖 C2 Rhetorical & Syntactic Focus: ${grammarSection.conceptTitle}\n\n` +
      `**Structural Formula:**\n\`${grammarSection.formula}\`\n\n` +
      `**Rhetorical & Pragmatic Function:**\n${grammarSection.explanation}\n\n` +
      `**Forms in Action:**\n` +
      `• *Affirmative:* ${grammarSection.forms.affirmative}\n` +
      `• *Negative:* ${grammarSection.forms.negative}\n` +
      `• *Inquest / Classical Inversion:* ${grammarSection.forms.question}\n\n` +
      `**💡 Spanish-to-English Bilingual Mastery Tip:**\n${grammarSection.l1TransferTip}\n\n` +
      `**Models in Context:**\n` +
      grammarSection.examples.map((ex) => `• "${ex}"`).join("\n")
    : `### 📖 Grammar Focus: ${moduleData.title}\n\n**Rhetorical Structure:** \`${moduleData.grammarStructures[0] ?? ""}\``;

  const modelDialogueText = scenario.dialogue.map((turn) => `${turn.name}: ${turn.text}`).join(" ");
  const exampleList = moduleData.grammarSection?.examples ?? [];
  const vocabEntries = moduleData.vocabulary.slice(0, 5).map((term, idx) => ({
    term,
    meaning: `C2 high-precision lexical anchor #${idx + 1} for ${moduleData.title}`,
    example:
      exampleList[idx % (exampleList.length || 1)] ??
      `${term} deployed in nuanced C2 discourse.`,
  }));

  // LESSON 1: Mission Hook + Grammar Focus + Multi-Speaker Listening + Cloze + Minimal-Pair + A/B Shadowing Extension
  const lesson1Id = `c2-m${moduleData.order}-lesson-1`;
  const lesson1Blocks: ContentBlock[] = [
    {
      id: `${lesson1Id}-hook`,
      type: "text",
      order: 1,
      data: {
        text: `C2 Mission: ${moduleData.mission}\n\nPrecision Lexicon: ${moduleData.vocabulary.slice(0, 6).join(", ")}\nGlobal Accent Exposure: ${accent.accentLabel} at full C2 pace (${speakingRate}×)\nPhonetics Principle: Intelligibility, prosodic precision, and adaptive register control—never accent erasure.`,
        vocabulary: vocabEntries,
      },
    },
    {
      id: `${lesson1Id}-listening`,
      type: "interactive",
      order: 2,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lesson1Id}-listening-cap`,
          kind: "model_listening",
          stage: "CONTEXTUAL_INPUT",
          title: `High-Register Multi-Speaker Discourse: ${moduleData.title}`,
          instructions:
            "Predict the pragmatic stance first, listen at natural C2 pace without reading, then unpack micro-intonational cues, inversion, and unspoken subtext.",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: true,
          modelText: modelDialogueText,
          speakers: scenario.dialogue.map((turn, idx) => ({
            name: turn.name,
            text: turn.text,
            locale: accent.locale,
            voice: idx % 2 === 0 ? accent.voice : accent.secondaryVoice,
          })),
          locale: accent.locale,
          cefr: "C2",
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before listening, anticipate how understatement, inversion, or prosodic pausing shifts strategic meaning in "${moduleData.title}".`,
          gistQuestion: scenario.gistQuestion,
          playbackGoal: "meaning",
          transcriptVisibility: "hidden",
        },
      },
    },
    {
      id: `${lesson1Id}-grammar`,
      type: "text",
      order: 3,
      data: {
        category: "grammar",
        text: grammarText,
      },
    },
    {
      id: `${lesson1Id}-cloze`,
      type: "interactive",
      order: 4,
      data: {
        activity: {
          schemaVersion: "1",
          type: "cloze_dialogue",
          stage: "GUIDED_PRACTICE",
          title: "C2 Rhetorical & Subtextual Cloze",
          instructions:
            "Select the exact C2 structural anchors in order to complete the high-register exchange with syntactic precision.",
          prompt: "Fill both blanks in order:",
          dialogueLines: scenario.cloze.lines,
          options: shuffleOptionsDeterministically(
            [...scenario.cloze.correctAnswers, ...scenario.cloze.distractors],
            `${lesson1Id}-cloze`,
          ),
          correctAnswers: scenario.cloze.correctAnswers,
          explanation: scenario.cloze.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lesson1Id}-minimal-pair`,
      type: "interactive",
      order: 5,
      data: {
        activity: {
          schemaVersion: "1",
          type: "minimal_pair_discrimination",
          stage: "PHONETICS_FOCUS",
          title: `Prosodic & Lexical Precision: "${scenario.minimalPair.targetWord}" vs. "${scenario.minimalPair.contrastWord}"`,
          instructions:
            "Sharpen high-stakes auditory discrimination for intelligibility and stress precision at full C2 speaking speed.",
          prompt: `Listen carefully: which word appears in "${scenario.minimalPair.promptSentence}"?`,
          audioPromptText: scenario.minimalPair.promptSentence,
          audioLocale: accent.locale,
          minimalPairContrast: {
            targetWord: scenario.minimalPair.targetWord,
            contrastWord: scenario.minimalPair.contrastWord,
            ipaTarget: scenario.minimalPair.ipaTarget,
            ipaContrast: scenario.minimalPair.ipaContrast,
            l1ProfileId: scenario.minimalPair.l1ProfileId,
            articulatoryTip: scenario.minimalPair.articulatoryTip,
          },
          options: shuffleOptionsDeterministically(
            [scenario.minimalPair.targetWord, scenario.minimalPair.contrastWord],
            `${lesson1Id}-mp`,
          ),
          correctAnswers: [scenario.minimalPair.targetWord],
          explanation: scenario.minimalPair.articulatoryTip,
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.C2.PHON.PROSODIC_PRECISION"],
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lesson1Id}-shadowing`,
      type: "interactive",
      order: 6,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lesson1Id}-shadowing-cap`,
          kind: "recorded_speaking",
          stage: "PHONETICS_FOCUS",
          title: "A/B Prosodic Precision Shadowing Extension",
          instructions:
            "Optional Extension: shadow the model line to refine rhythmic pausing, pitch attenuation, and global intelligibility while keeping your authentic bilingual voice.",
          prompt: scenario.shadowingPhrase,
          targetText: scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "C2",
          shadowingMode: true,
          ipaHint: scenario.shadowingIpa,
          l1TransferFocus: scenario.phoneticFocus,
          minimumSeconds: 5,
          maximumSeconds: 45,
          evidencePurpose: "rehearsal",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: false,
        },
      },
    },
  ];

  // LESSON 2: Calibrate Register & Subtext + CEFR ONLINE Thread + Bidirectional Voice AI Roleplay Extension
  const lesson2Id = `c2-m${moduleData.order}-lesson-2`;
  const lesson2Blocks: ContentBlock[] = [
    {
      id: `${lesson2Id}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `C2 Register Calibration & Spontaneous Interaction Lab: ${moduleData.title}\n\nC2 communicators calibrate subtext, refine diplomatic and editorial prose in real time, and respond to high-stakes unscripted twists with prosodic poise.`,
      },
    },
    {
      id: `${lesson2Id}-error-spotting`,
      type: "interactive",
      order: 2,
      data: {
        activity: {
          schemaVersion: "1",
          type: "error_spotting",
          stage: "LANGUAGE_NOTICING",
          title: "Calibrate Register & Subtext",
          instructions:
            "Identify the revision that corrects syntactic precision while calibrating C2 pragmatic tone and subtextual control.",
          prompt: "Select the most calibrated, authoritative C2 revision:",
          flawedText: scenario.errorSpot.flawedText,
          options: shuffleOptionsDeterministically(
            [scenario.errorSpot.correctFix, ...scenario.errorSpot.distractors],
            `${lesson2Id}-error`,
          ),
          correctAnswers: [scenario.errorSpot.correctFix],
          explanation: scenario.errorSpot.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
    {
      id: `${lesson2Id}-online-interaction`,
      type: "interactive",
      order: 3,
      data: {
        activity: {
          schemaVersion: "1",
          type: "online_interaction",
          stage: "CONVERSATION",
          title: "CEFR Online Interaction: Communiqué, Rebuttal & Plenary Thread",
          instructions:
            "Respond with surgical register control, clear strategic framing, and zero pragmatic drift.",
          prompt: scenario.onlineThread.prompt,
          channel: scenario.onlineThread.channel,
          dialogueLines: scenario.onlineThread.lines,
          explanation:
            "Saved to Core evidence under CEFR Companion Volume Online Interaction (ONLINE) at C2 proficiency.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), `EN.C2.ONLINE.M${moduleData.order}_THREAD`],
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
    {
      id: `${lesson2Id}-roleplay`,
      type: "interactive",
      order: 4,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lesson2Id}-roleplay-cap`,
          kind: "ai_roleplay",
          stage: "CONVERSATION",
          title: scenario.roleplay.title,
          instructions:
            "Optional Extension: engage in a bidirectional voice-first C2 exchange. Expect an unscripted high-stakes twist testing adaptive register control and prosodic composure.",
          cefr: "C2",
          language: "English",
          voiceLocale: accent.locale,
          autoPlayPartnerAudio: true,
          scenario: {
            role: scenario.roleplay.partnerRole,
            situation: scenario.roleplay.situation,
            learnerGoal: scenario.roleplay.learnerGoal,
            openingLine: scenario.roleplay.openingLine,
            minimumTurns: 4,
            maximumTurns: 8,
            scaffoldingChips: scenario.roleplay.scaffoldingChips,
            goalCriteria: scenario.roleplay.goalCriteria,
            twistPrompt: scenario.roleplay.twistPrompt,
          },
          correctionPolicy: "direct_precision",
          competencyIds: [...moduleData.competencyIds, `EN.C2.INTERACT.M${moduleData.order}_ROLEPLAY`],
          estimatedMinutes: 6,
          required: true,
        },
      },
    },
  ];

  // LESSON 3: CEFR Mediation (MED/PLURI) + 90s C2 Spontaneous Rhetoric Sprint + Can-Do Mastery Check + Create & Apply Magnum Opus Extension
  const lesson3Id = `c2-m${moduleData.order}-lesson-3`;
  const lesson3Blocks: ContentBlock[] = [
    {
      id: `${lesson3Id}-mediation`,
      type: "interactive",
      order: 1,
      data: {
        activity: {
          schemaVersion: "1",
          type: "mediation_relay",
          stage: "CREATE_APPLY",
          title: "CEFR Cross-Linguistic Mediation & Pluricultural Synthesis (MED)",
          instructions:
            "Mediate the Spanish source text into high-register English for your target audience, preserving strategic nuance, tone, and subtext rather than translating literally.",
          prompt: scenario.mediation.prompt,
          sourceLanguageText: scenario.mediation.sourceText,
          targetAudience: scenario.mediation.targetAudience,
          explanation:
            "Saved to Core evidence for CEFR Companion Volume Mediation (MED) and Pluricultural Competence (PLURI) at C2 level.",
          competencyIds: [scenario.mediation.competencyId, `EN.C2.PLURI.M${moduleData.order}_SYNTHESIS`],
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
    {
      id: `${lesson3Id}-fluency-sprint`,
      type: "interactive",
      order: 2,
      data: {
        activity: {
          schemaVersion: "1",
          type: "timed_fluency",
          stage: "GUIDED_PRACTICE",
          title: "90-Second C2 Spontaneous Rhetoric Sprint",
          instructions:
            "Sustain eloquent, structurally cohesive spontaneous rhetoric for 90 seconds (minimum 65 words) with deliberate prosodic pacing and register precision.",
          prompt: scenario.fluencyPrompt,
          timeLimitSeconds: 90,
          minimumWordCount: 65,
          explanation:
            "C2 spontaneous rhetoric sprint logged to Core evidence. Sustained unscripted synthesis verifies genuine automatic mastery.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.C2.FLUENCY.TIMED_SPRINT"],
          estimatedMinutes: 3,
          required: true,
        },
      },
    },
    {
      id: `${lesson3Id}-quiz`,
      type: "interactive",
      order: 3,
      data: {
        activity: {
          schemaVersion: "1",
          type: "single_choice",
          stage: "QUIZ",
          title: `C2 Can-Do Mastery Check: ${moduleData.title}`,
          instructions:
            "Select the performance that exemplifies C2 adaptive register control, prosodic precision, and authentic bilingual authority.",
          prompt: `Which communicative performance best demonstrates C2 mastery in "${moduleData.title}"?`,
          options: shuffleOptionsDeterministically(
            [scenario.masteryCheck.correctOption, ...scenario.masteryCheck.distractors],
            `${lesson3Id}-quiz`,
          ),
          correctAnswers: [scenario.masteryCheck.correctOption],
          explanation: scenario.masteryCheck.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 2,
          required: true,
        },
      },
    },
    {
      id: `${lesson3Id}-create-apply-speaking`,
      type: "interactive",
      order: 4,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lesson3Id}-speaking-cap`,
          kind: "recorded_speaking",
          stage: "CREATE_APPLY",
          title: `Create & Apply Magnum Opus: ${moduleData.createApplyTask.title}`,
          instructions:
            "Required spoken evidence: record an unedited C2 spoken showcase for your verified Magnum Opus portfolio, prioritizing intelligibility, prosodic control, and authentic bilingual voice. If offline or without a mic, queue it for retry—mastery stays pending until audio is evaluated.",
          prompt: moduleData.createApplyTask.prompt,
          targetText: moduleData.spokenPrompts[0] ?? scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "C2",
          l1TransferFocus: scenario.phoneticFocus,
          minimumSeconds: 15,
          maximumSeconds: 240,
          evidencePurpose: "performance",
          competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
          estimatedMinutes: 5,
          required: true,
        },
      },
    },
  ];

  return [
    {
      id: lesson1Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Multi-Speaker Subtext & Prosodic Precision`,
      summary: moduleData.mission,
      contentBlocks: lesson1Blocks,
      order: 1,
      estimatedMinutes: 12,
      cefrLevel: "C2",
      curriculumVersion: C2_CURRICULUM_VERSION,
      competencyIds: moduleData.competencyIds,
      canDoStatement: `I can decode full-speed ${accent.accentLabel} discourse, deploy C2 syntax accurately, and apply prosodic precision for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 9,
      extensionBlockIds: [`${lesson1Id}-shadowing`],
    },
    {
      id: lesson2Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Register Calibration, Communiqués & Voice Roleplay`,
      summary:
        "Calibrate high-stakes register and subtext, author diplomatic/editorial online threads, and command unscripted bidirectional voice roleplays.",
      contentBlocks: lesson2Blocks,
      order: 2,
      estimatedMinutes: 14,
      cefrLevel: "C2",
      curriculumVersion: C2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, `EN.C2.ONLINE.M${moduleData.order}_THREAD`],
      canDoStatement: `I can calibrate register and subtext online and sustain poised spontaneous interaction under unscripted pressure for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 14,
      extensionBlockIds: [],
    },
    {
      id: lesson3Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Cross-Linguistic Mediation, Rhetoric Sprint & Magnum Opus`,
      summary:
        "Mediate nuanced Spanish↔English source texts, sustain a 90-second spontaneous rhetoric sprint, and log verified C2 Magnum Opus spoken evidence.",
      contentBlocks: lesson3Blocks,
      order: 3,
      estimatedMinutes: 14,
      cefrLevel: "C2",
      curriculumVersion: C2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
      canDoStatement: `I can mediate complex diplomatic or scholarly meaning across Spanish and English and sustain spontaneous C2 rhetoric on ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 14,
      extensionBlockIds: [],
    },
  ];
}

export function buildC2ProductionCurriculum(
  now: string = new Date().toISOString(),
): C2ProductionCurriculumBundle {
  const modules: Module[] = [];
  const lessons: Lesson[] = [];

  for (const modData of C2_MODULES_1_TO_8) {
    const modLessons = buildC2LessonsForModule(modData);
    lessons.push(...modLessons);
    modules.push({
      id: modData.id,
      courseId: C2_PRODUCTION_COURSE_ID,
      title: `Module ${modData.order}: ${modData.title}`,
      description: modData.mission,
      order: modData.order,
      lessonIds: modLessons.map((l) => l.id),
    });
  }

  const course: Course = {
    id: C2_PRODUCTION_COURSE_ID,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: "English C2 Mastery & Sovereign Oratory",
    description:
      "Full authored CEFR C2 curriculum with 24 hybrid micro-lessons across 8 modules: global English accent rotation, subtextual diplomacy, crisis arbitration, hermeneutic critique, adaptive register control without accent erasure, classical oratory, meta-governance, wry wit, CEFR mediation (MED), online interaction (ONLINE), 90s rhetoric sprints, and bidirectional voice roleplays.",
    subject: "english",
    level: "C2",
    curriculumVersion: C2_CURRICULUM_VERSION,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { course, modules, lessons };
}

export async function ensureC2ProductionCurriculumInFirestore(): Promise<C2ProductionCurriculumBundle> {
  const bundle = buildC2ProductionCurriculum();
  const database = getServerFirestore();

  const batch = database.batch();
  batch.set(database.collection("courses").doc(bundle.course.id), bundle.course, { merge: true });

  for (const mod of bundle.modules) {
    batch.set(database.collection("modules").doc(mod.id), mod, { merge: true });
  }

  for (const lesson of bundle.lessons) {
    batch.set(database.collection("lessons").doc(lesson.id), lesson, { merge: true });
  }

  await batch.commit();
  return bundle;
}
