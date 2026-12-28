import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

test("operator request replay protection is private, rate-limited, and server-only", async () => {
  const schema = await read("schema.sql");

  assert.match(schema, /create table if not exists flood_private\.operator_control_requests/);
  assert.match(schema, /mode text not null check \(mode in \('maintenance', 'deployed'\)\)/);
  assert.match(schema, /operator_control_requests_operator_created_idx/);
  assert.match(schema, /previous_operator uuid/);
  assert.match(schema, /previous_operator = p_operator_id and previous_mode = p_mode/);
  assert.match(schema, /created_at >= clock_timestamp\(\) - interval '15 minutes'/);
  assert.match(schema, /immutable replay tombstone/);
  assert.doesNotMatch(schema, /delete from flood_private\.operator_control_requests/);
  assert.match(schema, /if recent_count >= 5 then/);
  assert.match(schema, /grant execute on function public\.claim_operator_request\(uuid, uuid, text\) to service_role/);
  assert.match(schema, /create or replace function public\.consume_operator_request/);
  assert.match(schema, /consumed_at timestamptz/);
  assert.match(schema, /grant execute on function public\.consume_operator_request\(uuid, text\) to service_role/);
  assert.doesNotMatch(schema, /grant execute on function public\.claim_operator_request\(uuid, uuid, text\) to (public|anon|authenticated)/);
  assert.doesNotMatch(schema, /grant execute on function public\.consume_operator_request\(uuid, text\) to (public|anon|authenticated)/);
});

test("the alert webhook re-checks pending state before sending email", async () => {
  const source = await read("supabase/functions/admin-alert/handler.ts");

  assert.match(source, /select=id,created_at,status&id=eq\.\$\{id\}&status=eq\.pending/);
  assert.match(source, /skipped_not_pending/);
});

test("report rate-limit hashing fails closed for short secrets", async () => {
  const source = await read("supabase/functions/submit-report/handler.ts");

  assert.match(source, /function reportIpHashKey\(\)[\s\S]*?requireEnv\("IP_HASH_KEY"\)/);
  assert.match(source, /TextEncoder\(\)\.encode\(secret\)\.byteLength < 32/);
  assert.match(source, /digest\(ip, reportIpHashKey\(\)\)/);
});

test("invalid Turnstile challenges do not consume the shared report quota", async () => {
  const source = await read("supabase/functions/submit-report/handler.ts");
  const challengeIndex = source.indexOf("await verifyChallenge(");
  const reservationIndex = source.indexOf("const { wait } = await reserveAttempt(");

  assert.ok(challengeIndex >= 0 && reservationIndex > challengeIndex);
  assert.match(source, /verifyChallenge = verifyTurnstile/);
  assert.match(source, /reserveReportAttempt\?: \(request: Request, ip: string\)/);
  assert.match(source, /const ip = clientIp\(request\);[\s\S]*?await verifyChallenge\([\s\S]*?await reserveAttempt\(request, ip\)/);
});

test("server-side Supabase requests reject credential-leaking URL configuration", async () => {
  const [shared, operator, alert] = await Promise.all([
    read("supabase/functions/_shared/http.ts"),
    read("supabase/functions/operator-control/index.ts"),
    read("supabase/functions/admin-alert/handler.ts")
  ]);

  assert.match(shared, /function canonicalSupabaseBaseUrl\([^)]*\)[\s\S]*?url\.protocol !== "https:"/);
  assert.match(shared, /url\.username \|\| url\.password \|\| url\.pathname !== "\/" \|\| url\.search\s*\|\|\s*url\.hash/);
  assert.match(shared, /function supabaseBaseUrl\(\)[\s\S]*?canonicalSupabaseBaseUrl\(requireEnv\("SUPABASE_URL"\)\)/);
  assert.match(shared, /const url = supabaseBaseUrl\(\)/);
  assert.match(operator, /const baseUrl = supabaseBaseUrl\(\)/);
  assert.doesNotMatch(operator, /requireEnv\("SUPABASE_URL"\)\.replace/);
  assert.match(alert, /function adminDashboardUrl\(\)[\s\S]*?app\.protocol !== "https:"/);
  assert.match(alert, /app\.username \|\| app\.password \|\| app\.pathname !== "\/" \|\| app\.search\s*\|\|\s*app\.hash/);
  assert.match(alert, /const dashboardUrl = deps\.dashboardUrl \?\? adminDashboardUrl/);
});

test("the direct development intake script refuses accidental activation", async () => {
  const source = await read("supabase/dev-enable-direct-intake.sql");

  assert.match(source, /current_setting\('ppfm\.allow_direct_intake', true\)/);
  assert.match(source, /Direct intake is disabled/);
});

test("release packaging grants write permission only to the release job", async () => {
  const source = await read(".github/workflows/release.yml");

  assert.match(source, /permissions:\n[ ]{2}contents: read/);
  assert.match(source, /[ ]{2}release:\n[\s\S]*?permissions:\n[ ]{6}contents: write/);
});

test("public prone-cell aggregation requires an explicit approximate release", async () => {
  const source = await read("supabase/aggregation.sql");

  assert.match(source, /where status = 'verified' and location_visibility = 'approximate'/);
});

test("the operator claim repair script is idempotent and cannot create access", async () => {
  const source = await read("supabase/operator-control-claim.sql");

  assert.match(source, /^begin;/m);
  assert.match(source, /create table if not exists flood_private\.operator_control_requests/);
  assert.match(source, /create or replace function public\.claim_operator_request/);
  assert.match(source, /create or replace function public\.consume_operator_request/);
  assert.match(source, /consumed_at timestamptz/);
  assert.match(source, /created_at >= clock_timestamp\(\) - interval '1 hour'/);
  assert.match(source, /immutable replay tombstone/);
  assert.doesNotMatch(source, /delete from flood_private\.operator_control_requests/);
  assert.match(source, /grant execute on function public\.claim_operator_request\(uuid, uuid, text\)\s+to service_role/);
  assert.match(source, /grant execute on function public\.consume_operator_request\(uuid, text\)\s+to service_role/);
  assert.doesNotMatch(source, /insert into public\.admins/);
  assert.doesNotMatch(source, /workflow_dispatch|api\.github\.com|GITHUB_DEPLOY_TOKEN/);
  assert.match(source, /commit;/);
});

test("production rollout documentation treats hosted state as an explicit audit gate", async () => {
  const source = await read("docs/PRODUCTION_ROLLOUT.md");

  assert.match(source, /not a live status feed/);
  assert.match(source, /claim_operator_request/);
  assert.match(source, /consume_operator_request/);
  assert.match(source, /GITHUB_DISPATCH_PROOF/);
  assert.match(source, /PPFM_CLAIM_VERIFY_URL/);
  assert.match(source, /operator-control[\s\S]*older than the repository contract/);
  assert.doesNotMatch(source, /zero verified TOTP factors/);
});

test("deployment verification is separate from operator authentication", async () => {
  const [handler, index, config] = await Promise.all([
    read("supabase/functions/deployment-verify/handler.ts"),
    read("supabase/functions/deployment-verify/index.ts"),
    read("supabase/config.toml")
  ]);

  assert.match(handler, /x-ppfm-deployment-proof/);
  assert.match(handler, /claim_unavailable/);
  assert.match(index, /GITHUB_DISPATCH_PROOF/);
  assert.match(index, /verifyHmacHex\(`\$\{mode\}\\n\$\{requestId\}`/);
  assert.match(index, /consume_operator_request/);
  assert.match(config, /\[functions\.deployment-verify\]/);
  assert.match(config, /verify_jwt = false/);
  assert.doesNotMatch(handler + index, /CLOUDFLARE_API_TOKEN|GITHUB_DEPLOY_TOKEN/);
});
