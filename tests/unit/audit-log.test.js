import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("report audit log is append-only, payload-free, and reviewer-readable only through its RPC", async () => {
  const [migration, schema] = await Promise.all([
    source("supabase/audit-log.sql"),
    source("schema.sql")
  ]);

  for (const sql of [migration, schema]) {
    assert.match(sql, /create table if not exists public\.report_audit_log \(/);
    assert.match(sql, /alter table public\.report_audit_log enable row level security/);
    assert.match(sql, /revoke all on public\.report_audit_log from public, anon, authenticated, service_role/);
    assert.match(sql, /create or replace function public\.block_report_audit_mutation\(\)/);
    assert.match(sql, /Report audit log is append-only/);
    assert.match(sql, /before update or delete on public\.report_audit_log/);
    assert.match(sql, /before truncate on public\.report_audit_log/);
    assert.match(sql, /create or replace function flood_private\.record_report_audit\(\)/);
    assert.match(sql, /after insert or update on public\.reports/);
    assert.match(sql, /'report_created'/);
    assert.match(sql, /'report_reviewed'/);
    assert.match(sql, /'publication_changed'/);
    assert.match(sql, /create or replace function public\.admin_report_audit\(/);
    assert.match(sql, /if not public\.is_admin\(\)/);
    assert.match(sql, /grant execute on function public\.admin_report_audit\(uuid, integer\) to authenticated/);
    assert.doesNotMatch(sql, /grant execute on function public\.admin_report_audit[^\\n]*to (public|anon)/);
  }

  const table = migration.match(/create table if not exists public\.report_audit_log \(([\s\S]*?)\);/)[1];
  assert.doesNotMatch(table, /\b(lat|lng|note|photo_path|public_note)\b/);
  assert.match(migration, /\bbegin;/);
  assert.match(migration, /notify pgrst, 'reload schema'/);
  assert.match(migration, /commit;\s*$/);
});
