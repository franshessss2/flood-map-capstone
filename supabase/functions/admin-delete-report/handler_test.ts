import { deepEqual, equal } from "node:assert/strict";
import { createAdminDeleteReportHandler } from "./handler.ts";

const appOrigin = "https://flood-map-capstone.pages.dev";
const reportId = "11111111-1111-4111-8111-111111111111";
const objectId = "22222222-2222-4222-8222-222222222222";
const photoPath = `${reportId}/${objectId}.jpg`;
const actorId = "33333333-3333-4333-8333-333333333333";

function request(body: unknown, method = "POST", origin = appOrigin) {
  return new Request("https://example.test/functions/v1/admin-delete-report", {
    method,
    headers: {
      origin,
      authorization: "Bearer reviewer-access-token-1234567890",
      "content-type": "application/json",
    },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

function handlerFor({
  target = { photoPath, status: "verified" },
  authenticated = true,
  removeError = false,
}: {
  target?: { photoPath: string | null; status: string } | null;
  authenticated?: boolean;
  removeError?: boolean;
} = {}) {
  const removed: string[] = [];
  const events: string[] = [];
  const deleted: Array<{ actorId: string; reportId: string; photoPath: string | null; reason: string }> = [];
  const handler = createAdminDeleteReportHandler({
    allowedOrigins: () => [appOrigin],
    authenticate: () => Promise.resolve(authenticated ? actorId : null),
    lookupReport: () => Promise.resolve(target),
    removePhoto: path => {
      events.push("storage");
      removed.push(path);
      if (removeError) throw new Error("storage unavailable");
      return Promise.resolve();
    },
    deleteFromDatabase: (actor, id, path, reason) => {
      events.push("database");
      deleted.push({ actorId: actor, reportId: id, photoPath: path, reason });
      return Promise.resolve(true);
    },
  });
  return { handler, removed, events, deleted };
}

Deno.test("an authorized reviewer deletes the attached photo before the report row", async () => {
  const { handler, removed, events, deleted } = handlerFor();
  const response = await handler(request({ report_id: reportId, photo_path: photoPath, reason: "Duplicate submission" }));

  equal(response.status, 200);
  deepEqual(await response.json(), { deleted: true, report_id: reportId });
  deepEqual(removed, [photoPath]);
  deepEqual(events, ["storage", "database"]);
  deepEqual(deleted, [{
    actorId,
    reportId,
    photoPath,
    reason: "Duplicate submission",
  }]);
});

Deno.test("a report without a photo can be deleted without a Storage call", async () => {
  const { handler, removed, deleted } = handlerFor({ target: { photoPath: null, status: "rejected" } });
  const response = await handler(request({ report_id: reportId, photo_path: null, reason: "Resident requested removal" }));

  equal(response.status, 200);
  deepEqual(removed, []);
  equal(deleted.length, 1);
  equal(deleted[0].photoPath, null);
});

Deno.test("unauthorized and untrusted requests stop before report or Storage access", async () => {
  const denied = handlerFor({ authenticated: false });
  equal((await denied.handler(request({ report_id: reportId, photo_path: photoPath, reason: "Not needed" }))).status, 403);
  deepEqual(denied.removed, []);
  deepEqual(denied.deleted, []);

  const untrusted = handlerFor();
  equal((await untrusted.handler(request(
    { report_id: reportId, photo_path: photoPath, reason: "Not needed" },
    "POST",
    "https://untrusted.example",
  ))).status, 403);
  deepEqual(untrusted.removed, []);
  deepEqual(untrusted.deleted, []);
});

Deno.test("stale photo references cannot delete a changed report", async () => {
  const { handler, removed, deleted } = handlerFor({ target: { photoPath, status: "verified" } });
  const response = await handler(request({
    report_id: reportId,
    photo_path: `${reportId}/33333333-3333-4333-8333-333333333333.jpg`,
    reason: "Duplicate submission",
  }));

  equal(response.status, 409);
  deepEqual(removed, []);
  deepEqual(deleted, []);
});

Deno.test("Storage failures prevent database deletion and return a safe failure", async () => {
  const { handler, removed, deleted } = handlerFor({ removeError: true });
  const response = await handler(request({ report_id: reportId, photo_path: photoPath, reason: "Duplicate submission" }));
  equal(response.status, 503);
  deepEqual(await response.json(), {
    code: "deletion_failed",
    error: "The report was not deleted. Try again.",
  });
  deepEqual(removed, [photoPath]);
  deepEqual(deleted, []);
});

Deno.test("deletion requires a reason and an exact report-shaped request", async () => {
  const { handler, removed, deleted } = handlerFor();
  equal((await handler(request({ report_id: reportId, photo_path: photoPath, reason: "" }))).status, 400);
  equal((await handler(request({ report_id: reportId, photo_path: photoPath }))).status, 400);
  equal((await handler(request({ report_id: reportId, photo_path: "not-a-photo", reason: "Duplicate" }))).status, 400);
  deepEqual(removed, []);
  deepEqual(deleted, []);
});

Deno.test("deletion endpoint handles CORS negotiation and rejects other methods", async () => {
  const { handler } = handlerFor();
  const preflight = await handler(request(null, "OPTIONS"));
  equal(preflight.status, 204);
  equal(preflight.headers.get("access-control-allow-origin"), appOrigin);
  equal(preflight.headers.get("access-control-allow-methods"), "POST, OPTIONS");

  const method = await handler(request(null, "GET"));
  equal(method.status, 405);
  equal(method.headers.get("allow"), "POST, OPTIONS");
});
