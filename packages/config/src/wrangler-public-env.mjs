/* global process */
/**
 * Shared loader for public build-time environment variables declared in each
 * Next.js app's `wrangler.toml` (`[vars]` and optional `[env.<name>.vars]`).
 * Written as plain ESM (.mjs) with zero external dependencies so all Next.js
 * config formats (.ts, .mjs, .js) can import it directly.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const FORBIDDEN_PUBLIC_ENV_PATTERNS = Object.freeze([
  /FIREBASE_SERVICE_ACCOUNT_JSON/i,
  /GEMINI_API_KEY/i,
  /OPENROUTER_API_KEY/i,
  /ELEVENLABS_API_KEY/i,
  /STRIPE_SECRET_KEY/i,
  /STRIPE_WEBHOOK_SECRET/i,
  /SESSION_SECRET/i,
  /PRIVATE_KEY/i,
  /CLIENT_SECRET/i,
  /PADDLE_API_KEY/i,
  /PADDLE_WEBHOOK_SECRET/i,
]);

/**
 * @param {string} key
 * @returns {boolean}
 */
function isForbiddenPublicEnvKey(key) {
  return FORBIDDEN_PUBLIC_ENV_PATTERNS.some((pattern) => pattern.test(key));
}

/**
 * Parses a single- or double-quoted TOML string value, ignoring trailing `#`
 * comments outside quotes. Handles escape sequences inside double-quoted strings.
 * @param {string} rawValue
 * @returns {string | null}
 */
function parseQuotedValue(rawValue) {
  const value = rawValue.trimStart();
  if (!value) {
    return null;
  }

  const quote = value[0];
  if (quote !== '"' && quote !== "'") {
    return null;
  }

  let result = "";
  let i = 1;
  while (i < value.length) {
    const ch = value[i];
    if (quote === '"' && ch === "\\") {
      const next = value[i + 1];
      if (next === undefined) {
        return null;
      }
      if (next === '"') result += '"';
      else if (next === "\\") result += "\\";
      else if (next === "n") result += "\n";
      else if (next === "r") result += "\r";
      else if (next === "t") result += "\t";
      else result += next;
      i += 2;
      continue;
    }

    if (ch === quote) {
      const rest = value.slice(i + 1).trim();
      if (rest.length > 0 && !rest.startsWith("#")) {
        return null;
      }
      return result;
    }

    result += ch;
    i += 1;
  }

  return null;
}

/**
 * Parses ONLY allowed `NEXT_PUBLIC_*` vars from `[vars]` and (when `envName` is
 * set and not `"production"`) `[env.<envName>.vars]`.
 * @param {string} tomlContent
 * @param {string} [envName]
 * @returns {Record<string, string>}
 */
export function parseWranglerPublicVars(tomlContent, envName) {
  if (typeof tomlContent !== "string" || tomlContent.length === 0) {
    return {};
  }

  const normalizedEnv = typeof envName === "string" ? envName.trim() : "";
  const targetEnvSection =
    normalizedEnv && normalizedEnv !== "production" ? `env.${normalizedEnv}.vars` : null;

  /** @type {Record<string, string>} */
  const baseVars = {};
  /** @type {Record<string, string>} */
  const envVars = {};

  /** @type {string | null} */
  let currentSection = null;
  const lines = tomlContent.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    if (trimmed.startsWith("[[")) {
      currentSection = null;
      continue;
    }

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]\s*(?:#.*)?$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim();
      continue;
    }

    const isBaseVars = currentSection === "vars";
    const isEnvVars = targetEnvSection !== null && currentSection === targetEnvSection;
    if (!isBaseVars && !isEnvVars) {
      continue;
    }

    const kvMatch = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (!kvMatch) {
      continue;
    }

    const key = kvMatch[1];
    if (!key.startsWith("NEXT_PUBLIC_") || isForbiddenPublicEnvKey(key)) {
      continue;
    }

    const parsedValue = parseQuotedValue(kvMatch[2]);
    if (parsedValue === null) {
      continue;
    }

    if (isBaseVars) {
      baseVars[key] = parsedValue;
    } else {
      envVars[key] = parsedValue;
    }
  }

  return {
    ...baseVars,
    ...envVars,
  };
}

/**
 * Loads `NEXT_PUBLIC_*` variables from `<appDir>/wrangler.toml`, preserving any
 * non-empty overrides already present in `baseEnv` (default `process.env`).
 * @param {{ appDir?: string; envName?: string; baseEnv?: Record<string, string | undefined> }} [options]
 * @returns {Record<string, string>}
 */
export function loadWranglerPublicEnv(options = {}) {
  const baseEnv = options.baseEnv ?? process.env;
  const resolvedAppDir = options.appDir
    ? options.appDir.startsWith("file://")
      ? path.dirname(fileURLToPath(options.appDir))
      : options.appDir
    : process.cwd();

  const rawEnvName =
    options.envName ??
    baseEnv.CLOUDFLARE_ENV ??
    (baseEnv.NEXT_PUBLIC_APP_ENV === "preview" ? "preview" : undefined);
  const resolvedEnvName = typeof rawEnvName === "string" ? rawEnvName.trim() : undefined;

  const wranglerPath = path.join(resolvedAppDir, "wrangler.toml");
  if (!fs.existsSync(wranglerPath)) {
    return {};
  }

  const content = fs.readFileSync(wranglerPath, "utf8");
  const parsedVars = parseWranglerPublicVars(content, resolvedEnvName);

  /** @type {Record<string, string>} */
  const resolved = {};
  for (const [key, value] of Object.entries(parsedVars)) {
    const existing = baseEnv[key];
    if (typeof existing === "string" && existing.trim().length > 0) {
      resolved[key] = existing;
    } else {
      resolved[key] = value;
    }
  }

  return resolved;
}
