import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

const useR2Cache = process.env.LUREXA_ENABLE_R2_CACHE === "true";

const config = {
  ...defineCloudflareConfig(
    useR2Cache
      ? {
          incrementalCache: r2IncrementalCache,
          enableCacheInterception: true,
        }
      : {},
  ),
  buildCommand: "next build",
  cloudflare: {
    useWorkerdCondition: false,
  },
};

export default config;
