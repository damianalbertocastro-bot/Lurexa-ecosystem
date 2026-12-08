import type { SpecializedIndustryTrack } from "../specialized-tracks";

// ============================================================================
// TRACK 5: BILINGUAL HEALTHCARE, MEDICAL TOURISM & TELEHEALTH SUPPORT (B1 -> B2)
// ============================================================================
export const HEALTHCARE_MEDICAL_TOURISM_TRACK: SpecializedIndustryTrack = {
  id: "track-healthcare-medical-tourism",
  slug: "career-healthcare-medical-tourism",
  legacySlugs: [
    "healthcare-medical-tourism",
    "bilingual-healthcare-english",
    "roadmap-healthcare-medical-tourism",
  ],
  industryCode: "HEALTHCARE",
  title: "Bilingual Healthcare, Medical Tourism & Telehealth Support",
  titleEs: "Inglés para Salud Bilingüe, Turismo Médico y Telemedicina",
  description:
    "Master patient intake, telehealth symptom triage, dental and surgical tourism coordination, US insurance verification, discharge teach-back, and compassionate caregiver de-escalation for bilingual clinics across the Caribbean and LATAM.",
  targetIndustry: "Healthcare & Medical Tourism",
  minimumCefrLevel: "B1",
  targetCefrLevel: "B2",
  estimatedHours: 18,
  careerOutcome:
    "Coordinate international patients, telehealth intakes, insurance prior authorizations, and clinician-approved care instructions with accuracy, empathy, and HIPAA-safe professionalism.",
  readinessCheck: [
    {
      id: "health-rc-1",
      prompt:
        "A patient calls asking for test results for her adult brother without a signed privacy release on file. What is the safest HIPAA-compliant response?",
      options: [
        "I'd be glad to help, though privacy regulations prevent me from sharing medical details without a signed release. Could your brother join the call or submit authorization through our patient portal?",
        "Since you are his sister, I can quickly tell you whether the lab results were normal or abnormal.",
        "Just tell me his date of birth and home address and I will email you his full chart right now.",
      ],
      correctAnswer:
        "I'd be glad to help, though privacy regulations prevent me from sharing medical details without a signed release. Could your brother join the call or submit authorization through our patient portal?",
      competencyId: "EN.B1.PRAG.HEALTHCARE_PRIVACY",
      explanation:
        "HIPAA-safe bilingual support requires polite boundary setting without disclosing protected health information to unauthorized callers.",
    },
    {
      id: "health-rc-2",
      prompt:
        "During a telehealth intake, a patient reports sudden chest pressure radiating to the left arm and shortness of breath. What should a bilingual care coordinator do first?",
      options: [
        "Direct the patient to call emergency services immediately (911) or go to the nearest emergency room instead of waiting for a routine telehealth slot.",
        "Schedule a video consultation with a primary care doctor for tomorrow morning and suggest taking aspirin.",
        "Ask the patient to fill out the insurance verification form before discussing any symptoms further.",
      ],
      correctAnswer:
        "Direct the patient to call emergency services immediately (911) or go to the nearest emergency room instead of waiting for a routine telehealth slot.",
      competencyId: "EN.B1.SPEAK.HEALTHCARE_TRIAGE",
      explanation:
        "Non-clinical intake staff must never diagnose or delay care when red-flag emergency symptoms are reported; immediate emergency escalation is mandatory.",
    },
    {
      id: "health-rc-3",
      prompt:
        "A US patient preparing for dental implant surgery in Santo Domingo asks what 'out-of-network superbill' means. Which explanation is most accurate?",
      options: [
        "We provide an itemized medical receipt with procedure codes that you can submit to your US insurer for potential out-of-network reimbursement, depending on your plan.",
        "Your US insurance company is legally required to pay our clinic directly before you board your flight.",
        "It means all post-operative prescriptions and hotel nights are automatically waived at discharge.",
      ],
      correctAnswer:
        "We provide an itemized medical receipt with procedure codes that you can submit to your US insurer for potential out-of-network reimbursement, depending on your plan.",
      competencyId: "EN.B1.VOC.HEALTHCARE_BILLING",
      explanation:
        "Transparent medical-tourism billing sets accurate expectations about itemized superbills and avoids promising guaranteed insurer reimbursement.",
    },
    {
      id: "health-rc-4",
      prompt:
        "Which Spanish-to-English false friend could cause a serious clinical misunderstanding during patient intake?",
      options: [
        "Translating 'constipado' (head cold / nasal congestion in Spanish) as 'constipated' (difficulty with bowel movements in English).",
        "Using 'allergy' when a patient describes a skin rash after taking penicillin.",
        "Using 'fasting' when explaining not to eat or drink before anesthesia.",
      ],
      correctAnswer:
        "Translating 'constipado' (head cold / nasal congestion in Spanish) as 'constipated' (difficulty with bowel movements in English).",
      competencyId: "EN.B1.VOC.HEALTHCARE_FALSE_FRIENDS",
      explanation:
        "Spanish 'constipado' means congested or having a cold, whereas English 'constipated' refers to bowel irregularity—an essential L1 clinical safety distinction.",
    },
  ],
  modules: [
    {
      id: "health-mod-1",
      order: 1,
      title: "Bilingual Patient Intake & Privacy Verification",
      mission:
        "Verify patient identity, allergies, active medications, and HIPAA privacy consent clearly during first-contact clinic and telehealth intakes.",
      competencyIds: [
        "EN.B1.SPEAK.HEALTHCARE_M1",
        "EN.B1.LISTEN.HEALTHCARE_M1",
        "EN.B1.PRAG.HEALTHCARE_M1",
      ],
      vocabulary: [
        "date of birth",
        "drug allergy",
        "consent form",
        "protected health information",
        "medical history",
        "release of information",
      ],
      vocabularyItems: [
        {
          term: "drug allergy",
          meaning: "An immune reaction to a specific medication such as penicillin or sulfa drugs.",
          example: "Before we finalize your chart, do you have any known drug allergies or reactions to anesthesia?",
          falseFriendNote: "Avoid translating 'intoxicado' as 'intoxicated' (drunk); in clinical intake use 'poisoned' or 'having a reaction'.",
        },
        {
          term: "consent form",
          meaning: "Written documentation confirming the patient understands and agrees to treatment or data sharing.",
          example: "Please review and sign the electronic consent form before the nurse brings you into the exam room.",
        },
        {
          term: "release of information",
          meaning: "Signed authorization allowing a clinic to share medical records with another person or provider.",
          example: "Once you sign the release of information, we can send your dental X-rays to your physician in Miami.",
        },
        {
          term: "nasal congestion",
          meaning: "A blocked or stuffy nose from a cold or sinus inflammation.",
          example: "Are you experiencing nasal congestion and a cough, or stomach symptoms?",
          falseFriendNote: "Spanish 'constipado' means congested/cold, NOT English 'constipated' (difficulty having a bowel movement).",
        },
        {
          term: "dosage",
          meaning: "The exact amount and frequency of a medication taken by a patient.",
          example: "Could you confirm the current dosage of your blood pressure medication in milligrams?",
        },
      ],
      grammarStructures: [
        "For your privacy, could you confirm your full legal name and date of birth?",
        "Are you currently taking any prescription medications, supplements, or blood thinners?",
        "To protect your medical privacy, we need written authorization before sharing records with a family member.",
        "Let me read your allergy list back to make sure every detail is accurate.",
      ],
      phoneticTargets: [
        "Distinguish alveolar /d/ from voiced interdental /ð/ in 'dose' vs. 'those' for medication safety.",
        "Articulate clear final /s/ and /t/ clusters in 'tests', 'charts', and 'consent' when confirming clinical records.",
      ],
      dialogueTurns: [
        {
          speaker: "Coordinator",
          text: "Good morning, thank you for calling Caribbean Health Partners. Before we pull up your chart, could you confirm your full name and date of birth?",
        },
        {
          speaker: "Patient",
          text: "Hi, I'm Elena Morales, born March 14, 1984. I'm calling to complete my intake before Thursday's consultation.",
        },
        {
          speaker: "Coordinator",
          text: "Thank you, Ms. Morales. Do you have any known drug allergies, and are you taking any daily prescriptions or blood thinners?",
        },
        {
          speaker: "Patient",
          text: "I'm allergic to penicillin—it gives me hives—and I take 10 milligrams of lisinopril every morning.",
        },
      ],
      minimalPair: {
        wordA: "dose",
        wordB: "those",
        ipaA: "/doʊs/",
        ipaB: "/ðoʊz/",
        contrastFeature: "Alveolar stop /d/ + /s/ vs. voiced interdental fricative /ð/ + /z/",
        tip: "Keep your tongue tip gently between your teeth for 'those', and tap behind the upper teeth for 'dose' with a crisp voiceless /s/.",
        audioSentence: "Please check the exact dose on those prescription bottles before your appointment.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Patient Portal Intake System",
        subject: "Pre-Visit Verification — Patient #48219 (R. Bennett)",
        body: "Patient listed 'penicillin rash' under allergies and marked 'Yes' for daily baby aspirin (81 mg). Emergency contact: Sarah Bennett (spouse). HIPAA Release of Information checkbox is currently UNCHECKED. Patient requested that results be emailed directly to his spouse.",
        question: "What must the coordinator address before emailing results to Sarah Bennett?",
        options: [
          "Explain that the patient must first complete and sign the HIPAA Release of Information authorizing Sarah Bennett to receive records.",
          "Email Sarah Bennett immediately because she is already listed as the emergency contact.",
          "Remove penicillin from the allergy field so the portal clears the hold.",
        ],
        correctAnswer:
          "Explain that the patient must first complete and sign the HIPAA Release of Information authorizing Sarah Bennett to receive records.",
        explanation:
          "Being listed as an emergency contact does not automatically grant routine HIPAA authorization to receive medical results.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Robert Bennett <r.bennett@example.com>",
        incomingMessage:
          "Hi, I finished most of my intake form for Friday's consult. Can you just copy my wife Sarah on all my lab reports? Also, I forgot to mention I'm allergic to latex.",
        instructions:
          "Write a concise, HIPAA-safe clinic email confirming you updated the latex allergy note (pending clinical verification at check-in) and explaining how to authorize his spouse via the portal release form.",
        prompt:
          "Reply to Robert Bennett acknowledging his latex allergy update, explaining why Sarah cannot be copied until he signs the Release of Information, and providing the next step.",
      },
      spokenPrompts: [
        "Verify a patient's identity, read back two allergies, and ask about current daily medications.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-1",
          title: "Telehealth Pre-Visit Intake & Privacy Boundary",
          setting:
            "You are a bilingual patient intake coordinator calling an international patient before a specialist visit. Their spouse picks up and asks to answer medical questions on their behalf.",
          roles: ["Patient Intake Coordinator", "Patient / Spouse"],
          objectives: [
            "Politely enforce privacy verification before discussing chart details",
            "Confirm date of birth, drug allergies, and daily medications with exact dosage",
            "Verify whether a signed Release of Information is needed",
          ],
          evaluationCriteria: [
            "Polite, HIPAA-safe boundary language",
            "Accurate read-back of allergy and medication details",
          ],
          openingLine:
            "Hello, this is Marcus's wife. He's in the shower—can I just give you his medications and get his blood work numbers for Thursday?",
          twistPrompt:
            "Marcus joins the call, says he feels 'constipated' meaning he has a head cold, and asks if he needs to stop his daily aspirin before his visit.",
        },
      ],
      createApplyTask: {
        title: "Recorded Patient Intake Read-Back",
        prompt:
          "Record a 45-second professional intake read-back confirming identity verification, penicillin and latex allergies, daily medication dosage, and how to submit a HIPAA release for a caregiver.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "health-mod-2",
      order: 2,
      title: "Symptom Triage & Telehealth Escalation",
      mission:
        "Gather structured symptom facts (onset, location, severity, duration) and escalate emergency red flags immediately without diagnosing outside your role.",
      competencyIds: [
        "EN.B1.SPEAK.HEALTHCARE_M2",
        "EN.B1.LISTEN.HEALTHCARE_M2",
        "EN.B1.PRAG.HEALTHCARE_M2",
      ],
      vocabulary: [
        "symptom onset",
        "severity scale",
        "shortness of breath",
        "red-flag symptom",
        "nurse triage",
        "emergency department",
      ],
      vocabularyItems: [
        {
          term: "symptom onset",
          meaning: "The exact time or day when a physical symptom first began.",
          example: "Can you tell me the exact symptom onset—did the fever start this morning or last night?",
        },
        {
          term: "shortness of breath",
          meaning: "Difficulty catching one's breath or feeling unable to inhale deeply.",
          example: "Are you experiencing any chest tightness, dizziness, or shortness of breath right now?",
        },
        {
          term: "severity scale",
          meaning: "A 1-to-10 numerical rating used to document how intense pain feels.",
          example: "On a severity scale from 1 to 10, where 10 is the worst pain imaginable, how would you rate it?",
        },
        {
          term: "nurse triage",
          meaning: "Clinical assessment by a licensed nurse to determine urgency and next level of care.",
          example: "I cannot diagnose your symptoms, so I am transferring you directly to our nurse triage line.",
        },
        {
          term: "swelling",
          meaning: "Abnormal enlargement or puffiness in tissue after injury, infection, or surgery.",
          example: "Have you noticed increased redness, warmth, or swelling around the incision site?",
          falseFriendNote: "Avoid translating 'dolor agudo' simply as 'chronic'; 'acute' means sudden/recent onset, while 'chronic' means long-term.",
        },
      ],
      grammarStructures: [
        "When did these symptoms first start, and have they gotten better or worse since then?",
        "On a scale from 1 to 10, how strong is the pain right now?",
        "Because you mentioned chest pressure and shortness of breath, please call 911 or go to the nearest emergency room immediately.",
        "I am documenting your exact words for the triage nurse, who will join the line in a moment.",
      ],
      phoneticTargets: [
        "Contrast voiced /briːð/ ('breathe', verb) with voiceless /brɛθ/ ('breath', noun) cleanly.",
        "Maintain steady, calm falling intonation during urgent emergency directions so instructions stay unmistakable.",
      ],
      dialogueTurns: [
        {
          speaker: "Coordinator",
          text: "Thank you for calling TeleCare Support. Before I connect you with our triage nurse, could you describe your main symptom and when it started?",
        },
        {
          speaker: "Patient",
          text: "I've had a sharp pain in my lower right jaw since yesterday evening, and my cheek looks swollen this morning.",
        },
        {
          speaker: "Coordinator",
          text: "I'm sorry you're uncomfortable. Are you having any fever, trouble swallowing, or difficulty breathing?",
        },
        {
          speaker: "Patient",
          text: "No trouble breathing or swallowing, just a mild fever of 100.4 and pain around a 6 out of 10.",
        },
      ],
      minimalPair: {
        wordA: "breathe",
        wordB: "breath",
        ipaA: "/briːð/",
        ipaB: "/brɛθ/",
        contrastFeature: "Long /iː/ + voiced /ð/ vs. lax /ɛ/ + voiceless /θ/",
        tip: "Hold the long 'ee' vowel and turn your voice on for 'breathe'; keep 'breath' shorter with a soft air puff at the end.",
        audioSentence: "Take a slow breath and let me know if it hurts when you breathe in deeply.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Telehealth Triage Queue",
        subject: "Urgent Callback Request — Post-Op Day 3 (L. Henderson)",
        body: "Patient message at 08:12 EST: 'Hi, I had knee arthroscopy 3 days ago. My calf suddenly feels tight, warm, and noticeably more swollen than the other leg, and I felt slightly winded walking to the kitchen. Should I just take ibuprofen and wait for my Friday follow-up?'",
        question: "What is the appropriate non-clinical triage action for this message?",
        options: [
          "Contact the patient immediately to advise emergency medical evaluation (possible post-op clot red flags) and alert the on-call nurse/surgeon.",
          "Reply advising ibuprofen and keeping the Friday routine appointment.",
          "Ask the patient to upload a photo next week if the swelling has not gone down.",
        ],
        correctAnswer:
          "Contact the patient immediately to advise emergency medical evaluation (possible post-op clot red flags) and alert the on-call nurse/surgeon.",
        explanation:
          "Unilateral warm calf swelling plus shortness of breath after surgery are classic red-flag warning signs requiring immediate emergency evaluation.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "Patient Portal Chat — D. Carter",
        incomingMessage:
          "My ear has been aching since last night (about 4/10), no fever, no dizziness. Do I have an ear infection and can you send amoxicillin to my pharmacy?",
        instructions:
          "Write a clear, non-diagnostic telehealth chat reply explaining you cannot diagnose or prescribe, summarizing the facts captured for the clinician, and offering the earliest same-day video visit.",
        prompt:
          "Respond to D. Carter without diagnosing, confirm you noted his 4/10 earache since last night with no fever, and offer a same-day telehealth slot at 2:30 PM or 4:00 PM.",
      },
      spokenPrompts: [
        "Ask structured symptom onset, severity, and red-flag screening questions during a telehealth intake.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-2",
          title: "Post-Visit Telehealth Triage Screening",
          setting:
            "A patient calls the bilingual telehealth desk complaining of persistent headache and blurred vision two days after starting a new blood pressure prescription.",
          roles: ["Telehealth Coordinator", "Calling Patient"],
          objectives: [
            "Ask structured questions on onset, severity, and accompanying warning signs",
            "Refrain from diagnosing or recommending medication changes yourself",
            "Escalate promptly to nurse triage or emergency care based on answers",
          ],
          evaluationCriteria: [
            "Clear scope-of-practice boundaries",
            "Calm, structured symptom summary",
          ],
          openingLine:
            "Hi, I started that new blood pressure pill Monday and now my head is pounding and my vision feels blurry. Should I just skip tonight's dose?",
          twistPrompt:
            "Say your home blood pressure cuff just read 188 over 112 and you also feel mild chest tightness.",
        },
      ],
      createApplyTask: {
        title: "Structured Triage Handoff Summary",
        prompt:
          "Record a 45-second handoff brief to the triage nurse summarizing patient age, symptom onset, 1–10 pain score, presence or absence of red flags, and current medications.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "health-mod-3",
      order: 3,
      title: "Dental & Surgical Tourism Coordination",
      mission:
        "Guide international medical-tourism patients through pre-op fasting, travel timelines, recovery milestones, airport transfers, and follow-up teleconsults.",
      competencyIds: [
        "EN.B1.SPEAK.HEALTHCARE_M3",
        "EN.B1.LISTEN.HEALTHCARE_M3",
        "EN.B2.PRAG.HEALTHCARE_M3",
      ],
      vocabulary: [
        "pre-op fasting",
        "post-op recovery",
        "fit-to-fly clearance",
        "sutures",
        "treatment itinerary",
        "telehealth follow-up",
      ],
      vocabularyItems: [
        {
          term: "pre-op fasting",
          meaning: "Not eating or drinking for a specified number of hours before anesthesia.",
          example: "Because your procedure uses IV sedation, pre-op fasting begins strictly at midnight—no food, coffee, or water.",
        },
        {
          term: "fit-to-fly clearance",
          meaning: "Written medical approval confirming a recovering patient can safely board a commercial flight.",
          example: "Dr. Peña will examine your healing on Day 5 and issue your fit-to-fly clearance before your return flight.",
        },
        {
          term: "treatment itinerary",
          meaning: "Day-by-day schedule of lab work, consultations, procedures, and checkups for traveling patients.",
          example: "I've attached your 7-day treatment itinerary including private airport pickup and both post-op checkups.",
        },
        {
          term: "sutures",
          meaning: "Medical stitches used to close a surgical or dental incision.",
          example: "Your surgeon uses absorbable sutures, so you will not need stitches removed once you return home.",
        },
        {
          term: "companion caregiver",
          meaning: "A friend, relative, or hired nurse who accompanies a patient after sedation.",
          example: "For safety after anesthesia, our clinic requires either a travel companion or a booked recovery nurse for the first 24 hours.",
        },
      ],
      grammarStructures: [
        "Please avoid all food and liquids after midnight the night before your procedure.",
        "We strongly recommend booking a refundable return flight until the surgeon signs your fit-to-fly clearance.",
        "Our bilingual driver will meet you outside Terminal B with your hotel and clinic schedule.",
        "Even after you fly home, we schedule two video follow-ups at Week 2 and Week 6.",
      ],
      phoneticTargets: [
        "Avoid epenthetic /e/ before initial /st-/ clusters in 'stitches', 'sterile', and 'stay'.",
        "Stress compound clinical travel terms clearly ('PRE-op fasting', 'FIT-to-fly clearance').",
      ],
      dialogueTurns: [
        {
          speaker: "Coordinator",
          text: "Welcome to our Santo Domingo dental center, Mr. Kowalski. Let's walk through your 6-day implant itinerary before your flight on Sunday.",
        },
        {
          speaker: "Patient",
          text: "Great—I booked my return flight to Boston for Wednesday afternoon. Is three days enough time after the implant placement?",
        },
        {
          speaker: "Coordinator",
          text: "For sinus-lift implants, Dr. Vargas requires an in-person check on Day 4 before issuing fit-to-fly clearance, so we recommend moving your return to Friday.",
        },
        {
          speaker: "Patient",
          text: "That makes sense—I'd rather be safe than rush. Can I drink black coffee the morning of surgery?",
        },
      ],
      minimalPair: {
        wordA: "stitch",
        wordB: "stage",
        ipaA: "/stɪtʃ/",
        ipaB: "/steɪdʒ/",
        contrastFeature: "Direct /st-/ onset + lax /ɪ/ + /tʃ/ vs. diphthong /eɪ/ + /dʒ/",
        tip: "Start directly with a crisp hissing /s/ into /t/ (never 'estitch'), and keep the vowel short in 'stitch' versus long 'ay' in 'stage'.",
        audioSentence: "During the second stage of healing, the nurse will check every stitch.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Dr. Ana Gómez — Oral Surgery Coordinator",
        subject: "Pre-Op Protocol Update — Patient J. Morales (Arriving May 12)",
        body: "Patient arrives SDQ May 12 at 14:20. Mandatory 3D CBCT scan and blood panel on May 13 at 09:00. Implant surgery under IV sedation scheduled May 14 at 08:00 (strict fasting from 00:00; no herbal teas or gum). Post-op check May 17 at 10:00 before fit-to-fly sign-off. Patient must not fly before May 18.",
        question: "Which instruction must the coordinator highlight to prevent surgery cancellation on May 14?",
        options: [
          "Strict fasting starts at midnight with no food, liquids, herbal tea, or chewing gum before the 8:00 AM IV sedation.",
          "The patient can fly home on May 15 as long as they take antibiotics on the plane.",
          "The 3D CBCT scan is optional and can be completed after returning to the US.",
        ],
        correctAnswer:
          "Strict fasting starts at midnight with no food, liquids, herbal tea, or chewing gum before the 8:00 AM IV sedation.",
        explanation:
          "Anesthesia protocols strictly prohibit food, liquids, herbal tea, and gum after the fasting cutoff to prevent aspiration risk.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Karen Mitchell <k.mitchell@example.com>",
        incomingMessage:
          "Hi! I'm flying down from Atlanta on Tuesday for my veneers and crown prep. I booked a 3-night stay and I'm traveling alone. Will someone pick me up, and can I have a smoothie before my Wednesday 8 AM sedation?",
        instructions:
          "Write a warm, well-structured pre-arrival email confirming airport pickup, explaining strict pre-op fasting (no smoothies after midnight), and noting clinic policy on companion/nurse support after sedation.",
        prompt:
          "Reply to Karen Mitchell covering airport transfer confirmation, the strict midnight fasting rule (explaining why smoothies are not permitted), and post-sedation companion/nurse arrangements.",
      },
      spokenPrompts: [
        "Explain a 5-day dental tourism schedule including fasting rules and fit-to-fly clearance.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-3",
          title: "Pre-Arrival Medical Tourism Orientation Call",
          setting:
            "You are onboarding a US patient traveling to Santo Domingo for orthopedic or dental surgery next week. They want to squeeze sightseeing and an early return flight into a 3-day trip.",
          roles: ["Medical Tourism Coordinator", "International Patient"],
          objectives: [
            "Explain pre-op fasting rules clearly and calmly",
            "Recommend a safe recovery window prior to fit-to-fly clearance",
            "Confirm airport transfer, recovery support, and remote follow-up dates",
          ],
          evaluationCriteria: [
            "Patient-safety-first tone without sounding dismissive",
            "Zero epenthetic vowel on /st-/ clinical words",
          ],
          openingLine:
            "Hi! I'm excited to fly in Monday. My flight back is Wednesday evening—I figured I can rest Tuesday afternoon and hit the beach Wednesday morning before the airport, right?",
          twistPrompt:
            "Ask if you can still drink chamomile tea and take your vitamin E supplement the morning of the procedure.",
        },
      ],
      createApplyTask: {
        title: "Pre-Op Patient Orientation Voice Note",
        prompt:
          "Record a 60-second welcome and pre-op briefing covering airport pickup, midnight fasting rules, comfortable clinic attire, and why fit-to-fly clearance protects their recovery.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "health-mod-4",
      order: 4,
      title: "US Insurance Verification, Prior Auth & Transparent Billing",
      mission:
        "Explain deductibles, copays, prior authorizations, and out-of-network superbills transparently so patients never face surprise bills.",
      competencyIds: [
        "EN.B1.SPEAK.HEALTHCARE_M4",
        "EN.B2.READ.HEALTHCARE_M4",
        "EN.B2.ONLINE.HEALTHCARE_M4",
      ],
      vocabulary: [
        "deductible",
        "copay",
        "prior authorization",
        "out-of-network superbill",
        "CPT code",
        "good-faith estimate",
      ],
      vocabularyItems: [
        {
          term: "deductible",
          meaning: "The annual amount a patient pays out of pocket before their health plan begins sharing costs.",
          example: "Your insurer confirmed you have $450 remaining on your annual deductible before coinsurance applies.",
        },
        {
          term: "prior authorization",
          meaning: "Advance approval required from an insurer before covering a specialized test or procedure.",
          example: "We submitted your MRI prior authorization yesterday; approval typically takes three to five business days.",
        },
        {
          term: "out-of-network superbill",
          meaning: "An itemized clinical statement with diagnosis and procedure codes used to claim reimbursement.",
          example: "At discharge, you will receive an English out-of-network superbill listing every CPT and ICD-10 code.",
        },
        {
          term: "good-faith estimate",
          meaning: "A written upfront breakdown of expected medical charges before care is delivered.",
          example: "Here is your written good-faith estimate separating surgeon fees, anesthesia, and lab work.",
        },
        {
          term: "explanation of benefits",
          meaning: "A summary from an insurer showing what was billed, covered, and left as patient responsibility.",
          example: "Notice this explanation of benefits is not a bill—it shows how your insurer processed the claim.",
          falseFriendNote: "Avoid translating Spanish 'compromiso' as 'compromise' when confirming payment agreements; use 'commitment' or 'payment agreement'.",
        },
      ],
      grammarStructures: [
        "To prevent any billing surprises, let's walk through your written good-faith estimate line by line.",
        "We submitted the prior authorization request on Tuesday, and we'll update you as soon as the insurer responds.",
        "Although our clinic is out of network, we provide an itemized superbill with US procedure codes for your reimbursement claim.",
        "Please keep in mind that final reimbursement always depends on your individual policy terms.",
      ],
      phoneticTargets: [
        "Distinguish final bilabial /m/ in 'claim' from alveolar /n/ in 'clean' to avoid slurring billing terms.",
        "Deliver dollar figures and deductible percentages with crisp chunking and clear stress.",
      ],
      dialogueTurns: [
        {
          speaker: "Billing Specialist",
          text: "Hi Mr. Diaz, I finished verifying your insurance benefits ahead of next week's imaging study. Would you like a quick breakdown of your estimated out-of-pocket cost?",
        },
        {
          speaker: "Patient",
          text: "Yes please—my card says $40 copay for specialists, so that's all I'll owe, right?",
        },
        {
          speaker: "Billing Specialist",
          text: "The $40 copay covers your office consultation, while advanced imaging applies toward your remaining $300 deductible once prior authorization is approved.",
        },
        {
          speaker: "Patient",
          text: "Got it, thank you for telling me before the scan. How long does prior authorization usually take?",
        },
      ],
      minimalPair: {
        wordA: "claim",
        wordB: "clean",
        ipaA: "/kleɪm/",
        ipaB: "/kliːn/",
        contrastFeature: "Diphthong /eɪ/ + bilabial /m/ vs. long /iː/ + alveolar /n/",
        tip: "Close both lips firmly at the end of 'claim' (/m/), and touch the tongue tip behind your upper teeth for 'clean' (/n/).",
        audioSentence: "A clean itemized receipt speeds up your out-of-network insurance claim.",
      },
      workplaceReading: {
        channel: "folio",
        sender: "Patient Financial Services",
        subject: "Benefits Verification Summary — Policy #BCBS-77412",
        body: "Plan Status: Active. Office Visit Copay: $35. Annual Deductible: $1,500 ($1,200 met; $300 remaining). Coinsurance after deductible: 20%. Out-of-Network Coverage: Eligible with itemized CPT/ICD-10 superbill; reimbursement subject to insurer review. MRI Prior Auth Status: Pending (submitted May 6; SLA 3–5 business days).",
        question: "What is the patient's remaining deductible and current MRI authorization status?",
        options: [
          "$300 remains on the deductible, and the MRI prior authorization is pending (3–5 business days).",
          "$1,500 remains on the deductible, and the MRI is already approved for tomorrow.",
          "The patient owes $0 because out-of-network care waives all deductibles.",
        ],
        correctAnswer:
          "$300 remains on the deductible, and the MRI prior authorization is pending (3–5 business days).",
        explanation:
          "Reading insurance summaries accurately ($1,500 minus $1,200 met = $300 remaining) prevents costly financial misunderstandings.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Sandra Ortiz <s.ortiz@example.com>",
        incomingMessage:
          "Why does my estimate say $2,850 if I have BlueCross? Can you guarantee they will pay me back 80% after my procedure in Punta Cana?",
        instructions:
          "Write a transparent, reassuring billing email breaking down why the clinic collects upfront as an out-of-network provider, confirming you supply a coded superbill, and politely clarifying that only her insurer can confirm final reimbursement.",
        prompt:
          "Reply to Sandra Ortiz explaining the upfront estimate, what the CPT/ICD-10 superbill includes, and why you cannot guarantee her insurer's exact reimbursement percentage.",
      },
      spokenPrompts: [
        "Explain the difference between a copay, remaining deductible, and out-of-network superbill in 45 seconds.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-4",
          title: "Pre-Visit Billing & Prior Auth Clarification",
          setting:
            "A US patient is frustrated after seeing a $680 good-faith estimate for a specialist procedure when they expected only a $35 copay.",
          roles: ["Bilingual Billing Coordinator", "Frustrated Patient"],
          objectives: [
            "Validate frustration calmly without becoming defensive",
            "Explain copay vs. remaining deductible and coinsurance clearly",
            "Offer itemized estimate review and payment-plan options",
          ],
          evaluationCriteria: [
            "Accurate insurance terminology without promising insurer payouts",
            "Clear pronunciation of dollar amounts and final /m/ vs /n/",
          ],
          openingLine:
            "Hold on—why did you send me a $680 estimate? My insurance card clearly says $35 specialist copay!",
          twistPrompt:
            "Ask if you can delay the procedure by two weeks until the prior authorization clears and split the remaining balance into two interest-free payments.",
        },
      ],
      createApplyTask: {
        title: "Transparent Good-Faith Estimate Walkthrough",
        prompt:
          "Record a 60-second phone walkthrough explaining a patient's written estimate, remaining deductible, prior authorization timeline, and how their itemized superbill supports reimbursement.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "health-mod-5",
      order: 5,
      title: "Discharge Instructions, Prescriptions & Teach-Back Checks",
      mission:
        "Relay clinician-approved discharge plans, medication schedules, and warning signs using plain English and teach-back verification so patients leave confident.",
      competencyIds: [
        "EN.B1.SPEAK.HEALTHCARE_M5",
        "EN.B2.LISTEN.HEALTHCARE_M5",
        "EN.B2.PRAG.HEALTHCARE_M5",
      ],
      vocabulary: [
        "discharge summary",
        "teach-back method",
        "every eight hours",
        "finish the full course",
        "warning signs",
        "over-the-counter",
      ],
      vocabularyItems: [
        {
          term: "teach-back method",
          meaning: "Asking patients to explain care instructions in their own words to confirm shared understanding.",
          example: "Just to be sure I explained everything clearly, could you tell me how you'll take this antibiotic at home?",
        },
        {
          term: "finish the full course",
          meaning: "Completing every prescribed dose of an antibiotic even if symptoms improve early.",
          example: "Dr. Castillo noted that you should finish the full seven-day course even if the soreness disappears by Day 3.",
        },
        {
          term: "warning signs",
          meaning: "Specific post-discharge symptoms that mean a patient must call the clinic or seek urgent care.",
          example: "Please call our 24/7 line right away if you notice warning signs like a fever above 101°F or spreading redness.",
        },
        {
          term: "over-the-counter",
          meaning: "Medications available at a pharmacy without a doctor's prescription.",
          example: "Check with the nurse before adding any over-the-counter pain relievers so you don't double up on acetaminophen.",
        },
        {
          term: "dosage interval",
          meaning: "The exact number of hours to wait between medication doses.",
          example: "Notice the dosage interval is one tablet every eight hours with food, not three tablets at once.",
          falseFriendNote: "Avoid translating Spanish 'receta' as 'recipe' (cooking); in healthcare always use 'prescription'.",
        },
      ],
      grammarStructures: [
        "Take one tablet with food every eight hours, and finish the full seven-day course.",
        "Avoid heavy lifting over ten pounds for the next two weeks.",
        "Just so I know I explained this clearly, could you walk me back through your evening medication schedule?",
        "If your fever rises above 101 degrees Fahrenheit or bleeding increases, call our on-call nurse immediately.",
      ],
      phoneticTargets: [
        "Contrast tense /iː/ vs. lax /ɪ/ in 'peel' vs. 'pill' and 'sleep' vs. 'slip' for crystal-clear care instructions.",
        "Use deliberate pausing between medication name, dosage, timing, and food instructions.",
      ],
      dialogueTurns: [
        {
          speaker: "Coordinator",
          text: "Before we wrap up your discharge summary, let's review the two prescriptions Dr. Herrera sent to the pharmacy downstairs.",
        },
        {
          speaker: "Patient",
          text: "Okay, I'm still a little groggy, so I really appreciate having it written down too.",
        },
        {
          speaker: "Coordinator",
          text: "Of course—it's highlighted on your sheet. Take one antibiotic pill with food every eight hours for seven days, and finish the full course even after you feel better.",
        },
        {
          speaker: "Patient",
          text: "Got it—one pill every eight hours with food for seven days, and don't stop early.",
        },
      ],
      minimalPair: {
        wordA: "pill",
        wordB: "peel",
        ipaA: "/pɪl/",
        ipaB: "/piːl/",
        contrastFeature: "Lax high front vowel /ɪ/ vs. tense long /iː/",
        tip: "Keep your mouth slightly relaxed and brief for 'pill', versus a wider smile and longer vowel for 'peel'.",
        audioSentence: "Take one small pill with water, and do not peel off the protective surgical tape.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Clinician Discharge Sheet — Dr. M. Rojas",
        subject: "Post-Procedure Care Plan (Patient #51084)",
        body: "1) Amoxicillin 500 mg: 1 capsule by mouth every 8 hours x 7 days (take with food; finish full course). 2) Ibuprofen 400 mg: 1 tablet every 6 hours as needed for pain (max 4 tablets/24h; do not combine with additional NSAIDs). 3) Keep dressing clean and dry for 48 hours; do not peel off steri-strips. 4) Call 24/7 line immediately for fever >101°F, uncontrolled bleeding, or increasing facial swelling.",
        question: "Which discharge instruction prevents an accidental medication error?",
        options: [
          "Do not exceed 4 ibuprofen tablets in 24 hours and do not combine with additional NSAIDs.",
          "Stop amoxicillin after 3 days once swelling goes down.",
          "Peel off the protective steri-strips tonight before showering.",
        ],
        correctAnswer:
          "Do not exceed 4 ibuprofen tablets in 24 hours and do not combine with additional NSAIDs.",
        explanation:
          "Highlighting maximum daily limits and duplicate-ingredient warnings is essential for safe medication discharge.",
      },
      asyncTask: {
        channel: "chat",
        incomingSender: "Patient Portal Message — T. Brooks",
        incomingMessage:
          "Hi! I got back to my hotel and forgot—am I supposed to peel off the little white tape strips tonight, and can I stop the antibiotic if my tooth feels fine on Friday?",
        instructions:
          "Write a concise, plain-English care reminder quoting the clinician's written discharge sheet (do not peel steri-strips; finish the full 7-day antibiotic course) and listing red-flag warning signs.",
        prompt:
          "Reply to T. Brooks confirming both discharge instructions from Dr. Rojas's care sheet and reminding him when to call the 24/7 nurse line.",
      },
      spokenPrompts: [
        "Deliver a 45-second plain-English discharge medication briefing and ask a polite teach-back question.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-5",
          title: "Post-Op Discharge Teach-Back Review",
          setting:
            "You are reviewing Dr. Rojas's written discharge care sheet with a patient and their travel companion before they leave the recovery lounge.",
          roles: ["Bilingual Care Coordinator", "Recovering Patient"],
          objectives: [
            "Explain antibiotic timing and full-course completion clearly",
            "Clarify wound/dressing care without medical jargon",
            "Use a respectful teach-back prompt to verify comprehension",
          ],
          evaluationCriteria: [
            "Non-patronizing teach-back framing ('Just to be sure I explained clearly...')",
            "Crisp vowel contrast on 'pill' vs. 'peel' and clear numeric pacing",
          ],
          openingLine:
            "Thanks—there are so many papers here. Can you just give me the quick version of what I take tonight and when I should call you?",
          twistPrompt:
            "Repeat the schedule back slightly wrong—say you'll take two antibiotic pills together at bedtime so you don't wake up—so the coordinator has to gently correct it.",
        },
      ],
      createApplyTask: {
        title: "Plain-English Discharge & Teach-Back Recording",
        prompt:
          "Record a 60-second clinician-approved discharge walkthrough covering medication timing, dressing care, red-flag warning signs, and a warm teach-back confirmation question.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "health-mod-6",
      order: 6,
      title: "De-Escalating Anxious Patients & Family Caregivers",
      mission:
        "Calm worried patients and family caregivers during procedure delays or clinical stress using empathetic validation, transparent updates, and privacy boundaries.",
      competencyIds: [
        "EN.B2.SPEAK.HEALTHCARE_M6",
        "EN.B2.LISTEN.HEALTHCARE_M6",
        "EN.B2.PRAG.HEALTHCARE_M6",
      ],
      vocabulary: [
        "waiting-room update",
        "caregiver liaison",
        "procedure delay",
        "empathetic validation",
        "clinical safety priority",
        "status milestone",
      ],
      vocabularyItems: [
        {
          term: "empathetic validation",
          meaning: "Explicitly acknowledging a patient's or family member's fear or frustration before giving logistics.",
          example: "Waiting when someone you love is in surgery is exhausting—I completely understand why you're anxious.",
        },
        {
          term: "clinical safety priority",
          meaning: "Framing a schedule delay around thorough medical care rather than carelessness.",
          example: "The surgical team is taking extra care with the prior case because patient safety always comes first.",
        },
        {
          term: "status milestone",
          meaning: "A specific, promised checkpoint for the next communication update.",
          example: "Even if nothing changes, I will come back to update you personally at 11:30 AM—in twenty minutes.",
        },
        {
          term: "caregiver liaison",
          meaning: "The dedicated bilingual coordinator keeping authorized family members informed.",
          example: "I'll serve as your caregiver liaison today so you have one clear point of contact throughout recovery.",
        },
        {
          term: "recovery lounge",
          meaning: "Monitored post-anesthesia area where patients wake up before reuniting with family.",
          example: "Once your father moves to the recovery lounge and his vitals are steady, the nurse will bring you right back.",
          falseFriendNote: "Avoid translating 'molesto' as 'molested'; always use 'upset', 'frustrated', or 'uncomfortable'.",
        },
      ],
      grammarStructures: [
        "Waiting without news is genuinely stressful, and I'm sorry you've been sitting here longer than expected.",
        "I've just checked with the nursing station—Dr. Navarro is finishing an earlier case and wants to give your procedure the exact same focus.",
        "I will personally check back with you at 2:15 PM whether or not we have a new update.",
        "Would you like me to bring you water or notify your hotel driver about the updated pickup time?",
      ],
      phoneticTargets: [
        "Contrast open /ɑː/ in 'calm' with central /ʌ/ in 'come' to keep soothing phrases crisp and warm.",
        "Lower speaking pace slightly and soften pitch peaks during caregiver de-escalation.",
      ],
      dialogueTurns: [
        {
          speaker: "Caregiver",
          text: "My mother went into surgery two hours ago and nobody has told me a word. Is something wrong?",
        },
        {
          speaker: "Coordinator",
          text: "I completely understand how scary silence feels when you're waiting. Let me reassure you first: the surgical nurse confirmed five minutes ago that your mother is doing well.",
        },
        {
          speaker: "Caregiver",
          text: "Okay—thank goodness. Why is it taking longer than the ninety minutes they estimated?",
        },
        {
          speaker: "Coordinator",
          text: "Prep and anesthesia took about twenty extra minutes before the procedure began. I will return at 12:15 PM with the next update from recovery, and you have my direct desk extension.",
        },
      ],
      minimalPair: {
        wordA: "calm",
        wordB: "come",
        ipaA: "/kɑːm/",
        ipaB: "/kʌm/",
        contrastFeature: "Open back vowel /ɑː/ (silent 'l') vs. central mid vowel /ʌ/",
        tip: "Drop your jaw gently and leave the 'l' completely silent in 'calm' (/kɑːm/), versus the shorter central vowel in 'come' (/kʌm/).",
        audioSentence: "Please stay calm—the nurse will come out with an update in fifteen minutes.",
      },
      workplaceReading: {
        channel: "slack",
        sender: "OR Charge Nurse — Station 2",
        subject: "Case #19 Delay Update (Authorized Spouse in Lounge)",
        body: "Case #18 required 35 additional minutes for complex closure. Case #19 (Mr. Alvarez) is now scheduled to enter OR at 13:15 instead of 12:30. Authorized spouse (Mrs. Alvarez, verified on HIPAA release) is waiting in Lounge B and is visibly anxious. Please update her with honest timing, offer refreshments, and check back at 13:10.",
        question: "What is the best communication plan for updating Mrs. Alvarez?",
        options: [
          "Acknowledge the stressful wait, share the honest 13:15 start time (without disclosing details about Case #18), offer comfort, and promise a 13:10 follow-up.",
          "Explain the medical complications of the previous patient in Case #18 so she understands the delay.",
          "Wait until 13:15 to say anything so you do not have to deliver bad news twice.",
        ],
        correctAnswer:
          "Acknowledge the stressful wait, share the honest 13:15 start time (without disclosing details about Case #18), offer comfort, and promise a 13:10 follow-up.",
        explanation:
          "Proactive honest milestones reduce caregiver anxiety while protecting the privacy of other patients.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "David Alvarez <d.alvarez.family@example.com>",
        incomingMessage:
          "Hi, I'm Mr. Alvarez's son calling from New York. My mom texted that his surgery is delayed and she's panicking. Why wasn't anyone updating her, and can you send me his exact vitals?",
        instructions:
          "Write a calm, empathetic reply reassuring him that a bilingual liaison is updating Mrs. Alvarez in person every 20 minutes, while politely honoring HIPAA privacy (confirming whether David is listed on the signed release before sharing clinical details).",
        prompt:
          "Reply to David Alvarez validating his concern, confirming active in-person updates for his mother in Lounge B, and explaining the HIPAA authorization check before sharing clinical vitals.",
      },
      spokenPrompts: [
        "De-escalate an anxious family caregiver waiting during a 45-minute surgical delay and set a concrete next-update milestone.",
      ],
      rolePlayScenarios: [
        {
          id: "health-rp-6",
          title: "Waiting-Room Caregiver De-Escalation",
          setting:
            "A patient's authorized spouse has been waiting 45 minutes past the original surgical start time and is worried something went wrong.",
          roles: ["Bilingual Caregiver Liaison", "Anxious Spouse"],
          objectives: [
            "Validate anxiety warmly without sounding rushed or defensive",
            "Give an honest revised timeline without revealing another patient's health info",
            "Commit to a concrete time-stamped follow-up milestone",
          ],
          evaluationCriteria: [
            "Calm pacing and empathetic phrasing",
            "Strict privacy protection of prior patients",
          ],
          openingLine:
            "Excuse me—we were told 12:30 and it's already 1:05. Nobody is telling us anything and I'm starting to think we made a mistake coming abroad for this!",
          twistPrompt:
            "Ask who the previous patient was and whether the doctor is too tired to operate safely.",
        },
      ],
      createApplyTask: {
        title: "Compassionate Delay Update & Milestone Promise",
        prompt:
          "Record a 60-second spoken de-escalation update for an anxious caregiver explaining a 40-minute schedule shift with empathy, safety-first framing, privacy discipline, and a clear next-update time.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};
