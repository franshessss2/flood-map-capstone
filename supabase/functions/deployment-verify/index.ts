import { requireEnv, rpc, verifyHmacHex } from "../_shared/http.ts";
import { ClaimConsumption, createDeploymentVerifyHandler, DeploymentMode } from "./handler.ts";

function verifyProof(proof: string, mode: DeploymentMode, requestId: string) {
  const secret = requireEnv("GITHUB_DISPATCH_PROOF");
  if (secret.length < 32) throw new Error("GITHUB_DISPATCH_PROOF is too short");
  return verifyHmacHex(`${mode}\n${requestId}`, secret, proof);
}

async function consume(mode: DeploymentMode, requestId: string): Promise<ClaimConsumption> {
  const result = await rpc<string>("consume_operator_request", {
    p_request_id: requestId,
    p_mode: mode,
  });
  if (result !== "consumed" && result !== "unavailable") {
    throw new Error("Invalid deployment claim consumption response");
  }
  return result as ClaimConsumption;
}

Deno.serve(createDeploymentVerifyHandler({ verifyProof, consume }));
