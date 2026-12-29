import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { B2_MODULES_1_TO_8, type B2ModuleData } from "./curriculum/b2/modules";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
  type AccentPreset,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";
export const B2_PRODUCTION_COURSE_ID = "english-b2-fluency-communication";
export const B2_CURRICULUM_VERSION = "en-b2-v2.0";

export interface B2ProductionCurriculumBundle {
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

interface B2AuthoredModuleScenarios {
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

function resolveB2AccentPreset(moduleOrder: number): AccentPreset {
  const basePreset = resolveAccentPresetForCefr("B2", moduleOrder - 1);
  if ((moduleOrder - 1) % 4 === 3) {
    return {
      locale: "en-IN",
      voice: "en-IN-Neural2-A",
      secondaryVoice: "en-IN-Neural2-B",
      accentLabel: "Indian English (en-IN)",
    };
  }
  return basePreset;
}

const B2_AUTHORED_SCENARIOS: Record<number, B2AuthoredModuleScenarios> = {
  1: {
    dialogue: [
      {
        name: "Elena",
        text: "If we hadn't secured our regional cloud certification last quarter, we wouldn't be in a position to meet your enterprise compliance threshold today.",
      },
      {
        name: "Marcus",
        text: "That's reassuring, Elena. Still, our procurement committee is pushing for an eighteen percent discount on the multi-year license.",
      },
      {
        name: "Elena",
        text: "Provided that your organization commits to a thirty-six-month term and Q3 onboarding, we would be prepared to adjust our tiered pricing by ten percent.",
      },
      {
        name: "Marcus",
        text: "And what about custom data residency? Under no circumstances can we compromise on encryption sovereignty.",
      },
    ],
    gistQuestion:
      "What concession does Elena offer in response to Marcus's pricing pushback, and which boundary remains strictly non-negotiable?",
    minimalPair: {
      targetWord: "clause",
      contrastWord: "close",
      ipaTarget: "/klɔːz/",
      ipaContrast: "/kloʊz/",
      promptSentence: "Please review the indemnity clause before we finalize the term sheet.",
      articulatoryTip:
        "Keep an open rounded vowel /ɔː/ in 'clause' rather than gliding to /oʊ/ as in 'close' so legal terms stay unmistakable in live negotiations.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        {
          speaker: "VP of Procurement",
          text: "___ that your engineering team guarantees Q3 deployment, we can approve the revised fee schedule.",
        },
        {
          speaker: "Commercial Lead",
          text: "Agreed—though under no circumstances ___ we waive the mutual confidentiality terms.",
        },
      ],
      correctAnswers: ["Provided", "can"],
      distractors: ["Despite", "we can"],
      explanation:
        "Use 'Provided that' to introduce a binding commercial condition, and apply subject-auxiliary inversion ('can we') after fronted negative adverbials like 'Under no circumstances'.",
    },
    errorSpot: {
      flawedText:
        "If we wouldn't have diversified our vendors last year, we wouldn't be capable to fulfill this order today.",
      correctFix:
        "If we hadn't diversified our vendors last year, we wouldn't be able to fulfill this order today.",
      distractors: [
        "If we didn't diversify our vendors last year, we wouldn't have been able to fulfill this order today.",
        "If we hadn't diversified our vendors last year, we wouldn't be capable of fulfill this order today.",
      ],
      explanation:
        "Mixed conditionals pair a past perfect if-clause ('hadn't diversified') with a present conditional result ('wouldn't be able to')—never 'would have' in the if-clause or 'capable to'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "David Chen (Enterprise Client)",
          text: "Following yesterday's call, our CFO wants either a 15% unit-price cut or zero implementation fee before signing on Friday. Can your leadership confirm what's feasible?",
        },
      ],
      prompt:
        "Draft a diplomatic 4-sentence executive counter-proposal offering a conditional concession tied to contract duration while holding firm on your non-negotiable margin floor.",
    },
    roleplay: {
      title: "Executive Term-Sheet Negotiation & Concession Trade-Off",
      partnerRole: "Chief Procurement Officer (US Enterprise)",
      situation:
        "You are closing a B2B software contract between your Santo Domingo–based tech firm and a US enterprise buyer demanding aggressive discounts and accelerated delivery.",
      learnerGoal:
        "Protect your bottom line, frame a mixed-conditional value proposition, trade a conditional concession for commitment, and state one non-negotiable boundary diplomatically.",
      openingLine:
        "We like your platform, but frankly your current pricing is twenty percent above our internal budget. Give us that reduction and we can sign this week.",
      scaffoldingChips: [
        "If we hadn't invested in 24/7 enterprise support, we wouldn't be able to guarantee 99.95% uptime today.",
        "Provided that you commit to a three-year agreement, we would be prepared to waive onboarding fees.",
        "Under no circumstances can we compromise on dedicated security compliance.",
      ],
      goalCriteria: [
        "Use a conditional concession linking price flexibility to measurable buyer commitment",
        "Articulate a clear value proposition without sounding defensive",
        "Establish a non-negotiable boundary with executive diplomacy",
      ],
      twistPrompt:
        "Introduce a sudden constraint: legal just flagged that they also need an exclusive regional rollout clause at no extra cost—test how the learner counters calmly.",
    },
    mediation: {
      sourceText:
        "Minuta interna de negociación (ES): 'No podemos bajar la tarifa mensual más de un 8%, pero sí podemos incluir capacitación ejecutiva sin costo adicional si el cliente firma por 24 meses y entrega los requisitos técnicos antes del 15 de mayo.'",
      targetAudience: "US Executive Deal Desk (English)",
      prompt:
        "Mediate this Spanish internal pricing memo into a concise 3-sentence English negotiation brief specifying the concession ceiling, trade-off conditions, and deadline.",
      competencyId: "EN.B2.MED.M1_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an unscripted 75-second executive negotiation pitch explaining your value proposition, one conditional concession you are willing to grant, and one boundary you will not cross.",
    shadowingPhrase:
      "Provided that your team guarantees Q3 delivery, we would be prepared to adjust our tiered pricing structure.",
    shadowingIpa: "/prəˈvaɪdɪd ðæt jʊr tiːm ˌɡærənˈtiːz kjuː θriː dɪˈlɪvəri ... əˈdʒʌst aʊər tɪərd ˈpraɪsɪŋ ˈstrʌktʃər/",
  },
  2: {
    dialogue: [
      {
        name: "Charlotte",
        text: "It is widely contended that generative AI will hollow out junior analytical roles; however, closer scrutiny of recent labor surveys reveals a more nuanced trajectory.",
      },
      {
        name: "Mateo",
        text: "Notwithstanding those optimistic projections, Charlotte, don't you think entry-level mentorship pipelines are already shrinking?",
      },
      {
        name: "Charlotte",
        text: "That is a cogent point. Yet not only does structured AI augmentation accelerate onboarding, but it also frees senior mentors to focus on critical judgment.",
      },
      {
        name: "Mateo",
        text: "To put it another way, the real risk lies in poorly governed adoption rather than automation itself.",
      },
    ],
    gistQuestion:
      "How does Charlotte qualify Mateo's concern about shrinking mentorship pipelines, and what reframing do they converge on?",
    minimalPair: {
      targetWord: "thesis",
      contrastWord: "theses",
      ipaTarget: "/ˈθiːsɪs/",
      ipaContrast: "/ˈθiːsiːz/",
      promptSentence: "Her central thesis challenges the conventional premise of deregulation.",
      articulatoryTip:
        "Contrast the lax final vowel + voiceless /s/ in singular 'thesis' (/ˈθiːsɪs/) against tense /iː/ + voiced /z/ in plural 'theses' (/ˈθiːsiːz/) for crisp academic clarity.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Moderator",
          text: "___ the compelling short-term cost savings, several economists warn of long-term market concentration.",
        },
        {
          speaker: "Panelist",
          text: "Precisely—not only ___ this framework improve transparency, but it also deters predatory pricing.",
        },
      ],
      correctAnswers: ["Notwithstanding", "does"],
      distractors: ["Despite of", "improves"],
      explanation:
        "'Notwithstanding' functions as a formal concessive preposition without 'of', and 'Not only' at clause start triggers auxiliary inversion ('does this framework improve').",
    },
    errorSpot: {
      flawedText:
        "Not only this regulation reduces carbon emissions, but also it is encouraging green investment across Caribbean ports.",
      correctFix:
        "Not only does this regulation reduce carbon emissions, but it also encourages green investment across Caribbean ports.",
      distractors: [
        "Not only reduces this regulation carbon emissions, but it also encourages green investment across Caribbean ports.",
        "Not only this regulation does reduce carbon emissions, but also encourages green investment across Caribbean ports.",
      ],
      explanation:
        "Fronted 'Not only' requires 'do/does/did' before the subject ('Not only does this regulation reduce'), and parallel tense ('encourages') strengthens rhetorical cadence.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        {
          speaker: "Policy Forum Member (Alistair)",
          text: "Unpopular opinion: mandatory remote-work mandates destroy urban downtown economies and should be scrapped immediately. Change my mind.",
        },
      ],
      prompt:
        "Post a balanced 4-sentence rebuttal acknowledging one valid premise, exposing an oversimplified fallacy, and introducing a substantiated counter-argument using formal discourse markers.",
    },
    roleplay: {
      title: "Oxford-Style Panel Debate & Live Cross-Examination",
      partnerRole: "Senior Debate Moderator (British English)",
      situation:
        "You are a guest panelist at an international policy summit debating whether universities should ban or integrate AI tutoring tools in formal assessments.",
      learnerGoal:
        "Present a cogent thesis, acknowledge the opposing premise fairly, deploy negative inversion for emphasis, and rebut a sharp counter-question without losing composure.",
      openingLine:
        "Welcome to the panel. Critics argue that permitting AI tools in higher education inevitably erodes original critical thinking. How do you substantiate your opposing stance?",
      scaffoldingChips: [
        "Notwithstanding those legitimate concerns, the empirical evidence points toward...",
        "Not only does guided AI integration strengthen feedback loops, but it also...",
        "To put it another way, banning the tool fails to address the underlying premise...",
      ],
      goalCriteria: [
        "Acknowledge the opposing viewpoint with diplomatic precision",
        "Substantiate your claim using structured discourse markers",
        "Deploy emphatic syntax (inversion or reframing) cleanly under pressure",
      ],
      twistPrompt:
        "Quote a hypothetical study claiming 60% of first-year students over-rely on AI summaries and challenge the learner to reconcile that statistic with their thesis.",
    },
    mediation: {
      sourceText:
        "Columna de opinión (ES): 'Aunque la reforma energética elevaría las tarifas residenciales un 4% durante el primer año, reduciría los apagones industriales en un 65% y atraería inversión manufacturera sostenible a mediano plazo.'",
      targetAudience: "International policy briefing readers (English)",
      prompt:
        "Mediate this Spanish editorial excerpt into a balanced 3-sentence English analytical summary weighing short-term trade-offs against structural gains.",
      competencyId: "EN.B2.MED.M2_SYNTHESIS",
    },
    fluencyPrompt:
      "Speak or write continuously for 75 seconds debating a complex policy question—state your premise, concede one strong counter-argument, and substantiate why your conclusion still holds.",
    shadowingPhrase:
      "Not only does this framework optimize operational efficiency, but it also fosters enduring institutional trust.",
    shadowingIpa: "/nɒt ˈəʊnli dʌz ðɪs ˈfreɪmwɜːk ˈɒptɪmaɪz ... ˈfɒstəz ɪnˈdjʊərɪŋ trʌst/",
  },
  3: {
    dialogue: [
      {
        name: "Liam",
        text: "Having analyzed the Q3 revenue variance across APAC and LatAm, it's clear that subscription renewals drove the fourteen percent margin recovery.",
      },
      {
        name: "Priya",
        text: "Wait—did hardware sales plateau again, or are we seeing a broader divergence between enterprise and SMB cohorts?",
      },
      {
        name: "Liam",
        text: "Hardware is projected to remain flat through Q4; however, enterprise retention shows a strong correlation with faster onboarding.",
      },
      {
        name: "Priya",
        text: "Right. So we shouldn't extrapolate one volatile quarter into next year's baseline forecast without isolating churn drivers.",
      },
    ],
    gistQuestion:
      "Which revenue stream drove the Q3 margin recovery, and what analytical caution does Priya raise about next year's forecast?",
    minimalPair: {
      targetWord: "debt",
      contrastWord: "dead",
      ipaTarget: "/dɛt/",
      ipaContrast: "/dɛd/",
      promptSentence: "Long-term debt declined sharply after the Q2 refinancing round.",
      articulatoryTip:
        "Keep the 'b' completely silent in 'debt' and release a crisp voiceless /t/ so it remains distinct from voiced /d/ in 'dead' during financial calls.",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "CFO",
          text: "___ reviewed the regional profitability margins, the committee recommended reallocating twelve percent of marketing spend.",
        },
        {
          speaker: "Lead Analyst",
          text: "Makes sense—digital acquisition costs are ___ to decline once automated onboarding goes live.",
        },
      ],
      correctAnswers: ["Having", "projected"],
      distractors: ["Being", "projecting"],
      explanation:
        "Use a perfect participle clause ('Having reviewed...') for a completed analytical prerequisite and personal passive reporting ('are projected to decline') for forecasts.",
    },
    errorSpot: {
      flawedText:
        "It is projecting that the annual revenue will increase of 14% after we have analyzed the variance.",
      correctFix:
        "Annual revenue is projected to increase by 14% based on our variance analysis.",
      distractors: [
        "It is projected that annual revenue increasing by 14% after analyzing the variance.",
        "Annual revenue is projecting to increase of 14% according to our variance analysis.",
      ],
      explanation:
        "Use passive reporting ('is projected to') rather than active progressive ('is projecting'), and pair percentage changes with 'by' (not Spanish transfer 'of').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Board Audit Chair (Graham)",
          text: "Looking at Slide 9, operating costs jumped 11% in Q3 even though user sign-ups plateaued. Please send a concise executive note explaining the variance and your Q4 projection before tomorrow's board call.",
        },
      ],
      prompt:
        "Write a crisp 4-sentence analytical briefing email using passive reporting verbs, accurate percentage prepositions, and one actionable recommendation.",
    },
    roleplay: {
      title: "Quarterly Earnings Call & CFO Variance Interrogation",
      partnerRole: "Institutional Equity Analyst (Australian English)",
      situation:
        "You are presenting Q3 financial and product metrics during an investor briefing where gross margin improved, yet customer acquisition costs spiked temporarily.",
      learnerGoal:
        "Interpret the quantitative trajectory clearly, distinguish short-term volatility from structural correlation, and defend Q4 guidance using passive reporting structures.",
      openingLine:
        "Thanks for the deck, mate. Your top-line margin looks solid, but acquisition spend surged eleven percent while SMB growth plateaued. Should investors brace for margin compression next quarter?",
      scaffoldingChips: [
        "Having isolated the one-off migration expense, we see that core margins remain resilient.",
        "Enterprise recurring revenue is projected to outpace acquisition costs by Q1.",
        "The aggregate dataset indicates a strong correlation between onboarding speed and net retention.",
      ],
      goalCriteria: [
        "Explain numeric variance with precise analytical vocabulary",
        "Use passive reporting or participle framing to project epistemic precision",
        "Propose a data-backed operational lever to address investor concern",
      ],
      twistPrompt:
        "Ask how currency volatility in Latin American markets might alter the 14% growth projection if local exchange rates weaken by 6%.",
    },
    mediation: {
      sourceText:
        "Reporte financiero trimestral (ES): 'Los ingresos digitales crecieron un 18% interanual gracias a la retención en cuentas corporativas, mientras que el margen bruto cayó temporalmente 2 puntos por la migración de servidores. Se estima recuperar el margen completo en el primer trimestre.'",
      targetAudience: "Global investor relations committee (English)",
      prompt:
        "Mediate this Spanish financial summary into a tight 3-sentence English executive takeaway highlighting growth drivers, temporary margin drag, and recovery projections.",
      competencyId: "EN.B2.MED.M3_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a 75-second spoken analytical briefing interpreting a quarterly performance shift—identify the core trend, distinguish correlation from noise, and state two data-backed priorities.",
    shadowingPhrase:
      "Having evaluated the regional revenue variance, enterprise retention is projected to exceed forecasts by fourteen percent.",
    shadowingIpa: "/ˈhævɪŋ ɪˈvæljueɪtɪd ðə ˈriːdʒənəl ˈvɛəriəns ... prəˈdʒɛktɪd tuː ɪkˈsiːd ˈfɔːkɑːsts/",
  },
  4: {
    dialogue: [
      {
        name: "Ananya",
        text: "Whereas our Amsterdam engineering squad expects blunt, line-by-line critiques in open channels, our Tokyo and Bogotá partners often prefer contextual alignment before escalating.",
      },
      {
        name: "Carlos",
        text: "That explains why last week's sprint retrospective felt tense—some colleagues read directness as dismissal, while others read politeness as hesitation.",
      },
      {
        name: "Ananya",
        text: "Exactly. By co-authoring a lightweight team charter early on, we can establish shared norms without forcing every region into a single cultural mold.",
      },
      {
        name: "Carlos",
        text: "Agreed. It is imperative that every regional hub feel genuinely represented before we lock the Q4 roadmap.",
      },
    ],
    gistQuestion:
      "What cultural communication mismatch caused friction in the retrospective, and how do Ananya and Carlos plan to resolve it?",
    minimalPair: {
      targetWord: "policy",
      contrastWord: "police",
      ipaTarget: "/ˈpɒləsi/",
      ipaContrast: "/pəˈliːs/",
      promptSentence: "Our decentralized policy empowers regional leads to adapt local workflows.",
      articulatoryTip:
        "Place primary stress strictly on the first syllable of 'POLicy' (/ˈpɒləsi/), avoiding second-syllable stress that makes it sound like 'poLICE' (/pəˈliːs/).",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Global Director",
          text: "___ low-context teams rely on explicit written sign-offs, high-context hubs often build consensus through pre-meeting dialogue.",
        },
        {
          speaker: "Program Manager",
          text: "___ rotating meeting hours across time zones, we can cultivate psychological safety and multilateral ownership.",
        },
      ],
      correctAnswers: ["Whereas", "By"],
      distractors: ["During", "For"],
      explanation:
        "Use 'Whereas' for balanced structural contrast between two norms, and 'By + verb-ing' to express the leadership method achieving a result.",
    },
    errorSpot: {
      flawedText:
        "During our European branch prefers egalitarian debates, the regional office in Asia is more hierarchical, so for aligning both teams we must create clear rules.",
      correctFix:
        "Whereas our European branch prefers egalitarian debates, our Asian hub operates more hierarchically; by co-creating clear norms, we can align both teams.",
      distractors: [
        "While our European branch preferring egalitarian debates, the Asian office is hierarchical, so for align both teams we create norms.",
        "Whereas our European branch prefers egalitarian debates, the Asian hub is hierarchical, by to align both teams we must set rules.",
      ],
      explanation:
        "Replace temporal 'During' with contrastive 'Whereas', and replace Spanish transfer 'for + verb-ing' with instrumental 'by + verb-ing'.",
    },
    onlineThread: {
      channel: "video_call_chat",
      lines: [
        {
          speaker: "Sven (Stockholm Lead)",
          text: "I'm confused—during the call nobody objected to the Friday release, yet I just got three private messages from regional leads saying the timeline is unrealistic. Why wasn't this raised live?",
        },
      ],
      prompt:
        "Reply tactfully in the cross-functional chat to bridge high-context and low-context expectations without blaming either group, and propose one concrete async feedback norm.",
    },
    roleplay: {
      title: "Cross-Border Matrix Alignment & Psychological Safety Facilitation",
      partnerRole: "Regional Operations Director (Indian English)",
      situation:
        "You are facilitating an alignment call between regional hubs in Bengaluru, Madrid, and Santo Domingo after a disagreement over decision-making authority and feedback style.",
      learnerGoal:
        "Acknowledge divergent communication norms without stereotyping, contrast perspectives using 'whereas', and secure consensus on a shared global charter.",
      openingLine:
        "Thank you for convening this sync. Honestly, my team feels decisions are finalized in headquarters before our regional constraints are even heard, and the blunt Slack feedback has lowered morale.",
      scaffoldingChips: [
        "Whereas headquarters defaults to rapid public critique, we recognize that thoughtful pre-alignment builds stronger consensus.",
        "By establishing a 48-hour asynchronous review window, we can ensure every regional branch is represented.",
        "It is essential that psychological safety remain non-negotiable across all time zones.",
      ],
      goalCriteria: [
        "Validate regional concerns empathetically without becoming defensive",
        "Contrast differing communication styles neutrally using 'whereas' or 'while'",
        "Propose a concrete, inclusive cross-border governance mechanism",
      ],
      twistPrompt:
        "Push back lightly: ask how an asynchronous 48-hour review window won't slow down urgent client escalations that require same-day decisions.",
    },
    mediation: {
      sourceText:
        "Nota de retroalimentación regional (ES): 'El equipo de Latinoamérica valora la claridad técnica de la sede central, pero percibe que las decisiones se anuncian sin consulta previa. Sugerimos rotar los horarios de reunión y abrir comentarios escritos antes de aprobar cambios.'",
      targetAudience: "Global Executive Leadership Team (English)",
      prompt:
        "Mediate this Spanish regional feedback into a constructive 3-sentence English leadership brief preserving both appreciation and the two governance proposals.",
      competencyId: "EN.B2.MED.M4_SYNTHESIS",
    },
    fluencyPrompt:
      "Speak or write for 75 seconds explaining how you build psychological safety and clear decision norms across a multicultural, cross-border team.",
    shadowingPhrase:
      "By establishing shared communication norms early on, we can foster psychological safety across every regional hub.",
    shadowingIpa: "/baɪ ɪˈstæblɪʃɪŋ ʃeərd kəˌmjuːnɪˈkeɪʃən nɔːrmz ... ˌsaɪkəˈlɒdʒɪkəl ˈseɪfti/",
  },
  5: {
    dialogue: [
      {
        name: "Rachel",
        text: "Had our automated failover cluster not kicked in at 02:14 UTC, the payment outage would have affected every regional partner.",
      },
      {
        name: "Diego",
        text: "Agreed—containment held, and forensic logs confirm zero exfiltration of customer credentials. Legal recommends that the status advisory be published within thirty minutes.",
      },
      {
        name: "Rachel",
        text: "Good. Let's make sure the bulletin states verified facts transparently without speculating on root cause until engineering completes the post-mortem.",
      },
      {
        name: "Diego",
        text: "Understood. I'll insist that every client-facing lead use the approved remediation timeline so our messaging stays unified.",
      },
    ],
    gistQuestion:
      "What prevented the payment outage from spreading globally, and what communication discipline does Rachel enforce before the post-mortem finishes?",
    minimalPair: {
      targetWord: "breach",
      contrastWord: "bridge",
      ipaTarget: "/briːtʃ/",
      ipaContrast: "/brɪdʒ/",
      promptSentence: "Our security audit verified there was no unauthorized data breach.",
      articulatoryTip:
        "Hold the tense /iː/ vowel and voiceless final affricate /tʃ/ in 'breach' versus lax /ɪ/ and voiced /dʒ/ in 'bridge' so crisis terminology stays unambiguous.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        {
          speaker: "Incident Commander",
          text: "The governance board requires that all unpatched endpoints ___ isolated before service restoration.",
        },
        {
          speaker: "CTO",
          text: "___ our redundancy protocol not triggered automatically, recovery would have taken more than twelve hours.",
        },
      ],
      correctAnswers: ["be", "Had"],
      distractors: ["are", "If"],
      explanation:
        "The formal mandative subjunctive uses bare infinitive 'be' after 'requires that', and inverted third conditionals open with 'Had + subject + past participle'.",
    },
    errorSpot: {
      flawedText:
        "We recommend that the incident commander publishes an emergency update immediately, and if our backup wouldn't have activated, the downtime would have been catastrophic.",
      correctFix:
        "We recommend that the incident commander publish an emergency update immediately; had our backup not activated, the downtime would have been catastrophic.",
      distractors: [
        "We recommend that the incident commander to publish an update immediately; had not our backup activated, downtime was catastrophic.",
        "We recommend that the incident commander publishes an update immediately; had our backup not activated, the downtime would have been catastrophic.",
      ],
      explanation:
        "Use the bare infinitive ('publish') in the mandative subjunctive after 'recommend that', and form inverted third conditionals with 'Had + subject + not + past participle'.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        {
          speaker: "Support Escalation Lead (Tanya)",
          text: "P1 ALERT: Enterprise clients in two regions are seeing 503 checkout errors and tweeting about a possible hack. Engineering confirmed it's a misconfigured DNS certificate—NOT a security breach. Draft our 1st external status update ASAP!",
        },
      ],
      prompt:
        "Write a calm, transparent 4-sentence public incident status update distinguishing the verified technical cause from rumors, confirming data safety, and committing to the next update window.",
    },
    roleplay: {
      title: "Live Crisis Press Briefing & Stakeholder Assurance",
      partnerRole: "Investigative Tech Journalist (US English)",
      situation:
        "A two-hour service disruption hit your fintech platform during payroll processing. Engineering contained the issue and confirmed zero customer financial data was compromised.",
      learnerGoal:
        "Deliver calm, factual assurance, avoid speculation, deploy the mandative subjunctive for governance directives, and commit to transparent post-mortem milestones.",
      openingLine:
        "We're live—thousands of small businesses couldn't process payroll this morning, and rumors online point to ransomware. Can you confirm whether customer accounts were breached, and who is accountable?",
      scaffoldingChips: [
        "First, let me be unequivocal: forensic verification confirms zero unauthorized access to customer funds or records.",
        "Had our automated containment protocols not triggered immediately, the disruption would have been far broader.",
        "We have mandated that an independent post-mortem report be shared transparently within forty-eight hours.",
      ],
      goalCriteria: [
        "Address the rumor directly with verified, calm transparency",
        "Use formal crisis syntax (mandative subjunctive or inverted third conditional)",
        "Outline concrete remediation steps and a clear accountability timeline",
      ],
      twistPrompt:
        "Press harder: ask whether affected merchants will receive automatic SLA fee credits and challenge any vague reassurance.",
    },
    mediation: {
      sourceText:
        "Informe técnico de incidente (ES): 'A las 08:10 se detectó una saturación en el balanceador de carga tras una actualización rutinaria. Se revirtió el cambio en 22 minutos, no hubo pérdida de datos y el comité exige auditoría doble antes de futuros despliegues.'",
      targetAudience: "Enterprise Risk & Compliance Stakeholders (English)",
      prompt:
        "Mediate this Spanish engineering incident log into a formal 3-sentence English executive assurance summary covering cause, containment speed, data integrity, and preventive governance.",
      competencyId: "EN.B2.MED.M5_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver a measured 75-second crisis debrief addressing an unexpected operational outage—state confirmed facts, explain containment and root-cause verification, and outline two resilience upgrades.",
    shadowingPhrase:
      "We require that every remediation milestone be verified transparently before full production traffic resumes.",
    shadowingIpa: "/wi rɪˈkwaɪər ðæt ˈɛvri rɪˌmiːdiˈeɪʃən ˈmaɪlstoʊn bi ˈvɛrɪfaɪd trænsˈpærəntli/",
  },
  6: {
    dialogue: [
      {
        name: "Eleanor",
        text: "What transforms a technical conference talk into an enduring keynote is not a dense slide deck, but a human turning point the audience can immediately feel.",
      },
      {
        name: "Gabriel",
        text: "So instead of opening with our five-year revenue table, I should frame the paradigm shift first—through the story of a rural clinic that cut triage delays in half?",
      },
      {
        name: "Eleanor",
        text: "Precisely. Pair a clean Wh-cleft with a three-part cadence—clarity, courage, and collective execution—and let the pause carry the weight.",
      },
      {
        name: "Gabriel",
        text: "It was never a shortage of talent that held our region back, but a shortage of connected platforms. That antithesis lands much harder.",
      },
    ],
    gistQuestion:
      "What structural change does Eleanor advise for Gabriel's keynote opening, and which rhetorical devices make his closing line land with greater force?",
    minimalPair: {
      targetWord: "vision",
      contrastWord: "mission",
      ipaTarget: "/ˈvɪʒən/",
      ipaContrast: "/ˈmɪʃən/",
      promptSentence: "What unites this summit is a bold vision for equitable digital access.",
      articulatoryTip:
        "Vibrate the vocal folds smoothly on voiced /ʒ/ in 'vision' versus voiceless /ʃ/ in 'mission'—a subtle distinction that elevates keynote articulation.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        {
          speaker: "Keynote Speaker",
          text: "___ our industry needs today is not incremental compliance, but a bold reimagining of lifelong learning.",
        },
        {
          speaker: "Keynote Speaker",
          text: "It was through relentless curiosity—not sheer luck—___ this community built a lasting legacy.",
        },
      ],
      correctAnswers: ["What", "that"],
      distractors: ["That", "which"],
      explanation:
        "Wh-clefts open with 'What + clause + is...' to spotlight a core theme, while It-clefts use 'It was [focal phrase] that...' for dramatic contrast.",
    },
    errorSpot: {
      flawedText:
        "That we need today are not merely short-term slogans, and never before we have witnessed such an unprecedented catalyst for change.",
      correctFix:
        "What we need today are not merely short-term slogans, and never before have we witnessed such an unprecedented catalyst for change.",
      distractors: [
        "What we need today is not merely short-term slogans, and never before we have witnessed such unprecedented catalyst.",
        "Which we need today are not short-term slogans, and never before did we witnessed such an unprecedented catalyst.",
      ],
      explanation:
        "Use 'What' (never 'That') to launch a Wh-cleft, and invert the auxiliary ('have we witnessed') after fronted 'Never before'.",
    },
    onlineThread: {
      channel: "voice_note",
      lines: [
        {
          speaker: "Conference Producer (Naomi)",
          text: "Hey! Your keynote draft has great metrics, but the opening 45 seconds feel too corporate. Send me a punchier 4-sentence hook using a cleft sentence, a rhetorical triad, and an inspiring antithesis.",
        },
      ],
      prompt:
        "Compose a high-impact 4-sentence keynote opening hook that reframes a challenge into a transformative vision using cleft focus and rhythmic cadence.",
    },
    roleplay: {
      title: "International Conference Keynote Q&A & Vision Defense",
      partnerRole: "Summit Host & Live Audience Moderator (British English)",
      situation:
        "You have just delivered the opening keynote at a global innovation forum in London proposing a bold education-technology paradigm shift, and the host opens live Q&A.",
      learnerGoal:
        "Deploy cleft emphasis and antithesis naturally in spoken responses, connect visionary rhetoric to grounded impact, and leave the audience with a memorable closing line.",
      openingLine:
        "What an electric address! Before we go to the floor, skeptics always say lofty keynotes sound inspiring on stage yet stall in daily budgets. What actually turns a visionary slogan into an enduring legacy?",
      scaffoldingChips: [
        "What separates enduring transformation from passing hype is disciplined daily execution.",
        "It is not the scale of the budget that sparks a paradigm shift, but the alignment of the people behind it.",
        "Never before have we had the tools to pair local talent with global reach at this speed.",
      ],
      goalCriteria: [
        "Use at least one Wh-cleft or It-cleft to frame your core message",
        "Balance visionary inspiration with concrete, grounded evidence",
        "Close with rhythmic antithesis or a memorable triad",
      ],
      twistPrompt:
        "Bring in a sharp audience question from a public-school director asking how your vision empowers under-resourced communities rather than widening the digital divide.",
    },
    mediation: {
      sourceText:
        "Discurso de apertura original (ES): 'No vinimos a repetir modelos del siglo pasado; vinimos a demostrar que el talento caribeño y latinoamericano puede liderar la innovación global con rigor, empatía y propósito compartido.'",
      targetAudience: "Global Innovation Summit Audience (English)",
      prompt:
        "Adapt this Spanish keynote climax into an idiomatic, rhetorically resonant 3-sentence English stage passage preserving the antithesis and three-part rhythm.",
      competencyId: "EN.B2.MED.M6_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an inspiring 75-second keynote segment championing a transformative initiative—weave in a cleft sentence, a sharp antithesis, and deliberate rhetorical pacing.",
    shadowingPhrase:
      "What we need today is not merely incremental progress, but a complete reimagining of how talent thrives.",
    shadowingIpa: "/wɒt wi niːd təˈdeɪ ɪz nɒt ˈmɪəli ˌɪnkrəˈmɛntəl ˈprəʊɡrɛs ... ˌriːɪˈmædʒɪnɪŋ/",
  },
  7: {
    dialogue: [
      {
        name: "Dr. Patel",
        text: "The viral headline claims afternoon coffee doubles cognitive longevity, yet the actual peer-reviewed paper merely reports a modest correlation across one observational cohort.",
      },
      {
        name: "Hannah",
        text: "Exactly—it could be argued that socioeconomic factors and sleep quality acted as major confounding variables the journalists completely ignored.",
      },
      {
        name: "Dr. Patel",
        text: "To conclude that correlation implies causation from a non-randomized sample of ninety participants is fundamentally fallacious.",
      },
      {
        name: "Hannah",
        text: "Still, the underlying biomarker trend arguably warrants a larger double-blind trial to test reproducibility.",
      },
    ],
    gistQuestion:
      "Why do Dr. Patel and Hannah reject the viral headline's causal claim, and what measured scientific next step do they still endorse?",
    minimalPair: {
      targetWord: "bias",
      contrastWord: "buys",
      ipaTarget: "/ˈbaɪəs/",
      ipaContrast: "/baɪz/",
      promptSentence: "The methodology audit revealed significant selection bias in the survey.",
      articulatoryTip:
        "Articulate two clear syllables with a final voiceless /s/ in 'bi-as' (/ˈbaɪəs/) rather than compressing it into one-syllable voiced 'buys' (/baɪz/).",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        {
          speaker: "Peer Reviewer",
          text: "The longitudinal findings ___ to indicate a modest benefit, although confounding variables cannot yet be excluded.",
        },
        {
          speaker: "Lead Researcher",
          text: "Agreed—it could be ___ that larger multi-site cohorts are necessary before drawing clinical conclusions.",
        },
      ],
      correctAnswers: ["tend", "argued"],
      distractors: ["prove", "claiming"],
      explanation:
        "Academic hedging pairs 'tend to indicate' with impersonal passive framing ('it could be argued that') to signal precision without overclaiming certainty.",
    },
    errorSpot: {
      flawedText:
        "This small study definitely proves without doubt that the new app causes 100% higher test scores, so any skepticism is completely wrong.",
      correctFix:
        "While these preliminary findings tentatively suggest a positive correlation with test scores, larger controlled trials are warranted to rule out confounding variables.",
      distractors: [
        "This study is arguably proving 100% causation for test scores, although some people maybe disagreeing.",
        "It would appears that this small study proves causation definitely without needing reproducibility.",
      ],
      explanation:
        "Replace categorical overclaims ('definitely proves', 'completely wrong') with calibrated epistemic hedging ('tentatively suggest', 'warranted to rule out') suitable for scientific discourse.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        {
          speaker: "Editorial Desk (Claire)",
          text: "Our marketing intern drafted a blog headline saying: 'New Study Proves 10 Minutes of Audio Eliminates Accents Forever!' The cited paper only tracked 28 volunteers for 2 weeks with no control group. Please write an editorial fact-check note recommending a scientifically defensible revision.",
        },
      ],
      prompt:
        "Write a 4-sentence editorial critique identifying two methodological limitations, explaining why the claim is fallacious, and proposing an accurately hedged headline.",
    },
    roleplay: {
      title: "Live Science Fact-Check & Methodological Defense",
      partnerRole: "Broadcast Host (Australian English)",
      situation:
        "You are invited onto a science-and-policy broadcast to critique a viral media report that overstated an observational public-health study as definitive proof.",
      learnerGoal:
        "Distinguish correlation from causation clearly, highlight sample size and confounding variables, and model balanced academic hedging without sounding dismissive.",
      openingLine:
        "Everyone on social media is sharing this study claiming a single dietary supplement prevents burnout. Are we finally looking at a scientific breakthrough, or is the headline spinning the data?",
      scaffoldingChips: [
        "The empirical data tends to indicate an interesting association, though it does not establish causation.",
        "It could be argued that the sample size was insufficiently representative to support such sweeping headlines.",
        "Further peer-reviewed trials with independent reproducibility are warranted before changing public guidance.",
      ],
      goalCriteria: [
        "Use calibrated epistemic hedging rather than categorical assertions",
        "Identify at least two concrete methodological limits (e.g., sample size, confounding variables, reproducibility)",
        "Explain correlation vs. causation clearly for an informed public audience",
      ],
      twistPrompt:
        "Ask playfully whether excessive scientific hedging just confuses everyday listeners who want a simple yes-or-no answer—test how the learner defends intellectual rigor accessibly.",
    },
    mediation: {
      sourceText:
        "Resumen de evaluación metodológica (ES): 'El estudio publicado incluye 420 participantes en una sola ciudad y reporta una asociación estadísticamente significativa (p < 0.05), pero carece de grupo control aleatorizado. Los autores advierten que se requieren réplicas antes de extrapolar políticas nacionales.'",
      targetAudience: "International public-health editorial board (English)",
      prompt:
        "Mediate this Spanish methodological abstract into a precise 3-sentence English peer-review note balancing the observed statistical signal against its generalizability limits.",
      competencyId: "EN.B2.MED.M7_SYNTHESIS",
    },
    fluencyPrompt:
      "Speak or write continuously for 75 seconds evaluating a viral scientific or economic claim—dissect the methodology, expose one logical fallacy, and model precise epistemic hedging.",
    shadowingPhrase:
      "The empirical findings arguably suggest a meaningful correlation, although confounding variables warrant further peer-reviewed investigation.",
    shadowingIpa: "/ði ɪmˈpɪrɪkəl ˈfaɪndɪŋz ˈɑːɡjuəbli səˈdʒɛst ... kənˈfaʊndɪŋ ˈvɛəriəbəlz/",
  },
  8: {
    dialogue: [
      {
        name: "Vikram",
        text: "Having reviewed your commercial pitch, crisis debrief, and methodological critique, what stands out most is how seamlessly you shift register across stakeholders.",
      },
      {
        name: "Sofía",
        text: "Thank you, Vikram. Not only has this capstone sharpened my syntactic range, but it has also trained me to listen across global English accents without losing momentum.",
      },
      {
        name: "Vikram",
        text: "For your final panel question: if a board challenges both your financial projection and your ethical assumptions in the same minute, how do you anchor executive presence?",
      },
      {
        name: "Sofía",
        text: "What anchors authority under pressure is transparent evidence paired with calm cadence—conceding uncertainty where data ends while defending core principles unequivocally.",
      },
    ],
    gistQuestion:
      "Which cross-domain capability impresses Vikram most in Sofía's portfolio, and how does Sofía define executive presence under simultaneous boardroom challenges?",
    minimalPair: {
      targetWord: "presence",
      contrastWord: "presents",
      ipaTarget: "/ˈprɛzəns/",
      ipaContrast: "/ˈprɛzənts/",
      promptSentence: "Steady cadence and intellectual rigor project unmistakable executive presence.",
      articulatoryTip:
        "Release a smooth /ns/ ending in 'presence' (/ˈprɛzəns/) without inserting an intrusive /t/ stop that turns it into 'presents' (/ˈprɛzənts/).",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        {
          speaker: "Capstone Candidate",
          text: "___ synthesized quantitative metrics with cross-cultural feedback, I am ready to defend our multi-market strategy.",
        },
        {
          speaker: "Capstone Candidate",
          text: "What distinguishes resilient leadership ___ not perfection, but disciplined adaptation under uncertainty.",
        },
      ],
      correctAnswers: ["Having", "is"],
      distractors: ["Being", "are"],
      explanation:
        "Fronted 'Having + past participle' frames prior mastery concisely, and singular Wh-cleft subjects ('What distinguishes resilient leadership') take singular 'is'.",
    },
    errorSpot: {
      flawedText:
        "Having complete all eight modules, not only I can negotiate complex terms, but also I am defending scientific claims with total certainty without hedging.",
      correctFix:
        "Having completed all eight modules, not only can I negotiate complex terms, but I also evaluate scientific claims with calibrated rigor.",
      distractors: [
        "Having completed all eight modules, not only I can negotiate complex terms, but I also evaluate scientific claims with calibrated rigor.",
        "Completed all eight modules, not only can I negotiate complex terms, but also defend scientific claims with total certainty.",
      ],
      explanation:
        "Pair 'Having' with a past participle ('completed'), apply inversion after 'Not only' ('can I negotiate'), and demonstrate B2 scholarly nuance rather than unhedged certainty.",
    },
    onlineThread: {
      channel: "video_call_chat",
      lines: [
        {
          speaker: "Capstone Panel Chair (Meera)",
          text: "Before we open live oral defense, post your 4-sentence executive synthesis in the panel chat: connect one quantitative metric, one strategic risk, and one visionary commitment for next year.",
        },
      ],
      prompt:
        "Post a polished 4-sentence multi-domain capstone synthesis integrating participial framing, emphatic syntax, and calm executive authority.",
    },
    roleplay: {
      title: "B2 Capstone Multi-Stakeholder Executive Panel Defense",
      partnerRole: "Global Executive Assessment Chair (Indian English)",
      situation:
        "You are appearing before an international executive panel to defend a cross-border strategic initiative encompassing commercial terms, analytical ROI, crisis readiness, and public vision.",
      learnerGoal:
        "Orchestrate advanced B2 grammar organically (participial framing, clefts, inversion, hedging), handle multi-angle scrutiny fluently, and sustain commanding executive presence.",
      openingLine:
        "Welcome to your B2 Capstone Defense. You have three minutes to convince this global panel: why should we green-light your cross-border expansion when regional compliance costs are volatile and competitors are undercutting price?",
      scaffoldingChips: [
        "Having stress-tested our regional financial model, we project sustainable margin growth by Q3.",
        "Not only does our governance framework mitigate operational liability, but it also strengthens local trust.",
        "What sets this strategy apart is the convergence of empirical rigor and long-term human impact.",
      ],
      goalCriteria: [
        "Integrate at least two advanced B2 structures organically without sounding rehearsed",
        "Bridge commercial, analytical, and intercultural perspectives seamlessly",
        "Maintain poised, intelligible cadence during rapid cross-examination",
      ],
      twistPrompt:
        "Combine two pressures at once: question whether your data sample truly justifies the ROI forecast AND ask how you would respond publicly if an unexpected outage struck during launch week.",
    },
    mediation: {
      sourceText:
        "Resumen ejecutivo bilingüe (ES): 'Tras doce meses de expansión regional, la iniciativa integró equipos en cuatro países, elevó la retención institucional en un 19% y estableció protocolos auditables de respuesta ante crisis. El siguiente reto es escalar sin diluir la calidad pedagógica ni la cohesión intercultural.'",
      targetAudience: "Global Board of Directors (English)",
      prompt:
        "Mediate this Spanish capstone dossier into an authoritative 3-sentence English board briefing capturing proven impact, operational resilience, and the strategic scaling challenge.",
      competencyId: "EN.B2.MED.M8_SYNTHESIS",
    },
    fluencyPrompt:
      "Deliver an unscripted 75-second B2 Capstone defense articulating how your negotiation, analytical, rhetorical, and critical-reasoning skills prepare you for global professional leadership.",
    shadowingPhrase:
      "Having navigated complex negotiations and analytical critiques, not only have I expanded my fluency, but I also lead with genuine authority.",
    shadowingIpa: "/ˈhævɪŋ ˈnævɪɡeɪtɪd ˈkɒmplɛks nɪˌɡəʊʃiˈeɪʃənz ... liːd wɪð ˈdʒɛnjuɪn ɔːˈθɒrəti/",
  },
};

function buildB2LessonsForModule(moduleData: B2ModuleData): Lesson[] {
  const scenario = B2_AUTHORED_SCENARIOS[moduleData.order] ?? B2_AUTHORED_SCENARIOS[1]!;
  const accent = resolveB2AccentPreset(moduleData.order);
  const speakingRate = resolveCefrSpeakingRate("B2");
  const grammarSection = moduleData.grammarSection;

  const grammarText = grammarSection
    ? `### 📖 B2 Executive & Academic Grammar Focus: ${grammarSection.conceptTitle}\n\n` +
      `**Structural Formula:**\n\`${grammarSection.formula}\`\n\n` +
      `**Strategic Function:**\n${grammarSection.explanation}\n\n` +
      `**Forms Breakdown:**\n` +
      `• *Affirmative:* ${grammarSection.forms.affirmative}\n` +
      `• *Negative:* ${grammarSection.forms.negative}\n` +
      `• *Question / Inverted:* ${grammarSection.forms.question}\n\n` +
      `**💡 Spanish-to-English Contrastive Tip:**\n${grammarSection.l1TransferTip}\n\n` +
      `**Executive & Academic Examples:**\n` +
      grammarSection.examples.map((ex) => `• "${ex}"`).join("\n")
    : `### 📖 Grammar Focus: ${moduleData.title}\n\n**Key Pattern:** \`${moduleData.grammarStructures[0] ?? ""}\``;

  const modelDialogueText = scenario.dialogue.map((turn) => `${turn.name}: ${turn.text}`).join(" ");
  const vocabEntries = moduleData.vocabulary.slice(0, 5).map((term, idx) => ({
    term,
    meaning: `B2 high-precision executive/academic term #${idx + 1} for ${moduleData.title}`,
    example:
      moduleData.grammarSection?.examples[idx % (moduleData.grammarSection.examples.length || 1)] ??
      `${term} deployed in nuanced B2 professional discourse.`,
  }));

  // LESSON 1: Mission Hook + Multi-Speaker Listening + Grammar Focus + Cloze + Minimal-Pair + Shadowing Extension
  const lesson1Id = `b2-m${moduleData.order}-lesson-1`;
  const lesson1Blocks: ContentBlock[] = [
    {
      id: `${lesson1Id}-hook`,
      type: "text",
      order: 1,
      data: {
        text: `B2 Mission: ${moduleData.mission}\n\nExecutive Lexicon: ${moduleData.vocabulary.slice(0, 6).join(", ")}\nAccent Exposure: ${accent.accentLabel} at authentic B2 speed (${speakingRate}×)`,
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
          title: `Multi-Speaker Executive & Academic Exchange: ${moduleData.title}`,
          instructions:
            "Predict strategic arguments first, listen at natural B2 pace for gist without the transcript, then inspect syntactic framing, hedging, and pragmatic intonation.",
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
          cefr: "B2",
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before listening, predict two strategic arguments, concessions, or framing markers you expect in a B2 briefing on "${moduleData.title}".`,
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
          title: "Precision Syntax & Discourse Cloze",
          instructions:
            "Select the exact B2 connectors, auxiliaries, or framing forms in order to complete the executive exchange.",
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
          title: `Intelligibility Precision: "${scenario.minimalPair.targetWord}" vs. "${scenario.minimalPair.contrastWord}"`,
          instructions:
            "Sharpen auditory discrimination on high-stakes professional/academic contrasts for international intelligibility (never accent erasure).",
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
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.B2.PHON.INTELLIGIBILITY_PRECISION"],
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
          title: "A/B Executive Shadowing Extension",
          instructions:
            "Shadow the model line to train B2 clause-level cadence, contrastive stress, and diplomatic intonation.",
          prompt: scenario.shadowingPhrase,
          targetText: scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "B2",
          shadowingMode: true,
          ipaHint: scenario.shadowingIpa,
          l1TransferFocus: moduleData.phoneticTargets[0] ?? "Contrastive stress and clause-level cadence",
          minimumSeconds: 4,
          maximumSeconds: 40,
          evidencePurpose: "rehearsal",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: false,
        },
      },
    },
  ];

  // LESSON 2: Fix the Executive/Academic Message + CEFR ONLINE Thread + Bidirectional Voice AI Roleplay Extension
  const lesson2Id = `b2-m${moduleData.order}-lesson-2`;
  const lesson2Blocks: ContentBlock[] = [
    {
      id: `${lesson2Id}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `B2 Executive & Academic Interaction Lab: ${moduleData.title}\n\nProficient B2 communicators diagnose register and L1-transfer slips, navigate high-stakes online threads with diplomatic authority, and adapt live under unexpected scrutiny.`,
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
          title: "Fix the Executive/Academic Message",
          instructions:
            "Diagnose the grammatical, pragmatic, or L1-transfer flaw and select the calibrated B2 revision.",
          prompt: "Choose the most accurate, idiomatic B2 revision:",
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
          title: "CEFR Online Interaction: Executive / Academic Thread",
          instructions:
            "Respond with executive clarity, calibrated register, and decisive next steps suited to the channel.",
          prompt: scenario.onlineThread.prompt,
          channel: scenario.onlineThread.channel,
          dialogueLines: scenario.onlineThread.lines,
          explanation: "Saved to Core evidence under CEFR Companion Volume Online Interaction (ONLINE).",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), `EN.B2.ONLINE.M${moduleData.order}_THREAD`],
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
            "Optional Deep Dive Extension: engage in a bidirectional voice-first B2 simulation featuring an unscripted mid-conversation pressure twist.",
          cefr: "B2",
          language: "English",
          voiceLocale: accent.locale,
          autoPlayPartnerAudio: true,
          scenario: {
            role: scenario.roleplay.partnerRole,
            situation: scenario.roleplay.situation,
            learnerGoal: scenario.roleplay.learnerGoal,
            openingLine: scenario.roleplay.openingLine,
            minimumTurns: 3,
            maximumTurns: 6,
            scaffoldingChips: scenario.roleplay.scaffoldingChips,
            goalCriteria: scenario.roleplay.goalCriteria,
            twistPrompt: scenario.roleplay.twistPrompt,
          },
          correctionPolicy: "balanced",
          competencyIds: [...moduleData.competencyIds, `EN.B2.INTERACT.M${moduleData.order}_ROLEPLAY`],
          estimatedMinutes: 5,
          required: true,
        },
      },
    },
  ];

  // LESSON 3: CEFR Mediation (MED/PLURI) + 75s Timed Fluency Sprint + Can-Do Mastery Check + Create & Apply Extension
  const lesson3Id = `b2-m${moduleData.order}-lesson-3`;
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
          title: "CEFR Mediation & Strategic Synthesis (MED)",
          instructions:
            "Synthesize the core substance, nuance, and strategic intent from the Spanish source brief for your target English audience without literal word-for-word translation.",
          prompt: scenario.mediation.prompt,
          sourceLanguageText: scenario.mediation.sourceText,
          targetAudience: scenario.mediation.targetAudience,
          explanation:
            "Saved to Core evidence for CEFR Companion Volume Mediation (MED) and Pluricultural Competence (PLURI).",
          competencyIds: [scenario.mediation.competencyId, `EN.B2.PLURI.M${moduleData.order}_SYNTHESIS`],
          estimatedMinutes: 3,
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
          title: "75-Second B2 Extended Fluency Sprint",
          instructions:
            "Sustain cohesive executive/academic discourse for 75 seconds using nuanced connectors ('notwithstanding', 'whereas', 'provided that', 'arguably').",
          prompt: scenario.fluencyPrompt,
          timeLimitSeconds: 75,
          minimumWordCount: 45,
          explanation:
            "B2 timed fluency sprint recorded! Extended unscripted production builds automaticity across complex clauses.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.B2.FLUENCY.TIMED_SPRINT"],
          estimatedMinutes: 2,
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
          title: `B2 Can-Do Mastery Check: ${moduleData.title}`,
          instructions:
            "Select the communicative performance that reflects authentic upper-intermediate CEFR B2 autonomy.",
          prompt: `Which performance best demonstrates B2 mastery in "${moduleData.title}"?`,
          options: shuffleOptionsDeterministically(
            [
              masteryCorrect,
              "Deliver categorical claims from a rigid script while avoiding counter-questions or register adjustments.",
              "Translate Spanish executive idioms literally without adapting diplomatic nuance for international stakeholders.",
            ],
            `${lesson3Id}-quiz`,
          ),
          correctAnswers: [masteryCorrect],
          explanation:
            "CEFR B2 mastery unites syntactic nuance, diplomatic precision, cross-cultural mediation, and sustained spontaneous fluency.",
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
          title: `Create & Apply Portfolio: ${moduleData.createApplyTask.title}`,
          instructions:
            "Required spoken evidence: record a sustained B2 spoken portfolio artifact for Core evidence and Mind feedback. If offline or without a mic, queue it for retry—mastery stays pending until audio is evaluated.",
          prompt: moduleData.createApplyTask.prompt,
          targetText: moduleData.spokenPrompts[0] ?? scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "B2",
          l1TransferFocus: moduleData.phoneticTargets.join(" · "),
          minimumSeconds: 8,
          maximumSeconds: 150,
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
      title: `${moduleData.title}: Multi-Accent Discourse & Syntax`,
      summary: moduleData.mission,
      contentBlocks: lesson1Blocks,
      order: 1,
      estimatedMinutes: 12,
      cefrLevel: "B2",
      curriculumVersion: B2_CURRICULUM_VERSION,
      competencyIds: moduleData.competencyIds,
      canDoStatement: `I can follow natural-speed ${accent.accentLabel} discourse and deploy B2 syntactic precision for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 8,
      extensionBlockIds: [`${lesson1Id}-shadowing`],
    },
    {
      id: lesson2Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Message Repair, Online Thread & Voice Simulation`,
      summary: `Diagnose executive/academic register slips, lead CEFR online threads, and handle high-stakes B2 voice simulations with real-time twists.`,
      contentBlocks: lesson2Blocks,
      order: 2,
      estimatedMinutes: 12,
      cefrLevel: "B2",
      curriculumVersion: B2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, `EN.B2.ONLINE.M${moduleData.order}_THREAD`],
      canDoStatement: `I can calibrate executive register, resolve nuanced online threads, and negotiate spontaneously in ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 12,
      extensionBlockIds: [],
    },
    {
      id: lesson3Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Mediation, 75s Fluency Sprint & Portfolio`,
      summary: `Mediate bilingual executive/scientific briefs, sustain 75-second connected fluency, and record verified B2 portfolio evidence.`,
      contentBlocks: lesson3Blocks,
      order: 3,
      estimatedMinutes: 12,
      cefrLevel: "B2",
      curriculumVersion: B2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
      canDoStatement: `I can mediate complex bilingual takeaways and sustain 75-second analytical fluency in ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 12,
      extensionBlockIds: [],
    },
  ];
}

export function buildB2ProductionCurriculum(now: string = new Date().toISOString()): B2ProductionCurriculumBundle {
  const modules: Module[] = [];
  const lessons: Lesson[] = [];

  for (const modData of B2_MODULES_1_TO_8) {
    const modLessons = buildB2LessonsForModule(modData);
    lessons.push(...modLessons);
    modules.push({
      id: modData.id,
      courseId: B2_PRODUCTION_COURSE_ID,
      title: `Module ${modData.order}: ${modData.title}`,
      description: modData.mission,
      order: modData.order,
      lessonIds: modLessons.map((l) => l.id),
    });
  }

  const course: Course = {
    id: B2_PRODUCTION_COURSE_ID,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: "English B2 Fluency & Professional Communication",
    description:
      "Full authored CEFR B2 curriculum with 24 hybrid micro-lessons, global English accent rotation (en-US, en-GB, en-AU, en-IN), bidirectional voice roleplays with twists, CEFR mediation (MED) & online interaction (ONLINE), and 75-second fluency sprints.",
    subject: "english",
    level: "B2",
    curriculumVersion: B2_CURRICULUM_VERSION,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { course, modules, lessons };
}

export async function ensureB2ProductionCurriculumInFirestore(): Promise<B2ProductionCurriculumBundle> {
  const bundle = buildB2ProductionCurriculum();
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
