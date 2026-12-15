import type { Metadata } from "next";
import { LegalPolicyView } from "../components/LegalPolicyView";
import { LEGAL_OPERATOR, getLegalAddress } from "../../lib/legal-policies";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Official Privacy Policy for Lurexa Learning Technologies (Damian Alberto Castro Castro), aligned with Dominican Republic Law No. 172-13, COPPA, and ARCO data-subject rights.",
  alternates: {
    canonical: `${WEB_ORIGIN}/privacy`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: LEGAL_OPERATOR.brandName,
    title: "Privacy Policy | Lurexa Learning Technologies",
    description:
      "How Lurexa protects learner identity, learning records, spoken voice recordings, educator schedules, and ARCO privacy rights.",
    url: `${WEB_ORIGIN}/privacy`,
  },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPolicyView
      slug="privacy"
      legalAddressEn={getLegalAddress("en")}
      legalAddressEs={getLegalAddress("es")}
    />
  );
}
