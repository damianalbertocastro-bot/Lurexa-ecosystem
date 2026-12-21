export type LegalPolicySlug = "terms" | "privacy" | "refund-policy";
export type LegalLocale = "en" | "es";

export interface LegalSubprocessorRow {
  provider: string;
  services: string;
  purpose: string;
  region: string;
}

export interface LegalPolicySection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  table?: {
    headers: readonly [string, string, string, string];
    rows: readonly LegalSubprocessorRow[];
  };
}

export interface LegalPolicyDocument {
  slug: LegalPolicySlug;
  locale: LegalLocale;
  title: string;
  shortTitle: string;
  subtitle: string;
  effectiveDateLabel: string;
  effectiveDate: string;
  operatorLabel: string;
  operatorValue: string;
  contactLabel: string;
  contactEmail: string;
  summaryPoints: readonly string[];
  sections: readonly LegalPolicySection[];
}

export const LEGAL_OPERATOR = {
  legalName: "Damian Alberto Castro Castro",
  brandName: "Lurexa Learning Technologies",
  displayOperatorEn: "Damian Alberto Castro Castro, operating as Lurexa Learning Technologies",
  displayOperatorEs: "Damian Alberto Castro Castro, operando como Lurexa Learning Technologies",
  supportEmail: "support@lurexa.org",
  privacyEmail: "privacy@lurexa.org",
  defaultAddress: "Santo Domingo, Distrito Nacional, Dominican Republic",
  defaultAddressEs: "Santo Domingo, Distrito Nacional, República Dominicana",
  effectiveDateEn: "December 15, 2026",
  effectiveDateEs: "15 de diciembre de 2026",
  paddleRefundPolicyUrl: "https://www.paddle.com/legal/refund-policy",
  coveredDomains: [
    "lurexa.org",
    "learn.lurexa.org",
    "coach.lurexa.org",
    "teach.lurexa.org",
    "studio.lurexa.org",
    "insight.lurexa.org",
    "admin.lurexa.org",
    "docs.lurexa.org",
  ] as const,
} as const;

export function getLegalAddress(locale: LegalLocale = "en"): string {
  const configured = process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim();
  if (configured && configured.length > 0 && !/^\[.+\]$/.test(configured)) {
    return configured;
  }
  return locale === "es" ? LEGAL_OPERATOR.defaultAddressEs : LEGAL_OPERATOR.defaultAddress;
}

export const LEGAL_POLICIES: Record<LegalPolicySlug, Record<LegalLocale, LegalPolicyDocument>> = {
  terms: {
    en: {
      slug: "terms",
      locale: "en",
      title: "Terms of Service",
      shortTitle: "Terms of Service",
      subtitle:
        "Binding legal agreement governing access to all Lurexa Learning Technologies websites, web applications, AI learning tools, live educator coaching, and educator professional development services.",
      effectiveDateLabel: "Effective Date",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEn,
      operatorLabel: "Legal Operator",
      operatorValue: LEGAL_OPERATOR.displayOperatorEn,
      contactLabel: "Support Contact",
      contactEmail: LEGAL_OPERATOR.supportEmail,
      summaryPoints: [
        "Operated by Damian Alberto Castro Castro (Lurexa Learning Technologies) from Santo Domingo, Distrito Nacional, Dominican Republic.",
        "One shared .lurexa.org SSO identity provides scoped access strictly to the plans or institutional seats you hold.",
        "International card, Apple Pay, Google Pay, and PayPal orders are processed by Paddle.com as Merchant of Record; Dominican Republic bank transfers are processed directly by Lurexa.",
        "Live coaching sessions require 24 hours notice to reschedule or restore; standalone Prepaid Live Coaching Packs and Async Teacher Review Packs expire 60 days from purchase.",
      ],
      sections: [
        {
          id: "operator-scope",
          heading: "1. Legal Operator and Covered Services",
          paragraphs: [
            "These Terms of Service (\"Terms\") form a binding legal agreement between you and Damian Alberto Castro Castro, operating as Lurexa Learning Technologies (\"Lurexa\", \"we\", \"us\", or \"our\"), located in Santo Domingo, Distrito Nacional, Dominican Republic. You may contact us regarding these Terms at support@lurexa.org.",
            "These Terms govern your access to and use of all Lurexa web properties and applications across our eight ecosystem domains: lurexa.org, learn.lurexa.org, coach.lurexa.org, teach.lurexa.org, studio.lurexa.org, insight.lurexa.org, admin.lurexa.org, and docs.lurexa.org (collectively, the \"Services\"). By creating an account, starting a trial, completing a purchase, or using any Service, you agree to be bound by these Terms.",
          ],
        },
        {
          id: "eligibility-minors",
          heading: "2. Eligibility and Minors Protection",
          paragraphs: [
            "You must be at least 18 years old to create an independent paid Lurexa account or enter into a commercial billing transaction on your own behalf.",
            "Learners aged 13 through 17 may use Lurexa Services ONLY with verifiable consent from a parent or legal guardian, or under an authorized school or institutional enrollment managed by an accredited educator or school administrator.",
            "Self-registration by children under 13 years of age is strictly prohibited across all Lurexa Services in compliance with the U.S. Children's Online Privacy Protection Act (COPPA) and Dominican Republic Law No. 172-13 on the Protection of Personal Data. If we learn that an account was self-registered by a child under 13, we will promptly suspend and delete the account and associated personal data.",
          ],
        },
        {
          id: "identity-scoped-access",
          heading: "3. One Identity, Scoped Access, and Plan Boundaries",
          paragraphs: [
            "Lurexa provides a single shared authentication identity across .lurexa.org subdomains (powered by Lurexa Core). Sharing one Lurexa identity never implies universal access to all Lurexa products. Entitlements are strictly scoped by Lurexa Core to the active subscription, trial, prepaid coaching pack, or institutional seat attached to your account:",
          ],
          bullets: [
            "Lurexa Basic (Free): Core A1 foundation preview modules, adaptive CEFR placement diagnostic, and capped introductory guided curriculum feedback and commercial Google Cloud TTS voice allowances at no charge.",
            "Lurexa Learn Plus (Single Product — Learn Only): All 144 human-authored CEFR A1–C2 English lessons, mastery tracking, and guided curriculum feedback/voice allowances exclusively within learn.lurexa.org. Does not unlock Lurexa Coach Plus or Lurexa Teach Pro.",
            "Lurexa Coach Plus (Single Product — Coach Only): Guided pronunciation and workplace speaking simulations within coach.lurexa.org featuring commercial Google Cloud TTS voice architecture, contrastive Dominican Spanish and multi-L1 phonology, 48 pre-scripted speaking scenarios, and BPO/Hospitality workplace simulations. Does not unlock Lurexa Learn Plus or Lurexa Teach Pro.",
            "Lurexa Ultra: Combined access to Lurexa Learn (144 lessons) and Lurexa Coach (48 speaking scenarios), all 6 workplace Career Tracks, real-time cross-product Lurexa Mind synchronization, unlimited offline module downloads, and capped PCM16 live speaking audio minutes.",
            "Lurexa Guided (Pod, 1:1 Tactical, and 1:1 Intensive): Combines full Lurexa Ultra software curriculum access with scheduled instructor-led workshops, rubric reviews, or 1:1 educator coaching sessions.",
            "Lurexa Teach (Starter and Pro on teach.lurexa.org): Educator professional development workspace strictly separate from learner plans. Learner subscriptions do not grant Teach Pro access, and Teach accounts do not grant learner commercial plans unless separately held or granted under an authorized institutional benefit.",
            "School Student Upgrade: Discounted learner access available exclusively to students with verified active enrollment in a participating partner school. Entitlements remain valid only during active institutional enrollment.",
            "Lurexa Business (Institutional): Custom organization contracts for schools, universities, BPOs, and enterprises with pooled usage quotas, cohort governance, Insight analytics, and Studio authoring governed by a signed institutional agreement.",
            "7-Day No-Card Plus Trials: Eligible accounts may activate one server-capped 7-day trial of Learn Plus or Coach Plus with no payment card required. Trials automatically expire after 7 days with zero automatic charges and revert smoothly to Lurexa Basic.",
          ],
        },
        {
          id: "dual-rail-billing",
          heading: "4. Dual-Rail Billing, Taxes, and Merchant of Record",
          paragraphs: [
            "Lurexa supports two distinct, transparent payment rails depending on your purchase method and region:",
          ],
          bullets: [
            "Rail 1 — Paddle Merchant of Record (International Cards, Apple Pay, Google Pay, and PayPal): Our online order process for international card, Apple Pay, Google Pay, and PayPal orders is conducted by our online reseller Paddle.com (Paddle.com Market Limited / Paddle.com Inc.). Paddle.com is the Merchant of Record for all Rail 1 orders, handling payment processing, invoicing, sales tax/VAT calculation and remittance, customer billing inquiries, and refunds under Paddle's Buyer Terms.",
            "Rail 2 — Direct Dominican Republic Bank Transfers and Local School Payments: Local Dominican Republic bank transfers (Banreservas, Banco Popular, and Banco BHD) confirmed via WhatsApp transfer receipt verification, as well as enrolled local school student upgrades, are sold and fulfilled directly by Damian Alberto Castro Castro / Lurexa Learning Technologies. Rail 2 activations grant fixed-term 30-day, 90-day, or 365-day access periods that do not auto-renew and automatically revert to Lurexa Basic upon expiration.",
          ],
        },
        {
          id: "guided-sessions-packs",
          heading: "5. Human-Guided Sessions, Prepaid Coaching Packs, and Pedagogical Precedence",
          paragraphs: [
            "Live human coaching sessions under Lurexa Guided plans and standalone Prepaid Live Coaching Packs are scheduled against published educator availability inside Lurexa and delivered online via Google Meet or Zoom links.",
            "Lurexa does not sell transferable stored value or monetary instruments. Prepaid Live Coaching Packs and Async Teacher Review Packs represent fixed-quantity educational service entitlements redeemable solely for scheduled Lurexa educator sessions or asynchronous rubric evaluations.",
          ],
          bullets: [
            "24-Hour Cancellation and Rescheduling Policy: Canceling or rescheduling a booked live session at least 24 hours before the scheduled start time automatically restores your session entitlement for future booking. Cancellations made less than 24 hours before start time, or learner No-Shows arriving more than 10 minutes late, forfeit the booked session with no refund.",
            "Educator Cancellations: If a Lurexa educator must cancel a scheduled session, your session entitlement is restored immediately at no penalty.",
            "Expiration Windows: Monthly live session entitlements included in recurring Lurexa Guided subscriptions expire at the end of each billing cycle and do not roll over. Standalone Prepaid Live Coaching Packs and Async Teacher Review Packs expire 60 days from the date of purchase.",
            "Automated Curriculum Progression with Human Teacher Override: Lurexa Mind recommends adaptive CEFR progression and practice plans by default; however, when an authorized human teacher or coach records an instructional adjustment or rubric override, the human educator's pedagogical decision takes precedence.",
          ],
        },
        {
          id: "ai-teach-disclaimers",
          heading: "6. Educational Technology Disclaimers and Lurexa Teach Credential Boundaries",
          paragraphs: [
            "Lurexa Mind and our automated speech, pronunciation, and guided curriculum feedback tools are educational aids designed to support intelligibility, fluency, and structured practice. Lurexa makes no guarantee of specific standardized exam scores (such as TOEFL, IELTS, or Cambridge), hiring outcomes, promotions, or employment placement.",
            "All Lurexa Teach courses, rubrics, classroom simulator scenarios, and verifiable LTX-... credentials are originally authored and 100% owned by Lurexa Learning Technologies. LTX-... credentials certify completion of Lurexa's private professional development competencies only. They are NOT government-issued teaching licenses, university academic degrees, or official MINERD or MESCYT accreditations.",
            "Purchasing Lurexa Teach Pro grants access to professional development courses, simulator allowances, and evaluation workflows, but does not guarantee issuance of any credential. Full T2–T5 educator credentials require verified B2+ English proficiency and passing capstone evaluation review.",
          ],
        },
        {
          id: "ip-aup-liability-law",
          heading: "7. Intellectual Property, Acceptable Use, Liability, and Governing Law",
          paragraphs: [
            "Intellectual Property: All curriculum objects, phonemic drills, software code, visual marks, Lurexa Teach courses, and documentation are owned by or licensed to Damian Alberto Castro Castro / Lurexa Learning Technologies. You retain ownership of your original writing and spoken responses, granting Lurexa a limited license strictly to process, evaluate, and display them within your authorized learning workspace and institutional classes.",
            "Acceptable Use: You agree not to share paid credentials across multiple individuals, bypass server-side AI/voice quotas, scrape or redistribute Lurexa curriculum content, upload unlawful or abusive recordings, or reverse-engineer our Services. Violations may result in immediate account suspension or termination.",
            "Limitation of Liability: To the maximum extent permitted by applicable law, the Services are provided \"as is\" and \"as available.\" Lurexa's aggregate liability arising out of or relating to these Terms or the Services is strictly capped at the total fees actually paid by you to Lurexa during the three (3) months immediately preceding the event giving rise to the claim.",
            "Governing Law and Dispute Resolution: These Terms are governed by the laws of the Dominican Republic, and any dispute not resolved amicably shall be submitted to the competent courts of the Distrito Nacional, Dominican Republic, except where superseded by Paddle's Buyer Terms for Rail 1 transactions or mandatory consumer protection statutes in your jurisdiction.",
          ],
        },
      ],
    },
    es: {
      slug: "terms",
      locale: "es",
      title: "Términos de Servicio",
      shortTitle: "Términos de Servicio",
      subtitle:
        "Acuerdo legal vinculante que rige el acceso a los sitios web, aplicaciones, herramientas de IA educativa, coaching en vivo y programas de desarrollo docente de Lurexa Learning Technologies.",
      effectiveDateLabel: "Fecha de vigencia",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEs,
      operatorLabel: "Operador Legal",
      operatorValue: LEGAL_OPERATOR.displayOperatorEs,
      contactLabel: "Soporte",
      contactEmail: LEGAL_OPERATOR.supportEmail,
      summaryPoints: [
        "Operado por Damian Alberto Castro Castro (Lurexa Learning Technologies) desde Santo Domingo, Distrito Nacional, República Dominicana.",
        "Una identidad única .lurexa.org con SSO otorga acceso delimitado exclusivamente a los planes o licencias institucionales activos en tu cuenta.",
        "Los pedidos con tarjeta internacional, Apple Pay, Google Pay y PayPal son procesados por Paddle.com como Merchant of Record; las transferencias bancarias locales en RD son procesadas directamente por Lurexa.",
        "Las sesiones en vivo requieren aviso mínimo de 24 horas para reprogramar o restaurar la sesión; los Paquetes de Coaching en Vivo y Paquetes de Revisión Docente vencen a los 60 días de la compra.",
      ],
      sections: [
        {
          id: "operator-scope",
          heading: "1. Operador Legal y Alcance de los Servicios",
          paragraphs: [
            "Estos Términos de Servicio (\"Términos\") constituyen un acuerdo legal vinculante entre usted y Damian Alberto Castro Castro, operando como Lurexa Learning Technologies (\"Lurexa\", \"nosotros\" o \"nuestro\"), con domicilio en Santo Domingo, Distrito Nacional, República Dominicana. Para consultas relacionadas con estos Términos, puede escribirnos a support@lurexa.org.",
            "Estos Términos regulan el acceso y uso de todos los sitios web y aplicaciones de los ocho subdominios del ecosistema Lurexa: lurexa.org, learn.lurexa.org, coach.lurexa.org, teach.lurexa.org, studio.lurexa.org, insight.lurexa.org, admin.lurexa.org y docs.lurexa.org (en conjunto, los \"Servicios\"). Al crear una cuenta, iniciar una prueba gratuita, realizar una compra o utilizar cualquier Servicio, usted acepta quedar vinculado por estos Términos.",
          ],
        },
        {
          id: "eligibility-minors",
          heading: "2. Elegibilidad y Protección de Menores",
          paragraphs: [
            "Usted debe tener al menos 18 años para crear una cuenta paga independiente o realizar transacciones comerciales por cuenta propia en Lurexa.",
            "Los estudiantes de entre 13 y 17 años solo pueden utilizar los Servicios de Lurexa con el consentimiento verificable de su padre, madre o tutor legal, o mediante una inscripción escolar o institucional debidamente autorizada por un centro educativo o docente responsable.",
            "Queda estrictamente prohibido el autorregistro de menores de 13 años en todos los Servicios de Lurexa, en cumplimiento de la ley estadounidense COPPA y la Ley núm. 172-13 sobre Protección de Datos Personales de la República Dominicana. Si detectamos una cuenta autorregistrada por un menor de 13 años, procederemos de inmediato a suspenderla y eliminar sus datos personales.",
          ],
        },
        {
          id: "identity-scoped-access",
          heading: "3. Identidad Única, Acceso Delimitado y Límites por Plan",
          paragraphs: [
            "Lurexa ofrece una única identidad de inicio de sesión compartida entre los subdominios .lurexa.org (gestionada por Lurexa Core). Contar con una sola identidad nunca implica acceso universal a todos los productos. Lurexa Core delimita estrictamente el acceso según la suscripción, prueba, paquete prepagado o licencia institucional activa:",
          ],
          bullets: [
            "Lurexa Basic (Gratuito): Módulos introductorios de fundamentos A1, diagnóstico adaptativo MCER y cuotas iniciales limitadas de retroalimentación curricular guiada y voz comercial Google Cloud TTS sin costo.",
            "Lurexa Learn Plus (Producto único — solo Learn): Las 144 lecciones interactivas de inglés MCER A1–C2, seguimiento de dominio y cuotas de retroalimentación/voz exclusivamente en learn.lurexa.org. No incluye Lurexa Coach Plus ni Lurexa Teach Pro.",
            "Lurexa Coach Plus (Producto único — solo Coach): Simulaciones guiadas de pronunciación y habla laboral en coach.lurexa.org con arquitectura de voz Google Cloud TTS comercial, fonología contrastiva para español dominicano y multi-L1, 48 escenarios preestructurados y simulaciones de BPO y hotelería. No incluye Lurexa Learn Plus ni Lurexa Teach Pro.",
            "Lurexa Ultra: Acceso combinado a Lurexa Learn (144 lecciones) y Lurexa Coach (48 escenarios), las 6 Rutas de Carrera laborales, sincronización en tiempo real de Lurexa Mind entre productos, descargas ilimitadas sin conexión y minutos limitados de audio guiado en vivo PCM16.",
            "Lurexa Guided (Pod, 1:1 Tactical y 1:1 Intensive): Combina acceso completo al currículo de software Lurexa Ultra con talleres programados con instructores, revisiones por rúbrica o sesiones 1:1 con educadores humanos.",
            "Lurexa Teach (Starter y Pro en teach.lurexa.org): Plataforma de desarrollo profesional docente estrictamente separada de los planes para estudiantes. Los planes estudiantiles no otorgan acceso a Teach Pro ni viceversa, salvo concesión institucional autorizada.",
            "Mejora Escolar para Estudiantes (School Student Upgrade): Tarifa preferencial válida únicamente mientras el estudiante mantenga matrícula activa y verificada en un centro educativo aliado.",
            "Lurexa Business (Institucional): Contratos organizacionales para centros educativos, universidades, BPOs y empresas con cuotas compartidas, analítica en Insight y autoría en Studio, regidos por un acuerdo institucional firmado.",
            "Pruebas Plus de 7 días sin tarjeta: Las cuentas elegibles pueden activar una prueba única de 7 días de Learn Plus o Coach Plus con límites controlados en servidor y sin registrar tarjeta. Al vencerse los 7 días, expira automáticamente sin cargos y la cuenta regresa a Lurexa Basic.",
          ],
        },
        {
          id: "dual-rail-billing",
          heading: "4. Facturación de Doble Canal, Impuestos y Merchant of Record",
          paragraphs: [
            "Lurexa opera dos canales de facturación claros y diferenciados según el método de pago y la región:",
          ],
          bullets: [
            "Canal 1 — Paddle como Merchant of Record (Tarjetas internacionales, Apple Pay, Google Pay y PayPal): El proceso de compra en línea para tarjetas internacionales, Apple Pay, Google Pay y PayPal es gestionado por nuestro revendedor autorizado Paddle.com (Paddle.com Market Limited / Paddle.com Inc.). Paddle.com actúa como Merchant of Record para todos los pedidos del Canal 1, asumiendo la facturación, el cálculo y pago de impuestos/IVA, el soporte de cobros y los reembolsos conforme a los Términos del Comprador de Paddle.",
            "Canal 2 — Transferencias Bancarias Locales en República Dominicana y Pagos Escolares: Las transferencias bancarias locales en RD (Banreservas, Banco Popular y Banco BHD) confirmadas mediante comprobante por WhatsApp, así como las mejoras escolares locales, son vendidas y activadas directamente por Damian Alberto Castro Castro / Lurexa Learning Technologies por plazos fijos de 30, 90 o 365 días sin cobros automáticos, revirtiendo automáticamente a Lurexa Basic al finalizar el plazo.",
          ],
        },
        {
          id: "guided-sessions-packs",
          heading: "5. Sesiones Guiadas por Humanos, Paquetes Prepagados y Precedencia Docente",
          paragraphs: [
            "Las sesiones en vivo de los planes Lurexa Guided y los Paquetes de Coaching en Vivo se reservan según la disponibilidad docente publicada en Lurexa y se imparten en línea mediante enlaces de Google Meet o Zoom.",
            "Lurexa no comercializa instrumentos financieros ni saldos transferibles. Los Paquetes de Coaching en Vivo y los Paquetes de Revisión Docente representan derechos de servicio educativo por cantidad fija, canjeables únicamente por sesiones programadas o revisiones asincrónicas de rúbrica dentro de Lurexa.",
          ],
          bullets: [
            "Política de Cancelación con 24 Horas de Aviso: Cancelar o reprogramar una sesión en vivo con al menos 24 horas de antelación restaura automáticamente su derecho de sesión para una nueva reserva. Las cancelaciones con menos de 24 horas de aviso o la inasistencia (No-Show superior a 10 minutos) conllevan la pérdida de la sesión sin reembolso.",
            "Cancelación por parte del Educador: Si un educador de Lurexa cancela una sesión programada, su derecho de sesión se restaura de inmediato sin penalidad.",
            "Vigencia de Sesiones y Paquetes: Las sesiones mensuales incluidas en suscripciones Lurexa Guided vencen al finalizar cada ciclo de facturación y no son acumulables. Los Paquetes de Coaching en Vivo y los Paquetes de Revisión Docente adquiridos por separado vencen a los 60 días calendario desde la fecha de compra.",
            "Progresión Curricular Automatizada con Precedencia del Docente Humano: Lurexa Mind sugiere rutas adaptativas MCER de forma predeterminada; no obstante, cuando un docente o coach autorizado registra un ajuste pedagógico o evaluación humana, prevalece siempre el criterio del educador.",
          ],
        },
        {
          id: "ai-teach-disclaimers",
          heading: "6. Aviso sobre Tecnología Educativa y Alcance de Credenciales Lurexa Teach",
          paragraphs: [
            "Lurexa Mind y nuestras herramientas automatizadas de habla, pronunciación y retroalimentación curricular guiada son apoyos educativos orientados a mejorar la inteligibilidad, fluidez y práctica estructurada. Lurexa no garantiza puntajes específicos en exámenes estandarizados ni resultados de contratación o empleo.",
            "Todos los cursos de Lurexa Teach, sus rúbricas, simuladores de aula y credenciales verificables LTX-... son de autoría original y propiedad 100% de Lurexa Learning Technologies. Las credenciales LTX-... certifican exclusivamente el cumplimiento de competencias privadas de desarrollo profesional de Lurexa y NO constituyen licencias docentes estatales, títulos universitarios ni acreditaciones oficiales del MINERD o del MESCYT.",
            "La compra de Lurexa Teach Pro otorga acceso a los cursos, cuotas de simulador y evaluaciones, pero no garantiza la emisión automática de credenciales. Las credenciales completas T2–T5 requieren dominio verificado de inglés nivel B2+ y aprobación de la evaluación capstone correspondiente.",
          ],
        },
        {
          id: "ip-aup-liability-law",
          heading: "7. Propiedad Intelectual, Uso Aceptable, Limitación de Responsabilidad y Ley Aplicable",
          paragraphs: [
            "Propiedad Intelectual: Todos los objetos curriculares, ejercicios fonéticos, software, marcas, cursos de Lurexa Teach y documentación pertenecen o están licenciados a Damian Alberto Castro Castro / Lurexa Learning Technologies. Usted conserva la titularidad de sus textos y grabaciones originales, otorgando a Lurexa una licencia limitada estrictamente necesaria para procesarlos, evaluarlos y mostrarlos dentro de su espacio de aprendizaje o clase autorizada.",
            "Uso Aceptable: Queda prohibido compartir cuentas pagas entre múltiples personas, evadir cuotas de IA o voz, extraer o redistribuir contenidos curriculares, subir grabaciones ilícitas o abusivas o realizar ingeniería inversa sobre los Servicios. El incumplimiento podrá dar lugar a suspensión o cancelación inmediata.",
            "Limitación de Responsabilidad: En la máxima medida permitida por la ley aplicable, los Servicios se ofrecen \"tal cual\" y \"según disponibilidad\". La responsabilidad total acumulada de Lurexa derivada de estos Términos o del uso de los Servicios queda limitada al monto total de tarifas efectivamente pagadas por usted a Lurexa durante los tres (3) meses inmediatamente anteriores al hecho que origine la reclamación.",
            "Ley Aplicable y Jurisdicción: Estos Términos se rigen por las leyes de la República Dominicana, sometiéndose cualquier controversia a los tribunales competentes del Distrito Nacional, República Dominicana, salvo en lo que prevalezcan los Términos del Comprador de Paddle para transacciones del Canal 1 o las normas imperativas de protección al consumidor de su jurisdicción.",
          ],
        },
      ],
    },
  },

  privacy: {
    en: {
      slug: "privacy",
      locale: "en",
      title: "Privacy Policy",
      shortTitle: "Privacy Policy",
      subtitle:
        "How Damian Alberto Castro Castro (Lurexa Learning Technologies) collects, processes, safeguards, and honors your rights over personal, educational, and voice data across the Lurexa ecosystem.",
      effectiveDateLabel: "Effective Date",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEn,
      operatorLabel: "Data Controller",
      operatorValue: LEGAL_OPERATOR.displayOperatorEn,
      contactLabel: "Privacy Contact",
      contactEmail: LEGAL_OPERATOR.privacyEmail,
      summaryPoints: [
        "Aligned with Dominican Republic Law No. 172-13, U.S. COPPA (strict under-13 registration block), and international privacy principles.",
        "We never sell personal data or student voice recordings and never perform third-party ad profiling.",
        "Teacher scheduling reads only explicit AVAILABLE blocks on the dedicated Lurexa Availability calendar plus Free/Busy timestamps from the primary calendar—never private event titles.",
        "Exercise ARCO rights (Access, Rectification, Cancellation/Deletion, Opposition) anytime via privacy@lurexa.org with a 15-business-day response SLA.",
      ],
      sections: [
        {
          id: "data-controller",
          heading: "1. Data Controller and Legal Alignment",
          paragraphs: [
            "The Data Controller responsible for personal data processed across the Lurexa ecosystem is Damian Alberto Castro Castro, operating as Lurexa Learning Technologies, domiciled in Santo Domingo, Distrito Nacional, Dominican Republic. All privacy inquiries and data-subject rights requests may be sent to privacy@lurexa.org.",
            "This Privacy Policy is designed to comply with Dominican Republic Law No. 172-13 on the Protection of Personal Data, the U.S. Children's Online Privacy Protection Act (COPPA, enforcing a strict prohibition against self-registration by children under 13), and internationally recognized data minimization and transparency principles.",
          ],
        },
        {
          id: "data-collected",
          heading: "2. Categories of Data We Collect",
          paragraphs: [
            "We collect only the information necessary to deliver personalized learning, spoken feedback, educator workflows, billing verification, and reliable platform performance:",
          ],
          bullets: [
            "Identity and Linguistic (L1) Profile: Name, email address, optional phone number, preferred interface language, and first-language linguistic profile (such as es-DO, es-PR, es-MX, or es-CO) used to tailor contrastive English instruction.",
            "Learning Records (Lurexa Core & Mind): Diagnostic placement results, CEFR progression, quiz responses, first-attempt vs. retry evidence, mastery milestones, assignments, and derived Mind recommendations stored under Lurexa Core governance.",
            "Spoken Voice Recordings and Acoustic Feedback: Audio recordings you submit during speaking, shadowing, and pronunciation exercises, together with speech transcripts, intelligibility scores, and phoneme-level feedback.",
            "Temporary Offline Device Staging: When practicing offline or on unstable connections, lesson progress and pending audio submissions are temporarily staged locally in your browser via IndexedDB (Dexie.js) and Workbox caches, and are automatically purged from local staging after confirmed cloud synchronization.",
            "Billing Metadata: Subscription status, plan identifiers, Paddle transaction references, and local Dominican Republic bank transfer reference codes. Lurexa stores zero raw payment card numbers or CVV codes—all card processing is handled exclusively by Paddle.com.",
            "Teacher Calendar Data: For live coaches who connect Google Calendar, Lurexa reads explicit AVAILABLE blocks from their dedicated \"Lurexa Availability\" calendar and Free/Busy timestamps only from their primary calendar to prevent double-booking. Lurexa never reads or stores private event titles, attendees, or descriptions from an educator's primary day-job calendar.",
            "Performance Telemetry: Aggregated Core Web Vitals and reliability metrics used solely to diagnose latency, audio stability, and application errors.",
          ],
        },
        {
          id: "ai-visibility-boundaries",
          heading: "3. AI Processing and Cross-Product Visibility Boundaries",
          paragraphs: [
            "Lurexa Mind processes authorized learner context through commercial Google Cloud and Gemini API endpoints configured under commercial data-protection terms.",
          ],
          bullets: [
            "No Sale of Data or Voice: Lurexa never sells, rents, or brokers personal data or spoken voice recordings to third parties, and does not use learner profiles for third-party advertising or cross-site ad profiling.",
            "Strict Learn / Teach Separation: Lurexa Teach professional development accounts never automatically receive student voice recordings, student PII, or classroom grades from Lurexa Learn.",
            "Teacher-Only AI Thinking Bubbles: Internal diagnostic reasoning summaries (AI Thinking Bubbles) generated to assist authorized teachers are restricted strictly to verified educator views and are never exposed to unauthorized users or unrelated cohorts.",
            "Data Minimization: Only authorized, minimal learner context is transmitted to AI inference endpoints per request, keeping raw evidence distinct from derived Mind interpretations.",
          ],
        },
        {
          id: "subprocessors",
          heading: "4. Authorized Subprocessors",
          paragraphs: [
            "To operate the Lurexa ecosystem reliably across global and Dominican Republic users, we engage the following vetted infrastructure and service subprocessors:",
          ],
          table: {
            headers: ["Subprocessor", "Services Used", "Purpose", "Processing Scope"],
            rows: [
              {
                provider: "Cloudflare, Inc.",
                services: "Workers, DNS, Rate Limiter, R2 Storage (media.lurexa.org)",
                purpose: "Edge web hosting, DDoS/rate protection, and encrypted audio/media object storage.",
                region: "Global Edge / US",
              },
              {
                provider: "Google Cloud / Firebase",
                services: "Firebase Auth, Cloud Firestore, Gemini API, Google Cloud TTS, Calendar API",
                purpose: "Unified identity, authoritative Lurexa Core records, automated speech/intelligibility feedback, commercial Google Cloud TTS synthesis, and educator availability sync.",
                region: "United States / Global Cloud",
              },
              {
                provider: "Paddle.com",
                services: "Paddle Billing (Merchant of Record)",
                purpose: "International card, Apple Pay, Google Pay, and PayPal checkout, tax/VAT compliance, invoicing, and refunds.",
                region: "UK / EU / US",
              },
              {
                provider: "Meta Platforms / WhatsApp",
                services: "WhatsApp Messaging (Opt-In)",
                purpose: "User-initiated DR bank transfer receipt verification, opt-in renewal alerts, daily shadowing prompts, and opt-in parent progress summaries.",
                region: "US / Global",
              },
            ],
          },
        },
        {
          id: "cookies-minors-retention-arco",
          heading: "5. Cookies, Minors, Data Retention, and Your ARCO Rights",
          paragraphs: [
            "Cookies: Lurexa uses strictly necessary first-party HttpOnly authentication and session cookies scoped to .lurexa.org for single sign-on, security, and interface language preference. We do not deploy third-party behavioral advertising cookies.",
            "Minors (Under 13 and Ages 13–17): Children under 13 are prohibited from self-registering. For learners aged 13–17 using Lurexa with parent/guardian or school consent, parents or legal guardians may review, request correction of, or request deletion of their minor's personal data and voice recordings at any time by contacting privacy@lurexa.org.",
            "Retention and Deletion: You may request full account deletion at any time. Upon verified request, Lurexa deletes your account profile, learning records, and associated R2 voice audio files (media.lurexa.org) within 30 calendar days, except for minimal billing or fiscal records required by Dominican Republic tax authorities (DGII) or Paddle.com statutory retention obligations.",
            "ARCO Rights (Law No. 172-13): You have the right to Access your personal data, Rectify inaccurate records, Cancel/Delete your data, and Oppose or opt out of optional communications (such as WhatsApp reminders). Submit requests to privacy@lurexa.org; we verify identity and respond within 15 business days.",
          ],
        },
      ],
    },
    es: {
      slug: "privacy",
      locale: "es",
      title: "Política de Privacidad",
      shortTitle: "Política de Privacidad",
      subtitle:
        "Cómo Damian Alberto Castro Castro (Lurexa Learning Technologies) recopila, procesa, protege y garantiza sus derechos sobre datos personales, educativos y de voz en todo el ecosistema Lurexa.",
      effectiveDateLabel: "Fecha de vigencia",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEs,
      operatorLabel: "Responsable del Tratamiento",
      operatorValue: LEGAL_OPERATOR.displayOperatorEs,
      contactLabel: "Contacto de Privacidad",
      contactEmail: LEGAL_OPERATOR.privacyEmail,
      summaryPoints: [
        "Alineada con la Ley núm. 172-13 de República Dominicana, la ley estadounidense COPPA (bloqueo estricto a menores de 13 años) y principios internacionales de privacidad.",
        "Nunca vendemos datos personales ni grabaciones de voz, ni realizamos perfilado publicitario de terceros.",
        "La agenda docente lee únicamente bloques explícitos AVAILABLE en el calendario Lurexa Availability y horarios Libre/Ocupado (Free/Busy) del calendario principal, jamás títulos privados.",
        "Ejerza sus derechos ARCO (Acceso, Rectificación, Cancelación y Oposición) en privacy@lurexa.org con respuesta garantizada en hasta 15 días hábiles.",
      ],
      sections: [
        {
          id: "data-controller",
          heading: "1. Responsable del Tratamiento y Marco Legal",
          paragraphs: [
            "El Responsable del Tratamiento de los datos personales procesados en el ecosistema Lurexa es Damian Alberto Castro Castro, operando como Lurexa Learning Technologies, con domicilio en Santo Domingo, Distrito Nacional, República Dominicana. Toda consulta sobre privacidad o ejercicio de derechos puede dirigirse a privacy@lurexa.org.",
            "Esta Política de Privacidad está alineada con la Ley núm. 172-13 sobre Protección de Datos Personales de la República Dominicana, la Ley de Protección de la Privacidad Infantil en Línea de EE. UU. (COPPA, con prohibición estricta de autorregistro para menores de 13 años) y principios internacionales de minimización y transparencia de datos.",
          ],
        },
        {
          id: "data-collected",
          heading: "2. Categorías de Datos que Recopilamos",
          paragraphs: [
            "Recopilamos únicamente los datos necesarios para ofrecer aprendizaje personalizado, retroalimentación oral, gestión docente, verificación de pagos y estabilidad técnica:",
          ],
          bullets: [
            "Identidad y Perfil Lingüístico (L1): Nombre, correo electrónico, teléfono opcional, idioma de interfaz y perfil de lengua materna (como es-DO, es-PR, es-MX o es-CO) utilizado para adaptar la enseñanza contrastiva del inglés.",
            "Registros de Aprendizaje (Lurexa Core y Mind): Resultados diagnósticos, progresión MCER, respuestas de cuestionarios, evidencia de primer intento frente a reintentos, hitos de dominio, asignaciones y recomendaciones de Lurexa Mind resguardadas por Lurexa Core.",
            "Grabaciones de Voz y Retroalimentación Acústica: Audios enviados en ejercicios de habla, shadowing y pronunciación, junto con transcripciones, puntuaciones de inteligibilidad y sugerencias fonémicas.",
            "Almacenamiento Local Temporal sin Conexión: Al practicar sin conexión o con internet inestable, el progreso y los audios pendientes se almacenan temporalmente en el navegador mediante IndexedDB (Dexie.js) y caché de Workbox, y se purgan automáticamente tras confirmarse la sincronización en la nube.",
            "Metadatos de Facturación: Estado de suscripción, plan activo, referencias de transacciones de Paddle y códigos de referencia de transferencias bancarias en RD. Lurexa no almacena números de tarjeta ni códigos CVV; todo pago con tarjeta es procesado exclusivamente por Paddle.com.",
            "Datos de Calendario Docente: Para educadores que conectan Google Calendar, Lurexa lee únicamente bloques marcados explícitamente como AVAILABLE en su calendario dedicado \"Lurexa Availability\" y marcas de tiempo Libre/Ocupado (Free/Busy) de su calendario principal para evitar choques de horario. Lurexa nunca lee ni almacena títulos, asistentes ni descripciones de eventos privados del calendario principal del docente.",
            "Telemetría de Rendimiento: Métricas agregadas de Web Vitals para monitorear velocidad, estabilidad de audio y errores de la aplicación.",
          ],
        },
        {
          id: "ai-visibility-boundaries",
          heading: "3. Procesamiento con IA y Límites de Visibilidad entre Productos",
          paragraphs: [
            "Lurexa Mind procesa contexto educativo autorizado mediante servicios comerciales de Google Cloud y Gemini API bajo términos comerciales de protección de datos.",
          ],
          bullets: [
            "Prohibición de Venta de Datos y Voz: Lurexa nunca vende, alquila ni comercializa datos personales ni grabaciones de voz, y no realiza perfilado publicitario para terceros.",
            "Separación Estricta entre Learn y Teach: Las cuentas de desarrollo profesional en Lurexa Teach nunca reciben automáticamente grabaciones de estudiantes, datos personales estudiantiles ni calificaciones de aula de Lurexa Learn.",
            "Burbujas de Razonamiento IA Exclusivas para Docentes: Los resúmenes analíticos de IA (AI Thinking Bubbles) diseñados para orientar la intervención pedagógica son estrictamente visibles solo para docentes autorizados.",
            "Minimización de Datos: Solo se envía el contexto educativo mínimo autorizado en cada solicitud de IA, manteniendo separada la evidencia original de las interpretaciones generadas por Lurexa Mind.",
          ],
        },
        {
          id: "subprocessors",
          heading: "4. Subprocesadores Autorizados",
          paragraphs: [
            "Para operar el ecosistema Lurexa de manera segura en República Dominicana y el extranjero, utilizamos los siguientes subprocesadores de infraestructura y pagos:",
          ],
          table: {
            headers: ["Subprocesador", "Servicios Utilizados", "Finalidad", "Ámbito"],
            rows: [
              {
                provider: "Cloudflare, Inc.",
                services: "Workers, DNS, Rate Limiter, Almacenamiento R2 (media.lurexa.org)",
                purpose: "Alojamiento web en el borde, protección contra abuso y almacenamiento cifrado de audios y medios.",
                region: "Borde Global / EE. UU.",
              },
              {
                provider: "Google Cloud / Firebase",
                services: "Firebase Auth, Cloud Firestore, Gemini API, Google Cloud TTS, Calendar API",
                purpose: "Identidad unificada, registros oficiales de Lurexa Core, retroalimentación automatizada de habla e inteligibilidad, síntesis comercial Google Cloud TTS y disponibilidad docente.",
                region: "Estados Unidos / Nube Global",
              },
              {
                provider: "Paddle.com",
                services: "Paddle Billing (Merchant of Record)",
                purpose: "Cobros internacionales con tarjeta, Apple Pay, Google Pay y PayPal, cumplimiento fiscal/IVA, facturación y reembolsos.",
                region: "Reino Unido / UE / EE. UU.",
              },
              {
                provider: "Meta Platforms / WhatsApp",
                services: "Mensajería WhatsApp (Opcional / Opt-In)",
                purpose: "Verificación de comprobantes bancarios en RD iniciada por el usuario, alertas de renovación, prácticas diarias y resúmenes optativos para padres.",
                region: "EE. UU. / Global",
              },
            ],
          },
        },
        {
          id: "cookies-minors-retention-arco",
          heading: "5. Cookies, Menores, Retención y Derechos ARCO",
          paragraphs: [
            "Cookies: Lurexa utiliza cookies propias estrictamente necesarias tipo HttpOnly en .lurexa.org para inicio de sesión único (SSO), seguridad y preferencia de idioma. No utilizamos cookies publicitarias de seguimiento de terceros.",
            "Menores de Edad (Menores de 13 y de 13 a 17 años): Los menores de 13 años no pueden autorregistrarse. Para estudiantes de 13 a 17 años autorizados por padres, tutores o centros educativos, los padres o tutores legales pueden revisar, rectificar o solicitar la eliminación de los datos personales y audios de su menor escribiendo a privacy@lurexa.org.",
            "Retención y Eliminación: Puede solicitar la eliminación completa de su cuenta en cualquier momento. Tras verificar la solicitud, Lurexa eliminará su perfil, registros educativos y archivos de audio en R2 (media.lurexa.org) en un plazo máximo de 30 días calendario, salvo los comprobantes fiscales mínimos exigidos por la DGII en República Dominicana o las obligaciones legales de retención de Paddle.com.",
            "Derechos ARCO (Ley núm. 172-13): Usted puede ejercer sus derechos de Acceso, Rectificación, Cancelación/Eliminación y Oposición (incluida la baja de avisos opcionales por WhatsApp) escribiendo a privacy@lurexa.org. Atendemos toda solicitud verificada en un plazo máximo de 15 días hábiles.",
          ],
        },
      ],
    },
  },

  "refund-policy": {
    en: {
      slug: "refund-policy",
      locale: "en",
      title: "Refund & Cancellation Policy",
      shortTitle: "Refund Policy",
      subtitle:
        "Clear, fair refund and cancellation terms across Paddle Merchant of Record orders, Dominican Republic bank transfers, live coaching sessions, and institutional agreements.",
      effectiveDateLabel: "Effective Date",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEn,
      operatorLabel: "Legal Operator",
      operatorValue: LEGAL_OPERATOR.displayOperatorEn,
      contactLabel: "Billing & Refund Support",
      contactEmail: LEGAL_OPERATOR.supportEmail,
      summaryPoints: [
        "International card, Apple Pay, Google Pay, and PayPal orders are governed by Paddle.com's Buyer Terms and Global Refund Policy, honoring 14-day refund requests and mandatory statutory withdrawal rights.",
        "Dominican Republic bank transfers include a 7-day technical defect and first-time buyer guarantee under Law No. 358-05 (Pro Consumidor) when under 20% AI/voice usage and 0 live sessions have been consumed.",
        "Live coaching sessions may be rescheduled or canceled free of charge at least 24 hours before start time; cancellations under 24 hours or no-shows forfeit the session.",
        "7-day no-card trials never charge you; cancel recurring Paddle subscriptions anytime in your billing portal before the next billing date.",
      ],
      sections: [
        {
          id: "paddle-mor-refunds",
          heading: "1. Rail 1 — Paddle Merchant of Record Orders (Cards, Apple Pay, Google Pay & PayPal)",
          paragraphs: [
            "All international card, Apple Pay, Google Pay, and PayPal purchases are processed by our online reseller and Merchant of Record, Paddle.com (Paddle.com Market Limited / Paddle.com Inc.), and are explicitly governed by Paddle's Buyer Terms and Global Refund Policy (https://www.paddle.com/legal/refund-policy).",
            "In full alignment with Paddle's Global Refund Policy, we honor all mandatory statutory consumer withdrawal rights (including 14-day statutory withdrawal windows in the EU/UK and 7-day statutory rights in jurisdictions such as Canada, Brazil, and South Korea) as well as eligible 14-day refund requests from the transaction date.",
          ],
          bullets: [
            "How to Request a Paddle Refund: You may request a refund directly through the link in your Paddle emailed receipt, via paddle.net, or by emailing support@lurexa.org with your Paddle transaction ID so we can coordinate promptly with Paddle.",
            "Refund Method & Timing: Approved refunds are issued strictly back to your original payment method through Paddle.com and typically settle within 3 to 5 business days depending on your card issuer or bank.",
            "Entitlement Synchronization: Upon approval of a refund through Paddle, the associated Lurexa Core subscription, trial extension, or unused Prepaid Live Coaching Pack / Async Teacher Review Pack entitlements are automatically revoked.",
          ],
        },
        {
          id: "dr-bank-refunds",
          heading: "2. Rail 2 — Dominican Republic Bank Transfers & Local School Upgrades",
          paragraphs: [
            "Local Dominican Republic bank transfers (Banreservas, Banco Popular, Banco BHD) confirmed via WhatsApp and local enrolled school student upgrades are fulfilled directly by Damian Alberto Castro Castro / Lurexa Learning Technologies in compliance with Dominican Republic Consumer Protection Law No. 358-05 (Pro Consumidor).",
          ],
          bullets: [
            "7-Day Technical Defect & First-Time Buyer Guarantee: First-time buyers via DR bank transfer may request a full refund within 7 calendar days of activation if experiencing an unresolved technical defect or if the service does not meet expectations, provided less than 20% of the plan's monthly AI/voice allowance has been used and zero (0) live human coaching sessions or educator reviews have been consumed.",
            "Payout Method & Timeline: Approved Rail 2 refunds are returned via Dominican Republic bank transfer to the originating account holder within 7 business days.",
            "Non-Refundable Rail 2 Scenarios: Substantially used 30-day activations (20% or more AI/voice usage or at least one live session/review consumed), subsequent manual renewals after a prior billing term, and accounts terminated for material breach of our Terms of Service are not eligible for Rail 2 refunds.",
          ],
        },
        {
          id: "live-sessions-reviews",
          heading: "3. Live Human Coaching Sessions & Asynchronous Teacher Reviews",
          paragraphs: [
            "Because live human educator time and personalized rubric reviews are reserved specifically for you, the following rules apply to Lurexa Guided sessions, Prepaid Live Coaching Packs, and Async Teacher Review Packs:",
          ],
          bullets: [
            "Completed Services: Completed live coaching sessions and completed asynchronous educator reviews are non-refundable.",
            "24-Hour Free Rescheduling & Cancellation: Canceling or rescheduling a booked live session at least 24 hours prior to start time restores your session entitlement automatically at no cost.",
            "Late Cancellations & No-Shows (<24h): Cancellations within 24 hours of start time or No-Shows arriving more than 10 minutes late forfeit the booked session with no refund.",
            "Educator Cancellations: If a Lurexa educator cancels a session, your session entitlement is restored immediately. If an educator-canceled session cannot be rescheduled within 7 calendar days, you are eligible for your choice of a restored session entitlement or a pro-rata refund for that session.",
          ],
        },
        {
          id: "trials-cancellations-institutional",
          heading: "4. Free Trials, Subscription Cancellations, Institutional Contracts & Contact",
          paragraphs: [
            "7-Day No-Card Plus Trials: Our 7-day Learn Plus and Coach Plus trials require no payment card and incur zero charges. They automatically expire after 7 days without converting into a paid subscription.",
            "Canceling Recurring Paddle Subscriptions: You may cancel any recurring Paddle subscription at any time before the next renewal date via the Paddle billing portal inside your Lurexa Billing settings or via your Paddle receipt email. Cancellation stops future renewals while preserving full access through the end of your already-paid billing period; partial-month or partial-cycle prorated refunds are not issued for mid-cycle cancellations unless required by law or Paddle's Global Refund Policy.",
            "Non-Renewing DR Bank Plans: Local DR bank transfer plans (30, 90, or 365 days) never auto-charge and require no cancellation step; access simply reverts to Lurexa Basic when the paid term ends.",
            "Institutional & Lurexa Business Contracts: Refunds, service credits, and cancellation notice periods for schools, universities, BPOs, and enterprise Lurexa Business agreements are governed exclusively by the signed institutional contract.",
            "Contact & Response SLA: For billing assistance, cancellation help, or refund requests, email support@lurexa.org. Our support team responds within 2 business days.",
          ],
        },
      ],
    },
    es: {
      slug: "refund-policy",
      locale: "es",
      title: "Política de Reembolsos y Cancelaciones",
      shortTitle: "Política de Reembolsos",
      subtitle:
        "Reglas claras y justas de reembolso y cancelación para compras mediante Paddle (Merchant of Record), transferencias bancarias en República Dominicana, sesiones en vivo y contratos institucionales.",
      effectiveDateLabel: "Fecha de vigencia",
      effectiveDate: LEGAL_OPERATOR.effectiveDateEs,
      operatorLabel: "Operador Legal",
      operatorValue: LEGAL_OPERATOR.displayOperatorEs,
      contactLabel: "Soporte de Facturación",
      contactEmail: LEGAL_OPERATOR.supportEmail,
      summaryPoints: [
        "Los pedidos internacionales con tarjeta, Apple Pay, Google Pay y PayPal se rigen por los Términos del Comprador y la Política Global de Reembolsos de Paddle.com, respetando solicitudes de 14 días y derechos legales obligatorios de desistimiento.",
        "Las transferencias bancarias en RD incluyen garantía de 7 días por fallas técnicas o primera compra conforme a la Ley núm. 358-05 (Pro Consumidor) con menos del 20% de uso de IA/voz y 0 sesiones en vivo consumidas.",
        "Las sesiones en vivo pueden cancelarse o reprogramarse gratis con al menos 24 horas de aviso; avisos menores a 24 horas o inasistencias conllevan la pérdida de la sesión.",
        "Las pruebas de 7 días sin tarjeta nunca generan cobros; puede cancelar suscripciones recurrentes de Paddle en cualquier momento antes del próximo ciclo.",
      ],
      sections: [
        {
          id: "paddle-mor-refunds",
          heading: "1. Canal 1 — Pedidos por Paddle como Merchant of Record (Tarjetas, Apple Pay, Google Pay y PayPal)",
          paragraphs: [
            "Todas las compras internacionales realizadas con tarjeta, Apple Pay, Google Pay o PayPal son procesadas por nuestro revendedor autorizado y Merchant of Record, Paddle.com (Paddle.com Market Limited / Paddle.com Inc.), y se rigen expresamente por los Términos del Comprador y la Política Global de Reembolsos de Paddle (https://www.paddle.com/legal/refund-policy).",
            "En estricto cumplimiento de la Política Global de Reembolsos de Paddle, respetamos todos los derechos legales obligatorios de desistimiento (como el plazo de 14 días en la UE/Reino Unido y 7 días en jurisdicciones como Canadá, Brasil y Corea del Sur), así como solicitudes elegibles de reembolso dentro de los 14 días posteriores a la compra.",
          ],
          bullets: [
            "Cómo Solicitar un Reembolso de Paddle: Puede gestionar su reembolso directamente desde el enlace en su correo de recibo de Paddle, en paddle.net, o escribiendo a support@lurexa.org con su identificador de transacción de Paddle para coordinarlo de inmediato.",
            "Método y Plazo del Reembolso: Los reembolsos aprobados se devuelven exclusivamente al método de pago original mediante Paddle.com y suelen reflejarse en 3 a 5 días hábiles según su entidad bancaria.",
            "Revocación de Accesos: Una vez aprobado un reembolso por Paddle, Lurexa Core revoca automáticamente la suscripción o los derechos no utilizados de Paquetes de Coaching en Vivo o Paquetes de Revisión Docente vinculados al pedido.",
          ],
        },
        {
          id: "dr-bank-refunds",
          heading: "2. Canal 2 — Transferencias Bancarias en República Dominicana y Mejoras Escolares",
          paragraphs: [
            "Las transferencias bancarias locales en República Dominicana (Banreservas, Banco Popular, Banco BHD) confirmadas por WhatsApp y las mejoras estudiantiles escolares son gestionadas directamente por Damian Alberto Castro Castro / Lurexa Learning Technologies, en cumplimiento de la Ley núm. 358-05 de Protección de los Derechos del Consumidor (Pro Consumidor).",
          ],
          bullets: [
            "Garantía de 7 Días por Defecto Técnico y Primera Compra: Los compradores por primera vez mediante transferencia bancaria en RD pueden solicitar un reembolso íntegro dentro de los 7 días calendario posteriores a la activación ante fallas técnicas no resueltas o insatisfacción inicial, siempre que hayan consumido menos del 20% de las cuotas mensuales de IA/voz y cero (0) sesiones en vivo o revisiones docentes.",
            "Forma y Plazo de Devolución: Los reembolsos aprobados del Canal 2 se transfieren a la cuenta bancaria dominicana del titular pagador en un plazo máximo de 7 días hábiles.",
            "Casos No Reembolsables en Canal 2: Activaciones de 30 días sustancialmente utilizadas (20% o más de uso de IA/voz o al menos una sesión/revisión consumida), renovaciones manuales posteriores a un primer período y cuentas canceladas por incumplimiento grave de los Términos de Servicio no son reembolsables.",
          ],
        },
        {
          id: "live-sessions-reviews",
          heading: "3. Sesiones de Coaching en Vivo y Revisiones Docentes Asincrónicas",
          paragraphs: [
            "Debido a que el tiempo docente en vivo y las evaluaciones personalizadas se reservan de forma exclusiva para usted, rigen las siguientes condiciones para sesiones Lurexa Guided, Paquetes de Coaching en Vivo y Paquetes de Revisión Docente:",
          ],
          bullets: [
            "Servicios Completados: Las sesiones en vivo impartidas y las revisiones docentes asincrónicas entregadas no son reembolsables.",
            "Reprogramación Gratuita con 24 Horas de Aviso: Cancelar o reprogramar una sesión reservada al menos 24 horas antes de su inicio restaura su sesión automáticamente sin costo.",
            "Cancelaciones Tardías e Inasistencias (<24h): Cancelar con menos de 24 horas de aviso o llegar con más de 10 minutos de retraso (No-Show) conlleva la pérdida de la sesión sin reembolso.",
            "Cancelación por el Educador: Si el educador cancela una sesión, su derecho de sesión se restaura de inmediato. Si una sesión cancelada por el educador no logra reprogramarse en 7 días calendario, usted puede elegir entre conservar la sesión restaurada o recibir un reembolso prorrateado correspondiente a dicha sesión.",
          ],
        },
        {
          id: "trials-cancellations-institutional",
          heading: "4. Pruebas Gratuitas, Cancelación de Suscripciones, Contratos Institucionales y Contacto",
          paragraphs: [
            "Pruebas Plus de 7 Días sin Tarjeta: Nuestras pruebas de 7 días de Learn Plus y Coach Plus no solicitan tarjeta ni generan cobros. Al finalizar los 7 días expiran automáticamente sin renovarse.",
            "Cancelación de Suscripciones Recurrentes en Paddle: Puede cancelar cualquier suscripción recurrente de Paddle en cualquier momento antes de la próxima fecha de cobro desde el portal de facturación en su cuenta Lurexa o desde su correo de recibo de Paddle. La cancelación detiene cobros futuros manteniendo el acceso hasta finalizar el período ya pagado; no se emiten reembolsos parciales por días no utilizados del ciclo en curso, salvo exigencia legal o disposición de la Política Global de Reembolsos de Paddle.",
            "Planes por Transferencia Bancaria en RD: Los planes pagados por transferencia local (30, 90 o 365 días) nunca se renuevan ni cobran automáticamente; al vencer el plazo, la cuenta regresa a Lurexa Basic.",
            "Contratos Institucionales y Lurexa Business: Los términos de cancelación y reembolso para escuelas, universidades, BPOs y clientes corporativos se rigen exclusivamente por el contrato institucional suscrito.",
            "Contacto y Tiempo de Respuesta: Para asistencia de facturación, cancelaciones o solicitudes de reembolso, escriba a support@lurexa.org. Nuestro equipo responde en un plazo máximo de 2 días hábiles.",
          ],
        },
      ],
    },
  },
};

export function getLegalPolicy(
  slug: LegalPolicySlug,
  locale: LegalLocale = "en",
): LegalPolicyDocument {
  return LEGAL_POLICIES[slug][locale];
}

export function getAllLegalPolicySlugs(): readonly LegalPolicySlug[] {
  return ["terms", "privacy", "refund-policy"] as const;
}
