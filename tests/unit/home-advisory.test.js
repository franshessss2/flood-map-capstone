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
