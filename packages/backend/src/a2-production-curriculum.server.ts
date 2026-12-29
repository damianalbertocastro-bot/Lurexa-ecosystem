import type { ContentBlock, Course, Lesson, Module } from "@lurexa/types";
import { getServerFirestore } from "./firebase-admin.server";
import { A2_MODULES_1_TO_8, type A2ModuleData } from "./curriculum/a2/modules";
import {
  resolveAccentPresetForCefr,
  resolveCefrSpeakingRate,
  shuffleOptionsDeterministically,
} from "./curriculum/curriculum-utils";

const ORGANIZATION_ID = "lurexa-self-paced";
export const A2_PRODUCTION_COURSE_ID = "english-a2-everyday-conversations";
export const A2_CURRICULUM_VERSION = "en-a2-v2.0";

export interface A2ProductionCurriculumBundle {
  course: Course;
  modules: Module[];
  lessons: Lesson[];
}

interface A2AuthoredModuleScenarios {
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
    sourceSpanish: string;
    targetAudience: string;
    prompt: string;
    competencyId: string;
  };
  fluencyPrompt: string;
  shadowingPhrase: string;
  shadowingIpa: string;
}

const A2_AUTHORED_SCENARIOS: Record<number, A2AuthoredModuleScenarios> = {
  1: {
    dialogue: [
      { name: "Mateo", text: "You look really organized this week! How often do you plan your morning routine?" },
      { name: "Camila", text: "I usually wake up at six-thirty, prepare my coffee, and prioritize three tasks before I commute." },
      { name: "Mateo", text: "Nice! I rarely finish my household chores on weekdays, so I always do laundry on Sunday mornings." },
    ],
    gistQuestion: "How do Mateo and Camila organize their weekday and weekend responsibilities?",
    minimalPair: {
      targetWord: "live",
      contrastWord: "leave",
      ipaTarget: "/lɪv/",
      ipaContrast: "/liːv/",
      promptSentence: "I leave my apartment at seven every morning.",
      articulatoryTip: "For 'leave' (/iː/), hold a slightly longer, tense smile; for 'live' (/ɪ/), keep the vowel short and relaxed.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Ana", text: "How ___ do you prepare meals at home?" },
        { speaker: "Luis", text: "I ___ cook on Sunday nights so my weekdays are calm." },
      ],
      correctAnswers: ["often", "usually"],
      distractors: ["much", "ever"],
      explanation: "Use 'How often' for frequency questions and place frequency adverbs like 'usually' right before the main verb.",
    },
    errorSpot: {
      flawedText: "Always I wake up at 6 AM and I go to work usually by metro.",
      correctFix: "I always wake up at 6 AM and I usually go to work by metro.",
      distractors: [
        "I wake up always at 6 AM and go usually by metro.",
        "Always waking up at 6 AM I am going by metro.",
      ],
      explanation: "In English, place adverbs of frequency ('always', 'usually') directly before the main action verb.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "Roommate (Alex)", text: "Hey! Our schedule is super busy this week. When do you usually do laundry and grocery shopping?" },
      ],
      prompt: "Reply to Alex in 2–3 clear sentences sharing your weekday routine and suggesting a time for shared chores.",
    },
    roleplay: {
      title: "Coordinating a Busy Weekly Schedule",
      partnerRole: "Study & Work Partner",
      situation: "You and your partner are coordinating study sessions around work shifts and household routines in Santo Domingo.",
      learnerGoal: "Share your weekday routine, explain how often you are free, and agree on two study times.",
      openingLine: "Hey! I'd love to practice English together this week. What does your typical weekday morning look like?",
      scaffoldingChips: [
        "I usually work from nine to five.",
        "I rarely have free time on Mondays, but Tuesday evenings work.",
        "How often can we meet each week?",
      ],
      goalCriteria: [
        "Describe your weekday schedule with a frequency adverb",
        "Mention when you are busy or free",
        "Confirm a specific day and time to meet",
      ],
      twistPrompt: "Mention that your Thursday shift just changed and ask if you can move one session to Saturday morning.",
    },
    mediation: {
      sourceSpanish: "Nota de tu primo: 'Dile a mi compañera de piso canadiense que normalmente limpio la cocina los miércoles por la noche y que casi nunca uso la lavadora los domingos.'",
      targetAudience: "Canadian roommate (English speaker)",
      prompt: "Relay your cousin's schedule clearly in English so the roommate knows when the kitchen and laundry machine are free.",
      competencyId: "EN.A2.MED.RELAY_ROUTINE_DETAILS",
    },
    fluencyPrompt: "Describe your ideal balanced weekday from morning to night using at least three frequency adverbs and time connectors (first, then, after that).",
    shadowingPhrase: "I usually wake up early, prioritize my work, and rarely skip my evening study.",
    shadowingIpa: "/aɪ ˈjuːʒuəli weɪk ʌp ˈɜːrli, praɪˈɔːrətaɪz maɪ wɜːrk/",
  },
  2: {
    dialogue: [
      { name: "Traveler", text: "Excuse me, how do I get to the Zona Colonial from the Juan Pablo Duarte metro station?" },
      { name: "Station Agent", text: "Take Line One toward Centro de los Héroes, get off at Casandra Damirón, and walk straight past the theater." },
      { name: "Traveler", text: "Got it — straight past the theater and turn left at the intersection. Thank you!" },
    ],
    gistQuestion: "Which metro line and landmark does the station agent recommend?",
    minimalPair: {
      targetWord: "short",
      contrastWord: "salt",
      ipaTarget: "/ʃɔːrt/",
      ipaContrast: "/sɔːlt/",
      promptSentence: "Take the short route straight past the bus terminal.",
      articulatoryTip: "Keep the coda /r/ curled back slightly instead of flattening to /l/, and release the final /t/ cleanly.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Visitor", text: "Excuse me, how do I ___ to Boarding Gate 12?" },
        { speaker: "Staff", text: "Go straight ___ security and turn right past the coffee shop." },
      ],
      correctAnswers: ["get", "through"],
      distractors: ["arrive", "between"],
      explanation: "Use 'How do I get to...' for directions and 'through' when walking inside an enclosed area like security.",
    },
    errorSpot: {
      flawedText: "Walk for the park, pass the roundabout, and take a ticket of two ways.",
      correctFix: "Walk through the park, go past the roundabout, and buy a round-trip ticket.",
      distractors: [
        "Walk into the park, turn the roundabout, and buy a double ticket.",
        "Go across for the park and purchase two tickets way.",
      ],
      explanation: "Use 'through the park', 'go past the roundabout', and 'round-trip ticket' (not literal Spanish 'por' or 'ida y vuelta').",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "Visiting Friend (Sam)", text: "Just landed at Las Américas Airport! Should I take a taxi or the bus to reach your neighborhood? What should I tell the driver?" },
      ],
      prompt: "Send Sam clear step-by-step transit instructions with at least two landmarks and one safety/fare tip.",
    },
    roleplay: {
      title: "Buying a Ticket & Confirming Transfer Directions",
      partnerRole: "Terminal Ticket Agent",
      situation: "You are at a busy bus terminal buying a round-trip ticket to Santiago and checking the boarding platform.",
      learnerGoal: "Ask for a round-trip ticket, confirm the fare and departure time, and verify which gate to use.",
      openingLine: "Welcome to Metro Express! Where are you traveling today, and do you need a one-way or round-trip ticket?",
      scaffoldingChips: [
        "I need a round-trip ticket to Santiago, please.",
        "Which platform does the next express bus leave from?",
        "Could you repeat the boarding gate number?",
      ],
      goalCriteria: [
        "Request a one-way or round-trip ticket",
        "Confirm departure time or fare",
        "Verify the boarding platform or directions",
      ],
      twistPrompt: "Inform the traveler that Platform 3 is under maintenance and ask if they prefer the 2:15 PM bus from Gate 7.",
    },
    mediation: {
      sourceSpanish: "Anuncio en la estación: 'El tren hacia Villa Mella saldrá en 5 minutos desde el andén 2. Los pasajeros para la Línea 2 deben hacer transbordo en Juan Pablo Duarte.'",
      targetAudience: "English-speaking tourist standing next to you",
      prompt: "Explain the metro announcement in clear English so the tourist boards the right train and knows where to transfer.",
      competencyId: "EN.A2.MED.RELAY_TRANSIT_ANNOUNCEMENT",
    },
    fluencyPrompt: "Give clear spoken or written directions from your home or workplace to your favorite restaurant or park, including turns and landmarks.",
    shadowingPhrase: "Go straight past the roundabout, walk through the terminal, and turn left at Gate Four.",
    shadowingIpa: "/ɡoʊ streɪt pæst ðə ˈraʊndəbaʊt ... tɜːrn lɛft æt ɡeɪt fɔːr/",
  },
  3: {
    dialogue: [
      { name: "Shopper", text: "Excuse me, how much is this linen shirt? Is there a discount if I buy two?" },
      { name: "Clerk", text: "It's thirty-five dollars, and we have a twenty-percent discount on the second item today." },
      { name: "Shopper", text: "Great! Can I pay by card, and what is your return policy if the size doesn't fit?" },
    ],
    gistQuestion: "What discount and return details does the shopper ask about?",
    minimalPair: {
      targetWord: "cheap",
      contrastWord: "sheep",
      ipaTarget: "/tʃiːp/",
      ipaContrast: "/ʃiːp/",
      promptSentence: "These fresh mangoes are surprisingly cheap today.",
      articulatoryTip: "Start 'cheap' with a crisp tongue-tip stop (/tʃ/), unlike the smooth air flow of /ʃ/ in 'sheep'.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Customer", text: "How ___ are these coffee beans?" },
        { speaker: "Cashier", text: "They are twelve dollars a bag. Would you like a paper ___?" },
      ],
      correctAnswers: ["much", "receipt"],
      distractors: ["many", "recipe"],
      explanation: "Use 'How much' for prices and 'receipt' (not false cognate 'recipe' / receta) for proof of purchase.",
    },
    errorSpot: {
      flawedText: "Excuse me, how many cost this shoes? Can you give me the recipe please?",
      correctFix: "Excuse me, how much do these shoes cost? Can you give me the receipt, please?",
      distractors: [
        "How many costs these shoes? Give me the recipe please.",
        "How much is cost this shoes? May I have recipe?",
      ],
      explanation: "Use 'how much do these shoes cost' with plural 'these shoes', and 'receipt' instead of 'recipe'.",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Online Store Support", text: "Hello! Thank you for contacting us. Please share your order number, item size issue, and whether you prefer an exchange or refund." },
      ],
      prompt: "Write a polite customer message requesting an exchange for a different size and asking how to return the original item.",
    },
    roleplay: {
      title: "Exchanging an Item & Checking Store Discounts",
      partnerRole: "Store Cashier",
      situation: "You bought a jacket yesterday that is one size too small and want to exchange it with your receipt.",
      learnerGoal: "Explain the size issue politely, show your receipt, and ask about the price difference or exchange policy.",
      openingLine: "Hi there! Welcome to Island Outfitters. How can I help you today?",
      scaffoldingChips: [
        "I bought this jacket yesterday, and I have the receipt.",
        "Do you have this in a medium size?",
        "Is there any price difference for the exchange?",
      ],
      goalCriteria: [
        "State the size or item problem politely",
        "Mention the receipt or proof of purchase",
        "Confirm the exchange or refund terms",
      ],
      twistPrompt: "Explain that the blue medium is sold out, and offer either a navy medium with a 10% discount or store credit.",
    },
    mediation: {
      sourceSpanish: "Política de la tienda: 'Cambios aceptados hasta 15 días después de la compra con factura original y etiquetas puestas. Artículos en liquidación no tienen reembolso en efectivo.'",
      targetAudience: "English-speaking friend visiting a local shop",
      prompt: "Summarize the store's return policy in simple English so your friend understands the 15-day rule and sale-item restriction.",
      competencyId: "EN.A2.MED.RELAY_STORE_POLICY",
    },
    fluencyPrompt: "Compare shopping at a local market versus a supermarket in your city—mention prices, freshness, and convenience.",
    shadowingPhrase: "How much does this cost, and can I exchange it with my receipt?",
    shadowingIpa: "/haʊ mʌtʃ dʌz ðɪs kɔːst ... wɪð maɪ rɪˈsiːt/",
  },
  4: {
    dialogue: [
      { name: "Nurse", text: "Good morning. What symptoms have you had, and when did they start?" },
      { name: "Patient", text: "I've had a sore throat and mild fever since Tuesday night, and I feel a bit dizzy." },
      { name: "Nurse", text: "Thank you for telling me clearly. Do you have any medication allergies we should note?" },
    ],
    gistQuestion: "Which symptoms does the patient describe and what follow-up question does the nurse ask?",
    minimalPair: {
      targetWord: "three",
      contrastWord: "tree",
      ipaTarget: "/θriː/",
      ipaContrast: "/triː/",
      promptSentence: "Take this medicine three times a day after meals.",
      articulatoryTip: "Place the tongue tip gently between the teeth for /θ/ in 'three' so air flows softly instead of stopping at /t/.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Doctor", text: "How long have you ___ this headache?" },
        { speaker: "Patient", text: "___ yesterday afternoon, and I should probably rest more." },
      ],
      correctAnswers: ["had", "Since"],
      distractors: ["have", "During"],
      explanation: "Use 'have had' + 'since' + starting point to describe symptoms that started in the past and continue now.",
    },
    errorSpot: {
      flawedText: "I have much pain in my head from two days and I am sensible to penicillin.",
      correctFix: "I have had a bad headache for two days and I am allergic to penicillin.",
      distractors: [
        "I have a big head pain since two days and I am sensible of penicillin.",
        "My head has pain from two days and I am allergic of penicillin.",
      ],
      explanation: "Use 'have had a headache for [duration]' and 'allergic/sensitive' (avoiding false friend 'sensible').",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "Clinic Reception", text: "Hi! To confirm your telehealth appointment today, please reply with your main symptoms and whether you prefer 3:00 PM or 4:30 PM." },
      ],
      prompt: "Write a clear message confirming your appointment time and briefly listing two symptoms.",
    },
    roleplay: {
      title: "Describing Symptoms at a Pharmacy",
      partnerRole: "Pharmacist",
      situation: "You have a sore throat and mild fever and visit a pharmacy to ask for safe over-the-counter relief.",
      learnerGoal: "Describe your symptoms and duration, mention any allergies, and confirm dosage instructions.",
      openingLine: "Hello! Welcome to Central Pharmacy. What symptoms are bothering you today?",
      scaffoldingChips: [
        "I have a sore throat and a mild headache.",
        "It started two days ago.",
        "How often should I take this medicine?",
      ],
      goalCriteria: [
        "Describe at least two symptoms clearly",
        "State when symptoms began",
        "Ask about dosage or safety instructions",
      ],
      twistPrompt: "Ask whether the medicine makes them drowsy and check if they need to drive later today.",
    },
    mediation: {
      sourceSpanish: "Indicaciones médicas: 'Tomar una tableta cada 8 horas después de comer. Beber abundante agua y evitar conducir si siente somnolencia.'",
      targetAudience: "English-speaking relative staying with you",
      prompt: "Relay the doctor's dosage and safety instructions clearly in English.",
      competencyId: "EN.A2.MED.RELAY_MEDICAL_INSTRUCTIONS",
    },
    fluencyPrompt: "Explain what you do to stay healthy when work or study gets stressful—mention sleep, hydration, exercise, and meals.",
    shadowingPhrase: "I've had a sore throat for three days, and I need clear dosage instructions.",
    shadowingIpa: "/aɪv hæd ə sɔːr θroʊt fɔːr θriː deɪz/",
  },
  5: {
    dialogue: [
      { name: "Sofia", text: "How was your trip to Samaná last weekend? Did you see the waterfalls?" },
      { name: "Diego", text: "It was unforgettable! We hiked early on Saturday, and suddenly it started pouring rain." },
      { name: "Sofia", text: "Oh no! What happened after that?" },
      { name: "Diego", text: "Fortunately, a local guide showed us a small café where we drank hot chocolate until the sun came out." },
    ],
    gistQuestion: "What unexpected event happened during Diego's weekend trip, and how did it turn out?",
    minimalPair: {
      targetWord: "walked",
      contrastWord: "walk",
      ipaTarget: "/wɔːkt/",
      ipaContrast: "/wɔːk/",
      promptSentence: "We walked along the beach until sunset last Saturday.",
      articulatoryTip: "Pronounce the final /t/ sound cleanly on '-ed' past verbs like 'walked' (/wɔːkt/) so listeners hear the past tense.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Elena", text: "Where ___ you go last weekend?" },
        { speaker: "Marco", text: "We ___ to Jarabacoa and stayed in a mountain cabin!" },
      ],
      correctAnswers: ["did", "went"],
      distractors: ["were", "goed"],
      explanation: "Use auxiliary 'did' + base verb for past questions, and irregular past 'went' (not 'goed') for affirmative answers.",
    },
    errorSpot: {
      flawedText: "Last weekend I didn't went to the beach because it rain all afternoon.",
      correctFix: "Last weekend I didn't go to the beach because it rained all afternoon.",
      distractors: [
        "Last weekend I didn't went because it was rain all afternoon.",
        "Last weekend I not went to the beach because it rained.",
      ],
      explanation: "After 'didn't', always return to the base verb ('go'), and mark the past tense on 'rained'.",
    },
    onlineThread: {
      channel: "voice_note",
      lines: [
        { speaker: "Friend (Jordan)", text: "Hey! I saw your photos from the weekend! Tell me the story—what was the best part and did anything funny happen?" },
      ],
      prompt: "Reply with a short past-tense story (3–4 sentences) describing where you went, what happened, and why you enjoyed it.",
    },
    roleplay: {
      title: "Sharing a Memorable Weekend Story",
      partnerRole: "Coworker at Monday Coffee Break",
      situation: "It is Monday morning and your coworker asks about your weekend trip or family celebration.",
      learnerGoal: "Narrate a past event using past simple verbs, react to follow-up questions, and ask about your coworker's weekend.",
      openingLine: "Morning! You look refreshed today. What did you do over the weekend?",
      scaffoldingChips: [
        "Last weekend I visited my family outside the city.",
        "Suddenly it started raining, but fortunately we found shelter.",
        "What about you—how was your weekend?",
      ],
      goalCriteria: [
        "Use past simple verbs accurately to describe an event",
        "Include a sequencing connector (suddenly, fortunately, after that)",
        "Ask a reciprocal follow-up question",
      ],
      twistPrompt: "Say that you want to plan a similar trip next month and ask for one recommendation on what to pack or visit.",
    },
    mediation: {
      sourceSpanish: "Mensaje de tu hermana: 'El concierto del sábado empezó tarde por la lluvia, pero la banda tocó increíble y conocimos a unos viajeros de Jamaica.'",
      targetAudience: "English-speaking classmate who missed the event",
      prompt: "Tell your classmate what happened at Saturday's concert in natural past-tense English.",
      competencyId: "EN.A2.MED.RELAY_PAST_EXPERIENCE",
    },
    fluencyPrompt: "Tell the story of a memorable trip, celebration, or funny surprise from the past year without stopping to over-edit.",
    shadowingPhrase: "We walked down to the harbor, watched the sunset, and laughed about the sudden rain.",
    shadowingIpa: "/wi wɔːkt daʊn tə ðə ˈhɑːrbər ... wɒtʃt ðə ˈsʌnsɛt/",
  },
  6: {
    dialogue: [
      { name: "Supervisor", text: "Hi Carla, could you send the updated client spreadsheet before three o'clock today?" },
      { name: "Carla", text: "Sure! I'm finishing the sales column right now, so I can email it by two-thirty." },
      { name: "Supervisor", text: "Perfect. Let me know if you need any help from David before the deadline." },
    ],
    gistQuestion: "What deadline does the supervisor set, and when does Carla promise to send the file?",
    minimalPair: {
      targetWord: "very",
      contrastWord: "berry",
      ipaTarget: "/ˈvɛri/",
      ipaContrast: "/ˈbɛri/",
      promptSentence: "This weekly report is very important for our Friday meeting.",
      articulatoryTip: "Touch your top teeth lightly to your bottom lip and vibrate for /v/ in 'very' instead of closing both lips for /b/.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Manager", text: "Could you confirm the ___ for the client report?" },
        { speaker: "Analyst", text: "Yes, I will finish the ___ before 4:00 PM and share it with the team." },
      ],
      correctAnswers: ["deadline", "task"],
      distractors: ["headline", "desk"],
      explanation: "In workplace English, 'deadline' is the final due time and 'task' is an assigned piece of work.",
    },
    errorSpot: {
      flawedText: "I am working actually in customer support and I have a reunion with my boss at 2 PM.",
      correctFix: "I currently work in customer support and I have a meeting with my supervisor at 2 PM.",
      distractors: [
        "I work actually in support and have a reunion with my boss at 2 PM.",
        "Currently I am having a reunion with my boss actually at 2 PM.",
      ],
      explanation: "Avoid false cognates: 'actualmente' = 'currently' (not 'actually'), and 'reunión' at work = 'meeting' (not 'reunion').",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Team Lead (Taylor)", text: "Hi team — quick check-in before noon: which task are you working on today, and do you need anything to hit Friday's deadline?" },
      ],
      prompt: "Write a concise professional status update naming your current task, timeline, and one polite question.",
    },
    roleplay: {
      title: "Confirming a Workplace Task & Deadline",
      partnerRole: "Team Supervisor",
      situation: "Your supervisor assigns a new client report and you need to clarify priorities and the exact deadline.",
      learnerGoal: "Confirm what the task includes, state your current workload politely, and agree on a realistic delivery time.",
      openingLine: "Hi! Thanks for hopping on quickly. Could you take over the weekly client summary for tomorrow morning?",
      scaffoldingChips: [
        "Sure, I can handle that. What details should I include?",
        "I am currently finishing another report—could I send it by 4 PM?",
        "I will double-check the numbers and email you an update.",
      ],
      goalCriteria: [
        "Acknowledge the task politely",
        "Clarify one detail or requirement",
        "Confirm a realistic deadline",
      ],
      twistPrompt: "Mention that a client just asked for two extra charts and check if you need a colleague to help.",
    },
    mediation: {
      sourceSpanish: "Mensaje de contabilidad: 'Avísale al equipo de soporte en inglés que el reporte mensual vence el jueves a las 5 PM y debe incluir los tickets resueltos.'",
      targetAudience: "English-speaking support colleague",
      prompt: "Send your colleague a brief English summary of the accounting deadline and required data.",
      competencyId: "EN.A2.MED.RELAY_WORKPLACE_BRIEF",
    },
    fluencyPrompt: "Describe your current job, studies, or dream career—explain your main responsibilities and one skill you are improving.",
    shadowingPhrase: "I'm currently updating the client spreadsheet, and I'll send it before the Friday deadline.",
    shadowingIpa: "/aɪm ˈkɜːrəntli ʌpˈdeɪtɪŋ ðə ˈklaɪənt ˈsprɛdʃiːt/",
  },
  7: {
    dialogue: [
      { name: "Guest", text: "Good afternoon! I have a reservation under Ramírez for three nights." },
      { name: "Desk Clerk", text: "Welcome to Punta Cana Suites! Could I see your confirmation number and ID?" },
      { name: "Guest", text: "Here you go. What time is breakfast served, and is late check-out available on Sunday?" },
    ],
    gistQuestion: "What two hotel details does the guest ask about during check-in?",
    minimalPair: {
      targetWord: "speak",
      contrastWord: "espeak",
      ipaTarget: "/spiːk/",
      ipaContrast: "/ɛsˈpiːk/",
      promptSentence: "We are going to stay near the beach and speak English every day.",
      articulatoryTip: "Start directly with a quiet hiss /s/ on 'stay' and 'speak'—no extra 'e' vowel before the s-cluster.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Traveler", text: "Hi, I'm ___ to check in. Here is my confirmation number." },
        { speaker: "Receptionist", text: "Great! Check-out is at 11 AM, and we ___ store your luggage if your flight is late." },
      ],
      correctAnswers: ["calling", "can"],
      distractors: ["going", "mustn't"],
      explanation: "Use polite present continuous framing ('I'm calling to...' / 'I'm here to...') and modal 'can' for service offers.",
    },
    errorSpot: {
      flawedText: "I go to travel to Miami next month and I want make a reserve for two nights.",
      correctFix: "I'm going to travel to Miami next month and I want to make a reservation for two nights.",
      distractors: [
        "I going to travel to Miami and want making a reserve for two nights.",
        "I will going to travel to Miami and make reservation for two nights.",
      ],
      explanation: "Use 'be going to' for future plans ('I'm going to travel') and 'make a reservation' (noun).",
    },
    onlineThread: {
      channel: "email",
      lines: [
        { speaker: "Hotel Reservations", text: "Dear Guest, your room for May 14–17 is confirmed! Please reply if you need airport pickup or special check-in arrangements." },
      ],
      prompt: "Write a short reply confirming your arrival time, requesting airport pickup, and asking about Wi-Fi or breakfast.",
    },
    roleplay: {
      title: "Hotel Check-In & Travel Plans",
      partnerRole: "Hotel Front Desk Receptionist",
      situation: "You just arrived at a hotel in Miami for a short trip and are checking in with your reservation.",
      learnerGoal: "Confirm your reservation, ask about breakfast and Wi-Fi, and request a quiet room or late check-out.",
      openingLine: "Good evening and welcome to Harbor View Hotel! Do you have a reservation with us tonight?",
      scaffoldingChips: [
        "Yes, I have a reservation for two nights.",
        "What time is breakfast served tomorrow?",
        "Could I request a quiet room away from the elevator?",
      ],
      goalCriteria: [
        "Confirm reservation details or length of stay",
        "Ask about at least one hotel service (breakfast, Wi-Fi, check-out)",
        "Make a polite request",
      ],
      twistPrompt: "Explain that standard rooms on the 4th floor are full tonight, and offer either an upgrade on the 8th floor or a ground-floor courtyard room.",
    },
    mediation: {
      sourceSpanish: "Correo de aerolínea: 'Su vuelo a San Juan ahora sale a las 4:45 PM desde la puerta B6. El mostrador de equipaje cierra 60 minutos antes.'",
      targetAudience: "English-speaking travel companion",
      prompt: "Relay the flight change and baggage deadline clearly in English so you both arrive on time.",
      competencyId: "EN.A2.MED.RELAY_TRAVEL_UPDATE",
    },
    fluencyPrompt: "Describe a trip or personal goal you are going to pursue in the next six months—explain where, when, and how you will prepare.",
    shadowingPhrase: "We're going to stay for three nights, and we'd like to confirm our airport shuttle.",
    shadowingIpa: "/wɪr ˈɡoʊɪŋ tə steɪ fɔːr θriː naɪts/",
  },
  8: {
    dialogue: [
      { name: "Host", text: "Welcome to our international orientation! How have you handled living and studying in English so far?" },
      { name: "Learner", text: "At first I was nervous on the phone, so I prepared a contingency plan and practiced asking for clarification." },
      { name: "Host", text: "That's a huge milestone—independent speakers don't avoid mistakes; they solve problems calmly!" },
    ],
    gistQuestion: "What strategy helped the learner become more independent during difficult English conversations?",
    minimalPair: {
      targetWord: "most",
      contrastWord: "moss",
      ipaTarget: "/moʊst/",
      ipaContrast: "/mɒs/",
      promptSentence: "Most everyday problems are easy to resolve when you ask clearly.",
      articulatoryTip: "Hold the final /-st/ consonant cluster on 'most' cleanly—both /s/ and /t/ carry key meaning in English.",
      l1ProfileId: "es-DO",
    },
    cloze: {
      lines: [
        { speaker: "Agent", text: "Sorry about the booking mix-up. How can I help you ___ this?" },
        { speaker: "Traveler", text: "Could you please ___ the updated confirmation email right now?" },
      ],
      correctAnswers: ["resolve", "send"],
      distractors: ["remember", "say"],
      explanation: "Use 'resolve' for practical problem-solving and 'send' (not 'say') for emailing confirmation details.",
    },
    errorSpot: {
      flawedText: "Excuse me, I don't understand good. Can you repeat more slow, please?",
      correctFix: "Excuse me, I didn't catch that clearly. Could you repeat that a bit more slowly, please?",
      distractors: [
        "I no understand good. Repeat slow please.",
        "I didn't understood clearly. Can you repeat slowlier?",
      ],
      explanation: "Use adverb 'more slowly' (not adjective 'more slow') and polite repair phrases like 'I didn't catch that'.",
    },
    onlineThread: {
      channel: "chat",
      lines: [
        { speaker: "Program Coordinator", text: "Welcome to your A2 Capstone Check-In! Your train was delayed and you'll arrive 30 minutes late to orientation. Send a quick update with your new arrival plan." },
      ],
      prompt: "Write a calm, clear message explaining the delay, stating your new ETA, and asking what you should do when you arrive.",
    },
    roleplay: {
      title: "A2 Capstone: Resolving a Real-World Travel & Schedule Problem",
      partnerRole: "Host Program Coordinator",
      situation: "Your bus was delayed, you missed check-in, and your room reservation has the wrong check-out date.",
      learnerGoal: "Explain what happened in the past tense, ask for clarification, and confirm a clear resolution for both schedule and room.",
      openingLine: "Hi! I'm glad you made it here safely. I heard you ran into a delay—what happened, and how can I help straighten everything out?",
      scaffoldingChips: [
        "My bus was delayed because of traffic, so I arrived late.",
        "Could we double-check my check-out date on the reservation?",
        "Thank you — just to confirm, what time do we start tomorrow?",
      ],
      goalCriteria: [
        "Explain the past delay clearly",
        "Identify the reservation or schedule problem",
        "Confirm the resolution and next step politely",
      ],
      twistPrompt: "Mention that tomorrow's workshop moved to Room 204 and ask the learner to summarize the final plan to make sure nothing was missed.",
    },
    mediation: {
      sourceSpanish: "Nota bilingüe de coordinación: 'Por lluvia fuerte, la excursión del sábado cambia al museo nacional a las 10 AM. Llevar documento de identidad y chaqueta ligera.'",
      targetAudience: "International group chat (English speakers)",
      prompt: "Mediate this weather update into a clear, friendly English announcement for the group chat.",
      competencyId: "EN.A2.MED.RELAY_GROUP_CONTINGENCY",
    },
    fluencyPrompt: "Reflect on what you can now handle independently in English—describe a travel, work, or daily situation you feel ready to manage.",
    shadowingPhrase: "My flight was delayed, so I'd like to confirm my updated reservation and tomorrow's schedule.",
    shadowingIpa: "/maɪ flaɪt wəz dɪˈleɪd ... kənˈfɜːrm maɪ ʌpˈdeɪtɪd ˌrɛzərˈveɪʃən/",
  },
};

function buildA2LessonsForModule(moduleData: A2ModuleData): Lesson[] {
  const scenario = A2_AUTHORED_SCENARIOS[moduleData.order] ?? A2_AUTHORED_SCENARIOS[1]!;
  const accent = resolveAccentPresetForCefr("A2", moduleData.order - 1);
  const speakingRate = resolveCefrSpeakingRate("A2");
  const grammarSection = moduleData.grammarSection;

  const grammarText = grammarSection
    ? `### 📖 Grammar Focus: ${grammarSection.conceptTitle}\n\n` +
      `**Formula:**\n\`${grammarSection.formula}\`\n\n` +
      `**How It Works:**\n${grammarSection.explanation}\n\n` +
      `**Core Patterns:**\n` +
      `• *Affirmative:* ${grammarSection.forms.affirmative}\n` +
      `• *Negative:* ${grammarSection.forms.negative}\n` +
      `• *Question:* ${grammarSection.forms.question}\n\n` +
      `**💡 Spanish-to-English Transfer Tip:**\n${grammarSection.l1TransferTip}\n\n` +
      `**Examples in Context:**\n` +
      grammarSection.examples.map((ex) => `• "${ex}"`).join("\n")
    : `### 📖 Grammar Focus: ${moduleData.title}\n\n**Key Pattern:** \`${moduleData.grammarStructures[0] ?? ""}\``;

  const modelDialogueText = scenario.dialogue.map((turn) => `${turn.name}: ${turn.text}`).join(" ");
  const vocabEntries = moduleData.vocabulary.slice(0, 5).map((term, idx) => ({
    term,
    meaning: `A2 key expression #${idx + 1} for ${moduleData.title}`,
    example: moduleData.grammarSection?.examples[idx % (moduleData.grammarSection.examples.length || 1)] ?? `${term} in everyday conversation.`,
  }));

  // LESSON 1: Core Micro-Lesson + Multi-Pass Listening + Minimal-Pair + Cloze + Shadowing
  const lesson1Id = `a2-m${moduleData.order}-lesson-1`;
  const lesson1Blocks: ContentBlock[] = [
    {
      id: `${lesson1Id}-hook`,
      type: "text",
      order: 1,
      data: {
        text: `Mission: ${moduleData.mission}\n\nCore Vocabulary: ${moduleData.vocabulary.slice(0, 6).join(", ")}\nPhonetics Focus: ${moduleData.phoneticTargets[0] ?? "Connected speech & clarity"}`,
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
          title: `Real-Life Dialogue: ${moduleData.title}`,
          instructions: "Use the 3-pass micro-listening flow: predict first, listen for the main idea, then tap lines in the interactive transcript to shadow rhythm.",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 2,
          required: true,
          modelText: modelDialogueText,
          speakers: scenario.dialogue.map((turn, idx) => ({
            name: turn.name,
            text: turn.text,
            locale: accent.locale,
            voice: idx % 2 === 0 ? accent.voice : accent.secondaryVoice,
          })),
          locale: accent.locale,
          cefr: "A2",
          accentLabel: accent.accentLabel,
          speakingRate,
          preListeningPrompt: `Before pressing play, predict two words you expect to hear in a conversation about "${moduleData.title}".`,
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
      id: `${lesson1Id}-minimal-pair`,
      type: "interactive",
      order: 4,
      data: {
        activity: {
          schemaVersion: "1",
          type: "minimal_pair_discrimination",
          stage: "PHONETICS_FOCUS",
          title: `Ear Training: "${scenario.minimalPair.targetWord}" vs. "${scenario.minimalPair.contrastWord}"`,
          instructions: "Listen closely to the target audio and pick the word you hear. Intelligibility comes from clear sound contrasts—never accent erasure.",
          prompt: `Which word do you hear in: "${scenario.minimalPair.promptSentence}"?`,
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
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.A2.PHON.MINIMAL_PAIR_DISCRIMINATION"],
          estimatedMinutes: 2,
          required: true,
        },
      },
    },
    {
      id: `${lesson1Id}-cloze`,
      type: "interactive",
      order: 5,
      data: {
        activity: {
          schemaVersion: "1",
          type: "cloze_dialogue",
          stage: "GUIDED_PRACTICE",
          title: "Complete the Everyday Dialogue",
          instructions: "Tap the missing words in order to make this real-world exchange natural and accurate.",
          prompt: "Fill both blanks in the dialogue below:",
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
      id: `${lesson1Id}-shadowing`,
      type: "interactive",
      order: 6,
      data: {
        capability: {
          schemaVersion: "1",
          id: `${lesson1Id}-shadowing-cap`,
          kind: "recorded_speaking",
          stage: "PHONETICS_FOCUS",
          title: "A/B Shadowing Extension: Rhythm & Clarity",
          instructions: "Step 1: Listen to the model phrase. Step 2: Record yourself shadowing the same natural stress and linking. Step 3: Compare A & B.",
          prompt: scenario.shadowingPhrase,
          targetText: scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "A2",
          shadowingMode: true,
          ipaHint: scenario.shadowingIpa,
          l1TransferFocus: moduleData.phoneticTargets[0] ?? "Connected rhythm and clear final consonants",
          minimumSeconds: 3,
          maximumSeconds: 30,
          evidencePurpose: "rehearsal",
          competencyIds: moduleData.competencyIds,
          estimatedMinutes: 3,
          required: false,
        },
      },
    },
  ];

  // LESSON 2: Real-World Error Repair + CEFR ONLINE Interaction + Bidirectional Voice AI Roleplay
  const lesson2Id = `a2-m${moduleData.order}-lesson-2`;
  const lesson2Blocks: ContentBlock[] = [
    {
      id: `${lesson2Id}-mission`,
      type: "text",
      order: 1,
      data: {
        text: `Interactive Communication Lab: ${moduleData.title}\n\nIn this micro-session you will spot a common Spanish-to-English transfer mistake, handle an authentic online message, and practice a live voice conversation with an AI partner.`,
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
          title: "Fix the Message (L1 Transfer Repair)",
          instructions: "Spot the common Spanish-to-English transfer error in the message below and pick the clearest, most natural English repair.",
          prompt: "Which version fixes the message cleanly?",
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
          title: "CEFR Online Interaction: Quick Async Reply",
          instructions: "Respond naturally and politely as you would in real life. Focus on clarity, tone, and answering every detail.",
          prompt: scenario.onlineThread.prompt,
          channel: scenario.onlineThread.channel,
          dialogueLines: scenario.onlineThread.lines,
          explanation: "Saved to Core evidence under CEFR Companion Volume Online Interaction (ONLINE).",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), `EN.A2.ONLINE.M${moduleData.order}_EXCHANGE`],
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
          instructions: "Speak with the microphone or type to accomplish your real-world goal. Listen to your partner's voice replies—or turn on Listening Mode for an extra challenge!",
          cefr: "A2",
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
          correctionPolicy: "post_turn_salient",
          competencyIds: [...moduleData.competencyIds, `EN.A2.INTERACT.M${moduleData.order}_ROLEPLAY`],
          estimatedMinutes: 4,
          required: true,
        },
      },
    },
  ];

  // LESSON 3: CEFR Mediation (MED) + Timed Fluency Sprint + Spoken Create & Apply + Mastery Check
  const lesson3Id = `a2-m${moduleData.order}-lesson-3`;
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
          title: "CEFR Mediation Bridge (Spanish → English)",
          instructions: "Real bilingual speakers mediate meaning across languages every day. Relay the essential details clearly for your English-speaking audience—adapt naturally rather than translating word-for-word.",
          prompt: scenario.mediation.prompt,
          sourceLanguageText: scenario.mediation.sourceSpanish,
          targetAudience: scenario.mediation.targetAudience,
          explanation: "Saved to Core evidence for CEFR Companion Volume Mediation (MED) and Pluricultural Competence (PLURI).",
          competencyIds: [scenario.mediation.competencyId, `EN.A2.PLURI.M${moduleData.order}_BRIDGE`],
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
          title: "45-Second Fluency Sprint",
          instructions: "Start the timer and speak (using dictation) or type continuously for 45 seconds. Prioritize flow and clear ideas over perfection.",
          prompt: scenario.fluencyPrompt,
          timeLimitSeconds: 45,
          minimumWordCount: 18,
          explanation: "Timed fluency evidence recorded! Regular short bursts build automatic retrieval under real-time pressure.",
          competencyIds: [...moduleData.competencyIds.slice(0, 2), "EN.A2.FLUENCY.TIMED_BURST"],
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
          title: `A2 Can-Do Verification: ${moduleData.title}`,
          instructions: "Choose the communicative goal that matches real A2 autonomy in this module.",
          prompt: `Which real-world action best demonstrates A2 control in "${moduleData.title}"?`,
          options: shuffleOptionsDeterministically(
            [
              masteryCorrect,
              "Memorize isolated dictionary definitions without ever speaking or clarifying meaning.",
              "Rely on single-word gestures instead of forming connected everyday phrases.",
            ],
            `${lesson3Id}-quiz`,
          ),
          correctAnswers: [masteryCorrect],
          explanation: "A2 learners handle routine practical exchanges, clarify misunderstandings, and bridge everyday information across contexts.",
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
          instructions: "Required spoken evidence: record a spoken performance artifact to strengthen your verified A2 Can-Do portfolio. If offline or without a mic, queue it for retry—mastery stays pending until audio is evaluated.",
          prompt: moduleData.createApplyTask.prompt,
          targetText: moduleData.spokenPrompts[0] ?? scenario.shadowingPhrase,
          locale: accent.locale,
          cefr: "A2",
          l1TransferFocus: moduleData.phoneticTargets.join(" · "),
          minimumSeconds: 5,
          maximumSeconds: 90,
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
      title: `${moduleData.title}: Core Input & Phonetics`,
      summary: moduleData.mission,
      contentBlocks: lesson1Blocks,
      order: 1,
      estimatedMinutes: 11,
      cefrLevel: "A2",
      curriculumVersion: A2_CURRICULUM_VERSION,
      competencyIds: moduleData.competencyIds,
      canDoStatement: `I can understand key details and use core patterns for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 7,
      extensionBlockIds: [`${lesson1Id}-shadowing`],
    },
    {
      id: lesson2Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Repair, Online Chat & Voice Roleplay`,
      summary: `Practice L1 transfer repair, async online communication, and live voice interaction for ${moduleData.title.toLowerCase()}.`,
      contentBlocks: lesson2Blocks,
      order: 2,
      estimatedMinutes: 10,
      cefrLevel: "A2",
      curriculumVersion: A2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, `EN.A2.ONLINE.M${moduleData.order}_EXCHANGE`],
      canDoStatement: `I can handle live and online conversations for ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 10,
      extensionBlockIds: [],
    },
    {
      id: lesson3Id,
      moduleId: moduleData.id,
      title: `${moduleData.title}: Mediation, Fluency & Create/Apply`,
      summary: `Bridge Spanish-to-English information, build spoken flow, and log A2 portfolio evidence.`,
      contentBlocks: lesson3Blocks,
      order: 3,
      estimatedMinutes: 11,
      cefrLevel: "A2",
      curriculumVersion: A2_CURRICULUM_VERSION,
      competencyIds: [...moduleData.competencyIds, scenario.mediation.competencyId],
      canDoStatement: `I can relay key information across Spanish and English and speak fluently about ${moduleData.title.toLowerCase()}.`,
      pacingMode: "hybrid_micro",
      coreEstimatedMinutes: 11,
      extensionBlockIds: [],
    },
  ];
}

export function buildA2ProductionCurriculum(now: string = new Date().toISOString()): A2ProductionCurriculumBundle {
  const modules: Module[] = [];
  const lessons: Lesson[] = [];

  for (const modData of A2_MODULES_1_TO_8) {
    const modLessons = buildA2LessonsForModule(modData);
    lessons.push(...modLessons);
    modules.push({
      id: modData.id,
      courseId: A2_PRODUCTION_COURSE_ID,
      title: `Module ${modData.order}: ${modData.title}`,
      description: modData.mission,
      order: modData.order,
      lessonIds: modLessons.map((l) => l.id),
    });
  }

  const course: Course = {
    id: A2_PRODUCTION_COURSE_ID,
    orgId: ORGANIZATION_ID,
    authorId: "lurexa-curriculum-architect",
    title: "English A2 Everyday Conversations",
    description:
      "Full authored CEFR A2 curriculum with 24 hybrid micro-lessons, multi-speaker dialogues, minimal-pair phonetics, Spanish↔English mediation, online interaction, and bidirectional voice AI roleplays.",
    subject: "english",
    level: "A2",
    curriculumVersion: A2_CURRICULUM_VERSION,
    status: "published",
    isTemplate: true,
    moduleIds: modules.map((m) => m.id),
    createdAt: now,
    updatedAt: now,
  };

  return { course, modules, lessons };
}

export async function ensureA2ProductionCurriculumInFirestore(): Promise<A2ProductionCurriculumBundle> {
  const bundle = buildA2ProductionCurriculum();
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
