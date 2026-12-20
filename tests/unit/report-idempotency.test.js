import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const report = new URL("../../js/report.js", import.meta.url);

test("a report retry retains one in-memory UUID until the resident changes the report", async () => {
  const source = await readFile(report, "utf8");
  assert.match(source, /let reportRequestId;/);
  assert.match(source, /let reportVersion = 0;/);
  assert.match(source, /function invalidateReportRetry\(\) \{\s*reportVersion\+\+;\s*reportRequestId = null;/);
  assert.match(source, /const version = reportVersion;[\s\S]*?const photo = acceptsPhotos \? await shrink[\s\S]*?if \(version !== reportVersion\)/);
  assert.match(source, /const id = reportRequestId \?\?= crypto\.randomUUID\(\);/);
  assert.match(source, /invalidateReportRetry\(\);\s*clearBarangayError\(\);/);
  assert.match(source, /invalidateReportRetry\(\);\s*updateNoteCount\(\);/);
  assert.match(source, /function resetReport\(\) \{\s*invalidateReportRetry\(\);/);
});

test("the legacy reference-copy fallback restores focus after its temporary textarea is removed", async () => {
  const source = await readFile(report, "utf8");

  assert.match(source, /async function copyReference\(\)/);
  assert.match(source, /const trigger = document\.activeElement;/);
  assert.match(source, /let copied = false;[\s\S]*?copied = document\.execCommand\("copy"\);/);
  assert.match(source, /finally \{\s*buffer\.remove\(\);\s*if \(trigger instanceof HTMLElement && trigger\.isConnected\) trigger\.focus\(\);\s*\}/);
});
