import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, cutoff, dateBoundary, esc, floodProneCells, validateReport, validLocation } from "../../js/domain.js";

const now = Date.parse("2026-12-07T04:00:00Z");
const day = 86_400_000;
const report = {
  barangay: "  Mandaragat  ",
  lat: 9.73921234,
  lng: 118.73531234,
  depth: "knee",
  note: "  Water above the curb  "
};

test("normalizes report inputs while keeping valid coordinates and depth", () => {
  assert.deepEqual(validateReport(report), {
    barangay: "Mandaragat",
    lat: 9.739212,
    lng: 118.735312,
    depth: "knee",
    note: "Water above the curb"
  });
  assert.equal(validateReport({ ...report, note: " " }).note, null);
});

test("rejects invalid report fields and swapped or outside-city coordinates", () => {
  assert.equal(validLocation(report.lat, report.lng), true);
  assert.throws(() => validateReport({ ...report, lat: report.lng, lng: report.lat }), /latitude and longitude/i);
  assert.throws(() => validateReport({ ...report, lat: 11 }), /Puerto Princesa/i);
  assert.throws(() => validateReport({ ...report, lat: NaN }), /location/i);
  assert.throws(() => validateReport({ ...report, lat: String(report.lat) }), /location/i);
  assert.throws(() => validateReport({ ...report, barangay: " " }), /barangay/i);
  assert.throws(() => validateReport({ ...report, barangay: "x".repeat(61) }), /barangay/i);
  assert.throws(() => validateReport({ ...report, depth: "toString" }), /depth/i);
  assert.throws(() => validateReport({ ...report, note: "x".repeat(501) }), /notes/i);
});

test("keeps SQL-looking report text intact for parameterized submission", () => {
  const text = "' OR 1=1 --";
  const normalized = validateReport({ ...report, barangay: text, note: text });
  assert.equal(normalized.barangay, text);
  assert.equal(normalized.note, text);
});

test("aggregates only recent verified reports in the same flood-prone cell", () => {
  const row = (lat, daysAgo = 7, status = "verified") => ({
    lat, lng: 118.74, created_at: new Date(now - day * daysAgo).toISOString(), status
  });
  const rows = [
    row(9.74),
    row(9.7405),
    row(9.741, 90),
    row(9.7404, 91),
    row(9.7404, -1),
    row(9.7404, 1, "pending"),
    row(9.76)
  ];
  const options = { cellSize: 0.005, minReports: 3, days: 90, now };
  const [cell, extra] = floodProneCells(rows, options);
  assert.equal(extra, undefined);
  assert.equal(cell.count, 3);
  assert.ok(Math.abs(cell.lat - 9.7405) < 1e-10);
  assert.ok(Math.abs(cell.lng - 118.74) < 1e-10);
  assert.deepEqual(floodProneCells(rows, { ...options, minReports: 4 }), []);
});

test("escapes HTML special characters and safely quotes spreadsheet cells", () => {
  assert.equal(esc(`<b title="it's">Road & creek</b>`),
    "&lt;b title=&quot;it&#39;s&quot;&gt;Road &amp; creek&lt;/b&gt;");
  assert.equal(esc(null), "");
  assert.equal(csvCell('A, "B"'), '"A, ""B"""');
  assert.equal(csvCell("  =2+2"), `"'  =2+2"`);
  assert.equal(csvCell("\t@SUM(5)"), `"'\t@SUM(5)"`);
});

test("computes Manila midnight independently of the device timezone", () => {
  assert.equal(new Date(cutoff("day", now)).toISOString(), "2026-12-06T16:00:00.000Z");
  assert.equal(cutoff("week", now), now - 7 * day);
  assert.equal(dateBoundary("2026-12-07"), "2026-12-06T16:00:00.000Z");
  assert.equal(dateBoundary("2026-12-07", true), "2026-12-07T16:00:00.000Z");
  assert.equal(dateBoundary("2026-02-30"), null);
  assert.equal(dateBoundary("bad"), null);
});
