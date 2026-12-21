"use client";

import { usePathname } from "next/navigation";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale } from "@lurexa/i18n";

const learnUrl = getEcosystemUrl("learn");
const coachUrl = getEcosystemUrl("coach");
const teachUrl = getEcosystemUrl("teach");
const studioUrl = getEcosystemUrl("studio");
const docsUrl = getEcosystemUrl("docs");

export function InsightRelatedExperiences() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  if (pathname !== "/") return null;

  const items: RelatedExperience[] = [
    {
      kind: "learn",
      title: "Lurexa Learn",
      description: isEs
        ? "Impartición en aula, paneles docentes, tareas y seguimiento de progreso estudiantil."
        : isFr
          ? "Enseignement en classe, tableaux de bord enseignants, devoirs et suivi des élèves."
          : "Classroom delivery, instructional dashboards, assignments, and learner progress tracking.",
      href: learnUrl,
      cta: isEs ? "Abrir Learn" : isFr ? "Ouvrir Learn" : "Open Learn",
    },
    {
      kind: "coach",
      title: "Lurexa Coach",
      description: isEs
        ? "Estudio de expresión oral impulsado por IA y sesiones de pronunciación multi-L1."
        : isFr
          ? "Studio d'expression orale assisté par IA et séances de prononciation multi-L1."
          : "AI-driven speaking studio and multi-L1 pronunciation practice sessions.",
      href: coachUrl,
      cta: isEs ? "Abrir Coach" : isFr ? "Ouvrir Coach" : "Open Coach",
    },
    {
      kind: "teach",
      title: "Lurexa Teach",
      description: isEs
        ? "Desarrollo docente, crecimiento en inglés MCER y credenciales pedagógicas."
        : isFr
          ? "Développement enseignant, progression CECRL et certificats pédagogiques."
          : "Teacher development, CEFR proficiency growth, and pedagogical credentials.",
      href: teachUrl,
      cta: isEs ? "Abrir Teach" : isFr ? "Ouvrir Teach" : "Open Teach",
    },
    {
      kind: "studio",
      title: "Lurexa Studio",
      description: isEs
        ? "Entorno de autoría para Objetos de Conocimiento MCER y revisión lingüística."
        : isFr
          ? "Atelier de création d'objets de connaissance CECRL et vérification linguistique."
          : "Authoring workbench for CEFR-aligned Knowledge Objects and linguistic linting.",
      href: studioUrl,
      cta: isEs ? "Abrir Studio" : isFr ? "Ouvrir Studio" : "Open Studio",
    },
    {
      kind: "docs",
      title: "Lurexa Docs",
      description: isEs
        ? "Arquitectura oficial, contratos de procedencia de evidencia y especificaciones curriculares."
        : isFr
          ? "Architecture canonique, contrats de provenance des preuves et spécifications pédagogiques."
          : "Canonical architecture, evidence provenance contracts, and curriculum specifications.",
      href: docsUrl,
      cta: isEs ? "Explorar Docs" : isFr ? "Explorer Docs" : "Explore Docs",
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8">
      <RelatedExperiences
        items={items}
        eyebrow={isEs ? "EXPERIENCIAS LUREXA RELACIONADAS" : isFr ? "EXPÉRIENCES LUREXA ASSOCIÉES" : "RELATED LUREXA EXPERIENCES"}
        title={
          isEs
            ? "Conecta la analítica institucional con todo el ecosistema Lurexa."
            : isFr
              ? "Reliez l'analytique institutionnelle à l'ensemble de l'écosystème Lurexa."
              : "Connect institutional analytics to the entire Lurexa ecosystem."
        }
        description={
          isEs
            ? "Tu identidad Lurexa conecta aprendizaje, crecimiento profesional, inteligencia y herramientas compartidas sin empezar desde cero."
            : isFr
              ? "Votre identité Lurexa relie apprentissage, développement professionnel, intelligence et outils partagés sans recommencer de zéro."
              : "Your Lurexa identity connects learning, professional growth, intelligence, and shared tools without making you start over."
        }
      />
    </div>
  );
}
