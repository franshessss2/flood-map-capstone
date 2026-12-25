import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("publication audit repair is idempotent and keeps reviewer functions protected", async () => {
  const migration = await source("supabase/publication-audit.sql");

  assert.match(migration, /\bbegin;\s*\n/);
  assert.match(migration, /alter table public\.reports add column if not exists publication_updated_by uuid references auth\.users\(id\)/);
  assert.match(migration, /alter table public\.reports add column if not exists publication_updated_at timestamptz/);
  assert.match(migration, /publication_updated_by = auth\.uid\(\)/);
  assert.match(migration, /publication_updated_at = clock_timestamp\(\)/);
  assert.match(migration, /create or replace function public\.review_reports\(/);
  assert.match(migration, /create or replace function public\.set_report_publication\(/);
  assert.match(migration, /create or replace function public\.admin_report_page\(/);
  assert.match(migration, /r\.publication_updated_by/);
  assert.match(migration, /r\.publication_updated_at/);
  assert.match(migration, /revoke all on function public\.review_reports/);
  assert.match(migration, /grant execute on function public\.review_reports\([^)]*\)[\s\S]*?to authenticated/);
  assert.match(migration, /revoke all on function public\.set_report_publication/);
  assert.match(migration, /grant execute on function public\.set_report_publication\([^)]*\)[\s\S]*?to authenticated/);
  assert.doesNotMatch(migration, /grant execute on function public\.(review_reports|set_report_publication|admin_report_page)[^\n]* to (public|anon)/);
  assert.doesNotMatch(migration, /insert into public\.admins|workflow_dispatch|CLOUDFLARE_API_TOKEN|GITHUB_DEPLOY_TOKEN/);
  assert.match(migration, /notify pgrst, 'reload schema'/);
  assert.match(migration, /commit;\s*$/);
});
