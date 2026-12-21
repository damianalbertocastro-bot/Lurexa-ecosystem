"use client";

import { usePathname } from "next/navigation";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");
const teachUrl = getEcosystemUrl("teach");
const docsUrl = getEcosystemUrl("docs");
const campusUrl = process.env.NEXT_PUBLIC_LUREXA_CAMPUS_URL ?? ecosystemUrl;

export function LearnRelatedExperiences() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  if (pathname !== "/" && pathname !== "/dashboard") return null;

  const eyebrow = isEs
    ? "EXPERIENCIAS LUREXA RELACIONADAS"
    : isFr
      ? "EXPÉRIENCES LUREXA ASSOCIÉES"
      : "RELATED LUREXA EXPERIENCES";

  const sharedDescription = isEs
    ? "Tu identidad Lurexa conecta aprendizaje, crecimiento profesional, inteligencia y herramientas compartidas sin empezar desde cero."
    : isFr
      ? "Votre identité Lurexa relie apprentissage, développement professionnel, intelligence et outils partagés sans recommencer de zéro."
      : "Your Lurexa identity connects learning, professional growth, intelligence, and shared tools without making you start over.";

  const items: RelatedExperience[] = pathname === "/dashboard"
    ? [
        {
          kind: "teach",
          title: "Lurexa Teach",
          description: isEs
            ? "Desarrollo profesional, crecimiento en inglés, credenciales y comunidad para educadores."
            : isFr
              ? "Développement professionnel, progression en anglais, certificats et communauté pour les éducateurs."
              : "Professional learning, English growth, credentials, and community for educators.",
          href: teachUrl,
          cta: isEs ? "Explorar Teach" : isFr ? "Explorer Teach" : "Explore Teach",
        },
        {
          kind: "campus",
          title: "Lurexa Campus",
          description: isEs
            ? "Cohortes institucionales, programas académicos y experiencias conectadas de campus."
            : isFr
              ? "Cohortes institutionnelles, programmes académiques et expériences de campus connectées."
              : "Institutional cohorts, academic programs, and connected campus learning experiences.",
          href: campusUrl,
          badge: "Campus",
          cta: isEs ? "Explorar Campus" : isFr ? "Explorer Campus" : "Explore Campus",
        },
        {
          kind: "docs",
          title: "Lurexa Docs",
          description: isEs
            ? "Explora la metodología, la arquitectura de aprendizaje y la documentación del ecosistema."
            : isFr
              ? "Explorez la méthodologie, l'architecture d'apprentissage et la documentation de l'écosystème."
              : "Explore the methodology, learning architecture, and ecosystem documentation behind Lurexa.",
          href: docsUrl,
          cta: isEs ? "Abrir Docs" : isFr ? "Ouvrir Docs" : "Open Docs",
        },
        {
          kind: "ecosystem",
          title: isEs ? "Explora todo el ecosistema" : isFr ? "Explorer tout l'écosystème" : "Explore the full ecosystem",
          description: isEs
            ? "Descubre cómo se integran Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core y Mind."
            : isFr
              ? "Découvrez comment Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core et Mind s'articulent."
              : "See how Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core, and Mind fit together.",
          href: ecosystemUrl,
          cta: isEs ? "Ver ecosistema" : isFr ? "Voir l'écosystème" : "View ecosystem",
        },
      ]
    : [
        {
          kind: "coach",
          title: "Lurexa Coach",
          description: isEs
            ? "Desarrolla confianza al hablar con conversación guiada y pronunciación conectadas al modelo del aprendiz."
            : isFr
              ? "Gagnez en aisance orale grâce à la conversation guidée et la prononciation reliées à votre modèle d'apprenant."
              : "Build speaking confidence with guided conversation and pronunciation practice connected to the wider Lurexa learner model.",
          href: "/coach",
          badge: isEs ? "Para estudiantes" : isFr ? "Pour apprenants" : "For learners",
          cta: isEs ? "Conocer Coach" : isFr ? "Découvrir Coach" : "Meet Coach",
        },
        {
          kind: "teach",
          title: "Lurexa Teach",
          description: isEs
            ? "Un espacio independiente de desarrollo profesional para docentes que fortalecen inglés, pedagogía y credenciales."
            : isFr
              ? "Un espace dédié au développement professionnel des enseignants pour l'anglais, la pédagogie et les certificats."
              : "A separate professional-growth space for teachers who want to strengthen English, pedagogy, and credentials.",
          href: teachUrl,
          cta: isEs ? "Para docentes" : isFr ? "Pour éducateurs" : "For educators",
        },
        {
          kind: "campus",
          title: "Lurexa Campus",
          description: isEs
            ? "Conecta con programas institucionales de aprendizaje y cohortes de comunidad educativa."
            : isFr
              ? "Connectez-vous aux programmes institutionnels et aux cohortes éducatives de campus."
              : "Connect with institutional learning programs and campus community cohorts.",
          href: campusUrl,
          cta: isEs ? "Para campus" : isFr ? "Pour campus" : "For campuses",
        },
        {
          kind: "ecosystem",
          title: isEs ? "Explora todo el ecosistema" : isFr ? "Explorer tout l'écosystème" : "Explore the full ecosystem",
          description: isEs
            ? "Descubre cómo se integran Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core y Mind."
            : isFr
              ? "Découvrez comment Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core et Mind s'articulent."
              : "See how Learn, Coach, Teach, Admin, Insight, Studio, Campus, Core, and Mind fit together.",
          href: ecosystemUrl,
          cta: isEs ? "Ver ecosistema" : isFr ? "Voir l'écosystème" : "View ecosystem",
        },
      ];

  const title = pathname === "/dashboard"
    ? isEs
      ? "Tu aprendizaje puede continuar más allá de este panel."
      : isFr
        ? "Votre apprentissage continue au-delà de ce tableau de bord."
        : "Your learning can continue beyond this dashboard."
    : isEs
      ? "Una identidad Lurexa. Más formas de crecer."
      : isFr
        ? "Une identité Lurexa. Plus de façons de progresser."
        : "One Lurexa identity. More ways to grow.";

  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
      <RelatedExperiences
        items={items}
        eyebrow={eyebrow}
        title={title}
        description={sharedDescription}
      />
    </div>
  );
}
