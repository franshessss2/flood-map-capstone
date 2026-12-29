import { CFG, live, REVIEWER_PASSWORD_MIN_LENGTH } from "./config.js";
import { hasOwn, loadScript, timeoutSignal } from "./dom.js";

const origin = CFG.SUPABASE_URL.replace(/\/$/, "");
// The aliases retain the map's lat/lng/note/photo_path/created_at shape while PostgREST
// reads only reviewer-released fields. Raw coordinates, notes, precise timestamps, and
// private photo paths are never selected by a public browser request.
const publicFields = "id,barangay,lat:public_lat,lng:public_lng,depth,note:public_note,photo_path:public_photo_path,status,created_at:public_reported_at";
const advisoryFields = "id,title,body,severity,expires_at,created_at,updated_at";
const pageSize = 250;
let sdkPromise;
let session = false;
const publicFreshness = new Map();

function isPasswordRecoveryUrl() {
  if (typeof location === "undefined") return false;
  const hash = new URLSearchParams(location.hash.slice(1));
  const search = new URLSearchParams(location.search);
  return (hash.get("type") ?? search.get("type")) === "recovery";
}

function clearPasswordRecoveryUrl() {
  if (typeof history === "undefined" || typeof location === "undefined") return;
  const query = new URLSearchParams(location.search);
  for (const name of ["code", "type", "access_token", "refresh_token", "token_type", "expires_at", "expires_in", "provider_token"]) {
    query.delete(name);
  }
  const fragment = new URLSearchParams(location.hash.slice(1));
  for (const name of ["code", "type", "access_token", "refresh_token", "token_type", "expires_at", "expires_in", "provider_token"]) {
    fragment.delete(name);
  }
  const remaining = query.toString();
  const remainingFragment = fragment.toString();
  history.replaceState(null, "", location.pathname + (remaining ? "?" + remaining : "") +
    (remainingFragment ? "#" + remainingFragment : ""));
}

function requireLive() {
  if (!live) throw new RequestError("The shared flood-reporting service is not configured.", 503, "not_configured");
}

// Supabase SDK calls include reviewer records, private media, and Auth responses. Use the
// same no-store policy as direct REST calls so those records never enter browser caches.
function noStoreFetch(input, init = {}) {
  return globalThis.fetch(input, { ...init, cache: "no-store" });
}

function notifyAuthExpired(reason) {
  session = false;
  if (typeof globalThis.CustomEvent !== "function" || typeof globalThis.dispatchEvent !== "function") return;
  globalThis.dispatchEvent(new CustomEvent("ppfm:auth-expired", { detail: { reason } }));
}

function rememberFreshness(key, response) {
  if (!key) return;
  const sharedCachedAt = Number(response.headers.get("x-ppfm-cached-at"));
  publicFreshness.set(key, {
    sharedCached: Number.isFinite(sharedCachedAt) && sharedCachedAt > 0,
    updatedAt: Number.isFinite(sharedCachedAt) && sharedCachedAt > 0 ? sharedCachedAt : Date.now()
  });
}

async function adminSdk() {
  requireLive();
  if (!sdkPromise) {
    sdkPromise = loadScript(new URL("../vendor/supabase/supabase.js", import.meta.url).href, () => Boolean(globalThis.supabase))
      .then(() => {
        const sdk = globalThis.supabase.createClient(origin, CFG.SUPABASE_KEY, {
          // Review sessions are intentionally memory-only. A one-time recovery link is the
          // sole exception: Supabase may read it once to let the reviewer set a new password.
          auth: { persistSession: false, detectSessionInUrl: isPasswordRecoveryUrl(), autoRefreshToken: true },
          global: { fetch: noStoreFetch },
          realtime: { worker: false }
        });
        if (typeof sdk.auth.onAuthStateChange === "function") {
          sdk.auth.onAuthStateChange(event => {
            if (event === "SIGNED_OUT" || event === "TOKEN_REFRESH_FAILED") notifyAuthExpired(event);
          });
        }
        return sdk;
      }).catch(error => { sdkPromise = null; throw error; });
  }
  return sdkPromise;
}

export class RequestError extends Error {
  constructor(message, status, code, retryAfter) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const publicErrorMessages = Object.freeze({
  challenge_required: "Complete the security check before submitting.",
  challenge_invalid: "Verification expired or failed. Complete a fresh security check.",
  duplicate: "A recent report already describes flooding nearby at this depth.",
  barangay_mismatch: "Choose the barangay that contains the selected pin.",
  id_conflict: "This report ID was already used. Change the report details and try again.",
  invalid_photo: "Upload a valid JPEG no larger than 500 KB and 800 pixels per side.",
  photo_unavailable: "The public photo is unavailable.",
  report_changed: "The report changed. Refresh the reviewer page and try again.",
  report_not_found: "The report could not be found. Refresh the reviewer page.",
  invalid_request: "Check the selected report and deletion reason, then try again.",
  deletion_failed: "The report was not deleted. Try again.",
  invalid_report: "Check the report details and try again.",
  rate_limited: "Too many report attempts. Try again in a few minutes.",
  unavailable: "The shared service is temporarily unavailable. Try again later."
});

function publicErrorMessage(status, code) {
  if (typeof code === "string" && hasOwn(publicErrorMessages, code)) return publicErrorMessages[code];
  if (status === 401 || status === 403) return "The shared service denied that request.";
  if (status === 413) return "The request is too large. Try a smaller photo or shorter report.";
  if (status === 415) return "The report could not be read. Refresh the page and try again.";
  if (status === 429) return "Too many requests. Try again in a few minutes.";
  if (status >= 500) return "The shared service is temporarily unavailable. Try again later.";
  return "The shared service could not complete that request. Try again.";
}

async function request(path, init = {}) {
  requireLive();
  let response;
  try {
    response = await noStoreFetch(origin + path, {
      ...init,
      headers: { apikey: CFG.SUPABASE_KEY, ...init.headers },
      // Public records still come from the shared service on every request. Never
      // retain report, advisory, or aggregate responses as browser-local data.
      cache: "no-store",
      signal: timeoutSignal(18000)
    });
  } catch {
    throw new RequestError("The shared server could not be reached. Check your connection and try again.", 0, "network");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const code = body && typeof body === "object" ? body.code : undefined;
    const retryAfter = Number(response.headers.get("retry-after"));
    // PostgREST, Storage, and Edge responses can contain implementation details. Public
    // screens need actionable, stable feedback—not raw server, schema, or proxy errors.
    throw new RequestError(publicErrorMessage(response.status, code), response.status, code, retryAfter);
  }
  return response;
}

async function publicRows(table, params, freshnessKey) {
  const rows = [];
  for (let offset = 0; ; ) {
    const query = new URLSearchParams({ ...params, limit: String(pageSize), offset: String(offset) });
    const response = await request("/rest/v1/" + table + "?" + query, { headers: { Prefer: "count=exact" } });
    rememberFreshness(freshnessKey, response);
    const batch = await response.json();
    rows.push(...batch);
    offset += batch.length;
    const range = response.headers.get("content-range")?.split("/");
    const total = Number(range?.[range.length - 1]);
    if (!batch.length || (Number.isFinite(total) ? offset >= total : batch.length < pageSize)) return rows;
  }
}

const SDK_GENERIC_ERROR = "The shared service could not complete that request. Try again.";

function sdkError(error) {
  const status = Number(error?.status) || 0;
  const denied = status === 401 || status === 403 || error?.code === "42501";
  if (denied) notifyAuthExpired("protected-request-denied");
  return new RequestError(
    denied ? "The shared service denied that request." : SDK_GENERIC_ERROR,
    status,
    typeof error?.code === "string" ? error.code : "sdk_error"
  );
}

function result({ data, error, count }) {
  if (error) throw sdkError(error);
  return { data, count };
}

function reviewerMfaFactors(sdk) {
  return Promise.resolve().then(async () => {
    const assurance = result(await sdk.auth.mfa.getAuthenticatorAssuranceLevel()).data;
    if (assurance?.currentLevel === "aal2") return null;
    const factors = result(await sdk.auth.mfa.listFactors()).data;
    const totp = (Array.isArray(factors?.totp) ? factors.totp : [])
      .filter(factor => factor?.status === "verified" && typeof factor.id === "string")
      .map(factor => ({ id: factor.id, label: factor.friendly_name || "Authenticator app" }));
    if (!totp.length) {
      throw new RequestError(
        "A verified reviewer MFA factor is required. Ask the project owner to enroll an authenticator app.",
        403,
        "mfa_required",
      );
    }
    return totp;
  });
}

async function assertReviewer(sdk) {
  if (!result(await sdk.rpc("is_admin")).data) {
    throw new RequestError("The account is not an authorized PPFM reviewer.", 403, "forbidden");
  }
}

export const API = {
  freshness(key) {
    return publicFreshness.get(key) ?? null;
  },

  async listPublic(bounds) {
    const params = {
      select: publicFields,
      status: "eq.verified",
      public_lat: "not.is.null",
      public_lng: "not.is.null",
      order: "public_reported_at.desc,id.desc"
    };
    if (bounds) {
      params.and = `(public_lat.gte.${bounds.south},public_lat.lte.${bounds.north},public_lng.gte.${bounds.west},public_lng.lte.${bounds.east})`;
    }
    return publicRows("reports", params, "reports");
  },

  async proneCells() {
    const params = new URLSearchParams({
      min_reports: String(CFG.PRONE_MIN), days: String(CFG.PRONE_DAYS), cell_size: String(CFG.CELL)
    });
    return request("/rest/v1/rpc/prone_cells?" + params).then(response => {
      rememberFreshness("prone-cells", response);
      return response.json();
    });
  },

  async publicStats() {
    return request("/rest/v1/rpc/public_stats").then(response => {
      rememberFreshness("stats", response);
      return response.json();
    });
  },

  async add(report, token) {
    if (CFG.REPORT_MODE !== "edge") {
      throw new RequestError("Protected report intake is not enabled.", 503, "intake_unavailable");
    }
    if (!token) throw new RequestError("Complete the security check before submitting.", 400, "challenge_required");
    await request("/functions/v1/submit-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...report, turnstile_token: token })
    });
  },

  async requestPasswordReset(email) {
    const sdk = await adminSdk();
    result(await sdk.auth.resetPasswordForEmail(email, { redirectTo: CFG.PASSWORD_RESET_REDIRECT_URL }));
  },

  async openPasswordRecovery() {
    if (!isPasswordRecoveryUrl()) return false;
    try {
      const sdk = await adminSdk();
      const { data, error } = await sdk.auth.getSession();
      if (error) throw error;
      return Boolean(data.session);
    } finally {
      // Remove one-time recovery material even when Auth cannot finish initialization.
      clearPasswordRecoveryUrl();
    }
  },

  async updatePassword(password) {
    if (typeof password !== "string" || password.length < REVIEWER_PASSWORD_MIN_LENGTH) {
      throw new RequestError("Use at least " + REVIEWER_PASSWORD_MIN_LENGTH + " characters for your new password.", 400, "weak_password");
    }
    const sdk = await adminSdk();
    result(await sdk.auth.updateUser({ password }));
  },

  async login(email, password) {
    const sdk = await adminSdk();
    result(await sdk.auth.signInWithPassword({ email, password }));
    try {
      const factors = await reviewerMfaFactors(sdk);
      if (factors) return { mfaRequired: true, factors };
      await assertReviewer(sdk);
      session = true;
      return { mfaRequired: false, factors: [] };
    } catch (error) {
      await sdk.auth.signOut({ scope: "local" });
      throw error;
    }
  },

  async verifyMfa(factorId, code) {
    if (typeof factorId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(factorId)
      || typeof code !== "string" || !/^\d{6,8}$/.test(code)) {
      throw new RequestError("Enter the current code from your authenticator app.", 400, "mfa_invalid");
    }
    const sdk = await adminSdk();
    try {
      result(await sdk.auth.mfa.challengeAndVerify({ factorId, code }));
    } catch (error) {
      if (error instanceof RequestError && error.status >= 400 && error.status < 500) {
        throw new RequestError("That verification code was not accepted. Check the code and try again.", error.status, "mfa_invalid");
      }
      throw error;
    }
    try {
      const assurance = result(await sdk.auth.mfa.getAuthenticatorAssuranceLevel()).data;
      if (assurance?.currentLevel !== "aal2") {
        throw new RequestError("MFA verification did not produce a secure reviewer session.", 403, "mfa_required");
      }
      await assertReviewer(sdk);
      session = true;
    } catch (error) {
      await sdk.auth.signOut({ scope: "local" }).catch(() => {});
      throw error;
    }
  },

  async logout() {
    session = false;
    if (!live) return;
    const sdk = await adminSdk();
    const response = await sdk.auth.signOut({ scope: "local" });
    if (response?.error) throw sdkError(response.error);
  },

  async metrics() {
    return (await request("/rest/v1/rpc/report_metrics")).json();
  },

  async listAdmin(filters = {}, offset = 0, limit = 25) {
    if (!session) throw new Error("Log in to review reports.");
    const sdk = await adminSdk();
    const page = result(await sdk.rpc("admin_report_page", {
      filter_status: filters.status || null,
      filter_barangay: filters.barangay || null,
      filter_from: filters.from || null,
      filter_to: filters.to || null,
      page_offset: offset,
      page_limit: limit
    })).data;
    return { rows: Array.isArray(page?.rows) ? page.rows : [], count: Number(page?.count) || 0 };
  },

  async adminCounts() {
    if (!session) throw new Error("Log in to review reports.");
    const sdk = await adminSdk();
    const counts = result(await sdk.rpc("admin_report_counts")).data;
    return ["pending", "verified", "rejected"].map(status => Number(counts?.[status]) || 0);
  },

  async possibleDuplicates(id) {
    if (!session) throw new Error("Log in to review reports.");
    const sdk = await adminSdk();
    const rows = result(await sdk.rpc("admin_possible_duplicates", {
      target_report_id: id,
      max_results: 5
    })).data;
    return Array.isArray(rows) ? rows : [];
  },

  async publicMapClusters(bounds, zoom, filters = {}) {
    const params = new URLSearchParams({
      p_south: String(bounds.south),
      p_west: String(bounds.west),
      p_north: String(bounds.north),
      p_east: String(bounds.east),
      p_zoom: String(Math.round(zoom))
    });
    if (filters.depth) params.set("p_depth", filters.depth);
    if (filters.barangay) params.set("p_barangay", filters.barangay);
    if (filters.from) params.set("p_from", filters.from);
    return request("/rest/v1/rpc/public_map_clusters?" + params)
      .then(response => {
        rememberFreshness("reports", response);
        return response.json();
      });
  },

  async review(ids, status, reason, publication = null) {
    if (!session) throw new Error("Log in to review reports.");
    const sdk = await adminSdk();
    return result(await sdk.rpc("review_reports", {
      report_ids: ids,
      new_status: status,
      reason,
      new_location_visibility: publication?.location ?? null,
      new_photo_visibility: publication?.photo ?? null,
      new_note_visibility: publication?.note ?? null,
      new_public_note: publication?.publicNote ?? null
    })).data;
  },

  async setPublication(ids, publication) {
    if (!session) throw new Error("Log in to manage public report release.");
    const sdk = await adminSdk();
    return result(await sdk.rpc("set_report_publication", {
      report_ids: ids,
      new_location_visibility: publication.location,
      new_photo_visibility: publication.photo,
      new_note_visibility: publication.note,
      new_public_note: publication.publicNote ?? null
    })).data;
  },

  async deleteReport(report, reason) {
    if (!session) throw new Error("Log in to delete reports.");
    const sdk = await adminSdk();
    const reviewerSession = result(await sdk.auth.getSession()).data?.session;
    if (!reviewerSession?.access_token) {
      notifyAuthExpired("admin-delete-session-missing");
      throw new RequestError("The shared service denied that request.", 401, "unauthorized");
    }
    try {
      const response = await request("/functions/v1/admin-delete-report", {
        method: "POST",
        headers: { authorization: "Bearer " + reviewerSession.access_token, "content-type": "application/json" },
        body: JSON.stringify({
          report_id: report.id,
          photo_path: report.photo_path ?? null,
          reason
        })
      });
      return response.json();
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) notifyAuthExpired("admin-delete-unauthorized");
      throw error;
    }
  },

  async subscribe(onNew, onStatus) {
    const sdk = await adminSdk();
    const channel = sdk.channel("admin-report-intake")
      // Realtime carries a queue signal only; exact report rows remain in reviewer RPCs.
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "report_notifications" }, onNew)
      .subscribe(onStatus);
    return () => sdk.removeChannel(channel);
  },

  async advisories(admin = false) {
    const active = row => Date.parse(row.expires_at) > Date.now();
    if (!admin) return (await publicRows("advisories", { select: advisoryFields, order: "created_at.desc,id.desc" }, "advisories")).filter(active);
    const sdk = await adminSdk();
    const rows = [];
    for (let offset = 0; ; ) {
      const { data, count } = result(await sdk.from("advisories").select(advisoryFields, { count: "exact" })
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + pageSize - 1));
      rows.push(...data);
      offset += data.length;
      if (!data.length || offset >= count) return rows;
    }
  },

  async saveAdvisory(id, fields) {
    if (!session) throw new Error("Log in to manage advisories.");
    const sdk = await adminSdk();
    result(await (id ? sdk.from("advisories").update(fields).eq("id", id) : sdk.from("advisories").insert(fields))
      .select("id").single());
  },

  async deleteAdvisory(id) {
    if (!session) throw new Error("Log in to manage advisories.");
    const sdk = await adminSdk();
    result(await sdk.from("advisories").delete().eq("id", id).select("id").single());
  },

  async photo(report, admin = false) {
    if (!report.photo_path || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/i.test(report.photo_path)) return null;
    let photo;
    if (admin) {
      const sdk = await adminSdk();
      const session = result(await sdk.auth.getSession()).data?.session;
      if (!session?.access_token) {
        notifyAuthExpired("admin-photo-session-missing");
        throw new RequestError("The shared service denied that request.", 401, "unauthorized");
      }
      // Reviewer previews go through the admin-photo Edge Function instead of a
      // direct browser-to-Storage download. The function re-checks the caller's
      // AAL2 reviewer session and allowlist membership, confirms the object is
      // this report's attached photo, then proxies the private JPEG with the
      // server key — the same no-store pattern public-photo uses for released
      // photos. Direct Storage downloads from the browser failed for pending
      // photos even though the object existed and the reviewer RPC session was
      // valid, leaving moderators unable to inspect a photo before release.
      try {
        photo = await (await request(
          "/functions/v1/admin-photo?path=" + encodeURIComponent(report.photo_path),
          { headers: { authorization: "Bearer " + session.access_token } },
        )).blob();
      } catch (error) {
        if (error instanceof RequestError && (error.status === 401 || error.status === 403)) {
          notifyAuthExpired("protected-request-denied");
        }
        throw error;
      }
    } else {
      photo = await (await request(
        "/functions/v1/public-photo?path=" + encodeURIComponent(report.photo_path),
      )).blob();
    }
    return photo.type === "image/jpeg" && photo.size <= CFG.MAX_PHOTO_BYTES ? URL.createObjectURL(photo) : null;
  }
};
