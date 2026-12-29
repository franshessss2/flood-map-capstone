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
    assert.match(csp, /https:\/\/challenges\.cloudflare\.com/);
    assert.match(csp, /https:\/\/\*\.challenges\.cloudflare\.com/);
  }

  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /Referrer-Policy: origin/);
  assert.match(headers, /Strict-Transport-Security: max-age=31536000; includeSubDomains/);
  assert.match(html, /<meta name="referrer" content="origin">/);
  assert.match(headers, /Permissions-Policy: geolocation=\(self\), camera=\(\), microphone=\(\)/);
});

test("the configured basemap can receive the site origin without receiving page paths", async () => {
  const [headers, html] = await Promise.all([source("_headers"), source("index.html")]);
  const tileOrigin = "https://" + new URL(CFG.TILES_URL).host.replace(/^\{s\}\./, "*.");

  assert.match(CFG.TILES_URL, /^https:\/\//, "Basemap tiles must use HTTPS so an origin referrer is available");
  assert.ok(headers.includes("img-src 'self' data: blob: " + tileOrigin));
  assert.ok(html.includes("img-src 'self' data: blob: " + tileOrigin));
  // MapLibre GL loads raster tiles with fetch, so the tile origin must also be a
  // connect-src source or the basemap is blocked before it can render.
  assert.match(headers, /connect-src 'self' [^;]*https:\/\/\*\.basemaps\.cartocdn\.com/);
  assert.match(html, /connect-src 'self' [^;]*https:\/\/\*\.basemaps\.cartocdn\.com/);
  assert.doesNotMatch(headers, /Referrer-Policy: no-referrer/);
  assert.doesNotMatch(html, /<meta name="referrer" content="no-referrer">/);
});
