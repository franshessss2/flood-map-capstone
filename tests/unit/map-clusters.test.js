import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("server map clusters read only released approximate fields and fall back to client grouping on failure", async () => {
  const [migration, schema, api, map] = await Promise.all([
    source("supabase/map-clusters.sql"),
    source("schema.sql"),
    source("js/api.js"),
    source("js/map.js")
  ]);

  for (const sql of [migration, schema]) {
    assert.match(sql, /create or replace function public\.public_map_clusters\(/);
    assert.match(sql, /p_zoom not between 0 and 22/);
    assert.match(sql, /r\.status = 'verified'/);
    assert.match(sql, /r\.location_visibility = 'approximate'/);
    assert.match(sql, /r\.public_lat is not null/);
    assert.match(sql, /'barangay_count'/);
    assert.match(sql, /'top_barangay'/);
    assert.match(sql, /grant execute on function public\.public_map_clusters\(double precision, double precision, double precision, double precision, integer, text, text, timestamptz\)\s+to anon, authenticated/);
  }
  assert.match(migration, /cell := 78\.75 \/ power\(2::float8, p_zoom\)/);
  assert.match(migration, /notify pgrst, 'reload schema'/);

  assert.match(api, /async publicMapClusters\(bounds, zoom, filters = \{\}\)/);
  assert.match(api, /\/rest\/v1\/rpc\/public_map_clusters/);
  assert.match(map, /serverClusters/);
  assert.match(map, /API\.publicMapClusters\(view, zoom, clusterFilters\)\.catch\(\(\) => null\)/);
  assert.match(map, /function addClusterMarker\(/);
  assert.match(map, /Math\.floor\(point\.x \/ 56\)/);
});
