import { deepEqual, equal } from "node:assert/strict";
import { createPublicPhotoHandler } from "./handler.ts";

const appOrigin = "https://flood-map-capstone.pages.dev";
const reportId = "11111111-1111-4111-8111-111111111111";
const objectId = "22222222-2222-4222-8222-222222222222";
const photoPath = `${reportId}/${objectId}.jpg`;

function request(path: string, method = "GET", origin = appOrigin) {
  return new Request(`https://example.test/functions/v1/public-photo?path=${encodeURIComponent(path)}`, {
    method,
    headers: { origin },
  });
}

function handlerFor({
  released = true,
  contentType = "image/jpeg",
  bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
}: {
  released?: boolean;
  contentType?: string;
  bytes?: Uint8Array<ArrayBuffer>;
} = {}) {
  const lookups: Array<{ reportId: string; path: string }> = [];
  const downloads: string[] = [];
  const handler = createPublicPhotoHandler({
    allowedOrigins: () => [appOrigin],
    lookupRelease: (id, path) => {
      lookups.push({ reportId: id, path });
      return Promise.resolve(released);
    },
    downloadPhoto: path => {
      downloads.push(path);
      return Promise.resolve(new Response(bytes, {
        headers: { "content-length": String(bytes.length), "content-type": contentType },
      }));
    },
  });
  return { handler, lookups, downloads };
}

Deno.test("a released public photo is served only after the matching release check", async () => {
  const { handler, lookups, downloads } = handlerFor();
  const response = await handler(request(photoPath));

  equal(response.status, 200);
  equal(response.headers.get("content-type"), "image/jpeg");
  equal(response.headers.get("cache-control"), "no-store");
  equal(response.headers.get("x-content-type-options"), "nosniff");
  deepEqual([...new Uint8Array(await response.arrayBuffer())], [0xff, 0xd8, 0xff, 0xd9]);
  deepEqual(lookups, [{ reportId, path: photoPath }]);
  deepEqual(downloads, [photoPath]);
});

Deno.test("withheld, malformed, and unapproved photo requests do not reach Storage", async () => {
  const withheld = handlerFor({ released: false });
  equal((await withheld.handler(request(photoPath))).status, 404);
  deepEqual(withheld.downloads, []);

  const malformed = handlerFor();
  equal((await malformed.handler(request(`${reportId}/not-a-uuid.jpg`))).status, 404);
  deepEqual(malformed.lookups, []);

  const unapproved = handlerFor();
  equal((await unapproved.handler(request(photoPath, "GET", "https://untrusted.example"))).status, 403);
  deepEqual(unapproved.lookups, []);
  deepEqual(unapproved.downloads, []);
});

Deno.test("photo delivery handles CORS negotiation and rejects other methods", async () => {
  const { handler } = handlerFor();
  const preflight = await handler(request(photoPath, "OPTIONS"));
  equal(preflight.status, 204);
  equal(preflight.headers.get("access-control-allow-origin"), appOrigin);
  equal(preflight.headers.get("access-control-allow-methods"), "GET, OPTIONS");

  const method = await handler(request(photoPath, "POST"));
  equal(method.status, 405);
  equal(method.headers.get("allow"), "GET, OPTIONS");
});

Deno.test("photo delivery rejects non-JPEG and oversized Storage responses", async () => {
  const wrongType = handlerFor({ contentType: "image/png" });
  equal((await wrongType.handler(request(photoPath))).status, 404);
  deepEqual(wrongType.downloads, [photoPath]);

  const oversized = handlerFor({ bytes: new Uint8Array(500_001) });
  equal((await oversized.handler(request(photoPath))).status, 404);
});

Deno.test("invalid Storage metadata cancels the upstream response", async () => {
  let canceled = false;
  const stream = new ReadableStream<Uint8Array>({
    cancel() {
      canceled = true;
    },
  });
  const handler = createPublicPhotoHandler({
    allowedOrigins: () => [appOrigin],
    lookupRelease: () => Promise.resolve(true),
    downloadPhoto: () => Promise.resolve(new Response(stream, {
      headers: { "content-length": "1e3", "content-type": "image/jpeg" },
    })),
  });

  equal((await handler(request(photoPath))).status, 404);
  equal(canceled, true);
});

Deno.test("photo delivery accepts a bounded JPEG stream without Content-Length", async () => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([0xff, 0xd8]));
      controller.enqueue(new Uint8Array([0xff, 0xd9]));
      controller.close();
    },
  });
  const handler = createPublicPhotoHandler({
    allowedOrigins: () => [appOrigin],
    lookupRelease: () => Promise.resolve(true),
    downloadPhoto: () => Promise.resolve(new Response(stream, {
      headers: { "content-type": "image/jpeg" },
    })),
  });

  const response = await handler(request(photoPath));
  equal(response.status, 200);
  deepEqual([...new Uint8Array(await response.arrayBuffer())], [0xff, 0xd8, 0xff, 0xd9]);
});

Deno.test("photo delivery cancels an oversized stream before reading another chunk", async () => {
  let pulls = 0;
  let canceled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls += 1;
      if (pulls === 1) {
        controller.enqueue(new Uint8Array(500_000));
      } else if (pulls === 2) {
        controller.enqueue(new Uint8Array(1));
      } else {
        throw new Error("the photo stream was read after the size limit");
      }
    },
    cancel() {
      canceled = true;
    },
  }, { highWaterMark: 0 });
  const handler = createPublicPhotoHandler({
    allowedOrigins: () => [appOrigin],
    lookupRelease: () => Promise.resolve(true),
    downloadPhoto: () => Promise.resolve(new Response(stream, {
      headers: { "content-type": "image/jpeg" },
    })),
  });

  equal((await handler(request(photoPath))).status, 404);
  equal(pulls, 2);
  equal(canceled, true);
});
