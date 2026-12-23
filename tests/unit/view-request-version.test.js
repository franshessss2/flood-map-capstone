import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("public advisory and statistics views ignore superseded asynchronous responses", async () => {
  const [advisories, stats] = await Promise.all([
    source("js/advisories.js"),
    source("js/stats.js")
  ]);

  assert.match(advisories, /let publicRequest = 0;/);
  assert.match(advisories, /const version = \+\+publicRequest;/);
  assert.match(advisories, /rows = await API\.advisories\(\);/);
  // The failure branch answers inline instead of throwing, and still ignores a superseded
  // request so a stale error cannot replace a newer result.
  assert.match(advisories, /\} catch \{\s+if \(version !== publicRequest\) return;/);
  assert.match(advisories, /\$\("#advisories-error"\)\.hidden = false;/);
  assert.match(advisories, /if \(version === publicRequest\) renderActive\(\);/);

  assert.match(stats, /let statsRequest = 0;/);
  assert.match(stats, /const request = \+\+statsRequest;\s*\/\/ A locale change can rerender the monthly chart while this request is loading\.[\s\S]*?monthRows = \[\];/);
  assert.match(stats, /await barangayNames\(aggregate\.by_barangay\.map/);
  assert.match(stats, /if \(request !== statsRequest\) return;/);
  assert.match(stats, /\} catch \(error\) \{\s+if \(request !== statsRequest\) return;/);
  assert.match(stats, /\} finally \{\s+if \(request === statsRequest\) \{/);
});

test("source-test CI runs once for a pull-request update", async () => {
  const workflow = await source(".github/workflows/test.yml");
  assert.match(workflow, /^on:\n {2}push:\n {4}branches:\n {6}- master\n {2}pull_request:/m);
});
