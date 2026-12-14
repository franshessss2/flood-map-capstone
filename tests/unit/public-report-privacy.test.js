import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("public map fields are released separately from exact report locations and private media", async () => {
  const [schema, api, aggregation, html, admin, rollout] = await Promise.all([
    source("schema.sql"),
    source("js/api.js"),
    source("supabase/aggregation.sql"),
    source("index.html"),
    source("js/admin.js"),
    source("docs/PRODUCTION_ROLLOUT.md")
  ]);

  assert.match(schema, /add column if not exists public_lat double precision/);
  assert.match(schema, /add column if not exists public_lng double precision/);
  assert.match(schema, /location_visibility text not null default 'withheld'/);
  assert.match(schema, /public_photo_path text/);
  assert.match(schema, /photo_visibility text not null default 'withheld'/);
  assert.match(schema, /location_visibility = 'approximate' and public_lat is not null and public_lng is not null/);
  assert.match(schema, /photo_visibility = 'public' and photo_path is not null and public_photo_path = photo_path/);
  assert.match(schema, /round\(\(value \/ 0\.002\)::numeric\) \* 0\.002/);

  assert.match(schema, /grant select \(id, barangay, public_lat, public_lng, depth, note, public_photo_path, status, created_at, reviewed_at\)\s+on public\.reports to anon, authenticated/);
  assert.doesNotMatch(schema, /grant select \(id, barangay, lat, lng, depth, note, photo_path, status, created_at, reviewed_at\) on public\.reports to anon/);
  assert.doesNotMatch(schema, /grant select on public\.reports to authenticated/);
  assert.match(schema, /create or replace function public\.admin_report_page\([\s\S]*?security definer[\s\S]*?if not public\.is_admin\(\)/);
  assert.match(schema, /drop function if exists public\.review_reports\(uuid\[\], text, text\)/);
  assert.match(schema, /new_location_visibility not in \('approximate', 'withheld'\)/);
  assert.match(schema, /new_photo_visibility not in \('public', 'withheld'\)/);
  assert.match(schema, /create or replace function public\.set_report_publication/);
  assert.match(schema, /create table if not exists public\.report_notifications/);
  assert.match(schema, /alter publication supabase_realtime drop table public\.reports/);
  assert.match(schema, /alter publication supabase_realtime add table public\.report_notifications/);
  assert.match(schema, /r\.public_photo_path = storage\.objects\.name[\s\S]*?r\.status = 'verified'/);
  assert.doesNotMatch(schema, /r\.photo_path = storage\.objects\.name\s+and \(r\.status = 'verified'/);

  assert.match(api, /lat:public_lat,lng:public_lng[\s\S]*?photo_path:public_photo_path/);
  assert.match(api, /public_lat: "not\.is\.null"/);
  assert.match(api, /public_lat\.gte\.\$\{bounds\.south\}/);
  assert.doesNotMatch(api, /\(lat\.gte\.\$\{bounds\.south\}/);
  assert.match(api, /sdk\.rpc\("admin_report_page"/);
  assert.match(api, /sdk\.rpc\("set_report_publication"/);
  assert.match(api, /table: "report_notifications"/);
  assert.doesNotMatch(api, /table: "reports"/);
  assert.doesNotMatch(api, /sdk\.from\("reports"\)/);

  assert.match(aggregation, /select public_lat as lat, public_lng as lng/);
  assert.match(aggregation, /public_lat is not null and public_lng is not null/);
  assert.match(html, /id="verify-dialog"/);
  assert.match(html, /id="verify-location"/);
  assert.match(html, /id="verify-photo" type="checkbox"/);
  assert.match(html, /Exact submitted coordinates stay available only to allowlisted reviewers/);
  assert.match(admin, /openVerification\(ids/);
  assert.match(admin, /API\.setPublication\(request\.ids, publication\)/);
  assert.match(rollout, /reports\?select=lat,lng,photo_path/);
});
