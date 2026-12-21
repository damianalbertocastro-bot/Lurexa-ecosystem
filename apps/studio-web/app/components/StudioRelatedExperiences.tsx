"use client";

import { usePathname } from "next/navigation";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale } from "@lurexa/i18n";

const learnUrl = getEcosystemUrl("learn");
const coachUrl = getEcosystemUrl("coach");
const teachUrl = getEcosystemUrl("teach");
const insightUrl = getEcosystemUrl("insight");
const docsUrl = getEcosystemUrl("docs");

export function StudioRelatedExperiences() {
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
        ? "Publica Objetos de Conocimiento dentro de lecciones interactivas de 7 habilidades."
        : isFr
          ? "Déployez vos objets de connaissance dans des leçons interactives sur 7 compétences."
          : "Deliver published Knowledge Objects inside interactive 7-skill lessons.",
      href: learnUrl,
      cta: isEs ? "Abrir Learn" : isFr ? "Ouvrir Learn" : "Open Learn",
    },
    {
      kind: "coach",
      title: "Lurexa Coach",
      description: isEs
        ? "Despliega reglas de remediación articulatoria en la práctica real de pronunciación."
        : isFr
          ? "Déployez les règles de remédiation articulatoire dans la pratique de prononciation."
          : "Deploy articulatory remediation rules into real-time pronunciation practice.",
      href: coachUrl,
      cta: isEs ? "Abrir Coach" : isFr ? "Ouvrir Coach" : "Open Coach",
    },
    {
      kind: "teach",
      title: "Lurexa Teach",
      description: isEs
        ? "Conecta recursos creados con la formación y las credenciales docentes."
        : isFr
          ? "Reliez les ressources pédagogiques à la formation et aux certificats enseignants."
          : "Connect authored learning assets to educator training and credentials.",
      href: teachUrl,
      cta: isEs ? "Abrir Teach" : isFr ? "Ouvrir Teach" : "Open Teach",
    },
    {
      kind: "insight",
      title: "Lurexa Insight",
      description: isEs
        ? "Analiza la eficacia de recursos y mapas de calor fonémicos por cohorte."
        : isFr
          ? "Analysez l'efficacité des ressources et les cartes thermiques phonémiques par cohorte."
          : "Analyze learning asset efficacy and cohort phonemic error heatmaps.",
      href: insightUrl,
      cta: isEs ? "Abrir Insight" : isFr ? "Ouvrir Insight" : "Open Insight",
    },
    {
      kind: "docs",
      title: "Lurexa Docs",
      description: isEs
        ? "Explora los esquemas oficiales de competencias MCER y estándares de autoría."
        : isFr
          ? "Explorez les schémas de compétences CECRL et les standards de rédaction."
          : "Explore canonical CEFR competency schemas and authoring standards.",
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
            ? "Despliega Objetos de Conocimiento en todo el ecosistema Lurexa."
            : isFr
              ? "Déployez vos objets de connaissance dans tout l'écosystème Lurexa."
              : "Deploy authored Knowledge Objects across the Lurexa ecosystem."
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
