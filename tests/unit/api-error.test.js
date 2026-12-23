import assert from "node:assert/strict";
import test from "node:test";
import { API, RequestError } from "../../js/api.js";

test("public API failures expose stable recovery guidance instead of raw backend details", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    code: "unexpected_database_error",
    message: "relation flood_private.intake_requests does not exist"
  }), { status: 500, headers: { "content-type": "application/json" } }));

  await assert.rejects(API.publicStats(), error => {
    assert.ok(error instanceof RequestError);
    assert.equal(error.status, 500);
    assert.equal(error.code, "unexpected_database_error");
    assert.equal(error.message, "The shared service is temporarily unavailable. Try again later.");
    return true;
  });
});

test("known report failures retain a safe, actionable message and retry metadata", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    code: "rate_limited",
    error: "limit implementation detail"
  }), { status: 429, headers: { "content-type": "application/json", "retry-after": "600" } }));

  await assert.rejects(API.publicStats(), error => {
    assert.ok(error instanceof RequestError);
    assert.equal(error.status, 429);
    assert.equal(error.code, "rate_limited");
    assert.equal(error.retryAfter, 600);
    assert.equal(error.message, "Too many report attempts. Try again in a few minutes.");
    return true;
  });
});

test("barangay mismatches keep a safe correction message", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    code: "barangay_mismatch",
    error: "source polygon detail"
  }), { status: 400, headers: { "content-type": "application/json" } }));

  await assert.rejects(API.publicStats(), error => {
    assert.ok(error instanceof RequestError);
    assert.equal(error.code, "barangay_mismatch");
    assert.equal(error.message, "Choose the barangay that contains the selected pin.");
    return true;
  });
});

test("malformed error bodies still resolve to a stable public failure", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response("null", {
    status: 502, headers: { "content-type": "application/json" }
  }));

  await assert.rejects(API.publicStats(), error => {
    assert.ok(error instanceof RequestError);
    assert.equal(error.code, undefined);
    assert.equal(error.message, "The shared service is temporarily unavailable. Try again later.");
    return true;
  });
});

test("reviewer SDK failures hide raw database details", async () => {
  const previous = globalThis.supabase;
  globalThis.supabase = {
    createClient: () => ({
      auth: {
        signInWithPassword: async () => ({
          data: null,
          error: { code: "42501", status: 403, message: "permission denied for function admin_report_page" }
        }),
        signOut: async () => ({
          error: { code: "42501", status: 403, message: "permission denied for function auth.sign_out" }
        })
      }
    })
  };
  try {
    await assert.rejects(API.login("reviewer@example.test", "not-a-real-password"), error => {
      assert.ok(error instanceof RequestError);
      assert.equal(error.code, "42501");
      assert.equal(error.message, "The shared service denied that request.");
      assert.doesNotMatch(error.message, /permission denied|admin_report_page/i);
      return true;
    });
    await assert.rejects(API.logout(), error => {
      assert.ok(error instanceof RequestError);
      assert.equal(error.message, "The shared service denied that request.");
      assert.doesNotMatch(error.message, /permission denied|auth\.sign_out/i);
      return true;
    });
  } finally {
    if (previous === undefined) delete globalThis.supabase;
    else globalThis.supabase = previous;
  }
});
