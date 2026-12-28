import {
  handleError,
  HttpError,
  isRecord,
  requireEnv,
  respond,
  serverKey,
  supabase,
  supabaseBaseUrl,
  uuidPattern,
} from "../_shared/http.ts";

const maxPhotoBytes = 500_000;
const bearerPattern = /^Bearer\s+([^\s]+)$/;

type AdminPhotoDependencies = {
  allowedOrigins?: () => string[];
  authenticate?: (accessToken: string) => Promise<boolean>;
  lookupPhoto?: (reportId: string, path: string) => Promise<boolean>;
  downloadPhoto?: (path: string) => Promise<Response>;
};

function canonicalOrigin(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function parseAllowedOrigins(value: string): string[] {
  const entries = value.split(",").map((entry) => entry.trim());
  if (entries.length === 0 || entries.some((entry) => !entry)) {
    throw new Error("APP_ORIGINS must contain one or more HTTPS origins");
  }
  const origins = entries.map(canonicalOrigin);
  if (origins.some((origin) => origin === null)) {
    throw new Error("APP_ORIGINS must contain HTTPS origins without paths or credentials");
  }
  const unique = [...new Set(origins as string[])];
  if (unique.length !== entries.length) {
    throw new Error("APP_ORIGINS must not contain duplicate origins");
  }
  return unique;
}

function configuredOrigins() {
  return parseAllowedOrigins(requireEnv("APP_ORIGINS"));
}

function normalizeAllowedOrigins(values: string[]) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("APP_ORIGINS must contain one or more HTTPS origins");
  }
  const origins = values.map(canonicalOrigin);
  if (origins.some((origin) => origin === null)) {
    throw new Error("APP_ORIGINS must contain HTTPS origins without paths or credentials");
  }
  return [...new Set(origins as string[])];
}

function parsePhotoPath(value: string | null) {
  if (typeof value !== "string" || value.length !== 77) return null;
  const parts = value.split("/");
  if (parts.length !== 2) return null;
  const [reportId, objectName] = parts;
  if (!reportId || !objectName || !uuidPattern.test(reportId) || !objectName.endsWith(".jpg")) return null;
  const objectId = objectName.slice(0, -4);
  if (!uuidPattern.test(objectId)) return null;
  const normalizedReportId = reportId.toLowerCase();
  const normalizedObjectId = objectId.toLowerCase();
  return {
    reportId: normalizedReportId,
    path: `${normalizedReportId}/${normalizedObjectId}.jpg`,
  };
}

function unavailable() {
  return new HttpError(404, "photo_unavailable", "The reviewer photo is unavailable.");
}

async function cancelBody(response: Response) {
  try {
    await response.body?.cancel();
  } catch {
    // The response is already being rejected; cancellation is only connection cleanup.
  }
}

function accessToken(request: Request) {
  const value = request.headers.get("authorization")?.trim() ?? "";
  const match = bearerPattern.exec(value);
  if (!match || match[1].length < 20 || match[1].length > 4096) {
    throw new HttpError(401, "unauthorized", "Sign in as an authorized PPFM reviewer.");
  }
  return match[1];
}

function publicAuthKey() {
  return Deno.env.get("SUPABASE_PUBLIC_KEY")?.trim() || Deno.env.get("SUPABASE_ANON_KEY")?.trim() ||
    serverKey();
}

// The reviewer session is validated the same way `operator-control` validates an
// operator: the caller's own access token must satisfy `public.is_admin()`, which
// requires an AAL2 (MFA-verified) session for a user on the `public.admins`
// allowlist. Run the Auth and RPC checks together so one slow dependency does
// not consume the whole function timeout budget twice.
async function reviewerSessionValid(accessToken: string): Promise<boolean> {
  const baseUrl = supabaseBaseUrl();
  const headers = {
    apikey: publicAuthKey(),
    authorization: `Bearer ${accessToken}`,
  };
  const [authResponse, adminResponse] = await Promise.all([
    fetch(baseUrl + "/auth/v1/user", {
      headers,
      signal: AbortSignal.timeout(4_000),
    }),
    fetch(baseUrl + "/rest/v1/rpc/is_admin", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(4_000),
    }),
  ]);

  if (
    authResponse.status === 401 || authResponse.status === 403 ||
    adminResponse.status === 401 || adminResponse.status === 403
  ) return false;
  if (!authResponse.ok) throw new Error(`Supabase Auth request failed (${authResponse.status})`);
  if (!adminResponse.ok) {
    throw new Error(`Supabase reviewer authorization failed (${adminResponse.status})`);
  }

  const user = await authResponse.json() as unknown;
  if (!isRecord(user) || typeof user.id !== "string" || !uuidPattern.test(user.id)) {
    throw new Error("Supabase Auth returned an invalid user identity");
  }
  const isAdmin = await adminResponse.json() as unknown;
  return isAdmin === true;
}

async function reviewerPhotoAttached(reportId: string, path: string) {
  const response = await supabase(
    `/rest/v1/reports?select=photo_path&id=eq.${reportId}&limit=1`,
  );
  const rows = await response.json() as unknown;
  if (!Array.isArray(rows) || rows.length !== 1 || !isRecord(rows[0])) return false;
  return rows[0].photo_path === path;
}

function downloadReviewerPhoto(path: string) {
  return supabase(`/storage/v1/object/authenticated/report-photos/${path}`);
}

export function createAdminPhotoHandler({
  allowedOrigins = configuredOrigins,
  authenticate = reviewerSessionValid,
  lookupPhoto = reviewerPhotoAttached,
  downloadPhoto = downloadReviewerPhoto,
}: AdminPhotoDependencies = {}) {
  return async function adminPhoto(request: Request) {
    const headers = new Headers({ vary: "Origin" });
    try {
      const origin = canonicalOrigin(request.headers.get("origin"));
      const origins = normalizeAllowedOrigins(allowedOrigins());
      if (!origin || !origins.includes(origin)) {
        return respond({ code: "forbidden", error: "This site cannot load reviewer photos." }, 403, headers);
      }
      headers.set("access-control-allow-origin", origin);
      headers.set("access-control-allow-methods", "GET, OPTIONS");
      headers.set("access-control-allow-headers", "apikey, authorization, x-client-info");
      headers.set("access-control-expose-headers", "content-length");
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "GET") {
        headers.set("allow", "GET, OPTIONS");
        return respond(
          { code: "method_not_allowed", error: "Use GET to load a reviewer photo." },
          405,
          headers,
        );
      }

      // Reviewer previews are authorized by the caller's own AAL2 session, not by
      // a public release decision: a pending report's photo must be inspectable
      // before any release choice is made. The browser never talks to Storage
      // directly; this function re-checks the session and the exact object path,
      // then proxies the private JPEG with the server key.
      const token = accessToken(request);
      if (!await authenticate(token)) {
        return respond(
          { code: "forbidden", error: "The account is not an authorized PPFM reviewer." },
          403,
          headers,
        );
      }

      const pathValues = new URL(request.url).searchParams.getAll("path");
      const photo = pathValues.length === 1 ? parsePhotoPath(pathValues[0]) : null;
      if (!photo || !await lookupPhoto(photo.reportId, photo.path)) throw unavailable();

      const source = await downloadPhoto(photo.path);
      const contentType = source.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
      const declaredLengthHeader = source.headers.get("content-length");
      const declaredLengthText = declaredLengthHeader?.trim() ?? null;
      let declaredLengthInvalid = false;
      if (declaredLengthText !== null) {
        const declaredLength = Number(declaredLengthText);
        declaredLengthInvalid =
          !/^\d+$/.test(declaredLengthText) ||
          !Number.isSafeInteger(declaredLength) ||
          declaredLength < 0 ||
          declaredLength > maxPhotoBytes;
      }
      if (contentType !== "image/jpeg" || declaredLengthInvalid) {
        await cancelBody(source);
        throw unavailable();
      }

      // Do not call arrayBuffer() on an untrusted Storage response: a missing or
      // misleading Content-Length must not let a malformed private object allocate
      // unbounded memory in the reviewer proxy. Enforce the limit while consuming
      // the stream and stop reading as soon as the bound is crossed.
      if (!source.body) throw unavailable();
      const reader = source.body.getReader();
      const buffer = new Uint8Array(maxPhotoBytes);
      let size = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value.byteLength > maxPhotoBytes - size) {
            await reader.cancel().catch(() => {});
            throw unavailable();
          }
          buffer.set(value, size);
          size += value.byteLength;
        }
      } finally {
        reader.releaseLock();
      }
      if (size === 0) throw unavailable();
      const bytes = buffer.subarray(0, size);

      headers.set("cache-control", "no-store");
      headers.set("content-type", "image/jpeg");
      headers.set("content-length", String(bytes.length));
      headers.set("content-disposition", "inline");
      headers.set("x-content-type-options", "nosniff");
      return new Response(bytes, { status: 200, headers });
    } catch (error) {
      return handleError(error, headers);
    }
  };
}
