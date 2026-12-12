import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { CFG } from "../../js/config.js";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("browser and HTTP CSPs restrict Supabase connections to the configured shared service", async () => {
  const [headers, html] = await Promise.all([source("_headers"), source("index.html")]);
  const apiOrigin = new URL(CFG.SUPABASE_URL).origin;
  const realtimeOrigin = apiOrigin.replace(/^https:/, "wss:");
  const expectedConnectSources = "connect-src 'self' " + apiOrigin + " " + realtimeOrigin;

  for (const csp of [headers, html]) {
    assert.ok(csp.includes(expectedConnectSources), "CSP must allow only the configured Supabase API and realtime origins");
    assert.doesNotMatch(csp, /https:\/\/\*\.supabase\.co|wss:\/\/\*\.supabase\.co/);
    assert.match(csp, /default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'/);
  }

  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /Referrer-Policy: no-referrer/);
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.match(headers, /Permissions-Policy: geolocation=\(self\), camera=\(\), microphone=\(\)/);
});
