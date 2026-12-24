import { deepEqual, equal } from "node:assert/strict";
import { ClaimConsumption, createDeploymentVerifyHandler, DeploymentMode } from "./handler.ts";

const requestId = "22222222-2222-4222-8222-222222222222";
const proof = "a".repeat(64);

function request(body: unknown, init: RequestInit = {}) {
  return new Request("https://example.test/functions/v1/deployment-verify", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-ppfm-deployment-proof": proof,
    },
    body: JSON.stringify(body),
    ...init,
  });
}

function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

function handlerFor(
  { validProof = true, consumed = "consumed" as ClaimConsumption }: {
    validProof?: boolean;
    consumed?: ClaimConsumption;
  } = {},
) {
  const consumedClaims: Array<{ mode: DeploymentMode; requestId: string }> = [];
  const handler = createDeploymentVerifyHandler({
    verifyProof: () => Promise.resolve(validProof),
    consume: (mode, id) => {
      consumedClaims.push({ mode, requestId: id });
      return Promise.resolve(consumed);
    },
  });
  return { handler, consumedClaims };
}

Deno.test("a valid proof consumes exactly the requested deployment claim", async () => {
  const { handler, consumedClaims } = handlerFor();
  const response = await handler(request({ mode: "deployed", request_id: requestId }));

  equal(response.status, 200);
  deepEqual(await json(response), { status: "verified", mode: "deployed", request_id: requestId });
  deepEqual(consumedClaims, [{ mode: "deployed", requestId }]);
});

Deno.test("an invalid proof cannot consume a deployment claim", async () => {
  const { handler, consumedClaims } = handlerFor({ validProof: false });
  const response = await handler(request({ mode: "maintenance", request_id: requestId }));

  equal(response.status, 401);
  equal((await json(response)).code, "invalid_proof");
  equal(consumedClaims.length, 0);
});

Deno.test("an already-used or missing claim cannot authorize a second workflow", async () => {
  let consumed = false;
  const consumedClaims: Array<{ mode: DeploymentMode; requestId: string }> = [];
  const handler = createDeploymentVerifyHandler({
    verifyProof: () => Promise.resolve(true),
    consume: (mode, id) => {
      consumedClaims.push({ mode, requestId: id });
      if (consumed) return Promise.resolve("unavailable" as ClaimConsumption);
      consumed = true;
      return Promise.resolve("consumed" as ClaimConsumption);
    },
  });

  const first = await handler(request({ mode: "maintenance", request_id: requestId }));
  const second = await handler(request({ mode: "maintenance", request_id: requestId }));

  equal(first.status, 200);
  equal(second.status, 409);
  equal((await json(second)).code, "claim_unavailable");
  deepEqual(consumedClaims, [
    { mode: "maintenance", requestId },
    { mode: "maintenance", requestId },
  ]);
});

Deno.test("an unavailable claim is reported without authorizing the workflow", async () => {
  const { handler, consumedClaims } = handlerFor({ consumed: "unavailable" });
  const response = await handler(request({ mode: "maintenance", request_id: requestId }));

  equal(response.status, 409);
  equal((await json(response)).code, "claim_unavailable");
  equal(consumedClaims.length, 1);
});

Deno.test("invalid deployment requests and methods fail before proof verification", async () => {
  let verified = false;
  const handler = createDeploymentVerifyHandler({
    verifyProof: () => {
      verified = true;
      return Promise.resolve(true);
    },
    consume: () => Promise.resolve("consumed"),
  });

  const methodResponse = await handler(request({}, { method: "GET", body: undefined }));
  equal(methodResponse.status, 405);

  const proofResponse = await handler(request(
    { mode: "deployed", request_id: requestId },
    { headers: { "content-type": "application/json", "x-ppfm-deployment-proof": "not-a-proof" } },
  ));
  equal(proofResponse.status, 401);

  const bodyResponse = await handler(request({ mode: "preview", request_id: requestId }));
  equal(bodyResponse.status, 400);
  equal(verified, false);
});
