"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");
const docsUrl = getEcosystemUrl("docs");
const learnUrl = getEcosystemUrl("learn");
const teachUrl = getEcosystemUrl("teach");
const insightUrl = getEcosystemUrl("insight");
const campusUrl = process.env.NEXT_PUBLIC_LUREXA_CAMPUS_URL ?? ecosystemUrl;

export function AdminRelatedExperiences() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  if (pathname !== "/") return null;

  const items: RelatedExperience[] = [
    {
      kind: "campus",
      title: "Lurexa Campus",
      description: isEs
        ? "Configura y gobierna el aprendizaje institucional, cohortes académicas, facultad y despliegues de campus."
        : isFr
          ? "Configurez et gouvernez l'apprentissage institutionnel, les cohortes, le corps professoral et les déploiements de campus."
          : "Configure and govern institutional learning, academic cohorts, faculty, and campus-wide deployments.",
      href: campusUrl,
      badge: isEs ? "Institucional" : isFr ? "Institutionnel" : "Institutional",
      cta: isEs ? "Gestionar Campus" : isFr ? "Gérer Campus" : "Manage Campus",
    },
    {
      kind: "insight",
      title: "Lurexa Insight",
      description: isEs
        ? "Pasa de la operación de plataforma a inteligencia de aprendizaje, adopción, resultados y análisis."
        : isFr
          ? "Passez des opérations de plateforme à l'intelligence d'apprentissage, l'adoption et les résultats."
          : "Move from platform operations into learning intelligence, adoption patterns, outcomes, and decision-ready analysis.",
      href: insightUrl,
      badge: isEs ? "Apoyo a decisiones" : isFr ? "Aide à la décision" : "Decision support",
      cta: isEs ? "Explorar Insight" : isFr ? "Explorer Insight" : "Explore Insight",
    },
    {
      kind: "docs",
      title: "Lurexa Docs",
      description: isEs
        ? "Revisa la arquitectura oficial, gobernanza, límites de producto y estándares operativos del ecosistema."
        : isFr
          ? "Consultez l'architecture canonique, la gouvernance, les limites produits et les standards opérationnels."
          : "Review the canonical architecture, governance, product boundaries, and operational standards behind the ecosystem.",
      href: docsUrl,
      cta: isEs ? "Abrir Docs" : isFr ? "Ouvrir Docs" : "Open Docs",
    },
    {
      kind: "learn",
      title: "Lurexa Learn",
      description: isEs
        ? "Inspecciona la experiencia operativa estudiantil y docente que Admin ayuda a gobernar."
        : isFr
          ? "Inspectez l'expérience opérationnelle apprenante et enseignante que Admin aide à gouverner."
          : "Inspect the learner and teacher-facing operational experience that Admin helps govern and support.",
      href: learnUrl,
      cta: isEs ? "Ver Learn" : isFr ? "Voir Learn" : "View Learn",
    },
    {
      kind: "teach",
      title: "Lurexa Teach",
      description: isEs
        ? "Comprende el crecimiento profesional, credenciales y comunidad docente vinculados a la adopción institucional."
        : isFr
          ? "Comprenez la progression professionnelle, les certificats et la communauté enseignante liés à l'adoption."
          : "Understand the professional-growth, credential, and teacher-community experience connected to institutional adoption.",
      href: teachUrl,
      cta: isEs ? "Ver Teach" : isFr ? "Voir Teach" : "View Teach",
    },
  ];

  return (
    <div className="border-t border-[var(--lx-border)] bg-[var(--lx-surface)] px-5 py-14 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <section
          className="mb-8 grid gap-4 sm:grid-cols-2"
          aria-label={isEs ? "Herramientas de gobernanza administrativa" : isFr ? "Outils de gouvernance administrative" : "Admin governance tools"}
        >
          <Link
            href="/educators"
            className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)] shadow-[0_12px_30px_rgba(32,52,128,.06)] transition hover:-translate-y-0.5 hover:border-[var(--lx-secondary)] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]"
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[var(--lx-secondary)]">
              {isEs ? "GOBERNANZA DOCENTE" : isFr ? "GOUVERNANCE ENSEIGNANTE" : "EDUCATOR GOVERNANCE"}
            </p>
            <h2 className="mt-2 text-xl font-black">
              {isEs ? "Cualificaciones y autorización docente" : isFr ? "Qualifications et autorisation d'enseigner" : "Qualifications and teaching authorization"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">
              {isEs
                ? "Inspecciona el alcance docente confiable y asigna cursos institucionales sin confundir roles de membresía con cualificación pedagógica."
                : isFr
                  ? "Vérifiez la portée enseignante fiable et assignez des cours sans confondre rôle de membre et qualification pédagogique."
                  : "Inspect trusted educator scope and assign institution courses without treating membership roles as teaching qualification."}
            </p>
            <span className="mt-4 inline-flex text-sm font-extrabold text-[var(--lx-secondary)]">
              {isEs ? "Gestionar educadores →" : isFr ? "Gérer les éducateurs →" : "Manage educators →"}
            </span>
          </Link>
          <Link
            href="/signature-operations"
            className="rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 text-[var(--lx-ink)] shadow-[0_12px_30px_rgba(32,52,128,.06)] transition hover:-translate-y-0.5 hover:border-[var(--lx-secondary)] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-secondary)]"
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[var(--lx-secondary)]">
              {isEs ? "OPERACIONES SIGNATURE" : isFr ? "OPÉRATIONS SIGNATURE" : "SIGNATURE OPERATIONS"}
            </p>
            <h2 className="mt-2 text-xl font-black">
              {isEs ? "Salud de la experiencia y continuidad" : isFr ? "Santé de l'expérience et continuité" : "Experience health and continuity"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">
              {isEs
                ? "Revisa la salud de proyecciones Signature sin identidad, la continuidad del Product Bridge y los presupuestos de latencia."
                : isFr
                  ? "Suivez l'état des projections Signature sans identité, la continuité Product Bridge et les budgets de latence."
                  : "Review identity-free Signature projection health, Product Bridge continuity, and latency budgets."}
            </p>
            <span className="mt-4 inline-flex text-sm font-extrabold text-[var(--lx-secondary)]">
              {isEs ? "Abrir operaciones →" : isFr ? "Ouvrir les opérations →" : "Open operations →"}
            </span>
          </Link>
        </section>
        <RelatedExperiences
          items={items}
          eyebrow={isEs ? "OPERACIONES CONECTADAS" : isFr ? "OPÉRATIONS CONNECTÉES" : "CONNECTED OPERATIONS"}
          title={
            isEs
              ? "La administración funciona mejor con el contexto de los productos que apoya."
              : isFr
                ? "L'administration est plus efficace avec le contexte des produits qu'elle soutient."
                : "Administration works best with context from the products it supports."
          }
          description={
            isEs
              ? "Pasa de la salud del sistema a la inteligencia, documentación y experiencias de estudiantes y docentes sin perder la visión del ecosistema."
              : isFr
                ? "Passez de l'état système à l'intelligence, à la documentation et aux expériences sans perdre la vue d'ensemble."
                : "Move from system health into intelligence, documentation, and the experiences used by learners and educators—without losing the ecosystem view."
          }
        />
      </div>
    </div>
  );
}
