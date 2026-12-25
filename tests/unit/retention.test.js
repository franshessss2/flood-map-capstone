import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("retention policy states bounded report, media, queue, and audit lifetimes", async () => {
  const [policy, preview, html, manual, rollout, testCases] = await Promise.all([
    source("docs/RETENTION_POLICY.md"),
    source("supabase/retention-preview.sql"),
    source("index.html"),
    source("docs/USER_MANUAL.md"),
    source("docs/PRODUCTION_ROLLOUT.md"),
    source("docs/TEST_CASES.md")
  ]);

  for (const value of [
    "30 days",
    "24 months",
    "24 hours",
    "2 hours",
    "24-hour grace",
    "Storage API",
    "dry-run",
    "audit result"
  ]) assert.match(policy, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  assert.match(preview, /pending_days', 30/);
  assert.match(preview, /verified_months', 24/);
  assert.match(preview, /orphan_media_grace_hours', 24/);
  assert.match(preview, /idempotency_hours', 24/);
  assert.match(preview, /rate_limit_hours', 2/);

  const sql = preview.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*--.*$/gm, "");
  assert.doesNotMatch(sql, /\b(insert|update|delete|truncate|alter|drop|create)\b/i);
  assert.match(html, /Unverified or rejected reports are kept for up to 30 days\./);
  assert.match(html, /Verified reports and any approved public map release are kept for up to 24 months/);
  assert.match(manual, /retention policy/);
  assert.match(rollout, /RETENTION_POLICY\.md[\s\S]*retention-preview\.sql/);
  assert.match(testCases, /HST-06d[\s\S]*Storage API/);
});
