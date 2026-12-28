import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

test("reviewer media uses the session-gated admin-photo function and public media uses the release-gated function", async () => {
  const [api, handler, adminHandler, config] = await Promise.all([
    readFile(new URL("js/api.js", root), "utf8"),
    readFile(new URL("supabase/functions/public-photo/handler.ts", root), "utf8"),
    readFile(new URL("supabase/functions/admin-photo/handler.ts", root), "utf8"),
    readFile(new URL("supabase/config.toml", root), "utf8")
  ]);

  // The browser must not download private Storage objects directly: pending-photo
  // previews failed that way even with a valid reviewer session and existing
  // object. Both photo paths stay behind no-store Edge Function proxies.
  assert.match(api, /global: \{ fetch: noStoreFetch \}/);
  assert.match(api, /\/functions\/v1\/admin-photo\?path=" \+ encodeURIComponent\(report\.photo_path\)/);
  assert.match(api, /authorization: "Bearer " \+ session\.access_token/);
  assert.match(api, /\/functions\/v1\/public-photo\?path=" \+ encodeURIComponent\(report\.photo_path\)/);
  assert.doesNotMatch(api, /sdk\.storage\.from\("report-photos"\)\.download/);
  assert.doesNotMatch(api, /\/storage\/v1\/object\/authenticated\/report-photos\/" \+ report\.photo_path/);
  assert.doesNotMatch(api, /download\(report\.photo_path, \{\}, \{ cache: "no-store" \}\)/);
  assert.match(handler, /rows\[0\]\.public_photo_path === path/);
  assert.match(handler, /rows\[0\]\.status === "verified"/);
  assert.match(handler, /rows\[0\]\.location_visibility === "approximate"/);
  assert.match(handler, /rows\[0\]\.photo_visibility === "public"/);
  assert.match(handler, /storage\/v1\/object\/authenticated\/report-photos/);
  assert.match(handler, /content-type.*image\/jpeg/);
  assert.match(handler, /cache-control", "no-store"/);
  assert.match(handler, /source\.body\.getReader\(\)/);
  assert.match(handler, /new Uint8Array\(maxPhotoBytes\)/);
  assert.match(handler, /value\.byteLength > maxPhotoBytes - size/);
  assert.match(handler, /await reader\.cancel\(\)\.catch/);
  assert.doesNotMatch(handler, /source\.arrayBuffer\(\)/);
  assert.match(config, /\[functions\.public-photo\][\s\S]*?verify_jwt = false/);

  // The reviewer proxy re-checks the caller's own session (AAL2 + allowlist via
  // is_admin, as operator-control does) and that the object is the report's
  // attached photo before downloading it with the server key.
  assert.match(adminHandler, /\/rest\/v1\/rpc\/is_admin/);
  assert.match(adminHandler, /rows\[0\]\.photo_path === path/);
  assert.match(adminHandler, /storage\/v1\/object\/authenticated\/report-photos/);
  assert.match(adminHandler, /content-type.*image\/jpeg/);
  assert.match(adminHandler, /cache-control", "no-store"/);
  assert.match(adminHandler, /source\.body\.getReader\(\)/);
  assert.match(adminHandler, /new Uint8Array\(maxPhotoBytes\)/);
  assert.doesNotMatch(adminHandler, /source\.arrayBuffer\(\)/);
  assert.match(config, /\[functions\.admin-photo\][\s\S]*?verify_jwt = false/);
});
