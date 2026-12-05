import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";

const disableR2Cache = process.env.LUREXA_DISABLE_R2_CACHE === "true";

const config = {
  ...defineCloudflareConfig(
    disableR2Cache
      ? {}
      : {
          incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
          enableCacheInterception: true,
        },
  ),
  buildCommand: "next build",
  cloudflare: {
    useWorkerdCondition: false,
  },
};

export default config;
