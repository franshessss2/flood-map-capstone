import {
  handleError,
  HttpError,
  isRecord,
  requireEnv,
  respond,
  supabase,
  uuidPattern,
} from "../_shared/http.ts";

const maxPhotoBytes = 500_000;

type PublicPhotoDependencies = {
  allowedOrigins?: () => string[];
  lookupRelease?: (reportId: string, path: string) => Promise<boolean>;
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
  return new HttpError(404, "photo_unavailable", "The public photo is unavailable.");
}

async function cancelBody(response: Response) {
  try {
    await response.body?.cancel();
  } catch {
    // The response is already being rejected; cancellation is only connection cleanup.
  }
}

async function publicPhotoReleased(reportId: string, path: string) {
  const response = await supabase(
    "/rest/v1/reports?select=public_photo_path,status,location_visibility,photo_visibility" +
      `&id=eq.${reportId}&limit=1`,
  );
  const rows = await response.json() as unknown;
  if (!Array.isArray(rows) || rows.length !== 1 || !isRecord(rows[0])) return false;
  return rows[0].public_photo_path === path &&
    rows[0].status === "verified" &&
    rows[0].location_visibility === "approximate" &&
    rows[0].photo_visibility === "public";
}

function downloadPublicPhoto(path: string) {
  return supabase(`/storage/v1/object/authenticated/report-photos/${path}`);
}

export function createPublicPhotoHandler({
  allowedOrigins = configuredOrigins,
  lookupRelease = publicPhotoReleased,
  downloadPhoto = downloadPublicPhoto,
}: PublicPhotoDependencies = {}) {
  return async function publicPhoto(request: Request) {
    const headers = new Headers({ vary: "Origin" });
    try {
      const origin = canonicalOrigin(request.headers.get("origin"));
      const origins = normalizeAllowedOrigins(allowedOrigins());
      if (!origin || !origins.includes(origin)) {
        return respond({ code: "forbidden", error: "This site cannot load public photos." }, 403, headers);
      }
      headers.set("access-control-allow-origin", origin);
      headers.set("access-control-allow-methods", "GET, OPTIONS");
      headers.set("access-control-allow-headers", "apikey, authorization, x-client-info");
      headers.set("access-control-expose-headers", "content-length");
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "GET") {
        headers.set("allow", "GET, OPTIONS");
        return respond(
          { code: "method_not_allowed", error: "Use GET to load a public photo." },
          405,
          headers,
        );
      }

      const pathValues = new URL(request.url).searchParams.getAll("path");
      const photo = pathValues.length === 1 ? parsePhotoPath(pathValues[0]) : null;
      if (!photo || !await lookupRelease(photo.reportId, photo.path)) throw unavailable();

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
      // unbounded memory in the public proxy. Enforce the limit while consuming the
      // stream and stop reading as soon as the bound is crossed.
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
