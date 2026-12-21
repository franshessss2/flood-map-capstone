import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("resident reporting has only the approved session draft, not a local queue", async () => {
  const [html, styles, report, session, bootstrap, api, map, translations, readme] = await Promise.all([
    source("index.html"),
    source("css/styles.css"),
    source("js/report.js"),
    source("js/session-state.js"),
    source("js/live-bootstrap.js"),
    source("js/api.js"),
    source("js/map.js"),
    source("js/i18n.js"),
    source("README.md")
  ]);
  const retiredQueueCopy = /Saved reports|Retry saved reports|Reports can be saved on this device|waiting to send|Discard saved report/i;

  assert.doesNotMatch(html, retiredQueueCopy);
  assert.doesNotMatch(styles, /#queue-panel|#queue-list|#queue-count|\.queue-item|\.chart-loading|\.not-found(?:-page)?/);
  assert.match(report, /readReportDraft/);
  assert.match(report, /saveReportDraft/);
  assert.match(report, /clearReportDraft/);
  assert.match(report, /clearPublicResume\(\);[\s\S]*?resetReport\(\);/);
  assert.match(session, /sessionStorage/);
  assert.match(session, /REPORT_DRAFT_KEY = "ppfm_report_draft_v1"/);
  assert.match(session, /PUBLIC_RESUME_KEY = "ppfm_public_resume_v1"/);
  assert.match(report, /saveReportDraft\(\{[\s\S]*?step: activeStep,[\s\S]*?lat: \$\("#lat"\)\.value,[\s\S]*?note: \$\("#fn"\)\.value/);
  assert.doesNotMatch(session, /localStorage|indexedDB|photo\s*:/i);
  assert.match(bootstrap, /!\[REPORT_DRAFT_KEY, PUBLIC_RESUME_KEY\]\.includes\(key\)/);
  assert.match(html, /id="clear-report-draft"/);
  assert.match(html, /id="photo-draft-note"/);
  assert.match(html, /Photo files are never persisted/);
  assert.match(api, /function noStoreFetch\(input, init = \{\}\) \{\s*return globalThis\.fetch\(input, \{ \.\.\.init, cache: "no-store" \}\);\s*\}/);
  assert.match(api, /global: \{ fetch: noStoreFetch \}/);
  assert.doesNotMatch(api, /cache: allowPublicCache \? "default" : "no-store"/);
  assert.doesNotMatch(map, /Offline view—showing map data last saved/);
  assert.match(map, /Reports in this map area served by the shared service cache, updated \{date\}\./);
  assert.doesNotMatch(translations, retiredQueueCopy);
  assert.match(readme, /session-only storage/);
  assert.match(readme, /does not create fictional records or queue submissions/);
});
