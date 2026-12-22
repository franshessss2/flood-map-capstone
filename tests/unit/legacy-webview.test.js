import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { hasOwn } from "../../js/dom.js";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("object guards work without the newer Object.hasOwn convenience method", () => {
  const dictionary = Object.create({ inherited: "no" });
  dictionary.own = "yes";
  assert.equal(hasOwn(dictionary, "own"), true);
  assert.equal(hasOwn(dictionary, "inherited"), false);
  assert.equal(hasOwn(Object.create(null), "missing"), false);
});

test("public and reviewer browser paths avoid APIs missing from older Android WebViews", async () => {
  const paths = [
    "js/advisories.js", "js/api.js", "js/app.js", "js/domain.js", "js/dom.js", "js/i18n.js", "js/map.js"
  ];
  const sources = await Promise.all(paths.map(source));
  for (const text of sources) {
    assert.doesNotMatch(text, /Object\.hasOwn\([^)]/);
    assert.doesNotMatch(text, /\.at\(/);
    assert.doesNotMatch(text, /\.replaceAll\(/);
  }
  const dom = sources[4];
  assert.match(dom, /LegacyElement\.prototype\.replaceChildren = function\(\.\.\.children\)/);
  assert.match(dom, /while \(this\.firstChild\) this\.removeChild\(this\.firstChild\)/);
});

test("report IDs keep working when randomUUID is unavailable", async () => {
  const report = await source("js/report.js");
  assert.match(report, /if \(typeof cryptoApi\?\.randomUUID === "function"\) return cryptoApi\.randomUUID\(\);/);
  assert.match(report, /if \(typeof cryptoApi\?\.getRandomValues !== "function"\)/);
  assert.match(report, /Report security could not start\. Reload the page and try again\./);
  assert.match(report, /cryptoApi\.getRandomValues\(bytes\)/);
  assert.match(report, /bytes\[6\] = bytes\[6\] & 0x0f \| 0x40/);
});
