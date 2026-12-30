import path from "node:path";
import { fileURLToPath } from "node:url";
import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";
import { loadWranglerPublicEnv } from "@lurexa/config/wrangler-public-env";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  env: loadWranglerPublicEnv({ appDir: __dirname }),
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["sharp"],
  transpilePackages: ["@lurexa/ui", "@lurexa/i18n", "@lurexa/config"],
  outputFileTracingRoot: path.join(__dirname, "../.."),
  async headers() {
    return createLurexaSecurityHeaders();
  },
};

export default nextConfig;
