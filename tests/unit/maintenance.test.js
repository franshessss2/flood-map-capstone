import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("maintenance page is isolated, mode-aware, and safe to publish", async () => {
  const [page, modeScript, css, publish, serve, guide, headers] = await Promise.all([
    source("maintenance.html"),
    source("js/maintenance-mode.js"),
    source("css/maintenance.css"),
    source("scripts/publish.mjs"),
    source("scripts/serve.mjs"),
    source("docs/MAINTENANCE.md"),
    source("_headers")
  ]);

  assert.match(page, /<title>PPFM is under maintenance · Puerto Princesa Flood Map<\/title>/);
  assert.match(page, /id="maintenance-main"[^>]*tabindex="-1"/);
  assert.match(page, /id="maintenance-title"/);
  assert.match(page, /Map viewing and resident reporting are paused for now/);
  assert.match(page, /class="maintenance-status" role="status"/);
  assert.match(page, /class="status-indicator" aria-hidden="true"/);
  assert.match(page, /class="notice-copy"/);
  assert.match(page, /class="art-label">Service paused/);
  assert.match(page, /class="art-caption">Updates in progress/);
  assert.match(page, /<img src="\.\/icons\/icon-192\.png" width="46" height="46" alt="">/);
  assert.match(page, /Immediate danger\?/);
  assert.match(page, /Call 911/);
  assert.match(page, /script-src 'self'/);
  assert.match(page, /img-src 'self'/);
  assert.match(page, /connect-src 'self'/);
  assert.match(page, /href="\.\/css\/tokens\.css"/);
  assert.match(page, /href="\.\/css\/maintenance\.css"/);
  assert.match(page, /<script src="\.\/js\/maintenance-mode\.js" defer><\/script>/);
  assert.doesNotMatch(page, /supabase|turnstile|api\.|wss?:\/\//i);
  assert.doesNotMatch(page, /access_token|refresh_token|bypass|secret/i);
  assert.match(modeScript, /runtime-mode\.json/);
  assert.match(modeScript, /cache: "no-store"/);
  assert.match(modeScript, /payload\?\.mode !== "deployed"/);
  assert.match(modeScript, /returnRoute === "intro" \? "\.\/intro\.html" : "\.\/index\.html#map"/);
  assert.match(headers, /\/runtime-mode\.json[\s\S]*?Cache-Control: no-store/);
  assert.match(headers, /\/maintenance\.html[\s\S]*?Cache-Control: no-store/);
  assert.match(headers, /\/js\/maintenance-mode\.js[\s\S]*?Cache-Control: no-store/);
  assert.doesNotMatch(css, /https?:\/\//i);
  assert.match(css, /color-scheme: light only/);
  assert.doesNotMatch(css, /prefers-color-scheme: dark/);
  assert.match(css, /\.maintenance-card \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) 190px;/);
  assert.match(css, /\.maintenance-art::before/);
  assert.match(css, /\.emergency-note::before/);
  assert.match(css, /\.maintenance-footer \{[\s\S]*?width: 100%;[\s\S]*?height: auto;[\s\S]*?background: var\(--m-forest\);/);
  assert.match(css, /\.art-pause-ring \{[\s\S]*?animation: maintenance-pause-ring 2\.8s ease-in-out infinite;/);
  assert.match(css, /@keyframes maintenance-pause-ring/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /:focus-visible/);
  assert.match(publish, /"maintenance\.html"/);
  assert.match(serve, /index\\.html\|intro\\.html\|maintenance\\.html/);
  assert.match(guide, /runtime-mode\.json/);
  assert.match(guide, /Cloudflare Pages redirects/);
  assert.match(guide, /no-store/);
  assert.match(guide, /Do not place a secret maintenance bypass/);
});

test("an open maintenance page returns to only the approved deployed route", async () => {
  const script = await source("js/maintenance-mode.js");

  async function run(returnValue) {
    const targets = [];
    let mode = "maintenance";
    let onVisibilityChange;
    const context = {
      Date,
      URLSearchParams,
      location: { search: returnValue, replace: target => targets.push(target) },
      fetch: async () => ({ ok: true, json: async () => ({ mode }) }),
      setInterval: () => 1,
      clearInterval() {},
      addEventListener() {},
      document: {
        hidden: false,
        addEventListener(type, listener) {
          if (type === "visibilitychange") onVisibilityChange = listener;
        }
      }
    };
    runInNewContext(script, context);
    await new Promise(resolve => setImmediate(resolve));
    mode = "deployed";
    onVisibilityChange();
    await new Promise(resolve => setImmediate(resolve));
    return targets;
  }

  assert.deepEqual(await run("?return=map"), ["./index.html#map"]);
  assert.deepEqual(await run("?return=intro"), ["./intro.html"]);
  assert.deepEqual(await run("?return=https://example.invalid"), ["./index.html#map"]);
});
