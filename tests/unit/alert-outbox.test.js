import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("admin-alert records durable outbox attempts without changing its opt-in posture", async () => {
  const [migration, schema, handler, index, handlerTest] = await Promise.all([
    source("supabase/alert-outbox.sql"),
    source("schema.sql"),
    source("supabase/functions/admin-alert/handler.ts"),
    source("supabase/functions/admin-alert/index.ts"),
    source("supabase/functions/admin-alert/handler_test.ts")
  ]);

  for (const sql of [migration, schema]) {
    assert.match(sql, /create table if not exists public\.alert_outbox \(/);
    assert.match(sql, /check \(status in \('pending', 'sending', 'sent', 'skipped', 'failed'\)\)/);
    assert.match(sql, /alter table public\.alert_outbox enable row level security/);
    assert.match(sql, /revoke all on public\.alert_outbox from public, anon, authenticated/);
    assert.match(sql, /grant select, insert, update on public\.alert_outbox to service_role/);
  }
  assert.match(migration, /notify pgrst, 'reload schema'/);

  assert.match(handler, /const maxAttempts = 5/);
  assert.match(handler, /alert_outbox/);
  assert.match(handler, /skipped_duplicate_or_exhausted/);
  assert.match(handler, /skipped_not_pending/);
  assert.match(handler, /resend_\$\{email\.status\}/);
  assert.match(handler, /idempotency-key/);
  assert.match(index, /Deno\.serve\(createAdminAlertHandler\(\)\)/);
  assert.match(handlerTest, /skipped_duplicate_or_exhausted/);
  assert.match(handlerTest, /resend_500/);
});
