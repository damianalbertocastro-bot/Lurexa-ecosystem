import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";
import { loadWranglerPublicEnv } from "@lurexa/config/wrangler-public-env";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  env: loadWranglerPublicEnv({ appDir: import.meta.url }),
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
    return createLurexaSecurityHeaders({ allowMicrophone: true, allowPaddle: true });
  },
};

export default nextConfig;
