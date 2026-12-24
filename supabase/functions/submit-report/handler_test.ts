import { deepEqual, equal, throws } from "node:assert/strict";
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
