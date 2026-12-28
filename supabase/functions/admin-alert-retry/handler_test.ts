import { deepEqual, equal } from "node:assert/strict";
import { createAdminAlertRetryHandler } from "./handler.ts";
import type { AlertProcessOutcome } from "../admin-alert/handler.ts";

const webhookSecret = "test-webhook-secret-with-at-least-32-bytes";
const reportA = "11111111-1111-4111-8111-111111111111";
const reportB = "22222222-2222-4222-8222-222222222222";
const reportC = "33333333-3333-4333-8333-333333333333";

function retryRequest({ method = "POST", secret = webhookSecret }: {
  method?: string;
  secret?: string | null;
} = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (secret !== null) headers.set("x-flood-webhook-secret", secret);
  return new Request("https://example.test/functions/v1/admin-alert-retry", {
    method,
    headers,
    body: method === "POST" ? JSON.stringify({}) : undefined,
  });
}

function retryHandlerFor({
  due = [],
  outcomes = new Map<string, AlertProcessOutcome>(),
  failing = new Set<string>(),
}: {
  due?: string[];
  outcomes?: Map<string, AlertProcessOutcome>;
  failing?: Set<string>;
} = {}) {
  const processed: string[] = [];
  let listed = 0;
  const handler = createAdminAlertRetryHandler({
    secret: () => webhookSecret,
    listDueAttempts: (limit) => {
      listed++;
      return Promise.resolve(due.slice(0, limit));
    },
    processReport: (id) => {
      processed.push(id);
      if (failing.has(id)) return Promise.reject(new Error("Alert provider rejected the request (500)"));
      return Promise.resolve(outcomes.get(id) ?? "sent");
    },
  });
  return { handler, processed, listed: () => listed };
}

Deno.test("unsigned retry calls are rejected before any outbox work", async () => {
  const { handler, listed } = retryHandlerFor({ due: [reportA] });
  equal((await handler(retryRequest({ method: "GET" }))).status, 405);
  equal((await handler(retryRequest({ secret: "wrong-secret-wrong-secret-wrong" }))).status, 401);
  equal((await handler(retryRequest({ secret: null }))).status, 401);
  equal(listed(), 0);
});

Deno.test("due attempts are processed once each and tallied by outcome", async () => {
  const { handler, processed } = retryHandlerFor({
    due: [reportA, reportB, reportC, reportA, "not-a-uuid"],
    outcomes: new Map([
      [reportA, "sent"],
      [reportB, "skipped_duplicate_or_exhausted"],
    ]),
    failing: new Set([reportC]),
  });
  const response = await handler(retryRequest());
  equal(response.status, 200);
  deepEqual(processed, [reportA, reportB, reportC]);
  deepEqual(await response.json(), {
    processed: 3,
    outcomes: { sent: 1, skipped_duplicate_or_exhausted: 1 },
    failed: 1,
  });
});

Deno.test("an empty due list is a no-op success", async () => {
  const { handler, processed } = retryHandlerFor();
  const response = await handler(retryRequest());
  equal(response.status, 200);
  deepEqual(processed, []);
  deepEqual(await response.json(), { processed: 0, outcomes: {}, failed: 0 });
});
