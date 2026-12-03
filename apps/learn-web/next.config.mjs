import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  transpilePackages: [
    '@lurexa/types',
    '@lurexa/ui',
    '@lurexa/backend',
    '@lurexa/sdk',
    '@lurexa/i18n',
  ],
  reactStrictMode: true,
  async headers() {
    return createLurexaSecurityHeaders({ allowMicrophone: true, allowStripe: true });
  },
};

export default nextConfig;
