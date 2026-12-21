"use client";

import { DocsMark } from "@lurexa/ui/DocsMark";
import { EcosystemLayerMark } from "@lurexa/ui/EcosystemLayerMark";
import { MasterMark } from "@lurexa/ui/MasterMark";
import { ProductMark, type LurexaProduct } from "@lurexa/ui/ProductMark";
import { RelatedExperiences } from "@lurexa/ui/RelatedExperiences";
import { useLocale } from "@lurexa/i18n";
import { DocsShell } from "../components/DocsShell";

const products: LurexaProduct[] = ["learn", "coach", "teach", "admin", "insight", "studio", "campus"];

export default function BrandIdentityPage() {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  return (
    <DocsShell active="Design" showRelated={false}>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[var(--lx-primary)]">
          {isEs ? "SISTEMA DE MARCA LUREXA" : isFr ? "SYSTÈME DE MARQUE LUREXA" : "LUREXA BRAND SYSTEM"}
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-[-.055em] text-[var(--lx-ink)] sm:text-5xl">
          {isEs
            ? "Referencia de identidad de Lurexa"
            : isFr
              ? "Référentiel d'identité Lurexa"
              : "Lurexa identity reference"}
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
          {isEs
            ? "Referencia visual oficial para marcas compartidas, escalas semánticas de tamaño, tratamientos inversos y tarjetas de navegación entre productos."
            : isFr
              ? "Référence visuelle canonique pour les marques partagées Lurexa, les échelles sémantiques, les traitements inversés et les cartes de navigation."
              : "Canonical visual identity reference for Lurexa shared marks, semantic sizing scales, inverse treatments, and cross-product navigation cards."}
        </p>

        <section className="mt-10 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8">
          <h2 className="text-xl font-black text-[var(--lx-ink)]">
            {isEs
              ? "Identidad maestra · escala semántica"
              : isFr
                ? "Identité maître · échelle sémantique"
                : "Master identity · semantic scale"}
          </h2>
          <div className="mt-6 flex flex-wrap items-end gap-8"><MasterMark size="sm" /><MasterMark size="md" /><MasterMark size="lg" /></div>
          <div className="mt-6 flex flex-wrap items-end gap-8"><MasterMark size="sm" compact /><MasterMark size="md" compact /><MasterMark size="lg" compact /></div>
        </section>

        <section className="mt-6 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8">
          <h2 className="text-xl font-black text-[var(--lx-ink)]">
            {isEs
              ? "Familia actual de productos"
              : isFr
                ? "Gamme de produits actuelle"
                : "Current product family"}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <div key={product} className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5">
                <ProductMark product={product} size="lg" />
                <div className="mt-5 flex items-end gap-4">
                  <ProductMark product={product} size="sm" compact />
                  <ProductMark product={product} size="md" compact />
                  <ProductMark product={product} size="lg" compact />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-8">
          <h2 className="text-xl font-black text-[var(--lx-ink)]">
            {isEs
              ? "Capas compartidas y Docs"
              : isFr
                ? "Couches partagées et Docs"
                : "Shared layers and Docs"}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5"><EcosystemLayerMark layer="core" size="lg" /></div>
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5"><EcosystemLayerMark layer="mind" size="lg" /></div>
            <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-5"><DocsMark size="lg" /></div>
          </div>
        </section>

        <section className="mt-6 rounded-[28px] bg-[var(--color-brand-navy)] p-6 sm:p-8">
          <h2 className="text-xl font-black text-white">
            {isEs ? "Tratamiento inverso" : isFr ? "Traitement inversé" : "Inverse treatment"}
          </h2>
          <div className="mt-6 flex flex-wrap items-center gap-8">
            <MasterMark inverse size="lg" />
            {products.map((product) => <ProductMark key={product} product={product} inverse />)}
            <DocsMark inverse />
            <EcosystemLayerMark layer="core" inverse />
            <EcosystemLayerMark layer="mind" inverse />
          </div>
        </section>

        <div className="mt-6">
          <RelatedExperiences
            eyebrow={
              isEs
                ? "EXPERIENCIAS LUREXA RELACIONADAS"
                : isFr
                  ? "EXPÉRIENCES LUREXA ASSOCIÉES"
                  : "RELATED LUREXA EXPERIENCES"
            }
            title={
              isEs
                ? "Sigue avanzando por el ecosistema."
                : isFr
                  ? "Continuez à explorer l'écosystème."
                  : "Keep moving through the ecosystem."
            }
            description={
              isEs
                ? "Tu identidad Lurexa conecta aprendizaje, crecimiento profesional, inteligencia y herramientas compartidas."
                : isFr
                  ? "Votre identité Lurexa relie apprentissage, développement professionnel, intelligence et outils partagés."
                  : "Your Lurexa identity connects learning, professional growth, intelligence, and shared tools without making you start over."
            }
            items={[
              {
                kind: "learn",
                title: "Lurexa Learn",
                description: isEs
                  ? "Experiencia actual para estudiantes."
                  : isFr
                    ? "Expérience actuelle pour les apprenants."
                    : "Current learner experience.",
                href: "#",
                cta: isEs ? "Explorar" : isFr ? "Explorer" : "Explore",
              },
              {
                kind: "teach-community",
                title: isEs ? "Comunidad Teach" : isFr ? "Communauté Teach" : "Teach Community",
                description: isEs
                  ? "Colaboración profesional exclusiva para educadores dentro de Lurexa Teach."
                  : isFr
                    ? "Collaboration professionnelle réservée aux éducateurs dans Lurexa Teach."
                    : "Educator-only professional collaboration inside Lurexa Teach.",
                href: "#",
                cta: isEs ? "Explorar" : isFr ? "Explorer" : "Explore",
              },
              {
                kind: "docs",
                title: "Lurexa Docs",
                description: isEs
                  ? "Documentación oficial del ecosistema."
                  : isFr
                    ? "Documentation canonique de l'écosystème."
                    : "Canonical ecosystem documentation.",
                href: "#",
                cta: isEs ? "Explorar" : isFr ? "Explorer" : "Explore",
              },
            ]}
          />
        </div>

        <section className="mt-6 rounded-[28px] border border-dashed border-[var(--lx-border)] bg-[var(--lx-canvas)] p-6 sm:p-8">
          <h2 className="text-xl font-black text-[var(--lx-ink)]">
            {isEs ? "Conceptos futuros" : isFr ? "Concepts futurs" : "Future concepts"}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--lx-muted)]">
            {isEs ? (
              <>Los conceptos futuros permanecen como recursos fuente en <code>packages/ui/brand/concepts</code>. Intencionalmente no se exponen en tipos de productos activos hasta su activación.</>
            ) : isFr ? (
              <>Les concepts futurs restent des ressources sources dans <code>packages/ui/brand/concepts</code>. Ils ne sont volontairement pas exposés dans les types produits actifs avant activation.</>
            ) : (
              <>Future-concept marks remain source assets under <code>packages/ui/brand/concepts</code>. They are intentionally not rendered through current-product runtime types until activation.</>
            )}
          </p>
        </section>
      </main>
    </DocsShell>
  );
}
