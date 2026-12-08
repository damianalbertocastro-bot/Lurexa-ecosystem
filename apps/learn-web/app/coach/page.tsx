import { redirect } from "next/navigation";
import { resolveLurexaPublicUrls } from "@lurexa/config/product-urls";

const SAFE_PACK_ID = /^[a-z0-9-]{3,80}$/;
const SAFE_L1_CODES = new Set(["es-DO", "es-PR", "es-MX", "es-CO"]);
const SAFE_ACCENTS = new Set(["en-US", "en-GB", "en-AU", "en-IN"]);

export default async function LegacyCoachPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const bridge = typeof params.bridge === "string" ? params.bridge.trim() : undefined;
  const packId = typeof params.packId === "string" ? params.packId.trim() : undefined;
  const l1 = typeof params.l1 === "string" ? params.l1.trim() : undefined;
  const accent = typeof params.accent === "string" ? params.accent.trim() : undefined;

  const target = new URL("/practice", resolveLurexaPublicUrls().coach);
  if (bridge && bridge.length <= 128) target.searchParams.set("bridge", bridge);
  if (packId && SAFE_PACK_ID.test(packId)) target.searchParams.set("packId", packId);
  if (l1 && SAFE_L1_CODES.has(l1)) target.searchParams.set("l1", l1);
  if (accent && SAFE_ACCENTS.has(accent)) target.searchParams.set("accent", accent);
  redirect(target.toString());
}
