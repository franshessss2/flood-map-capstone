export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAfter?: number) {
    super(message);
  }
}

// Match UUIDs with an RFC 4122 version and variant so the operator and workflow
// boundaries reject nil/versionless identifiers before they create a durable claim.
export const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-)[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireEnv(name: string) {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`Missing configuration: ${name}`);
  return value;
}

export function serverKey() {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  const key = keys.default || Deno.env.get("SUPABASE_SECRET_KEY") ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) throw new Error("Missing Supabase server key");
  return key;
}

export function canonicalSupabaseBaseUrl(value: unknown) {
  try {
    if (typeof value !== "string" || !value.trim()) throw new Error();
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search ||
      url.hash
    ) {
      throw new Error();
    }
    return url.origin;
  } catch {
    throw new Error("SUPABASE_URL must be an HTTPS origin");
  }
}

export function supabaseBaseUrl() {
  return canonicalSupabaseBaseUrl(requireEnv("SUPABASE_URL"));
}

export async function readJson(request: Request, limit: number): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new HttpError(415, "unsupported_media_type", "Send the request as JSON.");
  }
  const length = Number(request.headers.get("content-length"));
  if (length > limit) throw new HttpError(413, "too_large", "The request is too large.");
  if (!request.body) throw new HttpError(400, "invalid_json", "A JSON request body is required.");

  const reader = request.body.getReader();
  const buffer = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > limit) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "too_large", "The request is too large.");
      }
      buffer.set(value, size);
      size += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, size)));
  } catch {
    throw new HttpError(400, "invalid_json", "The request contains invalid JSON.");
  }
}

export function respond(data: object, status = 200, requestHeaders?: Headers) {
  const headers = new Headers(requestHeaders);
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  return Response.json(data, { status, headers });
}

export function handleError(error: unknown, headers?: Headers) {
  if (error instanceof HttpError) {
    const responseHeaders = new Headers(headers);
    if (error.retryAfter) responseHeaders.set("retry-after", String(error.retryAfter));
    return respond({ code: error.code, error: error.message }, error.status, responseHeaders);
  }
  console.error(error instanceof Error ? error.message : "Unexpected function error");
  return respond(
    { code: "unavailable", error: "The service is temporarily unavailable. Try again later." },
    503,
    headers,
  );
}

export async function supabase(path: string, options: RequestInit = {}) {
  const url = supabaseBaseUrl();
  const key = serverKey();
  const headers = new Headers(options.headers);
  headers.set("apikey", key);
  if (!key.startsWith("sb_secret_")) headers.set("authorization", `Bearer ${key}`);
  const response = await fetch(url + path, {
    ...options,
    headers,
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) {
    // Avoid logging bodies, credentials, locations, photos, or request fields.
    throw new Error(`Supabase request failed (${response.status})`);
  }
  return response;
}

export async function rpc<T>(name: string, payload: object): Promise<T> {
  const response = await supabase(`/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function digest(value: string, secret?: string) {
  const encoder = new TextEncoder();
  const input = encoder.encode(value);
  if (!secret) return hex(await crypto.subtle.digest("SHA-256", input));
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, input));
}

export async function verifyHmacHex(value: string, secret: string, signature: string) {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const parts = signature.match(/../g);
  if (!parts) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const provided = Uint8Array.from(parts, (part) => Number.parseInt(part, 16));
  return crypto.subtle.verify("HMAC", key, provided, new TextEncoder().encode(value));
}

function hex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
