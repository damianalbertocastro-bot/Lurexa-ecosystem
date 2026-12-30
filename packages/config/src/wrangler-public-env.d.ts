export interface LoadWranglerPublicEnvOptions {
  appDir?: string;
  envName?: string;
  baseEnv?: Record<string, string | undefined>;
}

export const FORBIDDEN_PUBLIC_ENV_PATTERNS: readonly RegExp[];

export function parseWranglerPublicVars(
  tomlContent: string,
  envName?: string,
): Record<string, string>;

export function loadWranglerPublicEnv(
  options?: LoadWranglerPublicEnvOptions,
): Record<string, string>;
