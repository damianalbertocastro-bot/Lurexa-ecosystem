import type { Metadata } from "next";
import { getEcosystemUrl } from "@lurexa/config/domains";
import { LegalFooter } from "@lurexa/ui/LegalFooter";
import { PricingCards } from "../components/PricingCards";
import { PricingPageClient } from "./PricingPageClient";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Plans & Pricing — Lurexa English Learning Ecosystem",
  description:
    "Transparent plans for Lurexa Learn (144 authored CEFR A1–C2 lessons), Lurexa Coach (48 speaking packs), Lurexa Teach (6 educator PD courses), and institutional deployments combining Learn, Coach, Teach, Studio, Insight, and Admin.",
  alternates: {
    canonical: `${WEB_ORIGIN}/pricing`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: "Lurexa Learning Technologies",
    title: "Plans & Pricing | Lurexa Learning Technologies",
    description:
      "Compare learner, educator, and institutional plans across the Lurexa English learning ecosystem connecting Learn, Coach, Teach, Studio, Insight, and Admin.",
    url: `${WEB_ORIGIN}/pricing`,
  },
};

export default function PublicPricingPage() {
  const learnUrl = getEcosystemUrl("learn");
  const coachUrl = process.env.NEXT_PUBLIC_LUREXA_COACH_URL ?? getEcosystemUrl("coach");
  const teachUrl = getEcosystemUrl("teach");

  return (
    <PricingPageClient
      learnUrl={learnUrl}
      teachUrl={teachUrl}
      pricingCards={<PricingCards learnUrl={learnUrl} coachUrl={coachUrl} teachUrl={teachUrl} />}
      legalFooter={<LegalFooter variant="inline" isRootDomain />}
    />
  );
}
