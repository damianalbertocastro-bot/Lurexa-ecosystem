import { SUPPORTED_LOCALE_CODES } from "@lurexa/i18n/server";
import { HomeClient } from "../components/HomeClient";

export function generateStaticParams() {
  return SUPPORTED_LOCALE_CODES.map((locale) => ({ locale }));
}

export default function LocalizedHomePage() {
  return <HomeClient />;
}
