import type { SpecializedIndustryTrack } from "../specialized-tracks";

// ============================================================================
// TRACK 6: GLOBAL LOGISTICS, SUPPLY CHAIN & FREE-ZONE TRADE (A2 -> B1)
// ============================================================================
export const LOGISTICS_SUPPLY_CHAIN_TRACK: SpecializedIndustryTrack = {
  id: "track-logistics-supply-chain",
  slug: "career-logistics-supply-chain",
  legacySlugs: [
    "logistics-supply-chain",
    "logistics-free-zone-english",
    "roadmap-logistics-supply-chain",
  ],
  industryCode: "LOGISTICS_TRADE",
  title: "Global Logistics, Supply Chain & Free-Zone Trade",
  titleEs: "Inglés para Logística Global, Cadena de Suministro y Zonas Francas",
  description:
    "Communicate cleanly across ocean and air freight dispatch, bills of lading, customs clearance holds, cold-chain warehouse alerts, carrier delay escalations, and free-zone OTIF reviews across Caribbean and LATAM trade corridors.",
  targetIndustry: "Logistics & Free-Zone Trade",
  minimumCefrLevel: "A2",
  targetCefrLevel: "B1",
  estimatedHours: 16,
  careerOutcome:
    "Coordinate international carriers, customs brokers, warehouse teams, and overseas buyers with clear container/document read-backs, proactive delay notices, and accurate Incoterms communication.",
  readinessCheck: [
    {
      id: "log-rc-1",
      prompt:
        "A US importer asks when their container must arrive at Caucedo Port to make Friday's vessel departure. Which term refers to that strict port deadline?",
      options: [
        "The port cut-off time (gate-in deadline).",
        "The demurrage rebate window.",
        "The backorder packing slip.",
      ],
      correctAnswer: "The port cut-off time (gate-in deadline).",
      competencyId: "EN.A2.VOC.LOGISTICS_DISPATCH",
      explanation:
        "The port cut-off (gate-in deadline) is the latest time a loaded container can enter the terminal to be loaded onto a scheduled vessel.",
    },
    {
      id: "log-rc-2",
      prompt:
        "During receiving at a free-zone warehouse, 2 of 24 pallets arrive crushed and 1 carton is missing. Which report should the warehouse coordinator file immediately?",
      options: [
        "An OS&D (Over, Short, and Damaged) discrepancy report with photos and BOL notation.",
        "A new commercial invoice lowering the product's retail price.",
        "A standard marketing receipt confirming complete delivery.",
      ],
      correctAnswer:
        "An OS&D (Over, Short, and Damaged) discrepancy report with photos and BOL notation.",
      competencyId: "EN.A2.VOC.LOGISTICS_WAREHOUSE",
      explanation:
        "Documenting Over, Short, and Damaged (OS&D) findings on the delivery receipt with photos preserves carrier claim rights.",
    },
    {
      id: "log-rc-3",
      prompt:
        "Under FOB (Free On Board) origin terms, when does cargo risk transfer from the exporter to the international buyer?",
      options: [
        "Once the goods are safely loaded on board the vessel at the named port of shipment.",
        "Only after the buyer unpacks the pallets at their domestic warehouse.",
        "Before manufacturing begins at the exporter's factory.",
      ],
      correctAnswer:
        "Once the goods are safely loaded on board the vessel at the named port of shipment.",
      competencyId: "EN.B1.READ.LOGISTICS_INCOTERMS",
      explanation:
        "Under FOB Incoterms, the seller clears export customs and delivers goods on board the vessel, at which point risk transfers to the buyer.",
    },
    {
      id: "log-rc-4",
      prompt:
        "A tropical storm closes the port for 24 hours, delaying a critical shipment. What is the strongest proactive message to send the buyer?",
      options: [
        "Notify them immediately with the container number, revised ETA, root cause, and an air-split option for urgent SKUs.",
        "Wait until the container arrives next week so you only send good news.",
        "Tell them the shipment is on schedule and blame customs later if it arrives late.",
      ],
      correctAnswer:
        "Notify them immediately with the container number, revised ETA, root cause, and an air-split option for urgent SKUs.",
      competencyId: "EN.B1.ONLINE.LOGISTICS_ESCALATION",
      explanation:
        "Proactive supply-chain communication pairs transparent revised ETAs with concrete mitigation options.",
    },
  ],
  modules: [
    {
      id: "log-mod-1",
      order: 1,
      title: "Freight Dispatch, Bookings & Port Cut-Off Windows",
      mission:
        "Confirm FCL/LCL ocean and air freight bookings, container numbers, seal IDs, and strict port gate-in cut-offs without transcription errors.",
      competencyIds: [
        "EN.A2.SPEAK.LOGISTICS_M1",
        "EN.A2.LISTEN.LOGISTICS_M1",
        "EN.A2.ONLINE.LOGISTICS_M1",
      ],
      vocabulary: [
        "booking confirmation",
        "port cut-off",
        "container seal",
        "full container load (FCL)",
        "estimated time of departure (ETD)",
        "drayage",
      ],
      vocabularyItems: [
        {
          term: "port cut-off",
          meaning: "The strict deadline by which cargo and documentation must reach the terminal to make a sailing.",
          example: "Our port cut-off at Caucedo is Thursday at 4:00 PM sharp, so the truck must leave the plant by noon.",
        },
        {
          term: "container seal",
          meaning: "A uniquely numbered tamper-evident lock placed on container doors after loading.",
          example: "Please read back the container seal number digit by digit before the driver departs the gate.",
        },
        {
          term: "drayage",
          meaning: "Short-distance trucking that moves containers between a port, rail yard, and nearby warehouse.",
          example: "Our drayage carrier confirmed a 7:30 AM pickup slot for the 40-foot container.",
        },
        {
          term: "booking confirmation",
          meaning: "Official carrier document reserving space on a specific vessel or cargo flight.",
          example: "I just emailed booking confirmation #BK-90412 with the vessel name and documentation cut-off.",
        },
        {
          term: "gross weight",
          meaning: "Total weight of the cargo including packaging, pallets, and container.",
          example: "We need the verified gross weight submitted four hours before the VGM cut-off.",
          falseFriendNote: "Avoid translating Spanish 'embarque' only as 'embarkation'; in freight operations always use 'shipment' or 'sailing'.",
        },
      ],
      grammarStructures: [
        "Could you confirm booking number BK-90412 for Friday's sailing from Caucedo to Miami?",
        "Our documentation cut-off is Wednesday at 5:00 PM, and the gate-in cut-off is Thursday at 4:00 PM.",
        "Let me read back the container and seal numbers to verify there are no typos.",
        "The truck is scheduled to arrive at Dock 4 at 10:30 AM sharp.",
      ],
      phoneticTargets: [
        "Contrast lax /ɪ/ vs. tense /iː/ in 'ship' vs. 'sheep' and 'slip' vs. 'sleep' for clear dispatch calls.",
        "Chunk container IDs and booking numbers in clean 3- or 4-character groups with clear consonant releases.",
      ],
      dialogueTurns: [
        {
          speaker: "Dispatcher",
          text: "Good morning, Atlantic Freight Desk. I'm calling to confirm booking BK-4481 for one 40-foot high-cube container leaving Caucedo on Friday.",
        },
        {
          speaker: "Carrier",
          text: "Morning! I have BK-4481 active on vessel Caribbean Star. Just a reminder that the gate-in port cut-off moved up to Thursday at 3:00 PM.",
        },
        {
          speaker: "Dispatcher",
          text: "Thank you for catching that—we'll load two hours earlier on Thursday morning. Could you confirm the VGM weight deadline as well?",
        },
        {
          speaker: "Carrier",
          text: "VGM is due Wednesday at 5:00 PM, and please send the seal number as soon as the truck clears the free-zone gate.",
        },
      ],
      minimalPair: {
        wordA: "ship",
        wordB: "sheep",
        ipaA: "/ʃɪp/",
        ipaB: "/ʃiːp/",
        contrastFeature: "Lax /ɪ/ vs. tense long /iː/ after postalveolar /ʃ/",
        tip: "Keep the vowel crisp and short in 'ship' and 'shipment', avoiding a stretched 'ee' vowel.",
        audioSentence: "Please confirm the vessel name before we ship the pallets to the terminal.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Carrier Operations — SeaBridge Lines",
        subject: "UPDATED CUT-OFF: Booking #BK-4481 / Vessel Caribbean Star",
        body: "Please note that due to terminal congestion, physical gate-in cut-off for Booking #BK-4481 (1x40' HC, Caucedo -> Port Everglades) has moved from Thursday 17:00 to Thursday 15:00. VGM weight submission remains Wednesday 17:00. Containers arriving after 15:00 will be rolled to next week's sailing.",
        question: "What happens if the drayage truck arrives at the port at 16:00 on Thursday?",
        options: [
          "The container misses the updated 15:00 gate-in cut-off and gets rolled to next week's sailing.",
          "The carrier holds the vessel until 17:00 automatically because VGM was filed on time.",
          "The shipment automatically converts to air freight at no charge.",
        ],
        correctAnswer:
          "The container misses the updated 15:00 gate-in cut-off and gets rolled to next week's sailing.",
        explanation:
          "Missing a revised gate-in cut-off causes container rollover to the next weekly vessel, creating a 7-day supply-chain delay.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Plant Loading Supervisor <loading@freezone-mfg.example>",
        incomingMessage:
          "Hey, we planned to finish loading container BK-4481 at 2:30 PM Thursday. Is that still fine for Caucedo gate-in, and when do you need the final weight?",
        instructions:
          "Write a concise, urgent dispatch email alerting the plant supervisor about the moved 3:00 PM Thursday cut-off, requesting loading completion by 11:30 AM Thursday, and reminding them VGM weight is due Wednesday at 5:00 PM.",
        prompt:
          "Reply to the Plant Loading Supervisor explaining the 15:00 port cut-off change, proposing an 11:30 AM loading finish to prevent rollover, and confirming the Wednesday 17:00 VGM deadline.",
      },
      spokenPrompts: [
        "Confirm a booking number, vessel name, VGM deadline, and revised port cut-off with a carrier dispatcher.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-1",
          title: "Urgent Port Cut-Off Dispatch Call",
          setting:
            "You are a freight coordinator calling your trucking partner because the ocean carrier moved tomorrow's gate-in cut-off two hours earlier.",
          roles: ["Freight Coordinator", "Drayage Carrier"],
          objectives: [
            "State the booking ID and revised cut-off clearly",
            "Negotiate an earlier dock pickup slot to prevent rollover",
            "Confirm seal-number read-back protocol upon gate departure",
          ],
          evaluationCriteria: [
            "Crisp delivery of times, container IDs, and deadlines",
            "Clean /ʃɪp/ pronunciation without vowel stretching",
          ],
          openingLine:
            "Dispatch desk here. I have your driver down for a 1:30 PM pickup at the free zone tomorrow—what's changed?",
          twistPrompt:
            "Say your morning driver is tied up until 10:45 AM and ask if a 12:15 PM departure still safely clears the 3:00 PM port gate.",
        },
      ],
      createApplyTask: {
        title: "Recorded Dispatch Confirmation & Cut-Off Brief",
        prompt:
          "Record a 45-second voice dispatch confirmation covering booking ID, container size, Wednesday VGM deadline, Thursday gate-in cut-off, and seal-number read-back instructions.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "log-mod-2",
      order: 2,
      title: "Bills of Lading, Commercial Invoices & Incoterms",
      mission:
        "Audit bills of lading, commercial invoices, HS tariff codes, and Incoterms (FOB, CIF, DDP) so shipments clear without costly amendment fees.",
      competencyIds: [
        "EN.A2.READ.LOGISTICS_M2",
        "EN.B1.SPEAK.LOGISTICS_M2",
        "EN.B1.ONLINE.LOGISTICS_M2",
      ],
      vocabulary: [
        "bill of lading (BOL)",
        "commercial invoice",
        "HS code",
        "consignee",
        "certificate of origin",
        "Incoterms",
      ],
      vocabularyItems: [
        {
          term: "bill of lading (BOL)",
          meaning: "The legal contract of carriage and receipt of goods issued by the freight carrier.",
          example: "Please check the draft bill of lading carefully before we approve final release.",
        },
        {
          term: "consignee",
          meaning: "The buyer or named party legally authorized to receive the shipment at destination.",
          example: "There is a typo in the consignee tax ID on the commercial invoice that we need to fix today.",
        },
        {
          term: "HS code",
          meaning: "Standardized international Harmonized System tariff number classifying traded goods.",
          example: "Our customs broker confirmed that medical tubing falls under HS code 9018.39.",
        },
        {
          term: "certificate of origin",
          meaning: "Official document verifying where goods were manufactured to qualify for trade agreements like DR-CAFTA.",
          example: "Attach the signed DR-CAFTA certificate of origin so the buyer receives duty-free treatment.",
        },
        {
          term: "amendment fee",
          meaning: "A charge applied by a carrier when shipping documents must be corrected after submission.",
          example: "Catching the weight mismatch on the draft avoids a $150 bill-of-lading amendment fee.",
          falseFriendNote: "Avoid translating 'factura comercial' as 'commercial factory'; always use 'commercial invoice'.",
        },
      ],
      grammarStructures: [
        "I reviewed the draft bill of lading and spotted two discrepancies we should fix before release.",
        "Under FOB Caucedo terms, our responsibility covers export clearance and loading onto the vessel.",
        "The carton count on the packing list must match the commercial invoice exactly.",
        "Please send the revised draft by 3:00 PM so we avoid an amendment fee.",
      ],
      phoneticTargets: [
        "Distinguish rounded /ɔːr/ in 'port' from open /ɑːr/ in 'part' when reviewing shipping manifests.",
        "Pronounce consonant clusters clearly in 'draft', 'signed', and 'matched'.",
      ],
      dialogueTurns: [
        {
          speaker: "Trade Coordinator",
          text: "Hi Lena, I just audited the draft bill of lading for PO 7820 and caught two small mismatches before final release.",
        },
        {
          speaker: "Documentation Clerk",
          text: "Good catch—what needs to be corrected before the carrier locks the manifest?",
        },
        {
          speaker: "Trade Coordinator",
          text: "First, the packing list shows 420 cartons, while the draft BOL says 402. Second, the Incoterm should read FOB Caucedo, not CIF Miami.",
        },
        {
          speaker: "Documentation Clerk",
          text: "Fixing both right now—I'll send the clean draft within twenty minutes for your sign-off.",
        },
      ],
      minimalPair: {
        wordA: "port",
        wordB: "part",
        ipaA: "/pɔːrt/",
        ipaB: "/pɑːrt/",
        contrastFeature: "Mid-back rounded /ɔːr/ vs. open /ɑːr/",
        tip: "Round your lips clearly for 'port' (/pɔːrt/), and open your jaw wider without lip rounding for 'part' (/pɑːrt/).",
        audioSentence: "Verify every part number before the container arrives at the port.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Export Documentation Audit",
        subject: "Draft BOL vs. Commercial Invoice Discrepancy — PO #7820",
        body: "Commercial Invoice #INV-992: 420 cartons medical connectors, Gross Weight 6,480 kg, Incoterm: FOB Caucedo, Consignee: MedLine Distribution LLC (Miami, FL). Draft BOL #SBL-3310: 402 cartons, Gross Weight 6,480 kg, Incoterm: CIF Miami, Consignee: MedLine Distribution LLC. DR-CAFTA Certificate of Origin: Attached.",
        question: "Which two corrections must be requested before approving Draft BOL #SBL-3310?",
        options: [
          "Update carton count from 402 to 420 and correct the Incoterm from CIF Miami to FOB Caucedo.",
          "Change the gross weight to 4,200 kg and remove the DR-CAFTA Certificate of Origin.",
          "Approve the draft as-is because only the gross weight matters at US customs.",
        ],
        correctAnswer:
          "Update carton count from 402 to 420 and correct the Incoterm from CIF Miami to FOB Caucedo.",
        explanation:
          "Carton count and Incoterm mismatches between the BOL and commercial invoice trigger customs holds and carrier amendment fees.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Documentation Desk <docs@seabridge.example>",
        incomingMessage:
          "Attached is Draft BOL #SBL-3310 for PO #7820. Please confirm approval by 4:00 PM or list all required edits in one email.",
        instructions:
          "Write a clear, bulleted documentation correction email listing both exact edits (402 -> 420 cartons, CIF Miami -> FOB Caucedo) and requesting an updated draft prior to 4:00 PM.",
        prompt:
          "Reply to the Documentation Desk listing the exact carton count and Incoterm corrections for Draft BOL #SBL-3310 and confirming the DR-CAFTA certificate is ready.",
      },
      spokenPrompts: [
        "Point out a carton-count discrepancy and an Incoterm error on a draft bill of lading clearly over the phone.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-2",
          title: "Draft Bill of Lading Audit Call",
          setting:
            "You are calling the freight forwarder's documentation team 90 minutes before the manifest lock deadline to correct two errors on a draft bill of lading.",
          roles: ["Export Trade Coordinator", "Forwarder Documentation Specialist"],
          objectives: [
            "State the draft BOL number and both exact discrepancies clearly",
            "Clarify FOB vs. CIF responsibility accurately",
            "Confirm revised draft turnaround before the carrier fee cutoff",
          ],
          evaluationCriteria: [
            "Accurate numerical read-back (402 vs. 420)",
            "Clear vowel contrast in 'port' vs. 'part'",
          ],
          openingLine:
            "Documentation desk—I'm ready to release BOL SBL-3310 to the carrier. Do we have your sign-off?",
          twistPrompt:
            "Ask whether the buyer's DR-CAFTA certificate of origin also lists the matching HS code or needs to be re-issued.",
        },
      ],
      createApplyTask: {
        title: "Export Document Audit Checklist Voice Note",
        prompt:
          "Record a 45-second spoken verification of an export packet confirming BOL number, carton count, gross weight, Incoterm, and DR-CAFTA Certificate of Origin readiness.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "log-mod-3",
      order: 3,
      title: "Customs Clearance Holds & Brokerage Coordination",
      mission:
        "Resolve customs holds, exam notices, missing packing details, and free-zone duty-exemption questions rapidly with brokers and overseas buyers.",
      competencyIds: [
        "EN.A2.SPEAK.LOGISTICS_M3",
        "EN.B1.LISTEN.LOGISTICS_M3",
        "EN.B1.PRAG.LOGISTICS_M3",
      ],
      vocabulary: [
        "customs hold",
        "customs broker",
        "X-ray inspection",
        "duty exemption",
        "packing list",
        "release order",
      ],
      vocabularyItems: [
        {
          term: "customs hold",
          meaning: "An official pause placed by customs authorities until documents or cargo are inspected.",
          example: "Our shipment was flagged for a routine customs hold while the broker uploads the revised packing list.",
        },
        {
          term: "X-ray inspection",
          meaning: "Non-intrusive container scan performed at a port to verify cargo matches the manifest.",
          example: "The port scheduled a standard X-ray inspection for tomorrow morning, adding roughly 24 hours.",
        },
        {
          term: "duty exemption",
          meaning: "Waiver of import tariffs under a trade agreement or free-zone regime.",
          example: "Our free-zone license qualifies the raw fabric shipment for full duty exemption.",
        },
        {
          term: "release order",
          meaning: "Final customs authorization allowing a drayage truck to pick up the container.",
          example: "As soon as customs issues the release order, our driver will pull the container from the terminal.",
        },
        {
          term: "tariff classification",
          meaning: "Assigning the legally correct HS code that sets applicable duties and inspection rules.",
          example: "The broker requested a technical spec sheet to confirm the tariff classification.",
          falseFriendNote: "Watch 'customs' (/ˈkʌstəmz/, border & trade authority) vs. 'costumes' (/ˈkɒstjuːmz/, outfits/disguises)!",
        },
      ],
      grammarStructures: [
        "Customs placed a routine document hold because the itemized unit values were missing from the invoice.",
        "We already sent the spec sheet and revised invoice to the customs broker this morning.",
        "Once the X-ray scan clears, we expect the official release order within 12 to 24 hours.",
        "Could you confirm whether the terminal will extend free storage time during the inspection?",
      ],
      phoneticTargets: [
        "Distinguish 'customs' (/ˈkʌstəmz/) from 'costumes' (/ˈkɒstjuːmz/) cleanly in every trade call.",
        "Release final /z/ in plural logistics nouns ('customs', 'duties', 'brokers', 'holds').",
      ],
      dialogueTurns: [
        {
          speaker: "Broker",
          text: "Hi Carlos, quick alert on container MSKU-882104—US Customs placed an exam hold because the packing list didn't separate leather and synthetic belts.",
        },
        {
          speaker: "Coordinator",
          text: "Thanks for flagging that immediately. If I send the itemized breakdown by SKU within thirty minutes, can we avoid a full physical devanning exam?",
        },
        {
          speaker: "Broker",
          text: "Yes, submitting the revised breakdown today usually clears it with a quick X-ray scan rather than unloading the whole container.",
        },
        {
          speaker: "Coordinator",
          text: "Perfect—I'm pulling the plant SKU sheet now and I'll notify the buyer with a 24-hour buffer on delivery.",
        },
      ],
      minimalPair: {
        wordA: "customs",
        wordB: "costumes",
        ipaA: "/ˈkʌstəmz/",
        ipaB: "/ˈkɒstjuːmz/",
        contrastFeature: "Central vowel /ʌ/ + reduced /ə/ vs. rounded /ɒ/ + long /uː/",
        tip: "Keep both vowels short and relaxed in 'customs' ('KUHS-tuhmz'), never 'cohs-tyoomz'!",
        audioSentence: "Our customs broker submitted the commercial invoice to clear the hold.",
      },
      workplaceReading: {
        channel: "email",
        sender: "ClearPath Customs Brokerage",
        subject: "ACTION REQUIRED: Customs Hold on Container MSKU-882104",
        body: "CBP placed a document review hold on Entry #409-8812. Missing item: country-of-origin statement for component SKU #B-44 and unit-value split on Commercial Invoice #INV-501. Please submit corrected PDF + signed manufacturer affidavit by 14:00 EST today to avoid demurrage charges starting Friday.",
        question: "What two items must the coordinator send by 14:00 EST to clear the hold before demurrage begins?",
        options: [
          "The corrected commercial invoice with unit-value split and the signed manufacturer country-of-origin affidavit for SKU #B-44.",
          "A new vessel booking and a warehouse receiving receipt.",
          "Payment for next month's ocean freight invoice.",
        ],
        correctAnswer:
          "The corrected commercial invoice with unit-value split and the signed manufacturer country-of-origin affidavit for SKU #B-44.",
        explanation:
          "Providing exact requested customs documents before the broker cutoff prevents expensive daily port demurrage fees.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Purchasing Manager <purchasing@us-retail.example>",
        incomingMessage:
          "Our tracking portal says container MSKU-882104 is on customs hold! Did something go wrong with our paperwork, and when will it hit our Jacksonville warehouse?",
        instructions:
          "Write a calm, transparent buyer update explaining the routine document request, confirming the corrected invoice and affidavit were sent to the broker today, and sharing the revised 24-hour delivery window.",
        prompt:
          "Reply to the Purchasing Manager explaining the customs document review on MSKU-882104, confirming immediate broker submission, and providing the updated ETA window.",
      },
      spokenPrompts: [
        "Explain a customs document hold and next clearance steps calmly to an anxious US buyer.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-3",
          title: "Customs Hold Resolution Call with Buyer",
          setting:
            "A US retail buyer sees 'Customs Hold' in their tracking dashboard and worries they will miss a store launch. You need to explain the document fix clearly and protect trust.",
          roles: ["Trade Compliance Coordinator", "US Retail Buyer"],
          objectives: [
            "Explain the exact cause of the hold without blaming recklessly",
            "Confirm the documents already submitted to the customs broker",
            "Share a realistic release timeline and next update checkpoint",
          ],
          evaluationCriteria: [
            "Accurate pronunciation of 'customs' (/ˈkʌstəmz/)",
            "Clear, solution-focused status update",
          ],
          openingLine:
            "I just saw a red 'Customs Hold' alert on container MSKU-882104! We have a store promotion Monday—is this stuck for a week?",
          twistPrompt:
            "Ask who covers port storage charges if customs takes an extra 48 hours to release the container.",
        },
      ],
      createApplyTask: {
        title: "Customs Broker & Buyer Alignment Brief",
        prompt:
          "Record a 45-second status update summarizing a customs hold reason, the two documents submitted to clear it, expected release window, and next follow-up time.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "log-mod-4",
      order: 4,
      title: "Warehouse Receiving, OS&D Claims & Cold-Chain Alerts",
      mission:
        "Report inventory shortages, damaged pallets (OS&D), lot mismatches, and cold-chain temperature excursions quickly and accurately.",
      competencyIds: [
        "EN.A2.SPEAK.LOGISTICS_M4",
        "EN.B1.READ.LOGISTICS_M4",
        "EN.B1.ONLINE.LOGISTICS_M4",
      ],
      vocabulary: [
        "pallet count",
        "OS&D report",
        "lot number",
        "temperature excursion",
        "quarantine hold",
        "proof of delivery (POD)",
      ],
      vocabularyItems: [
        {
          term: "OS&D report",
          meaning: "An Over, Short, and Damaged report documenting discrepancies found during warehouse unloading.",
          example: "Before signing the proof of delivery, log the two crushed cartons on the OS&D report.",
        },
        {
          term: "temperature excursion",
          meaning: "Any period where refrigerated or pharma cargo moves outside its approved temperature range.",
          example: "The data logger showed a 35-minute temperature excursion at 9.2°C, so we placed the lot on QA hold.",
        },
        {
          term: "quarantine hold",
          meaning: "Physical and system isolation of questionable inventory until quality assurance clears or rejects it.",
          example: "All 14 pallets from Lot #L-209 are in quarantine hold pending quality sign-off.",
        },
        {
          term: "proof of delivery (POD)",
          meaning: "Signed receipt confirming the date, time, quantity, and condition of delivered freight.",
          example: "Never sign a clean proof of delivery when pallets arrive visibly damaged.",
        },
        {
          term: "cycle count",
          meaning: "Regular targeted inventory audit of specific warehouse bins to verify stock accuracy.",
          example: "Our morning cycle count confirmed 12 missing units of SKU #4410 in Aisle C.",
          falseFriendNote: "Avoid translating 'almacén' as 'magazine'; always use 'warehouse' or 'distribution center'.",
        },
      ],
      grammarStructures: [
        "We unloaded 22 of the 24 invoiced pallets; two pallets arrived short and one had water damage.",
        "I noted the shortage directly on the driver's proof of delivery and attached time-stamped photos.",
        "The cold-chain logger triggered an alert at 8.8 degrees Celsius, so the batch is in quarantine hold.",
        "Could quality assurance review the temperature log before we release these cartons to fulfillment?",
      ],
      phoneticTargets: [
        "Contrast open /ɑː/ in 'stock' vs. central /ʌ/ in 'stuck' so warehouse updates stay crystal clear.",
        "Articulate initial /st-/ without an extra vowel in 'stock', 'stack', 'storage', and 'seal'.",
      ],
      dialogueTurns: [
        {
          speaker: "Receiving Lead",
          text: "Hi Priya, we just finished unloading truck #TR-308 at Dock 2, and we have a cold-chain alert plus a 3-carton shortage on Lot 44B.",
        },
        {
          speaker: "QA Manager",
          text: "Good thing you caught that at the dock. Did the driver sign the OS&D notation on the proof of delivery?",
        },
        {
          speaker: "Receiving Lead",
          text: "Yes, he signed both the shortage note and the reefer temperature readout—the logger peaked at 8.9°C for twenty minutes.",
        },
        {
          speaker: "QA Manager",
          text: "Keep all 18 pallets in quarantine hold until I review the full USB temperature graph within the hour.",
        },
      ],
      minimalPair: {
        wordA: "stock",
        wordB: "stuck",
        ipaA: "/stɑːk/",
        ipaB: "/stʌk/",
        contrastFeature: "Direct /st-/ onset + open /ɑː/ vs. central /ʌ/",
        tip: "Start cleanly on /s/ ('stock', not 'estock') and drop your jaw wider for 'stock' than for the tighter central vowel in 'stuck'.",
        audioSentence: "Our medical stock is not stuck at the dock—it moved into cold storage.",
      },
      workplaceReading: {
        channel: "ticket",
        sender: "Warehouse Management System — Dock 2 Alert",
        subject: "Receiving Discrepancy #OSD-1182 — Refrigerated Shipment",
        body: "Expected: 20 pallets (400 cartons) Fresh Avocados & Cold-Pack Samples, Lot #FZ-882. Received: 19 pallets (380 cartons); 1 pallet short, 4 cartons on Pallet #7 crushed. Reefer setpoint: 2°C–4°C; TempTales logger shows peak of 7.4°C for 40 minutes during port gate wait. Status: Driver still on-site awaiting POD signature.",
        question: "What must the receiving lead do before letting the driver leave Dock 2?",
        options: [
          "Document the 1-pallet shortage, 4 crushed cartons, and temperature excursion on the POD, take photos, have the driver co-sign, and place cargo on QA hold.",
          "Sign a clean POD quickly so the driver avoids detention fees, then email the carrier next week.",
          "Ship the 19 pallets immediately to retail customers before checking quality.",
        ],
        correctAnswer:
          "Document the 1-pallet shortage, 4 crushed cartons, and temperature excursion on the POD, take photos, have the driver co-sign, and place cargo on QA hold.",
        explanation:
          "Signing a clean POD forfeits carrier claim leverage; exceptions must be co-signed before departure and cold-chain excursions held for QA.",
      },
      asyncTask: {
        channel: "slack",
        incomingSender: "#ops-coldchain — Inventory Planner",
        incomingMessage:
          "Hey Dock 2 team, can we release Lot #FZ-882 to outbound orders right now? Our Miami client wants it on tonight's truck.",
        instructions:
          "Write a concise Slack escalation explaining why Lot #FZ-882 cannot be released yet (1 pallet short, 4 crushed cartons, 40-minute temp excursion to 7.4°C) and confirming QA review is underway.",
        prompt:
          "Post a clear #ops-coldchain update summarizing the OS&D findings on Lot #FZ-882, confirming quarantine hold status, and stating when QA will provide a release decision.",
      },
      spokenPrompts: [
        "Report a 1-pallet shortage and a cold-chain temperature excursion to a quality manager clearly in 45 seconds.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-4",
          title: "Dock Discrepancy & Cold-Chain Hold Call",
          setting:
            "You are a bilingual receiving coordinator briefing an overseas operations manager after a refrigerated shipment arrived short and slightly out of temperature spec.",
          roles: ["Warehouse Receiving Lead", "Overseas Operations Manager"],
          objectives: [
            "Report exact expected vs. received pallet/carton counts",
            "Confirm driver co-signed the OS&D notation on the POD with photos",
            "Explain the quarantine hold until QA evaluates the temperature log",
          ],
          evaluationCriteria: [
            "Clean /st-/ onset and 'stock' vs. 'stuck' contrast",
            "Exact numbers and calm risk containment",
          ],
          openingLine:
            "Hey, my warehouse dashboard shows Truck 308 checked in—are all 20 pallets cleared for tonight's fulfillment wave?",
          twistPrompt:
            "Push to ship the 15 undamaged pallets right now without waiting for QA to download the USB temperature log.",
        },
      ],
      createApplyTask: {
        title: "OS&D & Cold-Chain Escalation Voice Brief",
        prompt:
          "Record a 50-second warehouse escalation reporting exact pallet counts, damaged cartons, temperature-excursion readings, POD documentation status, and QA hold next steps.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "log-mod-5",
      order: 5,
      title: "Delay Alerts, Demurrage Negotiation & Carrier Escalation",
      mission:
        "Deliver proactive delay notifications with mitigation options (such as partial air-splits) and negotiate free-time extensions to prevent detention and demurrage penalties.",
      competencyIds: [
        "EN.B1.SPEAK.LOGISTICS_M5",
        "EN.B1.LISTEN.LOGISTICS_M5",
        "EN.B1.ONLINE.LOGISTICS_M5",
      ],
      vocabulary: [
        "demurrage",
        "detention fee",
        "free-time extension",
        "revised ETA",
        "air-freight split",
        "carrier escalation",
      ],
      vocabularyItems: [
        {
          term: "demurrage",
          meaning: "Daily fee charged when a loaded container stays inside the port terminal beyond its allowed free days.",
          example: "Because the delay was caused by a carrier terminal outage, we are requesting a three-day demurrage waiver.",
        },
        {
          term: "detention fee",
          meaning: "Charge applied when a shipping line's container is kept outside the port past its return deadline.",
          example: "Return the empty chassis by Friday at 5:00 PM to avoid a $175 daily detention fee.",
        },
        {
          term: "free-time extension",
          meaning: "Extra penalty-free days granted by a carrier or terminal before storage fees start.",
          example: "Could you approve a 48-hour free-time extension while customs completes the random scan?",
        },
        {
          term: "air-freight split",
          meaning: "Sending a small urgent portion of an order by air while the rest continues by ocean.",
          example: "To keep your assembly line running, we can run a 150-kilo air-freight split tonight.",
        },
        {
          term: "revised ETA",
          meaning: "Updated Estimated Time of Arrival after weather, port, or routing changes.",
          example: "Our revised ETA into Savannah is now Tuesday, May 21 at 06:00.",
          falseFriendNote: "Avoid translating 'eventualmente' as 'eventually' when saying 'possibly/if needed'; use 'if needed' or 'potentially'.",
        },
      ],
      grammarStructures: [
        "I'm reaching out proactively because tropical weather delayed vessel berthing by 36 hours.",
        "To protect your production schedule, we can air-split the top three urgent SKUs tonight.",
        "Since the terminal appointment system was offline yesterday, we'd like to request a two-day free-time extension.",
        "I will send the confirmed airway bill by 6:00 PM if you approve the split shipment.",
      ],
      phoneticTargets: [
        "Distinguish diphthong /eɪ/ in 'freight' (/freɪt/) from /aɪ/ in 'fright' (/fraɪt/) cleanly.",
        "Maintain confident, non-apologetic firmness when requesting demurrage waivers.",
      ],
      dialogueTurns: [
        {
          speaker: "Supply Coordinator",
          text: "Hi Jordan, I'm calling proactively on Container CMAU-51902. Port congestion in Kingston pushed vessel arrival back by 48 hours to Thursday morning.",
        },
        {
          speaker: "Buyer",
          text: "Thursday morning cuts it way too close—our Ohio assembly line runs out of Bracket SKU-12 on Wednesday afternoon.",
        },
        {
          speaker: "Supply Coordinator",
          text: "I anticipated that, so I already quoted an air-freight split for 200 units of SKU-12 leaving Santo Domingo tonight, arriving in Columbus tomorrow by 2:00 PM.",
        },
        {
          speaker: "Buyer",
          text: "That's a huge save. Send me the air-split quote right now and let's lock it in before the 5:00 PM cargo cutoff.",
        },
      ],
      minimalPair: {
        wordA: "freight",
        wordB: "fright",
        ipaA: "/freɪt/",
        ipaB: "/fraɪt/",
        contrastFeature: "Diphthong /eɪ/ ('ay') vs. /aɪ/ ('eye') with silent 'gh'",
        tip: "Glide from 'eh' to 'ee' for 'freight' (/freɪt/)—rhyming with 'late' and 'rate'—and keep the 'gh' silent.",
        audioSentence: "Switching urgent parts to air freight saved our customer from a major supply fright.",
      },
      workplaceReading: {
        channel: "email",
        sender: "Carrier Account Rep — GlobalOcean",
        subject: "Demurrage Notice — Container CMAU-51902 (Last Free Day Today)",
        body: "Last Free Day (LFD) for Container CMAU-51902 expires today at 17:00 ($220/day thereafter). Note: Terminal gate appointment portal was unavailable for 18 hours yesterday due to scheduled maintenance, preventing drayage carriers from booking pickup slots.",
        question: "What is the strongest factual basis for requesting a demurrage waiver / free-time extension?",
        options: [
          "The terminal appointment portal was offline for 18 hours yesterday, making pickup impossible through no fault of the shipper.",
          "Tell the carrier you forgot to assign a trucking company last week.",
          "Ignore the notice because demurrage charges are automatically waived on Fridays.",
        ],
        correctAnswer:
          "The terminal appointment portal was offline for 18 hours yesterday, making pickup impossible through no fault of the shipper.",
        explanation:
          "Documenting carrier or terminal-caused barriers (like portal outages) is the standard commercial basis for winning free-time extensions.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "Carrier Dispute Desk <disputes@globalocean.example>",
        incomingMessage:
          "Please send your written justification if you are requesting a Last Free Day extension on Container CMAU-51902 before 5:00 PM.",
        instructions:
          "Write a concise, firm carrier dispute email citing Container CMAU-51902, documenting the 18-hour terminal portal outage, requesting a 48-hour free-time extension (no demurrage), and confirming tomorrow morning's drayage slot.",
        prompt:
          "Reply to the Carrier Dispute Desk requesting a 48-hour free-time extension on Container CMAU-51902 based on the documented terminal portal outage.",
      },
      spokenPrompts: [
        "Notify a US manufacturing buyer of a 48-hour ocean delay while pitching a ready-to-book air-freight split.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-5",
          title: "Proactive Delay Call & Air-Split Mitigation",
          setting:
            "You are calling a key client whose ocean container is delayed 48 hours due to transshipment congestion. You have an air-split quote ready to prevent a factory line stoppage.",
          roles: ["Supply Chain Coordinator", "Manufacturing Buyer"],
          objectives: [
            "Deliver the revised ETA transparently upfront",
            "Propose a concrete air-freight split option with cost and arrival time",
            "Confirm next update milestone and lock in approval before cargo cutoff",
          ],
          evaluationCriteria: [
            "Calm ownership and proactive mitigation",
            "Accurate pronunciation of 'freight' (/freɪt/)",
          ],
          openingLine:
            "Hey, don't tell me our container missed the feeder vessel again—my plant manager is asking me every hour where those brackets are!",
          twistPrompt:
            "Ask if your company will split the extra $480 air-freight cost 50/50 and whether the ocean carrier will waive demurrage.",
        },
      ],
      createApplyTask: {
        title: "Delay Escalation & Demurrage Waiver Pitch",
        prompt:
          "Record a 60-second voice update to a buyer explaining a 48-hour ocean delay, pitching a partial air-freight split for critical SKUs, and confirming you requested a free-time extension from the carrier.",
        stage: "CREATE_APPLY",
      },
    },
    {
      id: "log-mod-6",
      order: 6,
      title: "Free-Zone Operations & Quarterly Carrier KPI Reviews",
      mission:
        "Present On-Time In-Full (OTIF) metrics, lead-time improvements, and root-cause corrective actions concisely in bilingual quarterly business reviews.",
      competencyIds: [
        "EN.B1.SPEAK.LOGISTICS_M6",
        "EN.B1.LISTEN.LOGISTICS_M6",
        "EN.B1.PRAG.LOGISTICS_M6",
      ],
      vocabulary: [
        "on-time in-full (OTIF)",
        "lead time",
        "root-cause analysis",
        "corrective action plan",
        "service-level agreement (SLA)",
        "continuous improvement",
      ],
      vocabularyItems: [
        {
          term: "on-time in-full (OTIF)",
          meaning: "Core supply-chain KPI measuring the percentage of orders delivered complete and by the promised date.",
          example: "Our free-zone plant improved OTIF from 92.4% in Q1 to 97.1% in Q2.",
        },
        {
          term: "lead time",
          meaning: "Total calendar days from purchase order placement until goods reach the customer.",
          example: "Pre-clearing DR-CAFTA certificates trimmed our average door-to-door lead time by two days.",
        },
        {
          term: "root-cause analysis",
          meaning: "Structured investigation into the underlying systemic reason behind recurring delays or defects.",
          example: "Our root-cause analysis traced 60% of customs holds to late HS-code updates on new SKUs.",
        },
        {
          term: "corrective action plan",
          meaning: "Concrete process changes with owners and deadlines designed to prevent repeat failures.",
          example: "Under our corrective action plan, every new SKU undergoes automated invoice validation 48 hours before packing.",
        },
        {
          term: "throughput",
          meaning: "The volume of units or containers processed cleanly through a facility over a set period.",
          example: "Staggered dock appointments increased weekly outbound throughput by 14%.",
          falseFriendNote: "Avoid translating 'éxito' as 'exit'; in KPI presentations use 'success' or 'strong result'.",
        },
      ],
      grammarStructures: [
        "This quarter, our OTIF rose from 92.4% to 97.1%, exceeding our 95% SLA target.",
        "For the 2.9% of late shipments, root-cause analysis showed two primary drivers: port weather and late SKU specs.",
        "To eliminate documentation holds, we implemented a 48-hour pre-audit checklist owned by export compliance.",
        "Looking ahead to Q3, our goal is to cut average transit lead time from nine days to seven.",
      ],
      phoneticTargets: [
        "Contrast front /æ/ in 'track' (/træk/) with central /ʌ/ in 'truck' (/trʌk/) cleanly during KPI reviews.",
        "Use crisp pausing and rising-to-falling cadence when comparing baseline vs. improved percentages.",
      ],
      dialogueTurns: [
        {
          speaker: "Ops Lead",
          text: "Thanks for joining our Q2 logistics review. The headline is strong: our free-zone OTIF climbed from 92.4% to 97.1%, beating our 95% target.",
        },
        {
          speaker: "VP Supply Chain",
          text: "Impressive jump—what drove the improvement, and what accounted for the remaining 2.9% misses?",
        },
        {
          speaker: "Ops Lead",
          text: "Pre-auditing bills of lading 24 hours early eliminated documentation holds. The remaining misses were two weather-related port closures plus one late carrier truck.",
        },
        {
          speaker: "VP Supply Chain",
          text: "Great discipline. For Q3, can we add a backup drayage carrier so a single late truck doesn't put a Friday sailing at risk?",
        },
      ],
      minimalPair: {
        wordA: "track",
        wordB: "truck",
        ipaA: "/træk/",
        ipaB: "/trʌk/",
        contrastFeature: "Low front vowel /æ/ vs. central vowel /ʌ/",
        tip: "Spread your mouth wider and lower your jaw for 'track' (/træk/), versus a relaxed central mouth position for 'truck' (/trʌk/).",
        audioSentence: "We track every outbound truck from the free-zone gate to the port terminal.",
      },
      workplaceReading: {
        channel: "crm_note",
        sender: "Free-Zone Logistics BI Dashboard",
        subject: "Q2 Carrier & Export Scorecard — North America Corridor",
        body: "Total Shipments: 140 containers. Q1 OTIF: 92.4% -> Q2 OTIF: 97.1% (SLA target: 95.0%). Late shipments (4 total): 2 tropical weather delays, 1 late drayage truck, 1 missing HS code on new SKU. Average Door-to-Door Lead Time: improved from 9.2 days to 7.8 days. Q3 Action: Onboard secondary backup drayage carrier & enforce 48-hour new-SKU HS pre-check.",
        question: "Which two corrective actions directly target controllable delays for Q3?",
        options: [
          "Onboarding a backup drayage carrier and enforcing a 48-hour new-SKU HS-code pre-check.",
          "Lowering the SLA target from 95% to 90% and cancelling weekly KPI reviews.",
          "Eliminating ocean freight entirely in favor of 100% air shipments.",
        ],
        correctAnswer:
          "Onboarding a backup drayage carrier and enforcing a 48-hour new-SKU HS-code pre-check.",
        explanation:
          "Strong QBR reviews separate uncontrollable weather events from controllable operational bottlenecks and assign clear owners.",
      },
      asyncTask: {
        channel: "email",
        incomingSender: "VP of Supply Chain <vp.supplychain@northam-client.example>",
        incomingMessage:
          "Before tomorrow's Q2 call, could you send a 4-line executive summary of our OTIF results, lead-time progress, and top Q3 risk-reduction actions?",
        instructions:
          "Write a tight, data-backed executive summary email citing Q2 OTIF (97.1% vs. 95% target), lead-time drop (9.2 to 7.8 days), the 4 late-shipment causes, and both Q3 corrective actions.",
        prompt:
          "Reply to the VP of Supply Chain with a concise Q2 KPI recap and the two concrete Q3 corrective actions.",
      },
      spokenPrompts: [
        "Deliver a 60-second Q2 logistics KPI briefing highlighting OTIF gains, root causes, and Q3 corrective actions.",
      ],
      rolePlayScenarios: [
        {
          id: "log-rp-6",
          title: "Quarterly Supply-Chain KPI Review",
          setting:
            "You are presenting Q2 free-zone logistics performance to your US client's VP of Supply Chain and defending your Q3 improvement roadmap.",
          roles: ["Free-Zone Logistics Lead", "VP of Supply Chain"],
          objectives: [
            "Present Q2 OTIF (97.1%) and lead-time improvement (9.2 -> 7.8 days) concisely",
            "Separate controllable root causes from weather delays transparently",
            "Commit to backup drayage and 48-hour SKU HS-code validation for Q3",
          ],
          evaluationCriteria: [
            "Data-first executive clarity",
            "Clean vowel distinction in 'track' vs. 'truck'",
          ],
          openingLine:
            "Good morning! Walk me through our Q2 free-zone scorecard in under two minutes—where did we beat target, and where are we still exposed?",
          twistPrompt:
            "Challenge whether peak hurricane season in Q3 will push lead times back above 9 days unless you build a 2-day buffer into booking cut-offs.",
        },
      ],
      createApplyTask: {
        title: "Executive Q2 Logistics QBR Briefing",
        prompt:
          "Record a 60-second executive logistics briefing reporting Q2 OTIF and lead-time gains, explaining root-cause findings honestly, and committing to two Q3 preventive actions.",
        stage: "CREATE_APPLY",
      },
    },
  ],
};
