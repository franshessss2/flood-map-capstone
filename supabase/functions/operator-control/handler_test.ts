import { deepEqual, equal } from "node:assert/strict";
import { createOperatorControlHandler, OperatorIdentity, OperatorMode } from "./handler.ts";

const operator: OperatorIdentity = { userId: "11111111-1111-4111-8111-111111111111" };
const requestId = "22222222-2222-4222-8222-222222222222";

function request(body: unknown, init: RequestInit = {}) {
  return new Request("https://example.test/functions/v1/operator-control", {
    method: "POST",
    headers: { authorization: "Bearer test-access-token-1234567890", "content-type": "application/json" },
    body: JSON.stringify(body),
    ...init,
  });
}

function handlerFor({ authenticated = operator }: { authenticated?: OperatorIdentity | null } = {}) {
  const dispatched: Array<{ mode: OperatorMode; requestId: string; userId: string }> = [];
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(authenticated),
    claim: () => Promise.resolve("claimed"),
    dispatch: (mode, id, identity) => {
      dispatched.push({ mode, requestId: id, userId: identity.userId });
      return Promise.resolve();
    },
  });
  return { handler, dispatched };
}

function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

Deno.test("a valid maintenance request dispatches only after operator authentication", async () => {
  const { handler, dispatched } = handlerFor();
  const response = await handler(request({ mode: "maintenance", request_id: requestId }));

  equal(response.status, 202);
  deepEqual(await json(response), {
    status: "accepted",
    mode: "maintenance",
    request_id: requestId,
    replayed: false,
  });
  deepEqual(dispatched, [{ mode: "maintenance", requestId, userId: operator.userId }]);
});

Deno.test("the claim is bound to the authenticated operator before dispatch", async () => {
  let claimed: { mode: OperatorMode; requestId: string; userId: string } | null = null;
  let dispatchObservedClaim = false;
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(operator),
    claim: (mode, id, identity) => {
      claimed = { mode, requestId: id, userId: identity.userId };
      return Promise.resolve("claimed");
    },
    dispatch: () => {
      dispatchObservedClaim = claimed !== null;
      return Promise.resolve();
    },
  });

  const response = await handler(request({ mode: "deployed", request_id: requestId }));

  equal(response.status, 202);
  deepEqual(claimed, { mode: "deployed", requestId, userId: operator.userId });
  equal(dispatchObservedClaim, true);
});

Deno.test("a valid deployed request passes the exact requested mode to the dispatcher", async () => {
  const { handler, dispatched } = handlerFor();
  const response = await handler(request({ mode: "deployed", request_id: requestId.toUpperCase() }));

  equal(response.status, 202);
  equal(dispatched[0]?.mode, "deployed");
  equal(dispatched[0]?.requestId, requestId);
});

Deno.test("missing or malformed authorization fails before reading a deployment request", async () => {
  const { handler, dispatched } = handlerFor();
  const response = await handler(request({ mode: "maintenance", request_id: requestId }, {
    headers: { "content-type": "application/json" },
  }));

  equal(response.status, 401);
  equal((await json(response)).code, "unauthorized");
  equal(dispatched.length, 0);
});

Deno.test("an account outside the database allowlist cannot dispatch either mode", async () => {
  const { handler, dispatched } = handlerFor({ authenticated: null });
  const response = await handler(request({ mode: "deployed", request_id: requestId }));

  equal(response.status, 403);
  equal((await json(response)).code, "forbidden");
  equal(dispatched.length, 0);
});

Deno.test("invalid modes, request IDs, and extra fields are rejected", async () => {
  for (
    const body of [
      { mode: "maintenance", request_id: "not-a-uuid" },
      { mode: "preview", request_id: requestId },
      { mode: "deployed", request_id: requestId, url: "https://example.test" },
    ]
  ) {
    const { handler, dispatched } = handlerFor();
    const response = await handler(request(body));
    equal(response.status, 400);
    equal((await json(response)).code, "invalid_request");
    equal(dispatched.length, 0);
  }
});

Deno.test("non-POST requests do not invoke authentication or deployment", async () => {
  let authenticated = false;
  const handler = createOperatorControlHandler({
    authenticate: () => {
      authenticated = true;
      return Promise.resolve(operator);
    },
    claim: () => Promise.resolve("claimed"),
    dispatch: () => Promise.reject(new Error("must not dispatch")),
  });
  const response = await handler(request({}, { method: "GET", body: undefined }));

  equal(response.status, 405);
  equal(authenticated, false);
  equal(response.headers.get("allow"), "POST");
});

Deno.test("a replayed request is accepted without dispatching a second workflow", async () => {
  let dispatched = 0;
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(operator),
    claim: () => Promise.resolve("replayed"),
    dispatch: () => {
      dispatched += 1;
      return Promise.reject(new Error("must not dispatch a replay"));
    },
  });

  const response = await handler(request({ mode: "maintenance", request_id: requestId }));

  equal(response.status, 202);
  deepEqual(await json(response), {
    status: "accepted",
    mode: "maintenance",
    request_id: requestId,
    replayed: true,
  });
  equal(dispatched, 0);
});

Deno.test("a failed dispatch cannot be retried with the same claimed request ID", async () => {
  let claims = 0;
  let dispatches = 0;
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(operator),
    claim: () => {
      claims += 1;
      return Promise.resolve(claims === 1 ? "claimed" : "replayed");
    },
    dispatch: () => {
      dispatches += 1;
      return Promise.reject(new Error("GitHub dispatch failed"));
    },
  });

  const first = await handler(request({ mode: "maintenance", request_id: requestId }));
  equal(first.status, 503);
  equal((await json(first)).code, "unavailable");

  const second = await handler(request({ mode: "maintenance", request_id: requestId }));
  equal(second.status, 202);
  deepEqual(await json(second), {
    status: "accepted",
    mode: "maintenance",
    request_id: requestId,
    replayed: true,
  });
  equal(claims, 2);
  equal(dispatches, 1);
});

Deno.test("the server-side operator request limit returns a retryable response", async () => {
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(operator),
    claim: () => Promise.resolve("rate_limited"),
    dispatch: () => Promise.reject(new Error("must not dispatch")),
  });

  const response = await handler(request({ mode: "deployed", request_id: requestId }));

  equal(response.status, 429);
  equal(response.headers.get("retry-after"), "60");
  equal((await json(response)).code, "rate_limited");
});

Deno.test("a request ID conflict cannot dispatch a different mode", async () => {
  const handler = createOperatorControlHandler({
    authenticate: () => Promise.resolve(operator),
    claim: () => Promise.resolve("conflict"),
    dispatch: () => Promise.reject(new Error("must not dispatch a conflict")),
  });

  const response = await handler(request({ mode: "deployed", request_id: requestId }));

  equal(response.status, 409);
  equal((await json(response)).code, "request_conflict");
});
