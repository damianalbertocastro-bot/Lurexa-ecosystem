import type { NextConfig } from "next";
import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";
import { loadWranglerPublicEnv } from "@lurexa/config/wrangler-public-env";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: loadWranglerPublicEnv(),
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  reactStrictMode: true,
  transpilePackages: [
    "@lurexa/ui",
    "@lurexa/i18n",
    "@lurexa/tokens",
    "@lurexa/types",
    "@lurexa/utils",
    "@lurexa/backend",
    "@lurexa/config",
  ],
  async headers() {
    return createLurexaSecurityHeaders();
  },
};

export default nextConfig;
