import {
  digest,
  HttpError,
  isRecord,
  requireEnv,
  rpc,
  serverKey,
  supabaseBaseUrl,
  uuidPattern,
} from "../_shared/http.ts";
import {
  createOperatorControlHandler,
  OperatorIdentity,
  OperatorMode,
  OperatorRequestClaim,
} from "./handler.ts";

const repository = "franshessss2/flood-map-capstone";
const workflow = "deploy-pages.yml";
const approvedRef = "master";
const authUserUrl = "/auth/v1/user";

function publicAuthKey() {
  return Deno.env.get("SUPABASE_PUBLIC_KEY")?.trim() || Deno.env.get("SUPABASE_ANON_KEY")?.trim() ||
    serverKey();
}

function dispatchProofSecret() {
  const secret = requireEnv("GITHUB_DISPATCH_PROOF");
  if (secret.length < 32) throw new Error("GITHUB_DISPATCH_PROOF is too short");
  return secret;
}

async function authenticate(accessToken: string): Promise<OperatorIdentity | null> {
  const baseUrl = supabaseBaseUrl();
  const headers = {
    apikey: publicAuthKey(),
    authorization: `Bearer ${accessToken}`,
  };

  // These two checks validate the same caller independently. Run them together so a
  // hosted function request does not spend the full timeout budget waiting for Auth,
  // then spend it again waiting for PostgREST.
  const [authResponse, adminResponse] = await Promise.all([
    fetch(baseUrl + authUserUrl, {
      headers,
      signal: AbortSignal.timeout(4_000),
    }),
    fetch(baseUrl + "/rest/v1/rpc/is_admin", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(4_000),
    }),
  ]);

  if (
    authResponse.status === 401 || authResponse.status === 403 ||
    adminResponse.status === 401 || adminResponse.status === 403
  ) return null;
  if (!authResponse.ok) throw new Error(`Supabase Auth request failed (${authResponse.status})`);
  if (!adminResponse.ok) throw new Error(`Supabase reviewer authorization failed (${adminResponse.status})`);

  const user = await authResponse.json() as unknown;
  if (!isRecord(user) || typeof user.id !== "string" || !uuidPattern.test(user.id)) {
    throw new Error("Supabase Auth returned an invalid user identity");
  }
  const isAdmin = await adminResponse.json() as unknown;
  return isAdmin === true ? { userId: user.id } : null;
}

function requireDeploymentToken() {
  const token = requireEnv("GITHUB_DEPLOY_TOKEN");
  if (token.length < 20) throw new Error("GITHUB_DEPLOY_TOKEN is too short");
  return token;
}

async function claim(
  mode: OperatorMode,
  requestId: string,
  operator: OperatorIdentity,
): Promise<OperatorRequestClaim> {
  // Fail before recording a claim if the paired verifier is not configured.
  dispatchProofSecret();
  const result = await rpc<string>("claim_operator_request", {
    p_operator_id: operator.userId,
    p_request_id: requestId,
    p_mode: mode,
  });
  if (!["claimed", "replayed", "rate_limited", "conflict", "forbidden"].includes(result)) {
    throw new Error("Invalid operator request claim response");
  }
  return result as OperatorRequestClaim;
}

async function dispatch(mode: OperatorMode, requestId: string, _operator: OperatorIdentity) {
  const proof = await digest(`${mode}\n${requestId}`, dispatchProofSecret());
  const response = await fetch(
    `https://api.github.com/repos/${repository}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${requireDeploymentToken()}`,
        "content-type": "application/json",
        "x-github-api-version": "2022-11-28",
      },
      body: JSON.stringify({
        ref: approvedRef,
        inputs: { mode, request_id: requestId, proof },
      }),
      // Leave room for the two parallel caller checks inside the hosted function's
      // request budget; GitHub dispatch normally responds well before this limit.
      signal: AbortSignal.timeout(5_000),
    },
  );

  if (response.status !== 204) {
    throw new HttpError(503, "deployment_unavailable", "The protected deployment service is unavailable.");
  }
}

Deno.serve(createOperatorControlHandler({
  authenticate,
  claim,
  dispatch,
}));
