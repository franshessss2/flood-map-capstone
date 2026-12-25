import { handleError, HttpError, isRecord, readJson, respond, uuidPattern } from "../_shared/http.ts";

export type OperatorMode = "maintenance" | "deployed";

export type OperatorIdentity = {
  userId: string;
};

export type OperatorRequestClaim = "claimed" | "replayed" | "rate_limited" | "conflict" | "forbidden";

type OperatorControlDependencies = {
  authenticate: (accessToken: string) => Promise<OperatorIdentity | null>;
  claim: (
    mode: OperatorMode,
    requestId: string,
    operator: OperatorIdentity,
  ) => Promise<OperatorRequestClaim>;
  dispatch: (mode: OperatorMode, requestId: string, operator: OperatorIdentity) => Promise<void>;
};

const bearerPattern = /^Bearer\s+([^\s]+)$/;
const modes = new Set<OperatorMode>(["maintenance", "deployed"]);

function accessToken(request: Request) {
  const value = request.headers.get("authorization")?.trim() ?? "";
  const match = bearerPattern.exec(value);
  if (!match || match[1].length < 20 || match[1].length > 4096) {
    throw new HttpError(401, "unauthorized", "Sign in as an authorized PPFM operator.");
  }
  return match[1];
}

function invalidRequest(message = "Choose a valid PPFM deployment mode and request ID.") {
  return new HttpError(400, "invalid_request", message);
}

function parseMode(value: unknown): OperatorMode {
  if (typeof value !== "string" || !modes.has(value as OperatorMode)) throw invalidRequest();
  return value as OperatorMode;
}

function parseRequestId(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) throw invalidRequest();
  return value.toLowerCase();
}

export function createOperatorControlHandler({ authenticate, claim, dispatch }: OperatorControlDependencies) {
  return async function operatorControl(request: Request) {
    try {
      if (request.method !== "POST") {
        return respond({ code: "method_not_allowed" }, 405, new Headers({ allow: "POST" }));
      }

      const token = accessToken(request);
      const body = await readJson(request, 4_096);
      if (!isRecord(body) || !Object.keys(body).every((key) => key === "mode" || key === "request_id")) {
        throw invalidRequest();
      }

      const mode = parseMode(body.mode);
      const requestId = parseRequestId(body.request_id);
      const operator = await authenticate(token);
      if (!operator) {
        return respond({ code: "forbidden", error: "The account is not an authorized PPFM operator." }, 403);
      }
      if (!uuidPattern.test(operator.userId)) {
        throw new Error("Operator identity was not a valid UUID");
      }

      const claimResult = await claim(mode, requestId, operator);
      if (claimResult === "forbidden") {
        return respond({ code: "forbidden", error: "The account is not an authorized PPFM operator." }, 403);
      }
      if (claimResult === "rate_limited") {
        throw new HttpError(429, "rate_limited", "Too many deployment requests. Try again later.", 60);
      }
      if (claimResult === "conflict") {
        throw new HttpError(409, "request_conflict", "This deployment request ID was already used.");
      }
      if (claimResult === "replayed") {
        return respond({ status: "accepted", mode, request_id: requestId, replayed: true }, 202);
      }
      if (claimResult !== "claimed") throw new Error("Invalid operator request claim response");

      await dispatch(mode, requestId, operator);
      return respond({ status: "accepted", mode, request_id: requestId, replayed: false }, 202);
    } catch (error) {
      return handleError(error);
    }
  };
}
