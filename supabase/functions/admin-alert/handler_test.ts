import { deepEqual, equal } from "node:assert/strict";
import { createAdminAlertHandler } from "./handler.ts";

const reportId = "11111111-1111-4111-8111-111111111111";
const webhookSecret = "test-webhook-secret-with-at-least-32-bytes";
const dashboardUrl = "https://flood-map-capstone.pages.dev/#admin";

function webhookRequest({
  method = "POST",
  secret = webhookSecret,
  record = { id: reportId, status: "pending" },
}: {
  method?: string;
  secret?: string | null;
  record?: Record<string, unknown>;
} = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (secret !== null) headers.set("x-flood-webhook-secret", secret);
  return new Request("https://example.test/functions/v1/admin-alert", {
    method,
    headers,
    body: method === "POST" ? JSON.stringify({ type: "INSERT", schema: "public", table: "reports", record }) : undefined,
  });
}

function handlerFor({
  report = { id: reportId, created_at: new Date().toISOString(), status: "pending" },
  attempt = 1,
  emailOk = true,
  emailStatus = 200,
}: {
  report?: { id: string; created_at: string; status: string } | null;
  attempt?: number | null;
  emailOk?: boolean;
  emailStatus?: number;
} = {}) {
  const outcomes: Array<{ id: string; outcome: string; errorCode?: string }> = [];
  const sent: Array<{ id: string; dashboardUrl: string; attempt: number }> = [];
  const handler = createAdminAlertHandler({
    secret: () => webhookSecret,
    dashboardUrl: () => dashboardUrl,
    fetchReport: () => Promise.resolve(report),
    recordAttempt: () => Promise.resolve(attempt),
    markOutcome: (id, outcome, errorCode) => {
      outcomes.push({ id, outcome, errorCode });
      return Promise.resolve();
    },
    sendEmail: (payload) => {
      sent.push(payload);
      return Promise.resolve({ ok: emailOk, status: emailStatus });
    },
    now: () => Date.now(),
  });
  return { handler, outcomes, sent };
}

Deno.test("unsigned or malformed webhook calls are rejected before any email", async () => {
  const { handler, sent } = handlerFor();
  equal((await handler(webhookRequest({ method: "GET" }))).status, 405);
  equal((await handler(webhookRequest({ secret: "wrong-secret-wrong-secret-wrong" }))).status, 401);
  equal((await handler(webhookRequest({ secret: null }))).status, 401);
  equal((await handler(webhookRequest({ record: { id: "not-a-uuid", status: "pending" } }))).status, 400);
  deepEqual(sent, []);
});

Deno.test("a pending report is emailed once and marked sent in the outbox", async () => {
  const { handler, outcomes, sent } = handlerFor({ attempt: 2 });
  const response = await handler(webhookRequest());
  equal(response.status, 200);
  deepEqual(await response.json(), { status: "sent" });
  deepEqual(sent, [{ id: reportId, dashboardUrl, attempt: 2 }]);
  deepEqual(outcomes, [{ id: reportId, outcome: "sent", errorCode: undefined }]);
});

Deno.test("an already-reviewed report is skipped without emailing", async () => {
  const { handler, outcomes, sent } = handlerFor({ report: null });
  const response = await handler(webhookRequest());
  deepEqual(await response.json(), { status: "skipped_not_pending" });
  deepEqual(sent, []);
  deepEqual(outcomes, [{ id: reportId, outcome: "skipped", errorCode: "not_pending" }]);
});

Deno.test("a duplicate exhausted attempt never reaches the provider", async () => {
  const { handler, sent } = handlerFor({ attempt: null });
  const response = await handler(webhookRequest());
  deepEqual(await response.json(), { status: "skipped_duplicate_or_exhausted" });
  deepEqual(sent, []);
});

Deno.test("a provider failure is recorded in the outbox and surfaced as unavailable", async () => {
  const { handler, outcomes } = handlerFor({ emailOk: false, emailStatus: 500 });
  const response = await handler(webhookRequest());
  equal(response.status, 503);
  deepEqual(outcomes, [{ id: reportId, outcome: "failed", errorCode: "resend_500" }]);
});
