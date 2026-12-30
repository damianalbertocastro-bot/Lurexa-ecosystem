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
    "@lurexa/types",
    "@lurexa/ui",
    "@lurexa/i18n",
  ],
  async headers() {
    return createLurexaSecurityHeaders({ allowPaddle: true });
  },
};

export default nextConfig;
