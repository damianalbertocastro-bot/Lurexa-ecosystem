import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import {
  createEdgeFirebaseAuth,
  createEdgeFirestore,
  type EdgeFirebaseAuthClient,
  type EdgeFirestoreClient,
} from "./core/firestore-edge-rest.server";

const SERVICE_ACCOUNT_ENVIRONMENT_VARIABLE = "FIREBASE_SERVICE_ACCOUNT_JSON";
const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

interface FirebaseServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

interface ValidFirebaseServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  filePath?: string;
}

function getCloudflareContextEnv(): Record<string, unknown> | undefined {
  const globalRecord = globalThis as unknown as Record<symbol, unknown>;
  const ctx = globalRecord[CLOUDFLARE_CONTEXT_SYMBOL];
  if (typeof ctx === "object" && ctx !== null && "env" in ctx) {
    const env = (ctx as { env?: unknown }).env;
    if (typeof env === "object" && env !== null) {
      return env as Record<string, unknown>;
    }
  }
  return undefined;
}

export function isCloudflareWorkersRuntime(): boolean {
  if (getCloudflareContextEnv() !== undefined) {
    return true;
  }
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    return true;
  }
  return false;
}

function stripQuotes(str?: string | null): string {
  if (!str) return "";
  const trimmed = str.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getRawServiceAccountJson(): string | null {
  const serializedServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (serializedServiceAccount) {
    return serializedServiceAccount;
  }
  const cfEnv = getCloudflareContextEnv();
  const cfSerialized =
    typeof cfEnv?.FIREBASE_SERVICE_ACCOUNT_JSON === "string"
      ? cfEnv.FIREBASE_SERVICE_ACCOUNT_JSON.trim()
      : "";
  return cfSerialized || null;
}

function parseServiceAccountContent(content: string, filePath?: string): ValidFirebaseServiceAccount | null {
  try {
    const cleaned = content.replace(/^\uFEFF/, "").trim();
    const parsed = JSON.parse(cleaned) as FirebaseServiceAccount;
    if (parsed.project_id && parsed.client_email && parsed.private_key) {
      return {
        project_id: parsed.project_id,
        client_email: parsed.client_email,
        private_key: parsed.private_key,
        ...(filePath ? { filePath } : {}),
      };
    }
  } catch {
    // safe fallback
  }
  return null;
}

function safeReadFile(filePath: string): string | null {
  try {
    if (!fs || typeof fs.existsSync !== "function" || typeof fs.readFileSync !== "function") {
      return null;
    }
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    // Gracefully handle [unenv] fs.readFileSync is not implemented yet or missing file
    return null;
  }
}

function readServiceAccount(): ValidFirebaseServiceAccount | null {
  // 1. Check direct inline JSON environment variable
  const serializedServiceAccount = getRawServiceAccountJson();
  if (serializedServiceAccount) {
    const parsed = parseServiceAccountContent(serializedServiceAccount);
    if (parsed) return parsed;
    console.warn(`Warning: ${SERVICE_ACCOUNT_ENVIRONMENT_VARIABLE} is not valid JSON; checking file candidates.`);
  }

  // 2. Check GOOGLE_APPLICATION_CREDENTIALS file path (strip quotes if present)
  const googleCredentialsPath = stripQuotes(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  if (googleCredentialsPath) {
    const fileContent = safeReadFile(googleCredentialsPath);
    if (fileContent) {
      const parsed = parseServiceAccountContent(fileContent, googleCredentialsPath);
      if (parsed) return parsed;
    }
  }

  // 3. Check FIREBASE_SERVICE_ACCOUNT_PATH if provided
  const customPath = stripQuotes(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
  if (customPath) {
    const fileContent = safeReadFile(customPath);
    if (fileContent) {
      const parsed = parseServiceAccountContent(fileContent, customPath);
      if (parsed) return parsed;
    }
  }

  // 4. Check common and dynamic file locations ascending from cwd and repo root
  const fileNames = [
    "service-account.json.json",
    "service-account.json",
    "serviceAccountKey.json",
    "firebase-service-account.json",
  ];

  const searchDirs = new Set<string>();
  let currentDir = process.cwd();
  for (let i = 0; i < 6; i++) {
    searchDirs.add(currentDir);
    try {
      const parent = path.dirname(currentDir);
      if (parent === currentDir) break;
      currentDir = parent;
    } catch {
      break;
    }
  }

  for (const dir of searchDirs) {
    for (const fileName of fileNames) {
      const candidate = path.resolve(dir, fileName);
      const fileContent = safeReadFile(candidate);
      if (fileContent) {
        const parsed = parseServiceAccountContent(fileContent, candidate);
        if (parsed) return parsed;
      }
    }

    // Also check for .env.local in parent folders (e.g. monorepo root)
    const envLocalCandidate = path.resolve(dir, ".env.local");
    const envContent = safeReadFile(envLocalCandidate);
    if (envContent) {
      const match = envContent.match(/FIREBASE_SERVICE_ACCOUNT_JSON\s*=\s*(['"])([\s\S]*?)\1/);
      if (match && match[2]) {
        const parsed = parseServiceAccountContent(match[2]);
        if (parsed) return parsed;
      }
    }
  }

  // 6. Check discrete individual environment variables
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey,
    };
  }

  return null;
}

function getProjectId(serviceAccount: ValidFirebaseServiceAccount | null): string {
  return serviceAccount?.project_id
    ?? process.env.FIREBASE_PROJECT_ID
    ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    ?? process.env.GCLOUD_PROJECT
    ?? "lurexa-app";
}

/**
 * Returns the Firebase Admin app used exclusively by trusted server-side Core
 * operations. Do not import this module from browser code or the root backend
 * barrel export.
 */
const CORE_ADMIN_APP_NAME = "lurexa-core-admin";

export function getFirebaseAdminApp(): App {
  const serviceAccount = readServiceAccount();
  const existingApp = getApps().find((a) => a.name === CORE_ADMIN_APP_NAME)
    ?? (serviceAccount ? null : getApps()[0]);

  if (serviceAccount) {
    // Keep environment aligned so Google Cloud SDKs and google-auth-library
    // can authenticate without ADC ("Could not load the default credentials") errors.
    // Only set GOOGLE_APPLICATION_CREDENTIALS if it is a readable file on the current filesystem.
    if (serviceAccount.filePath && safeReadFile(serviceAccount.filePath)) {
      process.env.GOOGLE_APPLICATION_CREDENTIALS = serviceAccount.filePath;
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS && !safeReadFile(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
      // In Cloudflare Workers / unenv or edge environments, an unreadable local file path
      // causes google-auth-library to throw "[unenv] fs.readFileSync is not implemented yet!".
      // Delete the unreadable path to prevent ADC poisoning.
      delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    }

    if (!process.env.GCLOUD_PROJECT) {
      process.env.GCLOUD_PROJECT = serviceAccount.project_id;
    }
    if (!process.env.FIREBASE_PROJECT_ID) {
      process.env.FIREBASE_PROJECT_ID = serviceAccount.project_id;
    }

    if (existingApp) {
      return existingApp;
    }

    return initializeApp(
      {
        credential: cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
        }),
        projectId: serviceAccount.project_id,
      },
      CORE_ADMIN_APP_NAME,
    );
  }

  // If no service account was resolved and GOOGLE_APPLICATION_CREDENTIALS points to an unreadable path, clean it up
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS && !safeReadFile(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  }

  if (existingApp) return existingApp;

  const projectId = getProjectId(serviceAccount);
  const isFirestoreEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  if (isFirestoreEmulator || process.env.NODE_ENV !== "production") {
    return initializeApp({ projectId });
  }

  throw new Error(
    `${SERVICE_ACCOUNT_ENVIRONMENT_VARIABLE} must be configured for trusted Firebase Admin operations outside the Firestore Emulator.`,
  );
}

let edgeFirestoreCache: { key: string; client: EdgeFirestoreClient } | null = null;
let edgeAuthCache: { key: string; client: EdgeFirebaseAuthClient } | null = null;

function requireEdgeServiceAccount(): ValidFirebaseServiceAccount {
  const serviceAccount = readServiceAccount();
  if (!serviceAccount) {
    throw new Error(
      `${SERVICE_ACCOUNT_ENVIRONMENT_VARIABLE} must be configured for trusted Firebase Admin operations outside the Firestore Emulator.`,
    );
  }
  return serviceAccount;
}

export function getServerFirestore(): Firestore {
  if (isCloudflareWorkersRuntime() && !process.env.FIRESTORE_EMULATOR_HOST) {
    const serviceAccount = requireEdgeServiceAccount();
    const cacheKey = `${serviceAccount.project_id}:${serviceAccount.client_email}:${serviceAccount.private_key.length}`;
    if (!edgeFirestoreCache || edgeFirestoreCache.key !== cacheKey) {
      edgeFirestoreCache = {
        key: cacheKey,
        client: createEdgeFirestore(serviceAccount),
      };
    }
    return edgeFirestoreCache.client as unknown as Firestore;
  }
  return getFirestore(getFirebaseAdminApp());
}

export function getServerFirebaseAuth(): Auth {
  // eslint-disable-next-line turbo/no-undeclared-env-vars
  if (isCloudflareWorkersRuntime() && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    const serviceAccount = requireEdgeServiceAccount();
    const cacheKey = `${serviceAccount.project_id}:${serviceAccount.client_email}:${serviceAccount.private_key.length}`;
    if (!edgeAuthCache || edgeAuthCache.key !== cacheKey) {
      edgeAuthCache = {
        key: cacheKey,
        client: createEdgeFirebaseAuth(serviceAccount),
      };
    }
    return edgeAuthCache.client as unknown as Auth;
  }
  return getAuth(getFirebaseAdminApp());
}

export function getServerStorageBucket() {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET ?? process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!bucketName) {
    throw new Error("FIREBASE_STORAGE_BUCKET must be configured for trusted spoken-evidence storage.");
  }
  return getStorage(getFirebaseAdminApp()).bucket(bucketName);
}
