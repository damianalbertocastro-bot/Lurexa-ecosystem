"use client";

import { usePathname } from "next/navigation";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { useLocale } from "@lurexa/i18n";

const ecosystemUrl = getEcosystemUrl("root");
const teacherWorkspaceUrl = process.env.NEXT_PUBLIC_LUREXA_TEACHER_URL ?? getEcosystemUrl("learn", "/teacher/dashboard");
const docsUrl = getEcosystemUrl("docs");
const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach", "/educator");
const campusUrl = process.env.NEXT_PUBLIC_LUREXA_CAMPUS_URL ?? ecosystemUrl;

export function TeachRelatedExperiences() {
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
          kind: "teach-community",
          title: isEs ? "Comunidad Teach" : isFr ? "Communauté Teach" : "Teach Community",
          description: isEs
            ? "Intercambia práctica de aula, evidencias, recursos y retroalimentación con otros educadores."
            : isFr
              ? "Échangez pratiques de classe, preuves, ressources et retours avec d'autres éducateurs."
              : "Exchange classroom practice, evidence, resources, and feedback with educators who are growing too.",
          href: "/community",
          badge: isEs ? "Dentro de Teach" : isFr ? "Dans Teach" : "Inside Teach",
          cta: isEs ? "Unirse a la comunidad" : isFr ? "Rejoindre la communauté" : "Join the community",
        },
        {
          kind: "learn",
          title: isEs
            ? "Lurexa Learn · Espacio docente"
            : isFr
              ? "Lurexa Learn · Espace enseignant"
              : "Lurexa Learn · Teacher workspace",
          description: isEs
            ? "Pasa de tu desarrollo profesional a la gestión de clases, tareas, progreso y apoyo estudiantil."
            : isFr
              ? "Passez de votre progression professionnelle à la gestion des classes, devoirs et suivis d'élèves."
              : "Move from professional growth back into class operations, assignments, learner progress, and instructional support.",
          href: teacherWorkspaceUrl,
          cta: isEs ? "Abrir espacio docente" : isFr ? "Ouvrir l'espace enseignant" : "Open teacher workspace",
        },
        {
          kind: "campus",
          title: "Lurexa Campus",
          description: isEs
            ? "Conecta el desarrollo docente y los departamentos académicos en despliegues institucionales."
            : isFr
              ? "Reliez la formation des enseignants et les départements académiques dans tout l'établissement."
              : "Connect educator growth and academic departments across campus-wide institutional deployments.",
          href: campusUrl,
          cta: isEs ? "Ver Campus" : isFr ? "Voir Campus" : "View Campus",
        },
        {
          kind: "docs",
          title: "Lurexa Docs",
          description: isEs
            ? "Consulta la metodología, arquitectura, currículo y documentación oficial del ecosistema."
            : isFr
              ? "Consultez la méthodologie, l'architecture, le programme et la documentation canonique."
              : "Use the canonical methodology, architecture, curriculum, and product documentation behind the ecosystem.",
          href: docsUrl,
          cta: isEs ? "Abrir Docs" : isFr ? "Ouvrir Docs" : "Open Docs",
        },
        {
          kind: "coach",
          title: "Lurexa Coach",
          description: isEs
            ? "Fortalece tu propia expresión oral y pronunciación con práctica guiada conectada a tu perfil Lurexa."
            : isFr
              ? "Renforcez votre expression orale et votre prononciation avec un entraînement relié à votre profil Lurexa."
              : "Strengthen your own speaking and pronunciation with guided practice connected to your Lurexa profile.",
          href: coachUrl,
          cta: isEs ? "Practicar con Coach" : isFr ? "Pratiquer avec Coach" : "Practice with Coach",
        },
      ]
    : [
        {
          kind: "learn",
          title: isEs
            ? "Lurexa Learn · Espacio docente"
            : isFr
              ? "Lurexa Learn · Espace enseignant"
              : "Lurexa Learn · Teacher workspace",
          description: isEs
            ? "Teach impulsa tu crecimiento profesional; Learn sigue siendo el espacio para gestionar clases, tareas y progreso."
            : isFr
              ? "Teach porte votre développement professionnel ; Learn gère vos classes, devoirs et progrès d'élèves."
              : "Teach owns your professional growth. Learn remains the place to manage classes, assignments, and learner progress.",
          href: teacherWorkspaceUrl,
          badge: isEs ? "Espacio operativo" : isFr ? "Espace opérationnel" : "Operational workspace",
          cta: isEs ? "Ir a Learn" : isFr ? "Aller sur Learn" : "Go to Learn",
        },
        {
          kind: "campus",
          title: "Lurexa Campus",
          description: isEs
            ? "Conecta el desarrollo profesional docente con programas y despliegues institucionales."
            : isFr
              ? "Reliez la formation continue des enseignants aux programmes institutionnels du campus."
              : "Connect educator professional development with institutional campus deployments and programs.",
          href: campusUrl,
          cta: isEs ? "Para campus" : isFr ? "Pour campus" : "For campuses",
        },
        {
          kind: "teach-community",
          title: isEs ? "Comunidad Teach" : isFr ? "Communauté Teach" : "Teach Community",
          description: isEs
            ? "El crecimiento profesional se acelera cuando la reflexión, la evidencia y el intercambio entre pares van juntos."
            : isFr
              ? "La progression professionnelle est plus forte lorsque réflexion, preuves et échanges entre pairs s'unissent."
              : "Professional growth is stronger when reflection, evidence, and peer exchange happen together.",
          href: "/community",
          cta: isEs ? "Conocer la comunidad" : isFr ? "Découvrir la communauté" : "Meet the community",
        },
        {
          kind: "docs",
          title: "Lurexa Docs",
          description: isEs
            ? "Explora la metodología y arquitectura fuente que dan forma a las experiencias de Lurexa."
            : isFr
              ? "Explorez la méthodologie et l'architecture de référence qui structurent Lurexa."
              : "Explore the source-of-truth methodology and architecture that shape Lurexa learning experiences.",
          href: docsUrl,
          cta: isEs ? "Explorar Docs" : isFr ? "Explorer Docs" : "Explore Docs",
        },
      ];

  const title = pathname === "/dashboard"
    ? isEs
      ? "Conecta tu crecimiento profesional con todo Lurexa."
      : isFr
        ? "Reliez votre progression professionnelle au reste de Lurexa."
        : "Connect professional growth to the rest of Lurexa."
    : isEs
      ? "La docencia y tu crecimiento profesional se conectan, sin mezclarse."
      : isFr
        ? "Travail d'enseignement et développement professionnel restent liés sans se confondre."
        : "Teaching work and professional growth stay connected—not collapsed together.";

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8">
      <RelatedExperiences
        items={items}
        eyebrow={eyebrow}
        title={title}
        description={sharedDescription}
      />
    </div>
  );
}
