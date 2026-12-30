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
    return createLurexaSecurityHeaders({ allowMicrophone: true, allowGeminiLiveWs: true, allowPaddle: true });
  },
};

export default nextConfig;
