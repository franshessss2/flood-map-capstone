import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { finallyPromise, hasOwn } from "../../js/dom.js";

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
    "js/advisories.js", "js/admin.js", "js/api.js", "js/app.js", "js/domain.js", "js/dom.js",
    "js/entry.js", "js/identity.js", "js/i18n.js", "js/intro-tour.js", "js/map.js", "js/report.js", "js/stats.js", "js/maintenance-mode.js"
  ];
  const sources = await Promise.all(paths.map(source));
  for (const text of sources) {
    assert.doesNotMatch(text, /Object\.hasOwn\([^)]/);
    assert.doesNotMatch(text, /\.at\(/);
    assert.doesNotMatch(text, /\.replaceAll\(/);
    assert.doesNotMatch(text, /\.finally\(/);
    assert.doesNotMatch(text, /\.padStart\(/);
    assert.doesNotMatch(text, /dateStyle:|timeStyle:/);
  }
  const dom = sources[5];
  assert.match(dom, /LegacyElement\.prototype\.replaceChildren = function\(\.\.\.children\)/);
  assert.match(dom, /while \(this\.firstChild\) this\.removeChild\(this\.firstChild\)/);
  assert.match(dom, /export function finallyPromise\(promise, callback\)/);
  assert.match(dom, /year: "numeric", month: "short", day: "numeric"/);
  assert.match(sources[3], /typeof IntersectionObserver === "function"/);
});

test("the promise finalization helper preserves values and failures", async () => {
  const events = [];
  assert.equal(await finallyPromise(Promise.resolve("ok"), () => { events.push("fulfilled"); }), "ok");
  await assert.rejects(
    finallyPromise(Promise.reject(new Error("original")), () => { events.push("rejected"); }),
    { message: "original" }
  );
  assert.deepEqual(events, ["fulfilled", "rejected"]);
});

test("report IDs keep working when randomUUID is unavailable", async () => {
  const report = await source("js/report.js");
  assert.match(report, /if \(typeof cryptoApi\?\.randomUUID === "function"\) return cryptoApi\.randomUUID\(\);/);
  assert.match(report, /if \(typeof cryptoApi\?\.getRandomValues !== "function"\)/);
  assert.match(report, /Report security could not start\. Reload the page and try again\./);
  assert.match(report, /cryptoApi\.getRandomValues\(bytes\)/);
  assert.match(report, /bytes\[6\] = bytes\[6\] & 0x0f \| 0x40/);
});
