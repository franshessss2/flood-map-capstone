import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const home = new URL("../../js/home.js", import.meta.url);

test("the home advisory schedules a refresh at the next published expiry", async () => {
  const source = await readFile(home, "utf8");
  assert.match(source, /let homeAdvisoryExpiryTimer;/);
  assert.match(source, /function scheduleHomeAdvisoryExpiry\(rows, now, request\)/);
  assert.match(source, /clearTimeout\(homeAdvisoryExpiryTimer\)/);
  assert.match(source, /rows\.map\(row => Date\.parse\(row\.expires_at\)\)\.filter\(value => value > now\)/);
  assert.match(source, /if \(request === advisoryRequest\) void drawHomeAdvisory\(\)/);
  assert.match(source, /scheduleHomeAdvisoryExpiry\(rows, now, request\);/);
});

test("reviewer advisory actions retain each advisory's accessible name and focus after a deletion rerender", async () => {
  const source = await readFile(new URL("../../js/advisories.js", import.meta.url), "utf8");

  assert.match(source, /edit\.setAttribute\("aria-label", "Edit advisory: " \+ row\.title\)/);
  assert.match(source, /remove\.setAttribute\("aria-label", "Delete advisory: " \+ row\.title\)/);
  assert.match(source, /function focusAdvisoryAfterDelete\(index\) \{[\s\S]*?querySelectorAll\("\.notice"\)[\s\S]*?cards\[Math\.min\(index, cards\.length - 1\)\][\s\S]*?\$\("#at"\)[\s\S]*?target\.focus\(\);/);
  assert.match(source, /const actionVersion = request;[\s\S]*?const editorId = editing;[\s\S]*?await API\.deleteAdvisory\(row\.id\);[\s\S]*?if \(actionVersion !== request \|\| editing !== editorId \|\| !adminEditorVisible\(\)\) return;/);
  assert.match(source, /const rendered = await showAdvisoryEditor\(\);\s*if \(!rendered \|\| !adminEditorVisible\(\)\) return;\s*focusAdvisoryAfterDelete\(index\);\s*toast\("Advisory deleted\."\);/);
  assert.match(source, /function clearEditor\(\) \{\s*\/\/ Cancel any pending editor mutation[\s\S]*?request\+\+;[\s\S]*?advisory-save"\)\.disabled = false;/);
  assert.match(source, /const edit = button\("Edit", \(\) => \{\s*\/\/ Choosing another card supersedes[\s\S]*?request\+\+;\s*editing = row\.id;\s*\$\("#advisory-save"\)\.disabled = false;/);
  assert.match(source, /const editingId = editing;[\s\S]*?await API\.saveAdvisory\(editingId,/);
  assert.match(source, /if \(actionVersion !== request \|\| editing !== editingId \|\| !adminEditorVisible\(\)\) return;\s*toast\(editingId \? "Advisory updated\."/);
  assert.match(source, /finally \{\s*if \(actionVersion === request && editing === editingId\) \$\("#advisory-save"\)\.disabled = false;/);
});
