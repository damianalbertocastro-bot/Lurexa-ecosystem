import type { Metadata } from "next";
import { buildLocaleAlternates, DEFAULT_LOCALE } from "@lurexa/i18n/server";
import type { LurexaProductId } from "@lurexa/config/product-registry";
import { HomeClient } from "./components/HomeClient";

// Canonical public product marks verified against packages/ui/brand/marks/
// (Server-only asset parity map; HomeClient renders strictly the 6 live deployed products)
export const CANONICAL_ECOSYSTEM_MARKS: Record<LurexaProductId, string> = {
  learn: "/brand/lurexa-learn.svg",
  coach: "/brand/lurexa-coach.svg",
  teach: "/brand/lurexa-teach.svg",
  admin: "/brand/lurexa-admin.svg",
  insight: "/brand/lurexa-insight.svg",
  studio: "/brand/lurexa-studio.svg",
  campus: "/brand/lurexa-campus.svg",
};

const WEB_ORIGIN = process.env.NEXT_PUBLIC_LUREXA_ECOSYSTEM_URL ?? "https://lurexa.org";

export const metadata: Metadata = {
  alternates: {
    canonical: `${WEB_ORIGIN}/${DEFAULT_LOCALE}`,
    languages: buildLocaleAlternates(WEB_ORIGIN, "/"),
  },
};

export default function HomePage() {
  return <HomeClient />;
}
