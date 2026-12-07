import { z, type ZodType } from "zod";

export { z };

export interface ParseJsonSchemaOptions {
  /** Maximum accepted request payload size in bytes (default: 262,144 = 256 KiB). */
  maxBytes?: number;
}

export type ParseJsonSchemaResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: Response };

/**
 * Safely reads and validates a JSON request body against a Zod schema,
 * enforcing a byte-size ceiling and returning a sanitized 400/413 Response on failure.
 */
export async function parseJsonBodyWithSchema<T>(
  request: Request,
  schema: ZodType<T>,
  options: ParseJsonSchemaOptions = {},
): Promise<ParseJsonSchemaResult<T>> {
  const maxBytes = Math.max(1_024, Math.floor(options.maxBytes ?? 256 * 1_024));
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    const parsedLength = Number.parseInt(declaredLength, 10);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return {
        ok: false,
        response: Response.json(
          { error: "Request payload exceeds maximum allowed size." },
          { status: 413, headers: { "Cache-Control": "private, no-store, max-age=0" } },
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: Response.json(
        { error: "Unable to read request body." },
        { status: 400, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      ),
    };
  }

  if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
    return {
      ok: false,
      response: Response.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      ),
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = rawText.trim().length > 0 ? JSON.parse(rawText) : {};
  } catch {
    return {
      ok: false,
      response: Response.json(
        { error: "Malformed JSON request body." },
        { status: 400, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      ),
    };
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 8).map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return {
      ok: false,
      response: Response.json(
        {
          error: "Invalid request payload.",
          issues,
        },
        { status: 400, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      ),
    };
  }

  return { ok: true, data: result.data };
}
