import {
  digest,
  handleError,
  HttpError,
  isRecord,
  readJson,
  requireEnv,
  respond,
  rpc,
  supabase,
  uuidPattern,
} from "../_shared/http.ts";
import { clientIp } from "../_shared/client-ip.ts";
import { acceptedPhotoField, sanitizePhoto } from "../_shared/photo.ts";

const action = "submit_report";
const bucket = "/storage/v1/object/report-photos";
const allowedDepths = ["ankle", "knee", "waist", "chest"];
const bodyLimit = 680_000;

type ReportAttempt = { ip: string; wait: number };
type ReportRequestStatus = "new" | "replay" | "conflict";
type VerifyTurnstile = (token: unknown, ip: string, hostname: string) => Promise<void>;
type InsertReport = (payload: Record<string, unknown>) => Promise<string>;
type SubmitReportDependencies = {
  allowedOrigins?: () => string[];
  reserveReportAttempt?: (request: Request, ip: string) => Promise<ReportAttempt>;
  requestStatus?: (requestKey: { request_id: string; request_hash: string }) => Promise<ReportRequestStatus>;
  verifyChallenge?: VerifyTurnstile;
  insertReport?: InsertReport;
};

function validCoordinate(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function parseReport(value: unknown) {
  if (!isRecord(value)) throw new HttpError(400, "invalid_report", "Enter the report details.");
  const { id, barangay, lat, lng, depth, note, photo } = value;
  if (
    typeof id !== "string" || !uuidPattern.test(id) ||
    typeof barangay !== "string" || Array.from(barangay.trim()).length < 2 ||
    Array.from(barangay.trim()).length > 60 || /[\p{Cc}\p{Cs}]/u.test(barangay) ||
    typeof depth !== "string" || !allowedDepths.includes(depth) ||
    (note != null && (typeof note !== "string" || Array.from(note).length > 500 || /[\0\p{Cs}]/u.test(note)))
  ) {
    throw new HttpError(400, "invalid_report", "Check the barangay, depth and optional 500-character note.");
  }
  if (!validCoordinate(lat, 9.48, 10.32) || !validCoordinate(lng, 118.40, 119.17)) {
    throw new HttpError(
      400,
      "invalid_report",
      "Choose a pin inside the Puerto Princesa reporting area. Check the latitude and longitude order.",
    );
  }
  if (photo != null && !acceptedPhotoField(photo)) {
    throw new HttpError(400, "invalid_photo", "Upload a valid JPEG no larger than 500 KB.");
  }
  return {
    id: id.toLowerCase(),
    barangay: barangay.trim(),
    lat,
    lng,
    depth,
    note: note?.trim() || null,
    photo: photo ?? null,
  };
}

export function canonicalOrigin(value: unknown): string | null {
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

export function parseAllowedOrigins(value: string): string[] {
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

function requestOrigin(value: string | null) {
  return canonicalOrigin(value);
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

function reportIpHashKey() {
  const secret = requireEnv("IP_HASH_KEY");
  if (new TextEncoder().encode(secret).byteLength < 32) throw new Error("IP_HASH_KEY is too short");
  return secret;
}

async function reserveReportAttempt(request: Request, ip = clientIp(request)): Promise<ReportAttempt> {
  const rateKey = await digest(ip, reportIpHashKey());
  const wait = await rpc<number>("take_report_attempt", { hash: rateKey });
  if (!Number.isInteger(wait) || wait < 0) throw new Error("Invalid database rate limit response");
  return { ip, wait };
}

async function verifyTurnstile(token: unknown, ip: string, hostname: string) {
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    throw new HttpError(400, "challenge_required", "Complete the verification challenge.");
  }
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret: requireEnv("TURNSTILE_SECRET_KEY"), response: token, remoteip: ip }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Turnstile service error (${response.status})`);
  const result = await response.json();
  if (result.success !== true || result.hostname !== hostname || result.action !== action) {
    throw new HttpError(
      400,
      "challenge_invalid",
      "Verification expired or failed. Complete a fresh challenge.",
    );
  }
}

async function removeUpload(path: string | null) {
  if (!path) return;
  try {
    await supabase(bucket, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prefixes: [path] }),
    });
  } catch {
    console.error("Could not remove unused report photo");
  }
}

/**
 * Keep CORS negotiation ahead of the protected report-attempt reservation. Browsers
 * preflight cross-origin JSON POSTs automatically; those protocol checks must never
 * consume a resident's limited report-attempt budget.
 */
export function createSubmitReportHandler({
  allowedOrigins = configuredOrigins,
  reserveReportAttempt: reserveAttempt = reserveReportAttempt,
  requestStatus = (requestKey) => rpc<ReportRequestStatus>("report_request_status", requestKey),
  verifyChallenge = verifyTurnstile,
  insertReport = (payload) => rpc<string>("insert_resident_report", payload),
}: SubmitReportDependencies = {}) {
  return async (request: Request): Promise<Response> => {
    const headers = new Headers({ vary: "Origin" });
    try {
      const origin = requestOrigin(request.headers.get("origin"));
      const origins = normalizeAllowedOrigins(allowedOrigins());
      if (!origin || !origins.includes(origin)) {
        return respond({ code: "forbidden", error: "This site cannot submit reports." }, 403, headers);
      }
      headers.set("access-control-allow-origin", origin);
      headers.set("access-control-allow-methods", "POST, OPTIONS");
      headers.set("access-control-allow-headers", "authorization, apikey, content-type, x-client-info");
      headers.set("access-control-expose-headers", "retry-after");
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "POST") {
        headers.set("allow", "POST, OPTIONS");
        return respond({ code: "method_not_allowed", error: "Use POST to submit a report." }, 405, headers);
      }

      // Parse the bounded request before reserving an attempt. Malformed JSON, invalid
      // fields, and over-limit bodies must not consume a resident's shared-IP budget.
      const body = await readJson(request, bodyLimit);
      const report = parseReport(body);
      const requestHash = await digest(JSON.stringify(report));
      const requestKey = { request_id: report.id, request_hash: requestHash };
      const previous = await requestStatus(requestKey);
      if (previous === "replay") {
        return respond({ id: report.id, status: "pending", replayed: true }, 200, headers);
      }
      if (previous === "conflict") {
        throw new HttpError(409, "id_conflict", "This report ID was already used.");
      }
      if (previous !== "new") throw new Error("Invalid report request status response");

      // Turnstile is the anti-automation gate. Do not consume the shared resident
      // submission quota until it succeeds; otherwise bogus challenges can deny service
      // to every resident behind the same carrier or office NAT.
      const ip = clientIp(request);
      await verifyChallenge(isRecord(body) ? body.turnstile_token : null, ip, new URL(origin).hostname);
      const { wait } = await reserveAttempt(request, ip);
      if (wait > 0) {
        throw new HttpError(429, "rate_limited", "Too many attempts. Try again in a few minutes.", wait);
      }

      let photoPath = null;
      if (report.photo) {
        const jpeg = sanitizePhoto(report.photo);
        photoPath = `${report.id}/${crypto.randomUUID()}.jpg`;
        await supabase(`${bucket}/${photoPath}`, {
          method: "POST",
          headers: { "content-type": "image/jpeg", "cache-control": "max-age=0", "x-upsert": "false" },
          body: jpeg,
        });
      }

      // If the database call fails ambiguously, keep the object so a committed report
      // never points to deleted media. The operator can reconcile stranded objects.
      const result = await insertReport({
        ...requestKey,
        report_barangay: report.barangay,
        report_lat: report.lat,
        report_lng: report.lng,
        report_depth: report.depth,
        report_note: report.note,
        report_photo_path: photoPath,
      });
      if (result === "created") {
        return respond({ id: report.id, status: "pending", replayed: false }, 201, headers);
      }
      if (!["replay", "duplicate", "conflict", "outside", "barangay_mismatch"].includes(result)) {
        throw new Error("Invalid report insert response");
      }
      await removeUpload(photoPath);
      if (result === "replay") {
        return respond({ id: report.id, status: "pending", replayed: true }, 200, headers);
      }
      if (result === "duplicate") {
        throw new HttpError(
          409,
          "duplicate",
          "A recent report already describes flooding nearby at this depth.",
        );
      }
      if (result === "outside") {
        throw new HttpError(400, "invalid_report", "Choose a pin within Puerto Princesa City.");
      }
      if (result === "barangay_mismatch") {
        throw new HttpError(400, "barangay_mismatch", "Choose the barangay that contains the selected pin.");
      }
      throw new HttpError(409, "id_conflict", "This report ID was already used.");
    } catch (error) {
      return handleError(error, headers);
    }
  };
}

export const handleSubmitReport = createSubmitReportHandler();
