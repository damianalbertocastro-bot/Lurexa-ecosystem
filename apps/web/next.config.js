import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";
import { loadWranglerPublicEnv } from "@lurexa/config/wrangler-public-env";

/** @type {import('next').NextConfig} */
const nextConfig = {
    poweredByHeader: false,
    env: loadWranglerPublicEnv({ appDir: import.meta.url }),
    images: {
        unoptimized: true,
    },
    transpilePackages: [
        "@lurexa/ui",
        "@lurexa/i18n",
        "@lurexa/tokens",
        "@lurexa/config",
    ],
    async headers() {
        return createLurexaSecurityHeaders();
    },
};

export default nextConfig;

