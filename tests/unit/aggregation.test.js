import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { floodProneCells } from "../../js/domain.js";

test("browser aggregation matches the SQL acceptance fixture", () => {
  const sql = readFileSync(new URL("../../supabase/tests/aggregation.test.sql", import.meta.url), "utf8");
  const fixture = JSON.parse(sql.match(/\$fixture\$([\s\S]+?)\$fixture\$/)[1]);
  const now = Date.parse("2026-12-07T04:00:00Z");
  const rows = fixture.rows.map(row => ({
    ...row,
    created_at: row.created_at ?? new Date(now + row.offset_ms).toISOString()
  }));
  const cells = floodProneCells(rows, { ...fixture.options, now }).map(({ lat, lng, count }) =>
    ({ lat: +lat.toFixed(10), lng: +lng.toFixed(10), count }));
  assert.deepEqual(cells, fixture.expected_cells);
  assert.deepEqual(floodProneCells(rows, { ...fixture.options, now, minReports: 4 }), []);
  assert.deepEqual(floodProneCells(rows, { ...fixture.options, now, days: 89 }), []);
});
