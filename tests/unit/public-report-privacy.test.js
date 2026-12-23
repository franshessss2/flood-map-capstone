import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("public map fields require a reviewed release and omit raw notes and exact timestamps", async () => {
  const [schema, api, aggregation, html, admin, map, rollout, testCases, cityBoundary] = await Promise.all([
    source("schema.sql"),
    source("js/api.js"),
    source("supabase/aggregation.sql"),
    source("index.html"),
    source("js/admin.js"),
    source("js/map.js"),
    source("docs/PRODUCTION_ROLLOUT.md"),
    source("docs/TEST_CASES.md"),
    source("supabase/city-boundary.sql")
  ]);

  assert.match(schema, /add column if not exists public_lat double precision/);
  assert.match(schema, /add column if not exists public_lng double precision/);
  assert.match(schema, /location_visibility text not null default 'withheld'/);
  assert.match(schema, /public_photo_path text/);
  assert.match(schema, /photo_visibility text not null default 'withheld'/);
  assert.match(schema, /public_note text/);
  assert.match(schema, /note_visibility text not null default 'withheld'/);
  assert.match(schema, /public_reported_at timestamptz/);
  assert.match(schema, /publication_updated_by uuid references auth\.users\(id\)/);
  assert.match(schema, /publication_updated_at timestamptz/);
  assert.match(schema, /publication_updated_by = auth\.uid\(\)/);
  assert.match(schema, /publication_updated_at = clock_timestamp\(\)/);
  assert.match(schema, /create or replace function flood_private\.public_report_day/);
  assert.match(schema, /select \(select auth\.jwt\(\) ->> 'aal'\) = 'aal2'[\s\S]*?exists \(select 1 from public\.admins/);
  assert.match(schema, /location_visibility = 'approximate'[\s\S]*?public_reported_at = flood_private\.public_report_day\(created_at\)/);
  assert.match(schema, /note_visibility = 'original' and note is not null and public_note = note/);
  assert.match(schema, /note_visibility = 'redacted'[\s\S]*?char_length\(btrim\(public_note\)\) between 1 and 500/);
  assert.match(schema, /photo_visibility = 'public' and location_visibility = 'approximate'/);
  assert.match(schema, /round\(\(value \/ 0\.002\)::numeric\) \* 0\.002/);

  assert.match(schema, /update public\.reports[\s\S]*?public_reported_at is null[\s\S]*?location_visibility = 'approximate'/);
  assert.match(schema, /using \(status = 'verified' and location_visibility = 'approximate'\)/);
  assert.match(schema, /grant select \(id, barangay, public_lat, public_lng, depth, public_note, public_photo_path,[\s\S]*?status, public_reported_at\) on public\.reports to anon, authenticated/);
  assert.doesNotMatch(schema, /grant select \([^)]*\bnote\b[^)]*\)\s+on public\.reports to anon, authenticated/);
  assert.doesNotMatch(schema, /grant select \([^)]*\bcreated_at\b[^)]*\)\s+on public\.reports to anon, authenticated/);
  assert.doesNotMatch(schema, /grant select \([^)]*\breviewed_at\b[^)]*\)\s+on public\.reports to anon, authenticated/);
  assert.doesNotMatch(schema, /grant select on public\.reports to authenticated/);
  assert.match(schema, /create or replace function public\.admin_report_page\([\s\S]*?security definer[\s\S]*?if not public\.is_admin\(\)/);
  assert.match(schema, /drop function if exists public\.review_reports\(uuid\[\], text, text, text, text\)/);
  assert.match(schema, /new_note_visibility not in \('original', 'redacted', 'withheld'\)/);
  assert.match(schema, /cardinality\(report_ids\) <> 1 or new_public_note is null/);
  assert.match(schema, /create or replace function public\.set_report_publication/);
  assert.match(schema, /create table if not exists public\.report_notifications/);
  assert.match(schema, /alter publication supabase_realtime drop table public\.reports/);
  assert.match(schema, /alter publication supabase_realtime add table public\.report_notifications/);
  assert.match(schema, /r\.public_photo_path = storage\.objects\.name[\s\S]*?r\.location_visibility = 'approximate'[\s\S]*?r\.photo_visibility = 'public'/);
  assert.doesNotMatch(schema, /r\.photo_path = storage\.objects\.name\s+and \(r\.status = 'verified'/);

  assert.match(api, /lat:public_lat,lng:public_lng,depth,note:public_note,photo_path:public_photo_path,status,created_at:public_reported_at/);
  assert.match(api, /order: "public_reported_at\.desc,id\.desc"/);
  assert.match(api, /new_note_visibility: publication\?\.note \?\? null/);
  assert.match(api, /new_public_note: publication\?\.publicNote \?\? null/);
  assert.match(api, /public_lat: "not\.is\.null"/);
  assert.match(api, /public_lat\.gte\.\$\{bounds\.south\}/);
  assert.doesNotMatch(api, /\(lat\.gte\.\$\{bounds\.south\}/);
  assert.doesNotMatch(api, /created_at,reviewed_at/);
  assert.match(api, /sdk\.rpc\("admin_report_page"/);
  assert.match(api, /sdk\.rpc\("set_report_publication"/);
  assert.match(api, /table: "report_notifications"/);
  assert.doesNotMatch(api, /table: "reports"/);
  assert.doesNotMatch(api, /sdk\.from\("reports"\)/);

  assert.match(aggregation, /function public\.public_stats\(\) returns jsonb[\s\S]*?security definer/);
  assert.match(aggregation, /select public_lat as lat, public_lng as lng/);
  assert.match(aggregation, /public_lat is not null and public_lng is not null/);
  assert.match(html, /id="verify-dialog"/);
  assert.match(html, /id="verify-location"/);
  assert.match(html, /id="verify-photo" type="checkbox"/);
  assert.match(html, /id="verify-note" required/);
  assert.match(html, /id="verify-note-redaction"/);
  assert.match(html, /Public map entries show the reporting date, not the precise submission time/);
  assert.match(admin, /updatePublicationControlState/);
  assert.match(admin, /publication_updated_at/);
  assert.match(admin, /publication_updated_by/);
  assert.match(admin, /note === "redacted"/);
  assert.match(admin, /API\.setPublication\(request\.ids, publication\)/);
  assert.match(map, /fmtDay\(row\.created_at\)/);
  assert.match(rollout, /reports\?select=lat,lng,note,photo_path,created_at,reviewed_at/);
  assert.match(testCases, /public_note.*public_reported_at/);
  assert.match(cityBoundary, /create or replace function flood_private\.enforce_public_report_city_boundary/);
  assert.match(cityBoundary, /new\.public_lat is null or new\.public_lng is null/);
  assert.match(cityBoundary, /st_covers\(boundary\.shape,[\s\S]*?new\.public_lng,[\s\S]*?new\.public_lat/);
  assert.match(cityBoundary, /message = 'public_report_outside_city'/);
  assert.match(cityBoundary, /create trigger reports_public_city_boundary/);
  assert.match(cityBoundary, /barangay_geometries constant jsonb/);
  assert.match(cityBoundary, /create table if not exists flood_private\.report_barangay_boundaries/);
  assert.match(cityBoundary, /create or replace function flood_private\.enforce_report_barangay_boundary/);
  assert.match(cityBoundary, /st_covers\(boundary\.shape,[\s\S]*?new\.lng,[\s\S]*?new\.lat/);
  assert.match(cityBoundary, /regexp_replace\(btrim\(boundary\.name\), '\[\[:space:\]\]\+', ' ', 'g'\)/);
  assert.match(cityBoundary, /message = 'report_barangay_mismatch'/);
  assert.match(cityBoundary, /create trigger reports_barangay_boundary/);
  assert.match(schema, /error_message = 'report_barangay_mismatch'[\s\S]*?return 'barangay_mismatch'/);
  const embedded = cityBoundary.match(/barangay_geometries constant jsonb := \$barangays\$([\s\S]*?)\$barangays\$;/);
  assert.ok(embedded, "expected embedded barangay geometry data");
  const sourceBoundaries = JSON.parse(await source("data/puerto-princesa-barangays.geojson"));
  const embeddedBoundaries = JSON.parse(embedded[1]);
  assert.deepEqual(embeddedBoundaries, sourceBoundaries.features.map(feature => ({
    name: feature.properties.name,
    geometry: feature.geometry
  })));
  const submitReport = await source("supabase/functions/submit-report/handler.ts");
  assert.match(submitReport, /result === "barangay_mismatch"[\s\S]*?new HttpError\(400, "barangay_mismatch"/);
});
