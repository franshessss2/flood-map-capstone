import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { translate } from "../../js/i18n.js";

const root = new URL("../../", import.meta.url);
const copy = "You are offline. Reports already loaded stay on the map. New reports cannot be submitted until you reconnect.";

test("the offline notice is announced, translated, and kept off a printout", async () => {
  const [html, app, base] = await Promise.all([
    readFile(new URL("index.html", root), "utf8"),
    readFile(new URL("js/app.js", root), "utf8"),
    readFile(new URL("css/styles.css", root), "utf8")
  ]);

  // A polite status region with the policy stated up front, hidden until the browser says
  // it has no connection.
  assert.match(html, /<p id="offline-notice" class="practice-notice offline-notice" role="status" hidden>/);
  assert.ok(html.includes(copy));

  // The resident is told a new submission cannot proceed offline; a session-only draft is
  // a separate recovery convenience and is not an offline submission queue.
  assert.match(copy, /cannot be submitted until you reconnect/);

  assert.match(app, /function syncOfflineNotice\(\) \{\n {2}\$\("#offline-notice"\)\.hidden = navigator\.onLine;\n\}/);
  assert.match(app, /window\.addEventListener\("offline", syncOfflineNotice\);/);
  assert.match(app, /window\.addEventListener\("online", \(\) => \{\n {2}syncOfflineNotice\(\);/);

  assert.notEqual(translate(copy, "fil"), copy);
  assert.match(base, /\.offline-notice \{ margin: 0 0 14px; \}/);
  assert.match(base, /#toast, #inactivity-warning, \.footer-grid, \.offline-notice \{ display: none !important; \}/);
});
