import type { MetadataRoute } from "next";

const DOCS_ORIGIN = (process.env.NEXT_PUBLIC_LUREXA_DOCS_URL ?? "https://docs.lurexa.org").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap: `${DOCS_ORIGIN}/sitemap.xml`,
  };
}
