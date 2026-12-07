import { createLurexaSecurityHeaders } from "@lurexa/config/security-headers";

/** @type {import('next').NextConfig} */
const nextConfig = {
    poweredByHeader: false,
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

