import assert from "node:assert/strict";
import test from "node:test";
import { listenToMediaQuery } from "../../js/media-query.js";

test("registers current MediaQueryList listeners without touching the legacy API", () => {
  const calls = [];
  const listener = () => {};
  const query = {
    addEventListener(type, callback) { calls.push(["event", type, callback]); },
    addListener() { calls.push(["legacy"]); }
  };

  listenToMediaQuery(query, listener);

  assert.deepEqual(calls, [["event", "change", listener]]);
});

test("falls back to addListener for older Android WebView MediaQueryList objects", () => {
  const calls = [];
  const listener = () => {};
  const query = { addListener(callback) { calls.push(callback); } };

  listenToMediaQuery(query, listener);

  assert.deepEqual(calls, [listener]);
});

test("ignores an unavailable media query object", () => {
  assert.doesNotThrow(() => listenToMediaQuery(undefined, () => {}));
});
