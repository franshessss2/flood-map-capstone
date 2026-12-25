import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const readBinary = path => readFile(new URL(path, root));

test("the private controller is a separate Android package without launcher navigation", async () => {
  const [gradle, client, activity, settings] = await Promise.all([
    read("android/operator/build.gradle.kts"),
    read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorClient.kt"),
    read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorActivity.kt"),
    read("android/settings.gradle.kts")
  ]);

  assert.match(gradle, /applicationId\s*=\s*"com\.ppfm\.floodmap\.operator"/);
  assert.match(settings, /include\(":app",\s*":operator"\)/);
  assert.match(client, /operator-control/);
  assert.match(client, /authFactorsUrl = URL\("\$supabaseUrl\/auth\/v1\/factors"\)/);
  assert.match(client, /put\("factor_type", "totp"\)/);
  assert.match(client, /put\("friendly_name", "PPFM operator authenticator"\)/);
  assert.match(client, /totp\?\.optString\("secret"\)/);
  assert.match(client, /totp\?\.optString\("uri"\)/);
  assert.match(client, /OperatorSignInResult\(session, listOf\(enrollment\.factor\), enrollment\)/);
  assert.match(client, /cancelMfaEnrollment/);
  assert.match(client, /request\(url, "DELETE", null, accessToken, service\)/);
  assert.match(client, /factors\/\$factorId/);
  assert.match(client, /challengeUrl = authFactorUrl\(factorId, "challenge"\)/);
  assert.match(client, /JSONObject\(\)\.put\("factorId", factorId\)/);
  assert.match(client, /verifyUrl = authFactorUrl\(factorId, "verify"\)/);
  assert.match(client, /put\("challenge_id", challengeId\)\.put\("code", code\)/);
  assert.match(activity, /client\.verifyMfa\(signIn, factor\.id, code\)/);
  assert.match(activity, /mfaSetupSecret\.text = enrollment\.secret/);
  assert.match(activity, /mfaSetupUri\.text = enrollment\.uri/);
  assert.match(activity, /Enter setup key/);
  assert.match(activity, /window\.addFlags\(WindowManager\.LayoutParams\.FLAG_SECURE\)/);
  assert.doesNotMatch(client + activity, /ACTION_VIEW|startActivity|WebView\s*\(|pages\.dev/);
  assert.doesNotMatch(client + activity, /CLOUDFLARE_API_TOKEN|GITHUB_DEPLOY_TOKEN|ghp_|github_pat_/);
});

test("the controller wires both live-mode controls and uses the public PPFM artwork", async () => {
  const [activity, manifest, icon, publicIcon] = await Promise.all([
    read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorActivity.kt"),
    read("android/operator/src/main/AndroidManifest.xml"),
    readBinary("android/operator/src/main/res/drawable-nodpi/ic_launcher.png"),
    readBinary("icons/icon-192.png")
  ]);

  assert.match(activity, /maintenanceButton\.setOnClickListener\s*\{\s*requestMode\(LiveMode\.MAINTENANCE\)\s*\}/);
  assert.match(activity, /deployedButton\.setOnClickListener\s*\{\s*requestMode\(LiveMode\.DEPLOYED\)\s*\}/);
  assert.match(activity, /R\.drawable\.ic_launcher/);
  assert.match(manifest, /android:icon="@drawable\/ic_launcher"/);
  assert.match(manifest, /android:roundIcon="@drawable\/ic_launcher"/);
  assert.deepEqual(icon, publicIcon);
  assert.doesNotMatch(activity + manifest, /ic_ppfm_pin/);
});

test("the controller attaches its root before requesting insets or system-bar appearance", async () => {
  const activity = await read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorActivity.kt");
  const setContentIndex = activity.indexOf("setContentView(root)");
  const applyBarsIndex = activity.indexOf("applyWindowInsetsAndBars(root)");
  const buildScreenStart = activity.indexOf("private fun buildScreen()");
  const buildScreenEnd = activity.indexOf("private fun buildHeader()");

  assert.ok(setContentIndex >= 0 && applyBarsIndex > setContentIndex);
  assert.ok(buildScreenStart >= 0 && buildScreenEnd > buildScreenStart);
  assert.doesNotMatch(activity.slice(buildScreenStart, buildScreenEnd), /requestApplyInsets|getInsetsController/);
  assert.match(activity, /root\.post\s*\{/);
  assert.match(activity, /window\.insetsController\?\.setSystemBarsAppearance/);
});

test("the controller sends only the two server-defined modes and no deployment URL", async () => {
  const [client, handler, workflow] = await Promise.all([
    read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorClient.kt"),
    read("supabase/functions/operator-control/handler.ts"),
    read(".github/workflows/deploy-pages.yml")
  ]);

  assert.match(client, /MAINTENANCE\("maintenance"\)/);
  assert.match(client, /DEPLOYED\("deployed"\)/);
  assert.match(handler, /const modes = new Set<OperatorMode>\(\["maintenance", "deployed"\]\)/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s+push:/m);
  assert.doesNotMatch(workflow, /^\s+pull_request:/m);
  assert.doesNotMatch(client, /ACTION_VIEW|startActivity|URL\("https:\/\/flood-map-capstone/);
});

test("debug controller builds allow support screenshots while non-debug builds stay protected", async () => {
  const [activity, readme] = await Promise.all([
    read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorActivity.kt"),
    read("android/operator/README.md")
  ]);

  assert.match(activity, /if \(!BuildConfig\.DEBUG\) \{[\s\S]*FLAG_SECURE/);
  assert.match(readme, /Debug builds[\s\S]*allow screenshots/);
});

test("controller reports a missing operator service instead of blaming device connectivity", async () => {
  const client = await read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorClient.kt");

  assert.match(client, /HTTP_NOT_FOUND/);
  assert.match(client, /operator service is not deployed yet/);
  assert.match(client, /UnknownHostException/);
  assert.match(client, /SocketTimeoutException/);
  assert.match(client, /networkError\(error: IOException, service: String\)/);
  assert.match(client, /\$service timed out/);
  assert.match(client, /ResponseTooLargeException/);
  assert.match(client, /MAX_RESPONSE_BYTES = 128 \* 1024/);
  assert.match(client, /MAX_ENROLLMENT_RESPONSE_BYTES = 1024 \* 1024/);
  assert.match(client, /status == 429/);
  assert.match(client, /Check the Actions run before retrying/);
  assert.match(client, /Sign-in failed\. Check the operator email and password/);
});

test("MFA enrollment cancellation does not hide a failed server cleanup", async () => {
  const activity = await read("android/operator/src/main/java/com/ppfm/floodmap/operator/OperatorActivity.kt");

  assert.doesNotMatch(activity, /runCatching \{ client\.cancelMfaEnrollment\(setup\) \}/);
  assert.match(activity, /client\.cancelMfaEnrollment\(setup\)[\s\S]*?catch \(error: OperatorClientException\)/);
  assert.match(activity, /MFA setup could not be canceled/);
});

test("the server contract dispatches a fixed production workflow with server-only credentials", async () => {
  const [handler, workflow, docs, supabaseReadme, schema] = await Promise.all([
    read("supabase/functions/operator-control/index.ts"),
    read(".github/workflows/deploy-pages.yml"),
    read("docs/OPERATOR_CONTROL.md"),
    read("supabase/README.md"),
    read("schema.sql")
  ]);

  assert.match(handler, /const repository = "franshessss2\/flood-map-capstone"/);
  assert.match(handler, /const workflow = "deploy-pages\.yml"/);
  assert.match(handler, /const approvedRef = "master"/);
  assert.match(handler, /GITHUB_DEPLOY_TOKEN/);
  assert.match(handler, /\/rest\/v1\/rpc\/is_admin/);
  assert.match(handler, /const \[authResponse, adminResponse\] = await Promise\.all\(/);
  assert.match(handler, /AbortSignal\.timeout\(4_000\)/);
  assert.match(handler, /AbortSignal\.timeout\(5_000\)/);
  assert.match(handler, /authorization: `Bearer \$\{accessToken\}`/);
  assert.match(handler, /claim_operator_request/);
  assert.match(handler, /GITHUB_DISPATCH_PROOF/);
  assert.match(handler, /digest\(`\$\{mode\}\\n\$\{requestId\}`/);
  assert.match(handler, /inputs: \{ mode, request_id: requestId, proof \}/);
  assert.doesNotMatch(handler, /\/rest\/v1\/admins\?/);
  assert.match(schema, /create table if not exists flood_private\.operator_control_requests/);
  assert.match(schema, /create or replace function public\.claim_operator_request/);
  assert.match(schema, /grant execute on function public\.claim_operator_request\(uuid, uuid, text\) to service_role/);
  assert.match(workflow, /environment: ppfm-production/);
  assert.match(workflow, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
  assert.match(docs, /never put it in the APK or a GitHub workflow file/);
  assert.match(docs, /PR31 does not add an\s+administrator/);
  assert.match(docs, /call the function, dispatch a workflow, upload a Pages/);
  assert.match(supabaseReadme, /functions deploy operator-control/);
});
