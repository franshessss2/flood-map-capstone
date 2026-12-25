import { deepEqual, equal, throws } from "node:assert/strict";
import { HttpError } from "../_shared/http.ts";
import { canonicalOrigin, createSubmitReportHandler, parseAllowedOrigins } from "./handler.ts";

const appOrigin = "https://flood-map-capstone.pages.dev";

Deno.test("CORS preflights do not reserve a report-rate-limit attempt", async () => {
  let reservations = 0;
  const handler = createSubmitReportHandler({
    allowedOrigins: () => [appOrigin],
    reserveReportAttempt: () => {
      reservations += 1;
      return Promise.resolve({ ip: "192.0.2.10", wait: 0 });
    },
  });

  const response = await handler(
    new Request("https://example.test/submit-report", {
      method: "OPTIONS",
      headers: {
        origin: appOrigin,
        "access-control-request-method": "POST",
      },
    }),
  );

  equal(response.status, 204);
  equal(response.headers.get("access-control-allow-origin"), appOrigin);
  equal(response.headers.get("access-control-allow-methods"), "POST, OPTIONS");
  equal(reservations, 0);
});

Deno.test("unapproved preflight origins fail closed before a report attempt is reserved", async () => {
  let reservations = 0;
  const handler = createSubmitReportHandler({
    allowedOrigins: () => [appOrigin],
    reserveReportAttempt: () => {
      reservations += 1;
      return Promise.resolve({ ip: "192.0.2.10", wait: 0 });
    },
  });

  const response = await handler(
    new Request("https://example.test/submit-report", {
      method: "OPTIONS",
      headers: { origin: "https://untrusted.example" },
    }),
  );

  equal(response.status, 403);
  equal(response.headers.get("access-control-allow-origin"), null);
  equal(reservations, 0);
});

Deno.test("malformed report bodies do not consume a report-rate-limit attempt", async () => {
  let reservations = 0;
  const handler = createSubmitReportHandler({
    allowedOrigins: () => [appOrigin],
    reserveReportAttempt: () => {
      reservations += 1;
      return Promise.resolve({ ip: "192.0.2.10", wait: 0 });
    },
  });

  const response = await handler(
    new Request("https://example.test/submit-report", {
      method: "POST",
      headers: { origin: appOrigin, "content-type": "application/json" },
      body: "{}",
    }),
  );

  equal(response.status, 400);
  equal(reservations, 0);
});

Deno.test("repeated failed Turnstile challenges do not block a valid resident submission", async () => {
  let reservations = 0;
  let challenges = 0;
  let inserts = 0;
  const idFor = (index: number) => `11111111-1111-4111-8111-${String(index).padStart(12, "0")}`;
  const makeRequest = (id: string, token = "bogus-token") =>
    new Request("https://example.test/submit-report", {
      method: "POST",
      headers: {
        origin: appOrigin,
        "content-type": "application/json",
        "cf-connecting-ip": "192.0.2.10",
      },
      body: JSON.stringify({
        id,
        barangay: "San Manuel",
        lat: 9.778071,
        lng: 118.760375,
        depth: "ankle",
        note: null,
        photo: null,
        turnstile_token: token,
      }),
    });
  const handler = createSubmitReportHandler({
    allowedOrigins: () => [appOrigin],
    requestStatus: () => Promise.resolve("new"),
    reserveReportAttempt: () => {
      reservations += 1;
      return Promise.resolve({ ip: "192.0.2.10", wait: reservations > 5 ? 900 : 0 });
    },
    verifyChallenge: token => {
      challenges += 1;
      if (token !== "valid-token") {
        return Promise.reject(
          new HttpError(400, "challenge_invalid", "challenge rejected"),
        );
      }
      return Promise.resolve();
    },
    insertReport: () => {
      inserts += 1;
      return Promise.resolve("created");
    },
  });

  for (let index = 1; index <= 5; index += 1) {
    const response = await handler(makeRequest(idFor(index)));
    equal(response.status, 400);
    equal((await response.json()).code, "challenge_invalid");
  }
  const valid = await handler(makeRequest(idFor(6), "valid-token"));

  equal(valid.status, 201);
  equal((await valid.json()).id, idFor(6));
  equal(challenges, 6);
  equal(reservations, 1);
  equal(inserts, 1);
});

Deno.test("origin configuration accepts only unique HTTPS origins", () => {
  deepEqual(parseAllowedOrigins(" https://flood-map-capstone.pages.dev/ , https://staging.example.test "), [
    "https://flood-map-capstone.pages.dev",
    "https://staging.example.test",
  ]);
  for (
    const value of [
      "*",
      "http://flood-map-capstone.pages.dev",
      "https://flood-map-capstone.pages.dev/path",
      "https://user:password@example.test",
      "https://example.test?redirect=elsewhere",
      "https://example.test,",
      "https://example.test,https://example.test",
    ]
  ) {
    throws(() => parseAllowedOrigins(value));
  }
});

Deno.test("request origins are canonicalized and never reflected from an invalid origin", async () => {
  let reservations = 0;
  const handler = createSubmitReportHandler({
    allowedOrigins: () => ["https://example.test/"],
    reserveReportAttempt: () => {
      reservations += 1;
      return Promise.resolve({ ip: "192.0.2.10", wait: 0 });
    },
  });

  const canonical = canonicalOrigin("https://example.test/");
  equal(canonical, "https://example.test");
  const response = await handler(
    new Request("https://example.test/submit-report", {
      method: "OPTIONS",
      headers: { origin: "https://example.test/" },
    }),
  );
  equal(response.status, 204);
  equal(response.headers.get("access-control-allow-origin"), "https://example.test");
  equal(reservations, 0);

  const invalid = await handler(
    new Request("https://example.test/submit-report", {
      method: "OPTIONS",
      headers: { origin: "http://example.test" },
    }),
  );
  equal(invalid.status, 403);
  equal(invalid.headers.get("access-control-allow-origin"), null);
});
