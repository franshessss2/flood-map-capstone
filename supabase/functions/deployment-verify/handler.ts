import { handleError, HttpError, isRecord, readJson, respond, uuidPattern } from "../_shared/http.ts";

export type DeploymentMode = "maintenance" | "deployed";
export type ClaimConsumption = "consumed" | "unavailable";

type DeploymentVerifyDependencies = {
  verifyProof: (proof: string, mode: DeploymentMode, requestId: string) => Promise<boolean>;
  consume: (mode: DeploymentMode, requestId: string) => Promise<ClaimConsumption>;
};

const modes = new Set<DeploymentMode>(["maintenance", "deployed"]);
const proofPattern = /^[0-9a-f]{64}$/i;

function invalidRequest() {
  return new HttpError(400, "invalid_request", "Choose a valid PPFM deployment mode and request ID.");
}

function parseMode(value: unknown): DeploymentMode {
  if (typeof value !== "string" || !modes.has(value as DeploymentMode)) throw invalidRequest();
  return value as DeploymentMode;
}

function parseRequestId(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) throw invalidRequest();
  return value.toLowerCase();
}

export function createDeploymentVerifyHandler({ verifyProof, consume }: DeploymentVerifyDependencies) {
  return async function deploymentVerify(request: Request) {
    try {
      if (request.method !== "POST") {
        return respond({ code: "method_not_allowed" }, 405, new Headers({ allow: "POST" }));
      }

      const proof = request.headers.get("x-ppfm-deployment-proof")?.trim() ?? "";
      if (!proofPattern.test(proof)) {
        throw new HttpError(401, "invalid_proof", "The deployment claim could not be verified.");
      }

      const body = await readJson(request, 4_096);
      if (!isRecord(body) || !Object.keys(body).every((key) => key === "mode" || key === "request_id")) {
        throw invalidRequest();
      }
      const mode = parseMode(body.mode);
      const requestId = parseRequestId(body.request_id);
      if (!await verifyProof(proof, mode, requestId)) {
        throw new HttpError(401, "invalid_proof", "The deployment claim could not be verified.");
      }

      const result = await consume(mode, requestId);
      if (result !== "consumed") {
        throw new HttpError(
          409,
          "claim_unavailable",
          "The deployment claim is missing, expired, or already used.",
        );
      }
      return respond({ status: "verified", mode, request_id: requestId }, 200);
    } catch (error) {
      return handleError(error);
    }
  };
}
