import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupportedLocale, localizePathname, SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";
import { DocsShell } from "../components/DocsShell";

const COPY = {
  en: {
    eyebrow: "Authoritative ecosystem documentation",
    h1Top: "Understand Lurexa.",
    h1Accent: "Build it coherently.",
    subtitle:
      "Architecture, product rules, curriculum methodology, engineering guidance, governance, and design standards—organized as one operating knowledge system for the Lurexa ecosystem.",
    ctaPrimary: "Start with architecture →",
    ctaSecondary: "Explore product rules",
    sourceTitle: "SOURCE-OF-TRUTH ORDER",
    sourceNote:
      "Newer explicit decisions supersede stale assumptions. Documentation should clarify conflicts rather than blending incompatible models.",
    sourceOrder: [
      ["1", "Current product-owner decision"],
      ["2", "Lurexa Bible"],
      ["3", "Architecture / curriculum specifications"],
      ["4", "Roadmap and implementation contracts"],
      ["5", "Published public guides"],
    ],
    domainsEyebrow: "DOCUMENTATION DOMAINS",
    domainsTitle: "Navigate by responsibility, not file hunting.",
    domainsSubtitle:
      "This portal publishes curated architecture overviews, product boundaries, pedagogy, design standards, and legal policies; internal runbooks and specs stay private.",
    modelEyebrow: "THE LUREXA MODEL",
    modelTitleTop: "One ecosystem.",
    modelTitleBottom: "Clear ownership.",
    modelSubtitle: "Documentation should make responsibility obvious before implementation starts.",
    principles: [
      ["01", "Core owns trust", "Identity, authorization, authoritative persistence, evidence provenance, and safe cross-product contracts."],
      ["02", "Mind interprets learning", "Personalization and recommendations operate on authorized evidence without becoming the source of truth."],
      ["03", "Products own experiences", "Learn, Coach, Teach, Admin, Insight, and Studio remain distinct while sharing trusted ecosystem capabilities."],
    ],
    focusEyebrow: "CURRENT DEVELOPMENT FOCUS",
    focusTitle: "Documentation that evolves with the product.",
    focusSubtitle:
      "Recent public guides highlight the Learn/Teach boundary, Lurexa Teach's product model, and shared Core/Mind responsibilities.",
    focusCard1Title: "Teach MVP architecture",
    focusCard1Copy: "Trust, evidence, assessment, credentials, Mind.",
    focusCard2Title: "Learn ↔ Teach boundary",
    focusCard2Copy: "Operational learning vs educator development.",
    domains: [
      { title: "Architecture", href: "/architecture", label: "SYSTEM", copy: "Core, Mind, product boundaries, learner/educator models, capability ownership, trust, and cross-product contracts.", accent: "from-[var(--lx-primary)] to-[var(--lx-secondary)]", count: "Architecture decisions" },
      { title: "Product", href: "/product", label: "PRODUCT", copy: "Authoritative product responsibilities, experience boundaries, MVP definitions, roadmap-facing product decisions, and ecosystem rules.", accent: "from-[var(--lx-secondary)] to-[var(--lx-accent)]", count: "Product source of truth" },
      { title: "Curriculum", href: "/curriculum", label: "LEARNING", copy: "Lurexa methodology, CEFR progression, competency models, assessment, phonetics, conversation, and activity standards.", accent: "from-[var(--lx-accent)] to-[var(--lx-success)]", count: "Pedagogical authority" },
      { title: "Engineering", href: "/engineering", label: "BUILD", copy: "Repository conventions, platform implementation, environments, deployment, verification, APIs, and engineering operations.", accent: "from-[var(--lx-secondary)] to-[var(--lx-primary)]", count: "Implementation guidance" },
      { title: "Governance", href: "/governance", label: "TRUST", copy: "Decision authority, documentation governance, repository standards, AI-agent constraints, and change discipline.", accent: "from-[var(--lx-primary)] to-[var(--lx-primary)]", count: "Decision controls" },
      { title: "Design", href: "/design", label: "EXPERIENCE", copy: "Brand system, visual language, product identity, interaction patterns, accessibility, and shared experience principles.", accent: "from-[var(--lx-destructive)] to-[var(--lx-primary)]", count: "Experience standards" },
    ],
  },
  es: {
    eyebrow: "Documentación oficial del ecosistema",
    h1Top: "Comprende Lurexa.",
    h1Accent: "Constrúyelo con coherencia.",
    subtitle:
      "Arquitectura, reglas de producto, metodología curricular, guías de ingeniería, gobernanza y estándares de diseño en un solo sistema de conocimiento.",
    ctaPrimary: "Empezar por arquitectura →",
    ctaSecondary: "Explorar reglas de producto",
    sourceTitle: "ORDEN DE FUENTE DE VERDAD",
    sourceNote:
      "Las decisiones explícitas más recientes reemplazan supuestos anteriores. La documentación aclara conflictos en lugar de mezclar modelos incompatibles.",
    sourceOrder: [
      ["1", "Decisión actual del responsable de producto"],
      ["2", "Biblia de Lurexa"],
      ["3", "Especificaciones de arquitectura / currículo"],
      ["4", "Hoja de ruta y contratos de implementación"],
      ["5", "Guías públicas publicadas"],
    ],
    domainsEyebrow: "DOMINIOS DE DOCUMENTACIÓN",
    domainsTitle: "Navega por responsabilidad, no buscando archivos.",
    domainsSubtitle:
      "Este portal publica guías seleccionadas de arquitectura, producto, pedagogía, diseño y políticas legales; las guías internas permanecen privadas.",
    modelEyebrow: "EL MODELO LUREXA",
    modelTitleTop: "Un ecosistema.",
    modelTitleBottom: "Responsabilidad clara.",
    modelSubtitle: "La documentación debe dejar clara cada responsabilidad antes de empezar a programar.",
    principles: [
      ["01", "Core es dueño de la confianza", "Identidad, autorización, persistencia oficial, procedencia de evidencia y contratos seguros entre productos."],
      ["02", "Mind interpreta el aprendizaje", "La personalización y las recomendaciones operan sobre evidencia autorizada sin convertirse en la fuente de verdad."],
      ["03", "Los productos ofrecen experiencias", "Learn, Coach, Teach, Admin, Insight y Studio siguen siendo distintos mientras comparten capacidades confiables."],
    ],
    focusEyebrow: "ENFOQUE ACTUAL DE DESARROLLO",
    focusTitle: "Documentación que evoluciona con el producto.",
    focusSubtitle:
      "Las guías públicas recientes destacan el límite Learn/Teach, el modelo de producto de Lurexa Teach y las responsabilidades de Core/Mind.",
    focusCard1Title: "Arquitectura MVP de Teach",
    focusCard1Copy: "Confianza, evidencia, evaluación, credenciales, Mind.",
    focusCard2Title: "Límite Learn ↔ Teach",
    focusCard2Copy: "Aprendizaje operativo vs desarrollo docente.",
    domains: [
      { title: "Arquitectura", href: "/architecture", label: "SISTEMA", copy: "Core, Mind, límites de producto, modelos del aprendiz/docente, capacidades, confianza y contratos.", accent: "from-[var(--lx-primary)] to-[var(--lx-secondary)]", count: "Decisiones de arquitectura" },
      { title: "Producto", href: "/product", label: "PRODUCTO", copy: "Responsabilidades oficiales, límites de experiencia, definiciones de MVP y reglas del ecosistema.", accent: "from-[var(--lx-secondary)] to-[var(--lx-accent)]", count: "Fuente de verdad" },
      { title: "Currículo", href: "/curriculum", label: "APRENDIZAJE", copy: "Metodología Lurexa, progresión MCER, competencias, evaluación, fonética, conversación y actividades.", accent: "from-[var(--lx-accent)] to-[var(--lx-success)]", count: "Autoridad pedagógica" },
      { title: "Ingeniería", href: "/engineering", label: "CONSTRUCCIÓN", copy: "Convenciones del repositorio, entornos, despliegue, verificación, APIs y operaciones técnicas.", accent: "from-[var(--lx-secondary)] to-[var(--lx-primary)]", count: "Guía de implementación" },
      { title: "Gobernanza", href: "/governance", label: "CONFIANZA", copy: "Autoridad de decisión, gobernanza documental, estándares, restricciones de agentes de IA y control de cambios.", accent: "from-[var(--lx-primary)] to-[var(--lx-primary)]", count: "Controles de decisión" },
      { title: "Diseño", href: "/design", label: "EXPERIENCIA", copy: "Sistema de marca, lenguaje visual, identidad de producto, interacción, accesibilidad y principios compartidos.", accent: "from-[var(--lx-destructive)] to-[var(--lx-primary)]", count: "Estándares de experiencia" },
    ],
  },
  fr: {
    eyebrow: "Documentation officielle de l’écosystème",
    h1Top: "Comprendre Lurexa.",
    h1Accent: "Construire avec cohérence.",
    subtitle:
      "Architecture, règles produit, méthodologie pédagogique, guides d’ingénierie, gouvernance et design réunis dans un seul système de connaissances.",
    ctaPrimary: "Commencer par l’architecture →",
    ctaSecondary: "Explorer les règles produit",
    sourceTitle: "ORDRE DES SOURCES DE VÉRITÉ",
    sourceNote:
      "Les décisions explicites les plus récentes remplacent les anciennes hypothèses. La documentation clarifie les conflits au lieu de mélanger des modèles incompatibles.",
    sourceOrder: [
      ["1", "Décision actuelle du responsable produit"],
      ["2", "Bible de Lurexa"],
      ["3", "Spécifications d’architecture / programme"],
      ["4", "Feuille de route et contrats d’implémentation"],
      ["5", "Guides publics publiés"],
    ],
    domainsEyebrow: "DOMAINES DE DOCUMENTATION",
    domainsTitle: "Naviguez par responsabilité, sans chercher de fichiers.",
    domainsSubtitle:
      "Ce portail publie une sélection de guides d’architecture, produit, pédagogie, design et politiques légales ; les documents internes restent privés.",
    modelEyebrow: "LE MODÈLE LUREXA",
    modelTitleTop: "Un écosystème.",
    modelTitleBottom: "Des rôles clairs.",
    modelSubtitle: "La documentation rend chaque responsabilité évidente avant de commencer à coder.",
    principles: [
      ["01", "Core garantit la confiance", "Identité, autorisations, persistance officielle, traçabilité des preuves et contrats inter-produits sûrs."],
      ["02", "Mind interprète l’apprentissage", "La personnalisation et les recommandations s’appuient sur des preuves autorisées sans devenir la source de vérité."],
      ["03", "Les produits portent l’expérience", "Learn, Coach, Teach, Admin, Insight et Studio restent distincts tout en partageant des capacités de confiance."],
    ],
    focusEyebrow: "PRIORITÉ DE DÉVELOPPEMENT ACTUELLE",
    focusTitle: "Une documentation qui évolue avec le produit.",
    focusSubtitle:
      "Les guides publics récents mettent en avant la frontière Learn/Teach, le modèle produit de Lurexa Teach et les rôles Core/Mind.",
    focusCard1Title: "Architecture MVP de Teach",
    focusCard1Copy: "Confiance, preuves, évaluation, certificats, Mind.",
    focusCard2Title: "Frontière Learn ↔ Teach",
    focusCard2Copy: "Apprentissage opérationnel vs formation des enseignants.",
    domains: [
      { title: "Architecture", href: "/architecture", label: "SYSTÈME", copy: "Core, Mind, frontières produit, modèles apprenant/enseignant, capacités, confiance et contrats.", accent: "from-[var(--lx-primary)] to-[var(--lx-secondary)]", count: "Décisions d’architecture" },
      { title: "Produit", href: "/product", label: "PRODUIT", copy: "Responsabilités officielles, frontières d’expérience, périmètre MVP et règles de l’écosystème.", accent: "from-[var(--lx-secondary)] to-[var(--lx-accent)]", count: "Source de vérité" },
      { title: "Programme", href: "/curriculum", label: "APPRENTISSAGE", copy: "Méthodologie Lurexa, progression CECRL, compétences, évaluation, phonétique, conversation et activités.", accent: "from-[var(--lx-accent)] to-[var(--lx-success)]", count: "Autorité pédagogique" },
      { title: "Ingénierie", href: "/engineering", label: "CONSTRUCTION", copy: "Conventions du dépôt, environnements, déploiement, vérification, APIs et opérations techniques.", accent: "from-[var(--lx-secondary)] to-[var(--lx-primary)]", count: "Guide d’implémentation" },
      { title: "Gouvernance", href: "/governance", label: "CONFIANCE", copy: "Autorité décisionnelle, gouvernance documentaire, standards, garde-fous IA et maîtrise des changements.", accent: "from-[var(--lx-primary)] to-[var(--lx-primary)]", count: "Contrôles décisionnels" },
      { title: "Design", href: "/design", label: "EXPÉRIENCE", copy: "Système de marque, langage visuel, identité produit, interaction, accessibilité et principes partagés.", accent: "from-[var(--lx-destructive)] to-[var(--lx-primary)]", count: "Standards d’expérience" },
    ],
  },
} as const;

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.map((locale) => ({ locale }));
}

export default async function LocalizedDocumentationHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const c = COPY[locale];

  return (
    <DocsShell>
      <main id="main-content" tabIndex={-1}>
        <section className="relative overflow-hidden border-b border-[var(--lx-border)] bg-[var(--lx-surface)]">
          <div className="absolute -left-28 top-20 h-80 w-80 rounded-full bg-[var(--lx-primary)]/10 blur-3xl" />
          <div className="absolute -right-28 top-0 h-96 w-96 rounded-full bg-[var(--lx-accent)]/10 blur-3xl" />
          <div className="relative mx-auto grid max-w-[1480px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
            <div>
              <div className="inline-flex min-h-9 items-center rounded-full border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-[var(--lx-primary)]">
                {c.eyebrow}
              </div>
              <h1 className="mt-6 max-w-5xl text-5xl font-black leading-[.94] tracking-[-.07em] text-[var(--lx-ink)] sm:text-7xl lg:text-[78px]">
                {c.h1Top}<br />
                <span className="bg-gradient-to-r from-[var(--lx-primary)] via-[var(--lx-secondary)] to-[var(--lx-accent)] bg-clip-text text-transparent">
                  {c.h1Accent}
                </span>
              </h1>
              <p className="mt-7 max-w-2xl text-base font-medium leading-8 text-[var(--lx-muted)] sm:text-lg">
                {c.subtitle}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={localizePathname(locale, "/architecture")}
                  className="inline-flex min-h-12 items-center rounded-xl bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(71,65,190,.22)]"
                >
                  {c.ctaPrimary}
                </Link>
                <Link
                  href={localizePathname(locale, "/product")}
                  className="inline-flex min-h-12 items-center rounded-xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] px-5 text-sm font-black text-[var(--lx-ink)] transition hover:bg-[var(--lx-surface)]"
                >
                  {c.ctaSecondary}
                </Link>
              </div>
            </div>
            <aside className="rounded-[30px] border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 shadow-[0_18px_50px_rgba(32,52,128,.08)] sm:p-8">
              <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">{c.sourceTitle}</p>
              <div className="mt-5 space-y-3">
                {c.sourceOrder.map(([n, label]) => (
                  <div key={n} className="flex items-center gap-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 shadow-2xs">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--lx-canvas)] text-sm font-black text-[var(--lx-primary)]">{n}</span>
                    <b className="text-sm font-black text-[var(--lx-ink)]">{label}</b>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-xs font-medium leading-5 text-[var(--lx-muted)]">
                {c.sourceNote}
              </p>
            </aside>
          </div>
        </section>

        <section className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 sm:py-18">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">{c.domainsEyebrow}</p>
              <h2 className="mt-3 text-3xl font-black tracking-[-.05em] text-[var(--lx-ink)] sm:text-4xl">{c.domainsTitle}</h2>
            </div>
            <p className="max-w-xl text-sm font-medium leading-6 text-[var(--lx-muted)]">
              {c.domainsSubtitle}
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {c.domains.map((domain) => (
              <Link
                key={domain.href}
                href={localizePathname(locale, domain.href)}
                className="group flex min-h-[260px] flex-col rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-[0_12px_30px_rgba(32,52,128,.055)] transition hover:-translate-y-1 hover:border-[var(--lx-primary)]/50 hover:shadow-[0_20px_42px_rgba(32,52,128,.10)]"
              >
                <div className={`h-2 w-16 rounded-full bg-gradient-to-r ${domain.accent}`} />
                <p className="mt-6 text-[10px] font-extrabold tracking-[.16em] text-[var(--lx-muted)]">{domain.label}</p>
                <h3 className="mt-2 text-2xl font-black tracking-[-.045em] text-[var(--lx-ink)]">{domain.title}</h3>
                <p className="mt-3 text-sm font-medium leading-6 text-[var(--lx-muted)]">{domain.copy}</p>
                <div className="mt-auto flex items-end justify-between pt-6">
                  <span className="text-xs font-black text-[var(--lx-ink)]">{domain.count}</span>
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--lx-canvas)] font-black text-[var(--lx-primary)] transition group-hover:translate-x-1">→</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="border-y border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] text-[var(--lx-ink)]">
          <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-[.65fr_1.35fr] lg:items-start">
              <div>
                <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">{c.modelEyebrow}</p>
                <h2 className="mt-3 text-3xl font-black tracking-[-.05em] text-[var(--lx-ink)] sm:text-4xl">{c.modelTitleTop}<br />{c.modelTitleBottom}</h2>
                <p className="mt-4 max-w-md text-sm font-medium leading-7 text-[var(--lx-muted)]">{c.modelSubtitle}</p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {c.principles.map(([n, title, copy]) => (
                  <article key={n} className="rounded-[24px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 shadow-xs">
                    <span className="text-xs font-black text-[var(--lx-primary-text)]">{n}</span>
                    <h3 className="mt-5 text-xl font-black text-[var(--lx-ink)]">{title}</h3>
                    <p className="mt-3 text-sm font-medium leading-6 text-[var(--lx-muted)]">{copy}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 sm:py-18">
          <div className="rounded-[32px] border border-[var(--lx-border)] bg-gradient-to-br from-[var(--lx-surface)] via-[var(--lx-surface)] to-[var(--lx-canvas)] p-7 shadow-sm sm:p-10">
            <div className="grid gap-8 lg:grid-cols-[1fr_.8fr] lg:items-center">
              <div>
                <p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary)]">{c.focusEyebrow}</p>
                <h2 className="mt-3 text-3xl font-black tracking-[-.05em] text-[var(--lx-ink)]">{c.focusTitle}</h2>
                <p className="mt-4 max-w-2xl text-sm font-medium leading-7 text-[var(--lx-muted)]">
                  {c.focusSubtitle}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Link href={localizePathname(locale, "/architecture")} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 transition hover:shadow-md">
                  <b className="text-sm font-black text-[var(--lx-ink)]">{c.focusCard1Title}</b>
                  <p className="mt-2 text-xs font-medium leading-5 text-[var(--lx-muted)]">{c.focusCard1Copy}</p>
                </Link>
                <Link href={localizePathname(locale, "/product")} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 transition hover:shadow-md">
                  <b className="text-sm font-black text-[var(--lx-ink)]">{c.focusCard2Title}</b>
                  <p className="mt-2 text-xs font-medium leading-5 text-[var(--lx-muted)]">{c.focusCard2Copy}</p>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </DocsShell>
  );
}
