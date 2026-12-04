import path from "node:path";
import { fileURLToPath } from "node:url";
import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  transpilePackages: ["@lurexa/ui", "@lurexa/i18n", "@lurexa/config"],
  outputFileTracingRoot: path.join(__dirname, "../.."),
  outputFileTracingIncludes: {
    "/*": ["../../Docs/**/*.md"],
  },
  async headers() {
    return createLurexaSecurityHeaders();
  },
};

export default nextConfig;
