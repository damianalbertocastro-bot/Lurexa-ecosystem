import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicDomain?: string;
}

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET_NAME || "lurexa-media-prod";
  const publicDomain = process.env.R2_PUBLIC_DOMAIN || process.env.CLOUDFLARE_R2_PUBLIC_DOMAIN;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicDomain: publicDomain?.replace(/\/+$/, ""),
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

let cachedS3Client: S3Client | null = null;
let cachedClientAccountId: string | null = null;

export function getR2Client(): S3Client {
  const config = getR2Config();
  if (!config) {
    throw new Error(
      "Cloudflare R2 is not configured. Required environment variables: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY."
    );
  }

  if (cachedS3Client && cachedClientAccountId === config.accountId) {
    return cachedS3Client;
  }

  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
  cachedS3Client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedClientAccountId = config.accountId;

  return cachedS3Client;
}

export interface PresignedUploadOptions {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
  metadata?: Record<string, string>;
}

export async function createR2PresignedUploadUrl(
  options: PresignedUploadOptions
): Promise<{ uploadUrl: string; key: string; expiresInSeconds: number; headers: Record<string, string> }> {
  const config = getR2Config();
  if (!config) {
    throw new Error("Cannot generate R2 presigned URL: R2 credentials missing.");
  }

  const client = getR2Client();
  const expiresInSeconds = options.expiresInSeconds || 900; // Default 15 mins

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: options.key,
    ContentType: options.contentType,
    Metadata: options.metadata,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });

  return {
    uploadUrl,
    key: options.key,
    expiresInSeconds,
    headers: {
      "Content-Type": options.contentType,
    },
  };
}

export async function createR2PresignedDownloadUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const config = getR2Config();
  if (!config) {
    throw new Error("Cannot generate R2 download URL: R2 credentials missing.");
  }

  // If a public domain or CDN URL is configured, return the zero-egress direct URL
  if (config.publicDomain) {
    return `${config.publicDomain}/${key}`;
  }

  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function verifyR2ObjectExists(key: string): Promise<boolean> {
  const config = getR2Config();
  if (!config) return false;

  try {
    const client = getR2Client();
    const command = new HeadObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    });
    await client.send(command);
    return true;
  } catch {
    return false;
  }
}

export async function uploadBufferToR2(
  key: string,
  bytes: Buffer,
  contentType: string,
  metadata?: Record<string, string>
): Promise<{ key: string; byteLength: number }> {
  const config = getR2Config();
  if (!config) {
    throw new Error("Cannot upload to R2: R2 credentials missing.");
  }

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    Body: bytes,
    ContentType: contentType,
    Metadata: metadata,
  });

  await client.send(command);
  return { key, byteLength: bytes.length };
}

export interface CloudflareR2ObjectResult {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

export interface CloudflareR2BucketBinding {
  get(key: string): Promise<CloudflareR2ObjectResult | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
}

const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

function resolveMediaR2Binding(explicit?: CloudflareR2BucketBinding): CloudflareR2BucketBinding | null {
  if (explicit) return explicit;
  const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[
    CLOUDFLARE_CONTEXT_SYMBOL
  ];
  const candidate = ctx?.env?.LUREXA_MEDIA_R2_BUCKET;
  if (
    candidate
    && typeof (candidate as CloudflareR2BucketBinding).get === "function"
    && typeof (candidate as CloudflareR2BucketBinding).put === "function"
  ) {
    return candidate as CloudflareR2BucketBinding;
  }
  return null;
}

export async function getCachedObjectFromR2(
  key: string,
  options?: { r2Bucket?: CloudflareR2BucketBinding },
): Promise<{ bytes: Uint8Array; contentType?: string } | null> {
  const bucket = resolveMediaR2Binding(options?.r2Bucket);
  if (bucket) {
    try {
      const obj = await bucket.get(key);
      if (!obj) return null;
      const buf = await obj.arrayBuffer();
      return { bytes: new Uint8Array(buf), contentType: obj.httpMetadata?.contentType };
    } catch {
      return null;
    }
  }

  const config = getR2Config();
  if (!config) return null;

  try {
    const client = getR2Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      }),
    );
    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return { bytes, contentType: res.ContentType };
  } catch {
    return null;
  }
}

export async function putCachedObjectToR2(
  key: string,
  bytes: Uint8Array,
  contentType: string,
  options?: {
    cacheControl?: string;
    metadata?: Record<string, string>;
    r2Bucket?: CloudflareR2BucketBinding;
  },
): Promise<boolean> {
  const bucket = resolveMediaR2Binding(options?.r2Bucket);
  if (bucket) {
    try {
      await bucket.put(key, bytes, {
        httpMetadata: {
          contentType,
          ...(options?.cacheControl ? { cacheControl: options.cacheControl } : {}),
        },
        ...(options?.metadata ? { customMetadata: options.metadata } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }

  const config = getR2Config();
  if (!config) return false;

  try {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Body: bytes,
        ContentType: contentType,
        ...(options?.cacheControl ? { CacheControl: options.cacheControl } : {}),
        ...(options?.metadata ? { Metadata: options.metadata } : {}),
      }),
    );
    return true;
  } catch {
    return false;
  }
}
