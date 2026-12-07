import type { NextConfig } from "next";
import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  transpilePackages: [
    "@lurexa/backend",
    "@lurexa/config",
    "@lurexa/i18n",
    "@lurexa/tokens",
    "@lurexa/types",
    "@lurexa/ui",
    "@lurexa/utils",
  ],
  reactStrictMode: true,
  async headers() {
    return createLurexaSecurityHeaders({ allowMicrophone: true, allowGeminiLiveWs: true, allowStripe: true });
  },
};

export default nextConfig;
