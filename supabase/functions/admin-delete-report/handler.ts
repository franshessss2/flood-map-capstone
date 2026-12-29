import {
  handleError,
  HttpError,
  isRecord,
  readJson,
  requireEnv,
  respond,
  serverKey,
  supabase,
  supabaseBaseUrl,
  uuidPattern,
} from "../_shared/http.ts";

const bodyLimit = 8_192;
const bearerPattern = /^Bearer\s+([^\s]+)$/;

type ReportTarget = { photoPath: string | null; status: string };
type AdminDeleteDependencies = {
  allowedOrigins?: () => string[];
  authenticate?: (accessToken: string) => Promise<string | null>;
  lookupReport?: (reportId: string) => Promise<ReportTarget | null>;
  removePhoto?: (path: string) => Promise<void>;
  deleteFromDatabase?: (
    actorId: string,
    reportId: string,
    expectedPhotoPath: string | null,
    reason: string,
  ) => Promise<boolean>;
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

function parsePhotoPath(value: string | null, reportId: string) {
  if (value === null) return null;
  if (typeof value !== "string" || value.length !== 77) return null;
  const parts = value.split("/");
  if (parts.length !== 2) return null;
  const [pathReportId, objectName] = parts;
  if (pathReportId !== reportId || !objectName.endsWith(".jpg")) return null;
  const objectId = objectName.slice(0, -4);
  if (!uuidPattern.test(objectId)) return null;
  return `${reportId}/${objectId}.jpg`;
}

function accessToken(request: Request) {
  const value = request.headers.get("authorization")?.trim() ?? "";
  const match = bearerPattern.exec(value);
  if (!match || match[1].length < 20 || match[1].length > 4_096) {
    throw new HttpError(401, "unauthorized", "Sign in as an authorized PPFM reviewer.");
  }
  return match[1];
}

function publicAuthKey() {
  return Deno.env.get("SUPABASE_PUBLIC_KEY")?.trim() || Deno.env.get("SUPABASE_ANON_KEY")?.trim() ||
    serverKey();
}

async function reviewerSessionValid(accessTokenValue: string): Promise<string | null> {
  const baseUrl = supabaseBaseUrl();
  const headers = {
    apikey: publicAuthKey(),
    authorization: `Bearer ${accessTokenValue}`,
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
  ) return null;
  if (!authResponse.ok) throw new Error(`Supabase Auth request failed (${authResponse.status})`);
  if (!adminResponse.ok) throw new Error(`Supabase reviewer authorization failed (${adminResponse.status})`);

  const user = await authResponse.json() as unknown;
  if (!isRecord(user) || typeof user.id !== "string" || !uuidPattern.test(user.id)) {
    throw new Error("Supabase Auth returned an invalid user identity");
  }
  return (await adminResponse.json()) === true ? user.id : null;
}

async function reviewerReport(reportId: string): Promise<ReportTarget | null> {
  const response = await supabase(
    `/rest/v1/reports?select=status,photo_path&id=eq.${reportId}&limit=1`,
  );
  const rows = await response.json() as unknown;
  if (!Array.isArray(rows) || rows.length === 0 || !isRecord(rows[0])) return null;
  const photoPath = rows[0].photo_path;
  if (photoPath !== null && typeof photoPath !== "string") throw new Error("Invalid report photo reference");
  if (typeof rows[0].status !== "string") throw new Error("Invalid report status");
  return { photoPath, status: rows[0].status };
}

async function removeReviewerPhoto(path: string) {
  // Storage's remove endpoint accepts a list of prefixes. Use this API rather than
  // deleting storage.objects rows directly so the bucket's metadata and object are
  // removed together and the private bucket policies remain in force.
  await supabase("/storage/v1/object/report-photos", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prefixes: [path] }),
  });
}

async function deleteDatabaseReport(
  actorId: string,
  reportId: string,
  expectedPhotoPath: string | null,
  reason: string,
) {
  // This RPC is service-role-only. The Edge Function is the trust boundary that
  // validates the caller's bearer token, AAL2 claim, and admins allowlist; passing
  // the resulting actor ID lets the database retain accountability without giving
  // a browser a path to bypass the Storage-first workflow.
  const key = serverKey();
  const headers: Record<string, string> = {
    apikey: key,
    "content-type": "application/json",
  };
  if (!key.startsWith("sb_secret_")) headers.authorization = `Bearer ${key}`;
  const response = await fetch(supabaseBaseUrl() + "/rest/v1/rpc/delete_report", {
    method: "POST",
    headers,
    body: JSON.stringify({
      p_report_id: reportId,
      p_expected_photo_path: expectedPhotoPath,
      p_reason: reason,
      p_actor_id: actorId,
    }),
    signal: AbortSignal.timeout(9_000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as unknown;
    const code = isRecord(body) && typeof body.code === "string" ? body.code : "";
    if (response.status === 409 || code === "40001") {
      throw new HttpError(409, "report_changed", "The report changed. Refresh the reviewer page and try again.");
    }
    throw new Error(`Supabase report deletion failed (${response.status})`);
  }
  const result = await response.json() as unknown;
  if (result !== 1) {
    throw new HttpError(409, "report_not_found", "The report was already removed. Refresh the reviewer page.");
  }
  return true;
}

function parseRequest(value: unknown) {
  if (!isRecord(value) || !Object.keys(value).every((key) => ["report_id", "photo_path", "reason"].includes(key))) {
    throw new HttpError(400, "invalid_request", "Choose a report and enter a deletion reason.");
  }
  const reportIdValue = value.report_id;
  if (typeof reportIdValue !== "string" || !uuidPattern.test(reportIdValue)) {
    throw new HttpError(400, "invalid_request", "Choose a valid report.");
  }
  const reportId = reportIdValue.toLowerCase();
  const photoPathValue = value.photo_path;
  const photoPath = photoPathValue === null ? null : parsePhotoPath(photoPathValue as string, reportId);
  if (photoPathValue !== null && !photoPath) {
    throw new HttpError(400, "invalid_request", "The attached photo reference is invalid.");
  }
  if (typeof value.reason !== "string" || value.reason.trim().length < 1 || value.reason.trim().length > 500) {
    throw new HttpError(400, "invalid_request", "Enter a deletion reason of 1 to 500 characters.");
  }
  return { reportId, photoPath, reason: value.reason.trim() };
}

export function createAdminDeleteReportHandler({
  allowedOrigins = configuredOrigins,
  authenticate = reviewerSessionValid,
  lookupReport = reviewerReport,
  removePhoto = removeReviewerPhoto,
  deleteFromDatabase = deleteDatabaseReport,
}: AdminDeleteDependencies = {}) {
  return async function adminDeleteReport(request: Request) {
    const headers = new Headers({ vary: "Origin" });
    try {
      const origin = canonicalOrigin(request.headers.get("origin"));
      const origins = normalizeAllowedOrigins(allowedOrigins());
      if (!origin || !origins.includes(origin)) {
        return respond({ code: "forbidden", error: "This site cannot delete reports." }, 403, headers);
      }
      headers.set("access-control-allow-origin", origin);
      headers.set("access-control-allow-methods", "POST, OPTIONS");
      headers.set("access-control-allow-headers", "apikey, authorization, content-type, x-client-info");
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "POST") {
        headers.set("allow", "POST, OPTIONS");
        return respond({ code: "method_not_allowed", error: "Use POST to delete a report." }, 405, headers);
      }

      const token = accessToken(request);
      const payload = parseRequest(await readJson(request, bodyLimit));
      const actorId = await authenticate(token);
      if (!actorId) {
        return respond(
          { code: "forbidden", error: "The account is not an authorized PPFM reviewer." },
          403,
          headers,
        );
      }

      const target = await lookupReport(payload.reportId);
      if (!target) throw new HttpError(404, "report_not_found", "The report could not be found.");
      if (target.photoPath !== payload.photoPath) {
        throw new HttpError(409, "report_changed", "The report changed. Refresh the reviewer page and try again.");
      }

      try {
        if (payload.photoPath) await removePhoto(payload.photoPath);
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(503, "deletion_failed", "The report was not deleted. Try again.");
      }
      try {
        const deleted = await deleteFromDatabase(actorId, payload.reportId, payload.photoPath, payload.reason);
        if (deleted !== true) throw new Error("The deletion RPC did not confirm a row change");
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(503, "deletion_failed", "The report was not deleted. Try again.");
      }
      return respond({ deleted: true, report_id: payload.reportId }, 200, headers);
    } catch (error) {
      return handleError(error, headers);
    }
  };
}
