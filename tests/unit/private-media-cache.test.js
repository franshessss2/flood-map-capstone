import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

test("private media uses the no-store SDK fetch without misusing Storage download's abort signal", async () => {
  const api = await readFile(new URL("js/api.js", root), "utf8");

  assert.match(api, /global: \{ fetch: noStoreFetch \}/);
  assert.match(api, /sdk\.storage\.from\("report-photos"\)\.download\(report\.photo_path\)/);
  assert.match(api, /request\("\/storage\/v1\/object\/authenticated\/report-photos\/" \+ report\.photo_path\)/);
  assert.doesNotMatch(api, /download\(report\.photo_path, \{\}, \{ cache: "no-store" \}\)/);
});
