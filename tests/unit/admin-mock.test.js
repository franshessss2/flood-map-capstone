import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the local admin mock is fixture-only and outside the production publish set", async () => {
  const [page, style, script, serve, publish] = await Promise.all([
    source("local/admin-mock.html"),
    source("local/admin-mock.css"),
    source("local/admin-mock.js"),
    source("scripts/serve.mjs"),
    source("scripts/publish.mjs")
  ]);

  assert.match(page, /Local mock/);
  assert.match(page, /fixture data/);
  assert.match(page, /connect-src 'none'/);
  assert.match(page, /admin-mock\.js/);
  assert.match(style, /Local-only admin mock/);
  assert.match(style, /@media \(max-width: 760px\)/);
  assert.match(script, /const REPORTS = \[/);
  assert.match(script, /Fixture filters applied/);
  assert.doesNotMatch(script, /fetch\s*\(/);
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotMatch(script, /supabase|createClient|access_token|refresh_token/i);
  assert.match(serve, /localMockRoute = \/\^\\\/local\\\/admin-mock/);
  assert.match(serve, /PPFM_LOCAL_ENTRY === "admin-mock"/);
  assert.match(serve, /local\/admin-mock\.html/);
  assert.match(serve, /route\.test\(asset\) \|\| \(localEntry && localMockRoute\.test\(asset\)\)/);
  assert.doesNotMatch(publish, /admin-mock|local\/admin/);
});
