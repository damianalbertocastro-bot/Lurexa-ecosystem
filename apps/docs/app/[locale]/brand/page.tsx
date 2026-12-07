import type { Metadata } from "next";
import { SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";
import BrandIdentityPage from "../../brand/page";

export const metadata: Metadata = {
  title: "Brand Identity",
  robots: { index: false, follow: true },
};

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.map((locale) => ({ locale }));
}

export default BrandIdentityPage;
