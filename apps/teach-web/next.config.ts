import type { NextConfig } from "next";
import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  transpilePackages: ["@lurexa/ui", "@lurexa/i18n"],
  async headers() {
    return createLurexaSecurityHeaders({ allowPaddle: true });
  },
};

export default nextConfig;
