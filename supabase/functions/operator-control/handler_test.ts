import { equal, deepEqual } from "node:assert/strict";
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
  deepEqual(await json(response), { status: "accepted", mode: "maintenance", request_id: requestId });
  deepEqual(dispatched, [{ mode: "maintenance", requestId, userId: operator.userId }]);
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
  for (const body of [
    { mode: "maintenance", request_id: "not-a-uuid" },
    { mode: "preview", request_id: requestId },
    { mode: "deployed", request_id: requestId, url: "https://example.test" },
  ]) {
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
    dispatch: () => Promise.reject(new Error("must not dispatch")),
  });
  const response = await handler(request({}, { method: "GET", body: undefined }));

  equal(response.status, 405);
  equal(authenticated, false);
  equal(response.headers.get("allow"), "POST");
});
