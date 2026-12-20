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
  assert.match(source, /await showAdvisoryEditor\(\);\s*focusAdvisoryAfterDelete\(index\);\s*toast\("Advisory deleted\."\);/);
});
