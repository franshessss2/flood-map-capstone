import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

test("portal header accent stays in normal layout instead of a detached scroll overlay", async () => {
  const styles = await readFile(new URL("css/styles.css", root), "utf8");
  const header = styles.match(/header\.site-header \{[\s\S]*?\n\}/)?.[0] ?? "";

  assert.match(header, /border-bottom: 3px solid var\(--accent-glow\);/);
  assert.match(header, /box-shadow: none;/);
  assert.doesNotMatch(styles, /header\.site-header::after/);
  assert.match(styles, /\.site-nav \.language-toggle \{[\s\S]*?background: var\(--accent\);/);
  assert.match(styles, /button#language-toggle:hover:not\(:disabled\) \{ background: #092737;/);
  assert.match(styles, /@media \(max-width: 760px\) \{[\s\S]*?header\.site-header \{ position: static;/);
});
