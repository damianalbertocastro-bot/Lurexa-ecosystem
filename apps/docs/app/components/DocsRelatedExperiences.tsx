"use client";

import { usePathname } from "next/navigation";
import { stripLocaleFromPathname, useLocale } from "@lurexa/i18n";
import { RelatedExperiences, type RelatedExperience } from "@lurexa/ui/RelatedExperiences";
import { getEcosystemUrl } from "@lurexa/config/domains";

const ecosystemUrl = getEcosystemUrl("root");
const learnUrl = getEcosystemUrl("learn");
const teachUrl = getEcosystemUrl("teach");
const adminUrl = getEcosystemUrl("admin");

export function DocsRelatedExperiences() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  if (stripLocaleFromPathname(pathname) !== "/") return null;

  const items: RelatedExperience[] = [
    {
      kind: "ecosystem",
      title: isEs ? "Ecosistema Lurexa" : isFr ? "Écosystème Lurexa" : "Lurexa ecosystem",
      description: isEs
        ? "Pasa de la documentación oficial a la familia completa de productos y descubre dónde cobra vida cada capacidad."
        : isFr
          ? "Passez de la documentation de référence à toute la gamme produits pour voir chaque capacité en action."
          : "Move from source-of-truth documentation into the complete product family and understand where each capability becomes a real experience.",
      href: ecosystemUrl,
      badge: isEs ? "Empieza aquí" : isFr ? "Commencer ici" : "Start here",
      cta: isEs ? "Explorar Lurexa" : isFr ? "Explorer Lurexa" : "Explore Lurexa",
    },
    {
      kind: "learn",
      title: "Lurexa Learn",
      description: isEs
        ? "Observa las decisiones de currículo, modelo del aprendiz y experiencia reflejadas en el producto estudiantil y docente."
        : isFr
          ? "Découvrez les décisions pédagogiques et de modèle d'apprenant incarnées dans le produit élèves et enseignants."
          : "See curriculum, learner-model, and learning-experience decisions expressed in the student and teacher product.",
      href: learnUrl,
      cta: isEs ? "Abrir Learn" : isFr ? "Ouvrir Learn" : "Open Learn",
    },
    {
      kind: "teach",
      title: "Lurexa Teach",
      description: isEs
        ? "Descubre el crecimiento docente, evidencias, evaluación, credenciales y comunidad en un producto dedicado."
        : isFr
          ? "Découvrez le développement enseignant, les preuves, l'évaluation et la communauté dans un produit dédié."
          : "See educator growth, evidence, assessment, credentials, and professional community expressed as a dedicated product.",
      href: teachUrl,
      cta: isEs ? "Abrir Teach" : isFr ? "Ouvrir Teach" : "Open Teach",
    },
    {
      kind: "admin",
      title: "Lurexa Admin",
      description: isEs
        ? "Revisa confianza, acceso, operación institucional y gobernanza del ecosistema en el entorno administrativo."
        : isFr
          ? "Explorez la confiance, les accès, les opérations institutionnelles et la gouvernance dans l'espace admin."
          : "See trust, access, institutional operations, and ecosystem governance represented in the administrative experience.",
      href: adminUrl,
      cta: isEs ? "Abrir Admin" : isFr ? "Ouvrir Admin" : "Open Admin",
    },
  ];

  return (
    <div className="bg-[var(--lx-surface)] px-5 pb-16 sm:px-8">
      <div className="mx-auto max-w-[1480px]">
        <RelatedExperiences
          items={items}
          eyebrow={
            isEs
              ? "DE LA DOCUMENTACIÓN A LA EXPERIENCIA"
              : isFr
                ? "DE LA DOCUMENTATION À L'EXPÉRIENCE"
                : "FROM DOCUMENTATION TO EXPERIENCE"
          }
          title={
            isEs
              ? "Mira dónde las decisiones de Lurexa se convierten en producto real."
              : isFr
                ? "Découvrez où les décisions Lurexa deviennent des expériences concrètes."
                : "See where Lurexa decisions become real product behavior."
          }
          description={
            isEs
              ? "Docs explica el sistema. Los productos conectados muestran cómo cobran vida la arquitectura, el currículo, el diseño y la gobernanza."
              : isFr
                ? "Docs explique le système. Les produits connectés montrent comment l'architecture, le programme, le design et la gouvernance prennent vie."
                : "Docs explains the system. The connected products show how those architecture, curriculum, design, and governance decisions appear in practice."
          }
        />
      </div>
    </div>
  );
}
