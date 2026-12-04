import { SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";
import BrandIdentityPage from "../../brand/page";

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.map((locale) => ({ locale }));
}

export default BrandIdentityPage;
