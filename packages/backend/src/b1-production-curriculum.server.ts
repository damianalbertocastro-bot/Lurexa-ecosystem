import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { B1_MODULES_1_TO_8, type B1ModuleData } from "./curriculum/b1/modules";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";
export const B1_PRODUCTION_COURSE_ID = "english-b1-independent-speaker";
export const B1_CURRICULUM_VERSION = "en-b1-v2.0";

export interface B1ProductionCurriculumBundle {
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

interface B1AuthoredModuleScenarios {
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

const B1_AUTHORED_SCENARIOS: Record<number, B1AuthoredModuleScenarios> = {
  1: {
    dialogue: [
      { name: "Hannah", text: "What was the turning point that changed how you handle pressure at work?" },
      { name: "Andrés", text: "While we were preparing for a major client launch in Santo Domingo, the main server suddenly went offline." },
      { name: "Hannah", text: "That must have been stressful! How did you recover?" },
      { name: "Andrés", text: "Not only did we restore the backup within twenty minutes, but it also taught me to stay calm and communicate transparently." },
    ],
    gistQuestion: "What interrupted Andrés's team during the launch, and what long-term lesson did he take away?",
    minimalPair: {
      targetWord: "worked",
      contrastWord: "work",
      ipaTarget: "/wɜːrkt/",
      ipaContrast: "/wɜːrk/",
      promptSentence: "We worked together while the storm was passing outside.",
      articulatoryTip: "Keep the final /kt/ cluster audible in 'worked' and reduce auxiliary 'was' to /wəz/ for natural B1 narrative rhythm.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Interviewer", text: "What happened ___ you were presenting your proposal?" },
        { speaker: "Candidate", text: "The projector failed, so I ___ to explain the roadmap from memory—and the client loved it." },
      ],
      correctAnswers: ["while", "decided"],
      distractors: ["during", "was deciding"],
      explanation: "Use 'while' before a continuous background action ('were presenting') and past simple ('decided') for the main narrative step.",
    },
    errorSpot: {
      flawedText: "While I drove to the airport, my phone was ringing and I was answering it immediately.",
      correctFix: "While I was driving to the airport, my phone rang and I answered it at a safe stop.",
      distractors: [
        "When I drove to the airport, my phone was ringing and answered.",
        "During I was driving, my phone rang and I was answering it.",
      ],
      explanation: "Use past continuous ('was driving') for the ongoing background and past simple ('rang', 'answered') for sudden punctual events.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Mentor (Claire)", text: "Hi! For Friday's mentoring roundtable, please share a brief paragraph about a challenge you overcame recently and what it taught you." },
      ],
      prompt: "Reply with a connected 4-sentence narrative combining past continuous background, a turning point, and a reflection.",
    },
    roleplay: {
      title: "Storytelling & Follow-Up Interview: A Turning Point",
      partnerRole: "Podcast Host (British English)",
      situation: "You are a guest on a career-growth podcast sharing an unexpected challenge that shaped your confidence.",
      learnerGoal: "Set the background scene, explain the turning point clearly, and reflect on why the experience mattered in the long run.",
      openingLine: "Welcome to the show! I'd love to hear about a moment that felt overwhelming at first, yet turned into a real turning point for you.",
      scaffoldingChips: [
        "At the time, I was working on a tight deadline when suddenly…",
        "In the long run, that experience taught me to…",
        "Looking back, what mattered most was…",
      ],
      goalCriteria: [
        "Set background context with past continuous",
        "Narrate the key turning point with past simple",
        "Explain the lasting impact or lesson learned",
      ],
      twistPrompt: "Ask the learner what they would advise someone going through that exact same stressful situation today.",
    },
    mediation: {
      sourceText: "Resumen de entrevista (ES): 'Durante el apagón de 2024, el equipo comunitario organizó un centro de carga solar en dos horas. Aunque al principio hubo confusión, aprendieron a coordinar turnos con calma.'",
      targetAudience: "International newsletter readers (English)",
      prompt: "Synthesize this Spanish community story into an engaging 3-sentence English highlight explaining what happened and why it mattered.",
      competencyId: "EN.B1.MED.SYNTHESIZE_NARRATIVE",
    },
    fluencyPrompt: "Speak or write continuously for 60 seconds about an unexpected obstacle you turned into a positive outcome.",
    shadowingPhrase: "While we were finalizing the launch, the power suddenly went out, yet we stayed calm and delivered.",
    shadowingIpa: "/waɪl wi wə ˈfaɪnəlaɪzɪŋ ðə lɔːntʃ ... ˈsʌdnli wɛnt aʊt/",
  },
  2: {
    dialogue: [
      { name: "Liam", text: "Wait—if I understand you correctly, you think we should delay the client demo until Thursday?" },
      { name: "Valeria", text: "Not necessarily delay the whole demo; I just think we might want to test the audio workflow first." },
      { name: "Liam", text: "Fair point! I see where you're coming from. Let's run a fifteen-minute rehearsal this afternoon." },
    ],
    gistQuestion: "How does Valeria clarify her suggestion without shutting down Liam's plan?",
    minimalPair: {
      targetWord: "thought",
      contrastWord: "taught",
      ipaTarget: "/θɔːt/",
      ipaContrast: "/tɔːt/",
      promptSentence: "I thought we agreed to clarify the agenda before sending it.",
      articulatoryTip: "Maintain interdental /θ/ in 'thought' and use gentle rising intonation on clarification checks so they sound diplomatic.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Colleague", text: "If I understand you ___, you prefer launching next week?" },
        { speaker: "You", text: "I see your point; ___, we should confirm the client's timeline first." },
      ],
      correctAnswers: ["correctly", "however"],
      distractors: ["actually", "besides"],
      explanation: "'If I understand you correctly' is a high-value B1 repair phrase, and 'however' signals tactful contrast.",
    },
    errorSpot: {
      flawedText: "You are wrong. It no can be a software problem—explain me why you did that.",
      correctFix: "I see your perspective, though it can't be a software bug—could you walk me through what happened?",
      distractors: [
        "You are mistaken. It can't be a bug—explain me immediately.",
        "I am disagree. It no can be software—tell me why.",
      ],
      explanation: "Replace blunt phrasing and Spanish transfer ('no can be', 'explain me') with diplomatic modals ('can't be') and collaborative repair.",
    },
    onlineThread: {
      channel: "video_call_chat",
      lines: [
        { speaker: "Project Peer (Devon)", text: "Wait, I thought you were presenting slides 4–6 tomorrow?! I didn't prepare those slides at all." },
      ],
      prompt: "De-escalate the misunderstanding calmly in chat, clarify what each of you owns, and suggest a quick compromise.",
    },
    roleplay: {
      title: "Conversational Repair & Tactful Disagreement",
      partnerRole: "Teammate with a Misunderstanding",
      situation: "Your teammate believes you promised to deliver a shared presentation alone by tomorrow morning.",
      learnerGoal: "Clarify the misunderstanding diplomatically, paraphrase their concern, and agree on a fair division of work.",
      openingLine: "Honestly, I'm a bit frustrated—I thought you were finishing the whole deck tonight so I didn't touch my section.",
      scaffoldingChips: [
        "If I understand you correctly, there was a mix-up about our sections.",
        "I see why you're stressed; however, let's split the remaining slides.",
        "Have you considered reviewing the draft together at 5 PM?",
      ],
      goalCriteria: [
        "Acknowledge the teammate's perspective with empathy",
        "Clarify or paraphrase the misunderstanding tactfully",
        "Propose a concrete compromise",
      ],
      twistPrompt: "Admit you have another meeting at 5 PM and ask if they can propose an alternative way to sync before tomorrow.",
    },
    mediation: {
      sourceText: "Mensaje de cliente (ES): 'No queremos cancelar el contrato, solo necesitamos respuestas más rápidas cuando hay cambios de horario para no confundir al equipo.'",
      targetAudience: "Operations manager (English speaker)",
      prompt: "Mediate this client feedback constructively in English so the manager hears both reassurance and the specific improvement needed.",
      competencyId: "EN.B1.MED.MEDIATE_CONFLICT_FEEDBACK",
    },
    fluencyPrompt: "Give tactful advice to a close friend who feels unheard by their team—suggest three diplomatic phrases they can use.",
    shadowingPhrase: "If I understand you correctly, you're concerned about the timeline—let's find a practical compromise.",
    shadowingIpa: "/ɪf aɪ ˌʌndərˈstænd ju kəˈrɛktli ... ˈpræktɪkəl ˈkɒmprəmaɪz/",
  },
  3: {
    dialogue: [
      { name: "Hiring Manager", text: "Tell me about an initiative you led that delivered measurable impact." },
      { name: "Gabriel", text: "Last year I redesigned our onboarding checklist, which cut response times by thirty percent. If we applied that same approach here, onboarding would scale much faster." },
      { name: "Hiring Manager", text: "Impressive. How would you negotiate scope if two departments requested urgent updates simultaneously?" },
    ],
    gistQuestion: "What achievement does Gabriel highlight, and what hypothetical question does the manager ask?",
    minimalPair: {
      targetWord: "budget",
      contrastWord: "gadget",
      ipaTarget: "/ˈbʌdʒɪt/",
      ipaContrast: "/ˈɡædʒɪt/",
      promptSentence: "If we prioritized automation, we would stay comfortably within budget.",
      articulatoryTip: "Distinguish bilabial /b/ from velar /ɡ/ and reduce 'would' cleanly in contractions ('we'd') for fluent B1 delivery.",
      l1ProfileId: "es-MX",
    },
    cloze: {
      lines: [
        { speaker: "Director", text: "If we ___ the delivery window by three days, would your team still hit quality targets?" },
        { speaker: "Lead", text: "Yes—provided that we ___ two QA engineers to the milestone." },
      ],
      correctAnswers: ["shortened", "assign"],
      distractors: ["would shorten", "assigned"],
      explanation: "In second conditionals, use past simple ('shortened') in the 'if' clause—never 'if we would shorten'.",
    },
    errorSpot: {
      flawedText: "If I would have more time, I will negotiate a better milestone for our initiative.",
      correctFix: "If I had more time, I would negotiate a more realistic milestone for our initiative.",
      distractors: [
        "If I have more time, I would negotiated a better milestone.",
        "If I would had more time, I would negotiate a milestone.",
      ],
      explanation: "Keep 'would' out of the 'if' clause: 'If + past simple, ... would + base verb'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Recruiter (Morgan)", text: "Hi! Following our interview, the team would like to move forward. Could you confirm your target start date, salary expectations, or any questions about remote flexibility?" },
      ],
      prompt: "Write a polished, diplomatic B1 email expressing enthusiasm, stating your availability, and negotiating one condition politely.",
    },
    roleplay: {
      title: "Negotiating Project Scope & Career Growth",
      partnerRole: "Department Director (Australian English)",
      situation: "You are discussing a promotion path and negotiating realistic scope for a high-visibility quarterly project.",
      learnerGoal: "Highlight one concrete accomplishment, use a conditional to evaluate trade-offs, and negotiate timeline or support.",
      openingLine: "Thanks for making time! We'd love you to lead the Q3 rollout—how would you approach it given your current projects?",
      scaffoldingChips: [
        "In my previous milestone, I improved workflow speed by…",
        "If we added one more week for testing, we would avoid rework.",
        "Could we clarify which deliverable is top priority?",
      ],
      goalCriteria: [
        "Cite a concrete past accomplishment",
        "Use a conditional to explain a trade-off",
        "Propose a specific scope or timeline agreement",
      ],
      twistPrompt: "Say the executive sponsor wants a preview demo five days earlier and ask how you'd adjust scope rather than sacrificing quality.",
    },
    mediation: {
      sourceText: "Notas de reunión (ES): 'El cliente aprueba el presupuesto de $12,000 siempre que entreguemos el prototipo el 15 de junio y capacitemos a tres supervisores locales.'",
      targetAudience: "Remote product team in Toronto (English)",
      prompt: "Relay the approved budget and two key conditions clearly in an English Slack/email brief.",
      competencyId: "EN.B1.MED.RELAY_NEGOTIATION_TERMS",
    },
    fluencyPrompt: "Pitch your strongest professional achievement and explain where you want your career to grow over the next two years.",
    shadowingPhrase: "If we prioritized the core milestone first, we'd deliver stronger results without burning out the team.",
    shadowingIpa: "/ɪf wi praɪˈɔːrətaɪzd ðə kɔːr ˈmaɪlstoʊn fɜːrst/",
  },
  4: {
    dialogue: [
      { name: "Reporter", text: "That viral post claims remote work lowers productivity by forty percent—do you buy it?" },
      { name: "Analyst", text: "Not really. Before sharing statistics, I always verify the primary source and check for sampling bias." },
      { name: "Reporter", text: "Good catch—the article only surveyed one small company, not the whole industry." },
    ],
    gistQuestion: "Why is the analyst skeptical of the viral productivity claim?",
    minimalPair: {
      targetWord: "fact",
      contrastWord: "fast",
      ipaTarget: "/fækt/",
      ipaContrast: "/fæst/",
      promptSentence: "Check every fact against a credible source before reposting.",
      articulatoryTip: "Articulate both consonants in the final /-kt/ cluster of 'fact' so it stays distinct from 'fast' or 'fat'.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        { speaker: "Editor", text: "That headline sounds dramatic—did you ___ the original study?" },
        { speaker: "Writer", text: "Yes, the sample size was tiny, so the claim shows clear ___." },
      ],
      correctAnswers: ["verify", "bias"],
      distractors: ["invent", "bonus"],
      explanation: "'Verify' means checking accuracy against primary evidence, and 'bias' indicates skewed framing or sampling.",
    },
    errorSpot: {
      flawedText: "According with this viral video, all people believes fake news because they don't verify nothing.",
      correctFix: "According to this report, many people trust misleading posts when they don't verify any primary sources.",
      distractors: [
        "According with this report, all people believe fake news without verifying nothing.",
        "According to this video, everybody don't verify nothing.",
      ],
      explanation: "Use 'According to' (not 'according with') and avoid double negatives ('don't verify any', not 'don't verify nothing').",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "Study Group Member", text: "Whoa, look at this post saying AI will eliminate every bilingual job next year! Should we share it in our class channel?" },
      ],
      prompt: "Reply diplomatically with two critical-thinking questions to verify the claim before sharing it.",
    },
    roleplay: {
      title: "Evaluating a Viral Claim in a Team Briefing",
      partnerRole: "Marketing Colleague",
      situation: "Your colleague wants to cite an unverified social-media statistic in a client pitch deck.",
      learnerGoal: "Question the claim politely, ask for credible evidence, and suggest a trustworthy alternative framing.",
      openingLine: "I found a viral infographic that says ninety percent of buyers only read two-line ads—should we put it on slide two?",
      scaffoldingChips: [
        "Before we include it, let's verify the primary source.",
        "It's an eye-catching claim, although the data might have sampling bias.",
        "What if we cite an independent industry report instead?",
      ],
      goalCriteria: [
        "Express constructive skepticism politely",
        "Mention evidence, source credibility, or bias",
        "Suggest a verified alternative",
      ],
      twistPrompt: "Push back mildly saying 'everyone is sharing it online!' so the learner defends evidence-based communication calmly.",
    },
    mediation: {
      sourceText: "Resumen de estudio (ES): 'Una encuesta de 2025 a 1,200 estudiantes encontró que quienes combinan audio con práctica oral activa retienen 40% más vocabulario que quienes solo leen listas.'",
      targetAudience: "English-speaking parents & educators",
      prompt: "Summarize the key finding accurately in English without exaggerating beyond what the sample actually shows.",
      competencyId: "EN.B1.MED.SUMMARIZE_EVIDENCE",
    },
    fluencyPrompt: "Explain your personal checklist for spotting misinformation or clickbait online and give one recent example.",
    shadowingPhrase: "Before sharing a dramatic statistic, verify the primary source and check for hidden bias.",
    shadowingIpa: "/bɪˈfɔːr ˈʃɛrɪŋ ə drəˈmætɪk stəˈtɪstɪk ... ˈbaɪəs/",
  },
  5: {
    dialogue: [
      { name: "Priya", text: "When you visited London, what cultural habit surprised you most compared to the Caribbean?" },
      { name: "Mateo", text: "People queue so quietly and apologize even when someone else bumps into them! In the Dominican Republic, our hospitality is much warmer and louder." },
      { name: "Priya", text: "I love how noticing those customs helps you adapt without losing your own identity." },
    ],
    gistQuestion: "What cultural contrast does Mateo notice between London and the Dominican Republic?",
    minimalPair: {
      targetWord: "custom",
      contrastWord: "costume",
      ipaTarget: "/ˈkʌstəm/",
      ipaContrast: "/ˈkɒstjuːm/",
      promptSentence: "Greeting everyone warmly is an important local custom.",
      articulatoryTip: "Notice the stressed vowel /ʌ/ in 'custom' (tradition) vs. /ɒ/ + /juː/ in 'costume' (outfit)—a classic Spanish-English distinction.",
      l1ProfileId: "es-PR",
    },
    cloze: {
      lines: [
        { speaker: "Guide", text: "In many countries, it is ___ to greet elders first before sitting down." },
        { speaker: "Traveler", text: "Good to know! Understanding local ___ helps avoid accidental misunderstandings." },
      ],
      correctAnswers: ["customary", "etiquette"],
      distractors: ["costume", "ticket"],
      explanation: "'Customary' means expected by tradition, and 'etiquette' refers to polite social conventions.",
    },
    errorSpot: {
      flawedText: "In my country it is a very important costume to offer coffee when visitors arrive.",
      correctFix: "In my country it is a cherished custom to offer coffee whenever guests arrive.",
      distractors: [
        "In my country is a costume offering coffee when visitors arrive.",
        "In my country it is very costume to give coffee to guests.",
      ],
      explanation: "Use 'custom' (tradition/habit) rather than 'costume' (disguise/outfit), and include dummy subject 'it'.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "International Colleague (Kenji)", text: "I'm visiting Santo Domingo for the first time next month for a conference! Any etiquette tips on greetings, punctuality, or dining?" },
      ],
      prompt: "Write a warm, pluricultural guide sharing 3 practical tips while comparing local hospitality with international business norms.",
    },
    roleplay: {
      title: "Intercultural Exchange: Navigating Global Etiquette",
      partnerRole: "International Visitor (Global English)",
      situation: "You are welcoming an international colleague to the Caribbean and comparing workplace & social etiquette.",
      learnerGoal: "Explain a local cultural custom clearly, compare it respectfully with another culture, and answer follow-up questions.",
      openingLine: "I'm so excited to visit your city! What should I know about local greetings and hospitality so I make a great first impression?",
      scaffoldingChips: [
        "In Dominican culture, warm greetings really set the tone.",
        "Compared to more formal settings, people here value personal connection.",
        "How is workplace etiquette different in your country?",
      ],
      goalCriteria: [
        "Describe a local custom or etiquette norm clearly",
        "Make a respectful intercultural comparison",
        "Show curiosity about the partner's cultural perspective",
      ],
      twistPrompt: "Ask whether arriving ten minutes late to a dinner invitation vs. a business meeting sends different signals.",
    },
    mediation: {
      sourceText: "Guía cultural (ES): 'En una comida familiar caribeña, rechazar comida sin probar puede verse distante; agradece con una sonrisa y pide una porción pequeña si estás lleno.'",
      targetAudience: "British colleague attending a Dominican family dinner",
      prompt: "Mediate this cultural tip in friendly English so your British colleague feels comfortable and respectful.",
      competencyId: "EN.B1.PLURI.MEDIATE_INTERCULTURAL_NORM",
    },
    fluencyPrompt: "Compare one social or workplace custom from your home culture with another country—explain what travelers should appreciate about both.",
    shadowingPhrase: "Understanding local etiquette builds mutual respect without erasing your own cultural identity.",
    shadowingIpa: "/ˌʌndərˈstændɪŋ ˈloʊkəl ˈɛtɪkɛt bɪldz ˈmjuːtʃuəl rɪˈspɛkt/",
  },
  6: {
    dialogue: [
      { name: "Coach", text: "You've been pulling ten-hour days all month—aren't you worried about burnout?" },
      { name: "Daniela", text: "I was feeling drained, so I started taking a twenty-minute walk at lunch and turning off notifications after eight." },
      { name: "Coach", text: "Small sustainable habits beat extreme routines every time." },
    ],
    gistQuestion: "What two boundaries did Daniela set to protect her energy and prevent burnout?",
    minimalPair: {
      targetWord: "rest",
      contrastWord: "less",
      ipaTarget: "/rɛst/",
      ipaContrast: "/lɛs/",
      promptSentence: "Consistent rest gives you better endurance than pushing nonstop.",
      articulatoryTip: "Start 'rest' with a rounded English /ɹ/ (tongue pulled slightly back without tapping) and crisp final /-st/.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Friend", text: "How do you avoid ___ during exam season?" },
        { speaker: "Student", text: "I practice five minutes of ___ and protect seven hours of sleep." },
      ],
      correctAnswers: ["burnout", "mindfulness"],
      distractors: ["checkout", "carelessness"],
      explanation: "'Burnout' describes chronic exhaustion from overwork, while 'mindfulness' is intentional present-moment focus.",
    },
    errorSpot: {
      flawedText: "I am doing exercise since three months for to avoid stress and have more health.",
      correctFix: "I have been exercising for three months to reduce stress and improve my health.",
      distractors: [
        "I am exercising for three months for avoid stress.",
        "I exercise since three months to having more health.",
      ],
      explanation: "Use present perfect continuous ('have been exercising') + 'for' + duration, and infinitive of purpose ('to reduce', not 'for to').",
    },
    onlineThread: {
      channel: "voice_note",
      lines: [
        { speaker: "Wellness Group Host", text: "Weekly check-in! What is one realistic wellness habit that helped your focus this week, and what was your biggest obstacle?" },
      ],
      prompt: "Share a realistic B1 update naming one habit that worked, one challenge, and what you'll adjust next week.",
    },
    roleplay: {
      title: "Coaching a Peer Through Work-Life Burnout",
      partnerRole: "Overworked Colleague",
      situation: "Your colleague has been working late every night and asks how you maintain steady energy.",
      learnerGoal: "Show empathy, share one personal habit using present perfect continuous, and suggest realistic boundaries.",
      openingLine: "I'm completely exhausted—I've been answering emails at midnight all week and still feel behind. How do you stay sane?",
      scaffoldingChips: [
        "It sounds like you're close to burnout—I've been there too.",
        "I've been taking short screen breaks for the past two months.",
        "What's one boundary you could test starting tomorrow?",
      ],
      goalCriteria: [
        "Respond with empathy to the colleague's stress",
        "Describe a sustainable wellness habit clearly",
        "Recommend one realistic boundary or adjustment",
      ],
      twistPrompt: "Say 'My manager might think I'm not committed if I log off at 6 PM' so the learner helps frame healthy boundaries professionally.",
    },
    mediation: {
      sourceText: "Recomendación de salud laboral (ES): 'Tomar pausas activas de 5 minutos cada 90 minutos mejora la concentración y reduce la fatiga visual en jornadas remotas.'",
      targetAudience: "Remote international team channel",
      prompt: "Share this practical wellness recommendation in clear, motivating English for your remote teammates.",
      competencyId: "EN.B1.MED.RELAY_WELLNESS_GUIDANCE",
    },
    fluencyPrompt: "Discuss what sustainable personal balance looks like for busy learners or professionals—give concrete examples.",
    shadowingPhrase: "I've been protecting my evening rest for two months, and my focus has noticeably improved.",
    shadowingIpa: "/aɪv bɪn prəˈtɛktɪŋ maɪ ˈiːvnɪŋ rɛst/",
  },
  7: {
    dialogue: [
      { name: "Organizer", text: "Our neighborhood park needs better lighting and recycling stations. How can we get local residents involved?" },
      { name: "Rosa", text: "If we partner with two schools and publish a clear action plan, neighbors will see real impact instead of empty promises." },
      { name: "Organizer", text: "Love that—practical transparency builds civic trust fast." },
    ],
    gistQuestion: "What strategy does Rosa suggest for building neighborhood participation?",
    minimalPair: {
      targetWord: "vote",
      contrastWord: "boat",
      ipaTarget: "/voʊt/",
      ipaContrast: "/boʊt/",
      promptSentence: "Local residents can vote on which public infrastructure project comes first.",
      articulatoryTip: "Produce a voiced labiodental /v/ (top teeth on lower lip) for 'vote' to keep it distinct from bilabial /b/ in 'boat'.",
      l1ProfileId: "es-CO",
    },
    cloze: {
      lines: [
        { speaker: "Council Lead", text: "Which local ___ upgrade would help commuters most?" },
        { speaker: "Resident", text: "I strongly ___ for safer sidewalks and reliable evening lighting." },
      ],
      correctAnswers: ["infrastructure", "advocate"],
      distractors: ["furniture", "hesitate"],
      explanation: "'Infrastructure' refers to shared public systems (roads, transit, utilities), and 'advocate for' means publicly supporting a solution.",
    },
    errorSpot: {
      flawedText: "The government must to fix the streets because the people is tired of traffic.",
      correctFix: "Local leaders must improve public transit because residents are frustrated with daily traffic.",
      distractors: [
        "The government must to improving streets because people is tired.",
        "Leaders should to fix traffic because residents is frustrated.",
      ],
      explanation: "Never place 'to' after modal 'must' ('must improve'), and remember 'people/residents' take plural verb 'are'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Community Board", text: "Open Call: Submit a 3–4 sentence proposal for a community improvement project in your neighborhood and explain who benefits most." },
      ],
      prompt: "Write a persuasive, structured B1 community proposal naming the problem, solution, and expected community benefit.",
    },
    roleplay: {
      title: "Proposing a Local Community Initiative",
      partnerRole: "City Council Coordinator (US English)",
      situation: "You are presenting a grassroots neighborhood improvement idea (e.g., youth English club, park lighting, or recycling) for a small community grant.",
      learnerGoal: "Identify a clear community problem, explain a feasible solution, and justify its long-term impact.",
      openingLine: "Welcome to our community grant session! What local issue is your proposal addressing, and why does it matter right now?",
      scaffoldingChips: [
        "Our neighborhood urgently needs better access to…",
        "If we launch a pilot with local volunteers, we can…",
        "In the long run, this benefits both families and small businesses.",
      ],
      goalCriteria: [
        "Define a specific local challenge",
        "Propose an actionable, realistic solution",
        "Justify community impact with reasons",
      ],
      twistPrompt: "Mention that the grant budget was just cut by 25% and ask how you would scale down Phase 1 while keeping the core impact.",
    },
    mediation: {
      sourceText: "Acta vecinal (ES): 'Los vecinos priorizan reparar el drenaje pluvial de la Calle Duarte antes de la temporada ciclónica y solicitan reuniones mensuales abiertas.'",
      targetAudience: "International NGO partner (English)",
      prompt: "Relay the neighborhood's top priority and accountability request clearly in English.",
      competencyId: "EN.B1.MED.RELAY_CIVIC_PRIORITIES",
    },
    fluencyPrompt: "Advocate for one realistic improvement in your city or school—explain the cause, your solution, and how citizens can help.",
    shadowingPhrase: "If we invest in sustainable neighborhood infrastructure, both commuters and local businesses thrive.",
    shadowingIpa: "/ɪf wi ɪnˈvɛst ɪn səˈsteɪnəbl ˈneɪbərhʊd ˈɪnfrəstrʌktʃər/",
  },
  8: {
    dialogue: [
      { name: "Panelist", text: "You've navigated interviews, intercultural teamwork, and mediation across B1—what changed most in your English?" },
      { name: "Learner", text: "I stopped translating every sentence from Spanish. Now I paraphrase when I forget a word and keep the conversation flowing." },
      { name: "Panelist", text: "That's the exact hallmark of an independent B1 speaker ready for B2 fluency." },
    ],
    gistQuestion: "What communication strategy signals that the learner has reached B1 independence?",
    minimalPair: {
      targetWord: "clear",
      contrastWord: "career",
      ipaTarget: "/klɪər/",
      ipaContrast: "/kəˈrɪər/",
      promptSentence: "Clear communication opens doors across every international career.",
      articulatoryTip: "Keep 'clear' as one crisp syllable (/klɪər/) and stress the second syllable of 'career' (/kəˈrɪər/).",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Moderator", text: "When you forget an exact word mid-sentence, how do you stay ___?" },
        { speaker: "Speaker", text: "I quickly ___ the idea in simpler words so the listener never loses my point." },
      ],
      correctAnswers: ["autonomous", "paraphrase"],
      distractors: ["anonymous", "memorize"],
      explanation: "Independent B1 speakers use paraphrasing and circumlocution to sustain real-time communication smoothly.",
    },
    errorSpot: {
      flawedText: "Despite of the challenges, I am agree that practicing speaking made me more better.",
      correctFix: "Despite the challenges, I agree that regular speaking practice made me much more confident.",
      distractors: [
        "Despite of challenges, I agree that speaking made me more better.",
        "In spite the challenges, I am agree it made me better.",
      ],
      explanation: "Use 'Despite' (without 'of'), 'I agree' (without 'am'), and 'much better / more confident' (no double comparative 'more better').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "International Partner", text: "Congratulations on reaching your B1 Capstone! Please send a concise executive summary introducing your background, one problem you solved this year, and your next learning goal." },
      ],
      prompt: "Write a polished 4–5 sentence B1 capstone message connecting past achievements, present strengths, and future goals.",
    },
    roleplay: {
      title: "B1 Capstone: Autonomous Professional & Intercultural Panel",
      partnerRole: "International Program Evaluator (British English)",
      situation: "You are completing your B1 oral defense—discussing an experience, defending an opinion with evidence, and repairing a follow-up misunderstanding.",
      learnerGoal: "Sustain an independent multi-turn discussion, justify your viewpoint with concrete reasons, and handle an unscripted twist smoothly.",
      openingLine: "Welcome to your B1 Independent Speaker Capstone! Tell me about a goal you achieved recently and one obstacle you had to negotiate along the way.",
      scaffoldingChips: [
        "One major milestone I'm proud of is…",
        "If I had to summarize the key takeaway, I'd say…",
        "Let me clarify what I mean with a quick example…",
      ],
      goalCriteria: [
        "Narrate a connected personal or professional experience",
        "Justify an opinion with evidence or reasoning",
        "Respond calmly and autonomously to a follow-up twist",
      ],
      twistPrompt: "Challenge one assumption politely ('Some people argue self-study alone is enough—why do you think live interaction still matters?') to test spontaneous B1 argumentation.",
    },
    mediation: {
      sourceText: "Resumen bilingüe (ES): 'El programa piloto demostró que los estudiantes que practican 10 minutos diarios de conversación guiada + mediación alcanzan autonomía B1 dos veces más rápido.'",
      targetAudience: "International scholarship committee (English)",
      prompt: "Mediate these pilot results into a persuasive 3-sentence English takeaway for the committee.",
      competencyId: "EN.B1.MED.CAPSTONE_SYNTHESIS",
    },
    fluencyPrompt: "Deliver a 60-second autonomous capstone summary: what can you do independently in English today, and what real-world challenge will you tackle next?",
    shadowingPhrase: "Even when I don't know an exact word, I paraphrase smoothly and keep the conversation moving.",
    shadowingIpa: "/ˈiːvən wɛn aɪ doʊnt noʊ ən ɪɡˈzækt wɜːrd ... ˈpærəfreɪz ˈsmuːðli/",
  },
};

function buildB1LessonsForModule(moduleData: B1ModuleData): Lesson[] {
  const scenario = B1_AUTHORED_SCENARIOS[moduleData.order] ?? B1_AUTHORED_SCENARIOS[1]!;
  const accent = resolveAccentPresetForCefr("B1", moduleData.order - 1);
  const speakingRate = resolveCefrSpeakingRate("B1");
  const grammarSection = moduleData.grammarSection;

  const grammarText = grammarSection
    ? `### 📖 B1 Discourse & Grammar Focus: ${grammarSection.conceptTitle}\n\n` +
      `**Formula:**\n\`${grammarSection.formula}\`\n\n` +
      `**Communicative Function:**\n${grammarSection.explanation}\n\n` +
      `**Patterns in Action:**\n` +
      `• *Affirmative:* ${grammarSection.forms.affirmative}\n` +
      `• *Negative:* ${grammarSection.forms.negative}\n` +
      `• *Question:* ${grammarSection.forms.question}\n\n` +
      `**💡 Spanish-to-English Contrastive Tip:**\n${grammarSection.l1TransferTip}\n\n` +
      `**Authentic Examples:**\n` +
      grammarSection.examples.map((ex) => `• "${ex}"`).join("\n")
    : `### 📖 Grammar Focus: ${moduleData.title}\n\n**Key Pattern:** \`${moduleData.grammarStructures[0] ?? ""}\``;

  const modelDialogueText = scenario.dialogue.map((turn) => `${turn.name}: ${turn.text}`).join(" ");
  const vocabEntries = moduleData.vocabulary.slice(0, 5).map((term, idx) => ({
    term,
    meaning: `B1 high-utility discourse expression #${idx + 1} for ${moduleData.title}`,
    example: moduleData.grammarSection?.examples[idx % (moduleData.grammarSection.examples.length || 1)] ?? `${term} in connected B1 discourse.`,
  }));

  // LESSON 1: Multi-Accent Authentic Listening + Discourse Cloze + Minimal-Pair + Shadowing
  const lesson1Id = `b1-m${moduleData.order}-lesson-1`;
  const lesson1Blocks: ContentBlock[] = [
    {
      id: `${lesson1Id}-hook`,
      type: "text",
      order: 1,
      data: {
        text: `B1 Mission: ${moduleData.mission}\n\nDiscourse Lexicon: ${moduleData.vocabulary.slice(0, 6).join(", ")}\nAccent Exposure: ${accent.accentLabel} at natural B1 speed (1.0×)`,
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
          title: `Authentic Multi-Accent Dialogue: ${moduleData.title}`,
          instructions: "Predict first, listen at natural 1.0× pace for gist without reading, then use Pass 2 & Pass 3 to notice connected speech and discourse markers.",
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
          cefr: "B1",
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before listening, predict two arguments, connectors, or reactions you expect in a B1 exchange about "${moduleData.title}".`,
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
          title: "Connected Discourse Cloze",
          instructions: "Select the exact B1 connectors and verb forms in order to complete the natural exchange.",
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
          title: `Perceptual Precision: "${scenario.minimalPair.targetWord}" vs. "${scenario.minimalPair.contrastWord}"`,
          instructions: "Train your ear on high-impact intelligibility contrasts at natural speaking speed.",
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
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.B1.PHON.CONNECTED_PRECISION"],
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
          title: "A/B Connected-Speech Shadowing Extension",
          instructions: "Shadow the model sentence to practice B1 rhythm, weak forms, and clause-level intonation.",
          prompt: scenario.shadowingPhrase,
          targetText: scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "B1",
          shadowingMode: true,
          ipaHint: scenario.shadowingIpa,
          l1TransferFocus: moduleData.phoneticTargets[0] ?? "Weak forms and natural clause intonation",
          minimumSeconds: 4,
          maximumSeconds: 35,
          evidencePurpose: "rehearsal",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: false,
        },
      },
    },
  ];

  // LESSON 2: Pragmatic Repair + CEFR ONLINE Thread + Spontaneous Voice AI Roleplay with Twist
  const lesson2Id = `b1-m${moduleData.order}-lesson-2`;
  const lesson2Blocks: ContentBlock[] = [
    {
      id: `${lesson2Id}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `B1 Spontaneous Interaction Lab: ${moduleData.title}\n\nIndependent B1 speakers repair misunderstandings, adjust register online, and handle unexpected follow-up questions in real time.`,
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
          title: "Fix the Message: Register & L1 Transfer Repair",
          instructions: "Repair both grammatical accuracy and diplomatic tone in this realistic B1 message.",
          prompt: "Choose the most accurate, natural B1 repair:",
          flawedText: scenario.errorSpot.flawedText,
          options: shuffleOptionsDeterministically(
            [scenario.errorSpot.correctFix, ...scenario.errorSpot.distractors],
            `${lesson2Id}-error`,
          ),
          correctAnswers: [scenario.errorSpot.correctFix],
          explanation: scenario.errorSpot.explanation,
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 2,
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
          title: "CEFR Online Interaction: Workplace / Community Thread",
          instructions: "Respond with appropriate register, clear structure, and proactive next steps.",
          prompt: scenario.onlineThread.prompt,
          channel: scenario.onlineThread.channel,
          dialogueLines: scenario.onlineThread.lines,
          explanation: "Saved to Core evidence under CEFR Companion Volume Online Interaction (ONLINE).",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), `EN.B1.ONLINE.M${moduleData.order}_THREAD`],
          estimatedMinutes: 3,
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
          instructions: "Engage in a spontaneous voice-first roleplay. Expect an unscripted mid-conversation twist to test authentic B1 adaptability!",
          cefr: "B1",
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
          competencyIds: [...moduleData.competencyIds, `EN.B1.INTERACT.M${moduleData.order}_ROLEPLAY`],
          estimatedMinutes: 5,
          required: true,
        },
      },
    },
  ];

  // LESSON 3: CEFR Mediation (MED/PLURI) + 60s Timed Fluency Sprint + Create & Apply Portfolio
  const lesson3Id = `b1-m${moduleData.order}-lesson-3`;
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
          title: "CEFR Mediation & Synthesis (MED)",
          instructions: "Synthesize the key facts, nuance, and purpose from the source note for your target English audience without copying word-for-word.",
          prompt: scenario.mediation.prompt,
          sourceLanguageText: scenario.mediation.sourceText,
          targetAudience: scenario.mediation.targetAudience,
          explanation: "Saved to Core evidence for CEFR Companion Volume Mediation (MED) and Pluricultural Competence (PLURI).",
          competencyIds: [scenario.mediation.competencyId, `EN.B1.PLURI.M${moduleData.order}_SYNTHESIS`],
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
          title: "60-Second Independent Fluency Sprint",
          instructions: "Keep ideas flowing smoothly for 60 seconds using discourse connectors ('however', 'in the long run', 'for example').",
          prompt: scenario.fluencyPrompt,
          timeLimitSeconds: 60,
          minimumWordCount: 30,
          explanation: "B1 timed fluency sprint recorded! Sustained unscripted flow strengthens automatic discourse control.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.B1.FLUENCY.TIMED_SPRINT"],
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
          title: `B1 Independent Can-Do Check: ${moduleData.title}`,
          instructions: "Select the communicative behavior that reflects independent CEFR B1 control.",
          prompt: `Which performance best demonstrates B1 autonomy in "${moduleData.title}"?`,
          options: shuffleOptionsDeterministically(
            [
              masteryCorrect,
              "Read a memorized script word-for-word and stop whenever an unexpected question arises.",
              "Translate Spanish idioms literally without checking whether the listener understood.",
            ],
            `${lesson3Id}-quiz`,
          ),
          correctAnswers: [masteryCorrect],
          explanation: "B1 independence centers on sustained connected discourse, spontaneous repair, and adapting meaning to real listeners.",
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
          instructions: "Required spoken evidence: record a sustained B1 spoken performance for your verified Can-Do portfolio. If offline or without a mic, queue it for retry—mastery stays pending until audio is evaluated.",
          prompt: moduleData.createApplyTask.prompt,
          targetText: moduleData.spokenPrompts[0] ?? scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "B1",
          l1TransferFocus: moduleData.phoneticTargets.join(" · "),
          minimumSeconds: 6,
          maximumSeconds: 120,
          evidencePurpose: "performance",
          competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
  ];

  return [
    {
      id: lesson1Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Multi-Accent Discourse & Precision`,
      summary: moduleData.mission,
      contentBlocks: lesson1Blocks,
      order: 1,
      estimatedMinutes: 12,
      cefrLevel: "B1",
      curriculumVersion: B1_CURRICULUM_VERSION,
      competencyIds: moduleData.competencyIds,
      canDoStatement: `I can follow natural-speed ${accent.accentLabel} discourse and use B1 structures for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 8,
      extensionBlockIds: [`${lesson1Id}-shadowing`],
    },
    {
      id: lesson2Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Repair, Online Triage & Voice Roleplay`,
      summary: `Practice register repair, workplace/community online interaction, and unscripted B1 voice roleplay with real-world twists.`,
      contentBlocks: lesson2Blocks,
      order: 2,
      estimatedMinutes: 11,
      cefrLevel: "B1",
      curriculumVersion: B1_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, `EN.B1.ONLINE.M${moduleData.order}_THREAD`],
      canDoStatement: `I can manage spontaneous discussions, clarify misunderstandings, and respond appropriately online for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 11,
      extensionBlockIds: [],
    },
    {
      id: lesson3Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Mediation, Fluency Sprint & Portfolio`,
      summary: `Synthesize information across languages/audiences, sustain 60s spoken flow, and log verified B1 portfolio evidence.`,
      contentBlocks: lesson3Blocks,
      order: 3,
      estimatedMinutes: 12,
      cefrLevel: "B1",
      curriculumVersion: B1_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
      canDoStatement: `I can mediate complex takeaways for another audience and speak with sustained B1 fluency on ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 12,
      extensionBlockIds: [],
    },
  ];
}

export function buildB1ProductionCurriculum(now: string = new Date().toISOString()): B1ProductionCurriculumBundle {
  const modules: Module[] = [];
  const lessons: Lesson[] = [];

  for (const modData of B1_MODULES_1_TO_8) {
    const modLessons = buildB1LessonsForModule(modData);
    lessons.push(...modLessons);
    modules.push({
      id: modData.id,
      courseId: B1_PRODUCTION_COURSE_ID,
      title: `Module ${modData.order}: ${modData.title}`,
      description: modData.mission,
      order: modData.order,
      lessonIds: modLessons.map((l) => l.id),
    });
  }

  const course: Course = {
    id: B1_PRODUCTION_COURSE_ID,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: "English B1 Independent Speaker",
    description:
      "Full authored CEFR B1 curriculum with 24 hybrid micro-lessons, global English accent rotation (US, UK, AU, Caribbean), spontaneous voice roleplays with twists, CEFR mediation (MED) & online interaction (ONLINE), and timed fluency sprints.",
    subject: "english",
    level: "B1",
    curriculumVersion: B1_CURRICULUM_VERSION,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { course, modules, lessons };
}

export async function ensureB1ProductionCurriculumInFirestore(): Promise<B1ProductionCurriculumBundle> {
  const bundle = buildB1ProductionCurriculum();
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
