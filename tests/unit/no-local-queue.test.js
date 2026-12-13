import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("resident reporting has no browser-local queue or stale saved-report copy", async () => {
  const [html, styles, report, api, map, translations, readme] = await Promise.all([
    source("index.html"),
    source("css/styles.css"),
    source("js/report.js"),
    source("js/api.js"),
    source("js/map.js"),
    source("js/i18n.js"),
    source("README.md")
  ]);
  const localQueueCopy = /Saved reports|Retry saved reports|Reports can be saved on this device|waiting to send|Discard saved report/i;

  assert.doesNotMatch(html, localQueueCopy);
  assert.doesNotMatch(styles, /#queue-panel|#queue-list|#queue-count|\.queue-item|\.chart-loading|\.not-found(?:-page)?/);
  assert.doesNotMatch(report, /localStorage|sessionStorage|indexedDB|Saved reports|waiting to send/i);
  assert.match(api, /function noStoreFetch\(input, init = \{\}\) \{\s*return globalThis\.fetch\(input, \{ \.\.\.init, cache: "no-store" \}\);\s*\}/);
  assert.match(api, /global: \{ fetch: noStoreFetch \}/);
  assert.doesNotMatch(api, /cache: allowPublicCache \? "default" : "no-store"/);
  assert.doesNotMatch(map, /Offline view—showing map data last saved/);
  assert.match(map, /Reports in this map area served by the shared service cache, updated \{date\}\./);
  assert.doesNotMatch(translations, localQueueCopy);
  assert.doesNotMatch(readme, /A queued submission can arrive later than the observation\./);
  assert.match(readme, /does not queue submissions on a device/);
});
