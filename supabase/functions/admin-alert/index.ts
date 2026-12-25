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

function matchesSignature(request: Request) {
  const encoder = new TextEncoder();
  const actual = encoder.encode(request.headers.get("x-flood-webhook-secret") ?? "");
  const expected = encoder.encode(requireEnv("REPORT_WEBHOOK_SECRET"));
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

Deno.serve(async (request: Request) => {
  try {
    if (request.method !== "POST") {
      const headers = new Headers({ allow: "POST" });
      return respond({ code: "method_not_allowed" }, 405, headers);
    }
    if (!matchesSignature(request)) return respond({ code: "unauthorized" }, 401);
    const event = await readJson(request, 65_536);
    if (
      !isRecord(event) || event.type !== "INSERT" || event.schema !== "public" || event.table !== "reports" ||
      !isRecord(event.record) || event.record.status !== "pending" ||
      typeof event.record.id !== "string" || !uuidPattern.test(event.record.id)
    ) {
      return respond({ code: "invalid_event" }, 400);
    }

    const id = event.record.id.toLowerCase();
    // Webhooks are asynchronous. Re-check the current row state so a delayed INSERT
    // notification cannot email reviewers about a report that was already reviewed.
    const response = await supabase(
      `/rest/v1/reports?select=id,created_at,status&id=eq.${id}&status=eq.pending&limit=1`,
    );
    const [report] = await response.json();
    if (!report) return respond({ status: "skipped_not_pending" });
    const age = Date.now() - Date.parse(report.created_at);
    // Resend guarantees deduplication for 24 hours from the first successful delivery attempt.
    if (!Number.isFinite(age) || age > 24 * 60 * 60 * 1_000 || age < -60_000) {
      return respond({ status: "skipped_outside_delivery_window" });
    }

    const dashboardUrl = adminDashboardUrl();
    const email = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`,
        "content-type": "application/json",
        "idempotency-key": `pending-report/${id}`,
      },
      body: JSON.stringify({
        from: requireEnv("ALERT_FROM_EMAIL"),
        to: requireEnv("ALERT_TO_EMAIL").split(",").map((address) => address.trim()),
        subject: "New Puerto Princesa flood report",
        text: [
          "A flood report entered the CDRRMO review queue.",
          `Report ID: ${id}`,
          `Open the dashboard: ${dashboardUrl}`,
        ].join("\n"),
      }),
    });
    if (!email.ok) throw new Error(`Alert provider rejected the request (${email.status})`);
    return respond({ status: "sent" });
  } catch (error) {
    return handleError(error);
  }
});
