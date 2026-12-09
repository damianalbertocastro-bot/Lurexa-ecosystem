import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  reactStrictMode: true,
  transpilePackages: [
    "@lurexa/ui",
    "@lurexa/i18n",
    "@lurexa/types",
    "@lurexa/backend",
    "@lurexa/sdk",
  ],
  async headers() {
    return createLurexaSecurityHeaders({ allowPaddle: true });
  },
};

export default nextConfig;
