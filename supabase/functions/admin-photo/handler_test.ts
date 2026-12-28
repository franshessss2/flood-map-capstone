import { deepEqual, equal } from "node:assert/strict";
import { createAdminPhotoHandler } from "./handler.ts";

const appOrigin = "https://flood-map-capstone.pages.dev";
const reportId = "11111111-1111-4111-8111-111111111111";
const objectId = "22222222-2222-4222-8222-222222222222";
const photoPath = `${reportId}/${objectId}.jpg`;
const reviewerToken = "reviewer-access-token-for-tests";

function request(
  path: string,
  { method = "GET", origin = appOrigin, token = reviewerToken }: {
    method?: string;
    origin?: string;
    token?: string | null;
  } = {},
) {
  const headers = new Headers({ origin });
  if (token !== null) headers.set("authorization", `Bearer ${token}`);
  return new Request(
    `https://example.test/functions/v1/admin-photo?path=${encodeURIComponent(path)}`,
    { method, headers },
  );
}

function handlerFor({
  reviewer = true,
  attached = true,
  contentType = "image/jpeg",
  bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
}: {
  reviewer?: boolean;
  attached?: boolean;
  contentType?: string;
  bytes?: Uint8Array<ArrayBuffer>;
} = {}) {
  const authentications: string[] = [];
  const lookups: Array<{ reportId: string; path: string }> = [];
  const downloads: string[] = [];
  const handler = createAdminPhotoHandler({
    allowedOrigins: () => [appOrigin],
    authenticate: (token) => {
      authentications.push(token);
      return Promise.resolve(reviewer);
    },
    lookupPhoto: (id, path) => {
      lookups.push({ reportId: id, path });
      return Promise.resolve(attached);
    },
    downloadPhoto: (path) => {
      downloads.push(path);
      return Promise.resolve(new Response(bytes, {
        headers: { "content-length": String(bytes.length), "content-type": contentType },
      }));
    },
  });
  return { handler, authentications, lookups, downloads };
}

Deno.test("a pending reviewer photo is served only after session and attachment checks", async () => {
  const { handler, authentications, lookups, downloads } = handlerFor();
  const response = await handler(request(photoPath));

  equal(response.status, 200);
  equal(response.headers.get("content-type"), "image/jpeg");
  equal(response.headers.get("cache-control"), "no-store");
  equal(response.headers.get("x-content-type-options"), "nosniff");
  deepEqual([...new Uint8Array(await response.arrayBuffer())], [0xff, 0xd8, 0xff, 0xd9]);
  deepEqual(authentications, [reviewerToken]);
  deepEqual(lookups, [{ reportId, path: photoPath }]);
  deepEqual(downloads, [photoPath]);
});

Deno.test("missing or non-reviewer sessions never reach the attachment check or Storage", async () => {
  const anonymous = handlerFor();
  equal((await anonymous.handler(request(photoPath, { token: null }))).status, 401);
  deepEqual(anonymous.authentications, []);
  deepEqual(anonymous.lookups, []);
  deepEqual(anonymous.downloads, []);

  const nonReviewer = handlerFor({ reviewer: false });
  equal((await nonReviewer.handler(request(photoPath))).status, 403);
  deepEqual(nonReviewer.lookups, []);
  deepEqual(nonReviewer.downloads, []);
});

Deno.test("unattached, malformed, and unapproved photo requests do not reach Storage", async () => {
  const unattached = handlerFor({ attached: false });
  equal((await unattached.handler(request(photoPath))).status, 404);
  deepEqual(unattached.downloads, []);

  const malformed = handlerFor();
  equal((await malformed.handler(request(`${reportId}/not-a-uuid.jpg`))).status, 404);
  deepEqual(malformed.lookups, []);
  deepEqual(malformed.downloads, []);

  const unapproved = handlerFor();
  equal((await unapproved.handler(request(photoPath, { origin: "https://untrusted.example" }))).status, 403);
  deepEqual(unapproved.authentications, []);
  deepEqual(unapproved.lookups, []);
  deepEqual(unapproved.downloads, []);
});

Deno.test("reviewer delivery handles CORS negotiation and rejects other methods", async () => {
  const { handler } = handlerFor();
  const preflight = await handler(request(photoPath, { method: "OPTIONS", token: null }));
  equal(preflight.status, 204);
  equal(preflight.headers.get("access-control-allow-origin"), appOrigin);
  equal(preflight.headers.get("access-control-allow-methods"), "GET, OPTIONS");
  equal(preflight.headers.get("access-control-allow-headers"), "apikey, authorization, x-client-info");

  const method = await handler(request(photoPath, { method: "POST" }));
  equal(method.status, 405);
  equal(method.headers.get("allow"), "GET, OPTIONS");
});

Deno.test("reviewer delivery rejects non-JPEG and oversized Storage responses", async () => {
  const wrongType = handlerFor({ contentType: "image/png" });
  equal((await wrongType.handler(request(photoPath))).status, 404);
  deepEqual(wrongType.downloads, [photoPath]);

  const oversized = handlerFor({ bytes: new Uint8Array(500_001) });
  equal((await oversized.handler(request(photoPath))).status, 404);
});
