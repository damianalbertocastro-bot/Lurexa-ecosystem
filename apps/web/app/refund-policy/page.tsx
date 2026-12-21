import type { Metadata } from "next";
import { LegalPolicyView } from "../components/LegalPolicyView";
import { LEGAL_OPERATOR, getLegalAddress } from "../../lib/legal-policies";

const WEB_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Official Refund & Cancellation Policy for Lurexa Learning Technologies, covering Paddle.com Merchant of Record orders, DR bank transfers (Law No. 358-05), and live coaching sessions.",
  alternates: {
    canonical: `${WEB_ORIGIN}/refund-policy`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: LEGAL_OPERATOR.brandName,
    title: "Refund & Cancellation Policy | Lurexa Learning Technologies",
    description:
      "Paddle.com Global Refund Policy alignment, Dominican Republic bank transfer guarantee, and 24-hour live coaching cancellation policy.",
    url: `${WEB_ORIGIN}/refund-policy`,
  },
};

export default function RefundPolicyPage() {
  return (
    <LegalPolicyView
      slug="refund-policy"
      legalAddressEn={getLegalAddress("en")}
      legalAddressEs={getLegalAddress("es")}
    />
  );
}
