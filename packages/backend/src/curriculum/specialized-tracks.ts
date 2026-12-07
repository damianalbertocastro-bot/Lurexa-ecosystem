import type { CefrLevel } from "@lurexa/types";

export type CareerTrackIndustryCode =
  | "BPO"
  | "HOSPITALITY"
  | "SOFTWARE_TECH"
  | "REMOTE_OPS_SALES";

export interface TrackVocabularyItem {
  term: string;
  meaning: string;
  example: string;
  falseFriendNote?: string;
}

export interface TrackDialogueTurn {
  speaker: string;
  text: string;
}

export interface TrackMinimalPair {
  wordA: string;
  wordB: string;
  ipaA: string;
  ipaB: string;
  contrastFeature: string;
  tip: string;
  audioSentence: string;
}

export interface TrackWorkplaceReading {
  channel: "ticket" | "email" | "slack" | "pr_diff" | "folio" | "crm_note";
  sender: string;
  subject: string;
  body: string;
  question: string;
  options: [string, string, string];
  correctAnswer: string;
  explanation: string;
}

export interface TrackAsyncTask {
  channel: "email" | "chat" | "ticket" | "slack";
  incomingSender: string;
  incomingMessage: string;
  instructions: string;
  prompt: string;
}

export interface RolePlayScenario {
  id: string;
  title: string;
  setting: string;
  roles: string[];
  objectives: string[];
  evaluationCriteria: string[];
  openingLine: string;
  twistPrompt: string;
}

export interface TrackReadinessQuestion {
  id: string;
  prompt: string;
  options: [string, string, string];
  correctAnswer: string;
  competencyId: string;
  explanation: string;
}

export interface SanitizedTrackReadinessQuestion {
  id: string;
  prompt: string;
  options: string[];
  competencyId: string;
}

export interface SpecializedModule {
  id: string;
  order: number;
  title: string;
  mission: string;
  competencyIds: string[];
  vocabulary: string[];
  vocabularyItems: TrackVocabularyItem[];
  grammarStructures: string[];
  phoneticTargets: string[];
  dialogueTurns: TrackDialogueTurn[];
  minimalPair: TrackMinimalPair;
  workplaceReading: TrackWorkplaceReading;
  asyncTask: TrackAsyncTask;
  spokenPrompts: string[];
  rolePlayScenarios: RolePlayScenario[];
  createApplyTask: {
    title: string;
    prompt: string;
    stage: "CREATE_APPLY";
  };
}

export interface SpecializedIndustryTrack {
  id: string;
  slug: string;
  legacySlugs: string[];
  industryCode: CareerTrackIndustryCode;
  title: string;
  titleEs: string;
  description: string;
  targetIndustry: string;
  minimumCefrLevel: "A1" | "A2" | "B1" | "B2";
  targetCefrLevel: "A2" | "B1" | "B2" | "C1";
  estimatedHours: number;
  careerOutcome: string;
  readinessCheck: TrackReadinessQuestion[];
  modules: SpecializedModule[];
}

export interface CareerTrackRoadmapPreview {
  id: string;
  slug: string;
  title: string;
  titleEs: string;
  targetIndustry: string;
  minimumCefrLevel: "A2" | "B1";
  targetCefrLevel: "B1" | "B2";
  description: string;
  plannedModulesCount: number;
  wave: "Wave 2";
  status: "coming_soon";
}

export const CAREER_TRACK_ROADMAP_PREVIEWS: CareerTrackRoadmapPreview[] = [
  {
    id: "roadmap-healthcare-medical-tourism",
    slug: "career-healthcare-medical-tourism",
    title: "Bilingual Healthcare, Medical Tourism & Telehealth Support",
    titleEs: "Inglés para Salud Bilingüe, Turismo Médico y Telemedicina",
    targetIndustry: "Healthcare & Medical Tourism",
    minimumCefrLevel: "B1",
    targetCefrLevel: "B2",
    description:
      "Patient intake, appointment triage, dental and surgical tourism coordination, HIPAA-safe communication, and US insurance verification for bilingual clinics across LATAM.",
    plannedModulesCount: 6,
    wave: "Wave 2",
    status: "coming_soon",
  },
  {
    id: "roadmap-logistics-supply-chain",
    slug: "career-logistics-supply-chain",
    title: "Global Logistics, Supply Chain & Free-Zone Trade",
    titleEs: "Inglés para Logística Global, Cadena de Suministro y Zonas Francas",
    targetIndustry: "Logistics & Free-Zone Trade",
    minimumCefrLevel: "A2",
    targetCefrLevel: "B1",
    description:
      "Cross-border freight dispatch, customs clearance notices, bill-of-lading verification, warehouse SLA alerts, and vendor escalation for Caribbean and LATAM trade hubs.",
    plannedModulesCount: 6,
    wave: "Wave 2",
    status: "coming_soon",
  },
];

const CEFR_RANK: Record<string, number> = {
  PRE_A1: 0,
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

// ============================================================================
// TRACK 1: BPO, CUSTOMER EXPERIENCE (CX) & TECH SUPPORT (A2 -> B1)
// ============================================================================
const BPO_CALL_CENTER_TRACK: SpecializedIndustryTrack = {
  id: "track-bpo-call-center",
  slug: "career-bpo-cx-support",
  legacySlugs: [
    "bpo-call-center-english-do",
    "bpo-call-center-english",
    "dominican-bpo-call-center-english",
  ],
  industryCode: "BPO",
  title: "BPO, Customer Experience & Tech Support",
  titleEs: "Inglés para BPO, CX y Soporte Técnico",
  description:
    "High-intelligibility phone, chat, and escalation English for nearshore customer experience, billing, and Tier-1/2 technical support teams across the Caribbean and LATAM.",
  targetIndustry: "BPO & Customer Experience",
  minimumCefrLevel: "A2",
  targetCefrLevel: "B1",
  estimatedHours: 14,
  careerOutcome:
    "Pass live QA call audits, cut repeat-call handle time, and move from Tier-1 agent into Tier-2 Escalations or QA Coaching.",
  readinessCheck: [
    {
      id: "bpo-rc-1",
      prompt: "A caller sounds stressed about a double charge. What is the clearest, most empathetic opening?",
      options: [
        "I completely understand how frustrating a double charge is. Let me verify your account so we can sort this out right away.",
        "Wait a moment, I am going to attend your problem after you tell me your code.",
        "No problem, calm down and tell me why you have a double charge.",
      ],
      correctAnswer:
        "I completely understand how frustrating a double charge is. Let me verify your account so we can sort this out right away.",
      competencyId: "EN.A2.PRAG.PROFESSIONAL_TONE",
      explanation: "Acknowledging emotion first and stating a clear action builds immediate trust (and avoids the false friend 'attend' for 'atender').",
    },
    {
      id: "bpo-rc-2",
      prompt: "You need 90 seconds to check a billing log. Which hold phrasing follows professional QA standards?",
      options: [
        "May I place you on a brief two-minute hold while I review your billing ledger?",
        "Stay in the line, I come back soon.",
        "Hold on, I put you muted now.",
      ],
      correctAnswer: "May I place you on a brief two-minute hold while I review your billing ledger?",
      competencyId: "EN.A2.SPEAK.MANAGE_CALL_FLOW",
      explanation: "Always ask permission, give a clear time expectation, and explain why the hold helps the customer.",
    },
    {
      id: "bpo-rc-3",
      prompt: "Which sentence accurately guides a caller through a router restart?",
      options: [
        "First, unplug the power cable for thirty seconds, then plug it back in and wait for the green light.",
        "First, disconnect the cable and after wait thirty seconds for the light is green.",
        "You have to unplugging the router and restart it before thirty seconds.",
      ],
      correctAnswer:
        "First, unplug the power cable for thirty seconds, then plug it back in and wait for the green light.",
      competencyId: "EN.A2.SPEAK.GIVE_INSTRUCTIONS",
      explanation: "Clear imperative verbs plus sequence markers ('First... then...') prevent listener overload on voice calls.",
    },
    {
      id: "bpo-rc-4",
      prompt: "How should you pronounce confirmation digits like '13' vs '30' on a noisy phone line?",
      options: [
        "Stress the second syllable in 'thir-TEEN' and clearly distinguish 'THIR-ty' (or spell 'one-three').",
        "Speak faster so the customer does not lose focus on the numbers.",
        "Drop the final consonants so the digits flow together smoothly.",
      ],
      correctAnswer:
        "Stress the second syllable in 'thir-TEEN' and clearly distinguish 'THIR-ty' (or spell 'one-three').",
      competencyId: "EN.A2.PHON.BPO_M2",
      explanation: "Syllable stress and digit-by-digit confirmation ('one-three') prevent costly billing and verification errors.",
    },
  ],
  modules: [
    {
      id: "bpo-mod-1",
      order: 1,
      title: "Call Opening, Empathy & Omnichannel Greeting",
      mission: "Deliver warm, intelligible call openings that establish trust in the first fifteen seconds.",
      competencyIds: ["EN.A2.SPEAK.CUSTOMER_GREETING", "EN.A2.VOCAB.BPO_BASICS", "EN.A2.PRAG.PROFESSIONAL_TONE"],
      vocabulary: ["assist", "billing cycle", "service ticket", "inquiry", "account holder", "SLA"],
      vocabularyItems: [
        {
          term: "assist",
          meaning: "To help a customer resolve a request professionally.",
          example: "Thank you for calling CaribeCloud Support. How may I assist you today?",
          falseFriendNote: "Avoid using 'attend' for Spanish 'atender' — use 'assist' or 'help' instead.",
        },
        {
          term: "billing cycle",
          meaning: "The recurring monthly period covered by an invoice.",
          example: "Your current billing cycle closes on the fifteenth of every month.",
        },
        {
          term: "service ticket",
          meaning: "A tracked case record logged in the CRM for follow-up.",
          example: "I have opened service ticket 4821 so our billing team can track your credit.",
        },
        {
          term: "inquiry",
          meaning: "A customer question or request for account information.",
          example: "I can handle your billing inquiry right here on this call.",
        },
        {
          term: "account holder",
          meaning: "The authorized person whose name is registered on the account.",
          example: "May I confirm whether you are the primary account holder?",
        },
      ],
      grammarStructures: [
        "Thank you for calling CaribeCloud Support. My name is Camila — how may I assist you today?",
        "I completely understand why that looks concerning. Let me check your account right away.",
        "Could I please have your full name and the email address on file?",
      ],
      phoneticTargets: [
        "Clear syllable-final /s/ release in plurals and third-person verbs ('accounts', 'tickets', 'helps') for phone intelligibility",
        "Steady word stress on 'as-SIST', 'in-QUI-ry', and company names",
        "Warm rising-falling intonation during greetings so callers hear confidence rather than haste",
      ],
      dialogueTurns: [
        {
          speaker: "Camila (CX Agent)",
          text: "Thank you for calling CaribeCloud Support. My name is Camila. How may I assist you today?",
        },
        {
          speaker: "David (Caller)",
          text: "Hi Camila. My business invoice shows two charges for the same billing cycle, and I need it fixed before Friday.",
        },
        {
          speaker: "Camila (CX Agent)",
          text: "I completely understand why you want that resolved quickly, David. I would be happy to review your charges right now.",
        },
        {
          speaker: "Camila (CX Agent)",
          text: "May I start with the email address on your account so I can pull up your service tickets?",
        },
      ],
      minimalPair: {
        wordA: "tickets",
        wordB: "ticket",
        ipaA: "/ˈtɪkɪts/",
        ipaB: "/ˈtɪkɪt/",
        contrastFeature: "Final /s/ morphological clarity in plurals",
        tip: "Keep gentle airflow through the final /ts/ release so callers clearly hear whether you are referencing one ticket or multiple open tickets.",
        audioSentence: "I see two open tickets on your billing account today.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Zendesk Queue — Priority Billing",
        subject: "Ticket #4821: Duplicate April Charge on Business Plan",
        body: "Customer David Morales (Pro Team Plan) reports two $89 charges dated April 2. Account is in good standing. Policy: verify primary email before disclosing invoice details; never promise an instant refund until Ledger status shows 'Settled'.",
        question: "According to the ticket note and policy, what must you do first when David calls?",
        options: [
          "Acknowledge his concern and verify his primary account email before sharing invoice details.",
          "Immediately promise that the $89 refund will hit his bank within one hour.",
          "Transfer him straight to Tier-2 without opening his billing profile.",
        ],
        correctAnswer:
          "Acknowledge his concern and verify his primary account email before sharing invoice details.",
        explanation: "Policy requires identity verification before sharing billing details and prohibits promising unverified refund timelines.",
      },
      asyncTask: {
        channel: "ticket",
        incomingSender: "David Morales (Customer)",
        incomingMessage:
          "Hello, I noticed two $89 charges on my April billing statement. Can someone check this before Friday?",
        instructions:
          "Write a 2–3 sentence empathetic ticket reply acknowledging the inquiry, confirming you opened a billing review, and requesting his account verification email.",
        prompt: "Draft your first-response support ticket reply to David Morales using 'assist' and 'billing cycle'.",
      },
      spokenPrompts: [
        "Deliver a warm 15-second call opening for CaribeCloud Support.",
        "Acknowledge a caller's billing concern with empathy before asking for their name.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-1",
          title: "Duplicate Charge Opening Call",
          setting: "Incoming phone support call at CaribeCloud BPO.",
          roles: ["CX Agent", "Concerned Business Caller"],
          objectives: [
            "Deliver a clear, warm greeting with your name",
            "Acknowledge the caller's billing concern empathetically",
            "Ask politely for the email address on file to verify the account",
          ],
          evaluationCriteria: ["Clear final /s/ articulation", "Empathetic tone", "Logical call control"],
          openingLine:
            "Hi! I just checked my bank statement and your company charged me twice this month. Can you fix this right now?",
          twistPrompt:
            "Ask the agent if they can just look it up by your first name because you don't have your invoice number handy.",
        },
      ],
      createApplyTask: {
        title: "Live QA Call Opening Recording",
        prompt:
          "Record a 30-second professional call opening for CaribeCloud Support: greet the caller warmly, validate their concern about a billing inquiry, and smoothly request their verification details.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "bpo-mod-2",
      order: 2,
      title: "Account Verification, Numbers & Security Compliance",
      mission: "Verify customer identity accurately under strict compliance while keeping numbers and letters crystal clear.",
      competencyIds: ["EN.A2.LISTEN.VERIFY_INFO", "EN.A2.SPEAK.ASK_SECURITY_Q", "EN.A2.VOCAB.SECURITY"],
      vocabulary: ["verification", "passcode", "last four digits", "date of birth", "authorization", "zip code"],
      vocabularyItems: [
        {
          term: "verification",
          meaning: "Confirming a caller's identity before accessing or modifying sensitive data.",
          example: "For your account security, I need to complete a quick two-step verification.",
        },
        {
          term: "last four digits",
          meaning: "The final four numbers of a card, phone, or ID used for compliance checks.",
          example: "Could you confirm the last four digits of the card on file?",
        },
        {
          term: "passcode",
          meaning: "A temporary numeric code sent by SMS or email to confirm ownership.",
          example: "I have just sent a six-digit passcode to your mobile number.",
        },
        {
          term: "authorization",
          meaning: "Official permission recorded on the account to perform a restricted action.",
          example: "Only the primary holder has authorization to update the payout bank.",
        },
        {
          term: "zip code",
          meaning: "The five-digit US postal code linked to a customer's billing address.",
          example: "Could you please verify the five-digit billing zip code?",
        },
      ],
      grammarStructures: [
        "For your security, could you please confirm your date of birth and billing zip code?",
        "Let me repeat that back to be sure: that is one-three, thirteen, correct?",
        "I appreciate your patience — these checks protect your account from unauthorized changes.",
      ],
      phoneticTargets: [
        "Stress contrast between '-teen' and '-ty' numbers (thir-TEEN vs THIR-ty, fif-TEEN vs FIF-ty)",
        "Clear NATO phonetic spelling (Alpha, Bravo, Charlie) for ambiguous letters like B/V and M/N",
        "Calm, reassuring intonation when explaining why security checks are mandatory",
      ],
      dialogueTurns: [
        {
          speaker: "Mateo (Security Agent)",
          text: "Before I unlock your card, I need to complete a quick security verification. Could you confirm your date of birth?",
        },
        {
          speaker: "Hannah (Customer)",
          text: "Sure, it is May thirteenth, nineteen ninety-two. And my zip code is three-three-one-three-zero.",
        },
        {
          speaker: "Mateo (Security Agent)",
          text: "Thank you. Just to double-check, that is May thir-TEENth — one-three — and zip code ending in THIR-ty, three-zero?",
        },
        {
          speaker: "Hannah (Customer)",
          text: "Yes, exactly right. Thanks for double-checking.",
        },
      ],
      minimalPair: {
        wordA: "thirteen",
        wordB: "thirty",
        ipaA: "/ˌθɜːrˈtiːn/",
        ipaB: "/ˈθɜːrti/",
        contrastFeature: "Syllable stress & final /n/ clarity in teens vs. tens",
        tip: "Hold and raise pitch on the second syllable '-TEEN' with a clear final /n/, versus strong first-syllable stress on 'THIR-ty'.",
        audioSentence: "Please confirm whether your billing date is the thirteenth or the thirtieth.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Compliance & Fraud Desk",
        subject: "SOP-204: Handling Failed Primary Verification",
        body: "If a caller fails two security questions, agents must NOT hint at the correct answer or reveal partial digits. Offer one alternative verification path (SMS one-time passcode to the registered phone) or politely direct the caller to verify via the mobile app.",
        question: "What should an agent do if a caller gives the wrong billing zip code twice?",
        options: [
          "Do not reveal hints; offer a one-time SMS passcode to their registered mobile number instead.",
          "Read the first three digits of their zip code so they can remember the rest.",
          "Unlock the account anyway if their voice sounds calm and honest.",
        ],
        correctAnswer:
          "Do not reveal hints; offer a one-time SMS passcode to their registered mobile number instead.",
        explanation: "Compliance rules strictly prohibit giving hints or partial PII during failed verification.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "Hannah Brooks (Live Chat)",
        incomingMessage:
          "Why do you need my zip code and an SMS code? I just want to update my shipping address quickly!",
        instructions:
          "Write a calm, polite chat response explaining why two-step verification protects her account and asking her to enter the six-digit passcode sent to her phone.",
        prompt: "Reply to Hannah Brooks in live chat reassuring her about account security and guiding her next step.",
      },
      spokenPrompts: [
        "Ask a caller to verify their date of birth and the last four digits of their card.",
        "Politely explain why you cannot bypass security verification even for a quick request.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-2",
          title: "Fraud Alert Identity Verification",
          setting: "Nearshore banking support line handling a locked debit card.",
          roles: ["Security Agent", "Impatient Cardholder"],
          objectives: [
            "Request 2 verification details politely",
            "Read back numbers clearly (distinguishing teens vs. tens)",
            "Explain the security benefit calmly if the caller pushes back",
          ],
          evaluationCriteria: ["Clear number enunciation", "Strict compliance", "Calm reassurance"],
          openingLine:
            "My card just got declined at the grocery store! Unlock it right now — I don't have time for twenty questions.",
          twistPrompt:
            "Give a zip code that sounds unclear ('33115' vs '33150') and ask why the bank has to verify you every time.",
        },
      ],
      createApplyTask: {
        title: "Compliance Verification Walkthrough",
        prompt:
          "Record a 40-second audio guiding a caller through two security questions, repeating back a number clearly using digit-by-digit confirmation, and sending a one-time passcode.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "bpo-mod-3",
      order: 3,
      title: "Technical Troubleshooting & Step-by-Step Resolution",
      mission: "Guide non-technical callers through clear step-by-step troubleshooting without jargon or overwhelm.",
      competencyIds: ["EN.A2.SPEAK.GIVE_INSTRUCTIONS", "EN.A2.LISTEN.IDENTIFY_ISSUE", "EN.A2.VOCAB.TROUBLESHOOTING"],
      vocabulary: ["troubleshoot", "unplug", "restart", "error message", "cache", "firmware"],
      vocabularyItems: [
        {
          term: "troubleshoot",
          meaning: "To identify and solve a technical problem step by step.",
          example: "Let's troubleshoot your Wi-Fi connection together — it will only take three minutes.",
        },
        {
          term: "unplug",
          meaning: "To remove a power cord completely from the wall outlet.",
          example: "Please unplug the modem power cord and count slowly to thirty.",
        },
        {
          term: "error message",
          meaning: "The exact code or warning text displayed on a user's screen.",
          example: "Could you read the exact error message shown in the red banner?",
        },
        {
          term: "cache",
          meaning: "Temporary files stored by a browser or app that can cause stale errors.",
          example: "Clearing your browser cache usually resolves login loops right away.",
        },
        {
          term: "restart",
          meaning: "To power a device completely off and turn it back on.",
          example: "After we save those settings, let's restart the router once.",
        },
      ],
      grammarStructures: [
        "First, let's check the power light on the front of your router.",
        "Have you already tried restarting the modem or clearing your browser cache?",
        "Take your time — let me know as soon as the status light turns solid green.",
      ],
      phoneticTargets: [
        "Clear past-tense -ed endings (/t/ in 'checked', /d/ in 'logged', /ɪd/ in 'restarted')",
        "Measured pacing with brief pauses between sequential steps",
        "Crisp onset /s/ clusters in 'screen', 'settings', 'status' without inserting an extra front vowel",
      ],
      dialogueTurns: [
        {
          speaker: "Luis (Tech Support)",
          text: "I see your line dropped twenty minutes ago. Let's troubleshoot this together step by step.",
        },
        {
          speaker: "Rachel (Customer)",
          text: "Okay, I'm standing next to the router. The internet light is blinking orange.",
        },
        {
          speaker: "Luis (Tech Support)",
          text: "Great, that helps a lot. First, unplug the black power cable from the back and wait thirty seconds.",
        },
        {
          speaker: "Luis (Tech Support)",
          text: "Then plug it back in and tell me when the status light turns solid green.",
        },
      ],
      minimalPair: {
        wordA: "checked",
        wordB: "check",
        ipaA: "/tʃekt/",
        ipaB: "/tʃek/",
        contrastFeature: "Past-tense -ed cluster clarity (/kt/)",
        tip: "Release the final /t/ lightly after /k/ so callers clearly distinguish what you already checked versus what you need them to check next.",
        audioSentence: "I already checked your router logs from this morning.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "ISP Diagnostics Console",
        subject: "Line Signal Alert — Account #77310",
        body: "Modem uptime: 48 days. Packet loss: 14%. Downstream SNR nominal. Recommended Tier-1 path: (1) confirm coax cable is hand-tight, (2) power-cycle modem 30s, (3) test speed on Ethernet before dispatching a field technician.",
        question: "Before dispatching a field technician for Account #77310, what must the agent verify?",
        options: [
          "Confirm the coax cable is tight, power-cycle the modem for 30 seconds, and run a wired speed check.",
          "Immediately schedule a technician because uptime is 48 days.",
          "Ask the customer to buy a new laptop because packet loss is 14%.",
        ],
        correctAnswer:
          "Confirm the coax cable is tight, power-cycle the modem for 30 seconds, and run a wired speed check.",
        explanation: "The diagnostic SOP requires ruling out loose cabling and stale modem memory before costly technician dispatches.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Rachel Green (Customer)",
        incomingMessage:
          "The app keeps kicking me back to the login screen whenever I try to download my invoice. What should I do?",
        instructions:
          "Write a clear 3-step numbered troubleshooting email telling Rachel how to clear browser cache, sign back in, and share any error message if it persists.",
        prompt: "Write a concise, jargon-free troubleshooting email reply to Rachel.",
      },
      spokenPrompts: [
        "Guide a caller through resetting their password in three clear steps.",
        "Ask a customer to read an error message aloud while pacing patiently.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-3",
          title: "Router Power-Cycle & Diagnostics",
          setting: "Fiber ISP Tier-1 Technical Support line.",
          roles: ["Tech Support Agent", "Non-Technical Home Customer"],
          objectives: [
            "Confirm which indicator lights are blinking",
            "Guide a 30-second power-cycle clearly without jargon",
            "Verify connection recovery calmly",
          ],
          evaluationCriteria: ["Clear step sequencing", "Patient pacing", "Zero confusing jargon"],
          openingLine:
            "My Wi-Fi just died in the middle of my son's class and there are three wires back here. I don't know which one to touch!",
          twistPrompt:
            "Say you unplugged the yellow cable instead of the power cord and ask if you broke the router.",
        },
      ],
      createApplyTask: {
        title: "60-Second Guided Fix Audio",
        prompt:
          "Record a 45–60 second voice guide walking a non-technical user through clearing browser cache and verifying their login, using clear sequence markers and calm pacing.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "bpo-mod-4",
      order: 4,
      title: "De-Escalation, Holds & Warm Transfers",
      mission: "Calm upset callers with empathetic framing, manage holds transparently, and execute seamless warm transfers.",
      competencyIds: ["EN.A2.SPEAK.MANAGE_CALL_FLOW", "EN.A2.PRAG.EMPATHY", "EN.A2.VOCAB.CALL_ROUTING"],
      vocabulary: ["escalate", "warm transfer", "brief hold", "specialist", "tier two", "ownership"],
      vocabularyItems: [
        {
          term: "warm transfer",
          meaning: "Briefing the receiving specialist before connecting the caller so they never repeat themselves.",
          example: "I will complete a warm transfer so you do not have to repeat your story.",
        },
        {
          term: "escalate",
          meaning: "To route a complex or high-priority issue to a senior specialist or supervisor.",
          example: "I am escalating your outage ticket to our Tier-2 engineering desk right now.",
        },
        {
          term: "brief hold",
          meaning: "A short, timed pause while the agent checks internal tools or coordinates with a colleague.",
          example: "May I place you on a brief two-minute hold while I reach our billing specialist?",
        },
        {
          term: "ownership",
          meaning: "Taking personal responsibility for seeing a customer's issue through to resolution.",
          example: "I will stay on the line with you until the specialist has your full case history.",
        },
        {
          term: "specialist",
          meaning: "A senior team member with elevated system permissions to resolve an exception.",
          example: "Elena, our Tier-2 billing specialist, has full authority to approve that fee waiver.",
        },
      ],
      grammarStructures: [
        "I hear how frustrating this delay has been, and I want to make sure it gets resolved today.",
        "May I place you on a brief two-minute hold while I brief our Tier-2 specialist?",
        "Thank you so much for holding — I have Elena on the line and she already has all your details.",
      ],
      phoneticTargets: [
        "Steady, grounded pitch contour to de-escalate high-emotion calls without sounding robotic",
        "Smooth linking in high-frequency chunks ('place you on a brief hold', 'thank you for holding')",
        "Clear syllable stress in 'ES-ca-late' and 'SPE-cial-ist'",
      ],
      dialogueTurns: [
        {
          speaker: "Marcus (Caller)",
          text: "This is the third time I've called this week! Nobody ever fixes my account!",
        },
        {
          speaker: "Sofia (CX Agent)",
          text: "Marcus, I completely understand why you're frustrated — calling three times is unacceptable, and I'm taking ownership of this today.",
        },
        {
          speaker: "Sofia (CX Agent)",
          text: "To approve the credit manually, I need our Tier-2 billing specialist. May I place you on a brief two-minute hold while I give her your full case summary?",
        },
        {
          speaker: "Marcus (Caller)",
          text: "Fine, just please make sure I don't have to explain everything from scratch again.",
        },
      ],
      minimalPair: {
        wordA: "hold",
        wordB: "old",
        ipaA: "/hoʊld/",
        ipaB: "/oʊld/",
        contrastFeature: "Initial /h/ breathiness & final /ld/ cluster clarity",
        tip: "Start 'hold' with a light audible breath /h/ and finish the /ld/ cluster cleanly so 'brief hold' sounds crisp and professional.",
        audioSentence: "Thank you for holding while I connected with our Tier-2 billing specialist.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "Tier-2 Escalations Channel",
        subject: "Warm Transfer Handover Standards",
        body: "Cold transfers without ticket notes automatically trigger a QA deduction. Before transferring: (1) confirm customer identity is verified, (2) paste a 3-line summary in the ticket, (3) verbally introduce the Tier-2 agent to the caller.",
        question: "What makes a transfer pass QA as a compliant warm transfer?",
        options: [
          "Verify the caller, log a 3-line ticket summary, brief the specialist, and introduce them verbally.",
          "Put the caller straight into the Tier-2 queue so they wait less time.",
          "Ask the caller to repeat their issue directly to the supervisor so nothing is misquoted.",
        ],
        correctAnswer:
          "Verify the caller, log a 3-line ticket summary, brief the specialist, and introduce them verbally.",
        explanation: "Warm transfers prevent customer repetition and preserve verified security context.",
      },
      asyncTask: {
        channel: "slack",
        incomingSender: "Elena (Tier-2 Specialist)",
        incomingMessage:
          "Hey! Before you transfer Marcus over, drop me a quick 3-line handover note with his issue, verification status, and what he expects.",
        instructions:
          "Write a concise 3-line internal Slack handover note for Elena summarizing Marcus's verified status, repeated billing delay, and requested fee waiver.",
        prompt: "Write the warm-transfer internal handover summary for Elena in Slack.",
      },
      spokenPrompts: [
        "De-escalate an upset caller who has called three times this week.",
        "Return from a two-minute hold and introduce the Tier-2 specialist warmly.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-4",
          title: "De-Escalating & Warm-Transferring a Repeat Caller",
          setting: "E-commerce customer support line with a delayed refund.",
          roles: ["Support Agent", "Frustrated Repeat Caller"],
          objectives: [
            "Validate frustration without arguing or blaming other agents",
            "Ask permission for a timed hold",
            "Confirm the caller won't need to repeat their case during warm transfer",
          ],
          evaluationCriteria: ["De-escalation poise", "Hold etiquette", "Clear warm-transfer assurance"],
          openingLine:
            "I was promised my refund five days ago! Don't tell me to wait again — get me a supervisor right now!",
          twistPrompt:
            "Say you refuse to be put on hold for more than two minutes and ask for the agent's full name and case ID.",
        },
      ],
      createApplyTask: {
        title: "Hold, Return & Warm Transfer Sequence",
        prompt:
          "Record a 45-second continuous audio demonstrating: (1) empathetic validation, (2) asking permission for a brief hold, (3) returning to thank the caller, and (4) introducing the Tier-2 specialist.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "bpo-mod-5",
      order: 5,
      title: "Retention, Value Framing & Ethical Upselling",
      mission: "Uncover cancellation drivers through active listening and present tailored retention options persuasively.",
      competencyIds: ["EN.A2.SPEAK.PERSUASION", "EN.A2.LISTEN.IDENTIFY_NEEDS", "EN.A2.VOCAB.SALES"],
      vocabulary: ["retention", "loyalty credit", "downgrade", "bundle", "value", "eligible"],
      vocabularyItems: [
        {
          term: "loyalty credit",
          meaning: "A courtesy discount applied to reward long-standing customers.",
          example: "Because you have been with us for two years, you are eligible for a 20% loyalty credit.",
        },
        {
          term: "downgrade",
          meaning: "Switching to a lower-priced tier rather than canceling completely.",
          example: "We can downgrade your plan to save $25 a month while keeping your saved history.",
        },
        {
          term: "eligible",
          meaning: "Meeting the account rules to receive a special offer or credit.",
          example: "Let me check which seasonal promotions your account is eligible for today.",
        },
        {
          term: "bundle",
          meaning: "Combining two or more services at a lower combined monthly rate.",
          example: "If we bundle your mobile and fiber plans, your monthly bill drops by $18.",
        },
        {
          term: "value",
          meaning: "The practical benefit a customer gets relative to the price paid.",
          example: "I want to make sure you only pay for features that give you real daily value.",
        },
      ],
      grammarStructures: [
        "Before I process that cancellation, may I ask what prompted the change today?",
        "Based on how you use the service, a smaller plan could save you $25 every month.",
        "If you prefer to cancel today, I will respect your decision right away — no pressure at all.",
      ],
      phoneticTargets: [
        "Clear /v/ vs /b/ contrast in 'value' vs 'bundle' and 'save' vs 'base'",
        "Positive, consultative tone rather than pushy sales delivery",
        "Confident emphasis on key savings figures and options",
      ],
      dialogueTurns: [
        {
          speaker: "Jordan (Customer)",
          text: "I'd like to cancel my subscription. I'm paying $69 a month and barely using half the features.",
        },
        {
          speaker: "Valeria (Retention Specialist)",
          text: "I completely understand watching your budget, Jordan, and I can certainly help with that today.",
        },
        {
          speaker: "Valeria (Retention Specialist)",
          text: "Before I close the account, you're eligible for our $39 Essentials plan plus a 20% loyalty credit for three months. Would that fit your usage better?",
        },
        {
          speaker: "Jordan (Customer)",
          text: "Actually, $31 a month sounds much fairer if I get to keep my saved projects.",
        },
      ],
      minimalPair: {
        wordA: "value",
        wordB: "ballet",
        ipaA: "/ˈvæljuː/",
        ipaB: "/bæˈleɪ/",
        contrastFeature: "Labiodental /v/ vs. bilabial /b/ clarity",
        tip: "Rest your top front teeth gently on your lower lip with steady vibration for /v/ in 'value', 'save', and 'eligible' offers.",
        audioSentence: "Our goal is to make sure your monthly plan delivers real value.",
      },
      workplaceReading: {
        channel: "crm_note",
        sender: "Retention Playbook v3",
        subject: "Approved Save Offers — Tenure > 12 Months",
        body: "Customer tenure: 22 months. Monthly ARPU: $69. Approved offers: (A) Right-size to $39 Essentials plan, (B) Apply 20% loyalty credit for 3 billing cycles, (C) Pause account up to 60 days. Never block cancellation if customer declines once.",
        question: "If a 22-month customer declines your right-sized $39 plan offer, what must you do?",
        options: [
          "Respect their decision and process the cancellation smoothly while offering a polite farewell.",
          "Keep insisting three more times until they accept the 20% loyalty credit.",
          "Tell them cancellations can only be processed next month.",
        ],
        correctAnswer:
          "Respect their decision and process the cancellation smoothly while offering a polite farewell.",
        explanation: "Ethical retention builds brand trust and avoids regulatory violations or negative CSAT scores.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Jordan Reyes (Subscriber)",
        incomingMessage:
          "Hi, I'm thinking of canceling because $69/mo is too steep during our slow season. Do I have any cheaper options?",
        instructions:
          "Write a consultative 3-sentence email offering both the $39 Essentials downgrade and the 60-day pause option, with zero pressure.",
        prompt: "Draft a retention offer email to Jordan Reyes highlighting clear value and flexibility.",
      },
      spokenPrompts: [
        "Ask a customer why they want to cancel without sounding defensive.",
        "Present a lower-cost plan and loyalty credit clearly in 20 seconds.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-5",
          title: "Consultative Retention Save Call",
          setting: "SaaS subscription retention desk.",
          roles: ["Retention Specialist", "Budget-Conscious Customer"],
          objectives: [
            "Uncover the real reason for canceling",
            "Tailor one concrete option (downgrade, pause, or loyalty credit)",
            "Confirm the customer's choice politely without pressure",
          ],
          evaluationCriteria: ["Active listening", "Clear value framing", "Ethical, zero-pressure close"],
          openingLine:
            "Hey, I need to cancel my account before it renews tomorrow. Our team just isn't using the full Pro suite right now.",
          twistPrompt:
            "Ask if downgrading deletes your saved analytics history or locks you into an annual contract.",
        },
      ],
      createApplyTask: {
        title: "45-Second Retention Value Pitch",
        prompt:
          "Record a 45-second spoken response to a loyal customer considering cancellation: validate their budget goal, present a right-sized plan with a loyalty credit, and leave the final choice comfortably in their hands.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "bpo-mod-6",
      order: 6,
      title: "Call Closing, Recap & QA Documentation",
      mission: "Close calls with a crystal-clear action recap, confirmation reference, and warm final check.",
      competencyIds: ["EN.A2.SPEAK.CALL_CLOSING", "EN.A2.PRAG.CUSTOMER_SATISFACTION", "EN.A2.VOCAB.WRAP_UP"],
      vocabulary: ["recap", "confirmation number", "follow-up", "resolved", "business days", "survey"],
      vocabularyItems: [
        {
          term: "recap",
          meaning: "A concise summary of every action completed and expected timeline.",
          example: "Just to recap, I credited $89 to your Visa ending in 4102.",
        },
        {
          term: "confirmation number",
          meaning: "The unique reference code proving a case or refund was processed.",
          example: "Your confirmation number is C-C-four-eight-two-one.",
        },
        {
          term: "business days",
          meaning: "Monday through Friday excluding public holidays.",
          example: "The credit will appear on your statement within three to five business days.",
        },
        {
          term: "resolved",
          meaning: "Completed and confirmed to the customer's satisfaction.",
          example: "I am marking this billing ticket as resolved and emailing your receipt.",
        },
        {
          term: "follow-up",
          meaning: "A scheduled check-in or written summary sent after a call.",
          example: "You will receive a follow-up email with your receipt within five minutes.",
        },
      ],
      grammarStructures: [
        "To recap what we completed today, I processed your $89 credit and emailed your updated receipt.",
        "Your confirmation number is four-eight-two-one — would you like me to repeat that?",
        "Is there anything else I can assist you with today? Thank you for calling CaribeCloud!",
      ],
      phoneticTargets: [
        "Deliberate, chunked rhythm when reading alphanumeric confirmation codes",
        "Complete sentence energy through the final word (no trailing off)",
        "Warm, appreciative closing tone",
      ],
      dialogueTurns: [
        {
          speaker: "Camila (CX Agent)",
          text: "To recap what we completed today, I reversed the duplicate $89 charge and emailed your updated invoice.",
        },
        {
          speaker: "Camila (CX Agent)",
          text: "Your confirmation number is C-C-four-eight-two-one, and the refund will post in three to five business days.",
        },
        {
          speaker: "David (Caller)",
          text: "Got it, four-eight-two-one. Everything makes total sense now.",
        },
        {
          speaker: "Camila (CX Agent)",
          text: "Wonderful! Is there anything else I can assist you with today? Thank you for choosing CaribeCloud, and have a great afternoon.",
        },
      ],
      minimalPair: {
        wordA: "price",
        wordB: "prize",
        ipaA: "/praɪs/",
        ipaB: "/praɪz/",
        contrastFeature: "Voiceless /s/ vs. voiced /z/ word-final contrast",
        tip: "Keep your vocal cords still on final /s/ in 'price' and 'invoice', versus vibrating on /z/ in 'prize' and 'days'.",
        audioSentence: "Your updated invoice confirms the exact price and refund timeline.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "QA Calibration Rubric",
        subject: "Call Closing Audit Checklist (20 Points)",
        body: "Full closing credit requires: (1) explicit recap of the resolution + timeline, (2) confirmation ID offered clearly, (3) asking if any additional help is needed, (4) branded warm farewell. Missing the timeline costs 8 QA points.",
        question: "Which closing misses 8 QA points according to the rubric?",
        options: [
          "Saying 'Your refund is done, reference 4821, anything else? Bye!' without stating the 3–5 business day timeline.",
          "Recapping the refund, stating 3–5 business days, giving reference 4821, and asking if anything else is needed.",
          "Offering to repeat the confirmation number slowly and sending a follow-up receipt.",
        ],
        correctAnswer:
          "Saying 'Your refund is done, reference 4821, anything else? Bye!' without stating the 3–5 business day timeline.",
        explanation: "Leaving out expected timelines causes avoidable callback volume and QA deductions.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "CRM Auto-Summary Prompt",
        incomingMessage:
          "Send the post-call confirmation email to David Morales summarizing his $89 refund (Ref #CC-4821, 3–5 business days).",
        instructions:
          "Write a clean 3-sentence post-call recap email including the refunded amount, confirmation number CC-4821, timeline, and warm sign-off.",
        prompt: "Write the post-call confirmation email to David Morales.",
      },
      spokenPrompts: [
        "Recap a resolved billing issue and state the confirmation number clearly.",
        "Deliver a warm branded closing asking if the caller needs anything else.",
      ],
      rolePlayScenarios: [
        {
          id: "bpo-rp-6",
          title: "100% QA-Score Call Wrap-Up",
          setting: "Final minute of a resolved billing support call.",
          roles: ["CX Agent", "Relieved Customer"],
          objectives: [
            "Recap the solution and exact 3–5 business day timeline",
            "Read confirmation code CC-4821 clearly in chunks",
            "Check for any other questions and close warmly",
          ],
          evaluationCriteria: ["Complete recap", "Clear code pacing", "Warm branded farewell"],
          openingLine:
            "Awesome, thanks for fixing that double charge! So am I all set now, or do I need to do anything else?",
          twistPrompt:
            "Ask the agent to repeat the confirmation number slowly and clarify whether Saturday counts as a business day.",
        },
      ],
      createApplyTask: {
        title: "Complete Call Wrap-Up Portfolio Clip",
        prompt:
          "Record a 40-second complete call closing: recap the resolved $89 billing credit, specify the 3–5 business day timeline, read confirmation code CC-4821 clearly, and deliver a warm closing.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};

// ============================================================================
// TRACK 2: HOSPITALITY, LUXURY RESORTS & EXPERIENCE TOURISM (A2 -> B1)
// ============================================================================
const TOURISM_HOSPITALITY_TRACK: SpecializedIndustryTrack = {
  id: "track-tourism-hospitality",
  slug: "career-hospitality-tourism",
  legacySlugs: [
    "tourism-hospitality-english-do",
    "tourism-hospitality-english",
  ],
  industryCode: "HOSPITALITY",
  title: "Hospitality, Luxury Resorts & Experience Tourism",
  titleEs: "Inglés para Hoteles, Resorts y Turismo",
  description:
    "Five-star guest communication across airport transfers, luxury hotel front desks, dining service, cultural excursions, VIP service recovery, and seamless checkouts in Caribbean and LATAM destinations.",
  targetIndustry: "Hospitality & Tourism",
  minimumCefrLevel: "A2",
  targetCefrLevel: "B1",
  estimatedHours: 14,
  careerOutcome:
    "Excel in front-office, concierge, F&B, and excursion roles at international hotels and resorts with warm, high-clarity English.",
  readinessCheck: [
    {
      id: "hosp-rc-1",
      prompt: "A guest arrives early before standard 3:00 PM check-in. What is the most hospitable response?",
      options: [
        "Welcome to Coral Bay! Your suite is being finalized right now — may we store your luggage and invite you to enjoy lunch by the pool while we text you as soon as it is ready?",
        "Check-in is at three, so you have to wait in the lobby until three.",
        "Your room is not clean yet, come back later.",
      ],
      correctAnswer:
        "Welcome to Coral Bay! Your suite is being finalized right now — may we store your luggage and invite you to enjoy lunch by the pool while we text you as soon as it is ready?",
      competencyId: "EN.A2.SPEAK.CHECK_IN",
      explanation: "Five-star hospitality leads with a warm welcome and an immediate comfort solution instead of a flat refusal.",
    },
    {
      id: "hosp-rc-2",
      prompt: "A diner mentions a severe shellfish allergy. How should the server respond?",
      options: [
        "Thank you for letting me know right away. I will note a severe shellfish allergy on your ticket and confirm safe preparation directly with our chef.",
        "Don't worry, just don't order the shrimp and you'll be fine.",
        "I think the sauce doesn't have shellfish, probably it's okay.",
      ],
      correctAnswer:
        "Thank you for letting me know right away. I will note a severe shellfish allergy on your ticket and confirm safe preparation directly with our chef.",
      competencyId: "EN.A2.SPEAK.DESCRIBE_FOOD",
      explanation: "Food allergies require explicit acknowledgment, kitchen notification, and zero guesswork.",
    },
    {
      id: "hosp-rc-3",
      prompt: "Which phrase politely handles a guest complaint about a noisy air conditioner at midnight?",
      options: [
        "I sincerely apologize for the disturbance. I am sending engineering up immediately, and if it takes more than fifteen minutes, we can move you to a quiet ocean-view suite.",
        "That is normal in coastal hotels because of the humidity.",
        "Maintenance is sleeping right now, so tell us tomorrow morning.",
      ],
      correctAnswer:
        "I sincerely apologize for the disturbance. I am sending engineering up immediately, and if it takes more than fifteen minutes, we can move you to a quiet ocean-view suite.",
      competencyId: "EN.A2.SPEAK.APOLOGIZE",
      explanation: "Service recovery combines sincere apology, immediate action, and a clear backup plan.",
    },
    {
      id: "hosp-rc-4",
      prompt: "Why is vowel length important in hospitality phrases like 'clean sheet' vs 'clean sit' or 'room' vs 'rum'?",
      options: [
        "Holding long vowels (/iː/ in 'sheet', /uː/ in 'room') prevents awkward misunderstandings with international guests.",
        "Guests only understand British pronunciation in luxury hotels.",
        "Shortening every vowel makes service faster during rush hour.",
      ],
      correctAnswer:
        "Holding long vowels (/iː/ in 'sheet', /uː/ in 'room') prevents awkward misunderstandings with international guests.",
      competencyId: "EN.A2.PHON.HOSPITALITY_M2",
      explanation: "Clear tense/lax vowel contrasts directly protect guest comprehension and professional confidence.",
    },
  ],
  modules: [
    {
      id: "tourism-mod-1",
      order: 1,
      title: "Airport Arrival, Transfers & First Impressions",
      mission: "Welcome international travelers smoothly at arrivals and guide them confidently through transfer logistics.",
      competencyIds: ["EN.A2.SPEAK.WELCOME_GUESTS", "EN.A2.LISTEN.TRAVEL_INFO", "EN.A2.VOCAB.ARRIVAL"],
      vocabulary: ["baggage claim", "shuttle", "private transfer", "terminal", "luggage", "itinerary"],
      vocabularyItems: [
        {
          term: "baggage claim",
          meaning: "The airport area where passengers pick up checked suitcases.",
          example: "Our representative will greet you right outside baggage claim with a Coral Bay sign.",
        },
        {
          term: "private transfer",
          meaning: "A dedicated vehicle reserved exclusively for one guest or family.",
          example: "Your private transfer is parked in Lane 4 with cold water ready inside.",
        },
        {
          term: "luggage",
          meaning: "Uncountable noun for suitcases and travel bags (never 'luggages').",
          example: "Please let me assist you with your luggage right to the van.",
          falseFriendNote: "In English, 'luggage' and 'baggage' are uncountable — say 'two pieces of luggage', not 'two luggages'.",
        },
        {
          term: "terminal",
          meaning: "The airport building designated for specific international airlines.",
          example: "Terminal B is just a three-minute walk from the shuttle pickup bay.",
        },
        {
          term: "itinerary",
          meaning: "The confirmed schedule of transfers, check-in times, and excursions.",
          example: "I have your full arrival itinerary right here — it is a twenty-minute scenic drive.",
        },
      ],
      grammarStructures: [
        "Welcome to Punta Cana! How was your flight down today?",
        "Please allow me to take your luggage — your air-conditioned shuttle is right outside Lane 4.",
        "The ride to Coral Bay Resort takes about twenty minutes, and chilled water is ready for you.",
      ],
      phoneticTargets: [
        "Clear /r/ vs /l/ contrast in 'arrival', 'luggage', 'resort', and 'coral'",
        "Clean initial /w/ in 'welcome' and 'water' without inserting a /g/ onset",
        "Warm, unhurried hospitality cadence",
      ],
      dialogueTurns: [
        {
          speaker: "Carlos (Transfer Host)",
          text: "Welcome to Punta Cana, Mrs. Bennett! I'm Carlos from Coral Bay Resort. How was your flight?",
        },
        {
          speaker: "Claire (Guest)",
          text: "A bit bumpy, honestly, and we're exhausted! Is our shuttle far from here?",
        },
        {
          speaker: "Carlos (Transfer Host)",
          text: "Not at all — it's just outside Exit B in Lane 4. Please let me take those two pieces of luggage for you.",
        },
        {
          speaker: "Carlos (Transfer Host)",
          text: "We have cold bottled water waiting inside, and you'll be poolside in about twenty minutes.",
        },
      ],
      minimalPair: {
        wordA: "arrival",
        wordB: "alive",
        ipaA: "/əˈraɪvəl/",
        ipaB: "/əˈlaɪv/",
        contrastFeature: "Liquid /r/ vs. /l/ clarity in travel logistics",
        tip: "Curl the tongue tip slightly back without touching the roof of the mouth for English /r/ in 'arrival' and 'resort'.",
        audioSentence: "Our driver monitors your flight arrival time automatically.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Airport Operations Dispatch",
        subject: "VIP Arrival Manifest — Flight AA 1422 (Bennett Family)",
        body: "4 guests (2 adults, 2 children). 1 infant car seat requested. Flight delayed 35 minutes; new ETA 16:40 Terminal B. Private SUV #12 assigned to Lane 4. Confirm car seat is strapped before boarding.",
        question: "What critical detail must the transfer host verify before greeting the Bennett family?",
        options: [
          "Ensure Private SUV #12 is waiting at Terminal B Lane 4 with the infant car seat installed.",
          "Move them to the shared bus because their flight was delayed 35 minutes.",
          "Wait at Terminal A since American Airlines usually lands there.",
        ],
        correctAnswer:
          "Ensure Private SUV #12 is waiting at Terminal B Lane 4 with the infant car seat installed.",
        explanation: "Tracking the 35-minute delay, Terminal B, and infant car seat prevents a stressful arrival experience.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "Claire Bennett (WhatsApp Guest Concierge)",
        incomingMessage:
          "Hi! We just landed at Terminal B after a 35-min delay. Is our driver still there, and did you bring the car seat?",
        instructions:
          "Write a warm, reassuring 2–3 sentence WhatsApp message confirming Carlos is waiting outside Terminal B Lane 4 with the SUV and installed car seat.",
        prompt: "Reply to Claire Bennett on guest WhatsApp confirming her delayed transfer pickup.",
      },
      spokenPrompts: [
        "Welcome a tired family arriving at Punta Cana Airport and offer help with their luggage.",
        "Explain the 20-minute transfer ride and amenities onboard warmly.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-1",
          title: "Delayed Family Arrival Greeting",
          setting: "Arrivals curb outside Punta Cana International Airport (PUJ).",
          roles: ["Resort Transfer Host", "Tired Traveling Parent"],
          objectives: [
            "Deliver a warm Caribbean welcome",
            "Reassure the guest about their luggage and infant car seat",
            "Guide them smoothly to Lane 4",
          ],
          evaluationCriteria: ["Warm hospitality tone", "Clear directions", "Accurate uncountable 'luggage' usage"],
          openingLine:
            "Hi, are you from Coral Bay? Our flight was delayed, the kids are starving, and I hope our driver didn't leave!",
          twistPrompt:
            "Mention that one stroller is still at oversized baggage claim and ask if the driver can wait five minutes.",
        },
      ],
      createApplyTask: {
        title: "Transfer Bus Welcome Announcement",
        prompt:
          "Record a 40-second welcome speech as guests board your resort transfer: greet them warmly, share the 20-minute ride time, highlight chilled water and Wi-Fi onboard, and preview smooth check-in.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "tourism-mod-2",
      order: 2,
      title: "Hotel Front Desk, Check-In & Suite Upgrades",
      mission: "Handle check-ins effortlessly, confirm reservations, and present amenities and upgrades with poise.",
      competencyIds: ["EN.A2.SPEAK.CHECK_IN", "EN.A2.LISTEN.RESERVATION_DETAILS", "EN.A2.VOCAB.HOTEL_FRONT_DESK"],
      vocabulary: ["reservation", "all-inclusive", "wristband", "ocean-view suite", "incidentals", "bellhop"],
      vocabularyItems: [
        {
          term: "incidentals",
          meaning: "Optional extra charges like spa treatments or boutique purchases held on a card deposit.",
          example: "We place a refundable $100 hold for incidentals, which releases automatically at checkout.",
        },
        {
          term: "ocean-view suite",
          meaning: "An upgraded suite facing the sea with an expanded balcony.",
          example: "We have a newly renovated ocean-view suite available on the fourth floor.",
        },
        {
          term: "all-inclusive",
          meaning: "A resort package covering meals, beverages, and daily activities.",
          example: "Your all-inclusive wristband gives you access to all five restaurants and the beach club.",
        },
        {
          term: "reservation",
          meaning: "A confirmed booking showing stay dates, guest count, and room category.",
          example: "I have your reservation confirmed for three nights checking out Sunday.",
        },
        {
          term: "bellhop",
          meaning: "The front-office team member who escorts guests and delivers luggage to the room.",
          example: "Miguel, our bellhop, will escort you to Suite 412 and show you the room controls.",
        },
      ],
      grammarStructures: [
        "May I please see your passport and a credit card for refundable incidentals?",
        "Your suite is on the fourth floor — breakfast is served daily from seven to ten-thirty.",
        "Since you are celebrating your anniversary, I can offer an ocean-view upgrade for $45 per night.",
      ],
      phoneticTargets: [
        "Clear /θ/ in 'three nights' and 'fourth floor'",
        "Tense vs. lax vowel distinction in 'room' (/uː/) vs 'rum' (/ʌ/) and 'sheet' (/iː/) vs 'sit' (/ɪ/)",
        "Polite rising intonation on courteous requests",
      ],
      dialogueTurns: [
        {
          speaker: "Paola (Front Desk)",
          text: "Good afternoon and welcome to Coral Bay Resort! Do you have a reservation under Bennett?",
        },
        {
          speaker: "Claire (Guest)",
          text: "Yes, three nights in a garden-view king room. Is there any chance of an ocean view?",
        },
        {
          speaker: "Paola (Front Desk)",
          text: "Let me check — we actually have one ocean-view suite open on the fourth floor for $45 more per night, including late checkout.",
        },
        {
          speaker: "Claire (Guest)",
          text: "Oh, let's take it! Could you also tell us where the kids' club is?",
        },
      ],
      minimalPair: {
        wordA: "room",
        wordB: "rum",
        ipaA: "/ruːm/",
        ipaB: "/rʌm/",
        contrastFeature: "Long rounded /uː/ vs. short central /ʌ/ vowel clarity",
        tip: "Round your lips tightly and hold the vowel slightly longer in 'room' (/ruːm/) so guests never confuse 'room service' with 'rum service'.",
        audioSentence: "Your ocean-view room on the fourth floor is ready right now.",
      },
      workplaceReading: {
        channel: "folio",
        sender: "Opera PMS — Front Office",
        subject: "Guest Reservation #CB-9904 — Bennett",
        body: "Stay: May 14–17 (3 nights). Package: All-Inclusive Family. Special Note: Celebrating 10th anniversary; guest requested high floor away from elevators. Pre-paid via Expedia; collect $100 refundable incidental authorization only.",
        question: "What should the receptionist charge on Claire Bennett's credit card at check-in?",
        options: [
          "Collect only the $100 refundable incidental hold because the 3-night stay is already pre-paid.",
          "Charge the full 3-night all-inclusive rate again at the desk.",
          "Assign a first-floor room right next to the elevator for convenience.",
        ],
        correctAnswer:
          "Collect only the $100 refundable incidental hold because the 3-night stay is already pre-paid.",
        explanation: "Double-charging pre-paid bookings is a major front-desk error; honoring the anniversary high-floor note delights the guest.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Claire Bennett (Pre-Arrival Email)",
        incomingMessage:
          "Hi Front Desk! We're celebrating our 10th anniversary next week. Is an ocean-view upgrade available, and do we need to pay at check-in?",
        instructions:
          "Write a warm 3-sentence pre-arrival email congratulating Claire, offering the $45/night ocean-view upgrade, and clarifying that only a $100 refundable incidental hold is needed at check-in.",
        prompt: "Reply to Claire Bennett's pre-arrival inquiry with warm five-star tone.",
      },
      spokenPrompts: [
        "Politely request a guest's passport and incidental credit card during check-in.",
        "Pitch an ocean-view suite upgrade highlighting two concrete perks.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-2",
          title: "Anniversary Resort Check-In & Upgrade",
          setting: "Luxury front desk in Punta Cana.",
          roles: ["Front Desk Receptionist", "Celebrating Guest"],
          objectives: [
            "Confirm the 3-night pre-paid reservation and request ID + incidental hold",
            "Offer an ocean-view upgrade naturally",
            "Explain wristband access and breakfast hours clearly",
          ],
          evaluationCriteria: ["Clear /uː/ in 'room' and /θ/ in 'fourth'", "Polite hospitality register", "Accurate PMS details"],
          openingLine:
            "Hi! We're checking in under Bennett for three nights. We're celebrating our anniversary — any chance our room is ready early?",
          twistPrompt:
            "Ask worriedly why you need a credit card if you already pre-paid the whole trip online.",
        },
      ],
      createApplyTask: {
        title: "Front Desk Check-In Walkthrough",
        prompt:
          "Record a 45-second front-desk check-in welcoming a guest for three nights on the fourth floor, clarifying the refundable incidental hold, and explaining two resort amenities.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "tourism-mod-3",
      order: 3,
      title: "Fine Dining Service, Local Cuisine & Allergy Safety",
      mission: "Describe Caribbean and international dishes vividly and handle dietary restrictions with complete accuracy.",
      competencyIds: ["EN.A2.SPEAK.DESCRIBE_FOOD", "EN.A2.LISTEN.TAKE_ORDERS", "EN.A2.VOCAB.FOOD_BEVERAGE"],
      vocabulary: ["appetizer", "main course", "allergic", "plantains", "gluten-free", "pairing"],
      vocabularyItems: [
        {
          term: "plantains",
          meaning: "Savory cooking bananas served mashed (mangú) or crisp (tostones) across Caribbean cuisine.",
          example: "Our signature snapper comes with crispy golden plantains and citrus herb butter.",
        },
        {
          term: "gluten-free",
          meaning: "Prepared without wheat, barley, or rye for guests with celiac or gluten sensitivity.",
          example: "Our grilled sea bass and yuca purée are completely gluten-free.",
        },
        {
          term: "appetizer",
          meaning: "A small starter dish served before the main course.",
          example: "Would you like to begin with a chilled passion-fruit ceviche appetizer?",
        },
        {
          term: "allergic",
          meaning: "Having an adverse medical reaction to specific foods such as nuts, dairy, or shellfish.",
          example: "Before I take your order, is anyone at the table allergic to any ingredients?",
        },
        {
          term: "pairing",
          meaning: "A recommended drink chosen to complement a dish's flavors.",
          example: "A crisp Sauvignon Blanc makes a wonderful pairing with the grilled mahi-mahi.",
        },
      ],
      grammarStructures: [
        "Good evening! Before we start with beverages, does anyone have any food allergies or dietary preferences?",
        "Tonight's chef special is pan-seared Caribbean snapper served over creamy mashed plantains.",
        "I will personally flag your shellfish allergy with the kitchen so your dish is cooked on a clean grill.",
      ],
      phoneticTargets: [
        "Clear /v/ in 'beverage', 'ceviche', and 'served'",
        "Distinct final consonant clusters in 'guest', 'checked', 'roasted', and 'dessert'",
        "Warm, appetizing descriptive stress on flavor adjectives ('crispy', 'freshly grilled', 'citrus')",
      ],
      dialogueTurns: [
        {
          speaker: "Andres (Server)",
          text: "Good evening and welcome to Brisa Marina! Before I bring beverages, does anyone have any food allergies tonight?",
        },
        {
          speaker: "Liam (Guest)",
          text: "Yes, my wife has a severe peanut allergy, and I'd love to try a traditional Dominican dish.",
        },
        {
          speaker: "Andres (Server)",
          text: "Thank you for telling me right away. I will alert our chef directly about the peanut allergy — our kitchen keeps a separate nut-free prep station.",
        },
        {
          speaker: "Andres (Server)",
          text: "For a local favorite, I highly recommend our slow-simmered sancocho or grilled snapper with crispy plantains.",
        },
      ],
      minimalPair: {
        wordA: "dessert",
        wordB: "desert",
        ipaA: "/dɪˈzɜːrt/",
        ipaB: "/ˈdezərt/",
        contrastFeature: "Syllable stress & vowel quality in dining vocabulary",
        tip: "Stress the second syllable in 'de-SSERT' (/dɪˈzɜːrt/) so guests hear a sweet course rather than dry sand ('DE-sert').",
        audioSentence: "Would you like to see our tropical dessert menu tonight?",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Kitchen POS — Table 14 Alert",
        subject: "Allergy Protocol — Severe Tree Nut & Peanut",
        body: "Table 14 Seat 2: Severe peanut/tree-nut allergy. Note: Pesto risotto contains pine nuts (UNSAFE). Grilled mahi-mahi with garlic yuca and mango salsa is 100% nut-free and prepared on dedicated grill.",
        question: "Which recommendation is safe and helpful for Table 14 Seat 2?",
        options: [
          "Explain that the pesto risotto contains pine nuts, and recommend the nut-free grilled mahi-mahi with garlic yuca instead.",
          "Offer the pesto risotto and promise the kitchen will pick out the pine nuts.",
          "Tell the guest only plain salad is safe tonight.",
        ],
        correctAnswer:
          "Explain that the pesto risotto contains pine nuts, and recommend the nut-free grilled mahi-mahi with garlic yuca instead.",
        explanation: "Never risk cross-contamination; steer guests proactively toward genuinely safe, delicious options.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Liam Carter (Resort Guest)",
        incomingMessage:
          "Hi Concierge, we booked Brisa Marina for 7:30 PM tomorrow. My wife has a severe peanut allergy — can the chef accommodate her?",
        instructions:
          "Write a reassuring 3-sentence reply confirming the allergy is noted on their 7:30 PM reservation, mentioning the nut-free prep station, and highlighting a safe signature dish.",
        prompt: "Reply to Liam Carter confirming safe allergy handling at Brisa Marina.",
      },
      spokenPrompts: [
        "Describe two traditional Dominican dishes vividly to an international diner.",
        "Reassure a guest with a severe food allergy about kitchen safety.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-3",
          title: "À La Carte Dinner & Allergy Safety",
          setting: "Beachfront specialty restaurant during dinner service.",
          roles: ["Server", "International Diner with Allergy"],
          objectives: [
            "Ask proactively about dietary restrictions",
            "Describe a local specialty appetizingly in English",
            "Confirm chef-level allergy safety clearly",
          ],
          evaluationCriteria: ["Allergy accuracy", "Vivid food descriptions", "Clear 'dessert' / 'beverage' pronunciation"],
          openingLine:
            "Hi! Everything on this menu looks amazing, though I've never tried Dominican food — and I have a severe shellfish allergy.",
          twistPrompt:
            "Ask whether the crispy plantains are fried in the same oil as the shrimp.",
        },
      ],
      createApplyTask: {
        title: "Chef Special & Local Dish Recommendation",
        prompt:
          "Record a 45-second tableside recommendation introducing two local Caribbean dishes in appetizing English while checking for dietary allergies.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "tourism-mod-4",
      order: 4,
      title: "Cultural Narration, Excursions & Outdoor Safety",
      mission: "Narrate regional history engagingly and deliver crisp safety briefings before excursions.",
      competencyIds: ["EN.A2.SPEAK.PRESENT_INFO", "EN.A2.VOCAB.CULTURE_HISTORY", "EN.A2.PRAG.ENGAGE_AUDIENCE"],
      vocabulary: ["excursion", "cathedral", "founded", "life vest", "mangroves", "artisan"],
      vocabularyItems: [
        {
          term: "excursion",
          meaning: "A guided day trip to cultural landmarks or natural reserves.",
          example: "Today's catamaran excursion visits the natural sandbar and Saona Island.",
        },
        {
          term: "founded",
          meaning: "Established historically (distinct from 'found', the past tense of 'find').",
          example: "Santo Domingo's Zona Colonial was founded in 1498 and is a UNESCO heritage site.",
          falseFriendNote: "Use 'founded' (not 'funded') when talking about when a city or cathedral was established.",
        },
        {
          term: "life vest",
          meaning: "A flotation vest worn for water safety during boat or snorkeling trips.",
          example: "Please fasten your life vest snugly before stepping onto the catamaran.",
        },
        {
          term: "mangroves",
          meaning: "Coastal trees that protect reefs and shelter tropical marine life.",
          example: "On your right, notice how the mangroves create a natural nursery for sea turtles.",
        },
        {
          term: "artisan",
          meaning: "A skilled local craftsperson producing handmade chocolate, larimar, or coffee.",
          example: "We will stop at an artisan cacao workshop to taste single-origin Dominican chocolate.",
        },
      ],
      grammarStructures: [
        "On your left, you can see the Catedral Primada, which was completed in 1540.",
        "Before we board the catamaran, please keep your life vest fastened and stay seated while docking.",
        "Notice how local artisans roast organic cacao beans by hand — feel free to ask any questions!",
      ],
      phoneticTargets: [
        "Clear outdoor projection and strategic pausing between historical facts",
        "Accurate pronunciation of years and centuries ('fourteen ninety-eight', 'sixteenth century')",
        "Distinguishing 'founded' (/ˈfaʊndɪd/) from 'funded' (/ˈfʌndɪd/)",
      ],
      dialogueTurns: [
        {
          speaker: "Rosa (Tour Guide)",
          text: "Good morning everyone! Right ahead of us stands the Catedral Primada, the oldest cathedral in the Americas, completed in 1540.",
        },
        {
          speaker: "Ben (Tourist)",
          text: "Incredible! Is that original coral limestone on the front wall?",
        },
        {
          speaker: "Rosa (Tour Guide)",
          text: "Great eye, Ben! Yes, builders carved local coral stone by hand so it stayed cool in the Caribbean sun.",
        },
        {
          speaker: "Rosa (Tour Guide)",
          text: "Take ten minutes for photos inside, and please remember to keep voices low before we meet by the cacao shop at eleven.",
        },
      ],
      minimalPair: {
        wordA: "founded",
        wordB: "funded",
        ipaA: "/ˈfaʊndɪd/",
        ipaB: "/ˈfʌndɪd/",
        contrastFeature: "Diphthong /aʊ/ vs. central /ʌ/ in historical narration",
        tip: "Open your mouth and glide smoothly into /aʊ/ ('fow-nded') when stating when a landmark was established.",
        audioSentence: "The historic colonial quarter was founded more than five hundred years ago.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "Excursion Operations Desk",
        subject: "Saona Catamaran Safety & Timing Update",
        body: "Afternoon swell forecast: moderate chop at 15:00. Guides must brief guests on reef-safe sunscreen only, mandatory life vests during boarding, and strict 14:15 final boarding whistle so we beat the afternoon swell.",
        question: "Which three safety points must the guide announce before departing for Saona Island?",
        options: [
          "Use reef-safe sunscreen only, wear life vests while boarding, and return by the 14:15 final boarding call.",
          "Skip the natural pool stop and cancel lunch due to moderate afternoon chop.",
          "Allow guests to board at 15:00 without life vests if they know how to swim.",
        ],
        correctAnswer:
          "Use reef-safe sunscreen only, wear life vests while boarding, and return by the 14:15 final boarding call.",
        explanation: "Proactive, clear timing and safety briefings keep excursions enjoyable and incident-free.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "Ben Miller (Excursion Guest)",
        incomingMessage:
          "Hey Rosa! What should we pack for tomorrow's Saona Island excursion, and what time does the boat leave?",
        instructions:
          "Write a friendly 3-sentence pre-excursion message listing 3 essential items (including reef-safe sunscreen), confirming pickup time, and sharing one highlight.",
        prompt: "Send a concise pre-excursion WhatsApp briefing to Ben Miller.",
      },
      spokenPrompts: [
        "Introduce a Zona Colonial landmark with one engaging historical detail.",
        "Deliver a crisp 20-second boarding safety briefing before a boat excursion.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-4",
          title: "Zona Colonial Walking Tour & Q&A",
          setting: "Plaza Colón in Santo Domingo's historic Zona Colonial.",
          roles: ["Cultural Tour Guide", "Curious International Traveler"],
          objectives: [
            "Share a vivid historical fact with clear dates",
            "Answer a spontaneous question enthusiastically",
            "Give clear meeting-time and respect guidelines",
          ],
          evaluationCriteria: ["Engaging pacing", "Accurate dates", "Clear safety/timing guidance"],
          openingLine:
            "This plaza is gorgeous! When was this cathedral built, and do we have time to buy handmade chocolate nearby?",
          twistPrompt:
            "Ask if it is okay to take flash photography inside the cathedral and if they accept US dollars.",
        },
      ],
      createApplyTask: {
        title: "One-Minute Signature Excursion Pitch",
        prompt:
          "Record a 60-second engaging pitch for a signature Caribbean or LATAM excursion (such as Saona Island or Zona Colonial), weaving in one cultural highlight and two clear safety/packing tips.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "tourism-mod-5",
      order: 5,
      title: "Guest Complaints, Service Recovery & Minor Emergencies",
      mission: "Turn service hiccups into five-star loyalty through empathetic listening, fast action, and calm recovery.",
      competencyIds: ["EN.A2.SPEAK.APOLOGIZE", "EN.A2.LISTEN.COMPLAINT", "EN.A2.VOCAB.PROBLEM_SOLVING"],
      vocabulary: ["apologize", "inconvenience", "engineering", "housekeeping", "complimentary", "service recovery"],
      vocabularyItems: [
        {
          term: "service recovery",
          meaning: "Proactive steps taken to restore guest satisfaction after a mistake or breakdown.",
          example: "Great service recovery often turns an unhappy guest into our biggest advocate.",
        },
        {
          term: "complimentary",
          meaning: "Provided free of charge as a hospitality gesture (spelled with an 'i').",
          example: "Please enjoy complimentary breakfast in bed tomorrow morning with our apologies.",
        },
        {
          term: "engineering",
          meaning: "The hotel maintenance team that repairs AC, plumbing, and electrical issues.",
          example: "I have already dispatched engineering to inspect your air conditioning within ten minutes.",
        },
        {
          term: "inconvenience",
          meaning: "An uncomfortable disruption to a guest's stay.",
          example: "I sincerely apologize for the inconvenience this noise caused tonight.",
        },
        {
          term: "housekeeping",
          meaning: "The department responsible for room cleanliness, linens, and turndown service.",
          example: "Our housekeeping supervisor is refreshing your suite personally right now.",
        },
      ],
      grammarStructures: [
        "I sincerely apologize for the inconvenience — this is not the experience we want for your vacation.",
        "I am sending engineering to Suite 412 within ten minutes, and I will follow up personally.",
        "If the AC isn't cooling smoothly right away, I already have a quiet ocean-view suite ready for you.",
      ],
      phoneticTargets: [
        "Clear syllable stress in 'a-POL-o-gize' and 'in-con-VEN-ience'",
        "Calm, non-defensive downward intonation that communicates control",
        "Crisp articulation of room numbers and realistic response minutes",
      ],
      dialogueTurns: [
        {
          speaker: "Rachel (Guest)",
          text: "It's eleven at night, our AC is blowing warm air, and my kids can't sleep!",
        },
        {
          speaker: "Diego (Night Manager)",
          text: "I sincerely apologize for that, Mrs. Grant — I know how important a cool, restful room is for your family.",
        },
        {
          speaker: "Diego (Night Manager)",
          text: "Our engineer is already on his way to Suite 412. Even better, I have a pre-cooled ocean-view suite two doors down if you prefer to move right now.",
        },
        {
          speaker: "Rachel (Guest)",
          text: "Moving right now would be a lifesaver. Thank you for handling this so fast.",
        },
      ],
      minimalPair: {
        wordA: "sheet",
        wordB: "sit",
        ipaA: "/ʃiːt/",
        ipaB: "/sɪt/",
        contrastFeature: "Long /iː/ vs. short /ɪ/ & /ʃ/ vs. /s/ clarity in housekeeping",
        tip: "Keep your tongue high and stretch the long /iː/ in 'sheet' and 'beach' so housekeeping requests stay clear and confident.",
        audioSentence: "Housekeeping is bringing fresh cotton sheets up to your suite right now.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Duty Manager Log — Night Shift",
        subject: "Empowerment Matrix: Immediate Recovery Authority",
        body: "Front-desk supervisors may approve without GM sign-off: (1) immediate room move to equal/higher category, (2) up to $50 F&B or spa credit, (3) complimentary late checkout to 15:00. Always log a morning follow-up call.",
        question: "Which recovery package can a night supervisor approve immediately for a broken AC at 11 PM?",
        options: [
          "Move the family immediately to a quiet upgraded suite, add a $50 F&B credit, and log a morning follow-up.",
          "Wait until the General Manager arrives at 8 AM to authorize a room move.",
          "Refund the entire 5-night stay on the spot without logging a follow-up.",
        ],
        correctAnswer:
          "Move the family immediately to a quiet upgraded suite, add a $50 F&B credit, and log a morning follow-up.",
        explanation: "Using authorized recovery tools immediately restores trust before frustration compounds.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "In-House Guest Survey (Mid-Stay Alert)",
        incomingMessage:
          "Rating 2/5: Our air conditioning broke last night and nobody called us this morning to see if the new room was comfortable.",
        instructions:
          "Write a warm 3-sentence duty-manager follow-up email apologizing for the missed morning check-in, confirming their comfort in the new suite, and extending a complimentary $50 dining credit.",
        prompt: "Draft a service-recovery follow-up note from the Duty Manager.",
      },
      spokenPrompts: [
        "Apologize sincerely for a room not being ready and offer a concrete comfort gesture.",
        "Offer an immediate room move calmly to a frustrated guest at night.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-5",
          title: "Midnight AC Breakdown Service Recovery",
          setting: "Resort front desk at 11:15 PM.",
          roles: ["Night Manager", "Exhausted Parent Guest"],
          objectives: [
            "Listen and apologize sincerely without excuses",
            "Offer immediate room move or 10-minute engineering fix",
            "Add an appropriate complimentary recovery gesture",
          ],
          evaluationCriteria: ["Non-defensive empathy", "Action-first clarity", "Warm recovery closure"],
          openingLine:
            "This is ridiculous! We paid for a five-star suite and the air conditioning is completely broken at eleven at night!",
          twistPrompt:
            "Say you do not want to pack all four suitcases tonight unless a bellhop helps move everything immediately.",
        },
      ],
      createApplyTask: {
        title: "Five-Star Service Recovery Response",
        prompt:
          "Record a 45-second calm, empathetic spoken response resolving a guest's midnight AC complaint, offering an immediate suite move with bellhop support, and adding a complimentary breakfast gesture.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "tourism-mod-6",
      order: 6,
      title: "Checkout, Folio Review & Lasting Farewell",
      mission: "Review final folios transparently, resolve charge questions smoothly, and inspire glowing guest reviews.",
      competencyIds: ["EN.A2.SPEAK.FAREWELL", "EN.A2.LISTEN.GATHER_FEEDBACK", "EN.A2.VOCAB.CHECKOUT"],
      vocabulary: ["folio", "balance", "minibar", "receipt", "airport transfer", "safe travels"],
      vocabularyItems: [
        {
          term: "folio",
          meaning: "The itemized final bill listing room, dining, spa, and tax charges.",
          example: "Let's review your final folio together before I email your PDF receipt.",
        },
        {
          term: "balance",
          meaning: "The remaining amount due after deposits and credits are applied.",
          example: "Your remaining balance is $62 after the complimentary dining credit.",
        },
        {
          term: "minibar",
          meaning: "In-room snacks and drinks that may incur an extra charge.",
          example: "I see one $14 minibar charge from Friday evening — does that look accurate?",
        },
        {
          term: "receipt",
          meaning: "Written confirmation of payment (note the silent 'p': /rɪˈsiːt/).",
          example: "I have emailed your paid receipt and released the $100 incidental hold.",
        },
        {
          term: "safe travels",
          meaning: "Warm, natural English farewell wishing guests a smooth journey home.",
          example: "Thank you for celebrating with us, and safe travels back to Toronto!",
        },
      ],
      grammarStructures: [
        "Good morning! How was your stay with us at Coral Bay?",
        "Let's walk through your final folio — your incidental hold releases automatically within three business days.",
        "Your airport transfer is waiting outside; we wish you safe travels and hope to welcome you back soon!",
      ],
      phoneticTargets: [
        "Silent 'p' in 'receipt' (/rɪˈsiːt/) and clear dollar amounts",
        "Smooth linking in 'hope to see you again' and 'safe travels home'",
        "Warm, appreciative closing tone",
      ],
      dialogueTurns: [
        {
          speaker: "Paola (Front Desk)",
          text: "Good morning, Mrs. Bennett! How was the rest of your anniversary stay with us?",
        },
        {
          speaker: "Claire (Guest)",
          text: "Wonderful — moving us to the quiet suite really saved our trip! Could we review the bill quickly?",
        },
        {
          speaker: "Paola (Front Desk)",
          text: "Of course! Your folio shows only the two nights of the ocean-view upgrade minus your $50 courtesy credit, leaving a balance of $40.",
        },
        {
          speaker: "Paola (Front Desk)",
          text: "Your receipt is in your inbox, your airport SUV is at the main portico, and we wish your family safe travels home!",
        },
      ],
      minimalPair: {
        wordA: "bill",
        wordB: "build",
        ipaA: "/bɪl/",
        ipaB: "/bɪld/",
        contrastFeature: "Final /l/ vs. /ld/ clarity in checkout conversations",
        tip: "Keep 'bill' crisp with a clean final /l/ and remember the silent 'p' in 'receipt' (/rɪˈsiːt/).",
        audioSentence: "Here is your itemized final bill and emailed receipt.",
      },
      workplaceReading: {
        channel: "folio",
        sender: "Opera PMS — Express Checkout",
        subject: "Final Folio #CB-9904 — Disputed Charge Check",
        body: "Room Upgrade (2 nights): $90. Courtesy Recovery Credit: -$50. Minibar charge (Fri 22:00): $14 (guest says they did not open minibar). Policy: waive disputed minibar charges under $20 immediately with a smile.",
        question: "When Claire politely questions the $14 minibar charge at checkout, what is the best action?",
        options: [
          "Apologize warmly, remove the $14 charge immediately per policy, and print/email the corrected $40 receipt.",
          "Make her wait 20 minutes while housekeeping inspects the room before checking her out.",
          "Tell her she must pay the $14 now and dispute it with her bank later.",
        ],
        correctAnswer:
          "Apologize warmly, remove the $14 charge immediately per policy, and print/email the corrected $40 receipt.",
        explanation: "Fast, gracious resolution of minor billing discrepancies protects the guest's final memory and review score.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Post-Checkout Thank-You Workflow",
        incomingMessage:
          "Send a personalized post-stay thank-you email to Claire Bennett thanking her for celebrating her 10th anniversary, attaching her receipt, and inviting a candid review.",
        instructions:
          "Write a warm 3-sentence post-stay thank-you email confirming her $100 hold has been released and welcoming her feedback.",
        prompt: "Write a personalized post-checkout thank-you email to Claire Bennett.",
      },
      spokenPrompts: [
        "Walk a departing guest through two items on their final folio clearly.",
        "Wish a guest safe travels and invite them warmly to return.",
      ],
      rolePlayScenarios: [
        {
          id: "tour-rp-6",
          title: "Smooth Checkout & Disputed Minibar Charge",
          setting: "Resort front desk 15 minutes before the guest's airport transfer.",
          roles: ["Front Desk Agent", "Departing Guest"],
          objectives: [
            "Ask genuinely how the stay went",
            "Resolve the $14 minibar question graciously and confirm the $40 balance",
            "Confirm airport transfer and wish safe travels",
          ],
          evaluationCriteria: ["Clear financial phrasing", "Silent 'p' in 'receipt'", "Warm farewell"],
          openingLine:
            "Hi! We're checking out of Suite 414 — our SUV arrives in ten minutes, and wait, why is there a $14 minibar charge here?",
          twistPrompt:
            "Ask when the $100 incidental deposit will disappear from your credit card statement.",
        },
      ],
      createApplyTask: {
        title: "Complete Five-Star Checkout Clip",
        prompt:
          "Record a 40-second complete checkout interaction: ask about the guest's stay, explain their final folio balance and emailed receipt clearly, confirm their airport transfer, and deliver a warm farewell.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};

// ============================================================================
// TRACK 3: SOFTWARE ENGINEERING, PRODUCT & NEARSHORE TECH (B1 -> B2)
// ============================================================================
const SOFTWARE_ENGINEERING_TRACK: SpecializedIndustryTrack = {
  id: "track-software-engineering",
  slug: "career-software-nearshore-tech",
  legacySlugs: [
    "software-engineering-english",
    "english-for-software-engineering",
  ],
  industryCode: "SOFTWARE_TECH",
  title: "Software Engineering, Product & Nearshore Tech",
  titleEs: "Inglés para Ingeniería de Software y Tech",
  description:
    "High-clarity engineering English for LATAM developers, QA engineers, and tech leads collaborating in global distributed Agile teams across standups, PR reviews, architecture debates, incidents, demos, and interviews.",
  targetIndustry: "Software & Nearshore Tech",
  minimumCefrLevel: "B1",
  targetCefrLevel: "B2",
  estimatedHours: 16,
  careerOutcome:
    "Communicate like a senior staff engineer on US/EU remote teams — from crisp standups and RFC trade-offs to technical interviews.",
  readinessCheck: [
    {
      id: "se-rc-1",
      prompt: "Which daily standup update is concise, actionable, and clearly flags a blocker?",
      options: [
        "Yesterday I shipped the OAuth retry fix. Today I'm wiring webhook idempotency, and I'm blocked on staging Stripe keys — can DevOps pair for five minutes after standup?",
        "Yesterday I was working in some bugs and today I will continue working in the same thing, maybe later I see if I have a problem.",
        "Actually I didn't finish nothing because the staging environment is bad.",
      ],
      correctAnswer:
        "Yesterday I shipped the OAuth retry fix. Today I'm wiring webhook idempotency, and I'm blocked on staging Stripe keys — can DevOps pair for five minutes after standup?",
      competencyId: "EN.B1.SPEAK.REPORT_PROGRESS",
      explanation: "Great standups state concrete past outcomes, today's focus, and a specific unblock ask (avoiding the false friend 'actually' for 'actualmente').",
    },
    {
      id: "se-rc-2",
      prompt: "How do you leave a constructive, collaborative code review comment on an N+1 database query?",
      options: [
        "Nice cleanup here! One performance note: this loop queries Firestore per item — would you be open to batching with `getAll` to cut p95 latency?",
        "This code is wrong and slow. Rewrite it with `getAll` before I approve.",
        "I don't like this loop, please change it because it's bad practice.",
      ],
      correctAnswer:
        "Nice cleanup here! One performance note: this loop queries Firestore per item — would you be open to batching with `getAll` to cut p95 latency?",
      competencyId: "EN.B1.PRAG.CONSTRUCTIVE_CRITICISM",
      explanation: "Critique the system impact (p95 latency), not the author, and frame the improvement collaboratively.",
    },
    {
      id: "se-rc-3",
      prompt: "Which conditional sentence clearly frames an architectural trade-off?",
      options: [
        "If we introduce Redis caching at the edge, we will cut read latency by 60%, though we'll need explicit cache invalidation on writes.",
        "If we would use Redis, latency is going down and we don't have problems.",
        "Using Redis makes it faster, so let's not worry about invalidation.",
      ],
      correctAnswer:
        "If we introduce Redis caching at the edge, we will cut read latency by 60%, though we'll need explicit cache invalidation on writes.",
      competencyId: "EN.B1.GRAMMAR.CONDITIONALS",
      explanation: "Senior engineers state both the measurable upside and the operational trade-off clearly.",
    },
    {
      id: "se-rc-4",
      prompt: "In an executive feature demo, how should you translate a technical backend change for a non-technical stakeholder?",
      options: [
        "By moving PDF generation to a background queue, finance teams now download quarterly reports in two seconds instead of waiting forty seconds.",
        "We refactored the worker consumer with exponential backoff and idempotent dead-letter queues.",
        "The backend code is much cleaner now with fewer asynchronous race conditions.",
      ],
      correctAnswer:
        "By moving PDF generation to a background queue, finance teams now download quarterly reports in two seconds instead of waiting forty seconds.",
      competencyId: "EN.B1.PRAG.NON_TECHNICAL_COMMS",
      explanation: "Lead with user-visible time/revenue impact before diving into implementation mechanics.",
    },
  ],
  modules: [
    {
      id: "se-mod-1",
      order: 1,
      title: "Daily Standups, Sprint Scope & Raising Blockers Early",
      mission: "Deliver crisp 30-second standup updates that highlight progress, risk, and clear unblock asks.",
      competencyIds: ["EN.B1.SPEAK.REPORT_PROGRESS", "EN.B1.VOCAB.AGILE", "EN.B1.GRAMMAR.TENSES"],
      vocabulary: ["blocker", "deployed", "idempotent", "scope creep", "staging", "unblock"],
      vocabularyItems: [
        {
          term: "blocker",
          meaning: "A dependency or issue preventing a developer from moving forward.",
          example: "I have one blocker: I need read permissions on the staging R2 bucket.",
        },
        {
          term: "deployed",
          meaning: "Released code into a staging or production environment.",
          example: "Yesterday I merged and deployed the checkout retry patch to staging.",
        },
        {
          term: "scope creep",
          meaning: "Unplanned extra requirements added mid-sprint that threaten delivery.",
          example: "To avoid scope creep, let's log that CSV export as a separate ticket for next sprint.",
        },
        {
          term: "currently",
          meaning: "At the present time (instead of false friend 'actually').",
          example: "I am currently wrapping up integration tests for the webhook handler.",
          falseFriendNote: "Spanish 'actualmente' means 'currently', NOT 'actually' (which means 'en realidad').",
        },
        {
          term: "unblock",
          meaning: "To remove an obstacle so a teammate can resume progress.",
          example: "Could we sync for five minutes after standup to unblock the schema migration?",
        },
      ],
      grammarStructures: [
        "Yesterday I shipped the billing webhook fix and verified it in staging.",
        "Today I am currently finishing the unit tests and opening the PR before noon.",
        "I am blocked on staging API credentials — could DevOps pair for five minutes right after standup?",
      ],
      phoneticTargets: [
        "Clear past-tense -ed clusters ('shipped' /t/, 'deployed' /d/, 'migrated' /ɪd/)",
        "Crisp technical acronyms ('A-P-I', 'P-R', 'C-I') and onset /s/ clusters ('sprint', 'staging', 'scope')",
        "Tight 30-second pacing with clear signposting ('Yesterday... Today... Blocker...')",
      ],
      dialogueTurns: [
        {
          speaker: "Priya (Engineering Manager)",
          text: "Morning everyone! Gabriel, you're up — how's the payment webhook ticket looking?",
        },
        {
          speaker: "Gabriel (Backend Engineer)",
          text: "Morning! Yesterday I shipped the signature validation fix and verified all edge cases in staging.",
        },
        {
          speaker: "Gabriel (Backend Engineer)",
          text: "Today I'm currently wiring the idempotency tests, and I have one quick blocker: I still need the new staging webhook secret.",
        },
        {
          speaker: "Priya (Engineering Manager)",
          text: "Super clear update. Sam can rotate that secret with you right after standup so you stay unblocked.",
        },
      ],
      minimalPair: {
        wordA: "shipped",
        wordB: "shift",
        ipaA: "/ʃɪpt/",
        ipaB: "/ʃɪft/",
        contrastFeature: "Final stop cluster /pt/ vs. /ft/ in engineering status updates",
        tip: "Close both lips cleanly for /p/ before releasing /t/ in 'shipped' (/ʃɪpt/) so your past-tense delivery sounds sharp.",
        audioSentence: "Yesterday I shipped the authentication patch to staging.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "#eng-payments-standup",
        subject: "Async Standup — Sprint 14 Day 6",
        body: "Ticket PAY-302 (Webhook Retry) is 80% done; staging secret expires at 5 PM today. Ticket PAY-319 (New PDF layout) was just requested by Sales mid-sprint (~2 days effort).",
        question: "What is the strongest engineering response regarding PAY-319 during standup?",
        options: [
          "Flag PAY-319 as mid-sprint scope creep and propose prioritizing it in Sprint 15 so PAY-302 ships cleanly.",
          "Silently start working on PAY-319 and delay PAY-302 without telling the manager.",
          "Tell Sales 'no' in Slack without offering a next-sprint timeline.",
        ],
        correctAnswer:
          "Flag PAY-319 as mid-sprint scope creep and propose prioritizing it in Sprint 15 so PAY-302 ships cleanly.",
        explanation: "Surfacing scope trade-offs early protects sprint commitments and demonstrates senior product judgment.",
      },
      asyncTask: {
        channel: "slack",
        incomingSender: "Standup Bot (#eng-payments)",
        incomingMessage:
          "Time for async standup! Share: (1) Yesterday, (2) Today, (3) Any blockers or scope risks.",
        instructions:
          "Write a crisp 3-bullet async Slack standup update using 'shipped', 'currently', and one concrete unblock request.",
        prompt: "Post your async Slack standup update for Sprint 14.",
      },
      spokenPrompts: [
        "Deliver a 30-second standup covering yesterday's shipped PR, today's focus, and one staging blocker.",
        "Politely flag mid-sprint scope creep to your Product Manager.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-1",
          title: "Distributed Morning Standup",
          setting: "15-minute Zoom standup with a US/LATAM product engineering squad.",
          roles: ["Software Engineer", "Engineering Manager"],
          objectives: [
            "Report yesterday's concrete progress with accurate past tense",
            "State today's deliverable clearly",
            "Raise one blocker and ask for a specific quick follow-up",
          ],
          evaluationCriteria: ["Under 45 seconds", "Accurate -ed endings", "Actionable unblock ask"],
          openingLine:
            "Hey! Good morning — walk us through where you landed yesterday and whether anything is blocking Friday's release.",
          twistPrompt:
            "Ask if you can also squeeze in an unplanned CSV export feature before Friday's deploy.",
        },
      ],
      createApplyTask: {
        title: "30-Second Senior Standup Recording",
        prompt:
          "Record a crisp 30-second standup update covering one shipped task, one current task, and one specific blocker with a concrete unblock request.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "se-mod-2",
      order: 2,
      title: "Constructive Code Reviews & Pull Request Walkthroughs",
      mission: "Give tactful, high-signal code review feedback and explain complex PRs clearly to distributed peers.",
      competencyIds: ["EN.B1.SPEAK.GIVE_FEEDBACK", "EN.B1.VOCAB.CODE_REVIEW", "EN.B1.PRAG.CONSTRUCTIVE_CRITICISM"],
      vocabulary: ["refactor", "edge case", "nitpick", "idempotency", "test coverage", "trade-off"],
      vocabularyItems: [
        {
          term: "nitpick",
          meaning: "A minor style suggestion that does not block merging a pull request.",
          example: "Non-blocking nitpick: we could rename `data` to `invoiceSummary` for readability.",
        },
        {
          term: "edge case",
          meaning: "An uncommon input or boundary condition that can trigger a bug.",
          example: "Have we covered the edge case where a user submits an empty array?",
        },
        {
          term: "refactor",
          meaning: "Restructuring code for clarity or maintainability without changing external behavior.",
          example: "Let's extract that validation helper in a follow-up refactor so this PR stays small.",
        },
        {
          term: "test coverage",
          meaning: "The degree to which automated tests exercise critical branches and failure paths.",
          example: "Could we add one regression test for expired tokens to strengthen test coverage?",
        },
        {
          term: "trade-off",
          meaning: "A balanced choice between competing goals such as speed vs. simplicity.",
          example: "I chose linear polling here as a pragmatic trade-off to keep deployment simple.",
        },
      ],
      grammarStructures: [
        "Great work simplifying the retry logic! One small question about the empty-payload edge case...",
        "Would you be open to extracting this into a pure helper so we can unit-test it directly?",
        "Non-blocking nitpick: feel free to merge as-is and address this naming tweak later.",
      ],
      phoneticTargets: [
        "Collaborative rising-question intonation ('Would you be open to...?') instead of blunt commands",
        "Clear articulation of syntax terms ('brackets', 'async', 'null check', 'schema')",
        "Accurate stress in 're-FAC-tor' and 'co-VER-age'",
      ],
      dialogueTurns: [
        {
          speaker: "Elena (Senior Reviewer)",
          text: "Thanks for keeping PR 418 focused! The new rate-limiter middleware reads super cleanly.",
        },
        {
          speaker: "Elena (Senior Reviewer)",
          text: "One quick thing I noticed on line 84: if the KV store times out, the catch block swallows the error silently. What do you think about logging a warning and failing open?",
        },
        {
          speaker: "Tomas (PR Author)",
          text: "Good catch — I missed that timeout edge case. I'll add a structured warning log and a unit test for it right now.",
        },
        {
          speaker: "Elena (Senior Reviewer)",
          text: "Awesome, once that test is green I'm happy to approve!",
        },
      ],
      minimalPair: {
        wordA: "live",
        wordB: "leave",
        ipaA: "/lɪv/",
        ipaB: "/liːv/",
        contrastFeature: "Short /ɪ/ vs. long /iː/ in code review & deployment",
        tip: "Keep 'live' (verb: /lɪv/) short and relaxed vs. holding long /iː/ in 'leave a comment' (/liːv/). Note 'live production' uses /laɪv/.",
        audioSentence: "I'm going to leave one non-blocking suggestion on your pull request.",
      },
      workplaceReading: {
        channel: "pr_diff",
        sender: "GitHub PR #418 — Billing Retry Worker",
        subject: "Diff Review: src/billing/retry.ts (+92 / -14)",
        body: "Line 44: `catch (err) { return true; }` silently marks failed charges as succeeded. Author note: 'Built quickly before demo, happy to iterate.'",
        question: "Which review comment is both technically sharp and psychologically safe?",
        options: [
          "Thanks for getting this up fast! On line 44, returning `true` in `catch` could mask real charge failures — let's rethrow or return `{ ok: false }` and add a failure-path test before merging.",
          "Line 44 is terrible and will break production. Fix it.",
          "LGTM! Approved so we don't delay the demo.",
        ],
        correctAnswer:
          "Thanks for getting this up fast! On line 44, returning `true` in `catch` could mask real charge failures — let's rethrow or return `{ ok: false }` and add a failure-path test before merging.",
        explanation: "Never rubber-stamp silent failure bugs, and always explain the concrete production risk constructively.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "GitHub PR #418 Comment Thread",
        incomingMessage:
          "Hey! Could you review my PR before 3 PM? Especially check whether my `catch` block on line 44 looks safe.",
        instructions:
          "Write a constructive 3-sentence PR review comment praising clarity, flagging the silent `catch` bug on line 44, and proposing a unit test for the error path.",
        prompt: "Draft a constructive GitHub PR review comment for PR #418.",
      },
      spokenPrompts: [
        "Walk a teammate through a 30-second summary of your latest pull request.",
        "Politely request a unit test for an uncovered error edge case.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-2",
          title: "Live Pair Code Review",
          setting: "Screen-share PR review with a remote teammate.",
          roles: ["Senior Reviewer", "PR Author"],
          objectives: [
            "Acknowledge one positive aspect of the PR first",
            "Raise a real error-handling edge case constructively",
            "Agree on a small, clear fix before merging",
          ],
          evaluationCriteria: ["Constructive tone", "Precise technical phrasing", "Collaborative agreement"],
          openingLine:
            "Hey, thanks for hopping on! I pushed the billing retry PR — it passes the happy-path test, so I was hoping to merge it today.",
          twistPrompt:
            "Push back gently saying you're short on time before Friday's demo and ask if the error test can wait until next week.",
        },
      ],
      createApplyTask: {
        title: "Pull Request Walkthrough Voice Note",
        prompt:
          "Record a 60-second Loom-style audio walkthrough of a pull request: explain the problem solved, one key trade-off you made, and how reviewers should test it.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "se-mod-3",
      order: 3,
      title: "Architecture RFCs, System Design & Trade-Off Debates",
      mission: "Present system architecture proposals clearly and defend trade-offs with structured evidence.",
      competencyIds: ["EN.B1.SPEAK.EXPLAIN_CONCEPTS", "EN.B1.VOCAB.ARCHITECTURE", "EN.B1.GRAMMAR.CONDITIONALS"],
      vocabulary: ["latency", "scalability", "bottleneck", "invalidation", "throughput", "resilience"],
      vocabularyItems: [
        {
          term: "bottleneck",
          meaning: "The single slowest stage that limits total system performance.",
          example: "Our profiling showed that synchronous PDF rendering is the main API bottleneck.",
        },
        {
          term: "latency",
          meaning: "The round-trip time from request initiation to first usable response.",
          example: "Moving read-heavy catalog queries to Cloudflare edge caching cut p95 latency to 80ms.",
        },
        {
          term: "invalidation",
          meaning: "Expiring or purging stale cached entries when underlying records change.",
          example: "The main risk of edge caching is cache invalidation after a course is updated.",
        },
        {
          term: "resilience",
          meaning: "A system's ability to degrade gracefully during partial provider outages.",
          example: "Adding a cascaded voice fallback significantly improves Coach resilience.",
        },
        {
          term: "scalability",
          meaning: "How cleanly a system handles 10x traffic without linear cost explosions.",
          example: "Stateless Workers give us strong horizontal scalability during exam peaks.",
        },
      ],
      grammarStructures: [
        "If we decouple audio synthesis into an async worker, API response latency drops under 150ms.",
        "Compared to a microservice split right now, a modular monolith keeps deployment much simpler.",
        "That is a fair concern about cache staleness — we can mitigate it with versioned keys.",
      ],
      phoneticTargets: [
        "Primary word stress in multisyllabic tech nouns ('AR-chi-tec-ture', 'sca-la-BIL-i-ty', 're-SIL-ience')",
        "Confident pausing before stating trade-offs ('The upside is...; the trade-off is...')",
        "Clear linking across conditional clauses",
      ],
      dialogueTurns: [
        {
          speaker: "Sofia (Staff Engineer)",
          text: "In this RFC, we're deciding whether to cache published courses at the edge or query Firestore on every request.",
        },
        {
          speaker: "Kenji (Tech Lead)",
          text: "Edge caching sounds great for latency, but what happens if a teacher updates a lesson and learners see stale content?",
        },
        {
          speaker: "Sofia (Staff Engineer)",
          text: "Great question. If we key each cache entry by `courseVersion`, any publish increments the version and bypasses stale entries immediately.",
        },
        {
          speaker: "Kenji (Tech Lead)",
          text: "That cleanly solves invalidation without adding extra operational complexity. Let's approve Option B.",
        },
      ],
      minimalPair: {
        wordA: "cache",
        wordB: "catch",
        ipaA: "/kæʃ/",
        ipaB: "/kætʃ/",
        contrastFeature: "Fricative /ʃ/ vs. affricate /tʃ/ in technical vocabulary",
        tip: "Keep smooth continuous airflow at the end of 'cache' (/kæʃ/, identical to 'cash') versus the crisp stop-release in 'try/catch' (/kætʃ/).",
        audioSentence: "We wrap the edge cache lookup inside a resilient try-catch block.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Architecture Review Board — RFC-029",
        subject: "Decision Request: Monolith vs. Microservices for Reporting",
        body: "Team size: 5 engineers. Reporting traffic spikes once a month. Option A (Modular service inside existing backend): 1 week to build, zero new infra. Option B (New Kubernetes microservice): 5 weeks to build, separate CI/observability stack.",
        question: "Which recommendation best demonstrates pragmatic senior engineering judgment?",
        options: [
          "Recommend Option A (modular backend service) now to ship in one week, keeping clean interfaces in case traffic later justifies extracting it.",
          "Choose Option B immediately because microservices always look more scalable on diagrams.",
          "Delay reporting for two quarters until the team grows to twenty engineers.",
        ],
        correctAnswer:
          "Recommend Option A (modular backend service) now to ship in one week, keeping clean interfaces in case traffic later justifies extracting it.",
        explanation: "Pragmatic architecture matches team size and traffic profile while keeping future extraction reversible.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Engineering RFC Thread (#rfc-029)",
        incomingMessage:
          "Can you post a 3-sentence summary defending Option A over Option B for our 5-person team?",
        instructions:
          "Write a concise 3-sentence architecture recommendation stating the upside, acknowledging one trade-off, and defining when you would revisit Option B.",
        prompt: "Post your concise RFC-029 architecture recommendation.",
      },
      spokenPrompts: [
        "Explain one concrete upside and one trade-off of adding edge caching.",
        "Respond calmly to a Tech Lead questioning cache invalidation risk.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-3",
          title: "Architecture RFC Review Meeting",
          setting: "Weekly system design review with US/LATAM staff engineers.",
          roles: ["Backend Engineer", "Skeptical Tech Lead"],
          objectives: [
            "Propose a clean caching or queue design with measurable impact",
            "Acknowledge one real risk honestly",
            "Explain a concrete mitigation clearly",
          ],
          evaluationCriteria: ["Logical argument flow", "Accurate stress on tech nouns", "Balanced conditional framing"],
          openingLine:
            "I read your RFC on adding edge caching. Cutting p95 latency sounds nice, but aren't we inviting nasty stale-data bugs?",
          twistPrompt:
            "Ask how much extra monthly cost this adds and whether a simpler database index would get 80% of the benefit.",
        },
      ],
      createApplyTask: {
        title: "One-Minute Architecture Pitch",
        prompt:
          "Record a 60-second audio proposing an architectural improvement (such as edge caching or async queues): state the bottleneck, the measurable upside, one honest trade-off, and your mitigation.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "se-mod-4",
      order: 4,
      title: "Incident War Rooms, Bug Reports & Postmortems",
      mission: "Communicate clearly under production pressure with crisp incident updates, mitigation plans, and blameless postmortems.",
      competencyIds: ["EN.B1.SPEAK.DESCRIBE_PROBLEM", "EN.B1.VOCAB.DEBUGGING", "EN.B1.LISTEN.INCIDENT_CALL"],
      vocabulary: ["root cause", "rollback", "mitigation", "regression", "stack trace", "blameless"],
      vocabularyItems: [
        {
          term: "rollback",
          meaning: "Reverting production to the last known healthy release to stop customer impact.",
          example: "We triggered an immediate rollback to build 4.18 while we investigate the 500 errors.",
        },
        {
          term: "mitigation",
          meaning: "A fast action that stops user pain before the permanent root-cause fix lands.",
          example: "Disabling the new flag acted as an instant mitigation within four minutes.",
        },
        {
          term: "root cause",
          meaning: "The underlying technical defect that triggered an outage.",
          example: "The root cause was an unindexed query timing out under peak morning logins.",
        },
        {
          term: "regression",
          meaning: "A previously working feature that broke after a recent change.",
          example: "A regression in yesterday's auth middleware broke Safari cookie refreshes.",
        },
        {
          term: "blameless",
          meaning: "An incident review culture focused on fixing systems and guardrails, not blaming individuals.",
          example: "Our blameless postmortem identified two missing CI smoke tests.",
        },
      ],
      grammarStructures: [
        "Here is our current status: login errors spiked at 9:12 AM EST, impacting roughly 15% of Safari users.",
        "Immediate mitigation is live — we rolled back release 4.19 and error rates are back to 0.1%.",
        "Next update in fifteen minutes once we confirm the root cause from the Worker logs.",
      ],
      phoneticTargets: [
        "Measured, calm cadence under urgency (avoiding rushed speech during outages)",
        "Clear error codes and release versions ('HTTP five-hundred', 'release four-dot-one-nine')",
        "Accurate pronunciation of 'en-VI-ron-ment', 're-pro-DUCE', and 're-GRES-sion'",
      ],
      dialogueTurns: [
        {
          speaker: "Maya (Incident Commander)",
          text: "Thanks for joining the Sev-2 bridge. Carlos, give us a 20-second status on the checkout 500s.",
        },
        {
          speaker: "Carlos (On-Call Engineer)",
          text: "Checkout 500s started at 9:12 AM right after release 4.19 went live, affecting about 12% of requests.",
        },
        {
          speaker: "Carlos (On-Call Engineer)",
          text: "I rolled back to 4.18 two minutes ago — error rates already dropped back to normal. I'm pulling the stack trace now to confirm root cause.",
        },
        {
          speaker: "Maya (Incident Commander)",
          text: "Awesome call rolling back first. Post an update in #incidents and let's sync in ten minutes.",
        },
      ],
      minimalPair: {
        wordA: "crash",
        wordB: "clash",
        ipaA: "/kræʃ/",
        ipaB: "/klæʃ/",
        contrastFeature: "Initial consonant clusters /kr/ vs. /kl/ in debugging",
        tip: "Keep the /r/ glide crisp in 'crash' and 'root cause' versus tongue-tip contact on /l/ in 'clash' and 'clean'.",
        audioSentence: "We reproduced the Safari crash in staging and rolled back cleanly.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "#incidents — Sev-2 Active",
        subject: "09:18 EST — Checkout API 500 Spike",
        body: "Impact: 12% of Stripe checkout starts failing with HTTP 500. Cause suspected: new Zod schema rejecting optional `couponCode: null`. Mitigation: rollback to v4.18 completed at 09:16; error rate now 0.08%. Permanent fix PR ready in 30 mins.",
        question: "What should your 09:20 stakeholder update in #incidents lead with?",
        options: [
          "Mitigation confirmed: rollback to v4.18 restored error rates to 0.08%; suspected cause is a null coupon validation regression, permanent fix PR coming in 30 minutes.",
          "A long stack trace blaming the developer who merged the Zod schema yesterday.",
          "Wait until the permanent fix deploys before telling stakeholders anything.",
        ],
        correctAnswer:
          "Mitigation confirmed: rollback to v4.18 restored error rates to 0.08%; suspected cause is a null coupon validation regression, permanent fix PR coming in 30 minutes.",
        explanation: "Stakeholders need status, user impact, mitigation state, and next update time — blamelessly and concisely.",
      },
      asyncTask: {
        channel: "slack",
        incomingSender: "Incident Commander (#incidents)",
        incomingMessage:
          "Post a crisp 3-line stakeholder update confirming mitigation, suspected root cause, and next checkpoint time.",
        instructions:
          "Write a calm, blameless 3-line Slack incident update covering Status/Mitigation, Suspected Root Cause, and Next Update.",
        prompt: "Draft the stakeholder update in #incidents for the Checkout API Sev-2.",
      },
      spokenPrompts: [
        "Report an active Sev-2 outage status and rollback mitigation in 25 seconds.",
        "Describe exact steps to reproduce a staging bug clearly.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-4",
          title: "Sev-2 Production War Room Call",
          setting: "Emergency Zoom bridge during a checkout error spike.",
          roles: ["On-Call Engineer", "VP of Engineering"],
          objectives: [
            "State exact impact and start time calmly",
            "Confirm whether rollback/mitigation has stopped customer pain",
            "Commit to a clear next-update checkpoint",
          ],
          evaluationCriteria: ["Calm clarity under pressure", "Status-first structure", "Blameless phrasing"],
          openingLine:
            "I just got paged about checkout errors — are customers still blocked right now, and what's our immediate plan?",
          twistPrompt:
            "Ask sharply who broke production and whether we should freeze all deployments for the rest of the week.",
        },
      ],
      createApplyTask: {
        title: "Spoken Incident Update & Bug Repro",
        prompt:
          "Record a 45-second calm, structured incident briefing covering current impact, completed rollback mitigation, suspected root cause, and next steps.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "se-mod-5",
      order: 5,
      title: "Sprint Demos & Stakeholder Storytelling",
      mission: "Present technical features to executives and clients by leading with user value, clear narration, and smooth transitions.",
      competencyIds: ["EN.B1.SPEAK.PRESENT_FEATURE", "EN.B1.VOCAB.UI_UX", "EN.B1.PRAG.NON_TECHNICAL_COMMS"],
      vocabulary: ["workflow", "streamline", "rollout", "milestone", "adoption", "self-serve"],
      vocabularyItems: [
        {
          term: "streamline",
          meaning: "To remove manual friction and make a user workflow faster.",
          example: "This update streamlines teacher onboarding from twelve minutes down to two.",
        },
        {
          term: "workflow",
          meaning: "The end-to-end sequence of steps a user follows to achieve a goal.",
          example: "Let me walk you through the new self-serve checkout workflow.",
        },
        {
          term: "rollout",
          meaning: "A phased release of a new feature to customers.",
          example: "We are starting a 20% beta rollout on Monday before general availability.",
        },
        {
          term: "self-serve",
          meaning: "Designed so users can complete tasks independently without support tickets.",
          example: "Self-serve invoice downloads cut billing support volume by 35%.",
        },
        {
          term: "adoption",
          meaning: "How actively users embrace and repeatedly use a launched feature.",
          example: "Early pilot adoption reached 78% within the first ten days.",
        },
      ],
      grammarStructures: [
        "Before we jump into the screen, here is the user problem we set out to solve this sprint.",
        "As you can see on the dashboard, managers can now export verified reports in one click.",
        "That is a great question about mobile support — I'll note it for our Q2 roadmap and follow up after the call.",
      ],
      phoneticTargets: [
        "Engaging presentation pitch variation and deliberate pauses between demo steps",
        "Clean transition signposts ('First... Next... Finally...')",
        "Clear vowel contrast in 'live demo' (/laɪv/) vs 'leave feedback' (/liːv/)",
      ],
      dialogueTurns: [
        {
          speaker: "Daniela (Frontend Engineer)",
          text: "Hi everyone! Today I'm excited to demo our new self-serve Career Track dashboard, which streamlines how learners launch industry modules.",
        },
        {
          speaker: "Daniela (Frontend Engineer)",
          text: "As you can see here, the system automatically checks their CEFR level and shows real progress across all six modules.",
        },
        {
          speaker: "Hannah (Product Director)",
          text: "Love how clean that looks! Can enterprise admins customize which tracks show up for their cohorts?",
        },
        {
          speaker: "Daniela (Frontend Engineer)",
          text: "Great question — today Business contracts unlock all four flagship tracks automatically, and per-cohort filtering is scoped for Wave 2.",
        },
      ],
      minimalPair: {
        wordA: "walk",
        wordB: "work",
        ipaA: "/wɔːk/",
        ipaB: "/wɜːrk/",
        contrastFeature: "Open /ɔː/ (silent 'l') vs. r-colored /ɜːr/ in presentations",
        tip: "Drop the 'l' completely in 'walk you through' (/wɔːk/) versus curling the tongue for /r/ in 'how it works' (/wɜːrk/).",
        audioSentence: "Let me walk you through how the new dashboard workflow works.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "Product Director — Demo Day Prep",
        subject: "3-Minute Sprint Demo Guidelines",
        body: "Audience: CEO, Sales Lead, and 2 enterprise clients. Keep demos to 3 minutes: (1) 30s customer pain point, (2) 90s live click-through, (3) 60s rollout date & Q&A. Avoid diving into database schemas unless asked.",
        question: "How should an engineer open their 3-minute Sprint Demo for this audience?",
        options: [
          "Start with a 30-second summary of the customer pain point and measurable time saved, then click through the live flow.",
          "Spend two minutes explaining the Firestore indexes and TypeScript generics before showing the UI.",
          "Read every Jira ticket ID completed in Sprint 14 line by line.",
        ],
        correctAnswer:
          "Start with a 30-second summary of the customer pain point and measurable time saved, then click through the live flow.",
        explanation: "Outcome-first storytelling keeps executive and client audiences engaged.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Sales Lead (Post-Demo Follow-Up)",
        incomingMessage:
          "Awesome demo! Could you send me a 3-sentence non-technical blurb I can forward to our enterprise prospect?",
        instructions:
          "Write a clear, non-technical 3-sentence feature summary highlighting user value, time saved, and the Monday beta rollout date.",
        prompt: "Draft a client-ready feature summary email for the Sales Lead.",
      },
      spokenPrompts: [
        "Open a Sprint Demo by framing the customer pain point in 20 seconds.",
        "Park an out-of-scope stakeholder feature request smoothly without losing demo momentum.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-5",
          title: "Executive Sprint Demo & Live Q&A",
          setting: "Bi-weekly Sprint Demo with Product and Enterprise stakeholders.",
          roles: ["Product Engineer", "VP of Product"],
          objectives: [
            "Open with user value rather than code jargon",
            "Narrate a 2-step workflow transition smoothly",
            "Answer a roadmap question crisply and honestly",
          ],
          evaluationCriteria: ["Non-technical clarity", "Confident pacing", "Graceful Q&A handling"],
          openingLine:
            "We have three minutes before the client call — show us what your squad shipped this sprint and why customers will care!",
          twistPrompt:
            "Interrupt politely to ask whether this works offline on slow mobile networks right now.",
        },
      ],
      createApplyTask: {
        title: "90-Second Feature Demo Narration",
        prompt:
          "Record a 60–90 second audio narrating a feature demo for non-technical stakeholders: open with the user pain point, walk through two screens clearly, and close with the rollout milestone.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "se-mod-6",
      order: 6,
      title: "Global Technical Interviews & STAR Storytelling",
      mission: "Articulate past impact, architectural decisions, and career goals clearly in US/global engineering interviews.",
      competencyIds: ["EN.B1.SPEAK.DISCUSS_EXPERIENCE", "EN.B1.VOCAB.CAREER", "EN.B1.PRAG.INTERVIEW_SKILLS"],
      vocabulary: ["ownership", "impact", "mentored", "architected", "measurable", "collaboration"],
      vocabularyItems: [
        {
          term: "measurable",
          meaning: "Quantified with concrete numbers such as latency, uptime, or cost savings.",
          example: "My caching redesign had a measurable impact: API costs dropped 42%.",
        },
        {
          term: "architected",
          meaning: "Designed the core structure and contracts of a software system.",
          example: "I architected our multi-tenant authorization layer across six web apps.",
        },
        {
          term: "mentored",
          meaning: "Guided junior teammates through code reviews and pairing.",
          example: "I mentored three junior engineers through their first production releases.",
        },
        {
          term: "ownership",
          meaning: "Leading a project end-to-end from design through monitoring in production.",
          example: "I took full ownership of migrating our webhooks with zero downtime.",
        },
        {
          term: "realized",
          meaning: "Became aware of an insight (distinct from Spanish 'realizar' = 'carry out / implement').",
          example: "Once we profiled production, we realized the bottleneck was serialization.",
          falseFriendNote: "Avoid using 'realize' for 'carry out/build' — use 'implement', 'deliver', or 'build' instead.",
        },
      ],
      grammarStructures: [
        "In my previous role, I owned the payments backend serving 40,000 monthly learners.",
        "One tough challenge I overcame was cutting checkout latency from 2.4 seconds down to 300ms.",
        "Looking back, the biggest lesson was adding load tests before every schema migration.",
      ],
      phoneticTargets: [
        "Clear past-tense -ed articulation in STAR verbs ('implemented', 'reduced', 'launched')",
        "Confident, deliberate pausing instead of rapid filler words",
        "Crisp pronunciation of framework and tooling names ('TypeScript', 'PostgreSQL', 'Cloudflare')",
      ],
      dialogueTurns: [
        {
          speaker: "Rachel (Engineering Recruiter)",
          text: "Tell me about a challenging production problem you owned end-to-end and what impact it had.",
        },
        {
          speaker: "Mateo (Candidate)",
          text: "Sure! At my last company, our audio upload pipeline timed out for 18% of mobile users on 3G networks.",
        },
        {
          speaker: "Mateo (Candidate)",
          text: "I implemented presigned direct-to-R2 uploads with Safari MIME negotiation and retry backoff. Within two weeks, upload failures dropped below 1%.",
        },
        {
          speaker: "Rachel (Engineering Recruiter)",
          text: "That's a super crisp STAR example — our engineering panel is going to love hearing how you measured that.",
        },
      ],
      minimalPair: {
        wordA: "lead",
        wordB: "led",
        ipaA: "/liːd/",
        ipaB: "/led/",
        contrastFeature: "Present /liːd/ vs. past /led/ in career storytelling",
        tip: "Hold long /iː/ for 'I lead a squad today' (/liːd/) versus short open /e/ for 'Last year I led the migration' (/led/).",
        audioSentence: "Last year I led a four-engineer migration to edge workers.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Hiring Panel Prep — Senior Full-Stack Loop",
        subject: "Behavioral Round Rubric (STAR + Ownership)",
        body: "Interviewers score highest when candidates: (1) distinguish 'I' vs 'we' clearly, (2) quantify the before/after result, (3) reflect honestly on one thing they would improve next time.",
        question: "What makes a behavioral interview answer stand out on this rubric?",
        options: [
          "Clearly state your specific contribution ('I implemented...'), share before/after metrics, and mention one concrete lesson learned.",
          "Always say 'we' for every step so you sound humble even if your role becomes unclear.",
          "Claim your architecture was flawless with zero trade-offs or lessons.",
        ],
        correctAnswer:
          "Clearly state your specific contribution ('I implemented...'), share before/after metrics, and mention one concrete lesson learned.",
        explanation: "Global hiring panels look for personal accountability, measurable impact, and reflective maturity.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Rachel Kim (Technical Recruiter)",
        incomingMessage:
          "Great speaking with you! Could you reply with a short 3-sentence highlight of your proudest project and your availability for the technical panel?",
        instructions:
          "Write a polished 3-sentence follow-up email summarizing one quantified engineering win (avoiding the false friend 'realize') and sharing two interview windows.",
        prompt: "Write your post-screen follow-up email to Rachel Kim.",
      },
      spokenPrompts: [
        "Deliver a 60-second engineering elevator pitch highlighting stack, domain, and measurable impact.",
        "Tell a 45-second STAR story about solving a tricky production bug.",
      ],
      rolePlayScenarios: [
        {
          id: "se-rp-6",
          title: "US/Global Engineering Hiring Screen",
          setting: "First-round video interview with an international tech recruiter.",
          roles: ["Software Engineer Candidate", "Senior Technical Recruiter"],
          objectives: [
            "Deliver a concise, confident background summary",
            "Answer one behavioral question using STAR with measurable results",
            "Ask one thoughtful question about the engineering team",
          ],
          evaluationCriteria: ["STAR clarity", "Quantified impact", "Accurate past-tense verbs"],
          openingLine:
            "Thanks for making time today! Walk me through your recent engineering work and one project where you made a measurable impact.",
          twistPrompt:
            "Ask about a technical decision that didn't go as planned and what you learned from it.",
        },
      ],
      createApplyTask: {
        title: "60-Second Engineering Elevator Pitch",
        prompt:
          "Record a polished 60-second professional introduction covering your core stack, one quantified STAR achievement, and the kind of global engineering team you want to join next.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};

// ============================================================================
// TRACK 4 (NEW LATAM FLAGSHIP): REMOTE OPS, EXECUTIVE SUPPORT & B2B SALES (B1 -> B2)
// ============================================================================
const REMOTE_OPS_B2B_SALES_TRACK: SpecializedIndustryTrack = {
  id: "track-remote-ops-b2b-sales",
  slug: "career-remote-ops-b2b-sales",
  legacySlugs: ["remote-ops-b2b-sales"],
  industryCode: "REMOTE_OPS_SALES",
  title: "Remote Operations, Executive Support & B2B Sales",
  titleEs: "Inglés para Operaciones Remotas y Ventas B2B",
  description:
    "Built for LATAM remote professionals landing USD-paying roles as Executive Assistants, Operations Coordinators, SDRs, Account Executives, and Customer Success Managers for US and global companies.",
  targetIndustry: "Remote Ops & B2B Sales",
  minimumCefrLevel: "B1",
  targetCefrLevel: "B2",
  estimatedHours: 16,
  careerOutcome:
    "Run US executive calendars, lead B2B discovery calls, handle pricing objections smoothly, and own client onboarding and renewals.",
  readinessCheck: [
    {
      id: "ops-rc-1",
      prompt: "Two US executives need to reschedule across Eastern and Pacific time zones. Which email phrasing prevents confusion?",
      options: [
        "Could we move our sync to Thursday at 2:00 PM EST (11:00 AM PST)? I have attached an updated calendar invite for your review.",
        "Let's move the call to Thursday at two, please tell me if you can.",
        "I compromise to change the meeting to Thursday afternoon.",
      ],
      correctAnswer:
        "Could we move our sync to Thursday at 2:00 PM EST (11:00 AM PST)? I have attached an updated calendar invite for your review.",
      competencyId: "EN.B1.ONLINE.REMOTE_OPS_SALES_M1",
      explanation: "Always state explicit time zones and avoid the false friend 'compromise' for Spanish 'comprometerse' (use 'commit').",
    },
    {
      id: "ops-rc-2",
      prompt: "On a B2B discovery call, which open-ended question uncovers real buyer urgency?",
      options: [
        "What is the biggest bottleneck costing your team time right now if nothing changes this quarter?",
        "Do you want to buy our platform this month?",
        "Can I show you all twenty features on my slide deck first?",
      ],
      correctAnswer:
        "What is the biggest bottleneck costing your team time right now if nothing changes this quarter?",
      competencyId: "EN.B1.SPEAK.DISCOVERY_CALL",
      explanation: "Consultative B2B discovery explores business pain and cost of inaction before pitching features.",
    },
    {
      id: "ops-rc-3",
      prompt: "A prospect says 'Your software looks great, but it's over our budget.' What is the strongest first response?",
      options: [
        "I appreciate you sharing that openly. When you compare it to your budget, is the gap the upfront annual payment or total monthly cost per seat?",
        "Okay, I can give you 40% off right now if you sign today.",
        "Actually our software is cheap compared to competitors.",
      ],
      correctAnswer:
        "I appreciate you sharing that openly. When you compare it to your budget, is the gap the upfront annual payment or total monthly cost per seat?",
      competencyId: "EN.B1.PRAG.OBJECTION_HANDLING",
      explanation: "Clarify the exact budget constraint before discounting or defending price.",
    },
    {
      id: "ops-rc-4",
      prompt: "Which sentence uses 'commit' (not 'compromise') accurately in a client onboarding kickoff?",
      options: [
        "We can commit to completing your CRM data migration by Friday at 5:00 PM EST.",
        "We compromise to finish your migration on Friday.",
        "We pretend to have your migration done by Friday.",
      ],
      correctAnswer: "We can commit to completing your CRM data migration by Friday at 5:00 PM EST.",
      competencyId: "EN.B1.VOCAB.REMOTE_OPS",
      explanation: "Spanish 'comprometerse' = 'commit' and 'pretender' = 'intend/aim' — mastering false friends projects executive polish.",
    },
  ],
  modules: [
    {
      id: "ops-mod-1",
      order: 1,
      title: "Executive Inbox, Calendar Triage & Async Ops",
      mission: "Coordinate US/global leadership schedules, time zones, and action-first executive updates without back-and-forth.",
      competencyIds: ["EN.B1.SPEAK.COORDINATION", "EN.B1.VOCAB.REMOTE_OPS", "EN.B1.PRAG.EXECUTIVE_TONE"],
      vocabulary: ["time zone", "reschedule", "action item", "bandwidth", "follow up", "commit"],
      vocabularyItems: [
        {
          term: "bandwidth",
          meaning: "Available time and capacity on a team member's schedule.",
          example: "Does Sarah have bandwidth on Thursday morning for a 20-minute vendor review?",
        },
        {
          term: "action item",
          meaning: "A specific task with a named owner and due date resulting from a meeting.",
          example: "Here are the three action items and owners from today's leadership sync.",
        },
        {
          term: "commit",
          meaning: "To promise a deliverable or deadline reliably.",
          example: "We can commit to sending the board deck by Wednesday at 4:00 PM EST.",
          falseFriendNote: "Spanish 'comprometerse' means 'commit', NOT 'compromise' (which means 'ceder / poner en riesgo').",
        },
        {
          term: "reschedule",
          meaning: "To move a meeting to a new date or time with clear options.",
          example: "A client conflict came up — could we reschedule to Friday at 10:00 AM EST?",
        },
        {
          term: "follow up",
          meaning: "To check back politely on an unanswered email or pending deliverable.",
          example: "Just following up on the vendor contract so we stay on track for Monday.",
        },
      ],
      grammarStructures: [
        "To save back-and-forth, here are two open slots: Tuesday at 2:00 PM EST or Wednesday at 11:00 AM EST.",
        "Bottom line up front: the vendor signed the NDA, and we need your approval on budget by 4:00 PM EST.",
        "I have updated the calendar invite and attached the pre-read agenda for everyone.",
      ],
      phoneticTargets: [
        "Crisp consonant clusters in 'schedule' (/ˈskedʒuːl/), 'reschedule', and 'bandwidth'",
        "Clear time-zone acronyms ('E-S-T', 'P-S-T', 'U-T-C') with deliberate pacing",
        "Confident, concise executive tone without over-apologizing",
      ],
      dialogueTurns: [
        {
          speaker: "Laura (Operations Coordinator)",
          text: "Hi Alex! Quick calendar check: your investor call on Thursday overlaps with the Q3 product review.",
        },
        {
          speaker: "Alex (US Founder)",
          text: "Good catch, Laura. The investor call can't move — can you shift the product review to Friday morning?",
        },
        {
          speaker: "Laura (Operations Coordinator)",
          text: "On it. Everyone is free Friday at 10:30 AM EST, which is 7:30 AM PST for Maya — should I offer 11:30 AM EST instead so she isn't rushed?",
        },
        {
          speaker: "Alex (US Founder)",
          text: "Yes, 11:30 AM EST is way more considerate. Go ahead and send the updated invite with the pre-read link.",
        },
      ],
      minimalPair: {
        wordA: "slot",
        wordB: "slow",
        ipaA: "/slɑːt/",
        ipaB: "/sloʊ/",
        contrastFeature: "Onset /sl/ clarity & crisp final /t/ release in scheduling",
        tip: "Start directly with /s/ (no extra vowel before 'slot' or 'schedule') and tap the final /t/ cleanly.",
        audioSentence: "We have an open thirty-minute slot on Thursday at two o'clock Eastern.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Alex Vance (CEO — New York, EST)",
        subject: "Fwd: Urgent Vendor Call + Board Deck",
        body: "Laura — please move my 2 PM EST vendor call to tomorrow morning, confirm Maya (San Francisco, PST) can join after 9 AM her time, and ping Finance for the Q2 revenue slide before 5 PM EST.",
        question: "What is the earliest valid meeting time that works for both Alex (EST) and Maya (PST)?",
        options: [
          "12:00 PM EST (which is 9:00 AM PST for Maya in San Francisco).",
          "9:00 AM EST (which is 6:00 AM PST for Maya).",
          "10:00 AM EST without checking Maya's Pacific time zone.",
        ],
        correctAnswer: "12:00 PM EST (which is 9:00 AM PST for Maya in San Francisco).",
        explanation: "EST is 3 hours ahead of PST; proactive time-zone math is a core remote executive-ops skill.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Vendor Account Lead (New York)",
        incomingMessage:
          "Hi Laura, I saw Alex's conflict at 2 PM EST today. What times work tomorrow for you, Alex, and Maya?",
        instructions:
          "Write a concise, action-first 3-sentence email offering two specific time slots with BOTH EST and PST conversions and confirming you'll send the invite once confirmed.",
        prompt: "Draft a clear time-zone-aware rescheduling email to the vendor.",
      },
      spokenPrompts: [
        "Give a 25-second executive morning briefing covering two schedule conflicts and your proposed fix.",
        "Politely chase a delayed deliverable from Finance while keeping the deadline clear.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-1",
          title: "Daily Executive Sync & Priority Triage",
          setting: "5-minute morning Zoom huddle with a US startup founder.",
          roles: ["Remote Operations Coordinator", "Busy US Startup Founder"],
          objectives: [
            "Flag a calendar conflict concisely",
            "Propose a time-zone-friendly solution proactively",
            "Confirm one priority action item and deadline",
          ],
          evaluationCriteria: ["BLUF (bottom-line-up-front) clarity", "Accurate EST/PST conversion", "Confident executive tone"],
          openingLine:
            "Hey! I only have three minutes before my board call — what's urgent on my calendar today?",
          twistPrompt:
            "Ask if you can also push back an external client demo that was confirmed yesterday without looking unprofessional.",
        },
      ],
      createApplyTask: {
        title: "Executive Async Voice Memo",
        prompt:
          "Record a 40-second bottom-line-up-front Slack voice update for your US founder summarizing a rescheduled cross-timezone meeting, one pending Finance slide, and your exact follow-up deadline.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "ops-mod-2",
      order: 2,
      title: "B2B Discovery Calls & Consultative Qualification",
      mission: "Run structured 15-minute B2B discovery calls that uncover buyer pain, budget, and decision timeline.",
      competencyIds: ["EN.B1.SPEAK.DISCOVERY_CALL", "EN.B1.LISTEN.BUYER_NEEDS", "EN.B1.VOCAB.B2B_SALES"],
      vocabulary: ["discovery call", "pain point", "stakeholder", "qualification", "timeline", "next steps"],
      vocabularyItems: [
        {
          term: "pain point",
          meaning: "A recurring business friction costing a prospect time, revenue, or accuracy.",
          example: "Our biggest pain point is manual invoice reconciliation taking twelve hours a week.",
        },
        {
          term: "stakeholder",
          meaning: "Any decision-maker or budget owner involved in approving a purchase.",
          example: "Besides yourself, who else on your leadership team will weigh in on this decision?",
        },
        {
          term: "qualification",
          meaning: "Assessing whether a prospect has genuine fit, urgency, and authority.",
          example: "Strong discovery qualification saves both teams hours of unproductive demos.",
        },
        {
          term: "timeline",
          meaning: "The target date by which a buyer wants a solution live.",
          example: "Are you aiming to roll this out before Q3 starts, or later this year?",
        },
        {
          term: "next steps",
          meaning: "A concrete agreed calendar action at the close of every sales call.",
          example: "Before we wrap up, let's lock in clear next steps for Thursday's tailored demo.",
        },
      ],
      grammarStructures: [
        "Thanks for taking fifteen minutes today — to make this useful, what prompted you to explore a new solution right now?",
        "If I'm hearing you right, manual reporting is costing your team ten hours a week. How is that affecting client retention?",
        "Would it make sense to bring your Operations Lead into a 20-minute tailored demo next Tuesday?",
      ],
      phoneticTargets: [
        "Warm, curious rising-falling intonation on open discovery questions",
        "Crisp consonant articulation in 'stakeholder', 'qualification', and 'timeline'",
        "Active-listening paraphrasing pauses (never talking over prospects)",
      ],
      dialogueTurns: [
        {
          speaker: "Andres (SDR / B2B Specialist)",
          text: "Hi Megan, thanks for carving out fifteen minutes! Before I share anything on our side, what prompted your team to look at workflow automation this quarter?",
        },
        {
          speaker: "Megan (VP of Operations)",
          text: "Honestly, our support leads are spending ten hours a week manually copying client onboarding data between HubSpot and Slack.",
        },
        {
          speaker: "Andres (SDR / B2B Specialist)",
          text: "Ten hours a week adds up fast — especially when you're scaling. If you don't solve that before Q3, what gets delayed?",
        },
        {
          speaker: "Megan (VP of Operations)",
          text: "Our enterprise client launches slip by almost a full week. That's why we want something live by July.",
        },
      ],
      minimalPair: {
        wordA: "share",
        wordB: "chair",
        ipaA: "/ʃer/",
        ipaB: "/tʃer/",
        contrastFeature: "Smooth /ʃ/ vs. affricate /tʃ/ in client calls",
        tip: "Keep smooth, continuous airflow for /ʃ/ in 'share my screen' and 'solution' without inserting a /t/ stop.",
        audioSentence: "Before I share my screen, could you tell me your top priority this quarter?",
      },
      workplaceReading: {
        channel: "crm_note",
        sender: "HubSpot — Inbound Lead Brief",
        subject: "Lead: Megan Brooks, VP Ops @ BrightPath (120 seats)",
        body: "Source: Downloaded 'Scaling Remote Onboarding' guide. Tech stack: HubSpot + Slack. Notes: Previously tried a generic tool that lacked bilingual support. Goal: Confirm pain point, July timeline, and whether CFO joins the demo.",
        question: "Which discovery question best builds directly on this HubSpot brief?",
        options: [
          "I noticed you downloaded our onboarding guide and use HubSpot and Slack — where is the handoff breaking down most for your team today?",
          "Can you tell me what company you work for and how many employees you have?",
          "Let me jump right into our pricing sheet for 120 seats!",
        ],
        correctAnswer:
          "I noticed you downloaded our onboarding guide and use HubSpot and Slack — where is the handoff breaking down most for your team today?",
        explanation: "Referencing pre-call research proves preparation and unlocks deeper pain-point insights fast.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Megan Brooks (VP of Operations)",
        incomingMessage:
          "Thanks for the great discovery chat! Send over a quick recap of what we discussed so I can loop in our CFO for Tuesday's demo.",
        instructions:
          "Write a sharp 3-sentence post-discovery recap email summarizing Megan's 10-hour/week HubSpot pain point, her July target timeline, and Tuesday's demo agenda for her CFO.",
        prompt: "Draft a consultative post-discovery recap email to Megan Brooks.",
      },
      spokenPrompts: [
        "Open a 15-minute B2B discovery call warmly and set a clear agenda.",
        "Paraphrase a buyer's pain point and ask about decision stakeholders smoothly.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-2",
          title: "15-Minute B2B Discovery Call",
          setting: "Zoom discovery call with a US VP of Operations.",
          roles: ["B2B SDR / Account Executive", "US VP of Operations"],
          objectives: [
            "Set a brief 2-part agenda and ask an open discovery question",
            "Uncover business pain and target launch timeline",
            "Propose a clear next-step demo with key stakeholders",
          ],
          evaluationCriteria: ["Consultative listening", "Strong open questions", "Concrete next steps"],
          openingLine:
            "Hi! Thanks for connecting — I have a hard stop in fifteen minutes, so tell me quickly what your platform does.",
          twistPrompt:
            "Mention you aren't sure whether Finance will approve new software this quarter unless ROI is clear within 60 days.",
        },
      ],
      createApplyTask: {
        title: "B2B Discovery Opener & Value Recap",
        prompt:
          "Record a 45-second audio demonstrating how you open a B2B discovery call, validate a prospect's onboarding bottleneck, and lock in a stakeholder demo next Tuesday.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "ops-mod-3",
      order: 3,
      title: "Product Demos, ROI Framing & Objection Handling",
      mission: "Deliver tailored B2B demos anchored to ROI and handle pricing or timing objections calmly.",
      competencyIds: ["EN.B1.SPEAK.DEMO_ROI", "EN.B1.PRAG.OBJECTION_HANDLING", "EN.B1.VOCAB.VALUE_SELLING"],
      vocabulary: ["ROI", "payback period", "pilot", "objection", "total cost", "implementation"],
      vocabularyItems: [
        {
          term: "ROI",
          meaning: "Return on Investment — the measurable financial or time return relative to cost.",
          example: "Saving ten hours a week across four leads delivers positive ROI within six weeks.",
        },
        {
          term: "payback period",
          meaning: "How quickly a customer recovers the cost of a new product.",
          example: "Most mid-market teams hit full payback period inside their first two billing cycles.",
        },
        {
          term: "pilot",
          meaning: "A low-risk 30-day trial with clear success criteria before full rollout.",
          example: "We can start with a 30-day pilot for one department so your CFO sees real proof.",
        },
        {
          term: "implementation",
          meaning: "The setup, integration, and team training phase to go live.",
          example: "Standard HubSpot implementation takes four business days with zero engineering lift.",
        },
        {
          term: "objection",
          meaning: "A buyer concern about price, risk, timing, or switching effort.",
          example: "Treating a pricing objection as a request for clarity keeps trust high.",
        },
      ],
      grammarStructures: [
        "Earlier you mentioned losing ten hours a week on manual handoffs — watch how this single automation eliminates that step.",
        "I completely understand needing CFO sign-off. Is the main concern upfront annual cash flow or proving ROI first?",
        "What if we run a focused 30-day pilot with clear success metrics before committing to the full annual rollout?",
      ],
      phoneticTargets: [
        "Confident, unhurried downward pitch when stating pricing (never apologetic)",
        "Clear /p/ vs /b/ aspiration in 'payback', 'pilot', 'price' vs 'budget', 'billing'",
        "Smooth linking in consultative bridges ('What if we...', 'Based on what you shared...')",
      ],
      dialogueTurns: [
        {
          speaker: "Megan (VP of Operations)",
          text: "The HubSpot automation looks awesome, honestly, but $1,800 a month is above what we budgeted this quarter.",
        },
        {
          speaker: "Andres (Account Executive)",
          text: "I really appreciate you being upfront about budget, Megan. Just so I understand, is the stretch the monthly total or proving ROI before locking into an annual plan?",
        },
        {
          speaker: "Megan (VP of Operations)",
          text: "Mostly proving ROI to our CFO — he got burned by two tools last year that nobody used.",
        },
        {
          speaker: "Andres (Account Executive)",
          text: "That makes total sense. We can run a scoped 30-day pilot for one team at $450, and if it doesn't save at least eight hours a week, you walk away with zero annual obligation.",
        },
      ],
      minimalPair: {
        wordA: "pay",
        wordB: "bay",
        ipaA: "/peɪ/",
        ipaB: "/beɪ/",
        contrastFeature: "Aspirated voiceless /p/ vs. voiced /b/ in sales & pricing",
        tip: "Release a clear puff of air on initial /p/ in 'payback', 'pilot', and 'pricing' so numbers and terms project executive clarity.",
        audioSentence: "Our 30-day pilot shows clear payback before you commit to annual pricing.",
      },
      workplaceReading: {
        channel: "crm_note",
        sender: "Deal Desk — BrightPath Opportunity ($21.6k ARR)",
        subject: "Objection Playbook: CFO ROI Skepticism",
        body: "Prospect likes the product but CFO fears low adoption. Approved levers: (1) 30-day paid pilot ($450 credited toward annual plan), (2) quarterly billing option, (3) ROI calculator showing $4,200/mo labor savings vs $1,800/mo cost.",
        question: "What is the most effective way to address the CFO's skepticism without eroding deal value?",
        options: [
          "Propose the $450 30-day paid pilot with clear weekly time-saved metrics and share the $4,200/mo ROI breakdown.",
          "Slash the annual price by 50% immediately so the CFO says yes quickly.",
          "Tell the VP of Operations to convince the CFO on her own.",
        ],
        correctAnswer:
          "Propose the $450 30-day paid pilot with clear weekly time-saved metrics and share the $4,200/mo ROI breakdown.",
        explanation: "A structured paid pilot de-risks adoption while preserving full annual pricing power.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "David Chen (CFO, BrightPath)",
        incomingMessage:
          "Megan showed me the demo, and while it looks neat, we had low adoption on two tools last year. Why should we risk $21k right now?",
        instructions:
          "Write a calm, numbers-backed 3-sentence email to the CFO proposing the $450 30-day pilot (credited to annual) with a measurable time-saved benchmark.",
        prompt: "Reply to CFO David Chen addressing adoption risk with a low-risk pilot proposal.",
      },
      spokenPrompts: [
        "Tie a live product feature directly back to a customer's 10-hour/week pain point.",
        "Handle a 'too expensive' objection using a calm clarifying question.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-3",
          title: "Handling a CFO Budget & ROI Objection",
          setting: "Second-stage B2B demo call with VP Ops and CFO.",
          roles: ["Account Executive", "Skeptical CFO"],
          objectives: [
            "Acknowledge budget concern without getting defensive",
            "Clarify whether the objection is cash flow or adoption risk",
            "Propose a measurable 30-day pilot clearly",
          ],
          evaluationCriteria: ["Calm pricing poise", "Diagnostic questioning", "Clear ROI/pilot framing"],
          openingLine:
            "Look, the workflow looks nice, but $1,800 a month is steep and we're cutting software spend right now. Convince me this won't sit on a shelf.",
          twistPrompt:
            "Ask what happens to the $450 pilot fee if you decide to upgrade to the annual plan after 30 days.",
        },
      ],
      createApplyTask: {
        title: "ROI Objection Handling Audio",
        prompt:
          "Record a 45-second spoken response handling a CFO's budget objection: validate their caution, frame the $4,200/mo time savings clearly, and propose a low-risk 30-day pilot.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "ops-mod-4",
      order: 4,
      title: "Client Onboarding & Kickoff Meetings",
      mission: "Lead structured client kickoffs that align goals, milestones, and owners for rapid time-to-value.",
      competencyIds: ["EN.B1.SPEAK.LEAD_KICKOFF", "EN.B1.VOCAB.CUSTOMER_SUCCESS", "EN.B1.PRAG.ALIGNMENT"],
      vocabulary: ["kickoff", "time-to-value", "milestone", "deliverable", "point of contact", "sign-off"],
      vocabularyItems: [
        {
          term: "kickoff",
          meaning: "The initial onboarding meeting that sets goals, roles, and launch dates.",
          example: "Welcome to our kickoff call — our goal today is confirming our 14-day launch plan.",
        },
        {
          term: "time-to-value",
          meaning: "How quickly a new customer achieves their first measurable win after signing.",
          example: "Our onboarding checklist is designed for a 10-day time-to-value.",
        },
        {
          term: "point of contact",
          meaning: "The designated person responsible for day-to-day communication on each side.",
          example: "I will be your primary point of contact throughout onboarding and beyond.",
        },
        {
          term: "deliverable",
          meaning: "A tangible setup item or document completed by a specific date.",
          example: "Our Week-1 deliverable is connecting your HubSpot sandbox and running five test records.",
        },
        {
          term: "sign-off",
          meaning: "Formal client approval confirming a milestone is complete.",
          example: "Once your Ops Lead gives sign-off on sandbox testing, we switch to live traffic.",
        },
      ],
      grammarStructures: [
        "Welcome aboard! Today we will align on three things: your Day-30 success metric, key milestones, and weekly check-ins.",
        "To keep our launch on track for July 1, we will need HubSpot admin credentials by Wednesday at 3:00 PM EST.",
        "I will send a shared onboarding tracker right after this call with every owner and due date.",
      ],
      phoneticTargets: [
        "Confident facilitation voice for leading multi-person client Zoom rooms",
        "Clear stress in 'de-LIV-er-a-ble', 'MILE-stone', and 'on-BOARD-ing'",
        "Warm, structured transitions between agenda items",
      ],
      dialogueTurns: [
        {
          speaker: "Camila (Customer Success Manager)",
          text: "Welcome aboard, BrightPath team! I'm Camila, your dedicated Customer Success Manager and main point of contact.",
        },
        {
          speaker: "Camila (Customer Success Manager)",
          text: "To hit our July 1 launch milestone, our Week-1 deliverable is syncing your HubSpot sandbox by Friday.",
        },
        {
          speaker: "Megan (Client VP Ops)",
          text: "Sounds super organized! What do you need from our side this week so we don't slow you down?",
        },
        {
          speaker: "Camila (Customer Success Manager)",
          text: "Just read-write API access from your IT lead by Wednesday afternoon, plus a 30-minute team training slot next Tuesday.",
        },
      ],
      minimalPair: {
        wordA: "launch",
        wordB: "lunch",
        ipaA: "/lɔːntʃ/",
        ipaB: "/lʌntʃ/",
        contrastFeature: "Open rounded /ɔː/ vs. central /ʌ/ in project milestones",
        tip: "Round your lips slightly on /ɔː/ in 'launch date' (/lɔːntʃ/) so stakeholders never confuse 'launch' with 'lunch'.",
        audioSentence: "Our target launch date is Monday morning right after final sign-off.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Sales-to-CS Handover — BrightPath Pilot",
        subject: "Won Deal Handover: 30-Day Pilot ($450)",
        body: "Success criterion agreed with CFO: save >= 8 hrs/week for 4 support leads within 30 days. Risk: IT admin is out on PTO this Thursday–Friday, so API keys must be requested by Wednesday noon.",
        question: "What risk must the Customer Success Manager proactively manage during today's kickoff?",
        options: [
          "Secure HubSpot API credentials by Wednesday noon before the client's IT admin goes on PTO Thursday.",
          "Wait until next Monday to ask IT for API credentials.",
          "Promise to save 20 hours a week even though the agreed target is 8 hours.",
        ],
        correctAnswer:
          "Secure HubSpot API credentials by Wednesday noon before the client's IT admin goes on PTO Thursday.",
        explanation: "Spotting PTO dependencies on Day 1 protects pilot timelines and CFO confidence.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Kickoff Follow-Up Checklist",
        incomingMessage:
          "Send the post-kickoff recap email to Megan and her IT lead locking in the Wednesday noon API key deadline and Tuesday training session.",
        instructions:
          "Write a clear 3-bullet kickoff summary email listing the Day-30 success metric (8 hrs/wk saved), Wednesday noon IT deliverable, and Tuesday training link.",
        prompt: "Write the post-kickoff onboarding summary email to BrightPath.",
      },
      spokenPrompts: [
        "Open a client kickoff call with a warm welcome and 3-part agenda.",
        "Clearly state what you need from the client's IT team by Wednesday noon.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-4",
          title: "Enterprise Client Kickoff Call",
          setting: "Day-1 onboarding Zoom meeting with a new US client.",
          roles: ["Customer Success Manager", "Client Operations Lead"],
          objectives: [
            "Welcome the client and confirm the 30-day pilot success metric",
            "Clarify the Wednesday noon API key dependency before IT PTO",
            "Confirm weekly check-in cadence and shared tracker",
          ],
          evaluationCriteria: ["Clear meeting leadership", "Accurate 'launch' vs 'lunch'", "Proactive risk management"],
          openingLine:
            "Hey Camila! Excited to get this pilot moving — walk us through how the next thirty days work.",
          twistPrompt:
            "Mention that your IT admin might be too busy to generate API keys until next Tuesday and ask if that delays launch.",
        },
      ],
      createApplyTask: {
        title: "Kickoff Opening & Milestone Briefing",
        prompt:
          "Record a 45-second kickoff welcome aligning a new client on their 30-day success metric, Week-1 sandbox milestone, and Wednesday API-key dependency.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "ops-mod-5",
      order: 5,
      title: "CRM Pipeline Reviews & Executive Status Reporting",
      mission: "Present crisp pipeline metrics, forecast risks, and data-backed next actions to US leadership.",
      competencyIds: ["EN.B2.SPEAK.EXECUTIVE_UPDATE", "EN.B1.VOCAB.METRICS_CRM", "EN.B2.PRAG.RISK_FRAMING"],
      vocabulary: ["pipeline", "forecast", "at-risk", "conversion rate", "slippage", "mitigate"],
      vocabularyItems: [
        {
          term: "forecast",
          meaning: "Projected revenue or target completions expected to close within a quarter.",
          example: "Our Q2 commit forecast stands at $84k, putting us at 105% of target.",
        },
        {
          term: "slippage",
          meaning: "Deals or projects pushed past their original target date into the next period.",
          example: "To prevent slippage on BrightPath, we scheduled the CFO ROI review a week early.",
        },
        {
          term: "at-risk",
          meaning: "An account or deal showing warning signs that require proactive intervention.",
          example: "One renewal is flagged at-risk because their champion switched roles last month.",
        },
        {
          term: "conversion rate",
          meaning: "The percentage of leads or pilots that convert into paid customers.",
          example: "Pilot-to-annual conversion rate rose from 48% to 66% after we added Day-14 check-ins.",
        },
        {
          term: "mitigate",
          meaning: "To reduce the likelihood or impact of a business risk before it escalates.",
          example: "We are mitigating champion risk by multi-threading with their Finance Director.",
        },
      ],
      grammarStructures: [
        "Bottom line: we are tracking at 94% of quarterly target with two pilots converting this week.",
        "One account is currently flagged at-risk due to low login volume; here is our mitigation plan.",
        "To keep the forecast clean, I moved the stalled legal review out of commit and into upside.",
      ],
      phoneticTargets: [
        "Crisp numeric and percentage clarity ('forty-eight percent', 'eighty-four thousand')",
        "Measured executive cadence (data → insight → action)",
        "Clear stress in 'CON-ver-sion', 'MIT-i-gate', and 'FORE-cast'",
      ],
      dialogueTurns: [
        {
          speaker: "Jordan (VP of Revenue)",
          text: "Walk me through your Q2 pipeline, Sofia — where do we stand against the $80k target?",
        },
        {
          speaker: "Sofia (RevOps / AE)",
          text: "We have $68k closed-won and $24k in late-stage commit, putting us on pace to hit $92k by June 30.",
        },
        {
          speaker: "Sofia (RevOps / AE)",
          text: "One deal worth $12k is slightly at-risk of slippage due to security review, so I looped our CTO in early to mitigate any delay.",
        },
        {
          speaker: "Jordan (VP of Revenue)",
          text: "Love the proactive risk flag — keeping the CTO looped in early is exactly the right call.",
        },
      ],
      minimalPair: {
        wordA: "goal",
        wordB: "gold",
        ipaA: "/ɡoʊl/",
        ipaB: "/ɡoʊld/",
        contrastFeature: "Final /l/ vs. /ld/ & rounded /oʊ/ in executive reporting",
        tip: "Round your lips smoothly on /oʊ/ in 'goal' and 'close' without dropping final consonants.",
        audioSentence: "We are on track to exceed our quarterly revenue goal by ten percent.",
      },
      workplaceReading: {
        channel: "crm_note",
        sender: "Weekly Forecast Snapshot — Q2 Week 10",
        subject: "Pipeline Health Summary",
        body: "Target: $80k. Closed-Won: $68k. Commit: BrightPath ($21.6k, CFO ROI review Friday). At-Risk: Solis Logistics ($12k, IT security questionnaire pending 9 days). Upside: $18k.",
        question: "What is the most executive-ready forecast summary for your VP of Revenue?",
        options: [
          "We're at $68k closed-won against an $80k target; BrightPath ($21.6k) puts us over goal after Friday's CFO review, while Solis ($12k) is flagged at-risk pending a 9-day security review we're escalating today.",
          "Everything is looking good and we should easily close all $51.6k in the pipeline.",
          "Solis Logistics hasn't replied in 9 days, so I'm not sure if we'll hit target.",
        ],
        correctAnswer:
          "We're at $68k closed-won against an $80k target; BrightPath ($21.6k) puts us over goal after Friday's CFO review, while Solis ($12k) is flagged at-risk pending a 9-day security review we're escalating today.",
        explanation: "Executives reward truthful risk flags paired with a clear owner and mitigation plan.",
      },
      asyncTask: {
        channel: "slack",
        incomingSender: "#revops-weekly-forecast",
        incomingMessage:
          "Drop your 3-line Friday forecast update: (1) Closed vs Target, (2) Top Commit Deal, (3) At-Risk Mitigation.",
        instructions:
          "Write a tight, data-backed 3-line Slack forecast update using 'closed-won', 'at-risk', and 'mitigate'.",
        prompt: "Post your weekly executive pipeline update in #revops-weekly-forecast.",
      },
      spokenPrompts: [
        "Summarize Q2 closed-won, commit, and target numbers cleanly in 20 seconds.",
        "Flag an at-risk deal proactively and state your exact mitigation step.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-5",
          title: "Weekly VP Revenue Forecast Call",
          setting: "10-minute executive pipeline review over Zoom.",
          roles: ["Account Executive / RevOps Lead", "VP of Revenue"],
          objectives: [
            "Lead with closed-won vs target cleanly",
            "Highlight your strongest commit deal with verifiable evidence",
            "Flag one at-risk account honestly with a mitigation action",
          ],
          evaluationCriteria: ["BLUF executive structure", "Accurate numbers", "Proactive risk ownership"],
          openingLine:
            "Give me the real pulse on your Q2 number — are we hitting $80k cleanly, and where could anything slip?",
          twistPrompt:
            "Challenge whether BrightPath truly belongs in Commit before the CFO reviews the pilot metrics on Friday.",
        },
      ],
      createApplyTask: {
        title: "45-Second Executive Pipeline Briefing",
        prompt:
          "Record a crisp 45-second verbal forecast update for a US VP of Revenue covering closed-won vs target, your top commit deal, and one at-risk deal with your concrete mitigation plan.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "ops-mod-6",
      order: 6,
      title: "Proposal Negotiation, Renewals & Account Expansion",
      mission: "Negotiate commercial terms confidently using win-win give-get framing and lead smooth annual renewals.",
      competencyIds: ["EN.B2.SPEAK.NEGOTIATION", "EN.B2.PRAG.WIN_WIN_FRAMING", "EN.B2.VOCAB.CONTRACTS"],
      vocabulary: ["give-get", "multi-year", "renewal", "expansion", "terms", "mutual agreement"],
      vocabularyItems: [
        {
          term: "give-get",
          meaning: "Trading a commercial concession (like a small discount) for a reciprocal commitment (like multi-year terms or faster signing).",
          example: "Using a give-get approach, we offered 10% off in exchange for a 24-month commitment.",
        },
        {
          term: "renewal",
          meaning: "Extending an existing annual contract for the next subscription period.",
          example: "Let's review your usage wins ninety days ahead of your October renewal.",
        },
        {
          term: "expansion",
          meaning: "Growing an existing customer's contract by adding seats or new departments.",
          example: "After their support team's success, BrightPath approved a 40-seat expansion.",
        },
        {
          term: "terms",
          meaning: "The agreed payment schedule, duration, and service clauses in a contract.",
          example: "If we agree on Net-30 payment terms, we can finalize the signature today.",
        },
        {
          term: "mutual agreement",
          meaning: "A balanced outcome where both buyer and vendor gain clear value.",
          example: "Let's structure a mutual agreement that protects your Q3 budget and locks in your rate.",
        },
      ],
      grammarStructures: [
        "Our pilot saved your team eleven hours a week — well above our eight-hour benchmark.",
        "If we include a 10% rate lock, would you be comfortable moving forward with a two-year agreement signed by Friday?",
        "Let's confirm the redlines with Legal today so your expanded seats go live seamlessly on July 1.",
      ],
      phoneticTargets: [
        "Calm, authoritative downward intonation during commercial give-get proposals",
        "Clear stress in 'ne-go-ti-A-tion', 'ex-PAN-sion', and 're-NEW-al'",
        "Strategic 2-second pause after stating a proposal (allowing the buyer to respond)",
      ],
      dialogueTurns: [
        {
          speaker: "Andres (Account Executive)",
          text: "Your 30-day pilot metrics are in: your leads saved eleven hours a week, beating our eight-hour benchmark by 37%.",
        },
        {
          speaker: "David (Client CFO)",
          text: "Fair enough — the numbers hold up. If we expand to 80 seats, can you sharpen the pencil with a 15% discount?",
        },
        {
          speaker: "Andres (Account Executive)",
          text: "I'd love to find a win-win here. I can get Finance approval for a 10% volume discount plus a rate lock if we move to a 24-month agreement signed by Friday. How does that sound?",
        },
        {
          speaker: "David (Client CFO)",
          text: "A two-year rate lock at 10% off works for my budget. Send over the updated order form!",
        },
      ],
      minimalPair: {
        wordA: "terms",
        wordB: "turns",
        ipaA: "/tɜːrmz/",
        ipaB: "/tɜːrnz/",
        contrastFeature: "Bilabial /m/ vs. alveolar /n/ before final /z/ in contracts",
        tip: "Close your lips cleanly for /m/ before /z/ in 'payment terms' (/tɜːrmz/) so contract language sounds crisp.",
        audioSentence: "We can finalize the annual renewal terms as soon as Legal signs off.",
      },
      workplaceReading: {
        channel: "email",
        sender: "VP Finance — Commercial Guardrails",
        subject: "BrightPath Expansion Approval (80 Seats)",
        body: "List price: $21,600/yr. Max approved discount: 10% ONLY with 24-month commit OR upfront annual payment by June 30. Never grant a 15% discount without VP sign-off. Credit the $450 pilot fee toward Year 1.",
        question: "Which counter-proposal stays strictly within Finance guardrails when the CFO asks for 15% off?",
        options: [
          "Offer 10% off plus crediting the $450 pilot fee in exchange for a 24-month agreement signed by June 30.",
          "Approve 15% off right away to close the deal faster.",
          "Refuse any discount and forget to credit the $450 pilot fee.",
        ],
        correctAnswer:
          "Offer 10% off plus crediting the $450 pilot fee in exchange for a 24-month agreement signed by June 30.",
        explanation: "Disciplined give-get negotiation protects margins while giving the buyer a clear win.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "David Chen (CFO, BrightPath)",
        incomingMessage:
          "Pilot numbers look solid. Send over the proposal for 80 seats — let's see what you can do on pricing if we sign before June 30.",
        instructions:
          "Write a persuasive 3-sentence proposal email citing the 11-hr/week pilot win, crediting the $450 pilot fee, and presenting the 10% give-get discount for a 24-month June 30 signature.",
        prompt: "Write the commercial proposal email to CFO David Chen.",
      },
      spokenPrompts: [
        "Present a give-get counter-offer calmly when a buyer asks for a 15% discount.",
        "Open an annual renewal call by highlighting two measurable wins from the past year.",
      ],
      rolePlayScenarios: [
        {
          id: "ops-rp-6",
          title: "CFO Commercial Negotiation & Close",
          setting: "Final pricing call converting a successful 30-day pilot into an 80-seat annual contract.",
          roles: ["Account Executive", "Client CFO"],
          objectives: [
            "Anchor on the 11-hour/week pilot ROI result first",
            "Use give-get framing (10% off + $450 credit for 24-month sign by June 30)",
            "Confirm signature timeline cleanly",
          ],
          evaluationCriteria: ["Composed negotiation tone", "Disciplined give-get structure", "Clear close"],
          openingLine:
            "Okay, the pilot worked and my team wants to roll out 80 seats. Give me 15% off list price and I'll sign this week.",
          twistPrompt:
            "Ask if you can get Net-60 payment terms instead of upfront annual payment while still keeping the 10% discount.",
        },
      ],
      createApplyTask: {
        title: "Win-Win Renewal & Expansion Pitch",
        prompt:
          "Record a 60-second executive proposal recap citing pilot ROI results, proposing a disciplined give-get commercial offer, and confirming clear signature next steps.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};

export const SPECIALIZED_INDUSTRY_TRACKS: SpecializedIndustryTrack[] = [
  BPO_CALL_CENTER_TRACK,
  TOURISM_HOSPITALITY_TRACK,
  SOFTWARE_ENGINEERING_TRACK,
  REMOTE_OPS_B2B_SALES_TRACK,
];

export function resolveSpecializedTrack(idOrSlug: string): SpecializedIndustryTrack | undefined {
  const normalized = idOrSlug.trim().toLowerCase();
  if (!normalized) return undefined;
  return SPECIALIZED_INDUSTRY_TRACKS.find(
    (track) =>
      track.id.toLowerCase() === normalized
      || track.slug.toLowerCase() === normalized
      || track.legacySlugs.some((alias) => alias.toLowerCase() === normalized)
      || `track-${track.slug.toLowerCase()}` === normalized,
  );
}

export function getTrackBySlug(slug: string): SpecializedIndustryTrack | undefined {
  return resolveSpecializedTrack(slug);
}

/**
 * Returns all Career & Industry Tracks eligible for a learner at the given CEFR standing
 * using rank comparison (>=) rather than strict equality so B1/B2/C1/C2 learners see
 * every track whose prerequisite they satisfy.
 */
export function getTracksForCefrLevel(level: string): SpecializedIndustryTrack[] {
  const learnerRank = CEFR_RANK[level.trim().toUpperCase()] ?? 1;
  return SPECIALIZED_INDUSTRY_TRACKS.filter((track) => {
    const minRank = CEFR_RANK[track.minimumCefrLevel] ?? 2;
    return learnerRank >= minRank;
  });
}

export function compareCefrRank(levelA: CefrLevel | string, levelB: CefrLevel | string): number {
  const rankA = CEFR_RANK[String(levelA).trim().toUpperCase()] ?? 1;
  const rankB = CEFR_RANK[String(levelB).trim().toUpperCase()] ?? 1;
  return rankA - rankB;
}

export function getTrackReadinessQuizForClient(
  track: SpecializedIndustryTrack,
): SanitizedTrackReadinessQuestion[] {
  return track.readinessCheck.map((item) => ({
    id: item.id,
    prompt: item.prompt,
    options: [...item.options],
    competencyId: item.competencyId,
  }));
}

export function gradeTrackReadinessQuiz(
  track: SpecializedIndustryTrack,
  answers: Record<string, string>,
): {
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  passingPercent: number;
  feedback: Array<{ id: string; correct: boolean; explanation: string }>;
} {
  const totalCount = track.readinessCheck.length;
  const passingPercent = 75;
  let correctCount = 0;

  const feedback = track.readinessCheck.map((item) => {
    const submitted = (answers[item.id] ?? "").trim().toLowerCase();
    const expected = item.correctAnswer.trim().toLowerCase();
    const correct = submitted.length > 0 && submitted === expected;
    if (correct) correctCount += 1;
    return {
      id: item.id,
      correct,
      explanation: item.explanation,
    };
  });

  const scorePercent = totalCount === 0 ? 100 : Math.round((correctCount / totalCount) * 100);
  return {
    passed: scorePercent >= passingPercent,
    scorePercent,
    correctCount,
    totalCount,
    passingPercent,
    feedback,
  };
}
