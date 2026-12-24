import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const source = file => readFile(new URL(file, root), "utf8");

test("the compact reviewer workspace preserves export clarity and narrow-phone fallbacks", async () => {
  const [html, css, admin] = await Promise.all([
    source("index.html"),
    source("css/styles.css"),
    source("js/admin.js")
  ]);

  assert.match(html, /id="export-csv"[^>]*>Export filtered CSV/);
  assert.match(html, /Reviewers only\. MFA required\./);
  assert.match(html, /<summary>More filters<\/summary>/);
  assert.match(css, /@media \(max-width: 365px\)[\s\S]*?#v-admin \.admin-actions \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.doesNotMatch(css, /body:has\(#v-admin:not\(\[hidden\]\)\) #portal-status \{ display: none/);
  assert.match(admin, /mobile-cell-label visually-hidden/);
});
