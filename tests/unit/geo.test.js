import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { BARANGAYS, loadBarangays, lookupBarangay } from "../../js/geo.js";

test("manual fallback keeps all 66 names when the map dataset is unavailable", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const dataset = await loadBarangays();
  assert.equal(dataset.names.length, 66);
  assert.equal(dataset.areas.length, 0);
  assert.deepEqual(dataset.features, []);
  assert.equal(lookupBarangay(dataset, 9.77807129, 118.76037558), null);
});

test("loads the sourced boundary collection and detects the barangay at a known point", async t => {
  const geojson = await readFile(new URL("../../data/puerto-princesa-barangays.geojson", import.meta.url));
  t.mock.method(globalThis, "fetch", async () => new Response(geojson));
  const dataset = await loadBarangays();
  assert.equal(dataset.names.length, 66);
  assert.equal(dataset.areas.length, BARANGAYS.length);
  assert.equal(dataset.features.length, BARANGAYS.length);
  assert.equal(dataset.features.every(feature => BARANGAYS.includes(feature.properties?.name)), true);
  assert.equal(lookupBarangay(dataset, 9.77807129, 118.76037558), "San Manuel");
  assert.equal(lookupBarangay(dataset, 118.76037558, 9.77807129), null);
});
