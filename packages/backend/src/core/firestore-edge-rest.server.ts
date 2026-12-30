import { FieldValue } from "firebase-admin/firestore";

export interface EdgeServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface EdgeFetchLike {
  (input: string, init?: RequestInit): Promise<Response>;
}

type FirestorePrimitiveValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { bytesValue: string }
  | { referenceValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export type FirestoreRestValue = FirestorePrimitiveValue;

interface RestDocument {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
  createTime?: string;
  updateTime?: string;
}

interface FieldTransform {
  fieldPath: string;
  setToServerValue?: "REQUEST_TIME";
  increment?: FirestoreRestValue;
  appendMissingElements?: { values: FirestoreRestValue[] };
  removeAllFromArray?: { values: FirestoreRestValue[] };
}

export interface RestWrite {
  update?: {
    name: string;
    fields: Record<string, FirestoreRestValue>;
  };
  delete?: string;
  updateMask?: {
    fieldPaths: string[];
  };
  updateTransforms?: FieldTransform[];
  currentDocument?: {
    exists: boolean;
  };
}

interface CachedOAuthToken {
  accessToken: string;
  expiresAtMs: number;
}

interface CachedJwks {
  keys: Map<string, CryptoKey>;
  fetchedAtMs: number;
  expiresAtMs: number;
}

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/datastore",
  "https://www.googleapis.com/auth/identitytoolkit",
  "https://www.googleapis.com/auth/firebase",
].join(" ");
const GOOGLE_SECURETOKEN_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const oauthTokenCache = new Map<string, CachedOAuthToken>();
const signingKeyCache = new Map<string, CryptoKey>();
let cachedJwks: CachedJwks | null = null;

// Minification-safe sentinel prototypes captured directly from firebase-admin FieldValue instances
const SERVER_TIMESTAMP_SENTINEL = FieldValue.serverTimestamp();
const DELETE_SENTINEL = FieldValue.delete();
const INCREMENT_PROTO = Object.getPrototypeOf(FieldValue.increment(0)) as object;
const ARRAY_UNION_PROTO = Object.getPrototypeOf(FieldValue.arrayUnion("")) as object;
const ARRAY_REMOVE_PROTO = Object.getPrototypeOf(FieldValue.arrayRemove("")) as object;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isServerTimestampSentinel(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { isEqual?: unknown };
  if (typeof candidate.isEqual === "function") {
    try {
      return Boolean((SERVER_TIMESTAMP_SENTINEL as { isEqual(other: unknown): boolean }).isEqual(value));
    } catch {
      return false;
    }
  }
  return false;
}

function isDeleteSentinel(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { isEqual?: unknown };
  if (typeof candidate.isEqual === "function") {
    try {
      return Boolean((DELETE_SENTINEL as { isEqual(other: unknown): boolean }).isEqual(value));
    } catch {
      return false;
    }
  }
  return false;
}

function getIncrementOperand(value: unknown): { matched: true; operand: number } | { matched: false } {
  if (!value || typeof value !== "object") return { matched: false };
  if (Object.getPrototypeOf(value) === INCREMENT_PROTO) {
    const operand = (value as { operand?: unknown }).operand;
    if (typeof operand === "number" && Number.isFinite(operand)) {
      return { matched: true, operand };
    }
  }
  return { matched: false };
}

function getArrayUnionElements(value: unknown): { matched: true; elements: unknown[] } | { matched: false } {
  if (!value || typeof value !== "object") return { matched: false };
  if (Object.getPrototypeOf(value) === ARRAY_UNION_PROTO) {
    const elements = (value as { elements?: unknown }).elements;
    if (Array.isArray(elements)) {
      return { matched: true, elements };
    }
  }
  return { matched: false };
}

function getArrayRemoveElements(value: unknown): { matched: true; elements: unknown[] } | { matched: false } {
  if (!value || typeof value !== "object") return { matched: false };
  if (Object.getPrototypeOf(value) === ARRAY_REMOVE_PROTO) {
    const elements = (value as { elements?: unknown }).elements;
    if (Array.isArray(elements)) {
      return { matched: true, elements };
    }
  }
  return { matched: false };
}

function isTimestampLike(value: unknown): value is { toDate(): Date } {
  return (
    typeof value === "object"
    && value !== null
    && typeof (value as { toDate?: unknown }).toDate === "function"
  );
}

function isBytesLike(value: unknown): value is Uint8Array {
  return value instanceof Uint8Array;
}

function utf8ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const view = new Uint8Array(buffer);
  view.set(encoded);
  return view;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  if (!input || !BASE64URL_PATTERN.test(input)) {
    throw new Error("Invalid base64url encoding.");
  }
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  return base64ToBytes(padded);
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = base64UrlToBytes(segment);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

function formatFieldPathSegment(segment: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(segment)) {
    return segment;
  }
  const escaped = segment.replace(/\\/g, "\\\\").replace(/`/g, "\\`");
  return `\`${escaped}\``;
}

function formatFieldPath(segments: readonly string[]): string {
  return segments.map(formatFieldPathSegment).join(".");
}

function parseFieldPathString(fieldPath: string): string[] {
  return fieldPath.split(".").map((s) => s.trim()).filter(Boolean);
}

function randomFirestoreId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);
  globalThis.crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < bytes.length; i += 1) {
    id += chars[bytes[i]! % chars.length];
  }
  return id;
}

function docNameToPath(fullName: string): string {
  const marker = "/documents/";
  const idx = fullName.indexOf(marker);
  return idx >= 0 ? fullName.slice(idx + marker.length) : fullName;
}

function encodeError(code: string, message: string): Error {
  const err = new Error(message) as Error & { code?: string };
  err.code = code;
  return err;
}

async function importServiceAccountKey(serviceAccount: EdgeServiceAccount): Promise<CryptoKey> {
  const cacheKey = `${serviceAccount.project_id}:${serviceAccount.client_email}:${serviceAccount.private_key.length}`;
  const cached = signingKeyCache.get(cacheKey);
  if (cached) return cached;

  const pem = serviceAccount.private_key.replace(/\\n/g, "\n");
  const stripped = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const derBytes = base64ToBytes(stripped);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "pkcs8",
    derBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  signingKeyCache.set(cacheKey, cryptoKey);
  return cryptoKey;
}

export async function getGoogleAccessToken(
  serviceAccount: EdgeServiceAccount,
  fetchImpl: EdgeFetchLike = fetch,
): Promise<string> {
  const cacheKey = `${serviceAccount.project_id}:${serviceAccount.client_email}`;
  const cached = oauthTokenCache.get(cacheKey);
  const nowMs = Date.now();
  if (cached && cached.expiresAtMs - 180_000 > nowMs) {
    return cached.accessToken;
  }

  const nowSeconds = Math.floor(nowMs / 1_000);
  const headerSegment = bytesToBase64Url(utf8ToBytes(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claimSegment = bytesToBase64Url(
    utf8ToBytes(
      JSON.stringify({
        iss: serviceAccount.client_email,
        scope: GOOGLE_OAUTH_SCOPES,
        aud: GOOGLE_TOKEN_URL,
        iat: nowSeconds,
        exp: nowSeconds + 3_600,
      }),
    ),
  );
  const signingInput = utf8ToBytes(`${headerSegment}.${claimSegment}`);
  const privateKey = await importServiceAccountKey(serviceAccount);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    { name: "RSASSA-PKCS1-v1_5" },
    privateKey,
    signingInput,
  );
  const assertion = `${headerSegment}.${claimSegment}.${bytesToBase64Url(new Uint8Array(signatureBuffer))}`;

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });
  const response = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const json = (await response.json().catch(() => ({}))) as {
    access_token?: unknown;
    expires_in?: unknown;
    error_description?: unknown;
    error?: unknown;
  };
  if (!response.ok || typeof json.access_token !== "string") {
    const detail =
      typeof json.error_description === "string"
        ? json.error_description
        : typeof json.error === "string"
          ? json.error
          : `HTTP ${response.status}`;
    throw new Error(`Failed to mint Google OAuth2 access token: ${detail}`);
  }

  const expiresInSeconds = typeof json.expires_in === "number" && json.expires_in > 0 ? json.expires_in : 3_600;
  oauthTokenCache.set(cacheKey, {
    accessToken: json.access_token,
    expiresAtMs: nowMs + expiresInSeconds * 1_000,
  });
  return json.access_token;
}

export function encodeFirestoreValue(value: unknown): FirestoreRestValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === "boolean") {
    return { booleanValue: value };
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return { nullValue: null };
    }
    if (Number.isInteger(value) && Number.isSafeInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === "bigint") {
    return { integerValue: value.toString() };
  }
  if (typeof value === "string") {
    return { stringValue: value };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (isTimestampLike(value)) {
    return { timestampValue: value.toDate().toISOString() };
  }
  if (isBytesLike(value)) {
    return { bytesValue: bytesToBase64(value) };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value
          .filter((item) => item !== undefined)
          .map((item) => encodeFirestoreValue(item)),
      },
    };
  }
  if (isRecord(value)) {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function decodeFirestoreValue(value: FirestoreRestValue): unknown {
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number.parseInt(value.integerValue, 10);
  if ("doubleValue" in value) return value.doubleValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("stringValue" in value) return value.stringValue;
  if ("bytesValue" in value) return base64ToBytes(value.bytesValue);
  if ("referenceValue" in value) return docNameToPath(value.referenceValue);
  if ("arrayValue" in value) {
    return (value.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ("mapValue" in value) {
    const out: Record<string, unknown> = {};
    const fields = value.mapValue.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeRestDocumentFields(doc: RestDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fields = doc.fields ?? {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function setNestedField(
  target: Record<string, FirestoreRestValue>,
  segments: readonly string[],
  encoded: FirestoreRestValue,
): void {
  if (segments.length === 0) return;
  if (segments.length === 1) {
    target[segments[0]!] = encoded;
    return;
  }
  const head = segments[0]!;
  const existing = target[head];
  let nextFields: Record<string, FirestoreRestValue>;
  if (existing && "mapValue" in existing) {
    existing.mapValue.fields ??= {};
    nextFields = existing.mapValue.fields;
  } else {
    nextFields = {};
    target[head] = { mapValue: { fields: nextFields } };
  }
  setNestedField(nextFields, segments.slice(1), encoded);
}

function collectWriteFields(
  input: Record<string, unknown>,
  options: {
    baseSegments: string[];
    dotPaths: boolean;
    merge: boolean;
    fieldsOut: Record<string, FirestoreRestValue>;
    maskOut: Set<string>;
    transformsOut: FieldTransform[];
  },
): void {
  for (const [rawKey, val] of Object.entries(input)) {
    if (val === undefined) continue;
    const keySegments = options.dotPaths ? parseFieldPathString(rawKey) : [rawKey];
    if (keySegments.length === 0) continue;
    const fullSegments = [...options.baseSegments, ...keySegments];
    const fieldPath = formatFieldPath(fullSegments);

    if (isServerTimestampSentinel(val)) {
      options.transformsOut.push({ fieldPath, setToServerValue: "REQUEST_TIME" });
      continue;
    }
    if (isDeleteSentinel(val)) {
      options.maskOut.add(fieldPath);
      continue;
    }
    const inc = getIncrementOperand(val);
    if (inc.matched) {
      options.transformsOut.push({ fieldPath, increment: encodeFirestoreValue(inc.operand) });
      continue;
    }
    const union = getArrayUnionElements(val);
    if (union.matched) {
      options.transformsOut.push({
        fieldPath,
        appendMissingElements: {
          values: union.elements.filter((el) => el !== undefined).map((el) => encodeFirestoreValue(el)),
        },
      });
      continue;
    }
    const remove = getArrayRemoveElements(val);
    if (remove.matched) {
      options.transformsOut.push({
        fieldPath,
        removeAllFromArray: {
          values: remove.elements.filter((el) => el !== undefined).map((el) => encodeFirestoreValue(el)),
        },
      });
      continue;
    }

    if (isRecord(val) && !Array.isArray(val) && !isTimestampLike(val) && !(val instanceof Date)) {
      const entries = Object.entries(val).filter(([, v]) => v !== undefined);
      if (entries.length === 0) {
        setNestedField(options.fieldsOut, fullSegments, { mapValue: {} });
        options.maskOut.add(fieldPath);
        continue;
      }
      if (options.merge) {
        collectWriteFields(val, {
          ...options,
          baseSegments: fullSegments,
          dotPaths: false,
        });
      } else {
        // Non-merge set or update: still recurse so nested FieldValue sentinels become transforms
        const nestedFields: Record<string, FirestoreRestValue> = {};
        const nestedMask = new Set<string>();
        const prevTransformsLen = options.transformsOut.length;
        collectWriteFields(val, {
          ...options,
          baseSegments: fullSegments,
          dotPaths: false,
          merge: false,
          fieldsOut: options.fieldsOut,
          maskOut: nestedMask,
        });
        void nestedFields;
        if (options.dotPaths) {
          // For update(), setting a whole map replaces the map if no nested transforms were emitted
          if (options.transformsOut.length === prevTransformsLen && nestedMask.size > 0) {
            options.maskOut.add(fieldPath);
          } else {
            for (const m of nestedMask) options.maskOut.add(m);
          }
        } else {
          for (const m of nestedMask) options.maskOut.add(m);
        }
      }
      continue;
    }

    setNestedField(options.fieldsOut, fullSegments, encodeFirestoreValue(val));
    options.maskOut.add(fieldPath);
  }
}

export function buildWriteOperation(
  fullDocName: string,
  kind: "set" | "create" | "update" | "delete",
  data?: Record<string, unknown>,
  options?: { merge?: boolean; mergeFields?: readonly string[] },
): RestWrite {
  if (kind === "delete") {
    return { delete: fullDocName };
  }

  const payload = data ?? {};
  const fieldsOut: Record<string, FirestoreRestValue> = {};
  const maskOut = new Set<string>();
  const transformsOut: FieldTransform[] = [];
  const isMerge = kind === "set" && Boolean(options?.merge || options?.mergeFields?.length);

  collectWriteFields(payload, {
    baseSegments: [],
    dotPaths: kind === "update",
    merge: isMerge,
    fieldsOut,
    maskOut,
    transformsOut,
  });

  const write: RestWrite = {
    update: {
      name: fullDocName,
      fields: fieldsOut,
    },
  };

  if (kind === "create") {
    write.currentDocument = { exists: false };
  } else if (kind === "update") {
    write.currentDocument = { exists: true };
    write.updateMask = { fieldPaths: Array.from(maskOut) };
  } else if (options?.mergeFields?.length) {
    const transformPaths = new Set(transformsOut.map((t) => t.fieldPath));
    write.updateMask = {
      fieldPaths: options.mergeFields.filter((f) => !transformPaths.has(f)),
    };
  } else if (options?.merge) {
    write.updateMask = { fieldPaths: Array.from(maskOut) };
  }

  if (transformsOut.length > 0) {
    write.updateTransforms = transformsOut;
  }

  return write;
}

const FIRESTORE_OP_MAP: Record<string, string> = {
  "==": "EQUAL",
  "!=": "NOT_EQUAL",
  "<": "LESS_THAN",
  "<=": "LESS_THAN_OR_EQUAL",
  ">": "GREATER_THAN",
  ">=": "GREATER_THAN_OR_EQUAL",
  in: "IN",
  "not-in": "NOT_IN",
  "array-contains": "ARRAY_CONTAINS",
  "array-contains-any": "ARRAY_CONTAINS_ANY",
};

interface QueryFilter {
  field: string;
  op: string;
  value: unknown;
}

interface QueryOrder {
  field: string;
  direction: "ASCENDING" | "DESCENDING";
}

function buildStructuredQuery(
  collectionId: string,
  filters: readonly QueryFilter[],
  orders: readonly QueryOrder[],
  limitValue?: number,
  offsetValue?: number,
): Record<string, unknown> {
  const query: Record<string, unknown> = {
    from: [{ collectionId }],
  };

  if (filters.length > 0) {
    const restFilters = filters.map((f) => {
      const formattedPath = formatFieldPath(parseFieldPathString(f.field));
      if (f.value === null && (f.op === "==" || f.op === "!=")) {
        return {
          unaryFilter: {
            field: { fieldPath: formattedPath },
            op: f.op === "==" ? "IS_NULL" : "IS_NOT_NULL",
          },
        };
      }
      const mappedOp = FIRESTORE_OP_MAP[f.op];
      if (!mappedOp) {
        throw new Error(`Unsupported Firestore REST query operator: ${f.op}`);
      }
      return {
        fieldFilter: {
          field: { fieldPath: formattedPath },
          op: mappedOp,
          value: encodeFirestoreValue(f.value),
        },
      };
    });
    query.where =
      restFilters.length === 1
        ? restFilters[0]
        : {
            compositeFilter: {
              op: "AND",
              filters: restFilters,
            },
          };
  }

  if (orders.length > 0) {
    query.orderBy = orders.map((o) => ({
      field: { fieldPath: formatFieldPath(parseFieldPathString(o.field)) },
      direction: o.direction,
    }));
  }

  if (typeof limitValue === "number" && Number.isFinite(limitValue) && limitValue > 0) {
    query.limit = Math.floor(limitValue);
  }
  if (typeof offsetValue === "number" && Number.isFinite(offsetValue) && offsetValue > 0) {
    query.offset = Math.floor(offsetValue);
  }

  return query;
}

class EdgeDocumentSnapshot {
  readonly id: string;
  readonly ref: EdgeDocumentReference;
  readonly exists: boolean;
  readonly createTime?: string;
  readonly updateTime?: string;
  private readonly rawData: Record<string, unknown> | undefined;

  constructor(ref: EdgeDocumentReference, doc: RestDocument | null) {
    this.ref = ref;
    this.id = ref.id;
    if (doc) {
      this.exists = true;
      this.rawData = decodeRestDocumentFields(doc);
      this.createTime = doc.createTime;
      this.updateTime = doc.updateTime;
    } else {
      this.exists = false;
      this.rawData = undefined;
    }
  }

  data(): Record<string, unknown> | undefined {
    return this.rawData ? { ...this.rawData } : undefined;
  }

  get(fieldPath: string): unknown {
    if (!this.rawData) return undefined;
    const segments = parseFieldPathString(fieldPath);
    let cursor: unknown = this.rawData;
    for (const seg of segments) {
      if (!isRecord(cursor) || !(seg in cursor)) return undefined;
      cursor = cursor[seg];
    }
    return cursor;
  }
}

class EdgeQuerySnapshot {
  readonly docs: EdgeDocumentSnapshot[];
  readonly size: number;
  readonly empty: boolean;

  constructor(docs: EdgeDocumentSnapshot[]) {
    this.docs = docs;
    this.size = docs.length;
    this.empty = docs.length === 0;
  }

  forEach(callback: (doc: EdgeDocumentSnapshot) => void): void {
    for (const doc of this.docs) {
      callback(doc);
    }
  }
}

interface FirestoreTransport {
  readonly projectId: string;
  readonly docRootName: string;
  readonly baseUrl: string;
  requestJson<T>(url: string, init: RequestInit): Promise<T>;
  commitWrites(writes: RestWrite[], transaction?: string): Promise<void>;
  getDocument(ref: EdgeDocumentReference, transaction?: string): Promise<EdgeDocumentSnapshot>;
  runQuery(
    parentPath: string,
    collectionId: string,
    filters: readonly QueryFilter[],
    orders: readonly QueryOrder[],
    limitValue?: number,
    offsetValue?: number,
    transaction?: string,
  ): Promise<EdgeQuerySnapshot>;
}

class EdgeDocumentReference {
  readonly path: string;
  readonly id: string;
  readonly parent: EdgeCollectionReference;
  private readonly transport: FirestoreTransport;

  constructor(transport: FirestoreTransport, docPath: string) {
    const clean = docPath.replace(/^\/+|\/+$/g, "");
    const parts = clean.split("/").filter(Boolean);
    if (parts.length < 2 || parts.length % 2 !== 0) {
      throw new Error(`Invalid Firestore document path: ${docPath}`);
    }
    this.transport = transport;
    this.path = clean;
    this.id = parts[parts.length - 1]!;
    this.parent = new EdgeCollectionReference(transport, parts.slice(0, -1).join("/"));
  }

  get fullName(): string {
    return `${this.transport.docRootName}/${this.path}`;
  }

  collection(collectionPath: string): EdgeCollectionReference {
    return new EdgeCollectionReference(this.transport, `${this.path}/${collectionPath.replace(/^\/+|\/+$/g, "")}`);
  }

  async get(): Promise<EdgeDocumentSnapshot> {
    return this.transport.getDocument(this);
  }

  async set(data: Record<string, unknown>, options?: { merge?: boolean; mergeFields?: readonly string[] }): Promise<Record<string, never>> {
    await this.transport.commitWrites([buildWriteOperation(this.fullName, "set", data, options)]);
    return {};
  }

  async create(data: Record<string, unknown>): Promise<Record<string, never>> {
    await this.transport.commitWrites([buildWriteOperation(this.fullName, "create", data)]);
    return {};
  }

  async update(data: Record<string, unknown>): Promise<Record<string, never>> {
    await this.transport.commitWrites([buildWriteOperation(this.fullName, "update", data)]);
    return {};
  }

  async delete(): Promise<Record<string, never>> {
    await this.transport.commitWrites([buildWriteOperation(this.fullName, "delete")]);
    return {};
  }
}

class EdgeQuery {
  protected readonly transport: FirestoreTransport;
  readonly parentPath: string;
  readonly collectionId: string;
  protected readonly filters: QueryFilter[];
  protected readonly orders: QueryOrder[];
  protected readonly limitValue?: number;
  protected readonly offsetValue?: number;

  constructor(
    transport: FirestoreTransport,
    parentPath: string,
    collectionId: string,
    filters: QueryFilter[] = [],
    orders: QueryOrder[] = [],
    limitValue?: number,
    offsetValue?: number,
  ) {
    this.transport = transport;
    this.parentPath = parentPath;
    this.collectionId = collectionId;
    this.filters = filters;
    this.orders = orders;
    this.limitValue = limitValue;
    this.offsetValue = offsetValue;
  }

  where(field: string, op: string, value: unknown): EdgeQuery {
    return new EdgeQuery(
      this.transport,
      this.parentPath,
      this.collectionId,
      [...this.filters, { field, op, value }],
      this.orders,
      this.limitValue,
      this.offsetValue,
    );
  }

  orderBy(field: string, direction: "asc" | "desc" = "asc"): EdgeQuery {
    return new EdgeQuery(
      this.transport,
      this.parentPath,
      this.collectionId,
      this.filters,
      [...this.orders, { field, direction: direction === "desc" ? "DESCENDING" : "ASCENDING" }],
      this.limitValue,
      this.offsetValue,
    );
  }

  limit(n: number): EdgeQuery {
    return new EdgeQuery(
      this.transport,
      this.parentPath,
      this.collectionId,
      this.filters,
      this.orders,
      n,
      this.offsetValue,
    );
  }

  offset(n: number): EdgeQuery {
    return new EdgeQuery(
      this.transport,
      this.parentPath,
      this.collectionId,
      this.filters,
      this.orders,
      this.limitValue,
      n,
    );
  }

  async get(): Promise<EdgeQuerySnapshot> {
    return this.transport.runQuery(
      this.parentPath,
      this.collectionId,
      this.filters,
      this.orders,
      this.limitValue,
      this.offsetValue,
    );
  }
}

class EdgeCollectionReference extends EdgeQuery {
  readonly path: string;
  readonly id: string;

  constructor(transport: FirestoreTransport, collectionPath: string) {
    const clean = collectionPath.replace(/^\/+|\/+$/g, "");
    const parts = clean.split("/").filter(Boolean);
    if (parts.length === 0 || parts.length % 2 !== 1) {
      throw new Error(`Invalid Firestore collection path: ${collectionPath}`);
    }
    const collectionId = parts[parts.length - 1]!;
    const parentPath = parts.slice(0, -1).join("/");
    super(transport, parentPath, collectionId);
    this.path = clean;
    this.id = collectionId;
  }

  doc(documentId?: string): EdgeDocumentReference {
    const resolvedId = documentId && documentId.trim() ? documentId.trim() : randomFirestoreId();
    return new EdgeDocumentReference(this.transport, `${this.path}/${resolvedId}`);
  }

  async add(data: Record<string, unknown>): Promise<EdgeDocumentReference> {
    const ref = this.doc();
    await ref.create(data);
    return ref;
  }

  override async get(): Promise<EdgeQuerySnapshot> {
    const docs: EdgeDocumentSnapshot[] = [];
    let pageToken: string | undefined;
    do {
      const url = new URL(`${this.transport.baseUrl}/${this.path}`);
      url.searchParams.set("pageSize", "300");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const body = await this.transport.requestJson<{
        documents?: RestDocument[];
        nextPageToken?: string;
      }>(url.toString(), { method: "GET" });
      for (const rawDoc of body.documents ?? []) {
        const ref = new EdgeDocumentReference(this.transport, docNameToPath(rawDoc.name));
        docs.push(new EdgeDocumentSnapshot(ref, rawDoc));
      }
      pageToken = body.nextPageToken;
    } while (pageToken);
    return new EdgeQuerySnapshot(docs);
  }
}

class EdgeWriteBatch {
  private readonly transport: FirestoreTransport;
  private readonly writes: RestWrite[] = [];

  constructor(transport: FirestoreTransport) {
    this.transport = transport;
  }

  set(
    ref: EdgeDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean; mergeFields?: readonly string[] },
  ): this {
    this.writes.push(buildWriteOperation(ref.fullName, "set", data, options));
    return this;
  }

  create(ref: EdgeDocumentReference, data: Record<string, unknown>): this {
    this.writes.push(buildWriteOperation(ref.fullName, "create", data));
    return this;
  }

  update(ref: EdgeDocumentReference, data: Record<string, unknown>): this {
    this.writes.push(buildWriteOperation(ref.fullName, "update", data));
    return this;
  }

  delete(ref: EdgeDocumentReference): this {
    this.writes.push(buildWriteOperation(ref.fullName, "delete"));
    return this;
  }

  async commit(): Promise<Array<Record<string, never>>> {
    if (this.writes.length === 0) return [];
    for (let i = 0; i < this.writes.length; i += 450) {
      await this.transport.commitWrites(this.writes.slice(i, i + 450));
    }
    return this.writes.map(() => ({}));
  }
}

class EdgeTransaction {
  private readonly transport: FirestoreTransport;
  private readonly transactionId: string;
  readonly writes: RestWrite[] = [];

  constructor(transport: FirestoreTransport, transactionId: string) {
    this.transport = transport;
    this.transactionId = transactionId;
  }

  async get(target: EdgeDocumentReference | EdgeQuery): Promise<EdgeDocumentSnapshot | EdgeQuerySnapshot> {
    if (target instanceof EdgeDocumentReference) {
      return this.transport.getDocument(target, this.transactionId);
    }
    const queryRef = target as unknown as {
      parentPath: string;
      collectionId: string;
      filters?: readonly QueryFilter[];
      orders?: readonly QueryOrder[];
      limitValue?: number;
      offsetValue?: number;
    };
    return this.transport.runQuery(
      queryRef.parentPath,
      queryRef.collectionId,
      queryRef.filters ?? [],
      queryRef.orders ?? [],
      queryRef.limitValue,
      queryRef.offsetValue,
      this.transactionId,
    );
  }

  set(
    ref: EdgeDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean; mergeFields?: readonly string[] },
  ): this {
    this.writes.push(buildWriteOperation(ref.fullName, "set", data, options));
    return this;
  }

  create(ref: EdgeDocumentReference, data: Record<string, unknown>): this {
    this.writes.push(buildWriteOperation(ref.fullName, "create", data));
    return this;
  }

  update(ref: EdgeDocumentReference, data: Record<string, unknown>): this {
    this.writes.push(buildWriteOperation(ref.fullName, "update", data));
    return this;
  }

  delete(ref: EdgeDocumentReference): this {
    this.writes.push(buildWriteOperation(ref.fullName, "delete"));
    return this;
  }
}

export interface EdgeFirestoreClient {
  collection(path: string): EdgeCollectionReference;
  doc(path: string): EdgeDocumentReference;
  getAll(...refs: EdgeDocumentReference[]): Promise<EdgeDocumentSnapshot[]>;
  batch(): EdgeWriteBatch;
  runTransaction<T>(fn: (transaction: EdgeTransaction) => Promise<T>): Promise<T>;
}

export function createEdgeFirestore(
  serviceAccount: EdgeServiceAccount,
  fetchImpl: EdgeFetchLike = fetch,
): EdgeFirestoreClient {
  const projectId = serviceAccount.project_id;
  const docRootName = `projects/${projectId}/databases/(default)/documents`;
  const baseUrl = `https://firestore.googleapis.com/v1/${docRootName}`;

  const requestJson = async <T>(url: string, init: RequestInit): Promise<T> => {
    const accessToken = await getGoogleAccessToken(serviceAccount, fetchImpl);
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetchImpl(url, { ...init, headers });
    const text = await response.text();
    if (!response.ok) {
      let message = `Firestore REST error (HTTP ${response.status})`;
      let statusCode = String(response.status);
      try {
        const parsed = JSON.parse(text) as { error?: { message?: string; status?: string } };
        if (parsed.error?.message) message = parsed.error.message;
        if (parsed.error?.status) statusCode = parsed.error.status;
      } catch {
        if (text) message = `${message}: ${text.slice(0, 200)}`;
      }
      throw encodeError(statusCode, message);
    }
    return (text ? JSON.parse(text) : {}) as T;
  };

  const transport: FirestoreTransport = {
    projectId,
    docRootName,
    baseUrl,
    requestJson,
    async commitWrites(writes: RestWrite[], transaction?: string): Promise<void> {
      const payload: Record<string, unknown> = { writes };
      if (transaction) payload.transaction = transaction;
      await requestJson(`${baseUrl}:commit`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async getDocument(ref: EdgeDocumentReference, transaction?: string): Promise<EdgeDocumentSnapshot> {
      const url = new URL(`${baseUrl}/${ref.path}`);
      if (transaction) url.searchParams.set("transaction", transaction);
      const accessToken = await getGoogleAccessToken(serviceAccount, fetchImpl);
      const response = await fetchImpl(url.toString(), {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.status === 404) {
        return new EdgeDocumentSnapshot(ref, null);
      }
      const text = await response.text();
      if (!response.ok) {
        let message = `Firestore REST GET error (HTTP ${response.status})`;
        try {
          const parsed = JSON.parse(text) as { error?: { message?: string } };
          if (parsed.error?.message) message = parsed.error.message;
        } catch {
          // ignore
        }
        throw encodeError(String(response.status), message);
      }
      const doc = JSON.parse(text) as RestDocument;
      return new EdgeDocumentSnapshot(ref, doc);
    },
    async runQuery(
      parentPath: string,
      collectionId: string,
      filters: readonly QueryFilter[],
      orders: readonly QueryOrder[],
      limitValue?: number,
      offsetValue?: number,
      transaction?: string,
    ): Promise<EdgeQuerySnapshot> {
      const url = parentPath ? `${baseUrl}/${parentPath}:runQuery` : `${baseUrl}:runQuery`;
      const payload: Record<string, unknown> = {
        structuredQuery: buildStructuredQuery(collectionId, filters, orders, limitValue, offsetValue),
      };
      if (transaction) payload.transaction = transaction;
      const rows = await requestJson<Array<{ document?: RestDocument }>>(url, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const docs: EdgeDocumentSnapshot[] = [];
      for (const row of Array.isArray(rows) ? rows : []) {
        if (!row?.document?.name) continue;
        const ref = new EdgeDocumentReference(transport, docNameToPath(row.document.name));
        docs.push(new EdgeDocumentSnapshot(ref, row.document));
      }
      return new EdgeQuerySnapshot(docs);
    },
  };

  return {
    collection(collectionPath: string): EdgeCollectionReference {
      return new EdgeCollectionReference(transport, collectionPath);
    },
    doc(docPath: string): EdgeDocumentReference {
      return new EdgeDocumentReference(transport, docPath);
    },
    async getAll(...refs: EdgeDocumentReference[]): Promise<EdgeDocumentSnapshot[]> {
      if (refs.length === 0) return [];
      const documents = refs.map((r) => r.fullName);
      const rows = await requestJson<Array<{ found?: RestDocument; missing?: string }>>(`${baseUrl}:batchGet`, {
        method: "POST",
        body: JSON.stringify({ documents }),
      });
      const byName = new Map<string, RestDocument | null>();
      for (const row of Array.isArray(rows) ? rows : []) {
        if (row.found?.name) {
          byName.set(row.found.name, row.found);
        } else if (row.missing) {
          byName.set(row.missing, null);
        }
      }
      return refs.map((ref) => new EdgeDocumentSnapshot(ref, byName.get(ref.fullName) ?? null));
    },
    batch(): EdgeWriteBatch {
      return new EdgeWriteBatch(transport);
    },
    async runTransaction<T>(fn: (transaction: EdgeTransaction) => Promise<T>): Promise<T> {
      const begun = await requestJson<{ transaction?: string }>(`${baseUrl}:beginTransaction`, {
        method: "POST",
        body: JSON.stringify({ options: { readWrite: {} } }),
      });
      if (!begun.transaction) {
        throw new Error("Firestore beginTransaction returned no transaction identifier.");
      }
      const tx = new EdgeTransaction(transport, begun.transaction);
      try {
        const result = await fn(tx);
        await transport.commitWrites(tx.writes, begun.transaction);
        return result;
      } catch (error) {
        await requestJson(`${baseUrl}:rollback`, {
          method: "POST",
          body: JSON.stringify({ transaction: begun.transaction }),
        }).catch(() => undefined);
        throw error;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Firebase Auth Edge REST Adapter (WebCrypto JWKS + Identity Toolkit v1 REST)
// ---------------------------------------------------------------------------

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const match = cacheControl.match(/max-age\s*=\s*(\d+)/i);
  if (!match?.[1]) return 300;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 300;
  return Math.max(60, Math.min(parsed, 86_400));
}

async function loadFirebaseJwks(
  forceRefresh: boolean,
  fetchImpl: EdgeFetchLike,
): Promise<Map<string, CryptoKey>> {
  const nowMs = Date.now();
  if (!forceRefresh && cachedJwks && cachedJwks.expiresAtMs > nowMs) {
    return cachedJwks.keys;
  }
  const response = await fetchImpl(GOOGLE_SECURETOKEN_JWKS_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase public JWK set (HTTP ${response.status}).`);
  }
  const body = (await response.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error("Firebase public JWK set did not contain signing keys.");
  }
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys) {
    if (jwk.kty !== "RSA" || typeof jwk.kid !== "string" || !jwk.kid) continue;
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    keys.set(jwk.kid, cryptoKey);
  }
  if (keys.size === 0) {
    throw new Error("Firebase public JWK set contained no usable RSA keys.");
  }
  cachedJwks = {
    keys,
    fetchedAtMs: nowMs,
    expiresAtMs: nowMs + parseMaxAgeSeconds(response.headers.get("cache-control")) * 1_000,
  };
  return keys;
}

interface IdentityToolkitUser {
  localId?: string;
  email?: string;
  emailVerified?: boolean;
  displayName?: string;
  photoUrl?: string;
  disabled?: boolean;
  customAttributes?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface EdgeAuthUserRecord {
  uid: string;
  email?: string;
  emailVerified: boolean;
  displayName?: string;
  photoURL?: string;
  disabled: boolean;
  customClaims?: Record<string, unknown>;
  metadata: {
    creationTime?: string;
    lastSignInTime?: string;
  };
}

function mapIdentityUser(raw: IdentityToolkitUser): EdgeAuthUserRecord {
  let customClaims: Record<string, unknown> | undefined;
  if (typeof raw.customAttributes === "string" && raw.customAttributes.trim()) {
    try {
      const parsed = JSON.parse(raw.customAttributes) as unknown;
      if (isRecord(parsed)) customClaims = parsed;
    } catch {
      customClaims = undefined;
    }
  }
  const toIso = (ms?: string): string | undefined => {
    if (!ms) return undefined;
    const num = Number(ms);
    return Number.isFinite(num) && num > 0 ? new Date(num).toISOString() : undefined;
  };
  return {
    uid: raw.localId ?? "",
    ...(raw.email ? { email: raw.email } : {}),
    emailVerified: raw.emailVerified === true,
    ...(raw.displayName ? { displayName: raw.displayName } : {}),
    ...(raw.photoUrl ? { photoURL: raw.photoUrl } : {}),
    disabled: raw.disabled === true,
    ...(customClaims ? { customClaims } : {}),
    metadata: {
      ...(toIso(raw.createdAt) ? { creationTime: toIso(raw.createdAt) } : {}),
      ...(toIso(raw.lastLoginAt) ? { lastSignInTime: toIso(raw.lastLoginAt) } : {}),
    },
  };
}

export interface EdgeFirebaseAuthClient {
  verifyIdToken(rawToken: string): Promise<Record<string, unknown> & { uid: string; sub: string }>;
  getUser(uid: string): Promise<EdgeAuthUserRecord>;
  getUserByEmail(email: string): Promise<EdgeAuthUserRecord>;
  listUsers(maxResults?: number, pageToken?: string): Promise<{ users: EdgeAuthUserRecord[]; pageToken?: string }>;
  setCustomUserClaims(uid: string, claims: Record<string, unknown> | null): Promise<void>;
}

export function createEdgeFirebaseAuth(
  serviceAccount: EdgeServiceAccount,
  fetchImpl: EdgeFetchLike = fetch,
): EdgeFirebaseAuthClient {
  const projectId = serviceAccount.project_id;
  const authBase = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}`;

  const authFetch = async <T>(url: string, init: RequestInit): Promise<T> => {
    const accessToken = await getGoogleAccessToken(serviceAccount, fetchImpl);
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetchImpl(url, { ...init, headers });
    const text = await response.text();
    if (!response.ok) {
      let message = `Firebase Auth REST error (HTTP ${response.status})`;
      try {
        const parsed = JSON.parse(text) as { error?: { message?: string } };
        if (parsed.error?.message) message = parsed.error.message;
      } catch {
        // ignore
      }
      throw encodeError(String(response.status), message);
    }
    return (text ? JSON.parse(text) : {}) as T;
  };

  return {
    async verifyIdToken(rawToken: string): Promise<Record<string, unknown> & { uid: string; sub: string }> {
      const parts = rawToken.split(".");
      if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
        throw encodeError("auth/argument-error", "Invalid Firebase ID token format.");
      }
      const [headerSegment, payloadSegment, signatureSegment] = parts;
      const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerSegment);
      const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadSegment);

      if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid.trim()) {
        throw encodeError("auth/invalid-id-token", "Unsupported Firebase ID token header.");
      }
      const expectedIssuer = `https://securetoken.google.com/${projectId}`;
      const nowSeconds = Math.floor(Date.now() / 1_000);
      if (
        payload.aud !== projectId
        || payload.iss !== expectedIssuer
        || typeof payload.exp !== "number"
        || !Number.isFinite(payload.exp)
        || payload.exp <= nowSeconds
        || typeof payload.iat !== "number"
        || !Number.isFinite(payload.iat)
        || payload.iat > nowSeconds + 300
        || typeof payload.sub !== "string"
        || payload.sub.trim().length === 0
        || payload.sub.length > 128
      ) {
        throw encodeError("auth/invalid-id-token", "Firebase ID token failed claims validation.");
      }
      if (payload.auth_time !== undefined) {
        if (
          typeof payload.auth_time !== "number"
          || !Number.isFinite(payload.auth_time)
          || payload.auth_time > nowSeconds + 300
        ) {
          throw encodeError("auth/invalid-id-token", "Firebase ID token auth_time is invalid.");
        }
      }
      if (payload.user_id !== undefined && payload.user_id !== payload.sub) {
        throw encodeError("auth/invalid-id-token", "Firebase ID token subject mismatch.");
      }

      let keys = await loadFirebaseJwks(false, fetchImpl);
      let publicKey = keys.get(header.kid);
      if (!publicKey && (!cachedJwks || Date.now() - cachedJwks.fetchedAtMs > 60_000)) {
        keys = await loadFirebaseJwks(true, fetchImpl);
        publicKey = keys.get(header.kid);
      }
      if (!publicKey) {
        throw encodeError("auth/invalid-id-token", "Firebase ID token signing key not found.");
      }

      const signatureBytes = base64UrlToBytes(signatureSegment);
      const signingInput = utf8ToBytes(`${headerSegment}.${payloadSegment}`);
      const valid = await globalThis.crypto.subtle.verify(
        { name: "RSASSA-PKCS1-v1_5" },
        publicKey,
        signatureBytes,
        signingInput,
      );
      if (!valid) {
        throw encodeError("auth/invalid-id-token", "Firebase ID token signature verification failed.");
      }

      return {
        ...payload,
        uid: payload.sub,
        sub: payload.sub,
      };
    },
    async getUser(uid: string): Promise<EdgeAuthUserRecord> {
      const body = await authFetch<{ users?: IdentityToolkitUser[] }>(`${authBase}/accounts:lookup`, {
        method: "POST",
        body: JSON.stringify({ localId: [uid] }),
      });
      const user = body.users?.[0];
      if (!user?.localId) {
        throw encodeError("auth/user-not-found", `No user record found for UID ${uid}.`);
      }
      return mapIdentityUser(user);
    },
    async getUserByEmail(email: string): Promise<EdgeAuthUserRecord> {
      const body = await authFetch<{ users?: IdentityToolkitUser[] }>(`${authBase}/accounts:lookup`, {
        method: "POST",
        body: JSON.stringify({ email: [email] }),
      });
      const user = body.users?.[0];
      if (!user?.localId) {
        throw encodeError("auth/user-not-found", `No user record found for email ${email}.`);
      }
      return mapIdentityUser(user);
    },
    async listUsers(maxResults = 1000, pageToken?: string): Promise<{ users: EdgeAuthUserRecord[]; pageToken?: string }> {
      const url = new URL(`${authBase}/accounts:batchGet`);
      url.searchParams.set("maxResults", String(Math.max(1, Math.min(maxResults, 1000))));
      if (pageToken) url.searchParams.set("nextPageToken", pageToken);
      const body = await authFetch<{ users?: IdentityToolkitUser[]; nextPageToken?: string }>(url.toString(), {
        method: "GET",
      });
      return {
        users: (body.users ?? []).filter((u) => Boolean(u.localId)).map(mapIdentityUser),
        ...(body.nextPageToken ? { pageToken: body.nextPageToken } : {}),
      };
    },
    async setCustomUserClaims(uid: string, claims: Record<string, unknown> | null): Promise<void> {
      await authFetch(`${authBase}/accounts:update`, {
        method: "POST",
        body: JSON.stringify({
          localId: uid,
          customAttributes: JSON.stringify(claims ?? {}),
        }),
      });
    },
  };
}
