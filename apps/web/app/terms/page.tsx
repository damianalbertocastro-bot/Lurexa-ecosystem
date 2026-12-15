import type { Metadata } from "next";
import { LegalPolicyView } from "../components/LegalPolicyView";
import { LEGAL_OPERATOR, getLegalAddress } from "../../lib/legal-policies";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Official Terms of Service for Lurexa Learning Technologies (Damian Alberto Castro Castro), covering all Lurexa apps, Paddle Merchant of Record billing, DR bank transfers, and live coaching.",
  alternates: {
    canonical: `${WEB_ORIGIN}/terms`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: LEGAL_OPERATOR.brandName,
    title: "Terms of Service | Lurexa Learning Technologies",
    description:
      "Binding Terms of Service for lurexa.org, learn.lurexa.org, coach.lurexa.org, teach.lurexa.org, and all Lurexa ecosystem applications.",
    url: `${WEB_ORIGIN}/terms`,
  },
};

export default function TermsOfServicePage() {
  return (
    <LegalPolicyView
      slug="terms"
      legalAddressEn={getLegalAddress("en")}
      legalAddressEs={getLegalAddress("es")}
    />
  );
}
