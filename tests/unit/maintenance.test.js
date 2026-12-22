import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("maintenance page is standalone, no-script, and safe to publish", async () => {
  const [page, css, publish, serve, guide] = await Promise.all([
    source("maintenance.html"),
    source("css/maintenance.css"),
    source("scripts/publish.mjs"),
    source("scripts/serve.mjs"),
    source("docs/MAINTENANCE.md")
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
  assert.match(page, /script-src 'none'/);
  assert.match(page, /img-src 'self'/);
  assert.match(page, /connect-src 'none'/);
  assert.match(page, /href="\.\/css\/tokens\.css"/);
  assert.match(page, /href="\.\/css\/maintenance\.css"/);
  assert.doesNotMatch(page, /<script\b|supabase|turnstile|api\.|wss?:\/\//i);
  assert.doesNotMatch(page, /access_token|refresh_token|bypass|secret/i);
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
