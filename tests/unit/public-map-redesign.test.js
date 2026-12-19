import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("the PPFM public-map redesign keeps the established map route and self-hosted assets", async () => {
  const [html, css] = await Promise.all([
    source("index.html"),
    source("css/ppfm-public-map.css")
  ]);

  assert.match(html, /href="\.\/css\/ppfm-public-map\.css"/);
  assert.match(html, /id="v-map"/);
  assert.match(html, /id="map"/);
  assert.match(html, /href="#map"/);
  assert.match(html, /<h1>PPFM<\/h1>/);
  assert.match(html, /<div class="nav-actions">[\s\S]*?class="intro-link" href="\.\/intro\.html"/);
  assert.doesNotMatch(css, /\.site-nav \.intro-link \{ display: none;/);
  assert.doesNotMatch(html, /id="last-updated"/);
  assert.doesNotMatch(html, /data-arena|rrweb|designarena|element-picker/i);
  assert.doesNotMatch(css, /@import\s+url\s*\(/i);
  assert.match(css, /\.site-nav \.public-links a\[aria-current="page"\][\s\S]*?box-shadow: none;/);
});

test("the redesign honors reduced motion and keeps selected-pin feedback finite", async () => {
  const css = await source("css/ppfm-public-map.css");

  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /\.leaflet-marker-icon\.flood-pin\.is-selected::before \{ animation-duration: 180ms;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.map-action::before \{ display: none; animation: none !important; \}/);

  const finalHighContrastBlock = css.slice(css.lastIndexOf("@media (prefers-contrast: more)"));
  assert.match(finalHighContrastBlock, /--focus: #000000;/);
  assert.match(finalHighContrastBlock, /@media \(prefers-color-scheme: dark\)[\s\S]*?--focus: #ffffff;/);
});
