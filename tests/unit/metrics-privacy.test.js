import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

function metricsDefinition(sql) {
  const match = sql.match(/create or replace function public\.report_metrics\(\) returns jsonb[\s\S]*?\$\$;/);
  assert.ok(match, "Expected a report_metrics definition");
  return match[0];
}

test("public metrics are verified-only aggregates and cannot reveal moderation volume", async () => {
  const [schema, migration, stats, html, translations, sqlTest] = await Promise.all([
    source("schema.sql"),
    source("supabase/verified-metrics.sql"),
    source("js/stats.js"),
    source("index.html"),
    source("js/i18n.js"),
    source("supabase/tests/aggregation.test.sql")
  ]);

  for (const definition of [metricsDefinition(schema), metricsDefinition(migration)]) {
    // Individual withheld reports are not public rows, so this narrowly shaped aggregate
    // runs as the owner and returns only verified totals and average review time.
    assert.match(definition, /language sql stable security definer set search_path = ''/);
    assert.match(definition, /from public\.reports\s+where status = 'verified'/);
    assert.match(definition, /'verified', count\(\*\)/);
    assert.match(definition, /'average_hours'/);
    assert.doesNotMatch(definition, /'total'|'reviewed'/);
  }

  assert.match(stats, /Number\.isFinite\(metrics\?\.verified\) \? String\(metrics\.verified\) : "n\/a"/);
  assert.doesNotMatch(stats, /metrics\?\.total|metrics\.verified\s*\/\s*metrics\.total/);
  assert.match(html, /Verified reports \(all time\)/);
  assert.doesNotMatch(html, /Verified share of submissions/);
  assert.match(translations, /"Verified reports \(all time\)":/);

  assert.match(sqlTest, /metrics jsonb := public\.report_metrics\(\)/);
  assert.match(sqlTest, /metrics \? 'total' or metrics \? 'reviewed'/);
  assert.match(sqlTest, /average_hours'\)::numeric is distinct from 2::numeric/);
});
