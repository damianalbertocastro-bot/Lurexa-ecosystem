import { nextJsConfig } from "@lurexa/eslint-config/next-js";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextJsConfig,
  {
    ignores: [".open-next/**", ".wrangler/**", "lib/generated-docs.mjs"],
  },
];
