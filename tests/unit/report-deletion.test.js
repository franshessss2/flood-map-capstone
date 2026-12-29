import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("report deletion is a one-report, reviewer-only, Storage-first flow", async () => {
  const [migration, schema, functionHandler, api, admin, html, config, deno, styles] = await Promise.all([
    source("supabase/report-deletion.sql"),
    source("schema.sql"),
    source("supabase/functions/admin-delete-report/handler.ts"),
    source("js/api.js"),
    source("js/admin.js"),
    source("index.html"),
    source("supabase/config.toml"),
    source("supabase/functions/deno.json"),
    source("css/styles.css")
  ]);

  assert.match(migration, /create table if not exists flood_private\.report_deletion_log/);
  assert.match(migration, /revoke all on flood_private\.report_deletion_log from public, anon, authenticated, service_role/);
  assert.match(migration, /create or replace function public\.delete_report\(\s*p_report_id uuid/);
  assert.match(migration, /p_actor_id uuid/);
  assert.match(migration, /service-role-only/);
  assert.match(migration, /for update/);
  assert.match(migration, /target_photo_path is distinct from p_expected_photo_path/);
  assert.match(migration, /insert into flood_private\.report_deletion_log/);
  assert.match(migration, /delete from public\.reports where id = p_report_id/);
  assert.match(migration, /grant execute on function public\.delete_report\(uuid, text, text, uuid\) to service_role/);
  assert.doesNotMatch(migration, /grant execute on function public\.delete_report[^\n]*to (public|anon|authenticated)/);
  const deletionLog = migration.match(/create table if not exists flood_private\.report_deletion_log \(([\s\S]*?)\);/)[1];
  assert.doesNotMatch(deletionLog, /\b(lat|lng|note|photo_path|public_note)\b/);
  assert.match(schema, /create or replace function public\.delete_report\(/);
  assert.match(schema, /grant execute on function public\.delete_report\(uuid, text, text, uuid\) to service_role/);
  assert.doesNotMatch(schema, /grant execute on function public\.delete_report[^\n]*to authenticated/);
  assert.match(schema, /report_notifications \(report_id\) values \(new\.id\)/);
  assert.match(schema, /report_id uuid primary key references public\.reports\(id\) on delete cascade/);
  assert.match(functionHandler, /\/storage\/v1\/object\/report-photos/);
  assert.match(functionHandler, /prefixes: \[path\]/);
  assert.doesNotMatch(functionHandler, /delete from storage\.objects/i);

  assert.match(api, /\/functions\/v1\/admin-delete-report/);
  assert.match(api, /photo_path: report\.photo_path \?\? null/);
  assert.match(api, /authorization: "Bearer " \+ reviewerSession\.access_token/);

  assert.match(admin, /Delete report permanently/);
  assert.match(admin, /Type DELETE to confirm permanent removal/);
  assert.match(admin, /API\.deleteReport\(request\.row, reason\)/);
  assert.match(admin, /bar detail-actions/);
  assert.match(admin, /deleteReportRequest = null/);
  assert.match(styles, /#v-admin #dt \.detail-actions[\s\S]*?gap: 12px/);
  assert.match(styles, /#v-admin #delete-report-dialog \.dialog-actions[\s\S]*?margin: 24px 0 0/);
  assert.match(html, /id="delete-report-dialog"/);
  assert.match(html, /<span>Type <strong>DELETE<\/strong> to confirm<\/span>/);
  assert.match(html, /id="delete-report-confirmation"/);
  assert.match(html, /class="bar dialog-actions"/);
  assert.match(html, /id="delete-report-reason"/);
  assert.match(config, /\[functions\.admin-delete-report\][\s\S]*?verify_jwt = false/);
  assert.match(deno, /admin-delete-report\/index\.ts/);
});
