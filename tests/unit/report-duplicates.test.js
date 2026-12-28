import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("possible-duplicate finder is admin-only, bounded, and wired into the reviewer panel", async () => {
  const [migration, schema, api, admin, i18n] = await Promise.all([
    source("supabase/report-duplicates.sql"),
    source("schema.sql"),
    source("js/api.js"),
    source("js/admin.js"),
    source("js/i18n.js")
  ]);

  for (const sql of [migration, schema]) {
    assert.match(sql, /create or replace function public\.admin_possible_duplicates\(/);
    assert.match(sql, /if not public\.is_admin\(\)/);
    assert.match(sql, /max_results not between 1 and 20/);
    assert.match(sql, /interval '24 hours'/);
    assert.match(sql, /r\.depth = t\.depth/);
    assert.match(sql, /distance_m/);
    assert.match(sql, /minutes_apart/);
    assert.match(sql, /grant execute on function public\.admin_possible_duplicates\(uuid, integer\) to authenticated/);
    assert.doesNotMatch(sql, /grant execute on function public\.admin_possible_duplicates[^\\n]*to (public|anon)/);
  }
  assert.match(migration, /notify pgrst, 'reload schema'/);

  assert.match(api, /async possibleDuplicates\(id\)/);
  assert.match(api, /admin_possible_duplicates/);
  assert.match(admin, /Possible duplicates/);
  assert.match(admin, /Reject as duplicate/);
  assert.match(admin, /presetReason/);
  assert.match(admin, /loadPossibleDuplicates/);
  assert.match(i18n, /"Possible duplicates": "Mga posibleng dobleng ulat"/);
  assert.match(i18n, /"Reject as duplicate": "Tanggihan bilang doble"/);
});
