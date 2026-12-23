import {
  HttpError,
  isRecord,
  requireEnv,
  serverKey,
  uuidPattern,
} from "../_shared/http.ts";
import { createOperatorControlHandler, OperatorIdentity, OperatorMode } from "./handler.ts";

const repository = "franshessss2/flood-map-capstone";
const workflow = "deploy-pages.yml";
const approvedRef = "master";
const authUserUrl = "/auth/v1/user";

function publicAuthKey() {
  return Deno.env.get("SUPABASE_PUBLIC_KEY")?.trim() || Deno.env.get("SUPABASE_ANON_KEY")?.trim() || serverKey();
}

async function authenticate(accessToken: string): Promise<OperatorIdentity | null> {
  const baseUrl = requireEnv("SUPABASE_URL").replace(/\/$/, "");
  const response = await fetch(baseUrl + authUserUrl, {
    headers: {
      apikey: publicAuthKey(),
      authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(8_000),
  });

  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Supabase Auth request failed (${response.status})`);

  const user = await response.json() as unknown;
  if (!isRecord(user) || typeof user.id !== "string" || !uuidPattern.test(user.id)) {
    throw new Error("Supabase Auth returned an invalid user identity");
  }

  // Ask PostgREST to evaluate the allowlist and the signed AAL claim with the
  // operator's own token. A server-key table lookup would validate the UUID but
  // could accidentally authorize an AAL1 password-only session.
  const adminResponse = await fetch(baseUrl + "/rest/v1/rpc/is_admin", {
    method: "POST",
    headers: {
      apikey: publicAuthKey(),
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    },
    body: "{}",
    signal: AbortSignal.timeout(8_000),
  });
  if (adminResponse.status === 401 || adminResponse.status === 403) return null;
  if (!adminResponse.ok) throw new Error(`Supabase reviewer authorization failed (${adminResponse.status})`);
  const isAdmin = await adminResponse.json() as unknown;
  return isAdmin === true ? { userId: user.id } : null;
}

function requireDeploymentToken() {
  const token = requireEnv("GITHUB_DEPLOY_TOKEN");
  if (token.length < 20) throw new Error("GITHUB_DEPLOY_TOKEN is too short");
  return token;
}

async function dispatch(mode: OperatorMode, requestId: string) {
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
        inputs: { mode, request_id: requestId },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );

  if (response.status !== 204) {
    throw new HttpError(503, "deployment_unavailable", "The protected deployment service is unavailable.");
  }
}

Deno.serve(createOperatorControlHandler({
  authenticate,
  dispatch: (mode, requestId, _operator) => dispatch(mode, requestId),
}));
