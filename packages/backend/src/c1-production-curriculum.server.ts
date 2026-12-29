import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { C1_MODULES_1_TO_8, type C1ModuleData } from "./curriculum/c1/modules";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";
export const C1_PRODUCTION_COURSE_ID = "english-c1-advanced-fluency";
export const C1_CURRICULUM_VERSION = "en-c1-v2.0";

export interface C1ProductionCurriculumBundle {
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

interface C1AuthoredModuleScenarios {
  dialogue: Array<{ name: string; text: string }>;
  gistQuestion: string;
  minimalPair: {
    targetWord: string;
    contrastWord: string;
    ipaTarget: string;
    ipaContrast: string;
    promptSentence: string;
    articulatoryTip: string;
    l1ProfileId: string;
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
}

const C1_AUTHORED_SCENARIOS: Record<number, C1AuthoredModuleScenarios> = {
  1: {
    dialogue: [
      {
        name: "Dr. Holloway",
        text: "Scarcely had the longitudinal study been published when two rival laboratories questioned its epistemological foundations.",
      },
      {
        name: "Prof. Ramírez",
        text: "Indeed—the proliferation of purely quantitative telemetry necessitates a rigorous methodological re-evaluation alongside qualitative ethnography.",
      },
      {
        name: "Dr. Holloway",
        text: "Were we to disregard those contextual nuances, our overarching theoretical synthesis would collapse under peer scrutiny.",
      },
      {
        name: "Prof. Ramírez",
        text: "Precisely. Robust substantiation depends on juxtaposing statistical trends with lived institutional reality.",
      },
    ],
    gistQuestion:
      "Why do both scholars argue that the longitudinal study requires qualitative triangulation alongside quantitative telemetry?",
    minimalPair: {
      targetWord: "empirical",
      contrastWord: "imperial",
      ipaTarget: "/ɪmˈpɪrɪkəl/",
      ipaContrast: "/ɪmˈpɪəriəl/",
      promptSentence:
        "Our thesis relies on empirical substantiation rather than anecdotal intuition.",
      articulatoryTip:
        "Keep primary stress on the second syllable of 'empirical' with a crisp short /ɪ/ + /k/ release (/ɪmˈpɪrɪkəl/) so scholarly listeners immediately distinguish it from 'imperial' (/ɪmˈpɪəriəl/).",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        {
          speaker: "Chair",
          text: "The rapid ___ of generative assessment tools necessitates fresh epistemological guardrails.",
        },
        {
          speaker: "Doctoral Fellow",
          text: "___ we to ignore sample heterogeneity, the predictive claims would lack empirical rigor.",
        },
      ],
      correctAnswers: ["proliferation", "Were"],
      distractors: ["proliferating", "Should"],
      explanation:
        "Complex nominalization ('proliferation') packages an abstract process into a scholarly subject, while 'Were we to + base verb' forms a formal hypothetical inverted conditional.",
    },
    errorSpot: {
      flawedText:
        "It is very necessary that we make a re-evaluation of the methodology because the datas does not substantiate nothing.",
      correctFix:
        "The methodological limitations necessitate a comprehensive re-evaluation, as the empirical data fail to substantiate the hypothesis.",
      distractors: [
        "It is necessary making a re-evaluation of methodology since the datas cannot substantiate nothing.",
        "The methodology needs re-evaluated because empirical data does not substantiating the thesis.",
      ],
      explanation:
        "Replace verbose copular chains ('It is very necessary that we make...') and double negatives with tight nominalization ('necessitate a comprehensive re-evaluation') and academic plural/collective agreement ('data fail to substantiate').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Journal Associate Editor (Dr. Singh)",
          text: "Reviewer 2 commends your conceptual framework but contends that your reliance on cross-sectional survey data weakens your causal epistemology. Please submit a concise rebuttal outlining how your revised manuscript addresses this methodological critique.",
        },
      ],
      prompt:
        "Draft a scholarly 4–5 sentence peer-review rebuttal acknowledging the reviewer's critique, defending your epistemic boundaries with precise nominalization, and specifying one methodological revision.",
    },
    roleplay: {
      title: "Doctoral Colloquium: Defending an Epistemological Framework",
      partnerRole: "External Dissertation Examiner",
      situation:
        "You are defending the methodology chapter of a cross-national educational research thesis before an exacting external examiner.",
      learnerGoal:
        "Synthesize two competing theoretical paradigms, hedge causal claims with epistemic precision, and defend your mixed-methods design under cross-examination.",
      openingLine:
        "Thank you for your presentation. Your quantitative metrics are compelling, yet your theoretical synthesis appears to conflate correlation with institutional causality—how do you substantiate that leap?",
      scaffoldingChips: [
        "To clarify our epistemic stance, we frame the correlation as a heuristic rather than strict causality…",
        "Were we to rely exclusively on quantitative telemetry, we would obscure vital contextual mechanisms…",
        "The juxtaposition of archival records with ethnographic interviews substantiates our core claim…",
      ],
      goalCriteria: [
        "Use complex nominalization and epistemic hedging accurately",
        "Address methodological counter-evidence without defensiveness",
        "Synthesize theoretical rigor with practical empirical limits",
      ],
      twistPrompt:
        "Introduce a newly published counter-study from Europe whose findings contradict one sub-hypothesis, and press the learner to reconcile the divergence spontaneously.",
    },
    mediation: {
      sourceText:
        "Dictamen del comité académico (ES): 'El estudio aporta una taxonomía novedosa sobre aprendizaje híbrido en el Caribe; sin embargo, la muestra urbana sobrerrepresentada impide generalizar los resultados a zonas rurales sin una fase etnográfica complementaria.'",
      targetAudience: "International editorial board (English)",
      prompt:
        "Mediate this Spanish peer-review verdict into a nuanced 3-sentence English editorial brief highlighting both the study's theoretical contribution and its epistemic boundary conditions.",
      competencyId: "EN.C1.MED.M1_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an uninterrupted 90-second scholarly synthesis comparing quantitative big-data analytics with qualitative ethnographic inquiry in evaluating educational reform.",
    shadowingPhrase:
      "Were we to disregard the qualitative nuances of institutional culture, the overarching conclusions would remain epistemologically flawed.",
    shadowingIpa:
      "/wɜːr wi tu ˌdɪsrɪˈɡɑːrd ðə ˈkwɒlɪtətɪv ˈnjuːɑːnsɪz ... ɪˌpɪstəməˈlɒdʒɪkli flɔːd/",
  },
  2: {
    dialogue: [
      {
        name: "Ambassador Vance",
        text: "Should either signatory contest the maritime transit provisions, Article 19 mandates binding international arbitration within sixty days.",
      },
      {
        name: "Counselor Mendoza",
        text: "Agreed, Ambassador. Yet had the drafting committee defined force majeure more narrowly in the annex, we would not face this jurisdictional impasse today.",
      },
      {
        name: "Ambassador Vance",
        text: "Were both delegations to adopt an interpretive protocol rather than reopening ratification, we could safeguard sovereignty while preserving sanctity of contract.",
      },
      {
        name: "Counselor Mendoza",
        text: "That offers an equitable path forward—provided indemnification thresholds remain explicitly codified.",
      },
    ],
    gistQuestion:
      "What diplomatic mechanism does Ambassador Vance propose to resolve the jurisdictional impasse without restarting treaty ratification?",
    minimalPair: {
      targetWord: "precedent",
      contrastWord: "president",
      ipaTarget: "/ˈprɛsɪdənt/",
      ipaContrast: "/ˈprɛzɪdənt/",
      promptSentence:
        "This arbitral ruling establishes a binding legal precedent across bilateral accords.",
      articulatoryTip:
        "Keep the medial consonant voiceless /s/ in 'precedent' (/ˈprɛsɪdənt/) vs. voiced /z/ in 'president' (/ˈprɛzɪdənt/) to maintain crisp legal intelligibility in multilateral hearings.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Arbitrator",
          text: "___ the counterparty default on its fiduciary obligations, Clause 14 triggers immediate equitable redress.",
        },
        {
          speaker: "Lead Counsel",
          text: "___ the signatories codified sovereign immunity exclusions earlier, this dispute would have been averted.",
        },
      ],
      correctAnswers: ["Should", "Had"],
      distractors: ["Would", "Were"],
      explanation:
        "'Should + subject + base verb' expresses formal prospective contractual conditions, whereas 'Had + subject + past participle' frames counterfactual past treaty omissions.",
    },
    errorSpot: {
      flawedText:
        "If the delegation would contest the ratification clause, jurisdiction should to remain in the tribunal without no recourse.",
      correctFix:
        "Should the delegation contest the ratification clause, jurisdiction shall irrevocably rest with the international tribunal without further recourse.",
      distractors: [
        "Would the delegation contest ratification, jurisdiction shall to rest with the tribunal without no recourse.",
        "Should the delegation contests the ratification clause, jurisdiction rests irrevocably with tribunal.",
      ],
      explanation:
        "Eliminate 'if ... would' and 'should to' + double negative; deploy formal inverted conditional 'Should + base verb' paired with binding statutory auxiliary 'shall'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Trade Envoy (Geneva Delegation)",
          text: "Our legal advisors flagged Paragraph 7(b) on cross-border data indemnification as overly broad. Before tomorrow's plenary, please circulate proposed redline language that protects our regulatory sovereignty without derailing bilateral consensus.",
        },
      ],
      prompt:
        "Write a formal 4–5 sentence diplomatic treaty memo using at least one inverted conditional and calibrated diplomatic caveats to propose a mutually acceptable amendment.",
    },
    roleplay: {
      title: "Multilateral Treaty Arbitration & Jurisdictional Compromise",
      partnerRole: "Senior Trade Negotiator (Opposing Delegation)",
      situation:
        "You are lead counsel negotiating a bilateral trade and intellectual property treaty where an indemnity clause threatens to stall ratification.",
      learnerGoal:
        "Use inverted conditionals and strategic diplomatic ambiguity to protect your delegation's core sovereignty while securing a binding arbitration compromise.",
      openingLine:
        "Counselor, our ministry cannot ratify an agreement that exposes public infrastructure agencies to unlimited private indemnification claims—unless you concede on Article 12, talks pause tonight.",
      scaffoldingChips: [
        "Should we cap statutory liability through a bilateral annex, both delegations preserve sovereign oversight…",
        "Had our technical teams aligned on force majeure definitions earlier, we might have avoided this impasse…",
        "It is incumbent upon both parties to frame an interpretive caveat that honors sanctity of contract…",
      ],
      goalCriteria: [
        "Deploy at least two formal inverted conditionals accurately",
        "Use precise legal-diplomatic lexicon without escalating hostility",
        "Propose a structured compromise preserving mutual sovereignty",
      ],
      twistPrompt:
        "Announce that domestic media just leaked an early draft of the treaty, creating urgent political pressure to insert a public-interest sunset clause.",
    },
    mediation: {
      sourceText:
        "Minuta diplomática (ES): 'La delegación rechaza la jurisdicción extraterritorial automática, pero acepta un panel arbitral mixto con sede neutral siempre que se excluyan medidas de salud pública y emergencia climática.'",
      targetAudience: "Chief treaty negotiator in London (English)",
      prompt:
        "Relay this diplomatic position paper in crisp, formal English so your chief negotiator understands both the non-negotiable red line and the viable compromise.",
      competencyId: "EN.C1.MED.M2_SYNTHESIS",
    },
    fluencyPrompt:
      "Present a 90-second opening statement before an international arbitration panel explaining why binding multilateral guardrails strengthen rather than diminish national sovereignty.",
    shadowingPhrase:
      "Had the signatories anticipated such extraordinary force majeure disruptions, the indemnification clauses would have been codified with greater precision.",
    shadowingIpa:
      "/hæd ðə ˈsɪɡnətəriz ænˈtɪsɪpeɪtɪd ... ɪnˌdɛmnɪfɪˈkeɪʃən ˈklɔːzɪz/",
  },
  3: {
    dialogue: [
      {
        name: "Dr. Alverez",
        text: "Whether one adheres to strict Kantian deontology or utilitarian consequentialism determines how we assign moral culpability to autonomous clinical AI.",
      },
      {
        name: "Prof. Grant",
        text: "Be that as it may, delegating life-or-death triage to opaque algorithms cannot absolve institutional designers of ethical accountability.",
      },
      {
        name: "Dr. Alverez",
        text: "Far be it from me to dismiss algorithmic efficiency, yet efficiency divorced from human dignity risks reducing patients to statistical abstractions.",
      },
      {
        name: "Prof. Grant",
        text: "Suffice it to say, it is imperative that bioethicists co-author governance protocols before deployment rather than after harm occurs.",
      },
    ],
    gistQuestion:
      "Where do Dr. Alverez and Prof. Grant converge despite approaching autonomous clinical AI from competing ethical traditions?",
    minimalPair: {
      targetWord: "conscience",
      contrastWord: "conscious",
      ipaTarget: "/ˈkɒnʃəns/",
      ipaContrast: "/ˈkɒnʃəs/",
      promptSentence:
        "Moral culpability presupposes both individual conscience and institutional transparency.",
      articulatoryTip:
        "Articulate the final /-ns/ nasal-sibilant cluster in 'conscience' (/ˈkɒnʃəns/, moral sense) clearly to distinguish it from 'conscious' (/ˈkɒnʃəs/, aware).",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "Bioethicist",
          text: "Be that as it ___, aggregate utility cannot justify violating informed consent.",
        },
        {
          speaker: "Panel Chair",
          text: "It is imperative that the oversight board ___ transparent audit trails before authorizing clinical trials.",
        },
      ],
      correctAnswers: ["may", "mandate"],
      distractors: ["might", "mandates"],
      explanation:
        "'Be that as it may' is a fixed formulaic subjunctive concession, and mandative 'It is imperative that + subject + bare infinitive' requires base verb 'mandate' (not 'mandates').",
    },
    errorSpot: {
      flawedText:
        "Being that as it might, it is essential that society confronts the existential dilemmas of bioethics without cognitive bias.",
      correctFix:
        "Be that as it may, it is essential that society confront the existential dilemmas of bioethics with rigorous moral scrutiny.",
      distractors: [
        "Be that as it might, it is essential that society confronts existential bioethics dilemmas.",
        "Being that as it may, it is essential for society confronting the moral dilemmas.",
      ],
      explanation:
        "Use the exact fixed subjunctive idiom 'Be that as it may' and the mandative subjunctive base form ('that society confront', not 'confronts').",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        {
          speaker: "Symposium Moderator (Dr. Okafor)",
          text: "Colleagues, our bioethics working group is split: half argue predictive genetic screening maximizes utilitarian welfare, while half warn it violates deontological autonomy. Post your dialectical synthesis before the white paper closes.",
        },
      ],
      prompt:
        "Contribute a poised 4–5 sentence philosophical synthesis contrasting utilitarian and deontological imperatives using a formulaic subjunctive concession.",
    },
    roleplay: {
      title: "Bioethics Symposium: Autonomous AI & Moral Culpability",
      partnerRole: "Chief AI Architect (Utilitarian Pragmatist)",
      situation:
        "You are debating a Silicon Valley systems architect on a university bioethics panel regarding autonomous triage algorithms in under-resourced hospitals.",
      learnerGoal:
        "Articulate deontological vs. consequentialist trade-offs, deploy formulaic subjunctive concessions, and propose an ethically grounded governance framework.",
      openingLine:
        "If an autonomous triage model saves twelve percent more lives annually than fatigued human clinicians, isn't refusing deployment the truly unethical choice?",
      scaffoldingChips: [
        "Be that as it may, aggregate survival rates do not resolve the question of moral culpability…",
        "Far be it from me to reject technological utility, yet human agency requires contestable decisions…",
        "It is imperative that algorithmic governance embed verifiable human-in-the-loop accountability…",
      ],
      goalCriteria: [
        "Contrast utilitarian and deontological reasoning accurately",
        "Use formulaic or mandative subjunctive structures naturally",
        "Defend an ethical guardrail under pragmatic pressure",
      ],
      twistPrompt:
        "Ask how you would justify slower manual triage to a rural clinic director facing a severe physician shortage right now.",
    },
    mediation: {
      sourceText:
        "Ponencia filosófica (ES): 'El dilema bioético de la edición genética no radica únicamente en su eficacia clínica, sino en el riesgo de convertir desigualdades socioeconómicas en brechas biológicas hereditarias.'",
      targetAudience: "Global medical ethics committee (English)",
      prompt:
        "Synthesize this Spanish philosophical critique into an incisive 3-sentence English briefing capturing both clinical efficacy and socio-ethical risk.",
      competencyId: "EN.C1.MED.M3_SYNTHESIS",
    },
    fluencyPrompt:
      "Speak or write continuously for 90 seconds analyzing a contemporary ethical dilemma (AI autonomy, genomic editing, or algorithmic justice) through two competing moral philosophies.",
    shadowingPhrase:
      "Be that as it may, technological utility must never supersede our categorical imperative to safeguard human dignity.",
    shadowingIpa:
      "/biː ðæt æz ɪt meɪ ... ˌkætəˈɡɒrɪkəl ɪmˈpɛrətɪv tu ˈseɪfɡɑːrd ˈhjuːmən ˈdɪɡnɪti/",
  },
  4: {
    dialogue: [
      {
        name: "Claire",
        text: "Did you catch the minister calling the three-billion-dollar shortfall 'a modest fiscal recalibration'?",
      },
      {
        name: "Tomás",
        text: "Ha! To describe an operational meltdown as a 'recalibration' is to indulge in Olympic-level British understatement.",
      },
      {
        name: "Claire",
        text: "Exactly—yet when she addressed the union hall an hour later, she shifted effortlessly into candid vernacular warmth.",
      },
      {
        name: "Tomás",
        text: "That's the fine line of sociolinguistic mastery: modulating register to build rapport without slipping into condescending affectation.",
      },
    ],
    gistQuestion:
      "What contrast do Claire and Tomás highlight between the minister's press euphemism and her union-hall register?",
    minimalPair: {
      targetWord: "allusion",
      contrastWord: "illusion",
      ipaTarget: "/əˈluːʒən/",
      ipaContrast: "/ɪˈluːʒən/",
      promptSentence:
        "Her subtle literary allusion signaled ironic distance to insiders in the room.",
      articulatoryTip:
        "Keep the initial unstressed schwa /ə/ in 'allusion' (indirect reference) distinct from higher front /ɪ/ in 'illusion' (deceptive perception) while maintaining smooth voiced /ʒ/.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Media Critic",
          text: "To dismiss Caribbean ___ as informal slang is to overlook its rich syntactic subtlety.",
        },
        {
          speaker: "Sociolinguist",
          text: "Agreed—and to confuse polished ___ with genuine transparency is a classic political blind spot.",
        },
      ],
      correctAnswers: ["vernacular", "euphemism"],
      distractors: ["hyperbole", "affectation"],
      explanation:
        "'Vernacular' denotes authentic everyday community speech, while 'euphemism' refers to softened institutional wording that obscures uncomfortable realities.",
    },
    errorSpot: {
      flawedText:
        "Saying that the restructuring is an exciting opportunity is implying a dangerous understatement without touching base with reality.",
      correctFix:
        "To frame a sweeping layoff as an 'exciting realignment' is to indulge in cynical euphemism that erodes institutional trust.",
      distractors: [
        "To frame sweeping layoffs as exciting realignment is indulging cynical affectation of reality.",
        "Saying the layoff as an exciting realignment is to implying euphemism.",
      ],
      explanation:
        "Symmetrical infinitive predicate complements ('To frame X is to indulge in Y') deliver crisp C1 rhetorical balance and purge mixed colloquial idioms ('touching base with reality').",
    },
    onlineThread: {
      channel: "video_call_chat",
      lines: [
        {
          speaker: "Communications Director (Nadia)",
          text: "Our draft press release calls the supply-chain outage 'an anticipated optimization window.' Investors will smell the spin, and frontline teams will feel patronized. Help us rewrite the core framing in two registers: one candid boardroom statement and one empathetic staff note.",
        },
      ],
      prompt:
        "Respond with two sharply calibrated micro-drafts—one authoritative boardroom statement and one warm, non-patronizing staff update—demonstrating seamless register modulation.",
    },
    roleplay: {
      title: "Executive Communications Crisis: Decoding Subtext & Shifting Register",
      partnerRole: "British Political Correspondent (Dry & Ironic)",
      situation:
        "You are a communications strategist being interviewed on a live global affairs program after an institution released an overly euphemistic crisis memo.",
      learnerGoal:
        "Decode ironic subtext calmly, pivot gracefully from institutional jargon to transparent leadership parlance, and deploy symmetrical infinitive framing.",
      openingLine:
        "So your board calls a forty-percent service disruption 'a dynamic resilience exercise'—should the public applaud the creativity, or brace for another outage?",
      scaffoldingChips: [
        "To characterize the disruption as routine would be to minimize legitimate public frustration…",
        "Far be it from me to hide behind bureaucratic euphemisms—let me speak plainly about our remediation timeline…",
        "Depending on the audience, technical parlance can inadvertently obscure real accountability…",
      ],
      goalCriteria: [
        "Recognize and defuse ironic understatement with poise",
        "Modulate smoothly between candid accessibility and institutional authority",
        "Use high-register rhetorical parallelism accurately",
      ],
      twistPrompt:
        "Quote a leaked informal Slack message from an engineer and ask whether the public should trust the polished press release or the candid internal vernacular.",
    },
    mediation: {
      sourceText:
        "Columna de opinión (ES): 'Cuando un comunicado oficial habla de \"reestructuración orgánica\", los empleados leen despidos inminentes; la verdadera credibilidad exige nombrar los riesgos con respeto y claridad.'",
      targetAudience: "Global HR leadership team (English)",
      prompt:
        "Mediate this Spanish editorial commentary into a sharp 3-sentence English memo explaining why corporate euphemisms backfire across cultures.",
      competencyId: "EN.C1.MED.M4_SYNTHESIS",
    },
    fluencyPrompt:
      "Spend 90 seconds delivering the same difficult organizational announcement twice—first in elevated formal governance prose, then in warm, authentic town-hall parlance—and explain your lexical choices.",
    shadowingPhrase:
      "To confuse intelligibility with accent erasure is to misunderstand the living sociolinguistic wealth of global English.",
    shadowingIpa:
      "/tu kənˈfjuːz ɪnˌtɛlɪdʒəˈbɪlɪti wɪð ˈæksɛnt ɪˈreɪʒər/",
  },
  5: {
    dialogue: [
      {
        name: "Senator Patel",
        text: "Having audited municipal grid expenditures across six provinces, the commission concluded that fiscal austerity alone will deepen the infrastructure deficit.",
      },
      {
        name: "Economist Morales",
        text: "Concurring with that diagnosis, I would emphasize that implemented judiciously, targeted green bonds can crowd in private capital without destabilizing sovereign debt.",
      },
      {
        name: "Senator Patel",
        text: "Yet recognizing the systemic inertia embedded in permitting ministries, how do we prevent statutory bottlenecks from stalling deployment?",
      },
      {
        name: "Economist Morales",
        text: "Not only must the legislature streamline regulatory clearance, but it must also tie disbursements to transparent quarterly milestones.",
      },
    ],
    gistQuestion:
      "How does Economist Morales propose financing infrastructure modernization while avoiding both sovereign-debt shocks and regulatory bottlenecks?",
    minimalPair: {
      targetWord: "fiscal",
      contrastWord: "physical",
      ipaTarget: "/ˈfɪskəl/",
      ipaContrast: "/ˈfɪzɪkəl/",
      promptSentence:
        "Sustainable reform demands both fiscal discipline and modern physical infrastructure.",
      articulatoryTip:
        "Keep 'fiscal' compact in two syllables with voiceless /sk/ (/ˈfɪskəl/, budgetary) vs. three-syllable 'physical' with voiced /z/ (/ˈfɪzɪkəl/, tangible).",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        {
          speaker: "Policy Director",
          text: "___ examined the regional tax elasticity models, the ministry revised its subsidy architecture.",
        },
        {
          speaker: "Committee Chair",
          text: "___ across coastal transit corridors, grid modernization could slash logistics costs by eighteen percent.",
        },
      ],
      correctAnswers: ["Having", "Implemented"],
      distractors: ["Being", "Implementing"],
      explanation:
        "Perfect participle 'Having + past participle' expresses completed prior analysis, while passive past participle 'Implemented' condenses 'If/When it is implemented' without dangling the subject.",
    },
    errorSpot: {
      flawedText:
        "Having reviewed the sovereign debt ceiling, the austerity measures were passed by the parliament without consulting municipalities.",
      correctFix:
        "Having reviewed the sovereign debt ceiling, parliament enacted targeted fiscal safeguards after consulting municipal leaders.",
      distractors: [
        "Reviewed the sovereign debt ceiling, austerity measures passed parliament quickly.",
        "Having reviewing the debt ceiling, the austerity measures were enacted.",
      ],
      explanation:
        "Prevent dangling participial clauses: the grammatical subject after the comma ('parliament') must be the active agent who performed 'Having reviewed'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Parliamentary Committee Secretariat",
          text: "Ahead of Thursday's public-policy hearing, please submit a concise written brief addressing how your proposed renewable-transit subsidy balances macroeconomic prudence with social-safety-net protection.",
        },
      ],
      prompt:
        "Submit a 4–5 sentence legislative white-paper abstract incorporating at least two participial clauses and clear macroeconomic trade-off reasoning.",
    },
    roleplay: {
      title: "Parliamentary Hearing: Defending Institutional & Fiscal Reform",
      partnerRole: "Chair of the Budget Oversight Committee",
      situation:
        "You are testifying as chief policy advisor advocating a multi-year public transit and clean-energy reform bill amid inflationary pressures.",
      learnerGoal:
        "Use participial clauses and negative inversion ('Not only does...') to justify fiscal architecture, rebut austerity objections, and protect vulnerable households.",
      openingLine:
        "Advisor, with sovereign borrowing costs at a ten-year high, why shouldn't this committee shelve your transit modernization bill until inflation cools?",
      scaffoldingChips: [
        "Having stress-tested our projections against higher bond yields, we structured phased co-financing…",
        "Not only does deferred maintenance compound the infrastructure deficit, but it also erodes export competitiveness…",
        "Implemented judiciously, targeted commuter rebates shield low-income households during transition…",
      ],
      goalCriteria: [
        "Use participial clause compression without dangling modifiers",
        "Integrate macroeconomic and statutory policy terminology accurately",
        "Counter legislative skepticism with balanced evidence",
      ],
      twistPrompt:
        "Argue that regional mayors oppose centralized oversight and ask how your statutory blueprint guarantees local accountability without bureaucratic paralysis.",
    },
    mediation: {
      sourceText:
        "Informe de política pública (ES): 'La reforma tributaria gradual propone eliminar exenciones regresivas en tres años y reinvertir el 60% del recaudo en redes eléctricas resilientes y capacitación técnica juvenil.'",
      targetAudience: "Multilateral development bank analysts (English)",
      prompt:
        "Mediate this Spanish policy brief into a crisp 3-sentence English executive note highlighting the phasing mechanism, fiscal equity, and reinvestment allocation.",
      competencyId: "EN.C1.MED.M5_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second legislative testimony outlining one systemic institutional reform (energy, transit, or education) and defending its macroeconomic feasibility.",
    shadowingPhrase:
      "Having audited municipal infrastructure deficits, the committee proposed statutory reforms that catalyze sustainable regional growth.",
    shadowingIpa:
      "/ˈhævɪŋ ˈɔːdɪtɪd mjuːˈnɪsɪpəl ˈɪnfrəstrʌktʃər ˈdɛfɪsɪts/",
  },
  6: {
    dialogue: [
      {
        name: "CEO Del Castillo",
        text: "While macroeconomic volatility has created near-term margin headwinds, our core enterprise fundamentals remain extraordinarily resilient.",
      },
      {
        name: "Institutional Analyst",
        text: "Investors appreciate the organic expansion, yet several funds question whether your aggressive R&D capital allocation compromises quarterly dividends.",
      },
      {
        name: "CEO Del Castillo",
        text: "Let me be unequivocally clear: we measure fiduciary stewardship not by isolated quarterly swings, but by compounding ten-year shareholder equity.",
      },
      {
        name: "Institutional Analyst",
        text: "Fair enough—what operational milestones will signal that this strategic pivot is converting into durable free cash flow?",
      },
    ],
    gistQuestion:
      "How does CEO Del Castillo reframe the analyst's concern about short-term R&D spending versus quarterly dividends?",
    minimalPair: {
      targetWord: "allocation",
      contrastWord: "allegation",
      ipaTarget: "/ˌæləˈkeɪʃən/",
      ipaContrast: "/ˌæləˈɡeɪʃən/",
      promptSentence:
        "Disciplined capital allocation anchors our long-term fiduciary governance.",
      articulatoryTip:
        "Keep the stressed third-syllable onset crisply voiceless /k/ in 'allocation' (/ˌæləˈkeɪʃən/, resource distribution) versus voiced /ɡ/ in 'allegation' (/ˌæləˈɡeɪʃən/, accusation).",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Board Chair",
          text: "Our fiduciary duty demands that we ___ capital with uncompromising discipline.",
        },
        {
          speaker: "CFO",
          text: "We secure market leadership not by chasing short-term hype, ___ by investing in durable value creation.",
        },
      ],
      correctAnswers: ["allocate", "but"],
      distractors: ["allocating", "neither"],
      explanation:
        "Mandative 'demands that we + base verb' takes 'allocate', and balanced antithesis pairs 'not by [gerund phrase], but by [gerund phrase]'.",
    },
    errorSpot: {
      flawedText:
        "Our board builds stakeholder trust not by reactive cost-cutting, but to deliver transparent governance and innovating sustainably.",
      correctFix:
        "Our board builds stakeholder trust not by enacting reactive cost cuts, but by delivering transparent governance and innovating sustainably.",
      distractors: [
        "Our board builds trust not by reactive cutting costs, but delivering transparent governance.",
        "Our board builds stakeholder trust not to cut costs reactively, but by transparent governance.",
      ],
      explanation:
        "Executive syntactic parallelism requires strict grammatical symmetry across 'not by [gerund]... but by [gerund]...' clauses.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Activist Investor Desk (Meridian Capital)",
          text: "Following Q3 earnings, our partners remain concerned about acquisition integration costs in Latin America. Ahead of the annual shareholder meeting, please share a concise governance memo clarifying your capital-allocation guardrails and return-on-equity timeline.",
        },
      ],
      prompt:
        "Draft a commanding 4–5 sentence investor-relations response using syntactic parallelism and disciplined fiduciary language to reassure institutional stakeholders.",
    },
    roleplay: {
      title: "Earnings Call Cross-Examination: Hostile Institutional Q&A",
      partnerRole: "Senior Wall Street Equity Analyst",
      situation:
        "You are CEO fielding tough live questions during an international quarterly earnings call after announcing a major R&D strategic pivot.",
      learnerGoal:
        "Project authoritative boardroom cadence, deploy rhythmic syntactic parallelism, and defend long-term stewardship without evading financial accountability.",
      openingLine:
        "Your operating margins compressed 240 basis points this quarter while competitors returned cash through buybacks—why should institutional shareholders stay patient with your ten-year roadmap?",
      scaffoldingChips: [
        "Let me be unequivocally clear: temporary margin compression reflects deliberate investment in high-moat infrastructure…",
        "We measure stewardship not by chasing quarterly optics, but by compounding enduring enterprise equity…",
        "Through disciplined capital allocation and transparent operational milestones, we expect accretion within six quarters…",
      ],
      goalCriteria: [
        "Use balanced syntactic parallelism to reinforce strategic vision",
        "Address financial metrics candidly without defensive hedging",
        "Maintain commanding, measured executive register",
      ],
      twistPrompt:
        "Ask pointedly whether the board is willing to tie executive compensation directly to achieving those six-quarter free-cash-flow targets.",
    },
    mediation: {
      sourceText:
        "Acta del consejo directivo (ES): 'La junta ratifica el plan de expansión orgánica en tres mercados regionales, condicionando cualquier nueva adquisición a mantener una relación deuda/EBITDA inferior a 2.5x y reportes trimestrales de gobernanza.'",
      targetAudience: "Global institutional investors (English)",
      prompt:
        "Mediate this Spanish board resolution into an authoritative 3-sentence English investor summary detailing both growth strategy and debt-governance discipline.",
      competencyId: "EN.C1.MED.M6_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second annual shareholder keynote segment articulating how ethical stewardship, transparent governance, and long-term capital allocation create durable competitive advantage.",
    shadowingPhrase:
      "We define institutional stewardship not by fleeting quarterly optics, but by the enduring enterprise value we create for every stakeholder.",
    shadowingIpa:
      "/wi dɪˈfaɪn ˌɪnstɪˈtjuːʃənəl ˈstjuːərdʃɪp ... ɪnˈdjʊərɪŋ ˈɛntərpraɪz ˈvæljuː/",
  },
  7: {
    dialogue: [
      {
        name: "Dr. Vance-Sterling",
        text: "Rarely in post-colonial Caribbean fiction does one encounter such an exquisite juxtaposition of lyricism and stark political realism.",
      },
      {
        name: "Elena",
        text: "Central to the novel's narrative architecture is the recurring motif of the salt-corroded mirror—it functions less as ornament than as cultural allegory.",
      },
      {
        name: "Dr. Vance-Sterling",
        text: "And notice the deliberate narrative dissonance in Act Three: at no point does the author offer sentimental catharsis.",
      },
      {
        name: "Elena",
        text: "Precisely. By refusing facile resolution, the text forces readers to confront historical memory with heightened aesthetic verisimilitude.",
      },
    ],
    gistQuestion:
      "How does the author's refusal of sentimental catharsis reinforce the novel's thematic allegory?",
    minimalPair: {
      targetWord: "motif",
      contrastWord: "motive",
      ipaTarget: "/moʊˈtiːf/",
      ipaContrast: "/ˈmoʊtɪv/",
      promptSentence:
        "The recurring coastal motif unifies the entire narrative architecture.",
      articulatoryTip:
        "Place primary stress on the second syllable with a tense /iː/ and voiceless /f/ in 'motif' (/moʊˈtiːf/, symbolic pattern) vs. initial stress and voiced /v/ in 'motive' (/ˈmoʊtɪv/, reason for action).",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "Literary Critic",
          text: "___ in contemporary cinema does a director sustain such understated semiotic tension.",
        },
        {
          speaker: "Essayist",
          text: "___ to the protagonist's quiet epiphany is the realization that nostalgia distorts historical truth.",
        },
      ],
      correctAnswers: ["Rarely", "Central"],
      distractors: ["Frequently", "Centrally"],
      explanation:
        "Negative/restrictive adverb fronting ('Rarely...') triggers subject-auxiliary inversion ('does a director sustain'), while fronted adjective complement ('Central to... is...') foregrounds the thematic core.",
    },
    errorSpot: {
      flawedText:
        "At no point in the novel the narrator offers a simple moral lesson, and central to the allegory are the silence of the archive.",
      correctFix:
        "At no point in the novel does the narrator offer a simplistic moral resolution, and central to the allegory is the haunting silence of the archive.",
      distractors: [
        "At no point in the novel does the narrator offers simple morals, and central to allegory are silence.",
        "Never in the novel the narrator gives moral lessons, while central is the archives.",
      ],
      explanation:
        "Fronted negative phrases ('At no point...') require auxiliary inversion ('does the narrator offer'), and inverted predicates must agree with the post-verbal subject ('the silence... is').",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        {
          speaker: "Arts & Humanities Journal Editor",
          text: "Our special issue on Latin American and Caribbean semiotics goes to press Friday. Share a 4-sentence critical blurb analyzing how a literary work, film, or musical tradition uses irony or symbolic motifs to critique modernity.",
        },
      ],
      prompt:
        "Write a refined 4-sentence literary/cultural critique deploying stylistic fronting with inversion and precise aesthetic-semiotic vocabulary.",
    },
    roleplay: {
      title: "Literary Festival Panel: Semiotics, Irony & Cultural Memory",
      partnerRole: "Festival Moderator & Literary Critic",
      situation:
        "You are a guest critic at an international literary festival debating how contemporary Caribbean and global narratives balance aesthetic craft with political commentary.",
      learnerGoal:
        "Deploy stylistic fronting and aesthetic semiotics terminology to defend a nuanced interpretive reading with expressive, unhurried prosody.",
      openingLine:
        "Some reviewers dismissed the novel's ambiguous ending as evasive—do you read that restraint as narrative weakness or deliberate rhetorical irony?",
      scaffoldingChips: [
        "At no point in the text does the author promise facile catharsis; the ambiguity is structurally deliberate…",
        "Central to the novel's semiotic architecture is the tension between official history and vernacular memory…",
        "Through a subtle juxtaposition of pastoral imagery and urban decay, the narrative achieves poignant verisimilitude…",
      ],
      goalCriteria: [
        "Use stylistic fronting with accurate verb inversion",
        "Apply literary and semiotic terminology with analytical precision",
        "Articulate a compelling aesthetic interpretation under critical questioning",
      ],
      twistPrompt:
        "Ask whether heavily allegorical literature risks alienating everyday readers who seek accessible emotional connection.",
    },
    mediation: {
      sourceText:
        "Reseña cultural (ES): 'La exposición fotográfica subvierte la postal turística caribeña mediante retratos en blanco y negro de artesanos urbanos, transformando lo cotidiano en un comentario sereno sobre identidad y pertenencia.'",
      targetAudience: "International museum curatorial catalog (English)",
      prompt:
        "Mediate this Spanish exhibition review into an evocative 3-sentence English curatorial note preserving its semiotic nuance and aesthetic tone.",
      competencyId: "EN.C1.MED.M7_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 90-second critical commentary analyzing the recurring symbols, ironic tension, and sociopolitical resonance of a novel, film, or cultural work you admire.",
    shadowingPhrase:
      "Rarely in modern literature does an author fuse ironic understatement with such poignant psychological verisimilitude.",
    shadowingIpa:
      "/ˈrɛərli ɪn ˈmɒdərn ˈlɪtərətʃər ... ˈpɔɪnjənt ˌsaɪkəˈlɒdʒɪkəl ˌvɛrɪsɪˈmɪlɪtjuːd/",
  },
  8: {
    dialogue: [
      {
        name: "Panel Chair (Oxford)",
        text: "Having examined your policy white paper, treaty brief, and critical synthesis, our panel is struck by your seamless cross-domain agility.",
      },
      {
        name: "Candidate",
        text: "Thank you. Not only has this C1 progression refined my syntactic architecture, but it has also strengthened my capacity to persuade global audiences without relinquishing my Caribbean voice.",
      },
      {
        name: "Panel Chair (Oxford)",
        text: "Were an international institution to appoint you tomorrow to lead a multilingual strategy unit, what single communicative principle would anchor your leadership?",
      },
      {
        name: "Candidate",
        text: "Epistemic clarity paired with cultural empathy: precision earns trust in boardrooms and parliaments, while pluricultural respect turns dialogue into durable consensus.",
      },
    ],
    gistQuestion:
      "What two communicative principles does the candidate identify as the foundation of global executive and scholarly leadership?",
    minimalPair: {
      targetWord: "thesis",
      contrastWord: "theses",
      ipaTarget: "/ˈθiːsɪs/",
      ipaContrast: "/ˈθiːsiːz/",
      promptSentence:
        "Having synthesized three competing theses, I will now defend my central thesis.",
      articulatoryTip:
        "Keep interdental /θ/ steady while contrasting singular lax /-ɪs/ in 'thesis' (/ˈθiːsɪs/) against plural tense voiced /-iːz/ in 'theses' (/ˈθiːsiːz/) during oral defenses.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Capstone Chair",
          text: "___ integrated scholarly critique, diplomatic nuance, and executive rhetoric, how do you summarize your linguistic evolution?",
        },
        {
          speaker: "Candidate",
          text: "Not only ___ I sustain spontaneous multi-domain debates, but I also mediate complex realities across cultures with epistemic precision.",
        },
      ],
      correctAnswers: ["Having", "do"],
      distractors: ["Being", "am"],
      explanation:
        "Capstone synthesis weaves perfect participial compression ('Having integrated...') with correlative negative inversion ('Not only do I sustain..., but I also...').",
    },
    errorSpot: {
      flawedText:
        "Not only I can defend academic theses effortlessly, but also having synthesized executive strategy, my fluency demonstrates supreme command.",
      correctFix:
        "Having synthesized academic rigor and executive strategy, not only can I defend complex theses effortlessly, but I also modulate register with pragmatic precision.",
      distractors: [
        "Not only can I defending complex theses, but also having synthesized strategy my fluency shows command.",
        "Having synthesized executive strategy, not only I defend theses effortlessly, but modulate register.",
      ],
      explanation:
        "Align the participial clause subject ('I') with the main clause and invert the auxiliary after fronted 'Not only' ('not only can I defend..., but I also modulate...').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Global Fellowship Selection Board",
          text: "Congratulations on advancing to the final C1 Capstone evaluation. Please send a concise executive-scholarly dossier statement (4–5 sentences) articulating your signature thesis, cross-cultural mediation strength, and global impact agenda.",
        },
      ],
      prompt:
        "Compose a polished 4–5 sentence C1 Capstone executive statement orchestrating participial compression, inverted or parallel emphasis, and authoritative voice.",
    },
    roleplay: {
      title: "C1 Capstone Master Defense: Cross-Disciplinary Executive & Scholarly Panel",
      partnerRole: "Chair of the International Capstone Examination Board",
      situation:
        "You are undergoing your final C1 oral master defense, integrating academic epistemology, strategic diplomacy, ethics, and executive leadership before a global panel.",
      learnerGoal:
        "Orchestrate advanced C1 syntax spontaneously, defend an interdisciplinary thesis with intellectual agility, and pivot seamlessly when challenged on ethics or implementation.",
      openingLine:
        "Welcome to your C1 Master Defense. Your portfolio spans epistemology, public policy, and executive stewardship—summarize your unifying thesis in ninety seconds, and prepare for cross-examination.",
      scaffoldingChips: [
        "Having synthesized institutional policy with ethical governance, my central thesis contends that…",
        "Were global institutions to pair empirical rigor with pluricultural mediation, systemic trust would deepen…",
        "Not only does this framework withstand macroeconomic scrutiny, but it also honors human dignity…",
      ],
      goalCriteria: [
        "Orchestrate participial clauses, inversion, and parallelism naturally",
        "Respond with spontaneous intellectual agility and nuanced register control",
        "Demonstrate clear, persuasive prosody rooted in authentic global identity",
      ],
      twistPrompt:
        "Challenge the candidate from two angles at once—question both the fiscal viability and the cultural transferability of their thesis—to test effortless C1 synthesis under pressure.",
    },
    mediation: {
      sourceText:
        "Síntesis de clausura (ES): 'El liderazgo bilingüe del siglo XXI no consiste en imitar un acento único, sino en dominar el rigor analítico, la diplomacia intercultural y la persuasión ética ante cualquier audiencia global.'",
      targetAudience: "International commencement & scholarship panel (English)",
      prompt:
        "Mediate this Spanish capstone manifesto into a commanding 3-sentence English address that celebrates authentic global English mastery without accent erasure.",
      competencyId: "EN.C1.MED.M8_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an uninterrupted 90-second C1 Capstone synthesis articulating your core intellectual vision, how your cross-domain English mastery unlocks global leadership, and the real-world impact you intend to pursue.",
    shadowingPhrase:
      "What defines supreme C1 mastery is not accent erasure, but the uncompromised epistemic and pragmatic power to persuade, mediate, and lead.",
    shadowingIpa:
      "/wɒt dɪˈfaɪnz suːˈpriːm siː-wʌn ˈmɑːstəri ... ˌɛpɪˈstiːmɪk ænd præɡˈmætɪk ˈpaʊər/",
  },
};

function buildC1LessonsForModule(moduleData: C1ModuleData): Lesson[] {
  const scenario = C1_AUTHORED_SCENARIOS[moduleData.order] ?? C1_AUTHORED_SCENARIOS[1]!;
  const accent = resolveAccentPresetForCefr("C1", moduleData.order - 1);
  const speakingRate = resolveCefrSpeakingRate("C1");
  const grammarSection = moduleData.grammarSection;

  const grammarText = grammarSection
    ? `### 📖 C1 Discourse & Syntactic Architecture: ${grammarSection.conceptTitle}\n\n` +
      `**Structural Formula:**\n\`${grammarSection.formula}\`\n\n` +
      `**Theoretical Explanation & Pragmatic Force:**\n${grammarSection.explanation}\n\n` +
      `**Forms Breakdown:**\n` +
      `• *Affirmative:* ${grammarSection.forms.affirmative}\n` +
      `• *Negative:* ${grammarSection.forms.negative}\n` +
      `• *Scholarly Inquiry / Inversion:* ${grammarSection.forms.question}\n\n` +
      `**💡 Spanish-to-English Contrastive Transfer Tip:**\n${grammarSection.l1TransferTip}\n\n` +
      `**Academic & Strategic Models in Context:**\n` +
      grammarSection.examples.map((ex) => `• "${ex}"`).join("\n")
    : `### 📖 Grammar Focus: ${moduleData.title}\n\n**Key Syntactic Architecture:** \`${moduleData.grammarStructures[0] ?? ""}\``;

  const modelDialogueText = scenario.dialogue.map((turn) => `${turn.name}: ${turn.text}`).join(" ");
  const vocabEntries = moduleData.vocabulary.slice(0, 6).map((term, idx) => ({
    term,
    meaning: `C1 scholarly/strategic discourse term #${idx + 1} for ${moduleData.title}`,
    example:
      moduleData.grammarSection?.examples[idx % (moduleData.grammarSection.examples.length || 1)] ??
      `${term} deployed in advanced C1 discourse.`,
  }));

  // LESSON 1: Mission Hook + Multi-Speaker Model Listening + Grammar Focus + Cloze + Minimal-Pair + Shadowing Extension
  const lesson1Id = `c1-m${moduleData.order}-lesson-1`;
  const lesson1Blocks: ContentBlock[] = [
    {
      id: `${lesson1Id}-hook`,
      type: "text",
      order: 1,
      data: {
        text: `C1 Mission: ${moduleData.mission}\n\nAdvanced Lexicon: ${moduleData.vocabulary.slice(0, 6).join(", ")}\nAccent Exposure: ${accent.accentLabel} at advanced C1 cadence (${speakingRate}×)`,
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
          title: `Scholarly & Strategic Colloquium: ${moduleData.title}`,
          instructions:
            "Predict the epistemic stance first, listen at natural C1 speed without reading for core thesis and nuance, then unpack syntactic architecture on Pass 2 & Pass 3.",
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
          cefr: "C1",
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before listening, anticipate two hedging, concession, or nominalized structures expected in an expert exchange on "${moduleData.title}".`,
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
          title: "Advanced Syntactic Architecture Cloze",
          instructions:
            "Select the exact C1 nominalizations, inverted auxiliaries, or epistemic markers in order to complete the expert exchange.",
          prompt: "Fill both blanks in order:",
          dialogueLines: scenario.cloze.lines,
          options: shuffleOptionsDeterministically(
            [...scenario.cloze.correctAnswers, ...scenario.cloze.distractors],
            `${lesson1Id}-cloze`,
          ),
          correctAnswers: scenario.cloze.correctAnswers,
          explanation: scenario.cloze.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 2,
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
          title: `Lexical Stress & Prosodic Intelligibility: "${scenario.minimalPair.targetWord}" vs. "${scenario.minimalPair.contrastWord}"`,
          instructions:
            "Sharpen high-stakes academic and diplomatic intelligibility—optimizing stress and acoustic clarity while honoring your authentic voice.",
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
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.C1.PHON.PROSODIC_INTELLIGIBILITY"],
          estimatedMinutes: 2,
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
          title: "A/B Executive & Academic Prosody Shadowing Extension",
          instructions:
            "Shadow the model sentence to calibrate multisyllabic stress, deliberate pausing, and sustained pitch contours across complex clauses.",
          prompt: scenario.shadowingPhrase,
          targetText: scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "C1",
          shadowingMode: true,
          ipaHint: scenario.shadowingIpa,
          l1TransferFocus:
            moduleData.phoneticTargets[0] ?? "Multisyllabic stress and extended complex-clause intonation",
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

  // LESSON 2: Refine Academic/Diplomatic Draft + CEFR ONLINE Thread + Bidirectional Voice AI Roleplay Extension
  const lesson2Id = `c1-m${moduleData.order}-lesson-2`;
  const lesson2Blocks: ContentBlock[] = [
    {
      id: `${lesson2Id}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `C1 Editorial & Strategic Interaction Lab: ${moduleData.title}\n\nAdvanced C1 communicators refine syntactic precision under scrutiny, calibrate high-stakes written threads, and navigate live cross-examination with poise.`,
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
          title: "Refine the Academic / Diplomatic Draft",
          instructions:
            "Diagnose subtle syntactic, register, or L1-transfer flaws and select the publication-grade C1 revision.",
          prompt: "Choose the most rigorous, idiomatically authoritative C1 revision:",
          flawedText: scenario.errorSpot.flawedText,
          options: shuffleOptionsDeterministically(
            [scenario.errorSpot.correctFix, ...scenario.errorSpot.distractors],
            `${lesson2Id}-error`,
          ),
          correctAnswers: [scenario.errorSpot.correctFix],
          explanation: scenario.errorSpot.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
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
          title: "CEFR Online Interaction: Scholarly, Treaty & Executive Thread",
          instructions:
            "Craft a high-register written response demonstrating epistemic precision, diplomatic tact, and actionable strategic framing.",
          prompt: scenario.onlineThread.prompt,
          channel: scenario.onlineThread.channel,
          dialogueLines: scenario.onlineThread.lines,
          explanation: "Saved to Core evidence under CEFR Companion Volume Online Interaction (ONLINE).",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), `EN.C1.ONLINE.M${moduleData.order}_THREAD`],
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
            "Engage in a bidirectional voice simulation. Anticipate a high-stakes mid-session twist testing spontaneous C1 synthesis and register agility.",
          cefr: "C1",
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
          correctionPolicy: "balanced",
          competencyIds: [...moduleData.competencyIds, `EN.C1.INTERACT.M${moduleData.order}_ROLEPLAY`],
          estimatedMinutes: 6,
          required: true,
        },
      },
    },
  ];

  // LESSON 3: CEFR Mediation (MED/PLURI) + 90s C1 Analytical Fluency Sprint + Can-Do Mastery Check + Defense Extension
  const lesson3Id = `c1-m${moduleData.order}-lesson-3`;
  const masteryCorrect = moduleData.mission;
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
          title: "CEFR Cross-Lingual Mediation & Synthesis (MED)",
          instructions:
            "Synthesize the Spanish policy, research, or diplomatic source into publication-grade English tailored to your institutional audience without literal calques.",
          prompt: scenario.mediation.prompt,
          sourceLanguageText: scenario.mediation.sourceText,
          targetAudience: scenario.mediation.targetAudience,
          explanation:
            "Saved to Core evidence for CEFR Companion Volume Mediation (MED) and Pluricultural Competence (PLURI).",
          competencyIds: [scenario.mediation.competencyId, `EN.C1.PLURI.M${moduleData.order}_SYNTHESIS`],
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
          title: "90-Second C1 Analytical Fluency Sprint",
          instructions:
            "Sustain cohesive, high-register analytical discourse for 90 seconds using nominalization, epistemic hedging, and nuanced transitions.",
          prompt: scenario.fluencyPrompt,
          timeLimitSeconds: 90,
          minimumWordCount: 55,
          explanation:
            "C1 analytical fluency sprint recorded! Extended unscripted argumentation cements effortless syntactic orchestration.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.C1.FLUENCY.TIMED_SPRINT"],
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
          title: `C1 Epistemic Can-Do Mastery Check: ${moduleData.title}`,
          instructions: "Select the performance benchmark that demonstrates authentic CEFR C1 command.",
          prompt: `Which communicative capability reflects C1 mastery in "${moduleData.title}"?`,
          options: shuffleOptionsDeterministically(
            [
              masteryCorrect,
              "Rely on generic informal phrasing and avoid nuanced caveats when addressing expert stakeholders.",
              "Translate Spanish legal or academic structures word-for-word without adapting register or discourse cohesion.",
            ],
            `${lesson3Id}-quiz`,
          ),
          correctAnswers: [masteryCorrect],
          explanation:
            "CEFR C1 mastery integrates complex syntactic control, pragmatic register agility, and persuasive clarity across scholarly and executive arenas.",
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
          title: `Create & Apply Defense Portfolio: ${moduleData.createApplyTask.title}`,
          instructions:
            "Required spoken evidence: record an authoritative C1 spoken defense for your verified epistemic portfolio. If offline or without a mic, queue it for retry—mastery stays pending until audio is evaluated.",
          prompt: moduleData.createApplyTask.prompt,
          targetText: moduleData.spokenPrompts[0] ?? scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "C1",
          l1TransferFocus: moduleData.phoneticTargets.join(" · "),
          minimumSeconds: 15,
          maximumSeconds: 180,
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
      title: `${moduleData.title}: Epistemic Discourse & Prosodic Precision`,
      summary: moduleData.mission,
      contentBlocks: lesson1Blocks,
      order: 1,
      estimatedMinutes: 13,
      cefrLevel: "C1",
      curriculumVersion: C1_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, "EN.C1.PHON.PROSODIC_INTELLIGIBILITY"],
      canDoStatement: `I can deconstruct complex ${accent.accentLabel} expert discourse and deploy C1 syntactic precision in ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 9,
      extensionBlockIds: [`${lesson1Id}-shadowing`],
    },
    {
      id: lesson2Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Editorial Refinement, Online Briefs & Live Cross-Examination`,
      summary:
        "Refine scholarly or diplomatic drafts, compose high-register online threads, and navigate bidirectional voice simulations with real-world twists.",
      contentBlocks: lesson2Blocks,
      order: 2,
      estimatedMinutes: 13,
      cefrLevel: "C1",
      curriculumVersion: C1_CURRICULUM_VERSION,
      competencyIds: [
        ...moduleData.competencyIds,
        `EN.C1.ONLINE.M${moduleData.order}_THREAD`,
        `EN.C1.INTERACT.M${moduleData.order}_ROLEPLAY`,
      ],
      canDoStatement: `I can refine publication-grade drafts, lead strategic online threads, and handle unscripted voice cross-examination on ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 13,
      extensionBlockIds: [],
    },
    {
      id: lesson3Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Cross-Lingual Mediation, 90s Sprint & Master Defense`,
      summary:
        "Mediate high-stakes Spanish-to-English briefs, sustain 90-second analytical fluency, and record verified C1 portfolio defenses.",
      contentBlocks: lesson3Blocks,
      order: 3,
      estimatedMinutes: 14,
      cefrLevel: "C1",
      curriculumVersion: C1_CURRICULUM_VERSION,
      competencyIds: [
        ...moduleData.competencyIds,
        scenario.mediation.competencyId,
        `EN.C1.PLURI.M${moduleData.order}_SYNTHESIS`,
        "EN.C1.FLUENCY.TIMED_SPRINT",
      ],
      canDoStatement: `I can mediate complex Spanish sources into authoritative English and defend nuanced positions with sustained C1 fluency in ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 14,
      extensionBlockIds: [],
    },
  ];
}

export function buildC1ProductionCurriculum(
  now: string = new Date().toISOString(),
): C1ProductionCurriculumBundle {
  const modules: Module[] = [];
  const lessons: Lesson[] = [];

  for (const modData of C1_MODULES_1_TO_8) {
    const modLessons = buildC1LessonsForModule(modData);
    lessons.push(...modLessons);

    modules.push({
      id: modData.id,
      courseId: C1_PRODUCTION_COURSE_ID,
      title: `Module ${modData.order}: ${modData.title}`,
      description: modData.mission,
      order: modData.order,
      lessonIds: modLessons.map((l) => l.id),
    });
  }

  const course: Course = {
    id: C1_PRODUCTION_COURSE_ID,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: "English C1 Advanced Fluency & Epistemic Mastery",
    description:
      "Full authored CEFR C1 curriculum with 24 hybrid micro-lessons across 8 doctoral and executive modules: multi-accent scholarly colloquia, lexical-stress intelligibility, high-register online threads, bidirectional voice cross-examinations, CEFR mediation (MED/PLURI), and 90-second analytical fluency sprints.",
    subject: "english",
    level: "C1",
    curriculumVersion: C1_CURRICULUM_VERSION,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { course, modules, lessons };
}

export async function ensureC1ProductionCurriculumInFirestore(): Promise<C1ProductionCurriculumBundle> {
  const bundle = buildC1ProductionCurriculum();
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
