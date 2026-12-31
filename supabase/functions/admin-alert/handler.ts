import { timingSafeEqual } from "node:crypto";
import {
  handleError,
  isRecord,
  readJson,
  requireEnv,
  respond,
  supabase,
  uuidPattern,
} from "../_shared/http.ts";

const maxAttempts = 5;
const retryDelayMs = 5 * 60_000;

type AlertReport = { id: string; created_at: string; status: string };
type AlertOutcome = "sent" | "failed" | "skipped";

type AdminAlertDependencies = {
  secret?: () => string;
  dashboardUrl?: () => string;
  fetchReport?: (id: string) => Promise<AlertReport | null>;
  recordAttempt?: (id: string) => Promise<number | null>;
  markOutcome?: (id: string, outcome: AlertOutcome, errorCode?: string) => Promise<void>;
  sendEmail?: (
    payload: { id: string; dashboardUrl: string; attempt: number },
  ) => Promise<{ ok: boolean; status: number }>;
  now?: () => number;
};

export type AlertProcessOutcome =
  | "sent"
  | "skipped_not_pending"
  | "skipped_outside_delivery_window"
  | "skipped_duplicate_or_exhausted";

export function matchesSignature(request: Request, expectedSecret: string) {
  const encoder = new TextEncoder();
  const actual = encoder.encode(request.headers.get("x-flood-webhook-secret") ?? "");
  const expected = encoder.encode(expectedSecret);
  if (expected.length < 32) throw new Error("Webhook secret must have at least 32 bytes");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function adminDashboardUrl() {
  const value = requireEnv("ADMIN_DASHBOARD_URL");
  try {
    const app = new URL(value);
    if (
      app.protocol !== "https:" || app.username || app.password || app.pathname !== "/" || app.search ||
      app.hash
    ) {
      throw new Error();
    }
    app.hash = "admin";
    return app.href;
  } catch {
    throw new Error("ADMIN_DASHBOARD_URL must be an HTTPS origin without credentials or URL components");
  }
}

async function defaultFetchReport(id: string): Promise<AlertReport | null> {
  const response = await supabase(
    `/rest/v1/reports?select=id,created_at,status&id=eq.${id}&status=eq.pending&limit=1`,
  );
  const [report] = await response.json();
  return report ?? null;
}

// The outbox is best-effort by design: if supabase/alert-outbox.sql has not been
// applied yet (or the table is unreachable), the alert still sends exactly as it did
// before the outbox existed. Attempts are read-then-upserted by the single webhook
// sender; the Resend idempotency key below remains the provider-level duplicate guard.
async function defaultRecordAttempt(id: string): Promise<number | null> {
  // `stage` identifies which REST call failed in the log line below; the
  // best-effort catch stays behavior-identical (record nothing, send anyway).
  let stage = "existing-check";
  try {
    const existingResponse = await supabase(
      `/rest/v1/alert_outbox?select=status,attempts&report_id=eq.${id}&limit=1`,
    );
    const [existing] = await existingResponse.json();
    if (existing?.status === "sent" || existing?.status === "skipped") return null;
    const attempts = (Number(existing?.attempts) || 0) + 1;
    if (attempts > maxAttempts) {
      await defaultMarkOutcome(id, "failed", "attempts_exhausted");
      return null;
    }
    const nowIso = new Date().toISOString();
    stage = "upsert";
    await supabase(`/rest/v1/alert_outbox?on_conflict=report_id`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        report_id: id,
        status: "sending",
        attempts,
        last_error: null,
        last_attempt_at: nowIso,
        next_attempt_at: null,
        updated_at: nowIso,
      }),
    });
    return attempts;
  } catch (error) {
    // Log stage + error class only (the shared helper never attaches bodies or
    // row values): a silently missing outbox row would hide why retries never arm.
    console.error(
      `alert_outbox attempt record failed during ${stage}: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return 1;
  }
}

async function defaultMarkOutcome(id: string, outcome: AlertOutcome, errorCode?: string) {
  try {
    const now = Date.now();
    await supabase(`/rest/v1/alert_outbox?report_id=eq.${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({
        status: outcome,
        last_error: errorCode ?? null,
        next_attempt_at: outcome === "failed" ? new Date(now + retryDelayMs).toISOString() : null,
        updated_at: new Date(now).toISOString(),
      }),
    });
  } catch (error) {
    // A missing outbox row/table must never change the alert response path.
    console.error(
      `alert_outbox outcome record failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }
}

function defaultSendEmail(payload: { id: string; dashboardUrl: string }) {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`,
      "content-type": "application/json",
      // Resend guarantees deduplication for 24 hours from the first successful delivery attempt.
      "idempotency-key": `pending-report/${payload.id}`,
    },
    body: JSON.stringify({
      from: requireEnv("ALERT_FROM_EMAIL"),
      to: requireEnv("ALERT_TO_EMAIL").split(",").map((address) => address.trim()),
      subject: "New Puerto Princesa flood report",
      text: [
        "A flood report entered the CDRRMO review queue.",
        `Report ID: ${payload.id}`,
        `Open the dashboard: ${payload.dashboardUrl}`,
      ].join("\n"),
    }),
  });
}

// Shared alert core used by the INSERT webhook (admin-alert) and the scheduled
// retry worker (admin-alert-retry). Returns the outcome status the webhook has
// always responded with; throws when the provider rejects the send (after the
// failure has been recorded in the outbox) so callers map it to unavailable.
export async function processPendingReport(
  id: string,
  deps: AdminAlertDependencies = {},
): Promise<AlertProcessOutcome> {
  const dashboardUrl = deps.dashboardUrl ?? adminDashboardUrl;
  const fetchReport = deps.fetchReport ?? defaultFetchReport;
  const recordAttempt = deps.recordAttempt ?? defaultRecordAttempt;
  const markOutcome = deps.markOutcome ?? defaultMarkOutcome;
  const sendEmail = deps.sendEmail ?? defaultSendEmail;
  const now = deps.now ?? Date.now;

  async function safeMark(outcome: AlertOutcome, errorCode?: string) {
    try {
      await markOutcome(id, outcome, errorCode);
    } catch {
      console.error("Alert outbox outcome could not be recorded");
    }
  }

  // Webhooks and retries are asynchronous. Re-check the current row state so a
  // delayed notification cannot email reviewers about a report already reviewed.
  const report = await fetchReport(id);
  if (!report) {
    await safeMark("skipped", "not_pending");
    return "skipped_not_pending";
  }
  const age = now() - Date.parse(report.created_at);
  if (!Number.isFinite(age) || age > 24 * 60 * 60 * 1_000 || age < -60_000) {
    await safeMark("skipped", "outside_window");
    return "skipped_outside_delivery_window";
  }

  let attempt = 1;
  try {
    const recorded = await recordAttempt(id);
    if (recorded === null) return "skipped_duplicate_or_exhausted";
    attempt = recorded;
  } catch {
    console.error("Alert outbox attempt could not be recorded; sending anyway");
  }

  const email = await sendEmail({ id, dashboardUrl: dashboardUrl(), attempt });
  if (!email.ok) {
    await safeMark("failed", `resend_${email.status}`);
    throw new Error(`Alert provider rejected the request (${email.status})`);
  }
  await safeMark("sent");
  return "sent";
}

export function createAdminAlertHandler(deps: AdminAlertDependencies = {}) {
  const secret = deps.secret ?? (() => requireEnv("REPORT_WEBHOOK_SECRET"));

  return async (request: Request) => {
    try {
      if (request.method !== "POST") {
        const headers = new Headers({ allow: "POST" });
        return respond({ code: "method_not_allowed" }, 405, headers);
      }
      if (!matchesSignature(request, secret())) return respond({ code: "unauthorized" }, 401);
      const event = await readJson(request, 65_536);
      if (
        !isRecord(event) || event.type !== "INSERT" || event.schema !== "public" || event.table !== "reports" ||
        !isRecord(event.record) || event.record.status !== "pending" ||
        typeof event.record.id !== "string" || !uuidPattern.test(event.record.id)
      ) {
        return respond({ code: "invalid_event" }, 400);
      }

      const id = event.record.id.toLowerCase();
      const status = await processPendingReport(id, deps);
      return respond({ status });
    } catch (error) {
      return handleError(error);
    }
  };
}
