import assert from "node:assert/strict";
import test from "node:test";
import { INACTIVITY_TIMINGS, inactivityTiming } from "../../js/config.js";

function makeStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key(index) { return Array.from(values.keys())[index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(String(key)); },
    clear() { values.clear(); }
  };
}

test("inactivity timings keep the short demo timer out of production", () => {
  assert.deepEqual(INACTIVITY_TIMINGS.production, { idleMs: 600_000, warningMs: 30_000 });
  assert.deepEqual(INACTIVITY_TIMINGS.demo, { idleMs: 20_000, warningMs: 5_000 });
  assert.deepEqual(inactivityTiming("flood-map-capstone.pages.dev"), INACTIVITY_TIMINGS.production);
  assert.deepEqual(inactivityTiming("localhost"), INACTIVITY_TIMINGS.demo);
  assert.deepEqual(inactivityTiming("127.0.0.1"), INACTIVITY_TIMINGS.demo);
});

test("session draft stores recoverable fields and never stores a photo file", async () => {
  const prior = globalThis.sessionStorage;
  const storage = makeStorage();
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  try {
    const state = await import("../../js/session-state.js?session-state-test");
    state.clearReportDraft();
    assert.equal(state.saveReportDraft({
      step: 3,
      lat: "9.778071",
      lng: "118.760375",
      barangay: "San Manuel",
      depth: "waist",
      note: "Road is passable",
      requestId: "123e4567-e89b-12d3-a456-426614174000",
      photo: "this must never be serialized"
    }), true);
    assert.deepEqual(state.readReportDraft(), {
      version: 1,
      route: "report",
      step: 3,
      lat: "9.778071",
      lng: "118.760375",
      barangay: "San Manuel",
      depth: "waist",
      note: "Road is passable",
      requestId: "123e4567-e89b-12d3-a456-426614174000"
    });
    assert.doesNotMatch(storage.getItem(state.REPORT_DRAFT_KEY), /photo|this must never/i);

    assert.equal(state.rememberPublicRoute("admin", 3), false);
    assert.equal(state.readPublicResume(), null);
    assert.equal(state.rememberPublicRoute("report", 3), true);
    assert.deepEqual(state.readPublicResume(), { version: 1, route: "report", reportStep: 3 });

    state.clearReportDraft();
    state.clearPublicResume();
    assert.equal(state.readReportDraft(), null);
    assert.equal(state.readPublicResume(), null);
  } finally {
    if (prior === undefined) delete globalThis.sessionStorage;
    else Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: prior });
  }
});
