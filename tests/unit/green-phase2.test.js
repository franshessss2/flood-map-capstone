import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("alert retry worker is scheduled, bounded, and dormant without its secret", async () => {
  const [workflow, retryHandler, retryIndex, alertHandler, config, denoTasks, readme] = await Promise.all([
    source(".github/workflows/admin-alert-retry.yml"),
    source("supabase/functions/admin-alert-retry/handler.ts"),
    source("supabase/functions/admin-alert-retry/index.ts"),
    source("supabase/functions/admin-alert/handler.ts"),
    source("supabase/config.toml"),
    source("supabase/functions/deno.json"),
    source("supabase/README.md")
  ]);

  assert.match(workflow, /cron: "\*\/15 \* \* \* \*"/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /secrets\.ADMIN_ALERT_RETRY_SECRET/);
  assert.match(workflow, /ADMIN_ALERT_RETRY_SECRET is not set; skipping alert retry \(dormant/);
  assert.match(workflow, /functions\/v1\/admin-alert-retry/);
  assert.match(workflow, /x-flood-webhook-secret/);
  const executable = workflow.split("\n").filter(line => !line.trim().startsWith("#")).join("\n");
  assert.doesNotMatch(executable, /\b(delete|purge|truncate)\b/i);

  // The worker selects only due, attempt-capped outbox rows and re-runs the
  // shared alert core, which re-checks pending state before any send.
  assert.match(retryHandler, /status: "in\.\(pending,failed\)"/);
  assert.match(retryHandler, /attempts: `lt\.\$\{maxAttempts\}`/);
  assert.match(retryHandler, /next_attempt_at\.lte\./);
  assert.match(retryHandler, /const defaultLimit = 20;/);
  assert.match(retryHandler, /processReport = deps\.processReport \?\? \(\(id: string\) => processPendingReport\(id\)\)/);
  assert.match(retryHandler, /matchesSignature\(request, secret\(\)\)/);
  assert.match(retryHandler, /respond\(\{ processed: due\.length, outcomes, failed \}\)/);
  assert.match(retryIndex, /Deno\.serve\(createAdminAlertRetryHandler\(\)\)/);

  // The shared core keeps the webhook's outcome vocabulary and provider guard.
  assert.match(alertHandler, /export async function processPendingReport\(/);
  assert.match(alertHandler, /export function matchesSignature\(/);
  assert.match(alertHandler, /"idempotency-key": `pending-report\/\$\{payload\.id\}`/);
  assert.match(alertHandler, /const dashboardUrl = deps\.dashboardUrl \?\? adminDashboardUrl;/);

  assert.match(config, /\[functions\.admin-alert-retry\][\s\S]*?verify_jwt = false/);
  assert.match(denoTasks, /admin-alert-retry\/index\.ts/);
  assert.match(readme, /ADMIN_ALERT_RETRY_SECRET/);
  assert.match(readme, /Do not describe automatic retries as active until/);
});

test("map KPIs prefer server-cluster totals with the drawn-rows fallback", async () => {
  const map = await source("js/map.js");

  assert.match(map, /const clusterTotals = clusters && Number\.isFinite\(Number\(clusters\.total\)\) \? clusters : null;/);
  assert.match(map, /clusterTotals \? Number\(clusters\.total\) : drawn\.length/);
  assert.match(map, /clusterTotals && Number\.isFinite\(Number\(clusters\.barangay_count\)\)/);
  assert.match(map, /clusterTotals \? \(clusters\.top_barangay \?\? "—"\) : \(counts\[0\]\?\.\[0\] \?\? "—"\)/);
  // Rows are still fetched for the list and filter options in this phase.
  assert.match(map, /API\.listPublic\(view\)/);
  assert.match(map, /renderReportList\(\)/);
});

test("signing doc points the APK at Drive and the GitHub Release, and gates v1.0.0 honestly", async () => {
  const signing = await source("docs/RELEASE_SIGNING.md");

  assert.match(signing, /android-build-2026-12-28/);
  assert.match(signing, /55653abc…b993/);
  assert.match(signing, /mirrored byte-identically/);
  assert.match(signing, /## Versioning: when a formal `v1\.0\.0` happens/);
  assert.match(signing, /Tag a formal `v1\.0\.0` only when/);
  assert.match(signing, /HST-09 passes/);
  assert.match(signing, /manual accessibility testing/);
});
