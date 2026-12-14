import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { timeoutSignal } from "../../js/dom.js";

function restoreGlobal(name, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
}

test("timeout signals fall back to AbortController when an older WebView lacks AbortSignal.timeout", async t => {
  const abortSignal = Object.getOwnPropertyDescriptor(globalThis, "AbortSignal");
  t.after(() => restoreGlobal("AbortSignal", abortSignal));
  globalThis.AbortSignal = undefined;

  const signal = timeoutSignal(1);
  assert.ok(signal);
  assert.equal(signal.aborted, false);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(signal.aborted, true);
});

test("timeout signals leave fetch usable when AbortController is also unavailable", t => {
  const abortSignal = Object.getOwnPropertyDescriptor(globalThis, "AbortSignal");
  const abortController = Object.getOwnPropertyDescriptor(globalThis, "AbortController");
  t.after(() => {
    restoreGlobal("AbortSignal", abortSignal);
    restoreGlobal("AbortController", abortController);
  });
  globalThis.AbortSignal = undefined;
  globalThis.AbortController = undefined;

  assert.equal(timeoutSignal(1), undefined);
});

test("browser fetch paths use the Android-compatible timeout helper", async () => {
  const root = new URL("../../", import.meta.url);
  const paths = ["js/api.js", "js/geo.js", "js/stats.js"];
  const sources = await Promise.all(paths.map(path => readFile(new URL(path, root), "utf8")));

  for (const source of sources) {
    assert.match(source, /timeoutSignal\(/);
    assert.doesNotMatch(source, /AbortSignal\.timeout\(/);
  }
});
