import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("retention preview schedule is read-only and dormant without its secret", async () => {
  const [workflow, policy] = await Promise.all([
    source(".github/workflows/retention-preview.yml"),
    source("docs/RETENTION_POLICY.md")
  ]);

  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /cron:/);
  assert.match(workflow, /secrets\.RETENTION_DATABASE_URL/);
  assert.match(workflow, /supabase\/retention-preview\.sql/);
  assert.match(workflow, /retention-preview\.txt/);
  assert.match(workflow, /retention-days: 30/);
  const executable = workflow.split("\n").filter(line => !line.trim().startsWith("#")).join("\n");
  assert.doesNotMatch(executable, /delete|purge|truncate/i);
  for (const line of workflow.split("\n").filter(line => line.includes("uses:"))) {
    assert.match(line, /@[0-9a-f]{40}\b/, `unpinned action: ${line.trim()}`);
  }
  assert.match(policy, /Scheduled preview/);
  assert.match(policy, /RETENTION_DATABASE_URL/);
  assert.match(policy, /does not authorize purge execution/);
});

test("build workflows publish checksums and signing limits are documented honestly", async () => {
  const [windows, android, operator, signing, schema] = await Promise.all([
    source(".github/workflows/build-windows.yml"),
    source(".github/workflows/build-android.yml"),
    source(".github/workflows/build-operator.yml"),
    source("docs/RELEASE_SIGNING.md"),
    source("schema.sql")
  ]);

  assert.match(windows, /Get-FileHash/);
  assert.match(windows, /SHA256SUMS\.txt/);
  assert.match(android, /sha256sum Puerto-Princesa-Flood-Map-Android-debug\.apk/);
  assert.match(operator, /sha256sum PPFM-Master-Controller-debug\.apk/);
  assert.match(signing, /assembleDebug/);
  assert.match(signing, /Unsigned/);
  assert.match(signing, /apksigner verify/);
  assert.match(signing, /SHA256SUMS\.txt/);

  for (const value of [
    "public\\.report_audit_log",
    "public\\.admin_possible_duplicates",
    "public\\.public_map_clusters",
    "public\\.alert_outbox"
  ]) assert.match(schema, new RegExp(value));
});
